// Datos del informe público "La red societaria de Mendoza" (en vivo,
// /informes/red-societaria). No calcula nada de grafos: arma el informe con
// lo que ya deja el recálculo de la red (redMetricasDb.ts): red_metricas_nodo,
// red_metricas_globales (+ su evolución de islas) y las series de
// evolucion.ts.
//
// PRIVACIDAD (Ley 25.326): este informe es público, así que NUNCA lista
// personas físicas. Las personas aparecen solo como cantidades; los rankings,
// las islas y las comunidades se nombran por SOCIEDADES visibles.
//
// Caché: la parte pesada (agregados) se arma una vez por cálculo de la red y
// se reusa hasta el siguiente (cada mañana, o al ocultar/desocultar). Los
// nombres de sociedades se buscan en cada pedido filtrando las ocultas, así
// que una sociedad que se oculta desaparece del informe en el acto.
import { pool } from "./auth.js";
import { obtenerEvolucion } from "./evolucion.js";
import type { EvolucionIslas } from "./redEvolucion.js";
import type { MetricasGlobales } from "./redMetricas.js";

const TOP = 10;
const COMUNIDADES = 5;

export interface FilaSociedad {
  sociedadId: string;
  nombre: string;
  valor: number;
}

export interface InformeRed {
  actualizadoEl: string;
  cifras: {
    sociedades: number;
    personas: number;
    vinculos: number;
    islas: number;
    islaMayor: number;
    porcentajeIslaMayor: number;
    distanciaPromedio: number;
    diametro: number;
    personasEnVariasSociedades: number;
    comunidades: number;
    comunidadesEnIslaMayor: number;
  };
  /** Islas por tamaño (nodos), en orden: "2", "3-5", "6-10", ... */
  tamanosIslas: { rango: string; islas: number }[];
  /** Isla mayor de hoy, al cierre de cada año. */
  islaMayorPorAnio: { anio: number; tamano: number; porcentajeRed: number; nodosQueYaExistian: number }[];
  crecimientoIslaMayor: { acrecion: number; fusion: number };
  islasGrandes: {
    puesto: number;
    sociedadId: string;
    nombre: string;
    nodos: number;
    desde: string;
    acrecion: number;
    fusion: number;
  }[];
  concentracionPorAnio: {
    anio: number;
    debutantes: number;
    repetidores: number;
    porcentaje2oMas: number;
    porcentaje3oMas: number;
    porcentaje6oMas: number;
    miembrosPorConstitucion: number | null;
  }[];
  rankings: { masVinculos: FilaSociedad[]; puentes: FilaSociedad[]; centrales: FilaSociedad[] };
  comunidadesMayores: {
    nodos: number;
    sociedades: number;
    personas: number;
    sociedadesConActividad: number;
    sociedadReferencia: { sociedadId: string; nombre: string } | null;
    actividades: { nombre: string; sociedades: number }[];
  }[];
}

type ParteCacheada = Omit<InformeRed, "rankings" | "islasGrandes" | "comunidadesMayores"> & {
  islasGrandes: Array<Omit<InformeRed["islasGrandes"][number], "nombre">>;
  comunidadesMayores: Array<
    Omit<InformeRed["comunidadesMayores"][number], "sociedadReferencia"> & { referenciaId: string | null }
  >;
};

let cache: { calculadoEl: string; parte: Promise<ParteCacheada> } | null = null;

