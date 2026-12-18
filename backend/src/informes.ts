import { Router } from "express";
import { asyncHandler } from "./asyncHandler.js";
import { pool } from "./auth.js";
import { cruceDepartamentoTipo } from "./anuarioCruce.js";
import { resumenAnuario } from "./anuarioResumen.js";
import { PRIMER_ANIO_ANUARIO, SQL_CONSTITUCIONES } from "./constituciones.js";
import { obtenerInformeMacro } from "./informeMacro.js";
import { obtenerInformePandemia } from "./informePandemia.js";
import { obtenerInformeRed } from "./informeRed.js";

// Precómputo de /informes (ver docs/pendientes.md). A diferencia del resto
// del schema (que carga el pipeline Python externo), estas dos tablas las
// escribe únicamente este módulo — job diario (ver cron en server.ts) +
// botón manual en el panel admin (POST /api/admin/procesos/informes/ejecutar,
// ver procesos.ts). Sin funciones SQL nuevas a propósito: es más simple hacer el
// cálculo acá que armar una función SQL compleja para algo que corre una
// vez al día.
//
// Qué cuenta como "sociedad constituida en el año X" está definido una sola
// vez en constituciones.ts (SQL_CONSTITUCIONES), compartido con el
// directorio: una fila por sociedad, fecha del contrato con respaldo en la
// primera publicación del edicto. Todo filtra sociedades.oculta = FALSE
// (habeas data).

// Después de los upserts, borra las filas que el cálculo ya no produce (un
// rubro que quedó en 0 en un año, una sociedad que pasó a oculta, un cambio
// de criterio): sin esto quedaban con su número viejo para siempre.
// `claves` = columnas de la clave primaria con su tipo SQL.
async function borrarSobrantes(
  tabla: string,
  claves: Record<string, "int" | "text">,
  filas: object[],
): Promise<void> {
  const columnas = Object.keys(claves);
  const definicion = columnas.map((c) => `${c} ${claves[c]}`).join(", ");
  const igualdad = columnas.map((c) => `x.${c} = t.${c}`).join(" AND ");
  await pool().query(
    `DELETE FROM ${tabla} t
     WHERE NOT EXISTS (
       SELECT 1 FROM jsonb_to_recordset($1::jsonb) AS x(${definicion}) WHERE ${igualdad}
     )`,
    [JSON.stringify(filas.map((f) => Object.fromEntries(columnas.map((c) => [c, (f as Record<string, unknown>)[c]]))))],
  );
}

interface DepartamentoActivoRow {
  departamento_id: number;
  cantidad_sociedades: number;
  cantidad_ultimo_anio: number;
}

async function recalcularDepartamentos(): Promise<number> {
  const { rows } = await pool().query<DepartamentoActivoRow>(`
    WITH ventana AS (
      SELECT max(fecha_publicacion) AS hasta, max(fecha_publicacion) - INTERVAL '1 year' AS desde
      FROM actos
    ),
    constituciones AS (${SQL_CONSTITUCIONES})
    SELECT
      dep.id AS departamento_id,
      count(*)::int AS cantidad_sociedades,
      count(*) FILTER (
        WHERE c.primera_publicacion > v.desde AND c.primera_publicacion <= v.hasta
      )::int AS cantidad_ultimo_anio
    FROM constituciones c
    JOIN sociedades s ON s.id = c.sociedad_id
    JOIN domicilios d ON d.id = s.domicilio_id
    JOIN localidades loc ON loc.id = d.localidad_id
    JOIN departamentos dep ON dep.id = loc.departamento_id
    CROSS JOIN ventana v
    GROUP BY dep.id
  `);

  // actualizado_el = cuándo cambiaron los números, no cuándo corrió el
  // recálculo: el WHERE del DO UPDATE deja la fila intacta si los valores
  // son iguales. Es lo que alimenta el <lastmod> del sitemap y el
  // dateModified del JSON-LD: si dijera "hoy" todos los días (como antes),
  // Google aprende que el lastmod del sitio miente y lo ignora en todas
  // las páginas, fichas incluidas. Mismo criterio en los upserts de abajo.
  for (const r of rows) {
    await pool().query(
      `INSERT INTO informe_departamentos_activos
         (departamento_id, cantidad_sociedades, cantidad_ultimo_anio, actualizado_el)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (departamento_id) DO UPDATE SET
         cantidad_sociedades = EXCLUDED.cantidad_sociedades,
         cantidad_ultimo_anio = EXCLUDED.cantidad_ultimo_anio,
         actualizado_el = now()
       WHERE (informe_departamentos_activos.cantidad_sociedades, informe_departamentos_activos.cantidad_ultimo_anio)
             IS DISTINCT FROM (EXCLUDED.cantidad_sociedades, EXCLUDED.cantidad_ultimo_anio)`,
      [r.departamento_id, r.cantidad_sociedades, r.cantidad_ultimo_anio],
    );
  }
  await borrarSobrantes("informe_departamentos_activos", { departamento_id: "int" }, rows);
  return rows.length;
}

