// Series temporales de la sección "Evolución" del panel de admin
// (Estadísticas). Todo agregado: ninguna serie identifica personas.
//
// El eje temporal es la fecha del BOLETÍN donde se publicó el acto (todos los
// actos tienen boletín; vinculos.fecha_entrada es la fecha del acto y le
// faltan valores). Como casi todos los actos son constituciones y la base no
// registra salidas de socios, la red solo crece: las series acumuladas nunca
// bajan salvo por ocultamientos.
import { pool } from "./auth.js";
import type { EvolucionIslas, FotoMesIsla, FotoMesRed } from "./redEvolucion.js";

export type Granularidad = "semana" | "mes" | "trimestre" | "anio";

// date_trunc no acepta parámetros arbitrarios de forma segura dentro del SQL
// armado, así que se mapea desde una lista cerrada.
const TRUNC: Record<Granularidad, { campo: string; intervalo: string }> = {
  semana: { campo: "week", intervalo: "1 week" },
  mes: { campo: "month", intervalo: "1 month" },
  trimestre: { campo: "quarter", intervalo: "3 months" },
  anio: { campo: "year", intervalo: "1 year" },
};

export function esGranularidad(v: unknown): v is Granularidad {
  return typeof v === "string" && v in TRUNC;
}

export const CUBETAS = ["1", "2", "3-5", "6+"] as const;

export interface PuntoEvolucion {
  /** Inicio del período, YYYY-MM-DD. */
  periodo: string;
  boletines: number;
  constituciones: number;
  otrosActos: number;
  ocultadasPersonas: number;
  ocultadasSociedades: number;
  /** Personas cuya primera sociedad se publicó en este período. */
  personasDebutantes: number;
  /** Personas que suman una sociedad nueva y ya tenían alguna antes. */
  personasRepetidoras: number;
  /** Miembros distintos promedio por sociedad constituida (null sin constituciones). */
  miembrosPorConstitucion: number | null;
  /** Personas según cuántas sociedades acumulan al cierre del período. */
  distribucion: Record<(typeof CUBETAS)[number], number>;
}

export interface Evolucion {
  desde: string;
  hasta: string;
  granularidad: Granularidad;
  /** Primer boletín cargado: antes no hay historia, así que en ese tramo
   * casi todos aparecen como "debutantes". */
  primerBoletin: string | null;
  puntos: PuntoEvolucion[];
  /** Ocultas hoy sin fecha registrada (bajas previas al registro). */
  ocultasSinFecha: { personas: number; sociedades: number };
  /** Null si todavía no se calculó (ver redEvolucion.ts). */
  islas: IslasEnRango | null;
}

type ValoresRed = Omit<FotoMesRed, "mes">;
type ValoresIsla = Omit<FotoMesIsla, "mes">;

export interface IslasEnRango {
  calculadoEl: string;
  /** Un valor por punto, foto al cierre del período (resolución mensual). */
  red: ValoresRed[];
  seguidas: Array<{
    rango: number;
    nodos: number;
    sociedadId: string;
    nombre: string;
    primerMes: string;
    /** Foto del mes anterior al primer período (base del "creció en el rango"). */
    alInicio: ValoresIsla;
    serie: ValoresIsla[];
  }>;
}

