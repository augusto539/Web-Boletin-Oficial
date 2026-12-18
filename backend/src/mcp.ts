import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import cors from "cors";
import express, { type Request, type Response, Router } from "express";
import rateLimit from "express-rate-limit";
import { Pool } from "pg";
import * as z from "zod";
import { pool as poolAuth } from "./auth.js";
import { modoSoloAdminActivo } from "./configuracion.js";
import { SQL_CONSTITUCIONES } from "./constituciones.js";

// Servidor MCP público de INGcome (ver docs/plan_servidor_mcp.md): deja que
// Claude, ChatGPT y otros asistentes consulten la base y lleven al usuario a
// las fichas del sitio.
//
// Reglas que no se negocian:
//   * Solo lectura, con boletin_api (el rol de PostGraphile): la RLS de
//     habeas data (oculta = true) aplica sola. Nunca boletin_auth/admin acá.
//   * De personas físicas solo el NOMBRE y sus sociedades. Nunca DNI, CUIT,
//     fecha de nacimiento, domicilio, domicilio electrónico, id interno ni
//     link a /persona/:id. Lo que entra a la conversación de un asistente
//     queda en registros de terceros y no se puede borrar después.
//   * Toda lista tiene tope y toda respuesta lleva links al sitio.
//   * Sin estado: cada request arma su propio McpServer y no queda nada en
//     memoria entre llamadas.

let poolApiSingleton: Pool | null = null;
function poolApi(): Pool {
  if (!poolApiSingleton) {
    poolApiSingleton = new Pool({
      connectionString: process.env.DATABASE_URL_API,
      max: 3,
      // Ninguna consulta de acá debería pasar de unos pocos cientos de ms; si
      // algo se va de mambo, que no se coma la CPU de la web.
      options: "-c statement_timeout=5000",
    });
  }
  return poolApiSingleton;
}

function siteUrl(): string {
  return (process.env.SITE_URL ?? "http://localhost:5050").replace(/\/$/, "");
}

// utm_source=mcp: así Analytics distingue el tráfico que trae el MCP. La
// etiqueta canonical de cada página evita que Google lo cuente como duplicado.
function url(ruta: string): string {
  return `${siteUrl()}${ruta}${ruta.includes("?") ? "&" : "?"}utm_source=mcp`;
}
const urlSociedad = (id: string | number) => url(`/sociedad/${id}`);

const CUIT_RE = /^\d{11}$/;

// En la base los tipos están escritos completos ("Sociedad Anonima"); los
// asistentes suelen mandar la sigla. Sin esto, tipo "S.A." no filtraba nada.
const SIGLAS_TIPO: Record<string, string> = {
  sas: "Sociedad por Acciones Simplificada",
  sa: "Sociedad Anonima",
  srl: "Sociedad de Responsabilidad Limitada",
  ute: "Union Transitoria",
  ut: "Union Transitoria",
};
function patronTipo(tipo: string): string {
  const sigla = tipo.toLowerCase().replace(/[^a-z]/g, "");
  return SIGLAS_TIPO[sigla] ?? `%${tipo.trim()}%`;
}

// ── Registro de uso (anónimo) ──────────────────────────────────────────────
// Ver migración 059: herramienta, hora redondeada, cantidad de resultados,
// cliente (por User-Agent, solo la familia) y duración. Sin IP ni lo que se
// buscó: en buscar_persona eso sería un nombre de persona.

type Cliente = "claude" | "chatgpt" | "otro";
function clienteDesdeUserAgent(ua: string | undefined): Cliente {
  const t = (ua ?? "").toLowerCase();
  if (t.includes("claude") || t.includes("anthropic")) return "claude";
  if (t.includes("openai") || t.includes("chatgpt")) return "chatgpt";
  return "otro";
}

function registrarUso(herramienta: string, resultados: number, cliente: Cliente, ms: number, error: boolean) {
  poolAuth()
    .query(
      "INSERT INTO uso_mcp (herramienta, resultados, cliente, duracion_ms, error) VALUES ($1, $2, $3, $4, $5)",
      [herramienta, resultados, cliente, Math.round(ms), error],
    )
    .catch((err) => console.error("[mcp] no se pudo registrar el uso:", err));
}

export async function limpiarUsoMcpAntiguo(): Promise<void> {
  await poolAuth().query("DELETE FROM uso_mcp WHERE hora < now() - interval '12 months'");
}

// ── Respuestas ──────────────────────────────────────────────────────────────

interface Resultado {
  datos: unknown;
  cantidad: number;
}

class ErrorParaElAsistente extends Error {}

function texto(datos: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(datos, null, 1) }] };
}

const FUENTE =
  "Fuente: INGcome (ingcome.com.ar), a partir de los edictos del Boletín Oficial de Mendoza. " +
  "Citá siempre el link de la ficha: ahí están el historial completo de actos, el grafo de vínculos y la descarga en PDF.";

// ── Consultas ───────────────────────────────────────────────────────────────

