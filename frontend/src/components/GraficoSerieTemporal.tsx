import { type ReactNode, useState } from "react";

const ANCHO = 640;
const ALTO = 300;
const MARGEN = { arriba: 16, abajo: 30, izquierda: 46, derecha: 12 };
const PLOT_ANCHO = ANCHO - MARGEN.izquierda - MARGEN.derecha;
// Con más puntos que esto las etiquetas del eje X se pisan: se muestra una
// de cada tantas (el tooltip siempre muestra la del punto).
const MAX_ETIQUETAS_EJE = 12;

export interface SerieTemporal {
  nombre: string;
  color: string;
  /** Un valor por etiqueta; null = sin dato (corta la línea). */
  valores: (number | null)[];
}

// Tope del eje Y tal que las 4 divisiones de la grilla den números redondos
// (2.881 → 3.200, de a 800) en vez de 2.160,75.
function topeRedondo(m: number): number {
  if (m <= 0) return 1;
  const unidad = 10 ** Math.floor(Math.log10(m / 4));
  return Math.ceil(m / (4 * unidad)) * 4 * unidad;
}

/** Tramo sombreado del eje X (índices inclusive), p. ej. una fase. */
export interface BandaTemporal {
  desde: number;
  hasta: number;
  etiqueta: string;
  color?: string;
}

/** Evento puntual: línea vertical con un número; la referencia va en `pie`. */
export interface MarcaTemporal {
  indice: number;
  etiqueta: string;
}

interface HoverInfo {
  indice: number;
  x: number;
  y: number;
}

