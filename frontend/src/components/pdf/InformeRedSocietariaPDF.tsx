import { Document, Page, Text, View } from "@react-pdf/renderer";
import { fecha, hoyISO } from "../../lib/format";
import {
  apretones,
  dec,
  ETIQUETAS_TAMANO_ISLA,
  fechaActualizacion,
  fmtCentralidad,
  fmtPuente,
  GLOSARIO,
  METODOLOGIA,
  mesTexto,
  num,
  pct,
  resumen,
  SUBTITULO_INFORME_RED,
  TITULO_INFORME_RED,
} from "../../lib/informeRedTextos";
import type { FilaSociedadRed, InformeRed } from "../../lib/informesApi";
import { FuenteDatosPDF } from "./FuenteDatosPDF";
import { GraficoBarrasPDF } from "./GraficoBarrasPDF";
import { GraficoLineaPDF } from "./GraficoLineaPDF";
import { estilosPDF as e, CARBON, VINO } from "./estilosPDF";

const VINO_CLARO = "#c48b94";
const CARBON_SUAVE = "#4b5259";
const parrafo = { fontSize: 9, color: "#444444", lineHeight: 1.5 } as const;
const nota = { fontSize: 8, color: "#999999", lineHeight: 1.4, marginTop: 4 } as const;

function Pie() {
  return (
    <View style={e.piePagina} fixed>
      <Text>INGcome Consultora — ingcome.com.ar</Text>
      <Text>Generado el {fecha(hoyISO())}</Text>
    </View>
  );
}

