// Baja las series macro del informe "¿La economía crea sociedades?" desde la
// API de Series de Tiempo de datos.gob.ar y genera src/data/seriesMacro.ts.
//
// El informe es un estudio fechado: las series quedan fijas en el repo para
// que no dependa de que la API esté arriba ni cambie por revisiones del INDEC.
// Correr solo para un relevamiento nuevo (y revisar el diff):
//
//   cd backend && npx tsx scripts/bajarSeriesMacro.ts
//
// Para cambiar el corte, editar CORTE (y la fecha visible en informeMacro.ts).
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DESDE = "2016-01-01";
const CORTE = "2026-06";

const SERIES = [
  { clave: "emae", id: "143.3_NO_PR_2004_A_21", nombre: "Actividad económica nacional (EMAE, INDEC)", fuente: "INDEC" },
  {
    clave: "empleoMendoza",
    id: "154.2_MOZAOZA_S_0_0_7",
    nombre: "Asalariados privados registrados en Mendoza (SIPA, desestacionalizado)",
    fuente: "Secretaría de Trabajo (SIPA)",
  },
  { clave: "ipc", id: "148.3_INIVELNAL_DICI_M_26", nombre: "Índice de precios al consumidor nacional", fuente: "INDEC" },
  { clave: "salarios", id: "149.1_TL_INDIIOS_OCTU_0_21", nombre: "Índice de salarios", fuente: "INDEC" },
  {
    clave: "prestamosPersonales",
    id: "91.1_DETALLE_PRLES_0_0_52",
    nombre: "Préstamos personales en pesos al sector privado",
    fuente: "BCRA",
  },
  {
    clave: "tipoCambioReal",
    id: "116.4_TCRZE_2015_D_36_4",
    nombre: "Tipo de cambio real multilateral (promedio mensual)",
    fuente: "BCRA",
  },
  { clave: "badlar", id: "89.1_TIB_0_0_20", nombre: "Tasa Badlar (% anual)", fuente: "BCRA" },
] as const;

interface RespuestaApi {
  data?: [string, number | null][];
  errors?: unknown;
}

async function bajar(id: string): Promise<[string, number][]> {
  const url = new URL("https://apis.datos.gob.ar/series/api/series/");
  url.searchParams.set("ids", id);
  url.searchParams.set("start_date", DESDE);
  url.searchParams.set("collapse", "month");
  url.searchParams.set("limit", "1000");
  url.searchParams.set("format", "json");
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${id}: HTTP ${res.status}`);
  const json = (await res.json()) as RespuestaApi;
  if (!json.data) throw new Error(`${id}: ${JSON.stringify(json.errors)}`);
  return json.data
    .filter((r): r is [string, number] => r[1] !== null)
    .map(([fecha, valor]): [string, number] => [fecha.slice(0, 7), Number(valor.toPrecision(8))])
    .filter(([mes]) => mes <= CORTE);
}

const salida: string[] = [];
for (const s of SERIES) {
  const datos = await bajar(s.id);
  console.log(`${s.clave}: ${datos.length} meses, ${datos[0]?.[0]} → ${datos.at(-1)?.[0]}`);
  salida.push(
    `  ${s.clave}: {\n    id: ${JSON.stringify(s.id)},\n    nombre: ${JSON.stringify(s.nombre)},\n    fuente: ${JSON.stringify(s.fuente)},\n    datos: ${JSON.stringify(datos)},\n  },`,
  );
}

const hoy = new Date().toISOString().slice(0, 10);
const contenido = `// GENERADO por scripts/bajarSeriesMacro.ts el ${hoy}. No editar a mano.
// Fuente: API de Series de Tiempo, https://apis.datos.gob.ar/series/api/
// Valores mensuales [mes "AAAA-MM", valor], desde ${DESDE.slice(0, 7)} hasta ${CORTE}
// (o hasta donde llegue cada serie).

export interface SerieMacro {
  id: string;
  nombre: string;
  fuente: string;
  datos: [string, number][];
}

export const SERIES_MACRO_DESCARGADAS_EL = ${JSON.stringify(hoy)};
export const SERIES_MACRO_CORTE = ${JSON.stringify(CORTE)};

export const SERIES_MACRO = {
${salida.join("\n")}
} satisfies Record<string, SerieMacro>;
`;

const destino = join(dirname(fileURLToPath(import.meta.url)), "../src/data/seriesMacro.ts");
writeFileSync(destino, contenido);
console.log(`Escrito ${destino}`);
