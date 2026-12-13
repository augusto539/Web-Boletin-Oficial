import { apollo } from "../apollo";
import {
  METRICAS_RED_PERSONA,
  METRICAS_RED_SOCIEDAD,
  type DataMetricasRedPersona,
  type DataMetricasRedSociedad,
  type Id,
  type MetricasRed,
} from "./queries";

// Textos del bloque "Posición en la red", compartidos por la ficha web
// (components/PosicionEnRed.tsx) y el PDF descargable (components/pdf/
// Ficha*PDF.tsx), para que digan exactamente lo mismo.
//
// Solo hechos sobre la propia entidad, nunca rankings con nombres de otras
// personas: eso queda en el panel de admin (Ley 25.326).

export interface TarjetaPosicionEnRed {
  etiqueta: string;
  valor: string;
  detalle: string;
}

export const NOTA_POSICION_EN_RED =
  "Calculado sobre los vínculos societarios publicados en el Boletín Oficial, sin escribanos. Se actualiza todos los días.";

// Por debajo de este percentil no se destaca la posición: "más vínculos que
// el 12 % de las personas" no dice nada útil.
const PERCENTIL_DESTACABLE = 0.5;

// percentil 0,987 → "1,3 %"... redondeado hacia arriba para no prometer más
// de lo que es, y nunca "0 %".
function porcentajeSuperior(percentil: number): string {
  const superior = (1 - percentil) * 100;
  if (superior < 1) return `${Math.max(0.1, Math.ceil(superior * 10) / 10).toLocaleString("es-AR")} %`;
  return `${Math.ceil(superior).toLocaleString("es-AR")} %`;
}

export function tarjetasPosicionEnRed(
  tipo: "sociedad" | "persona",
  m: MetricasRed,
): TarjetaPosicionEnRed[] {
  const plural = tipo === "sociedad" ? "las sociedades" : "las personas";
  return [
    {
      etiqueta: tipo === "sociedad" ? "Vínculos" : "Sociedades",
      valor: m.grado.toLocaleString("es-AR"),
      detalle:
        m.percentilGrado >= PERCENTIL_DESTACABLE
          ? `Está entre el ${porcentajeSuperior(m.percentilGrado)} de ${plural} con más ${tipo === "sociedad" ? "vínculos" : "sociedades"}.`
          : tipo === "sociedad"
            ? "Personas y sociedades distintas que son o fueron socias o autoridades."
            : "Sociedades distintas en las que es o fue socia o autoridad.",
    },
    {
      etiqueta: "Grupo conectado",
      valor: m.tamanoComponente.toLocaleString("es-AR"),
      detalle: m.enIslaGigante
        ? "Personas y sociedades conectadas entre sí, directa o indirectamente. Es el grupo más grande de Mendoza."
        : "Personas y sociedades conectadas entre sí, directa o indirectamente.",
    },
    {
      etiqueta: "Rol de puente",
      valor:
        m.percentilIntermediacion > 0 ? `Top ${porcentajeSuperior(m.percentilIntermediacion)}` : "—",
      detalle:
        m.percentilIntermediacion > 0
          ? `Está entre el ${porcentajeSuperior(m.percentilIntermediacion)} de ${plural} que más conectan partes de la red que de otro modo no se tocarían.`
          : m.grado <= 1
            ? "Tiene un solo vínculo, así que no une partes de la red entre sí."
            : "No une partes de la red entre sí: lo que conecta también está conectado por otro camino.",
    },
  ];
}

// Para el PDF: misma consulta que el bloque de la ficha (normalmente ya está
// en la caché de Apollo). Si falla o no hay métricas, null: el PDF sale
// igual, sin la sección.
export async function obtenerMetricasRed(
  tipo: "sociedad" | "persona",
  id: Id,
): Promise<MetricasRed | null> {
  try {
    if (tipo === "sociedad") {
      const { data } = await apollo.query<DataMetricasRedSociedad>({
        query: METRICAS_RED_SOCIEDAD,
        variables: { id },
      });
      return data?.metricasRedDeSociedad.nodes[0] ?? null;
    }
    const { data } = await apollo.query<DataMetricasRedPersona>({
      query: METRICAS_RED_PERSONA,
      variables: { id },
    });
    return data?.metricasRedDePersona.nodes[0] ?? null;
  } catch {
    return null;
  }
}
