// Datos del estudio "La pandemia y la creación de sociedades en Mendoza"
// (/informes/pandemia). Plan, cifras y fuentes: docs/plan_informe_pandemia.md.
//
// Es un estudio FECHADO sobre un período cerrado (2019–2022), pero las cifras
// salen de la base en vez de estar fijas en data/*.ts, así respetan las bajas
// (entidades ocultas) sin mantener dos copias.
//
// Dos fechas por constitución:
//   · publicación: boletines.fecha del edicto.
//   · firma: actos.fecha_acto, que el extractor define como "la fecha del acto
//     constitutivo" (extraer_sociedades.py en el repo del pipeline). Cubre el
//     98,5 % de las constituciones 2019–2022. NO se usa
//     sociedades.fecha_constitucion, que cubre la mitad.
//
// PRIVACIDAD (Ley 25.326): estudio público. Nunca lista personas físicas;
// las personas aparecen solo como cantidades. Se excluyen las entidades
// ocultas, tanto sociedades como personas.
//
// Caché: el cálculo completo se reusa mientras no cambie nada oculto (la
// clave incluye el último registro de ocultamientos y los conteos de ocultas),
// así que una sociedad que se oculta desaparece del informe en el próximo pedido.
import { pool } from "./auth.js";

const DESDE = "2019-01-01";
const HASTA = "2022-12-31";

/** Períodos de comparación (por fecha de publicación). Ver §2 del plan. */
export const PERIODOS = [
  { clave: "pre", etiqueta: "Antes", detalle: "20/03/2019 – 19/03/2020", desde: "2019-03-20", hasta: "2020-03-19" },
  {
    clave: "aislamiento",
    etiqueta: "Aislamiento",
    detalle: "20/03/2020 – 08/06/2020",
    desde: "2020-03-20",
    hasta: "2020-06-08",
  },
  {
    clave: "distanciamiento",
    etiqueta: "Distanciamiento",
    detalle: "09/06/2020 – 31/12/2020",
    desde: "2020-06-09",
    hasta: "2020-12-31",
  },
  { clave: "pos", etiqueta: "Después", detalle: "2021 – 2022", desde: "2021-01-01", hasta: "2022-12-31" },
] as const;

/** Aislamiento estricto: del DNU 297/2020 a la semana previa a la reapertura de la DPJ. */
const AISLAMIENTO_DESDE = "2020-03-20";
const AISLAMIENTO_HASTA = "2020-05-10";
// Las publicaciones se cuentan desde el día siguiente: el Boletín del 20/03
// (primer día del aislamiento) traía edictos ya preparados antes.
const PUBLICADAS_DESDE = "2020-03-21";

export interface SemanaPandemia {
  /** Lunes de la semana, YYYY-MM-DD. */
  semana: string;
  boletines: number;
  publicadas: number;
  firmadas: number;
}

export interface PeriodoPandemia {
  clave: (typeof PERIODOS)[number]["clave"];
  etiqueta: string;
  detalle: string;
  constituciones: number;
  semanas: number;
  porSemana: number;
  /** Porcentajes sobre el total del período (0..100). */
  tipos: { sas: number; srl: number; sa: number; otras: number };
  miembrosPorConstitucion: number | null;
  /** % de las personas que aparecen en constituciones del período y debutan ahí. */
  debutantes: number | null;
}

export interface InformePandemia {
  generadoEl: string;
  semanas: SemanaPandemia[];
  meses: { mes: string; constituciones: number }[];
  anios: { anio: number; total: number; segundoSemestre: number; sas: number }[];
  aislamiento: {
    desde: string;
    hasta: string;
    /** Desde cuándo se cuentan las publicaciones (el día siguiente a `desde`). */
    publicadasDesde: string;
    firmadas: number;
    firmadasPublicadasDespues: number;
    publicadas: number;
  };
  /** Constituciones publicadas durante el aislamiento estricto (sociedades visibles). */
  coladas: { sociedadId: string; nombre: string; firmada: string | null; publicada: string; actividad: string | null }[];
  /** Mediana de días entre firma y publicación, por mes de publicación. */
  demoraMensual: { mes: string; dias: number | null }[];
  /** Firmas entre el 2 y el 15 de marzo de cada año (¿hubo apuro antes del cierre?). */
  primeraQuincenaMarzo: { anio: number; firmas: number }[];
  periodos: PeriodoPandemia[];
  /** Grupos CLAE con más sociedades: % de cada período (sobre las que tienen actividad). */
  actividades: { grupo: string; porPeriodo: Record<string, number> }[];
  actividadesConDato: Record<string, number>;
  departamentos: { departamento: string; porPeriodo: Record<string, number> }[];
  departamentosConDato: Record<string, number>;
}

