import { Document, Page, Text, View } from "@react-pdf/renderer";
import { fecha, hoyISO } from "../../lib/format";
import {
  cita,
  erre as erreWeb,
  FUENTE_PBG,
  FUENTES,
  hitos,
  mesCorto,
  mesesTexto,
  mesLargo,
  METODOLOGIA,
  num,
  pesos,
  porTrimestre,
  pValor,
  resumen,
  SUBTITULO_INFORME_MACRO,
  TITULO_INFORME_MACRO,
  trimestre,
  variacion as variacionWeb,
} from "../../lib/informeMacroTextos";
import type { InformeMacro, PruebaMacro } from "../../lib/informesApi";
import { EtiquetaEstudioPDF } from "./EtiquetaEstudioPDF";
import { estilosPDF as e, CARBON, VINO } from "./estilosPDF";
import { FuenteDatosPDF } from "./FuenteDatosPDF";
import { type BandaPDF, SerieTemporalPDF, TablaPDF } from "./SerieTemporalPDF";

const VINO_CLARO = "#c48b94";
const CARBON_SUAVE = "#4b5259";
const GRIS = "#a3a8ad";
const parrafo = { fontSize: 9, color: "#444444", lineHeight: 1.5 } as const;
const nota = { fontSize: 7.5, color: "#888888", lineHeight: 1.4, marginTop: 4 } as const;

const c = (id: string) => `[${cita(id)}]`;
// Helvetica (la fuente del PDF) no tiene el signo menos tipográfico (U+2212):
// sin esto, los negativos saldrían sin signo.
const sinMenos = (t: string) => t.replace(/\u2212/g, "-");
const erre = (r: number) => sinMenos(erreWeb(r));
const variacion = (v: number | null, decimales?: number) => sinMenos(variacionWeb(v, decimales));
const pr = (p: PruebaMacro | null) => (p ? `${erre(p.r)} (p ${pValor(p.p)})` : "—");
const porciento = (v: number) => `${v.toLocaleString("es-AR", { maximumFractionDigits: 0 })} %`;

function Pie() {
  return (
    <View style={e.piePagina} fixed>
      <Text>INGcome Consultora — ingcome.com.ar</Text>
      <Text>Generado el {fecha(hoyISO())}</Text>
    </View>
  );
}

function banda(meses: string[], d: InformeMacro): BandaPDF[] {
  const desde = meses.findIndex((m) => m >= d.pandemia.desde);
  if (desde < 0 || meses[desde]! > d.pandemia.hasta) return [];
  let hasta = desde;
  meses.forEach((m, i) => {
    if (m <= d.pandemia.hasta) hasta = i;
  });
  return [{ desde, hasta, etiqueta: "Pandemia (afuera)", color: GRIS }];
}

