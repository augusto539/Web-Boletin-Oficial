import { type Request, type Response, Router } from "express";
import { asyncHandler } from "./asyncHandler.js";
import { pool } from "./auth.js";
import { obtenerEdicionIndice, obtenerSerieIndice, type EdicionIndice, type PuntoSerie } from "./indiceMensual.js";
import { linkBajaLista } from "./leads.js";
import { esc, layout, mailFrom, resend, sitioUrl, VINO } from "./mail.js";
import { NOTAS_PERIODO_INDICE, nombrePeriodo } from "./textosInformes/paginasTextos.js";

// Mail del Índice mensual: plantilla, envío de prueba y envío a la lista
// (leads_informe, lista 'indice_mensual'). Cada destinatario recibe su propio
// link de baja (linkBajaLista). Los envíos quedan en indice_envios
// (migración 064): como mucho uno real por edición.
//
// Rutas montadas en el admin: /api/admin/indice-mensual/...

const VINO_CLARO = "#d9b8be";
const GRIS = "#5a5f63";
const MESES_GRAFICO = 13;
const ALTO_GRAFICO = 110; // px de la barra más alta
const TAMANIO_LOTE = 100; // máximo de Resend por llamada batch

function variacion(v: number): string {
  const pct = (v * 100).toLocaleString("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  return `${v > 0 ? "+" : ""}${pct} %`;
}

function mesCorto(periodo: string): string {
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return meses[Number(periodo.slice(5)) - 1]!;
}

function num(n: number): string {
  return n.toLocaleString("es-AR");
}

interface DatosMail {
  edicion: EdicionIndice;
  ultimos: PuntoSerie[];
}

async function datosDelMail(periodo: string): Promise<DatosMail | null> {
  const [serie, edicion] = await Promise.all([obtenerSerieIndice(), obtenerEdicionIndice(periodo)]);
  if (!edicion) return null;
  const i = serie.serie.findIndex((p) => p.periodo === periodo);
  return { edicion, ultimos: serie.serie.slice(Math.max(0, i - MESES_GRAFICO + 1), i + 1) };
}

function asunto({ edicion: e }: DatosMail): string {
  const mes = nombrePeriodo(e.periodo);
  const var_ = e.variacionInteranual !== null ? ` (${variacion(e.variacionInteranual)})` : "";
  return `En ${mes} se crearon ${num(e.total)} sociedades en Mendoza${var_}`;
}

// Gráfico de barras en tablas: lo único que se ve igual en Gmail, Outlook y
// Apple Mail (sin SVG, sin CSS externo, sin imágenes que puedan bloquearse).
function graficoHtml(ultimos: PuntoSerie[], actual: string): string {
  const max = Math.max(1, ...ultimos.map((p) => p.total));
  const celdas = ultimos
    .map((p) => {
      const alto = Math.max(2, Math.round((p.total / max) * ALTO_GRAFICO));
      const color = p.periodo === actual ? VINO : VINO_CLARO;
      return `<td valign="bottom" align="center" style="padding:0 2px;">
        <div style="font-size:10px;color:${p.periodo === actual ? VINO : GRIS};font-weight:${p.periodo === actual ? "bold" : "normal"};margin-bottom:3px;">${p.total}</div>
        <div style="height:${alto}px;background:${color};border-radius:3px 3px 0 0;font-size:0;line-height:0;">&nbsp;</div>
      </td>`;
    })
    .join("");
  const etiquetas = ultimos
    .map((p) => `<td align="center" style="padding:4px 2px 0;font-size:10px;color:${GRIS};">${mesCorto(p.periodo)}</td>`)
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;">
    <tr style="height:${ALTO_GRAFICO + 18}px;">${celdas}</tr>
    <tr>${etiquetas}</tr>
  </table>`;
}

function dato(etiqueta: string, valor: string, detalle: string): string {
  return `<td valign="top" style="padding:0 12px 0 0;width:50%;">
    <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${GRIS};">${esc(etiqueta)}</div>
    <div style="font-size:24px;font-weight:bold;color:${VINO};margin-top:2px;">${esc(valor)}</div>
    <div style="font-size:12px;color:${GRIS};margin-top:2px;">${esc(detalle)}</div>
  </td>`;
}

function armarMail(d: DatosMail, linkBaja: string): { html: string; texto: string } {
  const e = d.edicion;
  const mes = nombrePeriodo(e.periodo);
  const [mesNombre] = mes.split(" de ");
  const anio = Number(e.periodo.slice(0, 4));
  const urlEdicion = `${sitioUrl()}/informes/indice-mensual/${e.periodo}`;
  const acumuladoVar =
    e.acumuladoAnioAnterior && e.acumuladoAnioAnterior > 0
      ? (e.acumuladoAnio - e.acumuladoAnioAnterior) / e.acumuladoAnioAnterior
      : null;
  const nota = NOTAS_PERIODO_INDICE[e.periodo];
  const sas = e.porTipo.find((t) => t.tipo === "S.A.S.");
  const topDeptos = e.porDepartamento.slice(0, 5);
  const fraseInteranual =
    e.variacionInteranual !== null && e.mismoMesAnioAnterior !== null
      ? `${variacion(e.variacionInteranual)} contra ${mesNombre} de ${anio - 1}, cuando fueron ${num(e.mismoMesAnioAnterior)}.`
      : "";
  const frasePuesto = e.esMaximoSerie
    ? "Es el mes con más constituciones desde 2017."
    : e.puestoMismoMes === 1
      ? `Es el ${mesNombre} con más constituciones desde 2017.`
      : `Es el ${e.puestoMismoMes}.º ${mesNombre} de los últimos ${e.aniosComparados} años.`;

  const html = layout(`
    <div style="display:none;max-height:0;overflow:hidden;">${esc(fraseInteranual || frasePuesto)}</div>
    <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${VINO};font-weight:bold;">Índice mensual · ${esc(mes)}</div>
    <h1 style="margin:10px 0 4px;font-size:44px;line-height:1;color:#191d20;">${num(e.total)}</h1>
    <p style="margin:0 0 16px;font-size:18px;color:#191d20;">sociedades nuevas en Mendoza en ${esc(mesNombre!)}</p>
    <p style="margin:0 0 24px;line-height:1.5;color:${GRIS};">${esc(fraseInteranual)} ${esc(frasePuesto)}</p>

    ${
      nota
        ? `<p style="margin:0 0 24px;padding:12px 14px;border:1px solid ${VINO};border-radius:12px;font-size:13px;line-height:1.5;color:${GRIS};"><strong style="color:#191d20;">Atención:</strong> ${esc(nota)}</p>`
        : ""
    }

    <div style="font-size:13px;font-weight:bold;margin:0 0 8px;color:#191d20;">Últimos 13 meses</div>
    ${graficoHtml(d.ultimos, e.periodo)}

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0 8px;">
      <tr>
        ${dato(
          `Enero a ${mesNombre} de ${anio}`,
          num(e.acumuladoAnio),
          acumuladoVar !== null ? `${variacion(acumuladoVar)} contra ${anio - 1}` : "",
        )}
        ${dato("Tipo más elegido", sas ? "S.A.S." : (e.porTipo[0]?.tipo ?? "—"), sas ? `${Math.round((sas.cantidad / e.total) * 100)} % de las nuevas` : "")}
      </tr>
    </table>

    ${
      topDeptos.length
        ? `<div style="font-size:13px;font-weight:bold;margin:20px 0 6px;color:#191d20;">Dónde se crearon</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;color:#191d20;">
      ${topDeptos
        .map(
          (x) => `<tr>
        <td style="padding:3px 0;width:40%;">${esc(x.nombre)}</td>
        <td style="padding:3px 0;"><div style="height:8px;width:${Math.max(4, Math.round((x.cantidad / topDeptos[0]!.cantidad) * 100))}%;background:${VINO};border-radius:4px;font-size:0;line-height:0;">&nbsp;</div></td>
        <td align="right" style="padding:3px 0 3px 8px;width:40px;font-weight:bold;">${x.cantidad}</td>
      </tr>`,
        )
        .join("")}
    </table>`
        : ""
    }

    <div style="margin:28px 0 8px;">
      <a href="${urlEdicion}" style="display:inline-block;background:${VINO};color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px;">Ver el índice completo</a>
    </div>
    <p style="margin:8px 0 0;font-size:13px;color:${GRIS};">Con el reparto por tipo y departamento, y la lista de las ${num(e.total)} sociedades.</p>

    <p style="margin:32px 0 0;padding-top:16px;border-top:1px solid #e5e5e5;font-size:11px;line-height:1.5;color:#8a8f93;">
      Contamos cada sociedad en el mes en que el Boletín Oficial de Mendoza publicó su edicto de constitución.
      <a href="${sitioUrl()}/informes/indice-mensual#metodologia" style="color:#8a8f93;">Metodología</a>.<br />
      Recibís este mail porque te anotaste en el Índice mensual de INGcome.
      <a href="${linkBaja}" style="color:#8a8f93;">Darme de baja</a>.
    </p>
  `);

  // Versión en texto plano: mejora la entrega y es lo que leen algunos clientes.
  const texto = [
    `ÍNDICE MENSUAL · ${mes.toUpperCase()}`,
    "",
    `${num(e.total)} sociedades nuevas en Mendoza en ${mesNombre}.`,
    [fraseInteranual, frasePuesto].filter(Boolean).join(" "),
    nota ? `\nAtención: ${nota}` : "",
    "",
    `Enero a ${mesNombre} de ${anio}: ${num(e.acumuladoAnio)}${acumuladoVar !== null ? ` (${variacion(acumuladoVar)} contra ${anio - 1})` : ""}.`,
    "",
    "Últimos 13 meses:",
    ...d.ultimos.map((p) => `  ${nombrePeriodo(p.periodo)}: ${p.total}`),
    "",
    topDeptos.length ? `Dónde se crearon: ${topDeptos.map((x) => `${x.nombre} ${x.cantidad}`).join(", ")}.` : "",
    "",
    `Ver el índice completo: ${urlEdicion}`,
    "",
    "--",
    "Recibís este mail porque te anotaste en el Índice mensual de INGcome.",
    `Darme de baja: ${linkBaja}`,
  ]
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n");

  return { html, texto };
}

interface ResultadoEnvio {
  enviados: number;
  fallidos: number;
}

async function enviar(d: DatosMail, destinatarios: string[], prueba: boolean): Promise<ResultadoEnvio> {
  const asuntoMail = `${prueba ? "[Prueba] " : ""}${asunto(d)}`;
  let enviados = 0;
  let fallidos = 0;
  for (let i = 0; i < destinatarios.length; i += TAMANIO_LOTE) {
    const lote = destinatarios.slice(i, i + TAMANIO_LOTE).map((mail) => {
      const linkBaja = linkBajaLista(mail, "indice_mensual");
      const { html, texto } = armarMail(d, linkBaja);
      return {
        from: mailFrom(),
        to: mail,
        subject: asuntoMail,
        html,
        text: texto,
        // Gmail y Apple Mail muestran un "Anular suscripción" junto al remitente.
        headers: { "List-Unsubscribe": `<${linkBaja}>` },
      };
    });
    try {
      const { error } = await resend().batch.send(lote);
      if (error) throw error;
      enviados += lote.length;
    } catch (err) {
      console.error("[indice] falló un lote del envío:", err);
      fallidos += lote.length;
    }
  }
  return { enviados, fallidos };
}

/** HTML del mail tal como sale, con un link de baja de mentira. */
export async function vistaPreviaIndice(periodo: string): Promise<string | null> {
  const d = await datosDelMail(periodo);
  return d ? armarMail(d, "#baja").html : null;
}

/** Manda la edición a un solo mail, marcada como prueba. null si no hay índice para ese mes. */
export async function enviarPruebaIndice(periodo: string, mail: string): Promise<ResultadoEnvio | null> {
  const d = await datosDelMail(periodo);
  return d ? enviar(d, [mail], true) : null;
}

const MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const indiceEnviosRouter = Router();

// Estado para el admin: última edición cerrada, suscriptores y envíos hechos.
indiceEnviosRouter.get(
  "/",
  asyncHandler(async (_req: Request, res: Response) => {
    const serie = await obtenerSerieIndice();
    const [{ rows: subs }, { rows: envios }] = await Promise.all([
      pool().query<{ n: number }>("SELECT count(*)::int AS n FROM leads_informe WHERE lista = 'indice_mensual'"),
      pool().query<{ periodo: string; prueba: boolean; destinatarios: number; fallidos: number; enviado_el: string }>(
        "SELECT periodo, prueba, destinatarios, fallidos, enviado_el FROM indice_envios ORDER BY enviado_el DESC LIMIT 30",
      ),
    ]);
    res.json({
      ultimoPeriodo: serie.serie.at(-1)?.periodo ?? null,
      suscriptores: subs[0]?.n ?? 0,
      envios: envios.map((e) => ({
        periodo: e.periodo,
        prueba: e.prueba,
        destinatarios: e.destinatarios,
        fallidos: e.fallidos,
        enviadoEl: e.enviado_el,
      })),
    });
  }),
);

// Vista previa en el navegador (el admin la abre en otra pestaña).
indiceEnviosRouter.get(
  "/vista-previa/:periodo",
  asyncHandler(async (req: Request, res: Response) => {
    const html = await vistaPreviaIndice(String(req.params.periodo));
    if (!html) return res.status(404).send("No hay índice para ese mes.");
    res.type("html").send(html);
  }),
);

indiceEnviosRouter.post(
  "/prueba",
  asyncHandler(async (req: Request, res: Response) => {
    const periodo = String(req.body?.periodo ?? "");
    const mail = typeof req.body?.mail === "string" && req.body.mail.trim() ? req.body.mail.trim().toLowerCase() : req.usuario!.mail;
    if (!MAIL_RE.test(mail)) return res.status(400).json({ error: "Mail inválido." });
    const r = await enviarPruebaIndice(periodo, mail);
    if (!r) return res.status(404).json({ error: "No hay índice para ese mes." });
    await pool().query(
      "INSERT INTO indice_envios (periodo, prueba, destinatarios, fallidos, enviado_por) VALUES ($1, true, $2, $3, $4)",
      [periodo, r.enviados, r.fallidos, req.usuario!.id],
    );
    if (r.fallidos) return res.status(502).json({ error: "Resend rechazó el envío. Ver el log del backend." });
    res.json({ ok: true, mail });
  }),
);

indiceEnviosRouter.post(
  "/enviar",
  asyncHandler(async (req: Request, res: Response) => {
    const periodo = String(req.body?.periodo ?? "");
    const d = await datosDelMail(periodo);
    if (!d) return res.status(404).json({ error: "No hay índice para ese mes." });

    // Reserva el envío antes de mandar: si llega un segundo pedido (doble
    // clic), choca contra el índice único y no sale nada dos veces.
    const { rows } = await pool().query<{ id: string }>(
      `INSERT INTO indice_envios (periodo, prueba, destinatarios, enviado_por)
       VALUES ($1, false, 0, $2) ON CONFLICT (periodo) WHERE NOT prueba DO NOTHING RETURNING id`,
      [periodo, req.usuario!.id],
    );
    if (!rows[0]) return res.status(409).json({ error: `La edición de ${nombrePeriodo(periodo)} ya se envió.` });

    const { rows: subs } = await pool().query<{ mail: string }>(
      "SELECT mail FROM leads_informe WHERE lista = 'indice_mensual' ORDER BY id",
    );
    const r = await enviar(d, subs.map((s) => s.mail), false);
    await pool().query("UPDATE indice_envios SET destinatarios = $1, fallidos = $2 WHERE id = $3", [
      r.enviados,
      r.fallidos,
      rows[0].id,
    ]);
    res.json({ ok: true, enviados: r.enviados, fallidos: r.fallidos });
  }),
);
