import { Router, type Request, type Response } from "express";
import { Pool } from "pg";
import { asyncHandler } from "./asyncHandler.js";

// Índice mensual de constitución de sociedades en Mendoza
// (/informes/indice-mensual). Plan y validación: docs/plan_mejora_landing.md
// §7 (bloque B) y §13.
//
// MÉTODO. Cada sociedad cuenta UNA vez, en el mes de la PRIMERA publicación
// de su edicto de constitución en el Boletín Oficial (una republicación no la
// vuelve a contar). Se eligió la fecha de publicación y no la del contrato
// porque así la cifra de un mes queda cerrada apenas termina el mes: contando
// por contrato, el mes sigue creciendo durante semanas con los edictos que
// se publican tarde (en 2025 el 10 % se publicó más de 35 días después de
// firmado). Por eso el índice puede no coincidir con el anuario, que cuenta
// por fecha de contrato.
//
// La serie arranca en febrero de 2017: la base empieza con el boletín del
// 20/01/2017, así que enero de 2017 está incompleto.
//
// Solo sociedades y agregados, nunca personas (Ley 25.326). Usa boletin_api:
// la RLS de habeas data aplica sola; igual se filtra oculta explícito.

let poolSingleton: Pool | null = null;
function pool(): Pool {
  if (!poolSingleton) {
    poolSingleton = new Pool({ connectionString: process.env.DATABASE_URL_API, max: 2 });
  }
  return poolSingleton;
}

export const PRIMER_PERIODO = "2017-02";
const TTL_MS = 60 * 60 * 1000;

// Una fila por sociedad constituida, con el mes de su primera publicación.
const SQL_C = `
  WITH c AS (
    SELECT s.id, s.nombre, min(a.fecha_publicacion) AS pub,
           coalesce(ts.abreviatura, ts.nombre, 'Sin tipo') AS tipo,
           dep.nombre AS departamento
      FROM sociedades s
      JOIN actos a ON a.sociedad_id = s.id
      JOIN tipos_acto ta ON ta.id = a.tipo_acto_id AND ta.nombre = 'Constitucion'
      LEFT JOIN tipos_sociedad ts ON ts.id = s.tipo_sociedad_id
      LEFT JOIN domicilios d ON d.id = s.domicilio_id
      LEFT JOIN localidades loc ON loc.id = d.localidad_id
      LEFT JOIN departamentos dep ON dep.id = loc.departamento_id
     WHERE s.oculta = FALSE
     GROUP BY s.id, s.nombre, ts.abreviatura, ts.nombre, dep.nombre
  )`;

export interface PuntoSerie {
  periodo: string; // YYYY-MM
  total: number;
  ediciones: number;
  /** Variación contra el mismo mes del año anterior (0,12 = +12 %). */
  variacionInteranual: number | null;
}

export interface SerieIndice {
  /** Fecha del último boletín cargado (YYYY-MM-DD). */
  referencia: string;
  /** Meses cerrados, del más viejo al más nuevo. */
  serie: PuntoSerie[];
  /** El mes en curso, parcial (no forma parte de la serie). */
  enCurso: { periodo: string; total: number; hasta: string } | null;
}

export interface EdicionIndice extends PuntoSerie {
  mismoMesAnioAnterior: number | null;
  /** Enero..mes de este año, contra el mismo período del año anterior. */
  acumuladoAnio: number;
  acumuladoAnioAnterior: number | null;
  /** Puesto de este mes entre el mismo mes de todos los años (1 = el más alto). */
  puestoMismoMes: number;
  aniosComparados: number;
  esMaximoSerie: boolean;
  porTipo: Array<{ tipo: string; cantidad: number }>;
  porDepartamento: Array<{ nombre: string; cantidad: number }>;
  sinDepartamento: number;
  sociedades: Array<{ id: string; nombre: string; tipo: string; departamento: string | null; publicada: string }>;
  anterior: string | null;
  siguiente: string | null;
}

export { nombrePeriodo } from "./textosInformes/paginasTextos.js";

