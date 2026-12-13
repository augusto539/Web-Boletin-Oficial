import { Circle, G, Line, Path, Rect, Svg, Text as SvgText, Text, View } from "@react-pdf/renderer";
import { CARBON, estilosPDF as e, VINO } from "./estilosPDF";

const num = (v: number) => Math.round(v).toLocaleString("es-AR");

function topeRedondo(m: number): number {
  if (m <= 0) return 1;
  const unidad = 10 ** Math.floor(Math.log10(m / 4));
  return Math.ceil(m / (4 * unidad)) * 4 * unidad;
}

export interface SeriePDF {
  nombre: string;
  color: string;
  valores: (number | null)[];
}

export interface BandaPDF {
  desde: number;
  hasta: number;
  etiqueta: string;
  color?: string;
}

// Equivalente PDF de GraficoSerieTemporal (sin tooltip): series con muchos
// puntos, fases sombreadas y eventos numerados (la referencia va en el texto).
//   lineas → una línea por serie; admite valores negativos (marca el cero).
//   barras → barras apiladas.
// GraficoLineaPDF dibuja un punto y una etiqueta por valor, que con series
// largas no se lee.
export function SerieTemporalPDF({
  titulo,
  etiquetas,
  series,
  modo = "lineas",
  bandas = [],
  marcas = [],
  maxEtiquetas = 10,
  formatearValor = num,
  ejeDesdeCero = true,
}: {
  titulo: string;
  etiquetas: string[];
  series: SeriePDF[];
  modo?: "lineas" | "barras";
  bandas?: BandaPDF[];
  /** Índices del eje X; se numeran 1, 2, 3… en el orden recibido. */
  marcas?: number[];
  maxEtiquetas?: number;
  formatearValor?: (v: number) => string;
  /** Solo líneas: false ajusta el eje a los datos. */
  ejeDesdeCero?: boolean;
}) {
  const ANCHO = 500;
  const ALTO = 190;
  const M = { arriba: marcas.length ? 22 : 10, abajo: 20, izquierda: 34, derecha: 8 };
  const PA = ALTO - M.arriba - M.abajo;
  const PW = ANCHO - M.izquierda - M.derecha;
  const n = etiquetas.length;

  const valores = series.flatMap((s) => s.valores.filter((v): v is number => v !== null));
  const totales = etiquetas.map((_, i) => series.reduce((t, s) => t + (s.valores[i] ?? 0), 0));
  let piso = 0;
  // Con el formato entero por defecto, un tope menor a 4 repite etiquetas (0, 0, 1, 1, 1).
  const topeMinimo = formatearValor === num ? 4 : 1;
  let techo = topeRedondo(Math.max(topeMinimo, ...(modo === "barras" ? totales : valores)));
  const ajustar = modo === "lineas" && !ejeDesdeCero && valores.length > 0;
  const minimo = modo === "lineas" ? (ajustar ? Math.min(...valores) : Math.min(0, ...valores)) : 0;
  if (minimo < 0 || ajustar) {
    const maximo = ajustar ? Math.max(...valores) : Math.max(0, ...valores);
    let paso = topeRedondo(maximo - minimo) / 4;
    piso = Math.floor(minimo / paso) * paso;
    while (piso + 4 * paso < maximo) {
      paso = topeRedondo(paso * 4 + 1) / 4;
      piso = Math.floor(minimo / paso) * paso;
    }
    techo = piso + 4 * paso;
  }

  const columna = modo === "barras" ? PW / Math.max(1, n) : n <= 1 ? PW : PW / (n - 1);
  const x = (i: number) =>
    modo === "barras" ? M.izquierda + i * columna + columna / 2 : M.izquierda + (n <= 1 ? PW / 2 : (i / (n - 1)) * PW);
  const y = (v: number) => M.arriba + PA - ((v - piso) / (techo - piso)) * PA;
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

  const limitesBanda = (b: BandaPDF) => {
    const izq = Math.max(M.izquierda, x(b.desde) - columna / 2);
    const der = Math.min(ANCHO - M.derecha, x(b.hasta) + columna / 2);
    return { izq, ancho: Math.max(0, der - izq) };
  };

  return (
    <View style={{ marginTop: 12, marginBottom: 4 }} wrap={false}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        <Text style={{ fontSize: 11, fontWeight: 700, color: CARBON, marginBottom: 6, maxWidth: 300 }}>{titulo}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, maxWidth: 200, justifyContent: "flex-end" }}>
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
        {bandas.map((b) => {
          const { izq, ancho } = limitesBanda(b);
          return (
            <G key={`${b.etiqueta}-${b.desde}`}>
              <Rect x={izq} y={M.arriba} width={ancho} height={PA} fill={b.color ?? VINO} fillOpacity={0.1} />
              {ancho > b.etiqueta.length * 3.4 + 6 && (
                <SvgText x={izq + 3} y={M.arriba + 8} style={{ fontSize: 6, fill: VINO }}>
                  {b.etiqueta}
                </SvgText>
              )}
            </G>
          );
        })}
        {[0, 0.25, 0.5, 0.75, 1].map((p) => {
          const yy = M.arriba + PA - p * PA;
          return (
            <G key={p}>
              <Line x1={M.izquierda} x2={ANCHO - M.derecha} y1={yy} y2={yy} stroke="#e5e5e5" strokeWidth={0.6} />
              <SvgText x={M.izquierda - 4} y={yy + 2} textAnchor="end" style={{ fontSize: 6, fill: "#999999" }}>
                {formatearValor(piso + (techo - piso) * p)}
              </SvgText>
            </G>
          );
        })}
        {piso < 0 && (
          <Line x1={M.izquierda} x2={ANCHO - M.derecha} y1={y(0)} y2={y(0)} stroke={CARBON} strokeOpacity={0.4} strokeWidth={0.7} />
        )}
        {modo === "lineas"
          ? series.map((s) => <Path key={s.nombre} d={path(s.valores)} fill="none" stroke={s.color} strokeWidth={1.4} />)
          : etiquetas.map((_, i) => {
              let acumulado = 0;
              const ancho = Math.max(1, columna * 0.75);
              return (
                <G key={i}>
                  {series.map((s) => {
                    const v = s.valores[i] ?? 0;
                    const y0 = y(acumulado);
                    acumulado += v;
                    const y1 = y(acumulado);
                    return v > 0 ? (
                      <Rect key={s.nombre} x={x(i) - ancho / 2} y={y1} width={ancho} height={Math.max(0, y0 - y1)} fill={s.color} />
                    ) : null;
                  })}
                </G>
              );
            })}
        {marcas.map((i, k) => (
          <G key={`${i}-${k}`}>
            <Line
              x1={x(i)}
              x2={x(i)}
              y1={M.arriba - 4}
              y2={M.arriba + PA}
              stroke={CARBON}
              strokeOpacity={0.5}
              strokeWidth={0.6}
              strokeDasharray="2 2"
            />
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

/** Tabla simple: primera columna a la izquierda, el resto a la derecha (o todas con `anchos`). */
export function TablaPDF({
  columnas,
  filas,
  anchoPrimera = "36%",
  anchos,
  atenuadas = [],
}: {
  columnas: string[];
  filas: string[][];
  anchoPrimera?: string;
  /** Anchos de todas las columnas; con esto, todas alineadas a la izquierda. */
  anchos?: string[];
  /** Índices de filas que van en gris. */
  atenuadas?: number[];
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
      {filas.map((f, k) => (
        <View key={`${f[0]}-${k}`} style={[e.fila, { paddingVertical: 3.5 }]} wrap={false}>
          {f.map((v, i) => (
            <Text
              key={i}
              style={[
                e.celda,
                {
                  fontSize: 8,
                  width: ancho(i),
                  textAlign: alinear(i),
                  paddingRight: alinear(i) === "left" ? 6 : 0,
                  color: atenuadas.includes(k) ? "#9a9a9a" : CARBON,
                },
              ]}
            >
              {v}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}
