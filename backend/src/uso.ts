import { type Request, type Response, Router } from "express";
import rateLimit from "express-rate-limit";
import { asyncHandler } from "./asyncHandler.js";
import { pool } from "./auth.js";
import { TIPOS_VALIDOS as TIPOS_DESCARGA } from "./descargas.js";

// Uso anónimo: qué busca y qué descarga la gente, sin saber quién (ver la
// migración 058). Este módulo NO lee req.usuario, cookies ni req.ip: lo único
// que se guarda es lo que está en las tablas uso_busquedas / uso_descargas.
//
// Lo llama el navegador (fire-and-forget, sin cookies) después de cada
// búsqueda o descarga. Registrar desde el navegador y no desde el servidor deja
// afuera a los bots, que no ejecutan el JavaScript de la página.

export const usoRouter = Router();

// Abuso: el límite global de /api es 120/min por IP; acá es más bajo. La IP
// vive solo en la memoria del limitador, no se guarda.
usoRouter.use(
  rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: false,
    legacyHeaders: false,
    message: { error: "Demasiadas solicitudes." },
  }),
);

const TIPOS_BUSQUEDA = new Set(["sociedad_nombre", "sociedad_cuit", "sociedad_avanzada", "persona_avanzada"]);
const FORMATOS = new Set(["pdf", "excel"]);
const MAX_TERMINO = 100;
const CONSERVAR_MESES = 12;

/**
 * Texto que se guarda de una búsqueda, o null si no corresponde guardarlo.
 *   - CUIT: solo los 2 primeros dígitos (persona o empresa).
 *   - Resto: minúsculas, espacios colapsados, hasta 100 caracteres; si parece un
 *     DNI o CUIT escrito en el cuadro de nombre, no se guarda.
 */
export function normalizarTermino(tipo: string, bruto: unknown): string | null {
  if (typeof bruto !== "string") return null;
  if (tipo === "sociedad_cuit") {
    const prefijo = bruto.replace(/\D/g, "").slice(0, 2);
    return prefijo.length === 2 ? prefijo : null;
  }
  const texto = bruto.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase().slice(0, MAX_TERMINO);
  if (!texto) return null;
  if (/\d{7,}/.test(texto.replace(/[.\-\s]/g, ""))) return null;
  return texto;
}

usoRouter.post(
  "/busqueda",
  asyncHandler(async (req: Request, res: Response) => {
    const tipo = typeof req.body?.tipo === "string" ? req.body.tipo : "";
    if (!TIPOS_BUSQUEDA.has(tipo)) return res.status(400).json({ error: "Tipo de búsqueda inválido." });
    const resultados = Number.isFinite(req.body?.resultados) ? Math.max(0, Math.trunc(req.body.resultados)) : 0;

    await pool()
      .query("INSERT INTO uso_busquedas (tipo, termino, resultados) VALUES ($1, $2, $3)", [
        tipo,
        normalizarTermino(tipo, req.body?.termino),
        resultados,
      ])
      .catch((err) => console.error("[uso] no se pudo registrar la búsqueda:", err));
    return res.status(204).end();
  }),
);

usoRouter.post(
  "/descarga",
  asyncHandler(async (req: Request, res: Response) => {
    const tipo = typeof req.body?.tipo === "string" ? req.body.tipo : "";
    const formato = typeof req.body?.formato === "string" ? req.body.formato : "";
    if (!TIPOS_DESCARGA.has(tipo)) return res.status(400).json({ error: "Tipo de descarga inválido." });
    if (!FORMATOS.has(formato)) return res.status(400).json({ error: "Formato de descarga inválido." });
    // El id solo sirve para fichas, el anuario (el año) y el índice mensual
    // (el período como AAAAMM).
    const conEntidad =
      tipo === "sociedad" || tipo === "persona" || tipo === "informe_anuario" || tipo === "informe_indice_mensual";
    const entidadId = conEntidad && Number.isFinite(req.body?.entidadId) ? Math.trunc(req.body.entidadId) : null;

    await pool()
      .query("INSERT INTO uso_descargas (tipo, formato, entidad_id) VALUES ($1, $2, $3)", [tipo, formato, entidadId])
      .catch((err) => console.error("[uso] no se pudo registrar la descarga:", err));
    return res.status(204).end();
  }),
);