// Constituciones visibles con sus dos fechas. Base de casi todas las consultas.
const CONSTITUCIONES = `
  SELECT a.id AS acto_id, a.sociedad_id, a.fecha_acto AS firma, b.fecha AS pub, s.tipo_sociedad_id AS tipo,
         s.domicilio_id
    FROM actos a
    JOIN tipos_acto t ON t.id = a.tipo_acto_id AND t.nombre = 'Constitucion'
    JOIN boletines b ON b.id = a.boletin_id
    JOIN sociedades s ON s.id = a.sociedad_id AND NOT s.oculta`;

const PERIODO_SQL = `CASE ${PERIODOS.map((p) => `WHEN c.pub BETWEEN '${p.desde}' AND '${p.hasta}' THEN '${p.clave}'`).join(" ")} END`;

let cache: { clave: string; datos: Promise<InformePandemia> } | null = null;

export async function obtenerInformePandemia(): Promise<InformePandemia> {
  const { rows } = await pool().query<{ clave: string }>(
    `SELECT concat_ws('-',
              (SELECT count(*) FROM sociedades WHERE oculta),
              (SELECT count(*) FROM personas_fisicas WHERE oculta),
              (SELECT max(id) FROM registro_ocultamientos)) AS clave`,
  );
  const clave = rows[0]!.clave;
  if (!cache || cache.clave !== clave) {
    const datos = calcular();
    cache = { clave, datos };
    datos.catch(() => {
      if (cache?.datos === datos) cache = null;
    });
  }
  return cache.datos;
}