interface DepartamentoPorAnioRow {
  departamento_id: number;
  anio: number;
  cantidad_sociedades: number;
}

// Serie histórica por departamento, para el gráfico de líneas de
// /informes/departamentos-mas-activos. Tabla aparte de
// informe_departamentos_activos (que es un total por departamento, no una
// serie) para no forzar ese shape a cargar años que no necesita.
async function recalcularDepartamentosPorAnio(): Promise<number> {
  const { rows } = await pool().query<DepartamentoPorAnioRow>(`
    SELECT
      dep.id AS departamento_id,
      c.anio,
      count(*)::int AS cantidad_sociedades
    FROM (${SQL_CONSTITUCIONES}) c
    JOIN sociedades s ON s.id = c.sociedad_id
    JOIN domicilios d ON d.id = s.domicilio_id
    JOIN localidades loc ON loc.id = d.localidad_id
    JOIN departamentos dep ON dep.id = loc.departamento_id
    WHERE c.anio >= ${PRIMER_ANIO_ANUARIO}
    GROUP BY dep.id, c.anio
  `);

  for (const r of rows) {
    await pool().query(
      `INSERT INTO informe_departamento_por_anio (departamento_id, anio, cantidad_sociedades, actualizado_el)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (departamento_id, anio) DO UPDATE SET
         cantidad_sociedades = EXCLUDED.cantidad_sociedades,
         actualizado_el = now()
       WHERE informe_departamento_por_anio.cantidad_sociedades IS DISTINCT FROM EXCLUDED.cantidad_sociedades`,
      [r.departamento_id, r.anio, r.cantidad_sociedades],
    );
  }
  await borrarSobrantes("informe_departamento_por_anio", { departamento_id: "int", anio: "int" }, rows);
  return rows.length;
}

interface AnuarioAcumulado {
  sociedadesConstituidas: number;
  personasInvolucradas: number;
  grupoClaeMasActivo: string | null;
  departamentoMasActivo: string | null;
  tipoSociedadMasComun: string | null;
}

// "Más frecuente por año" (grupo CLAE / departamento / tipo de sociedad):
// misma técnica en las tres — agrupar por (año, valor), y DISTINCT ON (año)
// ordenado por cantidad DESC se queda con el más frecuente de cada año.
const SQL_MODA_POR_ANIO = (joinExtra: string, columnaValor: string) => `
  SELECT DISTINCT ON (anio) anio, valor FROM (
    SELECT c.anio, ${columnaValor} AS valor, count(*) AS cnt
    FROM (${SQL_CONSTITUCIONES}) c
    JOIN sociedades s ON s.id = c.sociedad_id
    ${joinExtra}
    WHERE c.anio >= ${PRIMER_ANIO_ANUARIO}
    GROUP BY c.anio, valor
  ) x
  ORDER BY anio, cnt DESC, valor
`;

interface AnuarioMesRow {
  anio: number;
  mes: number;
  cantidad_sociedades: number;
}

// Distribución mensual, para el gráfico de barras de /informes/anuario-:anio.
async function recalcularAnuarioMes(): Promise<number> {
  const { rows } = await pool().query<AnuarioMesRow>(`
    SELECT
      c.anio,
      c.mes,
      count(*)::int AS cantidad_sociedades
    FROM (${SQL_CONSTITUCIONES}) c
    WHERE c.anio >= ${PRIMER_ANIO_ANUARIO}
    GROUP BY c.anio, c.mes
  `);

  for (const r of rows) {
    await pool().query(
      `INSERT INTO informe_anuario_mes (anio, mes, cantidad_sociedades, actualizado_el)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (anio, mes) DO UPDATE SET
         cantidad_sociedades = EXCLUDED.cantidad_sociedades,
         actualizado_el = now()
       WHERE informe_anuario_mes.cantidad_sociedades IS DISTINCT FROM EXCLUDED.cantidad_sociedades`,
      [r.anio, r.mes, r.cantidad_sociedades],
    );
  }
  await borrarSobrantes("informe_anuario_mes", { anio: "int", mes: "int" }, rows);
  return rows.length;
}