const SELECT_RESUMEN_SOCIEDAD = `
  s.id::text, s.nombre, s.cuit, ts.nombre AS tipo,
  to_char(s.fecha_constitucion, 'YYYY-MM-DD') AS fecha_constitucion,
  dep.nombre AS departamento,
  (SELECT ta.nombre FROM actos a JOIN tipos_acto ta ON ta.id = a.tipo_acto_id
    WHERE a.sociedad_id = s.id AND a.tipo_acto_id IN (4, 5, 20, 21)
    ORDER BY a.fecha_publicacion DESC NULLS LAST LIMIT 1) AS disolucion_o_concurso`;

const JOINS_RESUMEN_SOCIEDAD = `
  LEFT JOIN tipos_sociedad ts ON ts.id = s.tipo_sociedad_id
  LEFT JOIN domicilios d ON d.id = s.domicilio_id
  LEFT JOIN localidades loc ON loc.id = d.localidad_id
  LEFT JOIN departamentos dep ON dep.id = loc.departamento_id`;

interface FilaResumen {
  id: string;
  nombre: string;
  cuit: string | null;
  tipo: string | null;
  fecha_constitucion: string | null;
  departamento: string | null;
  disolucion_o_concurso: string | null;
}

function resumen(f: FilaResumen) {
  return {
    id: Number(f.id),
    nombre: f.nombre,
    tipo: f.tipo,
    cuit: f.cuit,
    fecha_constitucion: f.fecha_constitucion,
    departamento: f.departamento,
    ...(f.disolucion_o_concurso && { publicacion_de: f.disolucion_o_concurso }),
    url: urlSociedad(f.id),
  };
}

async function buscarSociedades(a: {
  nombre?: string;
  cuit?: string;
  departamento?: string;
  tipo?: string;
  anio_constitucion?: number;
}): Promise<Resultado> {
  const filtros: string[] = ["s.oculta = FALSE"];
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  let orden = "s.nombre";

  if (a.cuit) {
    const digitos = a.cuit.replace(/\D/g, "");
    if (!CUIT_RE.test(digitos)) throw new ErrorParaElAsistente("El CUIT tiene que tener 11 dígitos.");
    // CUIT completo y exacto: un fragmento serviría para ir probando números.
    filtros.push(`regexp_replace(s.cuit, '\\D', '', 'g') = ${p(digitos)}`);
  } else if (a.nombre && a.nombre.trim().length >= 3) {
    const t = p(a.nombre.trim());
    filtros.push(
      `(s.nombre_normalizado % upper(unaccent(${t})) OR upper(unaccent(${t})) <% s.nombre_normalizado)`,
    );
    orden = `GREATEST(similarity(s.nombre_normalizado, upper(unaccent(${t}))),
                      word_similarity(upper(unaccent(${t})), s.nombre_normalizado)) DESC`;
  } else {
    throw new ErrorParaElAsistente("Indicá un nombre (3 letras o más) o un CUIT completo de la sociedad.");
  }
  if (a.departamento) filtros.push(`unaccent(dep.nombre) ILIKE unaccent(${p(a.departamento.trim())})`);
  if (a.tipo) filtros.push(`unaccent(ts.nombre) ILIKE unaccent(${p(patronTipo(a.tipo))})`);
  if (a.anio_constitucion) filtros.push(`extract(year FROM s.fecha_constitucion) = ${p(a.anio_constitucion)}`);

  const { rows } = await poolApi().query<FilaResumen>(
    `SELECT ${SELECT_RESUMEN_SOCIEDAD} FROM sociedades s ${JOINS_RESUMEN_SOCIEDAD}
      WHERE ${filtros.join(" AND ")} ORDER BY ${orden} LIMIT 10`,
    params,
  );
  return {
    cantidad: rows.length,
    datos: {
      resultados: rows.map(resumen),
      nota:
        rows.length === 0
          ? "Sin resultados. Probá con menos palabras o sin el tipo societario (S.A., S.R.L.)."
          : "Máximo 10 resultados. Para el detalle usá ver_sociedad con el id.",
      fuente: FUENTE,
    },
  };
}

