// Índice mensual de constituciones (backend/src/indiceMensual.ts). Público,
// sin auth; el HTML de servidor de cada edición trae los mismos datos.
const API = import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:5050`;

export interface PuntoSerie {
  periodo: string;
  total: number;
  ediciones: number;
  variacionInteranual: number | null;
}

export interface SerieIndice {
  referencia: string;
  serie: PuntoSerie[];
  enCurso: { periodo: string; total: number; hasta: string } | null;
}

export interface EdicionIndice extends PuntoSerie {
  mismoMesAnioAnterior: number | null;
  acumuladoAnio: number;
  acumuladoAnioAnterior: number | null;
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

export async function obtenerSerieIndice(): Promise<SerieIndice> {
  const res = await fetch(`${API}/api/indice-mensual`);
  if (!res.ok) throw new Error(`indice-mensual: ${res.status}`);
  return res.json();
}

/** null si ese mes no está en la serie (404). */
export async function obtenerEdicionIndice(periodo: string): Promise<EdicionIndice | null> {
  const res = await fetch(`${API}/api/indice-mensual/${encodeURIComponent(periodo)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`indice-mensual/${periodo}: ${res.status}`);
  return res.json();
}

/** 0.123 → "+12,3 %". */
export function formatoVariacion(v: number): string {
  const pct = (v * 100).toLocaleString("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  return `${v > 0 ? "+" : ""}${pct} %`;
}

/** "2026-11" → "nov. 26" (eje de los gráficos). */
export function periodoCorto(periodo: string): string {
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const [anio, mes] = periodo.split("-");
  return `${meses[Number(mes) - 1]} ${anio!.slice(2)}`;
}
