import { Document, Page, Text, View } from "@react-pdf/renderer";
import { fecha, hoyISO } from "../../lib/format";
import { type EdicionIndice, formatoVariacion, periodoCorto, type PuntoSerie } from "../../lib/indiceApi";
import { BAJADA_INDICE, METODOLOGIA_INDICE, NOTAS_PERIODO_INDICE, nombrePeriodo } from "../../lib/paginasTextos";
import { GraficoBarrasHorizontalPDF } from "./GraficoBarrasHorizontalPDF";
import { GraficoBarrasPDF } from "./GraficoBarrasPDF";
import { estilosPDF as e, VINO } from "./estilosPDF";

const VINO_CLARO = "#c9a3a9";

function Campo({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle?: string }) {
  return (
    <View style={e.campo}>
      <Text style={e.campoEtiqueta}>{etiqueta}</Text>
      <Text style={e.campoValor}>{valor}</Text>
      {detalle && <Text style={{ fontSize: 8, color: "#666666", marginTop: 2 }}>{detalle}</Text>}
    </View>
  );
}

function Pie() {
  return (
    <View style={e.piePagina} fixed>
      <Text>INGcome Consultora — ingcome.com.ar</Text>
      <Text>Generado el {fecha(hoyISO())}</Text>
    </View>
  );
}

// Misma información que /informes/indice-mensual/AAAA-MM (InformeIndiceMensual.tsx).
export function InformeIndiceMensualPDF({
  edicion: d,
  ultimos,
  referencia,
}: {
  edicion: EdicionIndice;
  /** Los 13 meses que terminan en el de la edición. */
  ultimos: PuntoSerie[];
  /** Fecha del último boletín cargado. */
  referencia: string;
}) {
  const mes = nombrePeriodo(d.periodo);
  const [mesNombre] = mes.split(" de ");
  const anio = Number(d.periodo.slice(0, 4));
  const acumuladoVar =
    d.acumuladoAnioAnterior && d.acumuladoAnioAnterior > 0
      ? (d.acumuladoAnio - d.acumuladoAnioAnterior) / d.acumuladoAnioAnterior
      : null;
  const nota = NOTAS_PERIODO_INDICE[d.periodo];

  return (
    <Document title={`INGcome — Sociedades constituidas en Mendoza en ${mes}`}>
      <Page size="A4" style={e.pagina} wrap>
        <View style={e.encabezado}>
          <Text style={e.etiquetaTipo}>Índice mensual</Text>
          <Text style={e.titulo}>Sociedades constituidas en Mendoza en {mes}</Text>
          <Text style={e.subtitulo}>Datos al boletín del {fecha(referencia)}</Text>
        </View>

        <Text style={{ fontSize: 10, color: "#444444", lineHeight: 1.4, marginBottom: 6 }}>{BAJADA_INDICE}</Text>

        <View style={e.seccion}>
          <View style={e.grillaCampos}>
            <Campo
              etiqueta={`Sociedades nuevas en ${mesNombre}`}
              valor={d.total.toLocaleString("es-AR")}
              detalle={`${d.ediciones} ediciones del Boletín`}
            />
            <Campo
              etiqueta={`Contra ${mesNombre} de ${anio - 1}`}
              valor={d.variacionInteranual !== null ? formatoVariacion(d.variacionInteranual) : "—"}
              detalle={
                d.mismoMesAnioAnterior !== null ? `${d.mismoMesAnioAnterior.toLocaleString("es-AR")} sociedades` : undefined
              }
            />
            <Campo
              etiqueta={`Enero a ${mesNombre} de ${anio}`}
              valor={d.acumuladoAnio.toLocaleString("es-AR")}
              detalle={acumuladoVar !== null ? `${formatoVariacion(acumuladoVar)} contra ${anio - 1}` : undefined}
            />
            <Campo
              etiqueta={`Entre los ${mesNombre} desde 2017`}
              valor={`${d.puestoMismoMes}.º`}
              detalle={d.esMaximoSerie ? "Máximo de toda la serie" : `De ${d.aniosComparados} años`}
            />
          </View>
        </View>

        {nota && (
          <Text style={{ fontSize: 9, color: "#444444", lineHeight: 1.4, marginTop: 4, padding: 8, border: `1pt solid ${VINO}` }}>
            Atención: {nota}
          </Text>
        )}

        <GraficoBarrasPDF
          titulo="Últimos 13 meses"
          datos={ultimos.map((p) => ({
            etiqueta: nombrePeriodo(p.periodo),
            etiquetaEje: periodoCorto(p.periodo),
            valor: p.total,
            color: p.periodo === d.periodo ? VINO : VINO_CLARO,
          }))}
        />

        <GraficoBarrasHorizontalPDF
          titulo="Por tipo de sociedad"
          datos={d.porTipo.map((t) => ({ etiqueta: t.tipo, valor: t.cantidad }))}
        />

        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <GraficoBarrasHorizontalPDF
          titulo="Por departamento"
          datos={d.porDepartamento.map((x) => ({ etiqueta: x.nombre, valor: x.cantidad }))}
        />
        {d.sinDepartamento > 0 && (
          <Text style={{ fontSize: 8, color: "#666666" }}>{d.sinDepartamento} sin domicilio cargado todavía.</Text>
        )}

        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>Metodología</Text>
          {METODOLOGIA_INDICE.map((m) => (
            <Text key={m.titulo} style={{ fontSize: 9, color: "#444444", lineHeight: 1.4, marginBottom: 5 }}>
              <Text style={{ fontWeight: 700 }}>{m.titulo}</Text> {m.texto}
            </Text>
          ))}
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>
            Las {d.total.toLocaleString("es-AR")} sociedades de {mes}
          </Text>
          <View style={e.tabla}>
            <View style={e.filaEncabezado} fixed>
              <Text style={[e.celdaEncabezado, { width: "52%" }]}>Sociedad</Text>
              <Text style={[e.celdaEncabezado, { width: "28%" }]}>Departamento</Text>
              <Text style={[e.celdaEncabezado, { width: "20%", textAlign: "right" }]}>Publicada</Text>
            </View>
            {d.sociedades.map((s) => (
              <View key={s.id} style={e.fila} wrap={false}>
                <Text style={[e.celda, { width: "52%" }]}>{s.nombre}</Text>
                <Text style={[e.celda, { width: "28%" }]}>{s.departamento ?? "—"}</Text>
                <Text style={[e.celda, { width: "20%", textAlign: "right" }]}>{fecha(s.publicada)}</Text>
              </View>
            ))}
          </View>
        </View>
        <Pie />
      </Page>
    </Document>
  );
}
