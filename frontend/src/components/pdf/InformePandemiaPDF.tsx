import { Circle, Document, G, Line, Page, Path, Rect, Svg, Text as SvgText, Text, View } from "@react-pdf/renderer";
import { fecha, hoyISO } from "../../lib/format";
import {
  CRONOLOGIA,
  cita,
  dec,
  derivados,
  EVENTOS_POSTERIORES,
  fechaCorta,
  FUENTES,
  indiceSemana,
  mesCorto,
  mesLargo,
  METODOLOGIA,
  num,
  pct,
  periodo,
  primerMesPorEncima,
  resumen,
  semanaCorta,
  SUBTITULO_INFORME_PANDEMIA,
  TITULO_INFORME_PANDEMIA,
} from "../../lib/informePandemiaTextos";
import type { InformePandemia } from "../../lib/informesApi";
import { EtiquetaEstudioPDF } from "./EtiquetaEstudioPDF";
import { FuenteDatosPDF } from "./FuenteDatosPDF";
import { GraficoBarrasPDF } from "./GraficoBarrasPDF";
import { GraficoLineaPDF } from "./GraficoLineaPDF";
import { estilosPDF as e, CARBON, VINO } from "./estilosPDF";

const VINO_CLARO = "#c48b94";
const CARBON_SUAVE = "#4b5259";
const GRIS = "#a3a8ad";
const parrafo = { fontSize: 9, color: "#444444", lineHeight: 1.5 } as const;
const nota = { fontSize: 7.5, color: "#888888", lineHeight: 1.4, marginTop: 4 } as const;

function Pie() {
  return (
    <View style={e.piePagina} fixed>
      <Text>INGcome Consultora — ingcome.com.ar</Text>
      <Text>Generado el {fecha(hoyISO())}</Text>
    </View>
  );
}

const c = (id: string) => `[${cita(id)}]`;

