import { pool } from "./auth.js";
import { calcularMetricasRed, type MetricasGlobales } from "./redMetricas.js";

// Carga de la red desde la base, cálculo de métricas y guardado. El cálculo
// en sí está en redMetricas.ts. Corre de noche por cron (server.ts) y a
// demanda desde el panel de admin. Tarda ~0,5 s en una Mac con la red real
// (~55 mil nodos); en la VM, unos pocos segundos.

// Una arista por par (persona, sociedad) o (sociedad socia, sociedad), sin
// escribanos ni socios jurídicos sin resolver, y solo entre entidades visibles.
// Ver el comentario de redMetricas.ts sobre qué es la red y por qué.
const SQL_ARISTAS = `
  SELECT DISTINCT 'p' || v.persona_id AS a, 's' || v.sociedad_id AS b
    FROM vinculos v
    JOIN sociedades s ON s.id = v.sociedad_id AND NOT s.oculta
    JOIN personas_fisicas p ON p.id = v.persona_id AND NOT p.oculta
  UNION
  SELECT DISTINCT 's' || v.sociedad_miembro_id, 's' || v.sociedad_id
    FROM vinculos v
    JOIN sociedades s ON s.id = v.sociedad_id AND NOT s.oculta
    JOIN sociedades m ON m.id = v.sociedad_miembro_id AND NOT m.oculta
`;

let corriendo: Promise<RecalculoRed> | null = null;
let siguiente: Promise<RecalculoRed> | null = null;

export interface RecalculoRed {
  calculadoEl: string;
  duracionMs: number;
  globales: MetricasGlobales;
}

// Nunca corren dos cálculos a la vez. Si se pide uno mientras otro está en
// curso, se encola UNO más para cuando termine (y los pedidos siguientes se
// suman a ese): el que está corriendo pudo haber leído las aristas antes del
// cambio que motivó el pedido -- p. ej. ocultar una persona --, así que
// devolverlo a él dejaría las métricas desactualizadas.
export function recalcularMetricasRed(): Promise<RecalculoRed> {
  if (!corriendo) {
    corriendo = recalcular().finally(() => {
      corriendo = null;
    });
    return corriendo;
  }
  if (!siguiente) {
    siguiente = corriendo
      .catch(() => undefined)
      .then(() => {
        siguiente = null;
        return recalcularMetricasRed();
      });
  }
  return siguiente;
}

// Para los endpoints que ocultan/desocultan: el cambio altera la red (el
// grupo de los vecinos, los percentiles de todos), así que se recalcula ya y
// no recién a la noche. No se espera el resultado: la respuesta al admin no
// depende de esto, y un error queda en el log.
export function recalcularMetricasRedEnSegundoPlano(motivo: string): void {
  recalcularMetricasRed().catch((err) =>
    console.error(`[red] error en el recálculo (${motivo}):`, err),
  );
}

async function recalcular(): Promise<RecalculoRed> {
  const t0 = performance.now();
  const { rows } = await pool().query<{ a: string; b: string }>(SQL_ARISTAS);
  const resultado = await calcularMetricasRed(rows.map((r) => [r.a, r.b]));
  const duracionMs = Math.round(performance.now() - t0);

  const cliente = await pool().connect();
  try {
    await cliente.query("BEGIN");
    await cliente.query("DELETE FROM red_metricas_nodo");
    const nodos = resultado.nodos;
    await cliente.query(
      `INSERT INTO red_metricas_nodo
         (tipo, entidad_id, grado, componente, tamano_componente, pagerank, intermediacion, kcore, comunidad,
          percentil_grado, percentil_intermediacion)
       SELECT * FROM unnest($1::text[], $2::bigint[], $3::int[], $4::int[], $5::int[],
                            $6::float8[], $7::float8[], $8::int[], $9::int[], $10::float8[], $11::float8[])`,
      [
        nodos.map((x) => x.tipo),
        nodos.map((x) => x.entidadId),
        nodos.map((x) => x.grado),
        nodos.map((x) => x.componente),
        nodos.map((x) => x.tamanoComponente),
        nodos.map((x) => x.pagerank),
        nodos.map((x) => x.intermediacion),
        nodos.map((x) => x.kcore),
        nodos.map((x) => x.comunidad),
        nodos.map((x) => x.percentilGrado),
        nodos.map((x) => x.percentilIntermediacion),
      ],
    );
    const { rows: g } = await cliente.query<{ calculado_el: Date }>(
      `INSERT INTO red_metricas_globales (datos, duracion_ms) VALUES ($1, $2) RETURNING calculado_el`,
      [JSON.stringify(resultado.globales), duracionMs],
    );
    await cliente.query("COMMIT");
    console.log(
      `[red] métricas recalculadas: ${resultado.globales.nodos} nodos, ` +
        `${resultado.globales.aristas} aristas, ${duracionMs} ms`,
      resultado.duracionMs,
    );
    return {
      calculadoEl: g[0].calculado_el.toISOString(),
      duracionMs,
      globales: resultado.globales,
    };
  } catch (err) {
    await cliente.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    cliente.release();
  }
}

