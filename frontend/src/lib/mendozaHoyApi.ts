// "Mendoza hoy" (backend/src/mendozaHoy.ts): constituciones de los últimos 7
// y 30 días, por departamento y tipo, y las últimas publicadas. Público, sin
// auth; el HTML de servidor de la home trae los mismos datos.
const API = import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:5050`;

export interface ConstitucionReciente {
  id: string;
  nombre: string;
  tipo: string | null;
  departamento: string | null;
  publicada: string;
}

export interface MendozaHoy {
  referencia: string | null;
  ultimos7: number;
  ultimos30: number;
  porDepartamento: Array<{ nombre: string; cantidad: number }>;
  porTipo: Array<{ tipo: string; cantidad: number }>;
  sinDepartamento: number;
  ultimas: ConstitucionReciente[];
}

export async function obtenerMendozaHoy(): Promise<MendozaHoy> {
  const res = await fetch(`${API}/api/mendoza-hoy`);
  if (!res.ok) throw new Error(`mendoza-hoy: ${res.status}`);
  return res.json();
}