const SQL_ACTIVIDAD = `
  WITH periodos AS (
    SELECT generate_series(date_trunc($3, $1::date), date_trunc($3, $2::date), $4::interval)::date AS p
  ),
  bol AS (
    SELECT date_trunc($3, fecha)::date AS p, count(*) AS n
      FROM boletines WHERE fecha BETWEEN date_trunc($3, $1::date) AND $2 GROUP BY 1
  ),
  act AS (
    SELECT date_trunc($3, b.fecha)::date AS p,
           count(*) FILTER (WHERE t.nombre = 'Constitucion') AS constituciones,
           count(*) FILTER (WHERE t.nombre <> 'Constitucion') AS otros
      FROM actos a
      JOIN boletines b ON b.id = a.boletin_id
      JOIN tipos_acto t ON t.id = a.tipo_acto_id
     WHERE b.fecha BETWEEN date_trunc($3, $1::date) AND $2
     GROUP BY 1
  ),
  miembros AS (
    SELECT p, avg(m)::float8 AS promedio FROM (
      SELECT date_trunc($3, b.fecha)::date AS p, a.id,
             count(DISTINCT coalesce('p' || v.persona_id, 's' || v.sociedad_miembro_id,
                                     'j' || v.nombre_juridico_fallback)) AS m
        FROM actos a
        JOIN tipos_acto t ON t.id = a.tipo_acto_id AND t.nombre = 'Constitucion'
        JOIN boletines b ON b.id = a.boletin_id
        JOIN vinculos v ON v.acto_alta_id = a.id
       WHERE b.fecha BETWEEN date_trunc($3, $1::date) AND $2
       GROUP BY 1, 2
    ) x GROUP BY 1
  )
  SELECT periodos.p::text AS periodo,
         coalesce(bol.n, 0)::int AS boletines,
         coalesce(act.constituciones, 0)::int AS constituciones,
         coalesce(act.otros, 0)::int AS otros,
         miembros.promedio
    FROM periodos
    LEFT JOIN bol USING (p)
    LEFT JOIN act USING (p)
    LEFT JOIN miembros USING (p)
   ORDER BY 1`;

// Fecha de ocultamiento = el último "ocultar" registrado de cada entidad que
// sigue oculta hoy. Las que no tienen registro van a ocultasSinFecha.
const SQL_OCULTOS = `
  WITH actuales AS (
    SELECT 'persona' AS tipo, id FROM personas_fisicas WHERE oculta
    UNION ALL
    SELECT 'sociedad', id FROM sociedades WHERE oculta
  ),
  ultimo AS (
    SELECT DISTINCT ON (tipo, entidad_id) tipo, entidad_id, fecha
      FROM registro_ocultamientos WHERE oculta
     ORDER BY tipo, entidad_id, fecha DESC
  )
  SELECT a.tipo,
         date_trunc($1, (u.fecha AT TIME ZONE 'America/Argentina/Mendoza'))::date::text AS periodo,
         count(*)::int AS n
    FROM actuales a
    LEFT JOIN ultimo u ON u.tipo = a.tipo AND u.entidad_id = a.id
   GROUP BY 1, 2`;

// Personas físicas visibles en sociedades visibles. Cada par persona-sociedad
// cuenta una vez, con la fecha de su primera publicación.
const SQL_PERSONAS = `
  WITH pv AS (
    SELECT v.persona_id, v.sociedad_id, min(b.fecha) AS fecha
      FROM vinculos v
      JOIN actos a ON a.id = v.acto_alta_id
      JOIN boletines b ON b.id = a.boletin_id
      JOIN personas_fisicas p ON p.id = v.persona_id AND NOT p.oculta
      JOIN sociedades s ON s.id = v.sociedad_id AND NOT s.oculta
     GROUP BY 1, 2
  ),
  ord AS (
    SELECT persona_id,
           date_trunc($1, fecha)::date AS p,
           date_trunc($1, min(fecha) OVER (PARTITION BY persona_id))::date AS p_primera,
           row_number() OVER (PARTITION BY persona_id ORDER BY fecha, sociedad_id) AS n
      FROM pv
  )
  SELECT 'flujo' AS clase, p::text AS periodo,
         count(DISTINCT persona_id) FILTER (WHERE p_primera = p)::int AS a,
         count(DISTINCT persona_id) FILTER (WHERE p_primera < p)::int AS b,
         NULL::text AS cubeta
    FROM ord WHERE p BETWEEN date_trunc($1, $2::date) AND $3::date
   GROUP BY p
  UNION ALL
  -- Cambio neto de cada cubeta por período: al sumar su n-ésima sociedad, la
  -- persona entra a la cubeta de n y sale de la de n-1. El acumulado se arma
  -- en JS desde el inicio de la historia, no solo desde "desde".
  SELECT 'delta', p::text, sum(d)::int, 0, c FROM (
    SELECT p, ${cubetaSql("n")} AS c, 1 AS d FROM ord
    UNION ALL
    SELECT p, ${cubetaSql("n - 1")}, -1 FROM ord WHERE n > 1
  ) x
   WHERE p <= $3::date
   GROUP BY p, c`;