async function verSociedad(id: number): Promise<Resultado> {
  const { rows } = await poolApi().query<
    FilaResumen & {
      capital_inicial: string | null;
      objeto_social: string | null;
      domicilio: string | null;
      localidad: string | null;
      actividad_principal: string | null;
    }
  >(
    `SELECT ${SELECT_RESUMEN_SOCIEDAD},
            s.capital_inicial::text, s.objeto_social,
            d.domicilio_completo AS domicilio, loc.nombre AS localidad,
            gc.nombre AS actividad_principal
       FROM sociedades s ${JOINS_RESUMEN_SOCIEDAD}
       LEFT JOIN sociedad_actividades sa ON sa.sociedad_id = s.id AND sa.orden = 1
       LEFT JOIN grupos_clae gc ON gc.codigo = sa.clae_grupo
      WHERE s.id = $1 AND s.oculta = FALSE`,
    [id],
  );
  const s = rows[0];
  if (!s) throw new ErrorParaElAsistente("No existe una sociedad pública con ese id.");

  const [{ rows: integrantes }, { rows: actos }, { rows: red }, { rows: cantActos }] = await Promise.all([
    // Solo nombre y rol, como en la ficha pública. Nada de documento.
    poolApi().query<{ nombre: string; rol: string; es_sociedad: boolean; sociedad_id: string | null; desde: string | null }>(
      `SELECT coalesce(p.nombre, sm.nombre, v.nombre_juridico_fallback) AS nombre,
              r.nombre AS rol, (sm.id IS NOT NULL) AS es_sociedad, sm.id::text AS sociedad_id,
              to_char(v.fecha_entrada, 'YYYY-MM-DD') AS desde
         FROM vinculos v
         JOIN roles r ON r.id = v.rol_id
         LEFT JOIN personas_fisicas p ON p.id = v.persona_id AND p.oculta = FALSE
         LEFT JOIN sociedades sm ON sm.id = v.sociedad_miembro_id AND sm.oculta = FALSE
        WHERE v.sociedad_id = $1 AND v.fecha_salida IS NULL AND v.acto_baja_id IS NULL
          AND coalesce(p.nombre, sm.nombre, v.nombre_juridico_fallback) IS NOT NULL
        ORDER BY v.fecha_entrada NULLS LAST
        LIMIT 30`,
      [id],
    ),
    poolApi().query<{ tipo: string | null; fecha: string | null; capital_nuevo: string | null }>(
      `SELECT DISTINCT ON (ta.nombre, coalesce(a.fecha_acto, a.fecha_publicacion))
              ta.nombre AS tipo,
              to_char(coalesce(a.fecha_acto, a.fecha_publicacion), 'YYYY-MM-DD') AS fecha,
              a.capital_nuevo::text
         FROM actos a LEFT JOIN tipos_acto ta ON ta.id = a.tipo_acto_id
        WHERE a.sociedad_id = $1
        ORDER BY ta.nombre, coalesce(a.fecha_acto, a.fecha_publicacion) DESC NULLS LAST`,
      [id],
    ),
    poolApi().query<{ grado: number; tamano_componente: number; percentil_grado: number }>(
      "SELECT grado, tamano_componente, percentil_grado FROM metricas_red_de_sociedad($1)",
      [id],
    ),
    poolApi().query<{ n: string }>("SELECT count(*)::text AS n FROM actos WHERE sociedad_id = $1", [id]),
  ]);

  const ultimosActos = actos
    .sort((x, y) => (y.fecha ?? "").localeCompare(x.fecha ?? ""))
    .slice(0, 5)
    .map((a) => ({ tipo: a.tipo, fecha: a.fecha, ...(a.capital_nuevo && { capital_nuevo: a.capital_nuevo }) }));
  const objeto = s.objeto_social && s.objeto_social.length > 600 ? `${s.objeto_social.slice(0, 600)}…` : s.objeto_social;

  return {
    cantidad: 1,
    datos: {
      ...resumen(s),
      capital_inicial: s.capital_inicial,
      domicilio_legal: [s.domicilio, s.localidad].filter(Boolean).join(", ") || null,
      actividad_principal: s.actividad_principal,
      objeto_social: objeto,
      socios_y_autoridades: integrantes.map((i) => ({
        nombre: i.nombre,
        rol: i.rol,
        desde: i.desde,
        ...(i.es_sociedad && i.sociedad_id && { url: urlSociedad(i.sociedad_id) }),
      })),
      nota_socios:
        "Incluye todas las designaciones publicadas: si hubo cambios de autoridades, pueden figurar también las anteriores. Revisá las fechas y el historial en la ficha.",
      ultimos_actos: ultimosActos,
      total_actos_publicados: Number(cantActos[0]?.n ?? 0),
      ...(red[0] && {
        posicion_en_la_red: {
          vinculos_directos: red[0].grado,
          tamano_de_su_red: red[0].tamano_componente,
          mas_conectada_que_el_porcentaje: Math.round((red[0].percentil_grado ?? 0) * 100),
        },
      }),
      solo_en_el_sitio:
        "Historial completo de actos con link a cada edicto, grafo interactivo de vínculos, descarga en PDF/Excel y alertas cuando la sociedad publica algo nuevo.",
      fuente: FUENTE,
    },
  };
}

// Clave "calle + número" de un domicilio, para comparar direcciones escritas
// distinto ("San Martín 1351 piso 3 dpto 16" = "San Martin Nº 1.351, Capital").
// Las columnas calle/numero de domicilios están vacías: se saca del texto.
// Ignora piso y oficina a propósito: el caso típico es un estudio contable que
// es sede de muchas sociedades en el mismo edificio. NULL si el texto no tiene
// calle y número (p. ej. "Provincia de Mendoza", que agrupa ~100 sociedades
// sin relación) o si es una ruta (ahí el número es el de la ruta).
function sqlClaveDomicilio(col: string): string {
  // String.raw: las barras van tal cual a Postgres (\d, \1, \m).
  return String.raw`nullif(regexp_replace(substring(
    regexp_replace(regexp_replace(regexp_replace(lower(unaccent(${col})),
      '(\d)\.(\d)', '\1\2', 'g'),
      '\m(calle|avenida|av|bv|boulevard|n|nro|numero)\M|[º°]', ' ', 'g'),
      '[^a-z0-9]+', ' ', 'g')
    from '^\s*((?:\d+ de )?[a-z][a-z ]*? \d+)'), '\s+', ' ', 'g'), '')`;
}