/** Borra lo que tenga más de 12 meses (cron diario en server.ts). */
export async function limpiarUsoAntiguo(): Promise<void> {
  const intervalo = `${CONSERVAR_MESES} months`;
  await pool().query("DELETE FROM uso_busquedas WHERE hora < now() - $1::interval", [intervalo]);
  await pool().query("DELETE FROM uso_descargas WHERE hora < now() - $1::interval", [intervalo]);
}

// ── Reporte para el admin ────────────────────────────────────────────────

const ZONA = "America/Argentina/Mendoza";
const TOP = 30;

export interface UsoAdmin {
  desde: string;
  hasta: string;
  /** "dia" hasta ~3 meses de rango; "mes" para rangos más largos. */
  granularidad: "dia" | "mes";
  periodos: { periodo: string; busquedas: number; sinResultados: number; descargas: number }[];
  busquedasPorTipo: { tipo: string; n: number; sinResultados: number }[];
  topTerminos: { tipo: string; termino: string; n: number; resultadosPromedio: number }[];
  /** Términos que no devolvieron nada: datos que le faltan a la base. */
  sinResultados: { tipo: string; termino: string; n: number }[];
  /** Búsquedas por CUIT según el tipo de CUIT. */
  cuits: { clase: "persona" | "empresa" | "otro"; n: number; sinResultados: number }[];
  descargasPorTipo: { tipo: string; formato: string; n: number }[];
  topFichas: { tipo: "sociedad" | "persona"; id: string; nombre: string; n: number }[];
  /** Primer registro guardado (la base lo conserva 12 meses). */
  primerRegistro: string | null;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function hoyMendoza(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: ZONA });
}

