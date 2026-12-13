import { Text, View } from "@react-pdf/renderer";
import { NOTA_POSICION_EN_RED, tarjetasPosicionEnRed } from "../../lib/posicionEnRed";
import type { MetricasRed } from "../../lib/queries";
import { CARBON, HUMO, VINO, estilosPDF as e } from "./estilosPDF";

// Sección "Posición en la red" del PDF de las fichas: mismas tres tarjetas
// que la ficha web (textos en lib/posicionEnRed.ts).
export function PosicionEnRedPDF({
  tipo,
  metricas,
}: {
  tipo: "sociedad" | "persona";
  metricas: MetricasRed;
}) {
  return (
    <View style={e.seccion} wrap={false}>
      <Text style={e.tituloSeccion}>Posición en la red</Text>
      <View style={{ flexDirection: "row", marginHorizontal: -5 }}>
        {tarjetasPosicionEnRed(tipo, metricas).map((t) => (
          <View key={t.etiqueta} style={{ width: "33.33%", paddingHorizontal: 5 }}>
            {/* flexGrow y no height 100%: en react-pdf el 100 % estira la
                tarjeta hasta el final de la página. Así las tres quedan con
                la altura de la más alta (la fila las estira por defecto). */}
            <View style={{ backgroundColor: HUMO, borderRadius: 8, padding: 10, flexGrow: 1 }}>
              <Text style={e.campoEtiqueta}>{t.etiqueta}</Text>
              <Text style={{ fontSize: 18, fontWeight: 700, color: VINO, marginTop: 2 }}>
                {t.valor}
              </Text>
              <Text style={{ fontSize: 8.5, color: CARBON, lineHeight: 1.4, marginTop: 5 }}>
                {t.detalle}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <Text style={{ fontSize: 7.5, color: "#888888", marginTop: 6 }}>{NOTA_POSICION_EN_RED}</Text>
    </View>
  );
}