/** Null si la red todavía no se calculó nunca. */
export async function obtenerInformeRed(): Promise<InformeRed | null> {
  const { rows } = await pool().query<{ calculado_el: Date; datos: MetricasGlobales; evolucion: EvolucionIslas | null }>(
    `SELECT calculado_el, datos, evolucion FROM red_metricas_globales
      WHERE evolucion IS NOT NULL ORDER BY calculado_el DESC LIMIT 1`,
  );
  const fila = rows[0];
  if (!fila) return null;

  const clave = fila.calculado_el.toISOString();
  if (!cache || cache.calculadoEl !== clave) {
    const parte = armarParteCacheada(clave, fila.datos, fila.evolucion!);
    cache = { calculadoEl: clave, parte };
    // Si falla, que el próximo pedido lo reintente.
    parte.catch(() => {
      if (cache?.parte === parte) cache = null;
    });
  }
  const parte = await cache.parte;

  const ids = [
    ...parte.islasGrandes.map((i) => i.sociedadId),
    ...parte.comunidadesMayores.flatMap((c) => (c.referenciaId ? [c.referenciaId] : [])),
  ];
  const [nombres, masVinculos, puentes, centrales] = await Promise.all([
    nombresVisibles(ids),
    rankingSociedades("grado"),
    rankingSociedades("intermediacion"),
    rankingSociedades("pagerank"),
  ]);

  return {
    ...parte,
    // Una isla cuya sociedad de referencia se ocultó se saca entera (hasta
    // el recálculo, que ya la habrá reemplazado).
    islasGrandes: parte.islasGrandes
      .filter((i) => nombres.has(i.sociedadId))
      .map((i) => ({ ...i, nombre: nombres.get(i.sociedadId)! })),
    comunidadesMayores: parte.comunidadesMayores.map(({ referenciaId, ...c }) => ({
      ...c,
      sociedadReferencia:
        referenciaId && nombres.has(referenciaId)
          ? { sociedadId: referenciaId, nombre: nombres.get(referenciaId)! }
          : null,
    })),
    rankings: { masVinculos, puentes, centrales },
  };
}