// Líneas con muchos puntos (hasta 209 semanas), fases sombreadas y eventos
// numerados. GraficoLineaPDF dibuja un punto y una etiqueta por valor, que
// con series semanales no se lee.
function LineasPDF({
  titulo,
  etiquetas,
  series,
  bandas = [],
  marcas = [],
  maxEtiquetas = 10,
}: {
  titulo: string;
  etiquetas: string[];
  series: { nombre: string; color: string; valores: (number | null)[] }[];
  bandas?: { desde: number; hasta: number; etiqueta: string; color?: string }[];
  marcas?: number[];
  maxEtiquetas?: number;
}) {
  const ANCHO = 500;
  const ALTO = 190;
  const M = { arriba: marcas.length ? 22 : 10, abajo: 20, izquierda: 30, derecha: 8 };
  const PA = ALTO - M.arriba - M.abajo;
  const PW = ANCHO - M.izquierda - M.derecha;
  const n = etiquetas.length;
  const bruto = Math.max(1, ...series.flatMap((s) => s.valores.filter((v): v is number => v !== null)));
  const unidad = 10 ** Math.floor(Math.log10(bruto / 4));
  const max = Math.ceil(bruto / (4 * unidad)) * 4 * unidad;
  const x = (i: number) => M.izquierda + (n <= 1 ? PW / 2 : (i / (n - 1)) * PW);
  const y = (v: number) => M.arriba + PA - (v / max) * PA;
  const col = n <= 1 ? PW : PW / (n - 1);
  const cada = Math.max(1, Math.ceil(n / maxEtiquetas));

  const path = (vals: (number | null)[]) => {
    let d = "";
    let abierto = false;
    vals.forEach((v, i) => {
      if (v === null) {
        abierto = false;
        return;
      }
      d += `${abierto ? "L" : "M"} ${x(i)} ${y(v)} `;
      abierto = true;
    });
    return d;
  };

  return (
    <View style={{ marginTop: 12, marginBottom: 4 }} wrap={false}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        <Text style={{ fontSize: 11, fontWeight: 700, color: CARBON, marginBottom: 6, maxWidth: 330 }}>{titulo}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {series.length > 1 &&
            series.map((s) => (
              <View key={s.nombre} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <View style={{ width: 7, height: 7, backgroundColor: s.color, borderRadius: 1 }} />
                <Text style={{ fontSize: 7, color: "#666666" }}>{s.nombre}</Text>
              </View>
            ))}
          {bandas.map((b) => (
            <View key={`banda-${b.etiqueta}`} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
              <View style={{ width: 10, height: 7, backgroundColor: b.color ?? VINO, opacity: 0.3, borderRadius: 1 }} />
              <Text style={{ fontSize: 7, color: "#666666" }}>{b.etiqueta}</Text>
            </View>
          ))}
        </View>
      </View>
      <Svg width={ANCHO} height={ALTO} viewBox={`0 0 ${ANCHO} ${ALTO}`}>
        {bandas.map((b) => (
          <G key={`${b.etiqueta}-${b.desde}`}>
            <Rect
              x={Math.max(M.izquierda, x(b.desde) - col / 2)}
              y={M.arriba}
              width={Math.min(ANCHO - M.derecha, x(b.hasta) + col / 2) - Math.max(M.izquierda, x(b.desde) - col / 2)}
              height={PA}
              fill={b.color ?? VINO}
              fillOpacity={0.1}
            />
            {Math.min(ANCHO - M.derecha, x(b.hasta) + col / 2) - Math.max(M.izquierda, x(b.desde) - col / 2) >
              b.etiqueta.length * 3.4 + 6 && (
              <SvgText x={Math.max(M.izquierda, x(b.desde) - col / 2) + 3} y={M.arriba + 8} style={{ fontSize: 6, fill: VINO }}>
                {b.etiqueta}
              </SvgText>
            )}
          </G>
        ))}
        {[0, 0.25, 0.5, 0.75, 1].map((p) => {
          const yy = M.arriba + PA - p * PA;
          return (
            <G key={p}>
              <Line x1={M.izquierda} x2={ANCHO - M.derecha} y1={yy} y2={yy} stroke="#e5e5e5" strokeWidth={0.6} />
              <SvgText x={M.izquierda - 4} y={yy + 2} textAnchor="end" style={{ fontSize: 6, fill: "#999999" }}>
                {num(max * p)}
              </SvgText>
            </G>
          );
        })}
        {series.map((s) => (
          <Path key={s.nombre} d={path(s.valores)} fill="none" stroke={s.color} strokeWidth={1.4} />
        ))}
        {marcas.map((i, k) => (
          <G key={`${i}-${k}`}>
            <Line x1={x(i)} x2={x(i)} y1={M.arriba - 4} y2={M.arriba + PA} stroke={CARBON} strokeOpacity={0.5} strokeWidth={0.6} strokeDasharray="2 2" />
            <Circle cx={x(i)} cy={M.arriba - 10} r={5.5} fill={CARBON} />
            <SvgText x={x(i)} y={M.arriba - 8} textAnchor="middle" style={{ fontSize: 6, fill: "#ffffff" }}>
              {String(k + 1)}
            </SvgText>
          </G>
        ))}
        {etiquetas.map((t, i) =>
          i % cada === 0 ? (
            <SvgText key={`${t}-${i}`} x={x(i)} y={ALTO - M.abajo + 11} textAnchor="middle" style={{ fontSize: 6.5, fill: "#666666" }}>
              {t}
            </SvgText>
          ) : null,
        )}
      </Svg>
    </View>
  );
}

