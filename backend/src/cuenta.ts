import bcrypt from "bcryptjs";
import { type Request, type Response, Router } from "express";
import { asyncHandler } from "./asyncHandler.js";
import { BCRYPT_ROUNDS, clearCookies, hashToken, MIN_PASSWORD, pool, requireUsuario } from "./auth.js";
import { esLista } from "./leads.js";
import { enviarCuentaEliminada } from "./mail.js";

// «Mi cuenta» (/cuenta). Plan: docs/plan_mi_cuenta.md.
//
// Se monta en /api/auth/cuenta y no en /api/cuenta porque la cookie del
// refresh token solo viaja a /api/auth (auth.ts): es lo que identifica la
// sesión actual, para cerrar "todas las otras" sin cerrar esta.

export const cuentaRouter = Router();
cuentaRouter.use(requireUsuario());

const MAX_NOMBRE = 80;
const ULTIMOS_ACTIVIDAD = 20;
const MOTIVOS = ["no_lo_uso", "no_encontre_lo_que_buscaba", "privacidad", "muchos_mails", "otro"] as const;

/** hash del refresh token de este navegador, o null. */
function sesionActual(req: Request): string | null {
  const raw = req.cookies?.refresh_token;
  return typeof raw === "string" && raw ? hashToken(raw) : null;
}

async function cerrarOtrasSesiones(usuarioId: string, actual: string | null): Promise<void> {
  await pool().query(
    `UPDATE sesiones SET revocada_el = now()
      WHERE usuario_id = $1 AND revocada_el IS NULL AND ($2::text IS NULL OR token_hash <> $2)`,
    [usuarioId, actual],
  );
}

async function verificarContrasena(usuarioId: string, contrasena: unknown): Promise<boolean> {
  if (typeof contrasena !== "string" || !contrasena) return false;
  const { rows } = await pool().query<{ contrasena_hash: string }>(
    "SELECT contrasena_hash FROM usuarios WHERE id = $1",
    [usuarioId],
  );
  return rows[0] ? bcrypt.compare(contrasena, rows[0].contrasena_hash) : false;
}

cuentaRouter.get(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const u = req.usuario!;
    const { rows } = await pool().query<{
      creado_el: string;
      sesiones: number;
      alertas: number;
      listas: string[] | null;
    }>(
      `SELECT u.creado_el,
              (SELECT count(*)::int FROM sesiones s
                WHERE s.usuario_id = u.id AND s.revocada_el IS NULL AND s.expira_el > now()) AS sesiones,
              (SELECT count(*)::int FROM suscripciones_notificacion n WHERE n.usuario_id = u.id AND n.activa) AS alertas,
              (SELECT array_agg(l.lista ORDER BY l.lista) FROM leads_informe l WHERE l.mail = u.mail) AS listas
         FROM usuarios u WHERE u.id = $1`,
      [u.id],
    );
    const f = rows[0]!;
    res.json({
      nombre: u.nombre,
      mail: u.mail,
      plan: u.plan,
      admin: u.admin,
      creadoEl: f.creado_el,
      sesionesAbiertas: f.sesiones,
      alertasActivas: f.alertas,
      // La vieja "radiografia" ya no se manda: no se muestra.
      listas: (f.listas ?? []).filter(esLista),
    });
  }),
);

cuentaRouter.patch(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const nombre = typeof req.body?.nombre === "string" ? req.body.nombre.trim().replace(/\s+/g, " ") : "";
    if (!nombre || nombre.length > MAX_NOMBRE) {
      return res.status(400).json({ error: `El nombre tiene que tener entre 1 y ${MAX_NOMBRE} caracteres.` });
    }
    await pool().query("UPDATE usuarios SET nombre = $1 WHERE id = $2", [nombre, req.usuario!.id]);
    // El access token lleva el nombre en sus claims, pero /me siempre relee
    // la base: el front llama a refrescar() y la barra se actualiza.
    res.json({ ok: true, nombre });
  }),
);

cuentaRouter.post(
  "/contrasena",
  asyncHandler(async (req: Request, res: Response) => {
    const nueva = typeof req.body?.nueva === "string" ? req.body.nueva : "";
    if (nueva.length < MIN_PASSWORD) {
      return res.status(400).json({ error: `La contraseña nueva debe tener al menos ${MIN_PASSWORD} caracteres.` });
    }
    if (!(await verificarContrasena(req.usuario!.id, req.body?.actual))) {
      return res.status(400).json({ error: "La contraseña actual no es correcta." });
    }
    const hash = await bcrypt.hash(nueva, BCRYPT_ROUNDS);
    await pool().query("UPDATE usuarios SET contrasena_hash = $1 WHERE id = $2", [hash, req.usuario!.id]);
    // Si alguien más tenía la contraseña vieja, queda afuera; este navegador sigue.
    await cerrarOtrasSesiones(req.usuario!.id, sesionActual(req));
    res.json({ ok: true });
  }),
);

cuentaRouter.post(
  "/cerrar-sesiones",
  asyncHandler(async (req: Request, res: Response) => {
    await cerrarOtrasSesiones(req.usuario!.id, sesionActual(req));
    res.json({ ok: true });
  }),
);