function cubetaSql(expr: string): string {
  return `CASE WHEN ${expr} = 1 THEN '1' WHEN ${expr} = 2 THEN '2' WHEN ${expr} <= 5 THEN '3-5' ELSE '6+' END`;
}

export async function obtenerEvolucion(
  desdePedido: string | undefined,
  hastaPedido: string | undefined,
  granularidad: Granularidad,
): Promise<Evolucion> {
  const { rows: rango } = await pool().query<{ min: string | null }>(
    "SELECT min(fecha)::text AS min FROM boletines",
  );
  const primerBoletin = rango[0]?.min ?? null;
  // Hasta hoy y no hasta el último boletín: las bajas (habeas data) pueden
  // ser posteriores, y quedarían fuera del gráfico.
  const hasta = esFecha(hastaPedido) ? hastaPedido : hoy();
  const desdeBruto = esFecha(desdePedido) ? desdePedido : restarAnios(hasta, 3);
  // Antes del primer boletín no hay nada: sin este tope, "todo" (o una fecha
  // muy vieja) llenaría el gráfico de períodos vacíos.
  const desde = primerBoletin && desdeBruto < primerBoletin ? primerBoletin : desdeBruto;
  const { campo, intervalo } = TRUNC[granularidad];

  const [actividad, ocultos, personas] = await Promise.all([
    pool().query<{
      periodo: string;
      boletines: number;
      constituciones: number;
      otros: number;
      promedio: number | null;
    }>(SQL_ACTIVIDAD, [desde, hasta, campo, intervalo]),
    pool().query<{ tipo: "persona" | "sociedad"; periodo: string | null; n: number }>(SQL_OCULTOS, [campo]),
    pool().query<{ clase: "flujo" | "delta"; periodo: string; a: number; b: number; cubeta: string | null }>(
      SQL_PERSONAS,
      [campo, desde, hasta],
    ),
  ]);

  const ocultasSinFecha = { personas: 0, sociedades: 0 };
  const ocultosPorPeriodo = new Map<string, { personas: number; sociedades: number }>();
  for (const r of ocultos.rows) {
    if (r.periodo === null) {
      ocultasSinFecha[r.tipo === "persona" ? "personas" : "sociedades"] += r.n;
      continue;
    }
    const e = ocultosPorPeriodo.get(r.periodo) ?? { personas: 0, sociedades: 0 };
    e[r.tipo === "persona" ? "personas" : "sociedades"] += r.n;
    ocultosPorPeriodo.set(r.periodo, e);
  }

  const flujo = new Map<string, { debut: number; repite: number }>();
  const deltas = new Map<string, Record<string, number>>();
  for (const r of personas.rows) {
    if (r.clase === "flujo") flujo.set(r.periodo, { debut: r.a, repite: r.b });
    else {
      const e = deltas.get(r.periodo) ?? {};
      e[r.cubeta!] = (e[r.cubeta!] ?? 0) + r.a;
      deltas.set(r.periodo, e);
    }
  }

  // Acumulado de cada cubeta: se suman en orden todos los deltas de la
  // historia y se toma la foto al cierre de cada período del rango.
  const periodosDelta = [...deltas.keys()].sort();
  const acumulado: Record<string, number> = Object.fromEntries(CUBETAS.map((c) => [c, 0]));
  let iDelta = 0;

  const puntos: PuntoEvolucion[] = actividad.rows.map((r) => {
    while (iDelta < periodosDelta.length && periodosDelta[iDelta]! <= r.periodo) {
      const d = deltas.get(periodosDelta[iDelta]!)!;
      for (const c of CUBETAS) acumulado[c]! += d[c] ?? 0;
      iDelta++;
    }
    const o = ocultosPorPeriodo.get(r.periodo);
    const f = flujo.get(r.periodo);
    return {
      periodo: r.periodo,
      boletines: r.boletines,
      constituciones: r.constituciones,
      otrosActos: r.otros,
      ocultadasPersonas: o?.personas ?? 0,
      ocultadasSociedades: o?.sociedades ?? 0,
      personasDebutantes: f?.debut ?? 0,
      personasRepetidoras: f?.repite ?? 0,
      miembrosPorConstitucion: r.promedio,
      distribucion: { "1": acumulado["1"]!, "2": acumulado["2"]!, "3-5": acumulado["3-5"]!, "6+": acumulado["6+"]! },
    };
  });

  const islas = await islasEnRango(
    puntos.map((p) => p.periodo),
    intervalo,
    hasta,
  );

  return { desde, hasta, granularidad, primerBoletin, puntos, ocultasSinFecha, islas };
}

