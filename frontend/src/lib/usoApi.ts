import type { TipoDescarga } from "./descargasApi";
import type { TipoBusqueda } from "./historialApi";

// Ver apollo.ts: mismo criterio, usar el host actual en vez de "localhost"
// fijo para que funcione igual entrando por LAN desde el celu.
const API = import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:5050`;

// Uso anónimo (backend/src/uso.ts): qué se busca y qué se descarga, sin saber
// quién. Va SIN cookies (credentials: "omit"), así que el servidor ni siquiera
// recibe la sesión. Fire-and-forget: nunca bloquea ni rompe la UI.

// Las búsquedas y descargas de un admin (probando el sitio) no cuentan: las
// ensucian. AuthProvider lo activa cuando el usuario logueado es admin.
let omitir = false;
export function omitirUso(valor: boolean): void {
  omitir = valor;
}

function enviar(ruta: "busqueda" | "descarga", cuerpo: object): void {
  if (omitir) return;
  fetch(`${API}/api/uso/${ruta}`, {
    method: "POST",
    credentials: "omit",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  }).catch(() => {});
}

export function registrarUsoBusqueda(tipo: TipoBusqueda, termino: string | null, resultados: number): void {
  // De un CUIT solo viajan los 2 primeros dígitos (persona o empresa): el CUIT
  // de una persona lleva el DNI.
  const texto = tipo === "sociedad_cuit" ? (termino?.replace(/\D/g, "").slice(0, 2) ?? null) : termino;
  enviar("busqueda", { tipo, termino: texto, resultados });
}

export function registrarUsoDescarga(tipo: TipoDescarga, formato: "pdf" | "excel", entidadId: string | number | null): void {
  const id = entidadId === null ? null : Number(entidadId);
  enviar("descarga", { tipo, formato, entidadId: Number.isFinite(id) ? id : null });
}