function TablaPDF({
  columnas,
  filas,
  anchoPrimera = "36%",
  anchos,
}: {
  columnas: string[];
  filas: string[][];
  anchoPrimera?: string;
  /** Anchos de todas las columnas; con esto, todas alineadas a la izquierda. */
  anchos?: string[];
}) {
  const resto = `${(100 - Number.parseFloat(anchoPrimera)) / (columnas.length - 1)}%`;
  const ancho = (i: number) => anchos?.[i] ?? (i === 0 ? anchoPrimera : resto);
  const alinear = (i: number) => (anchos || i === 0 ? "left" : "right");
  return (
    <View>
      <View style={e.filaEncabezado}>
        {columnas.map((col, i) => (
          <Text key={col || i} style={[e.celdaEncabezado, { width: ancho(i), textAlign: alinear(i) }]}>
            {col}
          </Text>
        ))}
      </View>
      {filas.map((f) => (
        <View key={f[0]} style={[e.fila, { paddingVertical: 3.5 }]} wrap={false}>
          {f.map((v, i) => (
            <Text
              key={i}
              style={[e.celda, { fontSize: 8, width: ancho(i), textAlign: alinear(i), paddingRight: alinear(i) === "left" ? 6 : 0 }]}
            >
              {v}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

// Versión PDF de pages/InformePandemia.tsx: mismos textos y cifras.
export function InformePandemiaPDF({ d }: { d: InformePandemia }) {
  const x = derivados(d);
  const a = d.aislamiento;
  const pre = periodo(d, "pre");
  const ps = d.periodos;

  const iAisl = indiceSemana(d.semanas, "2020-03-20");
  const iDisp = indiceSemana(d.semanas, "2020-06-09");
  const iFin2020 = indiceSemana(d.semanas, "2020-12-31");
  const marcasLargas = [CRONOLOGIA.find((ev) => ev.fecha === "2020-05-14")!, ...EVENTOS_POSTERIORES];
  const zoom = d.semanas.filter((s) => s.semana >= "2020-02-03" && s.semana <= "2020-07-27");
  const bolZoom = zoom.filter((s) => s.semana >= "2020-03-23" && s.semana <= "2020-05-04").map((s) => s.boletines);
  const eventosZoom = CRONOLOGIA.filter((ev) => ev.fecha >= "2020-02-03");
  const demora = d.demoraMensual.filter((m) => m.mes <= "2021-12");
  const primerMes = primerMesPorEncima(d);
  const encabezadoPeriodos = ["", ...ps.map((p) => p.etiqueta)];

  return (
    <Document title={`INGcome — ${TITULO_INFORME_PANDEMIA}`}>
      <Page size="A4" style={e.pagina} wrap>
        <View style={e.encabezado}>
          <Text style={e.etiquetaTipo}>Informe de datos · Estudios</Text>
          <Text style={e.titulo}>{TITULO_INFORME_PANDEMIA}</Text>
          <Text style={e.subtitulo}>{SUBTITULO_INFORME_PANDEMIA}</Text>
          <EtiquetaEstudioPDF datosHasta="diciembre de 2022 (período 2019–2022)" />
        </View>

        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>Resumen</Text>
          {resumen(d).map((t) => (
            <Text key={t} style={{ fontSize: 9, color: CARBON, lineHeight: 1.5, marginBottom: 4 }}>
              •  {t}
            </Text>
          ))}
        </View>

        <View style={e.seccion}>
          <LineasPDF
            titulo="1. Cuatro años de sociedades, semana a semana (constituciones publicadas)"
            etiquetas={d.semanas.map((s) => semanaCorta(s.semana))}
            series={[{ nombre: "Constituciones", color: VINO, valores: d.semanas.map((s) => s.publicadas) }]}
            bandas={[
              { desde: iAisl, hasta: iDisp - 1, etiqueta: "Aislamiento" },
              { desde: iDisp, hasta: iFin2020, etiqueta: "Distanciamiento", color: VINO_CLARO },
            ]}
            marcas={marcasLargas.map((ev) => indiceSemana(d.semanas, ev.fecha))}
          />
          {marcasLargas.map((ev, k) => (
            <Text key={ev.fecha} style={nota}>
              {k + 1}. {fechaCorta(ev.fecha)}: {ev.texto} {ev.fuentes.map(c).join("")}
            </Text>
          ))}
          <Text style={[parrafo, { marginTop: 6 }]}>
            Antes de la pandemia se publicaban unas {num(pre.porSemana)} constituciones por semana. El pozo de 2020
            es el único de los cuatro años: ni el retroceso de fase de agosto de 2020 ni la segunda ola de 2021
            dejaron una marca parecida.
          </Text>
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion}>
          <LineasPDF
            titulo="2. Siete semanas en cero (febrero a julio de 2020, por semana)"
            etiquetas={zoom.map((s) => semanaCorta(s.semana))}
            series={[
              { nombre: "Firmadas", color: VINO, valores: zoom.map((s) => s.firmadas) },
              { nombre: "Publicadas", color: GRIS, valores: zoom.map((s) => s.publicadas) },
            ]}
            bandas={[{ desde: indiceSemana(zoom, "2020-03-20"), hasta: indiceSemana(zoom, "2020-06-08"), etiqueta: "Aislamiento" }]}
            marcas={eventosZoom.map((ev) => indiceSemana(zoom, ev.fecha))}
            maxEtiquetas={13}
          />
          <Text style={nota}>
            Mientras tanto, el Boletín Oficial publicó entre {Math.min(...bolZoom)} y {Math.max(...bolZoom)} ediciones
            por semana.
          </Text>
        </View>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>Por qué se frenó: la firma, no el Boletín</Text>
          <Text style={parrafo}>
            Desde 2019, Personas Jurídicas recibe las constituciones en formato digital {c("res3600")}. Pero el
            contrato de una S.A.S. tiene que llevar las firmas certificadas por un escribano, un banco, un juez o
            un funcionario de Personas Jurídicas {c("res420")}. Durante el aislamiento las cuatro vías
            estuvieron cerradas: el Colegio Notarial consideró ilegal abrir las escribanías {c("colegio")} y
            Personas Jurídicas no atendía. Entre el {fechaCorta(a.desde)} y el {fechaCorta(a.hasta)} se firmaron{" "}
            {num(a.firmadas)} constituciones en toda la provincia.
          </Text>
          {eventosZoom.map((ev, k) => (
            <Text key={ev.fecha} style={[parrafo, { marginTop: 3 }]}>
              <Text style={{ fontWeight: 700, color: CARBON }}>
                {k + 1}. {fechaCorta(ev.fecha)}.{" "}
              </Text>
              {ev.texto} {ev.fuentes.map(c).join("")}
            </Text>
          ))}
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion} wrap={false}>
          <Text style={e.tituloSeccion}>3. Las {num(d.coladas.length)} que se colaron</Text>
          <Text style={[parrafo, { marginBottom: 6 }]}>
            Constituciones publicadas entre el {fechaCorta(a.publicadasDesde)} y el {fechaCorta(a.hasta)}.
            {x.coladasFirmadasAntes === d.coladas.length &&
              " Todas se habían firmado antes del aislamiento: eran trámites que ya estaban en curso."}
          </Text>
          <TablaPDF
            columnas={["Sociedad", "Firmada", "Publicada", "Actividad principal"]}
            anchos={["30%", "13%", "13%", "44%"]}
            filas={d.coladas.map((col) => [
              col.nombre,
              col.firmada ? fechaCorta(col.firmada) : "—",
              fechaCorta(col.publicada),
              col.actividad ?? "Sin dato",
            ])}
          />
        </View>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>4. La reapertura del registro</Text>
          <Text style={parrafo}>
            Personas Jurídicas reabrió por partes. El 27/04/2020 volvió solo para balances, cambios de autoridades
            y certificados de vigencia {c("res750")}. Las constituciones recién se pudieron presentar desde el
            14/05/2020 {c("res875")}
            {c("prensa875")}: esa semana se publicaron {num(x.semana11Mayo)} y la siguiente {num(x.semana18Mayo)}.
          </Text>
          <Text style={[parrafo, { marginTop: 4 }]}>
            Una cautela: en esos mismos días se habilitaron las profesiones liberales {c("profesiones")} y el
            comercio en general {c("da766")}. Ninguna de esas normas nombra a los escribanos, y no encontramos una
            norma de Mendoza que fije cuándo volvieron a atender. La recuperación coincide con la reapertura del
            registro, pero los datos no permiten atribuírsela solo a ella.
          </Text>
          <LineasPDF
            titulo="Días entre la firma y la publicación (mediana de cada mes), 2019–2021"
            etiquetas={demora.map((m) => mesCorto(m.mes))}
            series={[{ nombre: "Días", color: VINO, valores: demora.map((m) => m.dias) }]}
            maxEtiquetas={12}
          />
          <Text style={nota}>
            En abril y mayo de 2020 se publicaron los pocos trámites que habían quedado pendientes de marzo: de ahí
            el salto.
          </Text>
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion}>
          <GraficoLineaPDF
            titulo="5. El rebote: constituciones publicadas por mes"
            maximoY={Math.ceil(Math.max(...d.meses.map((m) => m.constituciones)) / 40) * 40}
            formatearValor={num}
            etiquetas={["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]}
            series={[2019, 2020, 2021, 2022].map((y, k) => ({
              nombre: String(y),
              color: [GRIS, VINO, VINO_CLARO, CARBON_SUAVE][k]!,
              valores: Array.from(
                { length: 12 },
                (_, m) => d.meses.find((r) => r.mes === `${y}-${String(m + 1).padStart(2, "0")}`)?.constituciones ?? 0,
              ),
            }))}
          />
          <Text style={parrafo}>
            Las sociedades que no se crearon en abril no se perdieron: se crearon después.
            {primerMes && ` Desde ${mesLargo(primerMes)}, cada mes de 2020 superó al mismo mes de 2019.`}
            {x.a19 && x.a20
              ? ` El año cerró con ${num(x.a20.total)} constituciones, ${pct(Math.abs(x.variacion2020))} ${x.variacion2020 < 0 ? "menos" : "más"} que 2019.`
              : ""}
            {x.a21 && x.a22
              ? ` 2021 (${num(x.a21.total)}) y 2022 (${num(x.a22.total)}) quedaron en un nivel más alto que antes de la pandemia.`
              : ""}
          </Text>
          {x.a20 && (
            <Text style={nota}>
              Control externo: la base cuenta {num(x.a20.sas)} S.A.S. constituidas en Mendoza en 2020. Un relevamiento
              del Estudio Pérez Hualde, citado por iProfesional, cuenta 1.524 {c("iprofesional")}.
            </Text>
          )}
        </View>
        <View style={e.seccion} wrap={false}>
          <GraficoBarrasPDF
            titulo="¿Hubo apuro antes del cierre? Firmas entre el 2 y el 15 de marzo"
            datos={d.primeraQuincenaMarzo.map((m) => ({ etiqueta: String(m.anio), valor: m.firmas }))}
          />
          <Text style={parrafo}>
            Probablemente no. 2020 tuvo más firmas que 2019 y 2021, pero la serie crece año a año y el 1 de marzo de
            2020 había entrado en vigencia el nuevo régimen de S.A.S. {c("res420")}.
          </Text>
        </View>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>¿Y en otros lugares?</Text>
          <Text style={parrafo}>
            No hay estadísticas públicas mensuales para todo el país. En la Ciudad de Buenos Aires las S.A.S.
            inscriptas pasaron de 493 en enero de 2020 a 37 en abril y 28 en junio {c("iprofesional")}, sin rebote
            en junio. La comparación no es directa: ese año la Inspección General de Justicia endureció los
            requisitos para las S.A.S. y dejó de aceptar la firma electrónica {c("igj")}.
          </Text>
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>6. Antes, durante y después</Text>
          <Text style={[parrafo, { marginBottom: 6 }]}>
            Por fecha de publicación. Antes: {ps[0]!.detalle}. Aislamiento: {ps[1]!.detalle} (pocos casos, sus
            porcentajes son orientativos). Distanciamiento: {ps[2]!.detalle}. Después: {ps[3]!.detalle}.
          </Text>
          <TablaPDF
            columnas={encabezadoPeriodos}
            filas={[
              ["Constituciones", ...ps.map((p) => num(p.constituciones))],
              ["Por semana", ...ps.map((p) => dec(p.porSemana))],
              ["S.A.S.", ...ps.map((p) => pct(p.tipos.sas))],
              ["S.R.L.", ...ps.map((p) => pct(p.tipos.srl))],
              ["S.A.", ...ps.map((p) => pct(p.tipos.sa))],
              ["Socios y autoridades por sociedad", ...ps.map((p) => (p.miembrosPorConstitucion === null ? "—" : dec(p.miembrosPorConstitucion)))],
              ["Personas que fundan por primera vez", ...ps.map((p) => (p.debutantes === null ? "—" : pct(p.debutantes)))],
            ]}
          />
          <Text style={[parrafo, { marginTop: 6 }]}>
            El perfil de las sociedades casi no cambió. La pandemia cambió cuántas sociedades se crearon y cuándo, no
            qué tipo de sociedades.
          </Text>
        </View>
        <View style={e.seccion}>
          <Text style={{ fontSize: 10, fontWeight: 700, color: CARBON, marginBottom: 4 }}>
            Actividades más frecuentes (% de las sociedades con actividad registrada en ARCA)
          </Text>
          <TablaPDF
            columnas={encabezadoPeriodos}
            anchoPrimera="44%"
            filas={d.actividades.map((ac) => [ac.grupo, ...ps.map((p) => pct(ac.porPeriodo[p.clave] ?? 0, 1))])}
          />
        </View>
        <View style={e.seccion} wrap={false}>
          <Text style={{ fontSize: 10, fontWeight: 700, color: CARBON, marginBottom: 4 }}>
            Departamentos (% de las sociedades con domicilio identificado)
          </Text>
          <TablaPDF
            columnas={encabezadoPeriodos}
            filas={d.departamentos.slice(0, 8).map((dp) => [dp.departamento, ...ps.map((p) => pct(dp.porPeriodo[p.clave] ?? 0, 1))])}
          />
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
        </View>
        <FuenteDatosPDF />
        <Pie />
      </Page>
    </Document>
  );
}