// Versión PDF de pages/InformeMacro.tsx: mismos textos y cifras.
export function InformeMacroPDF({ d }: { d: InformeMacro }) {
  const hs = hitos(d);
  const mesesIndices = d.indices.map((i) => i.mes);
  const trims = porTrimestre(d);
  const etiquetasTrim = trims.map((t) => t.trimestre);
  const neut = d.neutralizada.filter((n) => n.mes >= d.analisisDesde);
  const mesesNeut = neut.map((n) => n.mes);
  const sa = d.decreto209.sa;
  const saMes = d.decreto209.saFirmadasPorMes;
  const promedioSa = (desde: string, hasta: string) => {
    const v = saMes.filter((m) => m.mes >= desde && m.mes <= hasta).map((m) => m.sa);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  };

  return (
    <Document title={`INGcome — ${TITULO_INFORME_MACRO}`}>
      <Page size="A4" style={e.pagina} wrap>
        <View style={e.encabezado}>
          <Text style={e.etiquetaTipo}>Informe de datos · Estudios</Text>
          <Text style={e.titulo}>{TITULO_INFORME_MACRO}</Text>
          <Text style={e.subtitulo}>{SUBTITULO_INFORME_MACRO}</Text>
          <EtiquetaEstudioPDF datosHasta={mesLargo(d.corte)} />
        </View>

        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>Resumen</Text>
          {resumen(d).map(sinMenos).map((t) => (
            <Text key={t} style={{ fontSize: 9, color: CARBON, lineHeight: 1.5, marginBottom: 4 }}>
              •  {t}
            </Text>
          ))}
        </View>

        <View style={e.seccion}>
          <SerieTemporalPDF
            titulo="1. Dos curvas que no se parecen (últimos 12 meses, índice 2019 = 100)"
            etiquetas={mesesIndices.map(mesCorto)}
            series={[
              { nombre: "Constituciones", color: VINO, valores: d.indices.map((i) => i.constituciones) },
              { nombre: "Actividad (EMAE)", color: CARBON_SUAVE, valores: d.indices.map((i) => i.emae) },
              { nombre: "Empleo privado Mza.", color: GRIS, valores: d.indices.map((i) => i.empleoMendoza) },
            ]}
            bandas={banda(mesesIndices, d)}
            ejeDesdeCero={false}
          />
          <Text style={nota}>Series económicas: {c("api")}</Text>
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion} wrap={false}>
          <Text style={e.tituloSeccion}>Año por año</Text>
          <Text style={[parrafo, { marginBottom: 6 }]}>
            Variación contra el año anterior. En gris, los años en que las constituciones fueron para el mismo lado
            que la actividad.
          </Text>
          <TablaPDF
            columnas={["Año", "Constituciones", "Var.", "Actividad nac.", "Empleo Mza.", "PBG Mza."]}
            anchoPrimera="12%"
            atenuadas={d.anios
              .map((a, i) => (a.variacion !== null && a.emae !== null && Math.sign(a.variacion) === Math.sign(a.emae) ? i : -1))
              .filter((i) => i >= 0)}
            filas={d.anios.map((a) => [
              String(a.anio),
              num(a.total),
              variacion(a.variacion, 0),
              variacion(a.emae),
              variacion(a.empleoMendoza),
              `${variacion(a.pbgMendoza)}${FUENTE_PBG[a.anio] ? ` ${c(FUENTE_PBG[a.anio]!)}` : ""}`,
            ])}
          />
          <Text style={nota}>
            El salto de 2018 es la llegada de la S.A.S. El PBG de Mendoza es anual y viene de prensa y de la UNCuyo: no
            hay una serie oficial comparable, por eso no entra en los cálculos.
          </Text>
        </View>

        <View style={e.seccion}>
          <SerieTemporalPDF
            titulo="2. Lo que sí mueve la serie: las reglas (constituciones por trimestre)"
            etiquetas={etiquetasTrim}
            modo="barras"
            series={[
              { nombre: "S.A.S.", color: VINO, valores: trims.map((t) => t.sas) },
              { nombre: "S.A.", color: CARBON_SUAVE, valores: trims.map((t) => t.sa) },
              { nombre: "S.R.L.", color: VINO_CLARO, valores: trims.map((t) => t.srl) },
            ]}
            marcas={hs.map((h) => Math.max(0, etiquetasTrim.indexOf(trimestre(h.mes))))}
            maxEtiquetas={12}
          />
          {hs.map((h, k) => (
            <Text key={h.mes} style={nota}>
              {k + 1}. {h.texto} {h.fuentes.map(c).join("")}
            </Text>
          ))}
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>Tres cambios de reglas explican los grandes saltos</Text>
          <Text style={parrafo}>
            <Text style={{ fontWeight: 700, color: CARBON }}>La llegada de la S.A.S. </Text>
            La Ley 27.349 creó en 2017 una sociedad más simple y barata de armar {c("ley27349")}. En 2018 y 2019 las
            constituciones se dispararon mientras la economía caía: no era más actividad, era una figura nueva, que
            además le quitó lugar a las S.A. y a las S.R.L. Mendoza la reglamentó en marzo de 2020 {c("res420")}.
          </Text>
          <Text style={[parrafo, { marginTop: 4 }]}>
            <Text style={{ fontWeight: 700, color: CARBON }}>La pandemia. </Text>
            En marzo de 2020 las constituciones se frenaron siete semanas porque se cerraron las vías para certificar
            firmas (ver el informe "La pandemia y la creación de sociedades en Mendoza").
          </Text>
          <Text style={[parrafo, { marginTop: 4 }]}>
            <Text style={{ fontWeight: 700, color: CARBON }}>El capital mínimo de las S.A. </Text>
            Desde el 01/03/2024 una sociedad anónima necesita $30.000.000 de capital; antes alcanzaba con $100.000{" "}
            {c("decreto209")}. Se firmaban unas {num(promedioSa("2023-03", "2024-02"))} S.A. por mes en el año previo y
            unas {num(promedioSa("2024-03", "2025-02"))} en el siguiente. La mediana del capital declarado pasó de{" "}
            {pesos(sa.medianaAntes ?? 0)} a {pesos(sa.medianaDespues ?? 0)}: antes, el {porciento(sa.pct30MAntes)} declaraba
            $30 millones o más; después, el {porciento(sa.pct30MDespues)}. Las S.A.S. ocuparon ese lugar.
          </Text>
          <Text style={nota}>
            Las S.R.L. también vienen bajando, sin una norma que las afecte directamente. Los fideicomisos, que Mendoza
            registra desde 2025 {c("fideicomisos")}, quedan afuera porque no son sociedades.
          </Text>
        </View>
        <View style={e.seccion}>
          <SerieTemporalPDF
            titulo="S.A. firmadas por mes, antes y después del Decreto 209/2024"
            etiquetas={saMes.map((m) => mesCorto(m.mes))}
            modo="barras"
            series={[{ nombre: "S.A.", color: CARBON_SUAVE, valores: saMes.map((m) => m.sa) }]}
            marcas={[Math.max(0, saMes.findIndex((m) => m.mes >= "2024-03"))]}
            maxEtiquetas={12}
          />
          <Text style={nota}>1. 01/03/2024: entra en vigencia el capital mínimo de $30.000.000.</Text>
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>3. Sacando las reglas del medio</Text>
          <Text style={parrafo}>
            El traspaso de S.A. a S.A.S. de 2024 coincidió con una recesión: mirando las S.A.S. solas parecen crecer
            cuando la economía cae, y las S.A. parecen caer con ella. Para neutralizarlo sumamos S.A. y S.A.S., y
            miramos de {mesesTexto(d)}, después de la pandemia y con la S.A.S. ya adoptada.
          </Text>
          <SerieTemporalPDF
            titulo="S.A. + S.A.S.: variación interanual (12 meses, %)"
            etiquetas={mesesNeut.map(mesCorto)}
            series={[{ nombre: "S.A. + S.A.S.", color: VINO, valores: neut.map((n) => n.acciones) }]}
            bandas={banda(mesesNeut, d)}
            formatearValor={(v) => `${num(v)} %`}
          />
          <SerieTemporalPDF
            titulo="Crédito, salario y dólar real: variación interanual (12 meses, %)"
            etiquetas={mesesNeut.map(mesCorto)}
            series={[
              { nombre: "Crédito real", color: CARBON_SUAVE, valores: neut.map((n) => n.creditoReal) },
              { nombre: "Salario real", color: VINO_CLARO, valores: neut.map((n) => n.salarioReal) },
              { nombre: "Tipo de cambio real", color: GRIS, valores: neut.map((n) => n.tipoCambioReal) },
            ]}
            bandas={banda(mesesNeut, d)}
            formatearValor={(v) => `${num(v)} %`}
          />
          <Text style={nota}>
            El tipo de cambio real llega hasta diciembre de 2025. {c("api")}
          </Text>
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion} wrap={false}>
          <Text style={e.tituloSeccion}>Todas las variables que probamos</Text>
          <Text style={[parrafo, { marginBottom: 6 }]}>
            Correlación r (0 = ninguna relación, ±1 = perfecta) y, entre paréntesis, la probabilidad p de verla así de
            fuerte por azar. Relación clara: |r| de 0,5 o más y p menor a 0,05.
          </Text>
          <TablaPDF
            columnas={["Variable", "S.A.+S.A.S. mismo mes", "S.A.+S.A.S. 4 meses antes", "S.A.S. solas", "Total desde 2019", "Total desde 2020"]}
            anchoPrimera="25%"
            filas={d.pruebas.map((v) => [
              v.nombre,
              pr(v.principal.d0),
              pr(v.principal.d4),
              pr(v.sasSolas),
              pr(v.total2019),
              pr(v.total2020),
            ])}
          />
          <Text style={nota}>
            Las dos primeras columnas son el análisis principal ({mesesTexto(d)}). "S.A.S. solas" muestra el espejismo
            del traspaso de S.A. a S.A.S.; las de control usan el total de sociedades (siempre sin la pandemia). La de 2019
            incluye la adopción de la S.A.S., que coincidió con la devaluación de 2018.
          </Text>
        </View>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>4. Una hipótesis, no una conclusión</Text>
          <Text style={parrafo}>
            Lo único que queda después de sacar las reglas del medio es una relación al revés de la intuición: se crean
            más sociedades cuando el crédito y el salario real se achican, y menos cuando se recuperan. Puede ser que,
            cuando el ingreso cae, más gente formalice un emprendimiento propio u ordene su patrimonio en una sociedad.
          </Text>
          <Text style={[parrafo, { marginTop: 4 }]}>
            Pero desde 2021 hay un solo ciclo: una bajada (2022–2024) y una subida (2025). Un único episodio no alcanza
            para separar una relación de una coincidencia. Volveremos a mirarlo con más datos.
          </Text>
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>Metodología y límites</Text>
          {METODOLOGIA.map((m) => (
            <Text key={m.titulo} style={[parrafo, { fontSize: 8.5, lineHeight: 1.4, marginBottom: 3 }]}>
              <Text style={{ fontWeight: 700, color: CARBON }}>{m.titulo} </Text>
              {m.texto}
            </Text>
          ))}
        </View>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>Fuentes</Text>
          {FUENTES.map((f, i) => (
            <Text key={f.id} style={{ fontSize: 7, color: "#444444", lineHeight: 1.3, marginBottom: 2 }}>
              <Text style={{ fontWeight: 700, color: VINO }}>[{i + 1}] </Text>
              {f.titulo}. {f.url}
            </Text>
          ))}
          <Text style={nota}>Series económicas descargadas el {d.seriesDescargadasEl.split("-").reverse().join("/")}.</Text>
        </View>
        <FuenteDatosPDF />
        <Pie />
      </Page>
    </Document>
  );
}
