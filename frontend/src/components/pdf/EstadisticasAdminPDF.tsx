import { Document, Page, Text, View } from "@react-pdf/renderer";
import type {
  EstadisticasAdmin,
  EvolucionAdmin,
  FilaRankingRed,
  GastoAnthropic,
  MetricasRedAdmin,
  UsoAdmin,
} from "../../lib/adminApi";
import { fecha } from "../../lib/format";
import { ETIQUETAS_TIPO, ETIQUETAS_TIPO_DESCARGA } from "../../lib/etiquetasUso";
import { etiquetaCorta, MESES, recortar } from "../../lib/evolucionFormato";
import { CARBON, estilosPDF as e, HUMO, VINO } from "./estilosPDF";
import { SerieTemporalPDF, TablaPDF } from "./SerieTemporalPDF";

// Foto de la pestaña "Estadísticas de la página" del admin: mismas cifras y
// gráficos, con la evolución en el rango y la agrupación elegidos en pantalla.
// Uso interno: los rankings de la red nombran personas.

const VINO_CLARO = "#c48b94";
const GRIS = "#bfbfbf";
const COLORES_CUBETAS = ["#ead7da", "#c48b94", "#8a2433", "#3d0c14"];
const COLORES_ISLAS = [
  "#691824",
  "#d1495b",
  "#edae49",
  "#66a182",
  "#00798c",
  "#2e4057",
  "#8d6a9f",
  "#a0522d",
  "#9e9e9e",
];
const ORDEN_GRADOS = ["1", "2", "3-4", "5-9", "10+"];

const nota = {
  fontSize: 7.5,
  color: "#888888",
  lineHeight: 1.4,
  marginTop: 4,
} as const;

const num = (n: number | null | undefined) =>
  n == null ? "—" : n.toLocaleString("es-AR");
const dec = (n: number, d = 1) =>
  n.toLocaleString("es-AR", {
    maximumFractionDigits: d,
    minimumFractionDigits: d,
  });
const pct = (v: number) =>
  `${v.toLocaleString("es-AR", { maximumFractionDigits: 1 })} %`;