function periodoSiguiente(periodo: string, delta: number): string {
  const [anio, mes] = periodo.split("-").map(Number);
  const d = new Date(Date.UTC(anio!, mes! - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function mesDeHoyEnMendoza(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Mendoza", year: "numeric", month: "2-digit" })
    .format(new Date())
    .slice(0, 7);
}

let serieCache: { valor: SerieIndice; vence: number } | null = null;

export async function obtenerSerieIndice(): Promise<SerieIndice> {
  if (serieCache && serieCache.vence > Date.now()) return serieCache.valor;

  const [{ rows: cuentas }, { rows: ediciones }] = await Promise.all([
    pool().query<{ periodo: string; total: number; hasta: string }>(
      `${SQL_C}
       SELECT to_char(date_trunc('month', pub), 'YYYY-MM') AS periodo, count(*)::int AS total,
              to_char(max(pub), 'YYYY-MM-DD') AS hasta
         FROM c WHERE pub >= '${PRIMER_PERIODO}-01' GROUP BY 1`,
    ),
    pool().query<{ periodo: string; ediciones: number }>(
      `SELECT to_char(date_trunc('month', fecha), 'YYYY-MM') AS periodo, count(DISTINCT fecha)::int AS ediciones
         FROM boletines GROUP BY 1`,
    ),
  ]);
  const { rows: ref } = await pool().query<{ referencia: string }>(
    "SELECT to_char(max(fecha), 'YYYY-MM-DD') AS referencia FROM boletines",
  );
  const referencia = ref[0]?.referencia ?? new Date().toISOString().slice(0, 10);

  const porPeriodo = new Map(cuentas.map((r) => [r.periodo, r]));
  const edicionesPorPeriodo = new Map(ediciones.map((r) => [r.periodo, r.ediciones]));

  // Un mes está cerrado cuando ya terminó (en Mendoza) y la carga llegó
  // hasta su final. Tres casos:
  //  · normal: el último boletín es de este mes → cerrado el mes anterior;
  //  · primeros días del mes, sin boletín nuevo todavía (feriados): el
  //    último boletín es del mes pasado, que ya terminó → cerrado ese;
  //  · carga atrasada más de un mes (base local vieja, job caído): el mes del
  //    último boletín puede estar a medias → cerrado el anterior a ese.
  // El mes que sigue al último cerrado se informa aparte, como parcial.
  const mesActual = mesDeHoyEnMendoza();
  const mesReferencia = referencia.slice(0, 7);
  const ultimoCerrado =
    mesReferencia >= mesActual
      ? periodoSiguiente(mesActual, -1)
      : periodoSiguiente(mesReferencia, 1) === mesActual
        ? mesReferencia
        : periodoSiguiente(mesReferencia, -1);

  const serie: PuntoSerie[] = [];
  for (let p = PRIMER_PERIODO; p <= ultimoCerrado; p = periodoSiguiente(p, 1)) {
    const total = porPeriodo.get(p)?.total ?? 0;
    const previo = periodoSiguiente(p, -12);
    const totalPrevio = previo >= PRIMER_PERIODO ? (porPeriodo.get(previo)?.total ?? 0) : null;
    serie.push({
      periodo: p,
      total,
      ediciones: edicionesPorPeriodo.get(p) ?? 0,
      variacionInteranual: totalPrevio ? (total - totalPrevio) / totalPrevio : null,
    });
  }

  const enCursoPeriodo = periodoSiguiente(ultimoCerrado, 1);
  const enCursoFila = porPeriodo.get(enCursoPeriodo);
  const valor: SerieIndice = {
    referencia,
    serie,
    enCurso: enCursoFila ? { periodo: enCursoPeriodo, total: enCursoFila.total, hasta: enCursoFila.hasta } : null,
  };
  serieCache = { valor, vence: Date.now() + TTL_MS };
  return valor;
}

const edicionCache = new Map<string, { valor: EdicionIndice; vence: number }>();

/** null si el período no es un mes cerrado de la serie. */
export async function obtenerEdicionIndice(periodo: string): Promise<EdicionIndice | null> {
  if (!/^\d{4}-\d{2}$/.test(periodo)) return null;
  const enCache = edicionCache.get(periodo);
  if (enCache && enCache.vence > Date.now()) return enCache.valor;

  const { serie } = await obtenerSerieIndice();
  const i = serie.findIndex((p) => p.periodo === periodo);
  if (i < 0) return null;
  const punto = serie[i]!;
  const [anio, mes] = periodo.split("-");

  const { rows: sociedades } = await pool().query<{
    id: string;
    nombre: string;
    tipo: string;
    departamento: string | null;
    publicada: string;
  }>(
    `${SQL_C}
     SELECT id::text AS id, nombre, tipo, departamento, to_char(pub, 'YYYY-MM-DD') AS publicada
       FROM c WHERE date_trunc('month', pub) = $1::date
      ORDER BY nombre`,
    [`${periodo}-01`],
  );

  const contar = <K extends string>(clave: (s: (typeof sociedades)[number]) => K | null) => {
    const m = new Map<K, number>();
    for (const s of sociedades) {
      const k = clave(s);
      if (k !== null) m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };

  const mismoMes = serie.filter((p) => p.periodo.endsWith(`-${mes}`));
  const previo = serie.find((p) => p.periodo === `${Number(anio) - 1}-${mes}`);
  const acumulado = (a: number) =>
    serie
      .filter((p) => p.periodo.startsWith(`${a}-`) && p.periodo.slice(5) <= mes!)
      .reduce((t, p) => t + p.total, 0);
  const anioAnteriorCompleto = `${Number(anio) - 1}-01` >= PRIMER_PERIODO;

  const valor: EdicionIndice = {
    ...punto,
    mismoMesAnioAnterior: previo?.total ?? null,
    acumuladoAnio: acumulado(Number(anio)),
    acumuladoAnioAnterior: anioAnteriorCompleto ? acumulado(Number(anio) - 1) : null,
    puestoMismoMes: 1 + mismoMes.filter((p) => p.total > punto.total).length,
    aniosComparados: mismoMes.length,
    esMaximoSerie: punto.total > 0 && serie.every((p) => p.total <= punto.total),
    porTipo: contar((s) => s.tipo).map(([tipo, cantidad]) => ({ tipo, cantidad })),
    porDepartamento: contar((s) => s.departamento).map(([nombre, cantidad]) => ({ nombre, cantidad })),
    sinDepartamento: sociedades.filter((s) => !s.departamento).length,
    sociedades,
    anterior: i > 0 ? serie[i - 1]!.periodo : null,
    siguiente: i < serie.length - 1 ? serie[i + 1]!.periodo : null,
  };
  edicionCache.set(periodo, { valor, vence: Date.now() + TTL_MS });
  return valor;
}

export const indiceMensualRouter = Router();

indiceMensualRouter.get(
  "/",
  asyncHandler(async (_req: Request, res: Response) => {
    res.json(await obtenerSerieIndice());
  }),
);

indiceMensualRouter.get(
  "/:periodo",
  asyncHandler(async (req: Request, res: Response) => {
    const edicion = await obtenerEdicionIndice(String(req.params.periodo));
    if (!edicion) return res.status(404).json({ error: "No hay índice para ese mes." });
    res.json(edicion);
  }),
);
