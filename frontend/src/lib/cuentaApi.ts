// «Mi cuenta» (backend/src/cuenta.ts). Va bajo /api/auth/cuenta: ver el
// comentario de ese archivo.
const API = import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:5050`;
const BASE = `${API}/api/auth/cuenta`;

export type ListaMail = "indice_mensual" | "radar_pro" | "autoridades_vigentes";

export interface Cuenta {
  nombre: string;
  mail: string;
  plan: string;
  admin: boolean;
  creadoEl: string;
  sesionesAbiertas: number;
  alertasActivas: number;
  listas: ListaMail[];
}

export interface Actividad {
  busquedas: Array<{ tipo: string; termino: string | null; resultados: number; creadoEl: string }>;
  descargas: Array<{ tipo: string; entidadId: string | null; entidadNombre: string | null; formato: string; creadoEl: string }>;
}

export type MotivoBaja = "no_lo_uso" | "no_encontre_lo_que_buscaba" | "privacidad" | "muchos_mails" | "otro";

async function pedir<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${ruta}`, {
    ...init,
    credentials: "include",
    headers: init.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!res.ok) {
    const cuerpo = await res.json().catch(() => ({}));
    throw new Error(cuerpo.error ?? "No pudimos completar la operación.");
  }
  return res.json() as Promise<T>;
}

export const obtenerCuenta = () => pedir<Cuenta>("");
export const obtenerActividad = () => pedir<Actividad>("/actividad");
export const borrarActividad = () => pedir<{ ok: true }>("/actividad", { method: "DELETE" });
export const cerrarOtrasSesiones = () => pedir<{ ok: true }>("/cerrar-sesiones", { method: "POST" });

export const cambiarNombre = (nombre: string) =>
  pedir<{ ok: true; nombre: string }>("", { method: "PATCH", body: JSON.stringify({ nombre }) });

export const cambiarContrasena = (actual: string, nueva: string) =>
  pedir<{ ok: true }>("/contrasena", { method: "POST", body: JSON.stringify({ actual, nueva }) });

export const cambiarLista = (lista: ListaMail, activa: boolean) =>
  pedir<{ ok: true }>("/listas", { method: "PUT", body: JSON.stringify({ lista, activa }) });

export const eliminarCuenta = (contrasena: string, confirmacion: string, motivo: MotivoBaja | null) =>
  pedir<{ ok: true }>("", { method: "DELETE", body: JSON.stringify({ contrasena, confirmacion, motivo }) });

/** URL del JSON con todos los datos (la descarga la hace el navegador). */
export const URL_EXPORTAR = `${BASE}/exportar`;

/** Baja de una lista desde el link de un mail (sin sesión). */
export async function bajaDeLista(mail: string, lista: string, token: string): Promise<void> {
  const res = await fetch(`${API}/api/leads/baja`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mail, lista, token }),
  });
  if (!res.ok) {
    const cuerpo = await res.json().catch(() => ({}));
    throw new Error(cuerpo.error ?? "No pudimos darte de baja.");
  }
}