async function sociedadesMismoDomicilio(id: number): Promise<Resultado> {
  const { rows: base } = await poolApi().query<{
    nombre: string;
    domicilio: string | null;
    clave: string | null;
    numero: string | null;
    departamento_id: number | null;
  }>(
    `SELECT s.nombre, d.domicilio_completo AS domicilio, x.clave,
            substring(x.clave from '(\\d+)$') AS numero, loc.departamento_id
       FROM sociedades s
       LEFT JOIN domicilios d ON d.id = s.domicilio_id
       LEFT JOIN localidades loc ON loc.id = d.localidad_id
       CROSS JOIN LATERAL (SELECT ${sqlClaveDomicilio("d.domicilio_completo")} AS clave) x
      WHERE s.id = $1 AND s.oculta = FALSE`,
    [id],
  );
  const b = base[0];
  if (!b) throw new ErrorParaElAsistente("No existe una sociedad pública con ese id.");
  if (!b.clave || !b.numero || /^(ruta|km|kilometro|camino|carril)\b/.test(b.clave)) {
    return {
      cantidad: 0,
      datos: {
        sociedad: b.nombre,
        domicilio: b.domicilio,
        nota: "El domicilio cargado no tiene calle y número precisos (o es sobre una ruta), así que no se puede comparar con otros.",
        fuente: FUENTE,
      },
    };
  }
  // Prefiltro barato por el número de calle (LIKE sobre el texto) y recién
  // ahí se calcula la clave. Mismo departamento cuando ambos lo tienen: "San
  // Martín 2299" existe en varios.
  const { rows } = await poolApi().query<FilaResumen & { total: string }>(
    `WITH mismos AS (
       SELECT s.* FROM sociedades s
         JOIN domicilios d ON d.id = s.domicilio_id
         LEFT JOIN localidades loc ON loc.id = d.localidad_id
        WHERE s.oculta = FALSE AND s.id <> $1
          AND regexp_replace(d.domicilio_completo, '(\\d)\\.(\\d)', '\\1\\2', 'g') LIKE '%' || $3 || '%'
          AND ${sqlClaveDomicilio("d.domicilio_completo")} = $2
          AND ($4::int IS NULL OR loc.departamento_id IS NULL OR loc.departamento_id = $4)
     )
     SELECT ${SELECT_RESUMEN_SOCIEDAD}, (SELECT count(*) FROM mismos)::text AS total
       FROM mismos s ${JOINS_RESUMEN_SOCIEDAD}
      ORDER BY s.fecha_constitucion DESC NULLS LAST
      LIMIT 20`,
    [id, b.clave, b.numero, b.departamento_id],
  );
  const total = Number(rows[0]?.total ?? 0);
  return {
    cantidad: rows.length,
    datos: {
      sociedad: b.nombre,
      domicilio: b.domicilio,
      total_otras_sociedades: total,
      resultados: rows.map(resumen),
      nota:
        (total > rows.length ? `Se muestran ${rows.length} de ${total}, las más nuevas primero. ` : "") +
        "Se compara calle y número, sin piso ni oficina: puede ser el mismo edificio. Un domicilio compartido suele ser un estudio contable o jurídico que funciona como sede legal de varias sociedades; no implica por sí solo un vínculo entre ellas.",
      fuente: FUENTE,
    },
  };
}

