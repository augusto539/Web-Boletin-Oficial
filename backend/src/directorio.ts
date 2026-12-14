import { Router, type Request, type Response } from "express";
import { Pool } from "pg";
import { asyncHandler } from "./asyncHandler.js";
import { SQL_CONSTITUCIONES } from "./constituciones.js";

// Directorio de sociedades: páginas índice (por departamento, año de
// constitución, rubro, letra inicial y recientes) que enlazan a todas las
// fichas. Existen sobre todo para los buscadores: sin ellas cada ficha solo
// era alcanzable desde el sitemap ("huérfana"), y Google las dejaba en
// "Discovered – currently not indexed". El índice alfabético garantiza que
// toda sociedad del sitemap quede enlazada desde al menos una página.
//
// Una sola fuente de datos para los dos consumidores: el router /api de acá
// (lo usa la página React) y las rutas SSR de seo.ts (el HTML que recibe el
// crawler en el primer response).
//
// Usa boletin_api (mismo rol que PostGraphile y seo.ts): la RLS de habeas
// data (oculta = false) aplica sola; igual se filtra explícito.

let poolSingleton: Pool | null = null;
function pool(): Pool {
  if (!poolSingleton) {
    poolSingleton = new Pool({ connectionString: process.env.DATABASE_URL_API, max: 3 });
  }
  return poolSingleton;
}

export const POR_PAGINA = 100;

// Años con página propia. Los anteriores a 2017 (antes de que el Boletín
// publique las constituciones de forma sistemática) van todos juntos en
// "anteriores"; los años posteriores al actual son errores de carga y no
// tienen página (esas sociedades siguen enlazadas desde el índice A–Z).
const PRIMER_ANIO = 2017;

export type TipoListado = "departamento" | "anio" | "actividad" | "letra" | "recientes";
export const TIPOS_LISTADO: TipoListado[] = ["departamento", "anio", "actividad", "letra", "recientes"];

export interface ItemDirectorio {
  id: string;
  nombre: string;
  tipoSociedad: string | null;
  fechaConstitucion: string | null;
  departamento: string | null;
}

export interface Listado {
  tipo: TipoListado;
  clave: string;
  titulo: string;
  descripcion: string;
  total: number;
  pagina: number;
  paginas: number;
  items: ItemDirectorio[];
}

export interface EntradaHub {
  clave: string;
  nombre: string;
  cantidad: number;
}

export interface HubDirectorio {
  total: number;
  departamentos: EntradaHub[];
  anios: EntradaHub[];
  actividades: EntradaHub[];
  letras: EntradaHub[];
}

// Mismo criterio de "thin content" que el sitemap y el noindex de la ficha
// (seo.ts): solo se listan sociedades con algo sustancial para mostrar.
const CON_CONTENIDO = `s.oculta = FALSE AND (
  s.cuit IS NOT NULL
  OR s.fecha_constitucion IS NOT NULL
  OR EXISTS (SELECT 1 FROM vinculos v WHERE v.sociedad_id = s.id)
  OR EXISTS (SELECT 1 FROM actos a WHERE a.sociedad_id = s.id)
)`;

const LETRA_SQL = `CASE WHEN lower(left(s.nombre_normalizado, 1)) ~ '^[a-z]$'
  THEN lower(left(s.nombre_normalizado, 1)) ELSE 'otros' END`;