interface AnuarioTipoSociedadRow {
  anio: number;
  tipo_sociedad: string;
  cantidad_sociedades: number;
}

// Distribución por tipo societario, para el donut de /informes/anuario-:anio.
// Se guarda con abreviatura (S.A.S., S.A., ...) cuando existe -- son las
// etiquetas que después se muestran en el gráfico, y no todos los tipos
// tienen una definida (ver tipos_sociedad.abreviatura), de ahí el COALESCE.
async function recalcularAnuarioTipoSociedad(): Promise<number> {
  const { rows } = await pool().query<AnuarioTipoSociedadRow>(`
    SELECT
      c.anio,
      coalesce(ts.abreviatura, ts.nombre) AS tipo_sociedad,
      count(*)::int AS cantidad_sociedades
    FROM (${SQL_CONSTITUCIONES}) c
    JOIN sociedades s ON s.id = c.sociedad_id
    JOIN tipos_sociedad ts ON ts.id = s.tipo_sociedad_id
    WHERE c.anio >= ${PRIMER_ANIO_ANUARIO}
    GROUP BY c.anio, tipo_sociedad
  `);

  for (const r of rows) {
    await pool().query(
      `INSERT INTO informe_anuario_tipo_sociedad (anio, tipo_sociedad, cantidad_sociedades, actualizado_el)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (anio, tipo_sociedad) DO UPDATE SET
         cantidad_sociedades = EXCLUDED.cantidad_sociedades,
         actualizado_el = now()
       WHERE informe_anuario_tipo_sociedad.cantidad_sociedades IS DISTINCT FROM EXCLUDED.cantidad_sociedades`,
      [r.anio, r.tipo_sociedad, r.cantidad_sociedades],
    );
  }
  await borrarSobrantes("informe_anuario_tipo_sociedad", { anio: "int", tipo_sociedad: "text" }, rows);
  return rows.length;
}

interface AnuarioActividadRow {
  anio: number;
  grupo_clae: string;
  cantidad_sociedades: number;
}

// Ranking completo de grupos CLAE por año -- el endpoint recorta al top 10
// (ver informesPublicoRouter.get("/anuario/:anio")), acá se guarda entero
// para no tener que decidir "cuántos guardar" en el momento del cálculo.
// Solo el grupo CLAE principal de cada sociedad (mismo criterio que
// grupoClaeMasActivo en recalcularAnuario): una sociedad puede declarar
// varias actividades; la principal sale de la vista
// sociedad_actividad_principal (migración 061), una por sociedad.
async function recalcularAnuarioActividad(): Promise<number> {
  const { rows } = await pool().query<AnuarioActividadRow>(`
    SELECT
      c.anio,
      g.nombre AS grupo_clae,
      count(*)::int AS cantidad_sociedades
    FROM (${SQL_CONSTITUCIONES}) c
    JOIN sociedad_actividad_principal sa ON sa.sociedad_id = c.sociedad_id
    JOIN grupos_clae g ON g.codigo = sa.clae_grupo
    WHERE c.anio >= ${PRIMER_ANIO_ANUARIO}
    GROUP BY c.anio, grupo_clae
  `);

  for (const r of rows) {
    await pool().query(
      `INSERT INTO informe_anuario_actividad (anio, grupo_clae, cantidad_sociedades, actualizado_el)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (anio, grupo_clae) DO UPDATE SET
         cantidad_sociedades = EXCLUDED.cantidad_sociedades,
         actualizado_el = now()
       WHERE informe_anuario_actividad.cantidad_sociedades IS DISTINCT FROM EXCLUDED.cantidad_sociedades`,
      [r.anio, r.grupo_clae, r.cantidad_sociedades],
    );
  }
  await borrarSobrantes("informe_anuario_actividad", { anio: "int", grupo_clae: "text" }, rows);
  return rows.length;
}