// Las fotos de las islas son mensuales: cada período toma la del mes en que
// cierra (o la de "hasta", si el período todavía no terminó).
async function islasEnRango(periodos: string[], intervalo: string, hasta: string): Promise<IslasEnRango | null> {
  const { rows } = await pool().query<{ calculado_el: Date; evolucion: EvolucionIslas }>(
    `SELECT calculado_el, evolucion FROM red_metricas_globales
      WHERE evolucion IS NOT NULL ORDER BY calculado_el DESC LIMIT 1`,
  );
  const fila = rows[0];
  if (!fila) return null;
  const { meses, islas } = fila.evolucion;

  const mesesCierre = periodos.map((p) => {
    const fin = mesDe(sumarIntervalo(p, intervalo), -1);
    const tope = hasta.slice(0, 7);
    return fin < tope ? fin : tope;
  });

  const ceroRed: ValoresRed = { nodos: 0, islas: 0, islaMayor: 0, islas10: 0 };
  const red = mesesCierre.map((m) => {
    const f = ultimaHasta(meses, m);
    return f ? { nodos: f.nodos, islas: f.islas, islaMayor: f.islaMayor, islas10: f.islas10 } : ceroRed;
  });

  const ids = islas.map((i) => i.sociedadReferenciaId);
  const { rows: nombres } = await pool().query<{ id: string; nombre: string }>(
    "SELECT id::text, nombre FROM sociedades WHERE id = ANY($1::bigint[]) AND NOT oculta",
    [ids],
  );
  const nombre = new Map(nombres.map((r) => [r.id, r.nombre]));
  const ceroIsla: ValoresIsla = { nodos: 0, fragmentos: 0, mayor: 0, acrecion: 0, fusion: 0 };
  const valores = (f: FotoMesIsla | null): ValoresIsla =>
    f ? { nodos: f.nodos, fragmentos: f.fragmentos, mayor: f.mayor, acrecion: f.acrecion, fusion: f.fusion } : ceroIsla;
  const mesPrevio = periodos[0] ? mesDe(periodos[0], -1) : "";

  return {
    calculadoEl: fila.calculado_el.toISOString(),
    red,
    seguidas: islas.map((i) => ({
      rango: i.rango,
      nodos: i.nodos,
      sociedadId: i.sociedadReferenciaId,
      nombre: nombre.get(i.sociedadReferenciaId) ?? "(sin nombre)",
      primerMes: i.primerMes,
      alInicio: valores(ultimaHasta(i.fotos, mesPrevio)),
      serie: mesesCierre.map((m) => valores(ultimaHasta(i.fotos, m))),
    })),
  };
}

// Última foto con mes <= m (las fotos vienen ordenadas por mes).
function ultimaHasta<T extends { mes: string }>(fotos: T[], m: string): T | null {
  let lo = 0;
  let hi = fotos.length - 1;
  let res: T | null = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (fotos[mid]!.mes <= m) {
      res = fotos[mid]!;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return res;
}

function sumarIntervalo(fecha: string, intervalo: string): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  const [cant, unidad] = intervalo.split(" ") as [string, string];
  const n = Number(cant);
  if (unidad.startsWith("week")) d.setUTCDate(d.getUTCDate() + 7 * n);
  else if (unidad.startsWith("month")) d.setUTCMonth(d.getUTCMonth() + n);
  else d.setUTCFullYear(d.getUTCFullYear() + n);
  return d.toISOString().slice(0, 10);
}

/** YYYY-MM del día anterior/posterior (`dias`) a `fecha`. */
function mesDe(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 7);
}

function esFecha(v: string | undefined): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
}

// Fecha de hoy en Mendoza, YYYY-MM-DD (sv-SE formatea así).
function hoy(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "America/Argentina/Mendoza" });
}

function restarAnios(fecha: string, anios: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() - anios);
  return d.toISOString().slice(0, 10);
}