function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export async function obtenerUsoAdmin(desdeParam?: string, hastaParam?: string): Promise<UsoAdmin> {
  const hasta = hastaParam && FECHA.test(hastaParam) ? hastaParam : hoyMendoza();
  let desde = desdeParam && FECHA.test(desdeParam) ? desdeParam : sumarDias(hasta, -29);

  // El gráfico no arranca antes del primer registro ("Todo" pasa una fecha lejana).
  const { rows: primero } = await pool().query<{ m: string | null; dia: string | null }>(
    `SELECT m::text AS m, to_char(m AT TIME ZONE '${ZONA}', 'YYYY-MM-DD') AS dia
       FROM (SELECT least((SELECT min(hora) FROM uso_busquedas), (SELECT min(hora) FROM uso_descargas)) AS m) t`,
  );
  const primerDia = primero[0]?.dia ?? null;
  if (primerDia && desde < primerDia) desde = primerDia > hasta ? hasta : primerDia;
  const dias = Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000) + 1;
  const granularidad = dias <= 92 ? "dia" : "mes";
  const campo = granularidad === "dia" ? "day" : "month"; // lista cerrada, va al SQL

  // Rango en hora de Mendoza: desde 00:00 del primer día hasta 00:00 del siguiente al último.
  const rangoDe = (col: string) =>
    `${col} >= ($1::date)::timestamp AT TIME ZONE '${ZONA}'
     AND ${col} < (($2::date) + 1)::timestamp AT TIME ZONE '${ZONA}'`;
  const enRango = rangoDe("hora");
  const rango = [desde, hasta];
  const q = <T extends object>(sql: string) => pool().query<T>(sql, rango).then((r) => r.rows);
  const periodoSql = `to_char(date_trunc('${campo}', hora AT TIME ZONE '${ZONA}'), 'YYYY-MM-DD')`;

  const [busPeriodo, desPeriodo, porTipo, terminos, sinRes, cuits, desTipo, fichas] = await Promise.all([
    q<{ p: string; n: number; sin: number }>(
      `SELECT ${periodoSql} AS p, count(*)::int AS n, (count(*) FILTER (WHERE resultados = 0))::int AS sin
         FROM uso_busquedas WHERE ${enRango} GROUP BY 1`,
    ),
    q<{ p: string; n: number }>(`SELECT ${periodoSql} AS p, count(*)::int AS n FROM uso_descargas WHERE ${enRango} GROUP BY 1`),
    q<{ tipo: string; n: number; sin: number }>(
      `SELECT tipo, count(*)::int AS n, (count(*) FILTER (WHERE resultados = 0))::int AS sin
         FROM uso_busquedas WHERE ${enRango} GROUP BY 1 ORDER BY 2 DESC`,
    ),
    q<{ tipo: string; termino: string; n: number; prom: number }>(
      `SELECT tipo, termino, count(*)::int AS n, round(avg(resultados))::int AS prom
         FROM uso_busquedas
        WHERE ${enRango} AND termino IS NOT NULL AND tipo <> 'sociedad_cuit'
        GROUP BY 1, 2 ORDER BY 3 DESC, 2 LIMIT ${TOP}`,
    ),
    q<{ tipo: string; termino: string; n: number }>(
      `SELECT tipo, termino, count(*)::int AS n
         FROM uso_busquedas
        WHERE ${enRango} AND termino IS NOT NULL AND tipo <> 'sociedad_cuit' AND resultados = 0
        GROUP BY 1, 2 ORDER BY 3 DESC, 2 LIMIT ${TOP}`,
    ),
    q<{ clase: "persona" | "empresa" | "otro"; n: number; sin: number }>(
      `SELECT CASE WHEN termino IN ('20', '23', '24', '27') THEN 'persona'
                   WHEN termino IN ('30', '33', '34') THEN 'empresa'
                   ELSE 'otro' END AS clase,
              count(*)::int AS n, (count(*) FILTER (WHERE resultados = 0))::int AS sin
         FROM uso_busquedas WHERE ${enRango} AND tipo = 'sociedad_cuit' GROUP BY 1 ORDER BY 2 DESC`,
    ),
    q<{ tipo: string; formato: string; n: number }>(
      `SELECT tipo, formato, count(*)::int AS n FROM uso_descargas WHERE ${enRango} GROUP BY 1, 2 ORDER BY 3 DESC`,
    ),
    // Las fichas ocultas (bajas) no figuran, ni siquiera con su cuenta.
    q<{ tipo: "sociedad" | "persona"; id: string; nombre: string; n: number }>(
      `SELECT d.tipo, d.entidad_id::text AS id, coalesce(s.nombre, p.nombre) AS nombre, count(*)::int AS n
         FROM uso_descargas d
         LEFT JOIN sociedades s ON d.tipo = 'sociedad' AND s.id = d.entidad_id
         LEFT JOIN personas_fisicas p ON d.tipo = 'persona' AND p.id = d.entidad_id
        WHERE ${rangoDe("d.hora")}
          AND d.tipo IN ('sociedad', 'persona')
          AND coalesce(s.oculta, p.oculta, false) = false
          AND coalesce(s.nombre, p.nombre) IS NOT NULL
        GROUP BY 1, 2, 3 ORDER BY 4 DESC, 3 LIMIT 20`,
    ),
  ]);

  // Períodos sin movimiento figuran en cero.
  const mapa = new Map<string, { busquedas: number; sinResultados: number; descargas: number }>();
  const ponerCero = (p: string) => {
    if (!mapa.has(p)) mapa.set(p, { busquedas: 0, sinResultados: 0, descargas: 0 });
    return mapa.get(p)!;
  };
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) ponerCero(granularidad === "dia" ? d : `${d.slice(0, 7)}-01`);
  for (const r of busPeriodo) Object.assign(ponerCero(r.p), { busquedas: r.n, sinResultados: r.sin });
  for (const r of desPeriodo) ponerCero(r.p).descargas = r.n;

  return {
    desde,
    hasta,
    granularidad,
    periodos: [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([periodo, v]) => ({ periodo, ...v })),
    busquedasPorTipo: porTipo.map((r) => ({ tipo: r.tipo, n: r.n, sinResultados: r.sin })),
    topTerminos: terminos.map((r) => ({ tipo: r.tipo, termino: r.termino, n: r.n, resultadosPromedio: r.prom })),
    sinResultados: sinRes,
    cuits: cuits.map((r) => ({ clase: r.clase, n: r.n, sinResultados: r.sin })),
    descargasPorTipo: desTipo,
    topFichas: fichas,
    primerRegistro: primero[0]?.m ?? null,
  };
}