async function recalcularAnuario(): Promise<number> {
  const base = await pool().query<{ anio: number; sociedades_constituidas: number }>(`
    SELECT c.anio, count(*)::int AS sociedades_constituidas
    FROM (${SQL_CONSTITUCIONES}) c
    WHERE c.anio >= ${PRIMER_ANIO_ANUARIO}
    GROUP BY c.anio
  `);

  const personas = await pool().query<{ anio: number; personas_involucradas: number }>(`
    SELECT c.anio, count(DISTINCT vi.persona_id)::int AS personas_involucradas
    FROM (${SQL_CONSTITUCIONES}) c
    JOIN actos a ON a.sociedad_id = c.sociedad_id
    JOIN tipos_acto ta ON ta.id = a.tipo_acto_id AND ta.nombre = 'Constitucion'
    JOIN vinculos vi ON vi.acto_alta_id = a.id AND vi.persona_id IS NOT NULL
    WHERE c.anio >= ${PRIMER_ANIO_ANUARIO}
    GROUP BY c.anio
  `);

  const grupoClae = await pool().query<{ anio: number; valor: string }>(
    SQL_MODA_POR_ANIO(
      "JOIN sociedad_actividad_principal sa ON sa.sociedad_id = s.id JOIN grupos_clae g ON g.codigo = sa.clae_grupo",
      "g.nombre",
    ),
  );
  const departamento = await pool().query<{ anio: number; valor: string }>(
    SQL_MODA_POR_ANIO(
      "JOIN domicilios d ON d.id = s.domicilio_id JOIN localidades loc ON loc.id = d.localidad_id JOIN departamentos dep ON dep.id = loc.departamento_id",
      "dep.nombre",
    ),
  );
  const tipoSociedad = await pool().query<{ anio: number; valor: string }>(
    SQL_MODA_POR_ANIO("JOIN tipos_sociedad ts ON ts.id = s.tipo_sociedad_id", "ts.nombre"),
  );

  const porAnio = new Map<number, AnuarioAcumulado>();
  for (const r of base.rows) {
    porAnio.set(r.anio, {
      sociedadesConstituidas: r.sociedades_constituidas,
      personasInvolucradas: 0,
      grupoClaeMasActivo: null,
      departamentoMasActivo: null,
      tipoSociedadMasComun: null,
    });
  }
  for (const r of personas.rows) {
    const actual = porAnio.get(r.anio);
    if (actual) actual.personasInvolucradas = r.personas_involucradas;
  }
  for (const r of grupoClae.rows) {
    const actual = porAnio.get(r.anio);
    if (actual) actual.grupoClaeMasActivo = r.valor;
  }
  for (const r of departamento.rows) {
    const actual = porAnio.get(r.anio);
    if (actual) actual.departamentoMasActivo = r.valor;
  }
  for (const r of tipoSociedad.rows) {
    const actual = porAnio.get(r.anio);
    if (actual) actual.tipoSociedadMasComun = r.valor;
  }

  for (const [anio, d] of porAnio) {
    await pool().query(
      `INSERT INTO informe_anuario
         (anio, sociedades_constituidas, personas_involucradas, grupo_clae_mas_activo, departamento_mas_activo, tipo_sociedad_mas_comun, actualizado_el)
       VALUES ($1, $2, $3, $4, $5, $6, now())
       ON CONFLICT (anio) DO UPDATE SET
         sociedades_constituidas = EXCLUDED.sociedades_constituidas,
         personas_involucradas = EXCLUDED.personas_involucradas,
         grupo_clae_mas_activo = EXCLUDED.grupo_clae_mas_activo,
         departamento_mas_activo = EXCLUDED.departamento_mas_activo,
         tipo_sociedad_mas_comun = EXCLUDED.tipo_sociedad_mas_comun,
         actualizado_el = now()
       WHERE (informe_anuario.sociedades_constituidas, informe_anuario.personas_involucradas,
              informe_anuario.grupo_clae_mas_activo, informe_anuario.departamento_mas_activo,
              informe_anuario.tipo_sociedad_mas_comun)
             IS DISTINCT FROM (EXCLUDED.sociedades_constituidas, EXCLUDED.personas_involucradas,
              EXCLUDED.grupo_clae_mas_activo, EXCLUDED.departamento_mas_activo,
              EXCLUDED.tipo_sociedad_mas_comun)`,
      [
        anio,
        d.sociedadesConstituidas,
        d.personasInvolucradas,
        d.grupoClaeMasActivo,
        d.departamentoMasActivo,
        d.tipoSociedadMasComun,
      ],
    );
  }
  await borrarSobrantes("informe_anuario", { anio: "int" }, [...porAnio.keys()].map((anio) => ({ anio })));
  return porAnio.size;
}

