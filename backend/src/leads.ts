import { createHmac, timingSafeEqual } from "node:crypto";
import { type Request, type Response, Router } from "express";
import { asyncHandler } from "./asyncHandler.js";
import { jwtSecret, pool } from "./auth.js";

// Endpoint público (sin auth) para el lead magnet de la landing: solo pide
// el mail, sin cuenta ni password — la fricción mínima es el punto.
export const leadsRouter = Router();

const MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Listas válidas (mismo CHECK que la migración 062). Sin `lista` en el body
// va a la del Índice mensual, que reemplazó a la Radiografía trimestral.
export const LISTAS = ["indice_mensual", "radar_pro", "autoridades_vigentes"] as const;
export type Lista = (typeof LISTAS)[number];

export function esLista(valor: unknown): valor is Lista {
  return typeof valor === "string" && (LISTAS as readonly string[]).includes(valor);
}

// Baja desde el mail, sin sesión: la mayoría de los anotados no tiene
// cuenta. El token es un HMAC de mail + lista, así que no hace falta
// guardarlo y no sirve para dar de baja a otro mail ni otra lista.
function tokenBaja(mail: string, lista: Lista): string {
  return createHmac("sha256", jwtSecret()).update(`baja-lista:${mail}:${lista}`).digest("hex");
}

/** Link para el pie de cada mail que se mande a una lista. */
export function linkBajaLista(mail: string, lista: Lista): string {
  const base = process.env.FRONTEND_URL ?? "http://localhost:5173";
  const q = new URLSearchParams({ mail, lista, token: tokenBaja(mail, lista) });
  return `${base}/baja?${q.toString()}`;
}

leadsRouter.post(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const mail = typeof req.body?.mail === "string" ? req.body.mail.trim().toLowerCase() : "";
    if (!MAIL_RE.test(mail)) {
      return res.status(400).json({ error: "El mail no es válido." });
    }

    const lista = req.body?.lista ?? "indice_mensual";
    if (!esLista(lista)) {
      return res.status(400).json({ error: "Lista desconocida." });
    }

    await pool().query(
      "INSERT INTO leads_informe (mail, lista) VALUES ($1, $2) ON CONFLICT (mail, lista) DO NOTHING",
      [mail, lista],
    );

    return res.status(201).json({ ok: true });
  }),
);

leadsRouter.post(
  "/baja",
  asyncHandler(async (req: Request, res: Response) => {
    const mail = typeof req.body?.mail === "string" ? req.body.mail.trim().toLowerCase() : "";
    const lista = req.body?.lista;
    const token = typeof req.body?.token === "string" ? req.body.token : "";
    if (!MAIL_RE.test(mail) || !esLista(lista)) {
      return res.status(400).json({ error: "El link de baja está incompleto." });
    }
    const esperado = Buffer.from(tokenBaja(mail, lista));
    const recibido = Buffer.from(token);
    if (esperado.length !== recibido.length || !timingSafeEqual(esperado, recibido)) {
      return res.status(400).json({ error: "El link de baja no es válido." });
    }
    await pool().query("DELETE FROM leads_informe WHERE mail = $1 AND lista = $2", [mail, lista]);
    return res.json({ ok: true });
  }),
);