async function sociedadesVinculadas(id: number): Promise<Resultado> {
  const { rows: base } = await poolApi().query<{ nombre: string }>(
    "SELECT nombre FROM sociedades WHERE id = $1 AND oculta = FALSE",
    [id],
  );
  if (!base[0]) throw new ErrorParaElAsistente("No existe una sociedad pública con ese id.");
  // Mismo criterio que "Sociedades relacionadas" de la ficha (seo.ts): comparten
  // un socio o autoridad persona física, o una es socia de la otra.
  const { rows } = await poolApi().query<FilaResumen & { nexos: string[] }>(
    `WITH rel AS (
       SELECT v2.sociedad_id AS rel, p.nombre AS nexo
         FROM vinculos v1
         JOIN vinculos v2 ON v2.persona_id = v1.persona_id AND v2.sociedad_id <> v1.sociedad_id
         JOIN personas_fisicas p ON p.id = v1.persona_id AND p.oculta = FALSE
        WHERE v1.sociedad_id = $1
       UNION ALL
       SELECT v.sociedad_miembro_id, 'es socia de esta sociedad' FROM vinculos v
        WHERE v.sociedad_id = $1 AND v.sociedad_miembro_id IS NOT NULL
       UNION ALL
       SELECT v.sociedad_id, 'esta sociedad es socia' FROM vinculos v WHERE v.sociedad_miembro_id = $1
     ), agrupado AS (
       SELECT rel, array_agg(DISTINCT nexo) AS nexos FROM rel GROUP BY rel
     )
     SELECT ${SELECT_RESUMEN_SOCIEDAD}, g.nexos
       FROM agrupado g JOIN sociedades s ON s.id = g.rel AND s.oculta = FALSE AND s.id <> $1
       ${JOINS_RESUMEN_SOCIEDAD}
      ORDER BY cardinality(g.nexos) DESC, s.nombre
      LIMIT 20`,
    [id],
  );
  return {
    cantidad: rows.length,
    datos: {
      sociedad: base[0].nombre,
      resultados: rows.map((r) => ({ ...resumen(r), en_comun: r.nexos.slice(0, 5) })),
      nota:
        "en_comun: personas que figuran en las dos sociedades (o la relación de socia). Máximo 20. El grafo completo, con más de un salto, está en la ficha.",
      fuente: FUENTE,
    },
  };
}

async function constitucionesRecientes(a: { dias: number; departamento?: string; tipo?: string }): Promise<Resultado> {
  const params: unknown[] = [a.dias];
  const filtros = ["c.primera_publicacion >= current_date - $1::int"];
  if (a.departamento) {
    params.push(a.departamento.trim());
    filtros.push(`unaccent(dep.nombre) ILIKE unaccent($${params.length})`);
  }
  if (a.tipo) {
    params.push(patronTipo(a.tipo));
    filtros.push(`unaccent(ts.nombre) ILIKE unaccent($${params.length})`);
  }
  const { rows } = await poolApi().query<FilaResumen & { publicada: string; total: string }>(
    `WITH c AS (${SQL_CONSTITUCIONES}),
     filas AS (
       SELECT ${SELECT_RESUMEN_SOCIEDAD}, to_char(c.primera_publicacion, 'YYYY-MM-DD') AS publicada,
              c.primera_publicacion AS orden
         FROM c JOIN sociedades s ON s.id = c.sociedad_id ${JOINS_RESUMEN_SOCIEDAD}
        WHERE ${filtros.join(" AND ")}
     )
     SELECT *, (SELECT count(*) FROM filas)::text AS total FROM filas ORDER BY orden DESC, nombre LIMIT 20`,
    params,
  );
  const total = Number(rows[0]?.total ?? 0);
  return {
    cantidad: rows.length,
    datos: {
      total,
      resultados: rows.map((r) => ({ ...resumen(r), publicada_en_boletin: r.publicada })),
      nota: `${total > rows.length ? `Se muestran ${rows.length} de ${total}. ` : ""}Listado completo y actualizado cada día hábil: ${url("/sociedades/recientes")}`,
      fuente: FUENTE,
    },
  };
}

async function estadisticasConstituciones(anio?: number): Promise<Resultado> {
  if (!anio) {
    const { rows } = await poolApi().query<{ anio: number; sociedades: number }>(
      "SELECT anio, sociedades_constituidas AS sociedades FROM informe_anuario ORDER BY anio",
    );
    return {
      cantidad: rows.length,
      datos: {
        constituciones_por_anio: rows.map((r) => ({ ...r, url: url(`/informes/anuario-${r.anio}`) })),
        nota: "Cada sociedad cuenta una vez, en el año de su contrato constitutivo (o de su primera publicación si no hay fecha). Pedí un año para el detalle por mes, tipo, actividad y departamento.",
        informes: url("/informes"),
        fuente: FUENTE,
      },
    };
  }
  const [{ rows: total }, { rows: meses }, { rows: tipos }, { rows: actividades }, { rows: deptos }] =
    await Promise.all([
      poolApi().query<{ sociedades: number; personas: number }>(
        "SELECT sociedades_constituidas AS sociedades, personas_involucradas AS personas FROM informe_anuario WHERE anio = $1",
        [anio],
      ),
      poolApi().query<{ mes: number; sociedades: number }>(
        "SELECT mes, cantidad_sociedades AS sociedades FROM informe_anuario_mes WHERE anio = $1 ORDER BY mes",
        [anio],
      ),
      poolApi().query<{ tipo: string; sociedades: number }>(
        "SELECT tipo_sociedad AS tipo, cantidad_sociedades AS sociedades FROM informe_anuario_tipo_sociedad WHERE anio = $1 ORDER BY 2 DESC LIMIT 6",
        [anio],
      ),
      poolApi().query<{ actividad: string; sociedades: number }>(
        "SELECT grupo_clae AS actividad, cantidad_sociedades AS sociedades FROM informe_anuario_actividad WHERE anio = $1 ORDER BY 2 DESC LIMIT 8",
        [anio],
      ),
      poolApi().query<{ departamento: string; sociedades: number }>(
        `SELECT d.nombre AS departamento, i.cantidad_sociedades AS sociedades
           FROM informe_departamento_por_anio i JOIN departamentos d ON d.id = i.departamento_id
          WHERE i.anio = $1 ORDER BY 2 DESC LIMIT 18`,
        [anio],
      ),
    ]);
  if (!total[0]) throw new ErrorParaElAsistente(`No hay anuario para ${anio}. Llamá sin año para ver los disponibles.`);
  return {
    cantidad: 1,
    datos: {
      anio,
      sociedades_constituidas: total[0].sociedades,
      personas_involucradas: total[0].personas,
      por_mes: meses,
      tipos_mas_comunes: tipos,
      actividades_mas_comunes: actividades,
      por_departamento: deptos,
      informe_completo: url(`/informes/anuario-${anio}`),
      fuente: FUENTE,
    },
  };
}