async function calcular(): Promise<InformePandemia> {
  const q = <T extends object>(sql: string, params: unknown[] = []) =>
    pool()
      .query<T>(sql, params)
      .then((r) => r.rows);

  const [semanas, meses, anios, aisl, coladas, demora, marzo, periodos, personas, actividades, departamentos] =
    await Promise.all([
      q<SemanaPandemia>(
        `WITH c AS (${CONSTITUCIONES}),
              s AS (SELECT generate_series(date_trunc('week', $1::date), $2::date, '1 week')::date AS semana)
         SELECT s.semana::text AS semana,
                (SELECT count(*) FROM boletines b WHERE date_trunc('week', b.fecha) = s.semana)::int AS boletines,
                (SELECT count(*) FROM c WHERE date_trunc('week', c.pub) = s.semana)::int AS publicadas,
                (SELECT count(*) FROM c WHERE date_trunc('week', c.firma) = s.semana)::int AS firmadas
           FROM s ORDER BY 1`,
        [DESDE, HASTA],
      ),
      q<{ mes: string; constituciones: number }>(
        `WITH c AS (${CONSTITUCIONES})
         SELECT to_char(m, 'YYYY-MM') AS mes,
                (SELECT count(*) FROM c WHERE date_trunc('month', c.pub) = m)::int AS constituciones
           FROM generate_series($1::date, $2::date, '1 month') m ORDER BY 1`,
        [DESDE, HASTA],
      ),
      q<{ anio: number; total: number; segundoSemestre: number; sas: number }>(
        `WITH c AS (${CONSTITUCIONES})
         SELECT extract(year FROM c.pub)::int AS anio, count(*)::int AS total,
                count(*) FILTER (WHERE extract(month FROM c.pub) >= 7)::int AS "segundoSemestre",
                count(*) FILTER (WHERE c.tipo = 3)::int AS sas
           FROM c WHERE c.pub BETWEEN '2018-01-01' AND $1::date GROUP BY 1 ORDER BY 1`,
        [HASTA],
      ),
      q<{ firmadas: number; despues: number; publicadas: number }>(
        `WITH c AS (${CONSTITUCIONES})
         SELECT count(*) FILTER (WHERE c.firma BETWEEN $1 AND $2)::int AS firmadas,
                count(*) FILTER (WHERE c.firma BETWEEN $1 AND $2 AND c.pub > $2)::int AS despues,
                count(*) FILTER (WHERE c.pub BETWEEN $3 AND $2)::int AS publicadas
           FROM c`,
        [AISLAMIENTO_DESDE, AISLAMIENTO_HASTA, PUBLICADAS_DESDE],
      ),
      q<InformePandemia["coladas"][number]>(
        `WITH c AS (${CONSTITUCIONES})
         SELECT c.sociedad_id::text AS "sociedadId", s.nombre, c.firma::text AS firmada, c.pub::text AS publicada,
                (SELECT g.nombre FROM sociedad_actividades sa JOIN grupos_clae g ON g.codigo = sa.clae_grupo
                  WHERE sa.sociedad_id = c.sociedad_id ORDER BY sa.orden NULLS LAST LIMIT 1) AS actividad
           FROM c JOIN sociedades s ON s.id = c.sociedad_id
          WHERE c.pub BETWEEN $1 AND $2 ORDER BY c.pub, s.nombre`,
        [PUBLICADAS_DESDE, AISLAMIENTO_HASTA],
      ),
      q<{ mes: string; dias: number | null }>(
        `WITH c AS (${CONSTITUCIONES})
         SELECT to_char(m, 'YYYY-MM') AS mes,
                (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY c.pub - c.firma) FROM c
                  WHERE date_trunc('month', c.pub) = m AND c.firma <= c.pub AND c.pub - c.firma <= 365)::float AS dias
           FROM generate_series($1::date, $2::date, '1 month') m ORDER BY 1`,
        [DESDE, HASTA],
      ),
      q<{ anio: number; firmas: number }>(
        `WITH c AS (${CONSTITUCIONES})
         SELECT y AS anio,
                (SELECT count(*) FROM c WHERE c.firma BETWEEN make_date(y, 3, 2) AND make_date(y, 3, 15))::int AS firmas
           FROM generate_series(2018, 2023) y ORDER BY 1`,
      ),
      q<{ clave: string; n: number; sas: number; srl: number; sa: number; miembros: number | null }>(
        `WITH c AS (${CONSTITUCIONES}),
              m AS (SELECT acto_alta_id, count(DISTINCT coalesce(persona_id::text, 's' || sociedad_miembro_id,
                                                                  'j' || cuit_juridico_fallback)) AS miembros
                      FROM vinculos GROUP BY 1)
         SELECT ${PERIODO_SQL} AS clave, count(*)::int AS n,
                count(*) FILTER (WHERE c.tipo = 3)::int AS sas,
                count(*) FILTER (WHERE c.tipo = 2)::int AS srl,
                count(*) FILTER (WHERE c.tipo = 1)::int AS sa,
                avg(m.miembros)::float AS miembros
           FROM c LEFT JOIN m ON m.acto_alta_id = c.acto_id
          WHERE ${PERIODO_SQL} IS NOT NULL GROUP BY 1`,
      ),
      // Debutante: la persona aparece por primera vez en la base en esa
      // constitución (misma fecha de boletín que su primera aparición).
      q<{ clave: string; total: number; debutantes: number }>(
        `WITH pv AS (
           SELECT v.persona_id, b.fecha
             FROM vinculos v
             JOIN actos a ON a.id = v.acto_alta_id
             JOIN boletines b ON b.id = a.boletin_id
             JOIN personas_fisicas p ON p.id = v.persona_id AND NOT p.oculta
             JOIN sociedades s ON s.id = v.sociedad_id AND NOT s.oculta),
         primera AS (SELECT persona_id, min(fecha) AS f FROM pv GROUP BY 1),
         c AS (SELECT DISTINCT a.id, v.persona_id, b.fecha AS pub
                 FROM actos a
                 JOIN tipos_acto t ON t.id = a.tipo_acto_id AND t.nombre = 'Constitucion'
                 JOIN boletines b ON b.id = a.boletin_id
                 JOIN sociedades s ON s.id = a.sociedad_id AND NOT s.oculta
                 JOIN vinculos v ON v.acto_alta_id = a.id
                 JOIN personas_fisicas p ON p.id = v.persona_id AND NOT p.oculta)
         SELECT ${PERIODO_SQL} AS clave, count(*)::int AS total,
                count(*) FILTER (WHERE c.pub = pr.f)::int AS debutantes
           FROM c JOIN primera pr USING (persona_id)
          WHERE ${PERIODO_SQL} IS NOT NULL GROUP BY 1`,
      ),
      q<{ clave: string; grupo: string; n: number }>(
        `WITH c AS (${CONSTITUCIONES})
         SELECT ${PERIODO_SQL} AS clave, g.nombre AS grupo, count(*)::int AS n
           FROM c
           JOIN sociedad_actividades sa ON sa.sociedad_id = c.sociedad_id AND sa.orden = 1
           JOIN grupos_clae g ON g.codigo = sa.clae_grupo
          WHERE ${PERIODO_SQL} IS NOT NULL GROUP BY 1, 2`,
      ),
      q<{ clave: string; departamento: string; n: number }>(
        `WITH c AS (${CONSTITUCIONES})
         SELECT ${PERIODO_SQL} AS clave, d.nombre AS departamento, count(*)::int AS n
           FROM c
           JOIN domicilios dom ON dom.id = c.domicilio_id
           JOIN localidades l ON l.id = dom.localidad_id
           JOIN departamentos d ON d.id = l.departamento_id
          WHERE ${PERIODO_SQL} IS NOT NULL GROUP BY 1, 2`,
      ),
    ]);

  const pct = (a: number, b: number) => (b > 0 ? (100 * a) / b : 0);
  const DIA = 86_400_000;

  const periodosOut: PeriodoPandemia[] = PERIODOS.map((p) => {
    const r = periodos.find((x) => x.clave === p.clave);
    const per = personas.find((x) => x.clave === p.clave);
    const n = r?.n ?? 0;
    const semanasPeriodo = (Date.parse(p.hasta) - Date.parse(p.desde) + DIA) / (7 * DIA);
    return {
      clave: p.clave,
      etiqueta: p.etiqueta,
      detalle: p.detalle,
      constituciones: n,
      semanas: Math.round(semanasPeriodo * 10) / 10,
      porSemana: n / semanasPeriodo,
      tipos: {
        sas: pct(r?.sas ?? 0, n),
        srl: pct(r?.srl ?? 0, n),
        sa: pct(r?.sa ?? 0, n),
        otras: pct(n - (r?.sas ?? 0) - (r?.srl ?? 0) - (r?.sa ?? 0), n),
      },
      miembrosPorConstitucion: r?.miembros ?? null,
      debutantes: per && per.total > 0 ? pct(per.debutantes, per.total) : null,
    };
  });

  // Tabla "por período" con % sobre el total con dato de cada período. Solo
  // los grupos más grandes (en el conjunto), para que la tabla sea legible.
  function porPeriodo<K extends string>(filas: ({ clave: string; n: number } & Record<K, string>)[], campo: K, tope: number) {
    const totalPorPeriodo: Record<string, number> = {};
    const totalPorItem = new Map<string, number>();
    for (const f of filas) {
      totalPorPeriodo[f.clave] = (totalPorPeriodo[f.clave] ?? 0) + f.n;
      totalPorItem.set(f[campo], (totalPorItem.get(f[campo]) ?? 0) + f.n);
    }
    const items = [...totalPorItem.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, tope)
      .map(([item]) => ({
        item,
        porPeriodo: Object.fromEntries(
          PERIODOS.map((p) => [
            p.clave,
            pct(filas.find((f) => f.clave === p.clave && f[campo] === item)?.n ?? 0, totalPorPeriodo[p.clave] ?? 0),
          ]),
        ),
      }));
    return { items, totalPorPeriodo };
  }
  const act = porPeriodo(actividades, "grupo", 12);
  const dep = porPeriodo(departamentos, "departamento", 18);

  return {
    generadoEl: new Date().toISOString(),
    semanas,
    meses,
    anios,
    aislamiento: {
      desde: AISLAMIENTO_DESDE,
      hasta: AISLAMIENTO_HASTA,
      publicadasDesde: PUBLICADAS_DESDE,
      firmadas: aisl[0]?.firmadas ?? 0,
      firmadasPublicadasDespues: aisl[0]?.despues ?? 0,
      publicadas: aisl[0]?.publicadas ?? 0,
    },
    coladas,
    demoraMensual: demora,
    primeraQuincenaMarzo: marzo,
    periodos: periodosOut,
    actividades: act.items.map((i) => ({ grupo: i.item, porPeriodo: i.porPeriodo })),
    actividadesConDato: act.totalPorPeriodo,
    departamentos: dep.items.map((i) => ({ departamento: i.item, porPeriodo: i.porPeriodo })),
    departamentosConDato: dep.totalPorPeriodo,
  };
}