// Cubo de constituciones (migración 060): todas las dimensiones cruzadas,
// para el MCP y la tabla departamento × tipo de los anuarios. Se reemplaza
// entero dentro de una transacción (sin clave primaria: las dimensiones
// admiten NULL), así quien lee ve la versión vieja o la nueva, nunca a medias.
// Control: la suma por año tiene que dar igual que informe_anuario.
async function recalcularCuboConstituciones(): Promise<number> {
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM informe_constituciones_cubo");
    const { rowCount } = await client.query(`
      INSERT INTO informe_constituciones_cubo (anio, mes, departamento_id, tipo_sociedad_id, grupo_clae, cantidad)
      SELECT c.anio, c.mes, loc.departamento_id, s.tipo_sociedad_id, sa.clae_grupo, count(*)::int
      FROM (${SQL_CONSTITUCIONES}) c
      JOIN sociedades s ON s.id = c.sociedad_id
      LEFT JOIN domicilios d ON d.id = s.domicilio_id
      LEFT JOIN localidades loc ON loc.id = d.localidad_id
      LEFT JOIN sociedad_actividad_principal sa ON sa.sociedad_id = s.id
      WHERE c.anio >= ${PRIMER_ANIO_ANUARIO}
      GROUP BY 1, 2, 3, 4, 5
    `);
    const { rows: diferencias } = await client.query<{ anio: number; cubo: number; anuario: number | null }>(`
      SELECT k.anio, k.cubo, a.sociedades_constituidas AS anuario
      FROM (SELECT anio, sum(cantidad)::int AS cubo FROM informe_constituciones_cubo GROUP BY anio) k
      LEFT JOIN informe_anuario a ON a.anio = k.anio
      WHERE a.sociedades_constituidas IS DISTINCT FROM k.cubo
    `);
    if (diferencias.length > 0) {
      console.error("[informes] el cubo de constituciones no coincide con informe_anuario:", diferencias);
    }
    await client.query("COMMIT");
    return rowCount ?? 0;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function recalcularInformes(): Promise<{
  departamentos: number;
  anios: number;
  departamentosPorAnio: number;
  anuarioMeses: number;
  anuarioTiposSociedad: number;
  anuarioActividades: number;
  cuboConstituciones: number;
}> {
  const departamentos = await recalcularDepartamentos();
  const anios = await recalcularAnuario();
  const departamentosPorAnio = await recalcularDepartamentosPorAnio();
  const anuarioMeses = await recalcularAnuarioMes();
  const anuarioTiposSociedad = await recalcularAnuarioTipoSociedad();
  const anuarioActividades = await recalcularAnuarioActividad();
  const cuboConstituciones = await recalcularCuboConstituciones();
  console.log(
    `[informes] recalculado: ${departamentos} departamentos, ${anios} años, ${departamentosPorAnio} filas departamento×año, ` +
      `${anuarioMeses} filas anuario×mes, ${anuarioTiposSociedad} filas anuario×tipo, ${anuarioActividades} filas anuario×actividad, ${cuboConstituciones} filas del cubo`,
  );
  return {
    departamentos,
    anios,
    departamentosPorAnio,
    anuarioMeses,
    anuarioTiposSociedad,
    anuarioActividades,
    cuboConstituciones,
  };
}

// --- Endpoints públicos (sin auth): el frontend los consulta para hidratar
// las páginas de /informes. El HTML servido a crawlers ya viene armado por
// el middleware SEO (ver seo.ts), que lee estas mismas tablas directo. ---
export const informesPublicoRouter = Router();

// "La red societaria de Mendoza" (en vivo): ver informeRed.ts. 404 hasta que
// la red se calcule por primera vez.
informesPublicoRouter.get(
  "/red-societaria",
  asyncHandler(async (_req, res) => {
    const informe = await obtenerInformeRed();
    if (!informe) return res.status(404).json({ error: "La red todavía no se calculó." });
    return res.json(informe);
  }),
);

// Estudio fechado "La pandemia y la creación de sociedades" (informePandemia.ts).
// Estudio fechado "¿La economía crea sociedades?": constituciones de la base
// (sin ocultas) contra series macro fijas en data/seriesMacro.ts.
informesPublicoRouter.get(
  "/economia",
  asyncHandler(async (_req, res) => {
    res.json(await obtenerInformeMacro());
  }),
);

informesPublicoRouter.get(
  "/pandemia",
  asyncHandler(async (_req, res) => {
    res.json(await obtenerInformePandemia());
  }),
);

informesPublicoRouter.get(
  "/departamentos-activos",
  asyncHandler(async (_req, res) => {
    const { rows } = await pool().query<{
      departamento_id: number;
      nombre: string;
      cantidad_sociedades: number;
      cantidad_ultimo_anio: number;
      actualizado_el: string;
    }>(
      `SELECT i.departamento_id, d.nombre, i.cantidad_sociedades, i.cantidad_ultimo_anio, i.actualizado_el
       FROM informe_departamentos_activos i
       JOIN departamentos d ON d.id = i.departamento_id
       ORDER BY i.cantidad_sociedades DESC`,
    );
    // No precomputado (a diferencia del resto): es un único COUNT con filtro,
    // mucho más liviano que las agregaciones por departamento/año de arriba,
    // así que no vale la pena la complejidad de guardarlo en una tabla.
    const { rows: sinDepto } = await pool().query<{ sin_departamento: number }>(
      `SELECT count(*)::int AS sin_departamento
       FROM sociedades s
       LEFT JOIN domicilios d ON d.id = s.domicilio_id
       WHERE s.oculta = FALSE AND (s.domicilio_id IS NULL OR d.localidad_id IS NULL)`,
    );
    return res.json({
      departamentos: rows.map((r) => ({
        departamentoId: r.departamento_id,
        nombre: r.nombre,
        cantidadSociedades: r.cantidad_sociedades,
        cantidadUltimoAnio: r.cantidad_ultimo_anio,
      })),
      actualizadoEl: rows[0]?.actualizado_el ?? null,
      sinDepartamento: sinDepto[0]?.sin_departamento ?? 0,
    });
  }),
);

// Serie por año y departamento, para el gráfico de líneas. Shape pensado
// para consumo directo del gráfico: un array de años (eje X compartido) +
// un array de departamentos con un array de valores alineado a esos años
// (0 en los años sin sociedades constituidas en ese departamento).
informesPublicoRouter.get(
  "/departamentos-por-anio",
  asyncHandler(async (_req, res) => {
    const { rows } = await pool().query<{
      departamento_id: number;
      nombre: string;
      anio: number;
      cantidad_sociedades: number;
    }>(
      `SELECT i.departamento_id, d.nombre, i.anio, i.cantidad_sociedades
       FROM informe_departamento_por_anio i
       JOIN departamentos d ON d.id = i.departamento_id
       ORDER BY d.nombre, i.anio`,
    );

    const anios = [...new Set(rows.map((r) => r.anio))].sort((a, b) => a - b);
    const indicePorAnio = new Map(anios.map((anio, i) => [anio, i]));
    const porDepartamento = new Map<
      number,
      { departamentoId: number; nombre: string; valores: number[] }
    >();
    for (const r of rows) {
      let entrada = porDepartamento.get(r.departamento_id);
      if (!entrada) {
        entrada = { departamentoId: r.departamento_id, nombre: r.nombre, valores: anios.map(() => 0) };
        porDepartamento.set(r.departamento_id, entrada);
      }
      entrada.valores[indicePorAnio.get(r.anio)!] = r.cantidad_sociedades;
    }

    return res.json({ anios, departamentos: [...porDepartamento.values()] });
  }),
);

// Lista de años disponibles, para que el hub (/informes) arme sus links a
// cada anuario sin tener que adivinar el rango.
informesPublicoRouter.get(
  "/anuarios",
  asyncHandler(async (_req, res) => {
    const { rows } = await pool().query<{ anio: number }>(
      "SELECT anio FROM informe_anuario ORDER BY anio DESC",
    );
    return res.json({ anios: rows.map((r) => r.anio) });
  }),
);

informesPublicoRouter.get(
  "/anuario/:anio",
  asyncHandler(async (req, res) => {
    const anio = Number(req.params.anio);
    if (!Number.isInteger(anio)) return res.status(400).json({ error: "Año inválido." });

    const { rows } = await pool().query<{
      anio: number;
      sociedades_constituidas: number;
      personas_involucradas: number;
      grupo_clae_mas_activo: string | null;
      departamento_mas_activo: string | null;
      tipo_sociedad_mas_comun: string | null;
      actualizado_el: string;
    }>(
      `SELECT anio, sociedades_constituidas, personas_involucradas,
              grupo_clae_mas_activo, departamento_mas_activo, tipo_sociedad_mas_comun, actualizado_el
       FROM informe_anuario WHERE anio = $1`,
      [anio],
    );
    const fila = rows[0];
    if (!fila) return res.status(404).json({ error: "No hay informe para ese año." });

    const { rows: filasMes } = await pool().query<{ mes: number; cantidad_sociedades: number }>(
      "SELECT mes, cantidad_sociedades FROM informe_anuario_mes WHERE anio = $1",
      [anio],
    );
    const cantidadPorMes = new Map(filasMes.map((r) => [r.mes, r.cantidad_sociedades]));
    // 12 siempre, con 0 en los meses sin constituciones -- así el gráfico de
    // barras no salta meses (mismo criterio que "valores" en departamentos-por-anio).
    const meses = Array.from({ length: 12 }, (_, i) => ({
      mes: i + 1,
      cantidad: cantidadPorMes.get(i + 1) ?? 0,
    }));

    const { rows: filasTipo } = await pool().query<{ tipo_sociedad: string; cantidad_sociedades: number }>(
      "SELECT tipo_sociedad, cantidad_sociedades FROM informe_anuario_tipo_sociedad WHERE anio = $1 ORDER BY cantidad_sociedades DESC",
      [anio],
    );
    // Agrupa en "Otros" lo que pese menos de 5% del total -- con hasta 11
    // tipos posibles y uno solo (S.A.S.) dominando la mayoría de los años, un
    // donut con todas las porciones queda ilegible (varias casi invisibles).
    const totalTipos = filasTipo.reduce((acc, r) => acc + r.cantidad_sociedades, 0) || 1;
    const tipoSociedad: { tipo: string; cantidad: number }[] = [];
    let otros = 0;
    for (const r of filasTipo) {
      if (r.cantidad_sociedades / totalTipos < 0.05) otros += r.cantidad_sociedades;
      else tipoSociedad.push({ tipo: r.tipo_sociedad, cantidad: r.cantidad_sociedades });
    }
    if (otros > 0) tipoSociedad.push({ tipo: "Otros", cantidad: otros });

    const { rows: filasActividad } = await pool().query<{ grupo_clae: string; cantidad_sociedades: number }>(
      "SELECT grupo_clae, cantidad_sociedades FROM informe_anuario_actividad WHERE anio = $1 ORDER BY cantidad_sociedades DESC LIMIT 10",
      [anio],
    );
    const actividadesTop10 = filasActividad.map((r) => ({
      grupoClae: r.grupo_clae,
      cantidad: r.cantidad_sociedades,
    }));

    const { rows: filasDepartamento } = await pool().query<{
      departamento_id: number;
      nombre: string;
      cantidad_sociedades: number;
    }>(
      `SELECT i.departamento_id, d.nombre, i.cantidad_sociedades
       FROM informe_departamento_por_anio i
       JOIN departamentos d ON d.id = i.departamento_id
       WHERE i.anio = $1
       ORDER BY i.cantidad_sociedades DESC`,
      [anio],
    );
    const departamentos = filasDepartamento.map((r) => ({
      departamentoId: r.departamento_id,
      nombre: r.nombre,
      cantidad: r.cantidad_sociedades,
    }));
    const departamentoTipo = await cruceDepartamentoTipo(pool(), anio);

    return res.json({
      anio: fila.anio,
      sociedadesConstituidas: fila.sociedades_constituidas,
      personasInvolucradas: fila.personas_involucradas,
      grupoClaeMasActivo: fila.grupo_clae_mas_activo,
      departamentoMasActivo: fila.departamento_mas_activo,
      tipoSociedadMasComun: fila.tipo_sociedad_mas_comun,
      actualizadoEl: fila.actualizado_el,
      resumen: await resumenAnuario(pool(), anio),
      meses,
      tipoSociedad,
      actividadesTop10,
      departamentos,
      departamentoTipo,
    });
  }),
);
