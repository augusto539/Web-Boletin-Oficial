import { registrarUsoBusqueda } from "./usoApi";

// Ver apollo.ts: mismo criterio, usar el host actual en vez de "localhost"
// fijo para que funcione igual entrando por LAN desde el celu.
const API = import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:5050`;

export type TipoBusqueda = "sociedad_nombre" | "sociedad_cuit" | "sociedad_avanzada" | "persona_avanzada";

// Fire-and-forget: no bloquea la UI de búsqueda ni rompe nada si falla.
// Hace dos registros distintos:
//   - el anónimo (usoApi.ts), SIEMPRE: qué se busca, sin saber quién;
//   - el historial por usuario, solo si hay sesión (`conSesion`): lo lee el
//     admin en el perfil de cada usuario.
export function registrarBusqueda(
  tipo: TipoBusqueda,
  termino: string | null,
  resultados: number,
  conSesion: boolean,
): void {
  registrarUsoBusqueda(tipo, termino, resultados);
  if (!conSesion) return;
  fetch(`${API}/api/historial`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tipo, termino, resultados }),
  }).catch(() => {});
}