// Pide nombre Y apellido: un apellido suelto devolvería listas de personas.
// Devuelve las palabras (solo letras) que tienen que estar en el nombre.
function validarNombrePersona(nombre: string): string[] {
  const limpio = nombre.normalize("NFC").trim().replace(/\s+/g, " ");
  if (/\d/.test(limpio)) {
    throw new ErrorParaElAsistente("Esta herramienta busca solo por nombre y apellido; no acepta DNI ni CUIT.");
  }
  const palabras = limpio
    .split(" ")
    .map((p) => p.replace(/[^\p{L}]/gu, ""))
    .filter((p) => p.length >= 3);
  if (palabras.length < 2) {
    throw new ErrorParaElAsistente("Indicá nombre y apellido (al menos dos palabras de 3 letras o más).");
  }
  return palabras.slice(0, 6);
}

async function buscarPersona(nombre: string): Promise<Resultado> {
  if (modoSoloAdminActivo()) {
    throw new ErrorParaElAsistente("La búsqueda por persona no está disponible en este momento.");
  }
  const palabras = validarNombrePersona(nombre);
  // Coincidencia estricta, más que el buscador del sitio: cada palabra tiene
  // que estar COMPLETA en el nombre (en cualquier orden, sin importar
  // acentos). "Antonio Torre" no trae a "Antonio Torrecilla" ni a "Juan
  // Antonio Toso". Sin tolerancia a errores de tipeo, a propósito. El LIKE
  // usa el índice trigram; el regex confirma la palabra entera. Máximo 5
  // personas. El id interno se usa solo para agrupar: no sale en la respuesta.
  const { rows: personas } = await poolApi().query<{ id: string; nombre: string }>(
    `WITH t AS (SELECT upper(unaccent(x)) AS w FROM unnest($1::text[]) x)
     SELECT p.id::text, p.nombre
       FROM personas_fisicas p
      WHERE p.oculta = FALSE
        AND NOT EXISTS (
          SELECT 1 FROM t
           WHERE p.nombre_normalizado NOT LIKE '%' || t.w || '%'
              OR p.nombre_normalizado !~ ('\\m' || t.w || '\\M'))
        AND EXISTS (SELECT 1 FROM vinculos v WHERE v.persona_id = p.id)
      ORDER BY similarity(p.nombre_normalizado, upper(unaccent($2))) DESC, p.nombre
      LIMIT 6`,
    [palabras, palabras.join(" ")],
  );
  const hayMas = personas.length > 5;
  personas.splice(5);
  if (personas.length === 0) {
    return {
      cantidad: 0,
      datos: { resultados: [], nota: "No hay personas con ese nombre en sociedades publicadas.", fuente: FUENTE },
    };
  }
  const { rows: vinculos } = await poolApi().query<{
    persona_id: string;
    sociedad_id: string;
    sociedad: string;
    rol: string;
    desde: string | null;
  }>(
    `SELECT v.persona_id::text, s.id::text AS sociedad_id, s.nombre AS sociedad, r.nombre AS rol,
            to_char(v.fecha_entrada, 'YYYY-MM-DD') AS desde
       FROM vinculos v
       JOIN sociedades s ON s.id = v.sociedad_id AND s.oculta = FALSE
       JOIN roles r ON r.id = v.rol_id
      WHERE v.persona_id = ANY($1::bigint[])
      ORDER BY v.fecha_entrada DESC NULLS LAST`,
    [personas.map((p) => p.id)],
  );
  const resultados = personas.map((p, i) => {
    const propias = vinculos.filter((v) => v.persona_id === p.id);
    const porSociedad = new Map<string, { sociedad: string; roles: Set<string>; desde: string | null; url: string }>();
    for (const v of propias) {
      const e = porSociedad.get(v.sociedad_id) ?? {
        sociedad: v.sociedad,
        roles: new Set<string>(),
        desde: v.desde,
        url: urlSociedad(v.sociedad_id),
      };
      e.roles.add(v.rol);
      porSociedad.set(v.sociedad_id, e);
    }
    const sociedades = [...porSociedad.values()];
    return {
      coincidencia: i + 1,
      nombre: p.nombre,
      total_sociedades: sociedades.length,
      sociedades: sociedades.slice(0, 25).map((e) => ({ ...e, roles: [...e.roles] })),
    };
  });
  return {
    cantidad: personas.length,
    datos: {
      resultados,
      nota:
        (hayMas ? "Hay más de 5 coincidencias: pedile al usuario el nombre completo, con segundo nombre o segundo apellido. " : "") +
        "Personas distintas pueden llamarse igual: cada coincidencia es una persona distinta según la base, y solo se distinguen por sus sociedades. No se informan datos personales (documento, domicilio, fecha de nacimiento).",
      fuente: FUENTE,
    },
  };
}

