import { Image, Page, Svg, Line, Polygon, Text, View } from "@react-pdf/renderer";
import { fecha, hoyISO } from "../../lib/format";
import { leyendaGrafoFicha } from "../../lib/grafoFicha";
import { ALTO_IMAGEN_PT, ANCHO_IMAGEN_PT, type ImagenGrafo } from "../../lib/imagenGrafoFicha";
import { CARBON, estilosPDF as e } from "./estilosPDF";

// Hoja extra, A4 horizontal, con la imagen del grafo de la ficha: franja de
// título arriba, la imagen ocupando casi toda la hoja y la leyenda abajo.
// Las medidas de la imagen salen de lib/imagenGrafoFicha.ts, que la genera
// con esa misma proporción.
export function PaginaGrafoPDF({
  tipo,
  nombre,
  imagen,
}: {
  tipo: "sociedad" | "persona";
  nombre: string;
  imagen: ImagenGrafo;
}) {
  const leyenda = leyendaGrafoFicha(tipo);
  return (
    <Page
      size="A4"
      orientation="landscape"
      style={{ paddingTop: 24, paddingBottom: 40, paddingHorizontal: 30, fontSize: 9, color: CARBON }}
    >
      <View style={{ flexDirection: "row", alignItems: "baseline", marginBottom: 6 }}>
        <Text style={{ fontSize: 13, fontWeight: 700 }}>Red de vínculos</Text>
        <Text style={{ fontSize: 11, color: "#666666", marginLeft: 6 }}>— {nombre}</Text>
      </View>

      <Image
        src={imagen.dataUrl}
        style={{ width: ANCHO_IMAGEN_PT, height: ALTO_IMAGEN_PT, objectFit: "contain" }}
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 6 }}>
        {leyenda.colores.map((c) => (
          <View key={c.texto} style={{ flexDirection: "row", alignItems: "center", marginRight: 14, marginBottom: 3 }}>
            <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: c.color, marginRight: 4 }} />
            <Text style={{ fontSize: 8, color: "#555555" }}>{c.texto}</Text>
          </View>
        ))}
        {leyenda.lineas.map((l) => (
          <View key={l.texto} style={{ flexDirection: "row", alignItems: "center", marginRight: 14, marginBottom: 3 }}>
            <Svg width={20} height={7} style={{ marginRight: 4 }}>
              <Line
                x1={1}
                y1={3.5}
                x2={14}
                y2={3.5}
                stroke="#8a7a7e"
                strokeWidth={1.5}
                strokeDasharray={l.punteada ? "3,2" : undefined}
              />
              <Polygon points="14,0.5 19,3.5 14,6.5" fill="#8a7a7e" />
            </Svg>
            <Text style={{ fontSize: 8, color: "#555555" }}>{l.texto}</Text>
          </View>
        ))}
      </View>

      <View style={[e.piePagina, { left: 30, right: 30 }]} fixed>
        <Text>INGcome Consultora — ingcome.com.ar</Text>
        <Text>Generado el {fecha(hoyISO())}</Text>
      </View>
    </Page>
  );
}
