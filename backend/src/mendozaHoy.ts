import { Router, type Request, type Response } from "express";
import { Pool } from "pg";
import { asyncHandler } from "./asyncHandler.js";

// "Mendoza hoy": lo que se constituyó en los últimos días, para la landing
// (bloques A y E de docs/plan_mejora_landing.md) y su HTML de servidor
// (seo.ts, ruta "/").
//
// Criterio: una sociedad entra en la ventana si la PRIMERA publicación de su
// edicto de constitución cae dentro (una republicación de un edicto viejo no
// la hace "nueva"). Es el mismo criterio que constituciones_recientes del
// servidor MCP. Las ventanas se cuentan hacia atrás desde el último boletín
// cargado, no desde hoy: un fin de semana o un feriado no las vacían.
//
// Solo sociedades, nunca personas (Ley 25.326). Usa boletin_api: la RLS de
// habeas data aplica sola; igual se filtra oculta explícito.

let poolSingleton: Pool | null = null;
function pool(): Pool {
  if (!poolSingleton) {
    poolSingleton = new Pool({ connectionString: process.env.DATABASE_URL_API, max: 2 });
  }
  return poolSingleton;
}

export interface ConstitucionReciente {
  id: string;
  nombre: string;
  tipo: string | null;
  departamento: string | null;
  publicada: string;
}

export interface MendozaHoy {
  /** Fecha del último boletín cargado (YYYY-MM-DD): el "hoy" de las ventanas. */
  referencia: string | null;
  ultimos7: number;
  ultimos30: number;
  /** Últimos 30 días, de mayor a menor. Sin departamento cargado no entra. */
  porDepartamento: Array<{ nombre: string; cantidad: number }>;
  /** Últimos 30 días, de mayor a menor (abreviatura: S.A.S., S.R.L., ...). */
  porTipo: Array<{ tipo: string; cantidad: number }>;
  sinDepartamento: number;
  ultimas: ConstitucionReciente[];
}

const ULTIMAS = 24;
const TTL_MS = 10 * 60 * 1000;
let cache: { valor: MendozaHoy; vence: number } | null = null;

export async function obtenerMendozaHoy(): Promise<MendozaHoy> {
  if (cache && cache.vence > Date.now()) return cache.valor;

  const base = `
    WITH ref AS (SELECT max(fecha) AS hoy FROM boletines),
    ventana AS (
      SELECT a.sociedad_id, min(a.fecha_publicacion) AS primera
        FROM actos a
        JOIN tipos_acto ta ON ta.id = a.tipo_acto_id AND ta.nombre = 'Constitucion'
       WHERE a.sociedad_id IN (
               SELECT a2.sociedad_id FROM actos a2
                 JOIN tipos_acto t2 ON t2.id = a2.tipo_acto_id AND t2.nombre = 'Constitucion'
                WHERE a2.fecha_publicacion > (SELECT hoy FROM ref) - 30
                  AND a2.fecha_publicacion <= (SELECT hoy FROM ref))
       GROUP BY a.sociedad_id
      HAVING min(a.fecha_publicacion) > (SELECT hoy FROM ref) - 30
    ),
    filas AS (
      SELECT s.id, s.nombre, v.primera,
             coalesce(ts.abreviatura, ts.nombre) AS tipo,
             dep.nombre AS departamento
        FROM ventana v
        JOIN sociedades s ON s.id = v.sociedad_id AND s.oculta = FALSE
        LEFT JOIN tipos_sociedad ts ON ts.id = s.tipo_sociedad_id
        LEFT JOIN domicilios d ON d.id = s.domicilio_id
        LEFT JOIN localidades loc ON loc.id = d.localidad_id
        LEFT JOIN departamentos dep ON dep.id = loc.departamento_id
    )`;

  const [{ rows: resumen }, { rows: ultimas }] = await Promise.all([
    pool().query<{
      referencia: string | null;
      ultimos7: number;
      ultimos30: number;
      sin_departamento: number;
      por_departamento: Array<{ nombre: string; cantidad: number }> | null;
      por_tipo: Array<{ tipo: string; cantidad: number }> | null;
    }>(`${base}
      SELECT to_char((SELECT hoy FROM ref), 'YYYY-MM-DD') AS referencia,
             (SELECT count(*)::int FROM filas WHERE primera > (SELECT hoy FROM ref) - 7) AS ultimos7,
             (SELECT count(*)::int FROM filas) AS ultimos30,
             (SELECT count(*)::int FROM filas WHERE departamento IS NULL) AS sin_departamento,
             (SELECT json_agg(json_build_object('nombre', departamento, 'cantidad', n) ORDER BY n DESC, departamento)
                FROM (SELECT departamento, count(*)::int AS n FROM filas
                       WHERE departamento IS NOT NULL GROUP BY 1) x) AS por_departamento,
             (SELECT json_agg(json_build_object('tipo', tipo, 'cantidad', n) ORDER BY n DESC, tipo)
                FROM (SELECT coalesce(tipo, 'Sin tipo') AS tipo, count(*)::int AS n FROM filas GROUP BY 1) x) AS por_tipo`),
    pool().query<{ id: string; nombre: string; tipo: string | null; departamento: string | null; publicada: string }>(
      `${base}
       SELECT id::text AS id, nombre, tipo, departamento, to_char(primera, 'YYYY-MM-DD') AS publicada
         FROM filas
        ORDER BY primera DESC, id DESC
        LIMIT ${ULTIMAS}`,
    ),
  ]);

  const r = resumen[0];
  const valor: MendozaHoy = {
    referencia: r?.referencia ?? null,
    ultimos7: r?.ultimos7 ?? 0,
    ultimos30: r?.ultimos30 ?? 0,
    sinDepartamento: r?.sin_departamento ?? 0,
    porDepartamento: r?.por_departamento ?? [],
    porTipo: r?.por_tipo ?? [],
    ultimas,
  };
  cache = { valor, vence: Date.now() + TTL_MS };
  return valor;
}

export const mendozaHoyRouter = Router();

mendozaHoyRouter.get(
  "/",
  asyncHandler(async (_req: Request, res: Response) => {
    res.json(await obtenerMendozaHoy());
  }),
);