export function slugDepartamento(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function anioActual(): number {
  return new Date().getFullYear();
}

function nombreLetra(clave: string): string {
  return clave === "otros" ? "números y otros signos" : clave.toUpperCase();
}

// ---------------------------------------------------------------------------
// Hub (/sociedades): todas las entradas de cada dimensión con su cantidad.
// Se cachea unos minutos: lo piden crawler y usuarios, y los datos solo
// cambian una vez por día (job diario).
// ---------------------------------------------------------------------------

let hubCache: { valor: HubDirectorio; vence: number } | null = null;
const HUB_TTL_MS = 10 * 60 * 1000;

export async function obtenerHub(): Promise<HubDirectorio> {
  if (hubCache && hubCache.vence > Date.now()) return hubCache.valor;

  const [total, deps, anios, acts, letras] = await Promise.all([
    pool().query<{ n: string }>(`SELECT count(*) AS n FROM sociedades s WHERE ${CON_CONTENIDO}`),
    pool().query<{ nombre: string; n: string }>(
      `SELECT dep.nombre, count(*) AS n
       FROM sociedades s
       JOIN domicilios d ON d.id = s.domicilio_id
       JOIN localidades loc ON loc.id = d.localidad_id
       JOIN departamentos dep ON dep.id = loc.departamento_id
       WHERE ${CON_CONTENIDO}
       GROUP BY dep.nombre
       ORDER BY dep.nombre`,
    ),
    pool().query<{ anio: number; n: string }>(
      // Mismo criterio que los anuarios (ver constituciones.ts), para que
      // "2023" diga lo mismo acá y en /informes/anuario-2023.
      `SELECT c.anio, count(*) AS n
       FROM (${SQL_CONSTITUCIONES}) c
       JOIN sociedades s ON s.id = c.sociedad_id
       WHERE ${CON_CONTENIDO}
       GROUP BY 1
       ORDER BY 1 DESC`,
    ),
    pool().query<{ codigo: string; nombre: string; n: string }>(
      `SELECT gc.codigo, gc.nombre, count(*) AS n
       FROM sociedades s
       JOIN sociedad_actividades sa ON sa.sociedad_id = s.id AND sa.orden = 1
       JOIN grupos_clae gc ON gc.codigo = sa.clae_grupo
       WHERE ${CON_CONTENIDO}
       GROUP BY gc.codigo, gc.nombre
       ORDER BY gc.nombre`,
    ),
    pool().query<{ letra: string; n: string }>(
      `SELECT ${LETRA_SQL} AS letra, count(*) AS n
       FROM sociedades s
       WHERE ${CON_CONTENIDO}
       GROUP BY 1
       ORDER BY (${LETRA_SQL}) = 'otros', 1`,
    ),
  ]);

  const anteriores = anios.rows
    .filter((a) => a.anio < PRIMER_ANIO)
    .reduce((acc, a) => acc + Number(a.n), 0);

  const valor: HubDirectorio = {
    total: Number(total.rows[0]?.n ?? 0),
    departamentos: deps.rows.map((d) => ({
      clave: slugDepartamento(d.nombre),
      nombre: d.nombre,
      cantidad: Number(d.n),
    })),
    anios: [
      ...anios.rows
        .filter((a) => a.anio >= PRIMER_ANIO)
        .map((a) => ({ clave: String(a.anio), nombre: String(a.anio), cantidad: Number(a.n) })),
      ...(anteriores > 0
        ? [{ clave: "anteriores", nombre: `Antes de ${PRIMER_ANIO}`, cantidad: anteriores }]
        : []),
    ],
    actividades: acts.rows.map((a) => ({ clave: a.codigo, nombre: a.nombre, cantidad: Number(a.n) })),
    letras: letras.rows.map((l) => ({ clave: l.letra, nombre: nombreLetra(l.letra), cantidad: Number(l.n) })),
  };
  hubCache = { valor, vence: Date.now() + HUB_TTL_MS };
  return valor;
}

// ---------------------------------------------------------------------------
// Listados paginados. Devuelve null si la clave no existe o la página está
// fuera de rango (la ruta responde 404 real, no un 200 vacío).
// ---------------------------------------------------------------------------

const SELECT_ITEMS = `
  SELECT s.id::text AS id, s.nombre, ts.nombre AS tipo_sociedad,
         to_char(s.fecha_constitucion, 'YYYY-MM-DD') AS fecha_constitucion,
         dep.nombre AS departamento,
         count(*) OVER () AS total
  FROM sociedades s
  LEFT JOIN tipos_sociedad ts ON ts.id = s.tipo_sociedad_id
  LEFT JOIN domicilios d ON d.id = s.domicilio_id
  LEFT JOIN localidades loc ON loc.id = d.localidad_id
  LEFT JOIN departamentos dep ON dep.id = loc.departamento_id`;

interface FilaItem {
  id: string;
  nombre: string;
  tipo_sociedad: string | null;
  fecha_constitucion: string | null;
  departamento: string | null;
  total: string;
}

export async function obtenerListado(
  tipo: TipoListado,
  clave: string,
  pagina: number,
): Promise<Listado | null> {
  if (!Number.isInteger(pagina) || pagina < 1) return null;
  const offset = (pagina - 1) * POR_PAGINA;

  let filtro: string;
  let params: unknown[];
  let orden = "s.nombre_normalizado, s.id";
  let titulo: string;
  let descripcion: (total: number) => string;

  switch (tipo) {
    case "departamento": {
      // El slug no está en la base: se resuelve contra la lista de
      // departamentos (son 18, la búsqueda lineal no cuesta nada).
      const { rows } = await pool().query<{ id: number; nombre: string }>(
        "SELECT id, nombre FROM departamentos",
      );
      const dep = rows.find((d) => slugDepartamento(d.nombre) === clave);
      if (!dep) return null;
      filtro = "dep.id = $1";
      params = [dep.id];
      titulo = `Sociedades de ${dep.nombre}, Mendoza`;
      descripcion = (n) =>
        `Listado de las ${n.toLocaleString("es-AR")} sociedades con domicilio en ${dep.nombre}, Mendoza, publicadas en el Boletín Oficial de la provincia.`;
      break;
    }
    case "anio": {
      if (clave === "anteriores") {
        filtro = `s.id IN (SELECT sociedad_id FROM (${SQL_CONSTITUCIONES}) c WHERE c.anio < $1)`;
        params = [PRIMER_ANIO];
        titulo = `Sociedades de Mendoza constituidas antes de ${PRIMER_ANIO}`;
        descripcion = (n) =>
          `Listado de las ${n.toLocaleString("es-AR")} sociedades de Mendoza constituidas antes de ${PRIMER_ANIO} con publicaciones en el Boletín Oficial.`;
      } else {
        const anio = Number(clave);
        if (!/^\d{4}$/.test(clave) || anio < PRIMER_ANIO || anio > anioActual()) return null;
        filtro = `s.id IN (SELECT sociedad_id FROM (${SQL_CONSTITUCIONES}) c WHERE c.anio = $1)`;
        params = [anio];
        titulo = `Sociedades constituidas en ${anio} en Mendoza`;
        descripcion = (n) =>
          `Listado de las ${n.toLocaleString("es-AR")} sociedades constituidas en Mendoza durante ${anio}, según el Boletín Oficial de la provincia.`;
      }
      break;
    }
    case "actividad": {
      const { rows } = await pool().query<{ nombre: string }>(
        "SELECT nombre FROM grupos_clae WHERE codigo = $1",
        [clave],
      );
      const grupo = rows[0];
      if (!grupo) return null;
      filtro = "EXISTS (SELECT 1 FROM sociedad_actividades sa WHERE sa.sociedad_id = s.id AND sa.orden = 1 AND sa.clae_grupo = $1)";
      params = [clave];
      titulo = `Sociedades de ${grupo.nombre} en Mendoza`;
      descripcion = (n) =>
        `Listado de las ${n.toLocaleString("es-AR")} sociedades de Mendoza cuya actividad principal es ${grupo.nombre} (CLAE ${clave}).`;
      break;
    }
    case "letra": {
      if (!/^([a-z]|otros)$/.test(clave)) return null;
      filtro = `${LETRA_SQL} = $1`;
      params = [clave];
      titulo =
        clave === "otros"
          ? "Sociedades de Mendoza que empiezan con números u otros signos"
          : `Sociedades de Mendoza que empiezan con ${clave.toUpperCase()}`;
      descripcion = (n) =>
        `Índice alfabético: ${n.toLocaleString("es-AR")} sociedades de Mendoza cuyo nombre empieza con ${nombreLetra(clave)}.`;
      break;
    }
    case "recientes": {
      // Una sola página: las últimas constituciones. Es la página que más
      // cambia (todos los días hábiles), así que le da al crawler un motivo
      // para volver seguido y descubrir las fichas nuevas.
      if (clave !== "" || pagina !== 1) return null;
      filtro = "s.fecha_constitucion IS NOT NULL AND s.fecha_constitucion <= current_date";
      params = [];
      orden = "s.fecha_constitucion DESC, s.id DESC";
      titulo = "Sociedades constituidas recientemente en Mendoza";
      descripcion = () =>
        `Las ${POR_PAGINA} sociedades constituidas más recientemente en Mendoza, actualizadas a diario a partir del Boletín Oficial.`;
      break;
    }
    default:
      return null;
  }

  const { rows } = await pool().query<FilaItem>(
    `${SELECT_ITEMS}
     WHERE ${CON_CONTENIDO} AND ${filtro}
     ORDER BY ${orden}
     LIMIT ${POR_PAGINA} OFFSET ${offset}`,
    params,
  );

  // Página fuera de rango (o clave válida sin ninguna sociedad): 404.
  if (rows.length === 0) return null;

  const total = tipo === "recientes" ? rows.length : Number(rows[0].total);
  return {
    tipo,
    clave,
    titulo: pagina > 1 ? `${titulo} — página ${pagina}` : titulo,
    descripcion: descripcion(total),
    total,
    pagina,
    paginas: Math.max(1, Math.ceil(total / POR_PAGINA)),
    items: rows.map((r) => ({
      id: r.id,
      nombre: r.nombre,
      tipoSociedad: r.tipo_sociedad,
      fechaConstitucion: r.fecha_constitucion,
      departamento: r.departamento,
    })),
  };
}

export function rutaListado(tipo: TipoListado, clave: string, pagina = 1): string {
  const base = tipo === "recientes" ? "/sociedades/recientes" : `/sociedades/${tipo}/${clave}`;
  return pagina > 1 ? `${base}?pagina=${pagina}` : base;
}

export function leerPagina(valor: unknown): number {
  if (valor === undefined) return 1;
  const n = Number(valor);
  return Number.isInteger(n) ? n : NaN;
}

// ---------------------------------------------------------------------------
// Cifras de "La base, en números" (landing). Antes salían de totalCount de
// GraphQL sobre las tablas crudas, que contaba de más:
//  · sociedades: también las que solo aparecen nombradas (sin CUIT, fecha,
//    socios ni actos); ahora el mismo criterio que el directorio y el sitemap,
//    para que la landing y /sociedades digan el mismo número;
//  · personas "con participación societaria": también las que no tienen
//    ningún vínculo (escribanos, por ejemplo); ahora solo con vínculo;
//  · actos: cada republicación del mismo edicto contaba como un acto nuevo;
//    ahora se agrupan igual que en la ficha (agruparActos en Sociedad.tsx).
// ---------------------------------------------------------------------------

export interface CifrasBase {
  sociedades: number;
  personas: number;
  actos: number;
  ultimoBoletin: string | null;
}

let cifrasCache: { valor: CifrasBase; vence: number } | null = null;

export async function obtenerCifras(): Promise<CifrasBase> {
  if (cifrasCache && cifrasCache.vence > Date.now()) return cifrasCache.valor;
  const { rows } = await pool().query<{
    sociedades: string;
    personas: string;
    actos: string;
    ultimo_boletin: string | null;
  }>(`
    SELECT
      (SELECT count(*) FROM sociedades s WHERE ${CON_CONTENIDO}) AS sociedades,
      (SELECT count(*) FROM personas_fisicas p
        WHERE p.oculta = FALSE
          AND EXISTS (SELECT 1 FROM vinculos v WHERE v.persona_id = p.id)) AS personas,
      (SELECT count(*) FROM (
         SELECT DISTINCT a.sociedad_id, a.tipo_acto_id, a.descripcion, a.capital_anterior,
                a.capital_nuevo, a.escribano_id, a.registro_notarial
         FROM actos a
         JOIN sociedades s ON s.id = a.sociedad_id AND s.oculta = FALSE
       ) x) AS actos,
      (SELECT to_char(max(fecha), 'YYYY-MM-DD') FROM boletines) AS ultimo_boletin
  `);
  const r = rows[0]!;
  const valor: CifrasBase = {
    sociedades: Number(r.sociedades),
    personas: Number(r.personas),
    actos: Number(r.actos),
    ultimoBoletin: r.ultimo_boletin,
  };
  cifrasCache = { valor, vence: Date.now() + HUB_TTL_MS };
  return valor;
}

// ---------------------------------------------------------------------------
// API pública (sin auth) para la página React.
// ---------------------------------------------------------------------------

export const directorioRouter = Router();

directorioRouter.get(
  "/",
  asyncHandler(async (_req: Request, res: Response) => {
    res.json(await obtenerHub());
  }),
);

directorioRouter.get(
  "/cifras",
  asyncHandler(async (_req: Request, res: Response) => {
    res.json(await obtenerCifras());
  }),
);

directorioRouter.get(
  "/recientes",
  asyncHandler(async (_req: Request, res: Response) => {
    const listado = await obtenerListado("recientes", "", 1);
    if (!listado) return res.status(404).json({ error: "No encontrado" });
    res.json(listado);
  }),
);

directorioRouter.get(
  "/:tipo/:clave",
  asyncHandler(async (req: Request, res: Response) => {
    const tipo = req.params.tipo as TipoListado;
    if (!TIPOS_LISTADO.includes(tipo) || tipo === "recientes") {
      return res.status(404).json({ error: "No encontrado" });
    }
    const listado = await obtenerListado(tipo, req.params.clave, leerPagina(req.query.pagina));
    if (!listado) return res.status(404).json({ error: "No encontrado" });
    res.json(listado);
  }),
);