const usd = (n: number | undefined) =>
  n === undefined
    ? "sin datos"
    : `US$ ${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Mendoza",
    dateStyle: "short",
    timeStyle: "short",
  });

function Pie({ generado }: { generado: string }) {
  return (
    <View style={e.piePagina} fixed>
      <Text>
        INGcome — Panel admin · Uso interno, contiene datos personales
      </Text>
      <Text
        render={({ pageNumber, totalPages }) =>
          `${fechaHora(generado)} · ${pageNumber}/${totalPages}`
        }
      />
    </View>
  );
}

function Tarjetas({
  titulo,
  items,
}: {
  titulo: string;
  items: [string, string][];
}) {
  return (
    <View style={e.seccion} wrap={false}>
      <Text style={e.tituloSeccion}>{titulo}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {items.map(([etiqueta, valor]) => (
          <View
            key={etiqueta}
            style={{
              width: "32.3%",
              backgroundColor: HUMO,
              borderRadius: 6,
              padding: 8,
            }}
          >
            <Text
              style={{
                fontSize: 6.5,
                color: "#777777",
                textTransform: "uppercase",
                letterSpacing: 0.6,
              }}
            >
              {etiqueta}
            </Text>
            <Text
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: VINO,
                marginTop: 4,
              }}
            >
              {valor}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Ranking({
  titulo,
  explicacion,
  filas,
  formato,
}: {
  titulo: string;
  explicacion: string;
  filas: FilaRankingRed[] | undefined;
  formato: (v: number) => string;
}) {
  return (
    <View style={{ marginTop: 12 }} wrap={false}>
      <Text style={{ fontSize: 10, fontWeight: 700, color: CARBON }}>
        {titulo}
      </Text>
      <Text style={[nota, { marginBottom: 4 }]}>{explicacion}</Text>
      {filas && filas.length > 0 ? (
        <TablaPDF
          columnas={["#", "Nombre", "Valor"]}
          anchos={["6%", "74%", "20%"]}
          filas={filas.map((f, i) => [
            String(i + 1),
            f.nombre,
            formato(f.valor),
          ])}
        />
      ) : (
        <Text style={nota}>Sin datos.</Text>
      )}
    </View>
  );
}

export function EstadisticasAdminPDF({
  est,
  gasto,
  red,
  evolucion,
  uso,
  generado,
}: {
  est: EstadisticasAdmin;
  gasto: GastoAnthropic | null;
  red: MetricasRedAdmin | null;
  evolucion: EvolucionAdmin | null;
  uso?: UsoAdmin | null;
  /** Momento de la foto (ISO). */
  generado: string;
}) {
  const b = est.baseDeDatos;
  const u = est.ultimosDatosCargados;
  const us = est.usuarios;
  const g = red?.globales ?? null;
  const vecesPromedio = (v: number) => (g ? `${dec(v * g.nodos)}×` : "—");
  const intermediacion = (v: number) =>
    `${(v * 100).toLocaleString("es-AR", { maximumFractionDigits: 3, minimumFractionDigits: 3 })} %`;

  return (
    <Document title="INGcome — Estadísticas del panel admin">
      <Page size="A4" style={e.pagina} wrap>
        <View style={e.encabezado}>
          <Text style={e.etiquetaTipo}>Panel admin · Uso interno</Text>
          <Text style={e.titulo}>Estadísticas de la página</Text>
          <Text style={e.subtitulo}>
            Estado al {fechaHora(generado)} (hora de Mendoza)
          </Text>
        </View>

        <Tarjetas
          titulo="Base de datos"
          items={[
            ["Sociedades", num(b.sociedades)],
            ["Personas", num(b.personas)],
            ["Relaciones", num(b.relaciones)],
            ["Personas físicas ocultas", num(b.personasOcultas)],
            ["Sociedades ocultas", num(b.sociedadesOcultas)],
            ["Boletines extraídos", num(b.boletinesExtraidos)],
            ["Emails en la base", num(b.emailsEnBase)],
          ]}
        />
        <Tarjetas
          titulo="Últimos datos cargados"
          items={[
            ["Fecha del último boletín", fecha(u.fecha)],
            ["Sociedades nuevas", num(u.sociedadesNuevas)],
            ["Personas físicas nuevas", num(u.personasNuevas)],
            ["Sociedades actualizadas", num(u.sociedadesActualizadas)],
            ["Personas actualizadas", num(u.personasActualizadas)],
          ]}
        />
        <Tarjetas
          titulo="Gasto API (Anthropic)"
          items={[
            ["Gasto total", usd(gasto?.total)],
            ["Últimos 30 días", usd(gasto?.ultimos30Dias)],
            ["Hoy", usd(gasto?.hoy)],
            ["Media diaria", usd(gasto?.mediaDiaria)],
            ["Media mensual", usd(gasto?.mediaMensual)],
          ]}
        />
        <Tarjetas
          titulo="Usuarios"
          items={[
            ["Usuarios registrados", num(us.registrados)],
            ["Leads", num(us.leads)],
            ["Búsquedas", num(us.busquedas)],
            ["Descargas", num(us.descargas)],
            ["Notificaciones activas", num(us.notificacionesActivas)],
            ["Cuentas eliminadas (total / 30 días)", `${num(us.cuentasEliminadas)} / ${num(us.cuentasEliminadas30d)}`],
          ]}
        />
        <Pie generado={generado} />
      </Page>

      <Page size="A4" style={e.pagina} wrap>
        {g ? (
          <>
            <Tarjetas
              titulo="Red societaria"
              items={[
                ["Personas en la red", num(g.personas)],
                ["Sociedades en la red", num(g.sociedades)],
                ["Vínculos únicos", num(g.aristas)],
                ["Islas (componentes)", num(g.componentes)],
                [
                  "Isla gigante",
                  `${num(g.islaGigante.nodos)} (${pct(g.islaGigante.porcentaje * 100)})`,
                ],
                [
                  "Distancia promedio (isla gigante)",
                  `${dec(g.distanciaPromedio)} saltos`,
                ],
                ["Diámetro de la isla gigante", `${num(g.diametro)} saltos`],
                [
                  "Personas en 2 o más sociedades",
                  num(g.personasEnVariasSociedades),
                ],
                [
                  "Comunidades en la isla gigante",
                  num(g.comunidadesEnIslaGigante),
                ],
                ["Núcleo k máximo", num(g.kcoreMaximo)],
              ]}
            />
            {red?.calculadoEl && (
              <Text style={nota}>
                Métricas calculadas el {fechaHora(red.calculadoEl)}.
              </Text>
            )}

            <View
              style={{ flexDirection: "row", gap: 16, marginTop: 14 }}
              wrap={false}
            >
              <View style={{ width: "50%" }}>
                <Text
                  style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}
                >
                  ¿En cuántas sociedades participa cada persona?
                </Text>
                <TablaPDF
                  columnas={["Sociedades", "Personas", "%"]}
                  anchoPrimera="40%"
                  filas={ORDEN_GRADOS.filter(
                    (k) => g.distribucionGradoPersonas[k] !== undefined,
                  ).map((k) => {
                    const v = g.distribucionGradoPersonas[k]!;
                    return [k, num(v), pct((100 * v) / g.personas)];
                  })}
                />
              </View>
              <View style={{ width: "50%" }}>
                <Text
                  style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}
                >
                  Las islas más grandes
                </Text>
                <Text style={{ fontSize: 8.5, lineHeight: 1.5 }}>
                  {g.componentesMayores.map(num).join(" · ")}
                </Text>
                <Text style={nota}>
                  La red no incluye escribanos ni socios jurídicos sin resolver,
                  y solo cuenta entidades visibles. Un “salto” es pasar de una
                  persona a una sociedad o viceversa.
                </Text>
              </View>
            </View>

            <Ranking
              titulo="Personas en más sociedades"
              explicacion="Grado: sociedades distintas en las que la persona es o fue socia o autoridad."
              filas={red?.rankings.personasPorGrado}
              formato={num}
            />
            <Ranking
              titulo="Personas puente"
              explicacion="Intermediación: porcentaje de los caminos más cortos de la red que pasan por la persona."
              filas={red?.rankings.personasPorIntermediacion}
              formato={intermediacion}
            />
            <Ranking
              titulo="Sociedades con más vínculos"
              explicacion="Grado: personas y sociedades distintas vinculadas."
              filas={red?.rankings.sociedadesPorGrado}
              formato={num}
            />
            <Ranking
              titulo="Sociedades puente"
              explicacion="Intermediación: porcentaje de los caminos más cortos de la red que pasan por la sociedad."
              filas={red?.rankings.sociedadesPorIntermediacion}
              formato={intermediacion}
            />
            <Ranking
              titulo="Sociedades más centrales (PageRank)"
              explicacion="Importancia según con quién está conectada, en veces el promedio de la red."
              filas={red?.rankings.sociedadesPorPagerank}
              formato={vecesPromedio}
            />
          </>
        ) : (
          <View style={e.seccion}>
            <Text style={e.tituloSeccion}>Red societaria</Text>
            <Text style={e.vacio}>
              Las métricas de la red todavía no se calcularon.
            </Text>
          </View>
        )}
        <Pie generado={generado} />
      </Page>

      {evolucion && <PaginasEvolucion d={evolucion} generado={generado} />}
      {uso && <PaginaUso d={uso} generado={generado} />}
    </Document>
  );
}

function PaginasEvolucion({
  d,
  generado,
}: {
  d: EvolucionAdmin;
  generado: string;
}) {
  const puntos = d.puntos;
  const etiquetas = puntos.map((p) => etiquetaCorta(p.periodo, d.granularidad));
  const sinBoletines = puntos.filter((p) => p.boletines === 0).length;
  const islas = d.islas;
  const mayor = islas?.seguidas[0];
  const ultimo = puntos.length - 1;
  const agrupado = {
    semana: "semana",
    mes: "mes",
    trimestre: "trimestre",
    anio: "año",
  }[d.granularidad];
  const mesTexto = (m: string) => {
    const [a, mm] = m.split("-");
    return `${MESES[Number(mm) - 1]} ${a}`;
  };
  const totalDistribucion = (p: (typeof puntos)[number]) =>
    p.distribucion["1"] +
    p.distribucion["2"] +
    p.distribucion["3-5"] +
    p.distribucion["6+"];

  return (
    <>
      <Page size="A4" style={e.pagina} wrap>
        <View style={e.seccion}>
          <Text style={e.tituloSeccion}>Evolución</Text>
          <Text style={nota}>
            Del {fecha(d.desde)} al {fecha(d.hasta)}, por {agrupado} ·{" "}
            {puntos.length} períodos (el rango y la agrupación elegidos en
            pantalla).
          </Text>

          <SerieTemporalPDF
            titulo="Actos publicados en el boletín"
            etiquetas={etiquetas}
            modo="barras"
            series={[
              {
                nombre: "Constituciones",
                color: VINO,
                valores: puntos.map((p) => p.constituciones),
              },
              {
                nombre: "Otros actos",
                color: VINO_CLARO,
                valores: puntos.map((p) => p.otrosActos),
              },
            ]}
          />
          {sinBoletines > 0 && (
            <Text style={nota}>
              {sinBoletines} {sinBoletines === 1 ? "período" : "períodos"} sin
              boletines cargados (barra vacía = falta cargar, no "no hubo").
            </Text>
          )}

          <SerieTemporalPDF
            titulo="Constituciones por boletín (promedio por edición)"
            etiquetas={etiquetas}
            formatearValor={(v) => dec(v)}
            series={[
              {
                nombre: "Por boletín",
                color: VINO,
                valores: puntos.map((p) =>
                  p.boletines ? p.constituciones / p.boletines : null,
                ),
              },
            ]}
          />

          <SerieTemporalPDF
            titulo="¿Quiénes fundan? Debutantes y repetidores (% de las personas del período)"
            etiquetas={etiquetas}
            modo="barras"
            formatearValor={(v) => `${Math.round(v)} %`}
            series={[
              {
                nombre: "Primera sociedad",
                color: VINO_CLARO,
                clave: "personasDebutantes" as const,
              },
              {
                nombre: "Ya tenían otra",
                color: VINO,
                clave: "personasRepetidoras" as const,
              },
            ].map((s) => ({
              nombre: s.nombre,
              color: s.color,
              valores: puntos.map((p) => {
                const total = p.personasDebutantes + p.personasRepetidoras;
                return total ? (100 * p[s.clave]) / total : null;
              }),
            }))}
          />
          {d.primerBoletin && (
            <Text style={nota}>
              La base arranca el {fecha(d.primerBoletin)}: en el primer tramo
              casi todos figuran como debutantes porque no hay historia previa.
            </Text>
          )}
        </View>
        <SerieTemporalPDF
          titulo="Personas con varias sociedades (% de todas las personas, acumulado)"
          etiquetas={etiquetas}
          formatearValor={pct}
          series={[
            {
              nombre: "2 o más",
              color: COLORES_CUBETAS[1]!,
              desde: ["2", "3-5", "6+"] as const,
            },
            {
              nombre: "3 o más",
              color: COLORES_CUBETAS[2]!,
              desde: ["3-5", "6+"] as const,
            },
            {
              nombre: "6 o más",
              color: COLORES_CUBETAS[3]!,
              desde: ["6+"] as const,
            },
          ].map((s) => ({
            nombre: s.nombre,
            color: s.color,
            valores: puntos.map((p) => {
              const total = totalDistribucion(p);
              return total
                ? (100 *
                    s.desde.reduce((acc, c) => acc + p.distribucion[c], 0)) /
                    total
                : null;
            }),
          }))}
        />

        <SerieTemporalPDF
          titulo="Miembros por sociedad constituida (promedio)"
          etiquetas={etiquetas}
          formatearValor={(v) => dec(v)}
          series={[
            {
              nombre: "Promedio",
              color: VINO,
              valores: puntos.map((p) => p.miembrosPorConstitucion),
            },
          ]}
        />

        <SerieTemporalPDF
          titulo="Datos ocultos por fecha de baja"
          etiquetas={etiquetas}
          modo="barras"
          series={[
            {
              nombre: "Personas",
              color: VINO,
              valores: puntos.map((p) => p.ocultadasPersonas),
            },
            {
              nombre: "Sociedades",
              color: GRIS,
              valores: puntos.map((p) => p.ocultadasSociedades),
            },
          ]}
        />
        <Text style={nota}>
          {puntos.every(
            (p) => p.ocultadasPersonas + p.ocultadasSociedades === 0,
          ) && "Ninguna baja registrada en este rango. "}
          {d.ocultasSinFecha.personas + d.ocultasSinFecha.sociedades > 0 &&
            `Sin fecha registrada: ${num(d.ocultasSinFecha.personas)} personas y ${num(d.ocultasSinFecha.sociedades)} sociedades (bajas anteriores al registro).`}
        </Text>

        {islas && (
          <View style={e.seccion}>
            <Text style={e.tituloSeccion}>Islas de la red</Text>
            <Text style={nota}>
              Grupos de personas y sociedades conectadas entre sí. La red se
              reconstruye en el orden en que se publicó cada vínculo; como la
              base no registra salidas de socios, las islas solo crecen o se
              fusionan. Fotos mensuales.
            </Text>

            {mayor && (
              <SerieTemporalPDF
                titulo="Cómo se formó la isla mayor"
                etiquetas={etiquetas}
                series={[
                  {
                    nombre: "La isla en ese momento",
                    color: VINO,
                    valores: mayor.serie.map((v) => v.mayor),
                  },
                  {
                    nombre: "Sus nodos que ya existían",
                    color: VINO_CLARO,
                    valores: mayor.serie.map((v) => v.nodos),
                  },
                ]}
              />
            )}
            {mayor && ultimo >= 0 && (
              <Text style={nota}>
                Hoy: {num(mayor.nodos)} nodos. Creció{" "}
                {pct(
                  (100 * (mayor.serie[ultimo]!.fusion || 0)) /
                    Math.max(1, mayor.serie[ultimo]!.mayor - 1),
                )}{" "}
                por fusión con otras islas y el resto por acreción (al cierre
                del rango).
              </Text>
            )}

            <SerieTemporalPDF
              titulo="Peso de la isla mayor en la red (% de todos los nodos)"
              etiquetas={etiquetas}
              formatearValor={pct}
              series={[
                {
                  nombre: "% en la isla mayor",
                  color: VINO,
                  valores: islas.red.map((r) =>
                    r.nodos ? (100 * r.islaMayor) / r.nodos : null,
                  ),
                },
              ]}
            />

            <SerieTemporalPDF
              titulo="Islas de 10 nodos o más"
              etiquetas={etiquetas}
              series={[
                {
                  nombre: "Islas de 10+ nodos",
                  color: VINO,
                  valores: islas.red.map((r) => r.islas10),
                },
              ]}
            />

            <SerieTemporalPDF
              titulo="Las islas siguientes (2.ª a 10.ª de hoy)"
              etiquetas={etiquetas}
              series={islas.seguidas.slice(1).map((isla, k) => ({
                nombre: `${isla.rango + 1}. ${recortar(isla.nombre, 22)}`,
                color: COLORES_ISLAS[k % COLORES_ISLAS.length]!,
                valores: isla.serie.map((v) => (v.mayor ? v.mayor : null)),
              }))}
            />

            {ultimo >= 0 && (
              <View style={e.seccion} wrap={false}>
                <Text style={{ fontSize: 10, fontWeight: 700 }}>
                  Las 10 islas más grandes de hoy
                </Text>
                <Text style={[nota, { marginBottom: 6 }]}>
                  Nombradas por su sociedad con más vínculos. Crecimiento dentro
                  del rango, separado en acreción y fusión.
                </Text>
                <TablaPDF
                  columnas={[
                    "#",
                    "Isla",
                    "Nodos hoy",
                    "Desde",
                    "Creció",
                    "Acreción",
                    "Fusión",
                  ]}
                  anchos={["5%", "39%", "11%", "12%", "13%", "10%", "10%"]}
                  filas={islas.seguidas.map((isla) => {
                    const ini = isla.alInicio;
                    const fin = isla.serie[ultimo]!;
                    const crecio = fin.mayor - ini.mayor;
                    return [
                      String(isla.rango + 1),
                      recortar(isla.nombre, 48),
                      num(isla.nodos),
                      mesTexto(isla.primerMes),
                      crecio > 0
                        ? `+${num(crecio)}${ini.mayor > 0 ? ` (${pct((100 * crecio) / ini.mayor)})` : ""}`
                        : "—",
                      crecio > 0 ? num(fin.acrecion - ini.acrecion) : "—",
                      crecio > 0 ? num(fin.fusion - ini.fusion) : "—",
                    ];
                  })}
                />
              </View>
            )}
          </View>
        )}
        <Pie generado={generado} />
      </Page>
    </>
  );
}

// Uso anónimo (qué se busca y se descarga): en el PDF va el rango elegido en pantalla.
function PaginaUso({ d, generado }: { d: UsoAdmin; generado: string }) {
  const periodos = d.periodos;
  const etiquetas = periodos.map((p) => {
    const [a, m, dia] = p.periodo.split("-");
    return d.granularidad === "mes" ? `${MESES[Number(m) - 1]} ${a!.slice(2)}` : `${dia}/${m}`;
  });
  const busquedas = d.busquedasPorTipo.reduce((t, x) => t + x.n, 0);
  const sinResultados = d.busquedasPorTipo.reduce((t, x) => t + x.sinResultados, 0);
  const descargas = d.descargasPorTipo.reduce((t, x) => t + x.n, 0);
  const cuits = (clase: string) => d.cuits.find((c) => c.clase === clase)?.n ?? 0;

  const porTipo = new Map<string, { pdf: number; excel: number }>();
  for (const x of d.descargasPorTipo) {
    const fila = porTipo.get(x.tipo) ?? { pdf: 0, excel: 0 };
    fila[x.formato === "excel" ? "excel" : "pdf"] += x.n;
    porTipo.set(x.tipo, fila);
  }
  const descargasFilas = [...porTipo.entries()]
    .map(([tipo, v]) => ({ tipo, ...v, total: v.pdf + v.excel }))
    .sort((a, b) => b.total - a.total);

  return (
    <Page size="A4" style={e.pagina} wrap>
      <View style={e.seccion}>
        <Text style={e.tituloSeccion}>Qué busca y descarga la gente</Text>
        <Text style={nota}>
          Del {fecha(d.desde)} al {fecha(d.hasta)}. Uso anónimo: no se guarda quién busca o descarga; no incluye a los
          admins.
        </Text>
      </View>

      <Tarjetas
        titulo="Resumen"
        items={[
          ["Búsquedas", num(busquedas)],
          ["Sin resultados", `${num(sinResultados)} (${busquedas ? Math.round((100 * sinResultados) / busquedas) : 0} %)`],
          ["Descargas", num(descargas)],
          ["CUIT de empresas", num(cuits("empresa"))],
          ["CUIT de personas", num(cuits("persona"))],
        ]}
      />

      {busquedas + descargas > 0 && (
        <SerieTemporalPDF
          titulo={`Búsquedas y descargas por ${d.granularidad === "mes" ? "mes" : "día"}`}
          etiquetas={etiquetas}
          modo="barras"
          series={[
            { nombre: "Búsquedas", color: VINO, valores: periodos.map((p) => p.busquedas) },
            { nombre: "Descargas", color: VINO_CLARO, valores: periodos.map((p) => p.descargas) },
          ]}
        />
      )}

      <View style={{ marginTop: 12 }} wrap={false}>
        <Text style={{ fontSize: 10, fontWeight: 700 }}>Búsquedas más repetidas</Text>
        {d.topTerminos.length > 0 ? (
          <TablaPDF
            columnas={["Búsqueda", "Tipo", "Veces", "Resultados"]}
            anchos={["46%", "28%", "10%", "16%"]}
            filas={d.topTerminos.slice(0, 15).map((t) => [
              recortar(t.termino, 48),
              ETIQUETAS_TIPO[t.tipo] ?? t.tipo,
              num(t.n),
              t.resultadosPromedio === 0 ? "ninguno" : `~${num(t.resultadosPromedio)}`,
            ])}
          />
        ) : (
          <Text style={nota}>Nada en este rango.</Text>
        )}
      </View>

      <View style={{ marginTop: 12 }} wrap={false}>
        <Text style={{ fontSize: 10, fontWeight: 700 }}>Búsquedas sin resultados</Text>
        <Text style={[nota, { marginBottom: 4 }]}>Lo que la gente busca y no encuentra.</Text>
        {d.sinResultados.length > 0 ? (
          <TablaPDF
            columnas={["Búsqueda", "Tipo", "Veces"]}
            anchos={["56%", "34%", "10%"]}
            filas={d.sinResultados.slice(0, 15).map((t) => [recortar(t.termino, 60), ETIQUETAS_TIPO[t.tipo] ?? t.tipo, num(t.n)])}
          />
        ) : (
          <Text style={nota}>Ninguna búsqueda quedó sin resultados.</Text>
        )}
      </View>

      <View style={{ marginTop: 12 }} wrap={false}>
        <Text style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}>Qué se descarga</Text>
        {descargasFilas.length > 0 ? (
          <TablaPDF
            columnas={["Tipo", "PDF", "Excel", "Total"]}
            anchos={["56%", "14%", "14%", "16%"]}
            filas={descargasFilas.map((x) => [ETIQUETAS_TIPO_DESCARGA[x.tipo] ?? x.tipo, num(x.pdf), num(x.excel), num(x.total)])}
          />
        ) : (
          <Text style={nota}>Sin descargas en este rango.</Text>
        )}
      </View>

      {d.topFichas.length > 0 && (
        <View style={{ marginTop: 12 }} wrap={false}>
          <Text style={{ fontSize: 10, fontWeight: 700 }}>Fichas más descargadas</Text>
          <Text style={[nota, { marginBottom: 4 }]}>Solo fichas visibles: las dadas de baja no figuran.</Text>
          <TablaPDF
            columnas={["Ficha", "Tipo", "Descargas"]}
            anchos={["64%", "18%", "18%"]}
            filas={d.topFichas.slice(0, 15).map((f) => [recortar(f.nombre, 60), f.tipo === "persona" ? "Persona" : "Sociedad", num(f.n)])}
          />
        </View>
      )}
      <Pie generado={generado} />
    </Page>
  );
}
