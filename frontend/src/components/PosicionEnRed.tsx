import { useQuery } from "@apollo/client/react";
import { NOTA_POSICION_EN_RED, tarjetasPosicionEnRed } from "../lib/posicionEnRed";
import {
  METRICAS_RED_PERSONA,
  METRICAS_RED_SOCIEDAD,
  type DataMetricasRedPersona,
  type DataMetricasRedSociedad,
  type Id,
  type MetricasRed,
} from "../lib/queries";

// Bloque "Posición en la red" de las fichas de sociedad y de persona. Los
// textos están en lib/posicionEnRed.ts (compartidos con el PDF).
//
// Consulta propia y no parte de la de la ficha: si las métricas fallan o
// todavía no se calcularon, el bloque no aparece y el resto de la ficha
// sigue igual.
export function PosicionEnRed({ tipo, id }: { tipo: "sociedad" | "persona"; id: Id }) {
  const sociedad = useQuery<DataMetricasRedSociedad>(METRICAS_RED_SOCIEDAD, {
    variables: { id },
    skip: tipo !== "sociedad",
  });
  const persona = useQuery<DataMetricasRedPersona>(METRICAS_RED_PERSONA, {
    variables: { id },
    skip: tipo !== "persona",
  });
  const m: MetricasRed | undefined =
    tipo === "sociedad"
      ? sociedad.data?.metricasRedDeSociedad.nodes[0]
      : persona.data?.metricasRedDePersona.nodes[0];
  if (!m) return null;

  return (
    <div className="mt-8">
      <h3 className="mb-4 text-xl font-bold">Posición en la red</h3>
      <div className="grid gap-5 md:grid-cols-3">
        {tarjetasPosicionEnRed(tipo, m).map((t) => (
          <div key={t.etiqueta} className="rounded-3xl bg-humo p-7">
            <p className="text-xs font-bold uppercase tracking-widest text-carbon/50">
              {t.etiqueta}
            </p>
            <p className="mt-2 text-4xl font-bold text-vino">{t.valor}</p>
            <p className="mt-3 text-sm text-carbon/70">{t.detalle}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-carbon/50">{NOTA_POSICION_EN_RED}</p>
    </div>
  );
}