// ── Lectura para el panel de admin ──────────────────────────────────────

export interface FilaRanking {
  id: string;
  nombre: string;
  valor: number;
  tamanoComponente: number;
}

export interface MetricasRedAdmin {
  calculadoEl: string | null;
  duracionMs: number | null;
  globales: MetricasGlobales | null;
  rankings: Record<string, FilaRanking[]>;
}

const TOP = 10;

// Las rankings filtran las ocultas en la lectura: si alguien se ocultó
// después del último cálculo, su fila todavía está en red_metricas_nodo.
async function ranking(
  tipo: "persona" | "sociedad",
  columna: "grado" | "intermediacion" | "pagerank",
): Promise<FilaRanking[]> {
  const tabla = tipo === "persona" ? "personas_fisicas" : "sociedades";
  const { rows } = await pool().query<{
    id: string;
    nombre: string;
    valor: number;
    tamano_componente: number;
  }>(
    `SELECT e.id, e.nombre, m.${columna} AS valor, m.tamano_componente
       FROM red_metricas_nodo m
       JOIN ${tabla} e ON e.id = m.entidad_id AND NOT e.oculta
      WHERE m.tipo = $1 AND m.${columna} > 0
      ORDER BY m.${columna} DESC, e.nombre
      LIMIT ${TOP}`,
    [tipo],
  );
  return rows.map((r) => ({
    id: String(r.id),
    nombre: r.nombre,
    valor: Number(r.valor),
    tamanoComponente: r.tamano_componente,
  }));
}

export async function obtenerMetricasRedAdmin(): Promise<MetricasRedAdmin> {
  const { rows } = await pool().query<{ calculado_el: Date; datos: MetricasGlobales; duracion_ms: number }>(
    "SELECT calculado_el, datos, duracion_ms FROM red_metricas_globales ORDER BY calculado_el DESC LIMIT 1",
  );
  if (rows.length === 0) {
    return { calculadoEl: null, duracionMs: null, globales: null, rankings: {} };
  }
  const [pg, pi, sg, si, sp] = await Promise.all([
    ranking("persona", "grado"),
    ranking("persona", "intermediacion"),
    ranking("sociedad", "grado"),
    ranking("sociedad", "intermediacion"),
    ranking("sociedad", "pagerank"),
  ]);
  return {
    calculadoEl: rows[0].calculado_el.toISOString(),
    duracionMs: rows[0].duracion_ms,
    globales: rows[0].datos,
    rankings: {
      personasPorGrado: pg,
      personasPorIntermediacion: pi,
      sociedadesPorGrado: sg,
      sociedadesPorIntermediacion: si,
      sociedadesPorPagerank: sp,
    },
  };
}

// Al arrancar el backend: si nunca se calculó (primer deploy de esta
// función), se calcula para que el panel no quede vacío hasta la noche.
export async function calcularMetricasRedSiFaltan(): Promise<void> {
  const { rows } = await pool().query("SELECT 1 FROM red_metricas_globales LIMIT 1");
  if (rows.length === 0) await recalcularMetricasRed();
}
