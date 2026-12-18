import { type Request, type Response, Router } from "express";
import { asyncHandler } from "./asyncHandler.js";
import { pool } from "./auth.js";

// Endpoint público (sin auth) para el lead magnet de la landing: solo pide
// el mail, sin cuenta ni password — la fricción mínima es el punto.
export const leadsRouter = Router();

const MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Listas válidas (mismo CHECK que la migración 062). Sin `lista` en el body
// va a la del Índice mensual, que reemplazó a la Radiografía trimestral.
const LISTAS = ["indice_mensual", "radar_pro", "autoridades_vigentes"] as const;
type Lista = (typeof LISTAS)[number];

leadsRouter.post(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const mail = typeof req.body?.mail === "string" ? req.body.mail.trim().toLowerCase() : "";
    if (!MAIL_RE.test(mail)) {
      return res.status(400).json({ error: "El mail no es válido." });
    }

    const lista: Lista = req.body?.lista ?? "indice_mensual";
    if (!LISTAS.includes(lista)) {
      return res.status(400).json({ error: "Lista desconocida." });
    }

    await pool().query(
      "INSERT INTO leads_informe (mail, lista) VALUES ($1, $2) ON CONFLICT (mail, lista) DO NOTHING",
      [mail, lista],
    );

    return res.status(201).json({ ok: true });
  }),
);
