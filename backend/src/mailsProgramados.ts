import { pool } from "./auth.js";
import { avisarFalloMailProgramado, consultarEstadoMail } from "./mail.js";

// Mails programados desde el panel de admin. El envío lo hace Resend
// (scheduledAt); acá solo se reconcilia el estado: cuando llega la hora, se
// le pregunta a Resend qué pasó con cada mail y, si falló, se avisa al admin.
//
// Corre por cron (server.ts) y también al abrir la lista del panel, así que
// no hace falta que alguien lo dispare a mano.

// Margen para no consultar justo en el instante del envío, cuando Resend
// todavía puede figurar como "scheduled".
const MARGEN_MINUTOS = 2;
// Si pasó este tiempo desde la hora de envío y Resend sigue diciendo
// "scheduled", se considera que algo falló.
const TOLERANCIA_MINUTOS = 30;

const EVENTOS_ENVIADO = new Set(["sent", "delivered", "opened", "clicked"]);
const EVENTOS_ERROR = new Set(["bounced", "complained", "failed"]);

interface FilaPendiente {
  id: string;
  destinatario: string;
  asunto: string;
  enviar_el: Date;
  resend_id: string | null;
  estado: "programado" | "error";
  detalle: string | null;
  aviso_error_enviado: boolean;
}

let corriendo = false;

export async function sincronizarMailsProgramados(): Promise<void> {
  // Evita que el cron y la apertura del panel se pisen.
  if (corriendo) return;
  corriendo = true;
  try {
    const { rows } = await pool().query<FilaPendiente>(
      `SELECT id, destinatario, asunto, enviar_el, resend_id, estado, detalle, aviso_error_enviado
         FROM mails_programados
        WHERE (estado = 'programado'
               AND enviar_el < now() - ($1 || ' minutes')::interval)
           -- Fallos cuyo aviso todavía no salió (p. ej. Resend caído justo
           -- entonces): se reintenta el aviso hasta que salga.
           OR (estado = 'error' AND NOT aviso_error_enviado)
        ORDER BY enviar_el
        LIMIT 50`,
      [MARGEN_MINUTOS],
    );

    for (const fila of rows) {
      let estado: "enviado" | "cancelado" | "error" | null = null;
      let detalle: string | null = null;

      if (fila.estado === "error") {
        // Ya estaba marcado como fallido: solo falta avisar.
        estado = "error";
        detalle = fila.detalle;
      } else if (!fila.resend_id) {
        estado = "error";
        detalle = "No quedó registrado el ID de Resend.";
      } else {
        const evento = await consultarEstadoMail(fila.resend_id);
        if (evento === null) continue; // no se pudo consultar: se reintenta
        if (EVENTOS_ENVIADO.has(evento)) {
          estado = "enviado";
        } else if (evento === "canceled") {
          estado = "cancelado";
        } else if (EVENTOS_ERROR.has(evento)) {
          estado = "error";
          detalle = `Resend informó: ${evento}.`;
        } else {
          // scheduled / queued / delivery_delayed: todavía puede salir.
          const vencido =
            Date.now() - new Date(fila.enviar_el).getTime() > TOLERANCIA_MINUTOS * 60_000;
          if (vencido) {
            estado = "error";
            detalle = `Pasaron más de ${TOLERANCIA_MINUTOS} minutos de la hora programada y Resend sigue sin enviarlo (estado: ${evento}).`;
          }
        }
      }

      if (!estado) continue;

      let avisado = fila.aviso_error_enviado;
      if (estado === "error" && !avisado) {
        avisado = await avisarFalloMailProgramado({
          id: fila.id,
          destinatario: fila.destinatario,
          asunto: fila.asunto,
          enviarEl: new Date(fila.enviar_el),
          detalle: detalle ?? "Error desconocido.",
        });
      }

      await pool().query(
        `UPDATE mails_programados
            SET estado = $2, detalle = $3, aviso_error_enviado = $4, actualizado_el = now()
          WHERE id = $1`,
        [fila.id, estado, detalle, avisado],
      );
    }
  } finally {
    corriendo = false;
  }
}