// Series temporales del panel de admin, con muchos puntos (hasta ~500
// semanas). Mismo criterio que los gráficos de /informes: SVG a mano.
//   barras     → barras apiladas (cantidades por período)
//   lineas     → una línea por serie
//   porcentaje → áreas apiladas al 100 % (composición en el tiempo)
export function GraficoSerieTemporal({
  titulo,
  subtitulo,
  etiquetas,
  etiquetasLargas,
  series,
  modo,
  formatearValor,
  pie,
  bandas,
  marcas,
  ejeDesdeCero = true,
  topeMinimoBarras = 4,
}: {
  titulo: string;
  subtitulo?: string;
  /** Texto corto para el eje X. */
  etiquetas: string[];
  /** Texto del tooltip (si no, el de `etiquetas`). */
  etiquetasLargas?: string[];
  series: SerieTemporal[];
  modo: "barras" | "lineas" | "porcentaje";
  formatearValor?: (v: number) => string;
  /** Nota debajo del gráfico. */
  pie?: ReactNode;
  bandas?: BandaTemporal[];
  /** Se numeran 1, 2, 3… en el orden recibido. */
  marcas?: MarcaTemporal[];
  /** Solo líneas: false ajusta el eje a los datos (índices que se mueven lejos del cero). */
  ejeDesdeCero?: boolean;
  /** Solo barras: piso del eje Y. 4 para conteos; 0 para montos chicos (p. ej. US$ 0,15). */
  topeMinimoBarras?: number;
}) {
  const [hover, setHover] = useState<HoverInfo | null>(null);
  // Con marcas hace falta lugar arriba para los números.
  const M = { ...MARGEN, arriba: marcas?.length ? 34 : MARGEN.arriba };
  const PA = ALTO - M.arriba - M.abajo;
  const n = etiquetas.length;
  const mostrar = formatearValor ?? ((v: number) => v.toLocaleString("es-AR"));

  const totales = etiquetas.map((_, i) => series.reduce((s, se) => s + (se.valores[i] ?? 0), 0));
  const max =
    modo === "porcentaje"
      ? 1
      : modo === "barras"
        ? // Conteos: mínimo 4 para que la grilla (cuartos) caiga en enteros.
          topeRedondo(Math.max(topeMinimoBarras, ...totales))
        : topeRedondo(Math.max(0, ...series.flatMap((s) => s.valores.filter((v): v is number => v !== null))));
  // Líneas con valores negativos (p. ej. variaciones %): el eje baja de cero
  // con el mismo paso redondo, y la línea del cero se marca más fuerte.
  const valoresLinea = modo === "lineas" ? series.flatMap((s) => s.valores.filter((v): v is number => v !== null)) : [];
  const minimoLinea = ejeDesdeCero ? Math.min(0, ...valoresLinea) : Math.min(...valoresLinea);
  let piso = 0;
  let techo = max;
  if (valoresLinea.length && (minimoLinea < 0 || !ejeDesdeCero)) {
    const maximoLinea = ejeDesdeCero ? Math.max(0, ...valoresLinea) : Math.max(...valoresLinea);
    let pasoY = topeRedondo((maximoLinea - minimoLinea) / 1) / 4;
    piso = Math.floor(minimoLinea / pasoY) * pasoY;
    while (piso + 4 * pasoY < maximoLinea) {
      pasoY = topeRedondo(pasoY * 4 + 1) / 4;
      piso = Math.floor(minimoLinea / pasoY) * pasoY;
    }
    techo = piso + 4 * pasoY;
  }

  const paso = n > 0 ? PLOT_ANCHO / n : PLOT_ANCHO;
  // Barras: cada punto ocupa una columna. Líneas/áreas: de borde a borde.
  const x = (i: number) =>
    modo === "barras"
      ? M.izquierda + i * paso + paso / 2
      : n <= 1
        ? M.izquierda + PLOT_ANCHO / 2
        : M.izquierda + (i / (n - 1)) * PLOT_ANCHO;
  const y = (v: number) => M.arriba + PA - ((v - piso) / (techo - piso)) * PA;
  const anchoColumna = modo === "barras" ? paso : n <= 1 ? PLOT_ANCHO : PLOT_ANCHO / (n - 1);

  const cadaCuanto = Math.max(1, Math.ceil(n / MAX_ETIQUETAS_EJE));
  const paradasGrilla = [0, 0.25, 0.5, 0.75, 1];

  function pathLinea(s: SerieTemporal): string {
    let d = "";
    let abierto = false;
    s.valores.forEach((v, i) => {
      if (v === null) {
        abierto = false;
        return;
      }
      d += `${abierto ? "L" : "M"} ${x(i)} ${y(v)} `;
      abierto = true;
    });
    return d;
  }

  // Áreas al 100 %: cada serie va entre el acumulado anterior y el suyo.
  function pathsPorcentaje(): string[] {
    const base = new Array<number>(n).fill(0);
    return series.map((s) => {
      const abajo = base.slice();
      const arriba = base.map((b, i) => b + (totales[i] ? (s.valores[i] ?? 0) / totales[i]! : 0));
      arriba.forEach((v, i) => (base[i] = v));
      const ida = arriba.map((v, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(v)}`).join(" ");
      const vuelta = abajo
        .map((v, i) => ({ v, i }))
        .reverse()
        .map(({ v, i }) => `L ${x(i)} ${y(v)}`)
        .join(" ");
      return `${ida} ${vuelta} Z`;
    });
  }

  const textoGrilla = (p: number) =>
    modo === "porcentaje" ? `${Math.round(p * 100)} %` : mostrar(Math.round((piso + (techo - piso) * p) * 100) / 100);

  return (
    <div className="relative rounded-3xl bg-white p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <p className="font-bold">{titulo}</p>
          {subtitulo && <p className="mt-1 text-xs text-carbon/50">{subtitulo}</p>}
        </div>
        {(series.length > 1 || (bandas?.length ?? 0) > 0) && (
          <ul className="flex flex-wrap gap-3">
            {series.length > 1 &&
              series.map((s) => (
                <li key={s.nombre} className="flex items-center gap-1.5 text-xs text-carbon/70">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
                  {s.nombre}
                </li>
              ))}
            {bandas?.map((b) => (
              <li key={`banda-${b.etiqueta}`} className="flex items-center gap-1.5 text-xs text-carbon/70">
                <span
                  className="inline-block h-2.5 w-3.5 rounded-sm"
                  style={{ backgroundColor: b.color ?? "#691824", opacity: 0.3 }}
                />
                {b.etiqueta}
              </li>
            ))}
          </ul>
        )}
      </div>

      {n === 0 ? (
        <p className="mt-6 text-sm text-carbon/50">Sin datos en el rango elegido.</p>
      ) : (
        <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label={titulo} className="mt-5 w-full">
          {paradasGrilla.map((p) => {
            const yPos = M.arriba + PA - p * PA;
            return (
              <g key={p}>
                <line
                  x1={M.izquierda}
                  x2={ANCHO - M.derecha}
                  y1={yPos}
                  y2={yPos}
                  stroke="#e5e5e5"
                  strokeWidth={1}
                />
                <text x={M.izquierda - 8} y={yPos + 3} textAnchor="end" style={{ fontSize: 9, fill: "#999" }}>
                  {textoGrilla(p)}
                </text>
              </g>
            );
          })}
          {piso < 0 && (
            <line x1={M.izquierda} x2={ANCHO - M.derecha} y1={y(0)} y2={y(0)} stroke="#191d20" strokeOpacity={0.35} strokeWidth={1} />
          )}

          {bandas?.map((b) => {
            const x0 = x(b.desde) - anchoColumna / 2;
            const x1 = x(b.hasta) + anchoColumna / 2;
            const izq = Math.max(M.izquierda, x0);
            const der = Math.min(ANCHO - M.derecha, x1);
            return (
              <g key={`${b.etiqueta}-${b.desde}`}>
                <rect x={izq} y={M.arriba} width={Math.max(0, der - izq)} height={PA} fill={b.color ?? "#691824"} opacity={0.12} />
                {/* El rótulo va adentro solo si entra; si no, queda en la leyenda. */}
                {der - izq > b.etiqueta.length * 5.6 + 8 && (
                  <text x={izq + 4} y={M.arriba + 11} style={{ fontSize: 9, fill: "#691824", fontWeight: 700 }}>
                    {b.etiqueta}
                  </text>
                )}
              </g>
            );
          })}

          {modo === "barras" &&
            etiquetas.map((_, i) => {
              let acumulado = 0;
              const ancho = Math.max(1, paso * (n > 60 ? 0.9 : 0.7));
              return (
                <g key={i}>
                  {series.map((s) => {
                    const v = s.valores[i] ?? 0;
                    if (v <= 0) return null;
                    const y0 = y(acumulado);
                    acumulado += v;
                    const y1 = y(acumulado);
                    return (
                      <rect
                        key={s.nombre}
                        x={x(i) - ancho / 2}
                        y={y1}
                        width={ancho}
                        height={Math.max(0, y0 - y1)}
                        fill={s.color}
                        opacity={hover && hover.indice !== i ? 0.55 : 1}
                      />
                    );
                  })}
                </g>
              );
            })}

          {modo === "porcentaje" &&
            pathsPorcentaje().map((d, k) => (
              <path key={series[k]!.nombre} d={d} fill={series[k]!.color} stroke="#fff" strokeWidth={0.5} />
            ))}

          {modo === "lineas" &&
            series.map((s) => (
              <path
                key={s.nombre}
                d={pathLinea(s)}
                fill="none"
                stroke={s.color}
                strokeWidth={n > 120 ? 1.5 : 2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}

          {hover && modo !== "barras" && (
            <line
              x1={x(hover.indice)}
              x2={x(hover.indice)}
              y1={M.arriba}
              y2={M.arriba + PA}
              stroke="#191d20"
              strokeOpacity={0.3}
              strokeWidth={1}
            />
          )}

          {marcas?.map((m, k) => (
            <g key={`${m.etiqueta}-${m.indice}`}>
              <title>{`${k + 1}. ${m.etiqueta}`}</title>
              <line
                x1={x(m.indice)}
                x2={x(m.indice)}
                y1={M.arriba - 8}
                y2={M.arriba + PA}
                stroke="#191d20"
                strokeOpacity={0.45}
                strokeDasharray="3 3"
              />
              <circle cx={x(m.indice)} cy={M.arriba - 16} r={8} fill="#191d20" />
              <text x={x(m.indice)} y={M.arriba - 13} textAnchor="middle" style={{ fontSize: 9, fill: "#fff", fontWeight: 700 }}>
                {k + 1}
              </text>
            </g>
          ))}

          {etiquetas.map((etiqueta, i) => (
            <g key={i}>
              <rect
                x={x(i) - anchoColumna / 2}
                y={M.arriba}
                width={anchoColumna}
                height={PA}
                fill="transparent"
                onMouseMove={(e) => setHover({ indice: i, x: e.clientX, y: e.clientY })}
                onMouseLeave={() => setHover(null)}
              />
              {i % cadaCuanto === 0 && (
                <text x={x(i)} y={ALTO - M.abajo + 18} textAnchor="middle" style={{ fontSize: 10, fill: "#666" }}>
                  {etiqueta}
                </text>
              )}
            </g>
          ))}
        </svg>
      )}

      {pie && <div className="mt-3 text-xs text-carbon/50">{pie}</div>}

      {hover && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-lg bg-carbon px-3 py-2 text-xs whitespace-nowrap text-white shadow-lg"
          style={{ left: hover.x, top: hover.y }}
        >
          <p className="font-bold">{(etiquetasLargas ?? etiquetas)[hover.indice]}</p>
          {series.map((s) => {
            const v = s.valores[hover.indice];
            const total = totales[hover.indice] ?? 0;
            return (
              <p key={s.nombre} className="flex items-center gap-1.5 text-white/70">
                <span className="inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: s.color }} />
                {s.nombre}: {v === null || v === undefined ? "—" : mostrar(v)}
                {modo === "porcentaje" && v != null && total > 0 &&
                  ` (${((v / total) * 100).toLocaleString("es-AR", { maximumFractionDigits: 1 })} %)`}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}
