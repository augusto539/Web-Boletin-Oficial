// Directorio de sociedades (backend/src/directorio.ts). Endpoints públicos,
// sin auth: el HTML que ve el crawler ya viene armado por seo.ts con los
// mismos datos; acá solo se pide para renderizar la página React.
const API = import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:5050`;

export type TipoListado = "departamento" | "anio" | "actividad" | "letra" | "recientes";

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

export const POR_PAGINA = 100;

export function rutaListado(tipo: TipoListado, clave: string, pagina = 1): string {
  const base = tipo === "recientes" ? "/sociedades/recientes" : `/sociedades/${tipo}/${clave}`;
  return pagina > 1 ? `${base}?pagina=${pagina}` : base;
}

export async function obtenerHub(): Promise<HubDirectorio> {
  const res = await fetch(`${API}/api/directorio`);
  if (!res.ok) throw new Error("No se pudo cargar el directorio");
  return res.json();
}

// Cifras de "La base, en números" (landing): mismos criterios que el
// directorio, ver obtenerCifras en backend/src/directorio.ts.
export interface CifrasBase {
  sociedades: number;
  personas: number;
  actos: number;
  ultimoBoletin: string | null;
}

export async function obtenerCifras(): Promise<CifrasBase> {
  const res = await fetch(`${API}/api/directorio/cifras`);
  if (!res.ok) throw new Error("No se pudieron cargar las cifras");
  return res.json();
}

/** null = el listado no existe (clave desconocida o página fuera de rango). */
export async function obtenerListado(
  tipo: TipoListado,
  clave: string,
  pagina: number,
): Promise<Listado | null> {
  const ruta =
    tipo === "recientes"
      ? "/api/directorio/recientes"
      : `/api/directorio/${encodeURIComponent(tipo)}/${encodeURIComponent(clave)}${pagina > 1 ? `?pagina=${pagina}` : ""}`;
  const res = await fetch(`${API}${ruta}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("No se pudo cargar el listado");
  return res.json();
}