// ── Servidor ────────────────────────────────────────────────────────────────

const INSTRUCCIONES = `INGcome reúne las sociedades comerciales de la provincia de Mendoza (Argentina) publicadas en el Boletín Oficial: constituciones, socios y autoridades, aumentos de capital, cesiones, disoluciones y otros actos, desde 2017.

Usá buscar_sociedades para encontrar una sociedad por nombre o CUIT y ver_sociedad para su ficha. Para saber en qué sociedades figura una persona, buscar_persona (nombre y apellido). Hay además herramientas para sociedades con el mismo domicilio, sociedades vinculadas por socios, constituciones recientes y estadísticas por año.

Cada resultado trae una url a la ficha en ingcome.com.ar: mostrala siempre al usuario como fuente. La ficha tiene información que acá no está (historial completo, grafo de vínculos, descarga, alertas). Los datos vienen de edictos oficiales pero pueden tener errores de carga; no son un certificado.`;

const SOLO_LECTURA = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const idSociedad = z.number().int().positive().describe("id de la sociedad (lo devuelve buscar_sociedades)");

function crearServidor(cliente: Cliente): McpServer {
  const server = new McpServer(
    {
      name: "ingcome",
      title: "INGcome — Sociedades de Mendoza",
      version: "1.0.0",
      websiteUrl: `${siteUrl()}/ia`,
      icons: [{ src: `${siteUrl()}/favicon.svg`, mimeType: "image/svg+xml", sizes: ["any"] }],
    },
    { instructions: INSTRUCCIONES },
  );

  // Envuelve cada herramienta: mide, registra el uso y convierte los errores
  // esperables en un mensaje para el asistente (isError) en vez de un 500.
  const ejecutar = async (herramienta: string, fn: () => Promise<Resultado>) => {
    const t0 = performance.now();
    try {
      const r = await fn();
      registrarUso(herramienta, r.cantidad, cliente, performance.now() - t0, false);
      return texto(r.datos);
    } catch (err) {
      registrarUso(herramienta, 0, cliente, performance.now() - t0, true);
      if (err instanceof ErrorParaElAsistente) return { ...texto({ error: err.message }), isError: true };
      console.error(`[mcp] error en ${herramienta}:`, err);
      return { ...texto({ error: "Error interno al consultar la base. Probá de nuevo en un momento." }), isError: true };
    }
  };

  server.registerTool(
    "buscar_sociedades",
    {
      title: "Buscar sociedades",
      description:
        "Busca sociedades comerciales de Mendoza por nombre (tolera errores de tipeo) o por CUIT completo. Filtros opcionales: departamento, tipo societario y año de constitución. Devuelve hasta 10 con su id y url.",
      inputSchema: {
        nombre: z.string().max(120).optional().describe("Razón social o parte de ella, p. ej. 'bodega los andes'"),
        cuit: z.string().max(20).optional().describe("CUIT completo de la sociedad (11 dígitos, con o sin guiones)"),
        departamento: z.string().max(40).optional().describe("Departamento de Mendoza, p. ej. 'Godoy Cruz'"),
        tipo: z.string().max(40).optional().describe("Tipo societario, p. ej. 'S.A.S.', 'S.R.L.', 'S.A.'"),
        anio_constitucion: z.number().int().min(1900).max(2100).optional(),
      },
      annotations: SOLO_LECTURA,
    },
    (a) => ejecutar("buscar_sociedades", () => buscarSociedades(a)),
  );

  server.registerTool(
    "ver_sociedad",
    {
      title: "Ficha de una sociedad",
      description:
        "Ficha resumida de una sociedad: tipo, CUIT, fecha de constitución, capital, domicilio legal, objeto social, socios y autoridades (nombre y rol), últimos actos publicados y posición en la red societaria.",
      inputSchema: { id: idSociedad },
      annotations: SOLO_LECTURA,
    },
    ({ id }) => ejecutar("ver_sociedad", () => verSociedad(id)),
  );

  server.registerTool(
    "sociedades_mismo_domicilio",
    {
      title: "Sociedades con el mismo domicilio",
      description: "Otras sociedades registradas en el mismo domicilio legal que la indicada (hasta 20).",
      inputSchema: { id: idSociedad },
      annotations: SOLO_LECTURA,
    },
    ({ id }) => ejecutar("sociedades_mismo_domicilio", () => sociedadesMismoDomicilio(id)),
  );

  server.registerTool(
    "sociedades_vinculadas",
    {
      title: "Sociedades vinculadas",
      description:
        "Sociedades que comparten socios o autoridades con la indicada, o que son socias entre sí (un salto, hasta 20), con las personas en común.",
      inputSchema: { id: idSociedad },
      annotations: SOLO_LECTURA,
    },
    ({ id }) => ejecutar("sociedades_vinculadas", () => sociedadesVinculadas(id)),
  );

  server.registerTool(
    "buscar_persona",
    {
      title: "Sociedades de una persona",
      description:
        "Dado un nombre y apellido, lista las sociedades de Mendoza donde esa persona figura como socia o autoridad, con su rol. No devuelve datos personales. Requiere al menos dos palabras; no acepta DNI ni CUIT.",
      inputSchema: {
        nombre: z.string().min(5).max(80).describe("Nombre y apellido, p. ej. 'María Laura Gómez'"),
      },
      annotations: SOLO_LECTURA,
    },
    ({ nombre }) => ejecutar("buscar_persona", () => buscarPersona(nombre)),
  );

  server.registerTool(
    "constituciones_recientes",
    {
      title: "Constituciones recientes",
      description:
        "Sociedades constituidas publicadas en el Boletín Oficial en los últimos días (hasta 30). Filtros opcionales por departamento y tipo. Hasta 20 resultados.",
      inputSchema: {
        dias: z.number().int().min(1).max(30).default(7).describe("Ventana en días (1 a 30)"),
        departamento: z.string().max(40).optional(),
        tipo: z.string().max(40).optional(),
      },
      annotations: SOLO_LECTURA,
    },
    (a) => ejecutar("constituciones_recientes", () => constitucionesRecientes(a)),
  );

  server.registerTool(
    "estadisticas_constituciones",
    {
      title: "Estadísticas de constituciones",
      description:
        "Cantidad de sociedades constituidas en Mendoza por año. Con un año: detalle por mes, tipo societario, actividad y departamento.",
      inputSchema: { anio: z.number().int().min(2017).max(2100).optional() },
      annotations: SOLO_LECTURA,
    },
    ({ anio }) => ejecutar("estadisticas_constituciones", () => estadisticasConstituciones(anio)),
  );

  return server;
}