cuentaRouter.get(
  "/actividad",
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.usuario!.id;
    const [{ rows: busquedas }, { rows: descargas }] = await Promise.all([
      pool().query<{ tipo: string; termino: string | null; resultados: number; creado_el: string }>(
        `SELECT tipo, termino, resultados, creado_el FROM historial_busquedas
          WHERE usuario_id = $1 ORDER BY creado_el DESC LIMIT ${ULTIMOS_ACTIVIDAD}`,
        [id],
      ),
      pool().query<{ tipo: string; entidad_id: string | null; entidad_nombre: string | null; formato: string; creado_el: string }>(
        `SELECT tipo, entidad_id::text, entidad_nombre, formato, creado_el FROM historial_descargas
          WHERE usuario_id = $1 ORDER BY creado_el DESC LIMIT ${ULTIMOS_ACTIVIDAD}`,
        [id],
      ),
    ]);
    res.json({
      busquedas: busquedas.map((b) => ({ tipo: b.tipo, termino: b.termino, resultados: b.resultados, creadoEl: b.creado_el })),
      descargas: descargas.map((d) => ({
        tipo: d.tipo,
        entidadId: d.entidad_id,
        entidadNombre: d.entidad_nombre,
        formato: d.formato,
        creadoEl: d.creado_el,
      })),
    });
  }),
);

cuentaRouter.delete(
  "/actividad",
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.usuario!.id;
    await pool().query("DELETE FROM historial_busquedas WHERE usuario_id = $1", [id]);
    await pool().query("DELETE FROM historial_descargas WHERE usuario_id = $1", [id]);
    res.json({ ok: true });
  }),
);

cuentaRouter.put(
  "/listas",
  asyncHandler(async (req: Request, res: Response) => {
    const { lista, activa } = req.body ?? {};
    if (!esLista(lista) || typeof activa !== "boolean") {
      return res.status(400).json({ error: "Lista o valor inválido." });
    }
    const mail = req.usuario!.mail;
    if (activa) {
      await pool().query(
        "INSERT INTO leads_informe (mail, lista) VALUES ($1, $2) ON CONFLICT (mail, lista) DO NOTHING",
        [mail, lista],
      );
    } else {
      await pool().query("DELETE FROM leads_informe WHERE mail = $1 AND lista = $2", [mail, lista]);
    }
    res.json({ ok: true });
  }),
);

// Derecho de acceso (Ley 25.326): todo lo que guardamos de la cuenta.
cuentaRouter.get(
  "/exportar",
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.usuario!.id;
    const q = <T extends object>(sql: string, params: unknown[] = [id]) =>
      pool().query<T>(sql, params).then((r) => r.rows);
    const [usuario, sesiones, alertas, busquedas, descargas, listas] = await Promise.all([
      q("SELECT nombre, mail, plan, admin, creado_el FROM usuarios WHERE id = $1"),
      q("SELECT creado_el, expira_el, revocada_el FROM sesiones WHERE usuario_id = $1 ORDER BY creado_el"),
      q(
        `SELECT n.activa, n.creada_el, s.nombre AS sociedad, p.nombre AS persona, n.documento
           FROM suscripciones_notificacion n
           LEFT JOIN sociedades s ON s.id = n.sociedad_id
           LEFT JOIN personas_fisicas p ON p.id = n.persona_id
          WHERE n.usuario_id = $1 ORDER BY n.creada_el`,
      ),
      q("SELECT tipo, termino, resultados, creado_el FROM historial_busquedas WHERE usuario_id = $1 ORDER BY creado_el"),
      q(
        "SELECT tipo, entidad_id, entidad_nombre, formato, creado_el FROM historial_descargas WHERE usuario_id = $1 ORDER BY creado_el",
      ),
      q("SELECT lista, creado_el FROM leads_informe WHERE mail = $1 ORDER BY creado_el", [req.usuario!.mail]),
    ]);
    res.setHeader("Content-Disposition", 'attachment; filename="mis-datos-ingcome.json"');
    res.json({
      generadoEl: new Date().toISOString(),
      nota: "Todo lo que INGcome guarda asociado a tu cuenta. La contraseña se guarda solo como hash y no se incluye.",
      cuenta: usuario[0],
      sesiones,
      alertas,
      historialBusquedas: busquedas,
      historialDescargas: descargas,
      listasDeMail: listas,
    });
  }),
);

cuentaRouter.delete(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const u = req.usuario!;
    // Un admin no se borra desde acá: el sitio podría quedarse sin admins.
    if (u.admin) {
      return res.status(403).json({ error: "Las cuentas de administrador no se eliminan desde acá." });
    }
    if (req.body?.confirmacion !== "ELIMINAR") {
      return res.status(400).json({ error: "Escribí ELIMINAR para confirmar." });
    }
    if (!(await verificarContrasena(u.id, req.body?.contrasena))) {
      return res.status(400).json({ error: "La contraseña no es correcta." });
    }
    const motivo = (MOTIVOS as readonly string[]).includes(req.body?.motivo) ? req.body.motivo : null;

    const cliente = await pool().connect();
    try {
      await cliente.query("BEGIN");
      // Registro anónimo (migración 063): ni mail, ni nombre, ni id.
      await cliente.query(
        `INSERT INTO cuentas_eliminadas (dias_de_cuenta, alertas_activas, motivo)
         SELECT GREATEST(0, (now()::date - creado_el::date)),
                (SELECT count(*) FROM suscripciones_notificacion WHERE usuario_id = $1 AND activa),
                $2
           FROM usuarios WHERE id = $1`,
        [u.id, motivo],
      );
      // Las listas van por mail, no por usuario: no las alcanza el CASCADE.
      await cliente.query("DELETE FROM leads_informe WHERE mail = $1", [u.mail]);
      // Sesiones, resets, alertas e historial caen por ON DELETE CASCADE.
      await cliente.query("DELETE FROM usuarios WHERE id = $1", [u.id]);
      await cliente.query("COMMIT");
    } catch (err) {
      await cliente.query("ROLLBACK");
      throw err;
    } finally {
      cliente.release();
    }

    clearCookies(res);
    void enviarCuentaEliminada({ mail: u.mail, nombre: u.nombre });
    res.json({ ok: true });
  }),
);