// Versión PDF de pages/InformeRedSocietaria.tsx, con los mismos textos
// (lib/informeRedTextos.ts) y los datos del momento de la descarga.
export function InformeRedSocietariaPDF({ d }: { d: InformeRed }) {
  const c = d.cifras;
  const crec = d.crecimientoIslaMayor;
  const totalCrec = crec.acrecion + crec.fusion;
  const conc = d.concentracionPorAnio;

  const cifras = [
    ["Sociedades en la red", num(c.sociedades)],
    ["Personas en la red", num(c.personas)],
    ["Vínculos", num(c.vinculos)],
    ["Islas", num(c.islas)],
    ["Isla mayor", `${num(c.islaMayor)} (${pct(100 * c.porcentajeIslaMayor)} de la red)`],
    ["Apretones de manos en la isla mayor", `${num(apretones(c.distanciaPromedio))} en promedio, ${num(apretones(c.diametro))} como máximo`],
    ["Personas en 2 sociedades o más", num(c.personasEnVariasSociedades)],
    ["Comunidades en la isla mayor", num(c.comunidadesEnIslaMayor)],
  ];

  return (
    <Document title={`INGcome — ${TITULO_INFORME_RED}`}>
      <Page size="A4" style={e.pagina} wrap>
        <View style={e.encabezado}>
          <Text style={e.etiquetaTipo}>Informe en vivo · Análisis de redes</Text>
          <Text style={e.titulo}>{TITULO_INFORME_RED}</Text>
          <Text style={e.subtitulo}>{SUBTITULO_INFORME_RED}</Text>
          <Text style={{ fontSize: 8.5, color: VINO, marginTop: 6 }}>
            Datos al {fechaActualizacion(d.actualizadoEl)}. La versión actualizada, en
            ingcome.com.ar/informes/red-societaria
          </Text>
        </View>

        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>Resumen</Text>
          {resumen(d).map((t) => (
            <Text key={t} style={{ fontSize: 9, color: CARBON, lineHeight: 1.5, marginBottom: 4 }}>
              •  {t}
            </Text>
          ))}
        </View>

        <View style={e.seccion} wrap={false}>
          <Text style={e.tituloSeccion}>La red en cifras</Text>
          {cifras.map(([k, v]) => (
            <View key={k} style={e.fila}>
              <Text style={[e.celda, { width: "55%" }]}>{k}</Text>
              <Text style={[e.celda, { width: "45%" }]}>{v}</Text>
            </View>
          ))}
        </View>

        <View style={e.seccion} wrap={false}>
          <GraficoBarrasPDF
            titulo="1. Un archipiélago: islas según cuántas personas y sociedades reúnen"
            datos={d.tamanosIslas.map((t) => ({
              etiqueta: ETIQUETAS_TAMANO_ISLA[t.rango] ?? t.rango,
              valor: t.islas,
            }))}
          />
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion} wrap={false}>
          <GraficoLineaPDF
            titulo="2. Cómo se formó la isla mayor"
            etiquetas={d.islaMayorPorAnio.map((a) => String(a.anio))}
            formatearValor={num}
            series={[
              { nombre: "Tamaño de la isla en ese momento", color: VINO, valores: d.islaMayorPorAnio.map((a) => a.tamano) },
              {
                nombre: "Sus miembros que ya existían, en otras islas",
                color: VINO_CLARO,
                valores: d.islaMayorPorAnio.map((a) => a.nodosQueYaExistian),
              },
            ]}
          />
          <Text style={nota}>
            La isla más grande de hoy, al cierre de cada año: su tamaño en ese momento (línea oscura)
            y cuántos de sus miembros ya existían, todavía sueltos en otras islas (línea clara).
          </Text>
          {totalCrec > 0 && (
            <Text style={[parrafo, { marginTop: 6 }]}>
              La isla no creció sumando sociedades de a una, sino absorbiendo islas enteras:{" "}
              {pct((100 * crec.fusion) / totalCrec, 0)} de su crecimiento fue por fusión con islas que
              ya existían y {pct((100 * crec.acrecion) / totalCrec, 0)} por acreción (sociedades nuevas
              que se le sumaron).
            </Text>
          )}
        </View>

        <View style={e.seccion} wrap={false}>
          <Text style={e.tituloSeccion}>3. Las islas más grandes</Text>
          <View style={e.filaEncabezado}>
            <Text style={[e.celdaEncabezado, { width: "6%" }]}>#</Text>
            <Text style={[e.celdaEncabezado, { width: "52%" }]}>Isla de…</Text>
            <Text style={[e.celdaEncabezado, { width: "11%", textAlign: "right", paddingRight: 8 }]}>Nodos</Text>
            <Text style={[e.celdaEncabezado, { width: "18%" }]}>Desde</Text>
            <Text style={[e.celdaEncabezado, { width: "13%" }]}>Por fusión</Text>
          </View>
          {d.islasGrandes.map((i) => {
            const total = i.acrecion + i.fusion;
            return (
              <View key={i.puesto} style={e.fila}>
                <Text style={[e.celda, { width: "6%" }]}>{i.puesto}</Text>
                <Text style={[e.celda, { width: "52%", paddingRight: 6 }]}>{i.nombre}</Text>
                <Text style={[e.celda, { width: "11%", textAlign: "right", paddingRight: 8 }]}>{num(i.nodos)}</Text>
                <Text style={[e.celda, { width: "18%" }]}>{mesTexto(i.desde)}</Text>
                <Text style={[e.celda, { width: "13%" }]}>{total > 0 ? pct((100 * i.fusion) / total, 0) : "—"}</Text>
              </View>
            );
          })}
          <Text style={nota}>Cada isla se nombra por su sociedad con más vínculos.</Text>
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion} wrap={false}>
          <GraficoLineaPDF
            titulo="4. De las personas que suman una sociedad cada año, qué parte ya tenía otra"
            etiquetas={conc.slice(1).map((p) => String(p.anio))}
            formatearValor={(v) => pct(v, 0)}
            datos={conc.slice(1).map((p) => ({
              etiqueta: String(p.anio),
              valor: p.debutantes + p.repetidores ? (100 * p.repetidores) / (p.debutantes + p.repetidores) : 0,
            }))}
          />
        </View>
        <View style={e.seccion} wrap={false}>
          <GraficoLineaPDF
            titulo="Personas con varias sociedades"
            etiquetas={conc.map((p) => String(p.anio))}
            formatearValor={(v) => pct(v)}
            series={[
              { nombre: "2 o más", color: VINO, valores: conc.map((p) => p.porcentaje2oMas) },
              { nombre: "3 o más", color: VINO_CLARO, valores: conc.map((p) => p.porcentaje3oMas) },
              { nombre: "6 o más", color: CARBON_SUAVE, valores: conc.map((p) => p.porcentaje6oMas) },
            ]}
          />
          <Text style={nota}>
            Porcentaje de todas las personas de la red con 2, 3 o 6 sociedades o más, acumulado al
            cierre de cada año. El primer gráfico arranca en {conc[1]?.anio ?? ""}: en {conc[0]?.anio ?? ""}, el primer año
            de la base, todos figuran como primera sociedad porque no hay historia previa. Las
            sociedades nuevas tienen en promedio{" "}
            {conc.at(-1)?.miembrosPorConstitucion ? dec(conc.at(-1)!.miembrosPorConstitucion!) : "—"} socios
            y autoridades.
          </Text>
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>5. Las sociedades más conectadas</Text>
          <RankingPDF titulo="Más vínculos (socios y autoridades distintos)" filas={d.rankings.masVinculos} formato={num} />
          <RankingPDF
            titulo="Puentes (parte de los caminos más cortos de la red que pasa por ella)"
            filas={d.rankings.puentes}
            formato={fmtPuente}
          />
          <RankingPDF
            titulo="Más centrales (PageRank, veces el promedio)"
            filas={d.rankings.centrales}
            formato={(v) => fmtCentralidad(v, d)}
          />
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>6. Comunidades: los grupos dentro de las islas</Text>
          <Text style={parrafo}>
            La isla mayor se divide en {num(c.comunidadesEnIslaMayor)} comunidades: grupos mucho más
            conectados entre sí que con el resto. Las {d.comunidadesMayores.length} más grandes de la
            red, con las actividades (CLAE) más frecuentes entre sus sociedades:
          </Text>
          {d.comunidadesMayores.map((com, k) => (
            <View key={k} style={{ marginTop: 8 }} wrap={false}>
              <Text style={{ fontSize: 9.5, fontWeight: 700, color: CARBON }}>
                Comunidad {k + 1}
                {com.sociedadReferencia ? ` · en torno a ${com.sociedadReferencia.nombre}` : ""}
              </Text>
              <Text style={{ fontSize: 8.5, color: "#777777" }}>
                {num(com.sociedades)} sociedades y {num(com.personas)} personas
              </Text>
              {com.actividades.map((a) => (
                <Text key={a.nombre} style={{ fontSize: 8.5, color: "#444444" }}>
                  •  {a.nombre} ({num(a.sociedades)} de {num(com.sociedadesConActividad)} con actividad registrada)
                </Text>
              ))}
            </View>
          ))}
          <Text style={nota}>
            Ninguna comunidad está dominada por un solo rubro: lo que las une son las personas, no la
            actividad.
          </Text>
        </View>

        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>Glosario</Text>
          {GLOSARIO.map((g) => (
            <Text key={g.termino} style={[parrafo, { marginBottom: 3 }]}>
              <Text style={{ fontWeight: 700, color: CARBON }}>{g.termino}. </Text>
              {g.definicion}
            </Text>
          ))}
        </View>
        <Pie />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>Metodología y límites</Text>
          {METODOLOGIA.map((m) => (
            <Text key={m.titulo} style={[parrafo, { marginBottom: 4 }]}>
              <Text style={{ fontWeight: 700, color: CARBON }}>{m.titulo} </Text>
              {m.texto}
            </Text>
          ))}
          <Text style={[parrafo, { marginTop: 4 }]}>
            Por qué la red tiene esta forma lo explica el estudio "El mapa oculto de las sociedades
            mendocinas" (análisis al 31/07/2026), en ingcome.com.ar/informes/analisis-redes.
          </Text>
        </View>
        <FuenteDatosPDF />
        <Pie />
      </Page>
    </Document>
  );
}

function RankingPDF({
  titulo,
  filas,
  formato,
}: {
  titulo: string;
  filas: FilaSociedadRed[];
  formato: (v: number) => string;
}) {
  return (
    <View style={{ marginBottom: 10 }} wrap={false}>
      <Text style={{ fontSize: 9.5, fontWeight: 700, color: CARBON, marginBottom: 3 }}>{titulo}</Text>
      {/* Filas más compactas que e.fila: los tres rankings entran en una hoja. */}
      {filas.map((f, i) => (
        <View
          key={f.sociedadId}
          style={{ flexDirection: "row", paddingVertical: 2.5, borderBottomWidth: 0.5, borderBottomColor: "#eeeeee" }}
        >
          <Text style={{ width: "6%", fontSize: 8.5, color: "#999999" }}>{i + 1}</Text>
          <Text style={{ width: "79%", fontSize: 8.5, color: CARBON }}>{f.nombre}</Text>
          <Text style={{ width: "15%", fontSize: 8.5, color: VINO, textAlign: "right" }}>{formato(f.valor)}</Text>
        </View>
      ))}
    </View>
  );
}
