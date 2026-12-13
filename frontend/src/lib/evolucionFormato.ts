import type { GranularidadEvolucion } from "./adminApi";

// Compartido entre SeccionEvolucion (web) y EstadisticasAdminPDF.

export const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function etiquetaCorta(periodo: string, g: GranularidadEvolucion): string {
  const [a, m, d] = periodo.split("-");
  const aa = a!.slice(2);
  if (g === "anio") return a!;
  if (g === "trimestre") return `T${Math.floor((Number(m) - 1) / 3) + 1} ${aa}`;
  if (g === "mes") return `${MESES[Number(m) - 1]} ${aa}`;
  return `${d}/${m}/${aa}`;
}

export function recortar(texto: string, max: number): string {
  return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto;
}