async function armarParteCacheada(
  calculadoEl: string,
  g: MetricasGlobales,
  evolucion: EvolucionIslas,
): Promise<ParteCacheada> {
  // ── Isla mayor año a año (la de hoy, "tal como era") ──
  const mayor = evolucion.islas[0];
  const finDeAnio = new Map<number, (typeof evolucion.meses)[number]>();
  for (const m of evolucion.meses) finDeAnio.set(Number(m.mes.slice(0, 4)), m);
  const islaMayorPorAnio = [...finDeAnio.entries()].map(([anio, m]) => {
    const f = ultimaHasta(mayor?.fotos ?? [], m.mes);
    return {
      anio,
      tamano: f?.mayor ?? 0,
      porcentajeRed: m.nodos ? (100 * (f?.mayor ?? 0)) / m.nodos : 0,
      nodosQueYaExistian: f?.nodos ?? 0,
    };
  });
  const ultimaFotoMayor = mayor?.fotos.at(-1);

  // ── Concentración por año (mismas series que el panel de admin) ──
  const evo = await obtenerEvolucion("2000-01-01", undefined, "anio");
  const concentracionPorAnio = evo.puntos.map((p) => {
    const d = p.distribucion;
    const total = d["1"] + d["2"] + d["3-5"] + d["6+"];
    const pct = (n: number) => (total ? (100 * n) / total : 0);
    return {
      anio: Number(p.periodo.slice(0, 4)),
      debutantes: p.personasDebutantes,
      repetidores: p.personasRepetidoras,
      porcentaje2oMas: pct(d["2"] + d["3-5"] + d["6+"]),
      porcentaje3oMas: pct(d["3-5"] + d["6+"]),
      porcentaje6oMas: pct(d["6+"]),
      miembrosPorConstitucion: p.miembrosPorConstitucion,
    };
  });

  // ── Comunidades (Louvain) más grandes, con sus actividades principales ──
  const { rows: comunidades } = await pool().query<{
    comunidad: number;
    nodos: number;
    sociedades: number;
    personas: number;
    referencia_id: string | null;
  }>(
    `SELECT comunidad,
            count(*)::int AS nodos,
            count(*) FILTER (WHERE tipo = 'sociedad')::int AS sociedades,
            count(*) FILTER (WHERE tipo = 'persona')::int AS personas,
            (array_agg(entidad_id::text ORDER BY grado DESC, entidad_id)
               FILTER (WHERE tipo = 'sociedad'))[1] AS referencia_id
       FROM red_metricas_nodo
      GROUP BY comunidad
      ORDER BY nodos DESC
      LIMIT ${COMUNIDADES}`,
  );
  const { rows: actividades } = await pool().query<{ comunidad: number; nombre: string; n: number; total: number }>(
    `WITH act AS (
       SELECT m.comunidad, g.nombre
         FROM red_metricas_nodo m
         JOIN sociedad_actividades sa ON sa.sociedad_id = m.entidad_id AND sa.orden = 1
         JOIN grupos_clae g ON g.codigo = sa.clae_grupo
        WHERE m.tipo = 'sociedad' AND m.comunidad = ANY($1::int[])
     )
     SELECT comunidad, nombre, count(*)::int AS n,
            (SELECT count(*) FROM act a2 WHERE a2.comunidad = act.comunidad)::int AS total
       FROM act GROUP BY comunidad, nombre`,
    [comunidades.map((c) => c.comunidad)],
  );

  return {
    actualizadoEl: calculadoEl,
    cifras: {
      sociedades: g.sociedades,
      personas: g.personas,
      vinculos: g.aristas,
      islas: g.componentes,
      islaMayor: g.islaGigante.nodos,
      porcentajeIslaMayor: g.islaGigante.porcentaje,
      distanciaPromedio: g.distanciaPromedio,
      diametro: g.diametro,
      personasEnVariasSociedades: g.personasEnVariasSociedades,
      comunidades: g.comunidades,
      comunidadesEnIslaMayor: g.comunidadesEnIslaGigante,
    },
    tamanosIslas: Object.entries(g.distribucionComponentes)
      .map(([rango, islas]) => ({ rango, islas }))
      .sort((a, b) => Number.parseInt(a.rango, 10) - Number.parseInt(b.rango, 10)),
    islaMayorPorAnio,
    crecimientoIslaMayor: { acrecion: ultimaFotoMayor?.acrecion ?? 0, fusion: ultimaFotoMayor?.fusion ?? 0 },
    islasGrandes: evolucion.islas.slice(0, TOP).map((i, k) => {
      const f = i.fotos.at(-1);
      return {
        puesto: k + 1,
        sociedadId: i.sociedadReferenciaId,
        nodos: i.nodos,
        desde: i.primerMes,
        acrecion: f?.acrecion ?? 0,
        fusion: f?.fusion ?? 0,
      };
    }),
    concentracionPorAnio,
    comunidadesMayores: comunidades.map((c) => {
      const propias = actividades.filter((a) => a.comunidad === c.comunidad).sort((a, b) => b.n - a.n);
      return {
        nodos: c.nodos,
        sociedades: c.sociedades,
        personas: c.personas,
        sociedadesConActividad: propias[0]?.total ?? 0,
        referenciaId: c.referencia_id,
        actividades: propias.slice(0, 3).map((a) => ({ nombre: a.nombre, sociedades: a.n })),
      };
    }),
  };
}

async function nombresVisibles(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { rows } = await pool().query<{ id: string; nombre: string }>(
    "SELECT id::text, nombre FROM sociedades WHERE id = ANY($1::bigint[]) AND NOT oculta",
    [ids],
  );
  return new Map(rows.map((r) => [r.id, r.nombre]));
}

async function rankingSociedades(columna: "grado" | "intermediacion" | "pagerank"): Promise<FilaSociedad[]> {
  const { rows } = await pool().query<{ id: string; nombre: string; valor: number }>(
    `SELECT s.id::text, s.nombre, m.${columna}::float8 AS valor
       FROM red_metricas_nodo m
       JOIN sociedades s ON s.id = m.entidad_id AND NOT s.oculta
      WHERE m.tipo = 'sociedad' AND m.${columna} > 0
      ORDER BY m.${columna} DESC, s.nombre
      LIMIT ${TOP}`,
  );
  return rows.map((r) => ({ sociedadId: r.id, nombre: r.nombre, valor: Number(r.valor) }));
}

function ultimaHasta<T extends { mes: string }>(fotos: T[], mes: string): T | null {
  let res: T | null = null;
  for (const f of fotos) {
    if (f.mes <= mes) res = f;
    else break;
  }
  return res;
}