// ── Ruta HTTP ───────────────────────────────────────────────────────────────

export const mcpRouter = Router();

// Cualquier origen (el MCP Inspector y otros clientes web lo llaman desde el
// navegador) y sin cookies: el MCP no usa la sesión de la web.
mcpRouter.use(cors({ origin: "*", credentials: false, exposedHeaders: ["Mcp-Session-Id"] }));
mcpRouter.use(express.json({ limit: "64kb" }));

// Límites (ver plan §5). Las llamadas de Claude/ChatGPT salen de los servidores
// de cada empresa, así que el de IP no distingue usuarios: el global es el que
// protege a la web. La IP vive solo en la memoria del limitador.
const errorLimite = {
  jsonrpc: "2.0",
  error: { code: -32000, message: "Demasiadas solicitudes al MCP de INGcome. Probá de nuevo en un minuto." },
  id: null,
};
mcpRouter.use(
  rateLimit({ windowMs: 60_000, limit: 300, keyGenerator: () => "global", standardHeaders: false, legacyHeaders: false, message: errorLimite }),
);
mcpRouter.use(rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false, message: errorLimite }));

mcpRouter.post("/", async (req: Request, res: Response) => {
  const server = crearServidor(clienteDesdeUserAgent(req.get("user-agent")));
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on("close", () => {
    void transport.close();
    void server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("[mcp] error atendiendo la request:", err);
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Error interno." }, id: null });
    }
  }
});

// Sin sesiones ni streams del servidor: GET y DELETE no aplican (spec MCP).
const noPermitido = (_req: Request, res: Response) => {
  res.status(405).set("Allow", "POST").json({ jsonrpc: "2.0", error: { code: -32000, message: "Método no permitido." }, id: null });
};
mcpRouter.get("/", noPermitido);
mcpRouter.delete("/", noPermitido);

// Verificación de dominio del registro oficial de MCP
// (registry.modelcontextprotocol.io, ver docs/plan_servidor_mcp.md §7): el
// registro pide GET /.well-known/mcp-registry-auth con la clave PÚBLICA, en
// texto plano y sin redirecciones. Vive en una variable de entorno para no
// commitear nada atado a un par de claves que puede rotar; sin la variable,
// 404 (la clave privada nunca pasa por el servidor).
export const mcpRegistryAuthRouter = Router();
mcpRegistryAuthRouter.get("/.well-known/mcp-registry-auth", (_req: Request, res: Response) => {
  const registro = process.env.MCP_REGISTRY_AUTH?.trim();
  if (!registro) return res.status(404).type("text/plain").send("Not found");
  res.type("text/plain").send(`${registro}\n`);
});
