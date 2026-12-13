import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  type EvolucionAdmin,
  type GranularidadEvolucion,
  type IslasEvolucion,
  obtenerEvolucionAdmin,
} from "../lib/adminApi";
import { GraficoSerieTemporal } from "./GraficoSerieTemporal";

// Sección "Evolución" de Estadísticas (admin): series temporales armadas por
// backend/src/evolucion.ts. Todo agregado; ninguna serie nombra personas.

const VINO = "#691824";
const VINO_CLARO = "#c48b94";
const GRIS = "#bfbfbf";
// Cubetas de "sociedades por persona", de menos a más.
const COLORES_CUBETAS = ["#ead7da", "#c48b94", "#8a2433", "#3d0c14"];

type Rango = "1" | "3" | "5" | "todo" | "personalizado";

const RANGOS: { id: Rango; etiqueta: string }[] = [
  { id: "1", etiqueta: "1 año" },
  { id: "3", etiqueta: "3 años" },
  { id: "5", etiqueta: "5 años" },
  { id: "todo", etiqueta: "Todo" },
  { id: "personalizado", etiqueta: "Fechas…" },
];

const GRANULARIDADES: { id: GranularidadEvolucion; etiqueta: string }[] = [
  { id: "semana", etiqueta: "Semana" },
  { id: "mes", etiqueta: "Mes" },
  { id: "trimestre", etiqueta: "Trimestre" },
  { id: "anio", etiqueta: "Año" },
];

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function etiquetaCorta(periodo: string, g: GranularidadEvolucion): string {
  const [a, m, d] = periodo.split("-");
  const aa = a!.slice(2);
  if (g === "anio") return a!;
  if (g === "trimestre") return `T${Math.floor((Number(m) - 1) / 3) + 1} ${aa}`;
  if (g === "mes") return `${MESES[Number(m) - 1]} ${aa}`;
  return `${d}/${m}/${aa}`;
}

function etiquetaLarga(periodo: string, g: GranularidadEvolucion): string {
  const [a, m, d] = periodo.split("-");
  if (g === "anio") return a!;
  if (g === "trimestre") return `${Math.floor((Number(m) - 1) / 3) + 1}.º trimestre ${a}`;
  if (g === "mes") return `${MESES[Number(m) - 1]} ${a}`;
  return `Semana del ${d}/${m}/${a}`;
}

function restarAnios(fecha: string, anios: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() - anios);
  return d.toISOString().slice(0, 10);
}

const fmtFecha = (f: string) => f.split("-").reverse().join("/");
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function SeccionEvolucion() {
  const [rango, setRango] = useState<Rango>("3");
  const [granularidad, setGranularidad] = useState<GranularidadEvolucion>("mes");
  const [desdeManual, setDesdeManual] = useState("");
  const [hastaManual, setHastaManual] = useState("");
  const [datos, setDatos] = useState<EvolucionAdmin | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    // Los rangos fijos se cuentan hacia atrás desde el "hasta" de la primera
    // respuesta (hoy: el backend lo usa cuando no se le pasa).
    let desde: string | undefined;
    let hasta: string | undefined;
    if (rango === "personalizado") {
      if (!desdeManual || !hastaManual || desdeManual > hastaManual) return;
      desde = desdeManual;
      hasta = hastaManual;
    } else if (rango === "todo") {
      desde = "2000-01-01"; // el backend lo sube al primer boletín
    } else if (datos) {
      desde = restarAnios(datos.hasta, Number(rango));
      hasta = datos.hasta;
    } else if (rango !== "3") {
      return; // espera a la primera respuesta para saber el último boletín
    }

    let vigente = true;
    setCargando(true);
    obtenerEvolucionAdmin(granularidad, desde, hasta)
      .then((d) => {
        if (!vigente) return;
        setDatos(d);
        setError(false);
      })
      .catch(() => vigente && setError(true))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
    // `datos` no va en las dependencias: solo se lee su "hasta" para armar
    // el rango, y meterlo dispararía una consulta por cada respuesta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rango, granularidad, desdeManual, hastaManual]);

  const puntos = datos?.puntos ?? [];
  const g = datos?.granularidad ?? granularidad;
  const etiquetas = puntos.map((p) => etiquetaCorta(p.periodo, g));
  const etiquetasLargas = puntos.map((p) => etiquetaLarga(p.periodo, g));
  const sinBoletines = puntos.filter((p) => p.boletines === 0).length;
  const dec = (v: number) => v.toLocaleString("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const totalOcultadas = puntos.reduce((s, p) => s + p.ocultadasPersonas + p.ocultadasSociedades, 0);
  const comun = { etiquetas, etiquetasLargas };

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-carbon/50">Evolución</h2>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {RANGOS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRango(r.id)}
              className={`cursor-pointer rounded-full border px-3 py-1 font-bold transition-colors ${
                rango === r.id
                  ? "border-vino bg-vino text-white"
                  : "border-carbon/15 bg-white text-carbon/60 hover:border-vino hover:text-vino"
              }`}
            >
              {r.etiqueta}
            </button>
          ))}
          <select
            value={granularidad}
            onChange={(e) => setGranularidad(e.target.value as GranularidadEvolucion)}
            className="cursor-pointer rounded-full border border-carbon/15 bg-white px-3 py-1 font-bold text-carbon/70"
            aria-label="Agrupar por"
          >
            {GRANULARIDADES.map((gr) => (
              <option key={gr.id} value={gr.id}>
                Por {gr.etiqueta.toLowerCase()}
              </option>
            ))}
          </select>
        </div>
      </div>

      {rango === "personalizado" && (
        <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            Desde
            <input
              type="date"
              value={desdeManual}
              onChange={(e) => setDesdeManual(e.target.value)}
              className="rounded-lg border border-carbon/15 bg-white px-2 py-1"
            />
          </label>
          <label className="flex items-center gap-2">
            Hasta
            <input
              type="date"
              value={hastaManual}
              onChange={(e) => setHastaManual(e.target.value)}
              className="rounded-lg border border-carbon/15 bg-white px-2 py-1"
            />
          </label>
          {desdeManual && hastaManual && desdeManual > hastaManual && (
            <span className="text-vino">"Desde" tiene que ser anterior a "hasta".</span>
          )}
        </div>
      )}

      {error && (
        <p className="mb-4 rounded-2xl bg-white p-4 text-sm text-vino">No se pudo cargar la evolución.</p>
      )}

      {datos && (
        <p className="mb-4 text-xs text-carbon/50">
          {fmtFecha(datos.desde)} a {fmtFecha(datos.hasta)} · {puntos.length} períodos
          {cargando && " · actualizando…"}
        </p>
      )}

      <div className={`grid gap-5 lg:grid-cols-2 ${cargando && datos ? "opacity-60" : ""}`}>
        <GraficoSerieTemporal
          {...comun}
          titulo="Actos publicados en el boletín"
          subtitulo="Por fecha del boletín. Casi todo son constituciones de sociedades."
          modo="barras"
          series={[
            { nombre: "Constituciones", color: VINO, valores: puntos.map((p) => p.constituciones) },
            { nombre: "Otros actos", color: VINO_CLARO, valores: puntos.map((p) => p.otrosActos) },
          ]}
          pie={
            sinBoletines > 0
              ? `${sinBoletines} ${sinBoletines === 1 ? "período" : "períodos"} sin boletines cargados (barra vacía = falta cargar, no "no hubo").`
              : undefined
          }
        />

        <GraficoSerieTemporal
          {...comun}
          titulo="Constituciones por boletín"
          subtitulo="Promedio por edición: corrige los períodos con menos días hábiles o boletines faltantes."
          modo="lineas"
          formatearValor={dec}
          series={[
            {
              nombre: "Por boletín",
              color: VINO,
              valores: puntos.map((p) => (p.boletines ? p.constituciones / p.boletines : null)),
            },
          ]}
        />

        <GraficoSerieTemporal
          {...comun}
          titulo="¿Quiénes fundan? Debutantes y repetidores"
          subtitulo="Personas que suman una sociedad nueva en el período: es su primera, o ya tenían otras antes."
          modo="porcentaje"
          series={[
            { nombre: "Primera sociedad", color: VINO_CLARO, valores: puntos.map((p) => p.personasDebutantes) },
            { nombre: "Ya tenían otra", color: VINO, valores: puntos.map((p) => p.personasRepetidoras) },
          ]}
          pie={
            datos?.primerBoletin
              ? `La base arranca el ${fmtFecha(datos.primerBoletin)}: en el primer tramo casi todos figuran como debutantes porque no hay historia previa.`
              : undefined
          }
        />

        <GraficoSerieTemporal
          {...comun}
          titulo="Personas con varias sociedades"
          subtitulo="Porcentaje de todas las personas de la base (acumulado al cierre de cada período). Si sube, la actividad se concentra en menos gente."
          modo="lineas"
          formatearValor={(v) => `${v.toLocaleString("es-AR", { maximumFractionDigits: 1 })} %`}
          series={[
            { nombre: "2 o más", color: COLORES_CUBETAS[1]!, desde: ["2", "3-5", "6+"] as const },
            { nombre: "3 o más", color: COLORES_CUBETAS[2]!, desde: ["3-5", "6+"] as const },
            { nombre: "6 o más", color: COLORES_CUBETAS[3]!, desde: ["6+"] as const },
          ].map((s) => ({
            nombre: s.nombre,
            color: s.color,
            valores: puntos.map((p) => {
              const total = p.distribucion["1"] + p.distribucion["2"] + p.distribucion["3-5"] + p.distribucion["6+"];
              if (!total) return null;
              return (s.desde.reduce((acc, c) => acc + p.distribucion[c], 0) / total) * 100;
            }),
          }))}
        />

        <GraficoSerieTemporal
          {...comun}
          titulo="Miembros por sociedad constituida"
          subtitulo="Socios y autoridades distintos, en promedio. Una baja sostenida sugiere más sociedades unipersonales."
          modo="lineas"
          formatearValor={dec}
          series={[{ nombre: "Promedio", color: VINO, valores: puntos.map((p) => p.miembrosPorConstitucion) }]}
        />

        <GraficoSerieTemporal
          {...comun}
          titulo="Datos ocultos por fecha de baja"
          subtitulo="Personas y sociedades ocultas hoy, según cuándo se dieron de baja (habeas data)."
          modo="barras"
          series={[
            { nombre: "Personas", color: VINO, valores: puntos.map((p) => p.ocultadasPersonas) },
            { nombre: "Sociedades", color: GRIS, valores: puntos.map((p) => p.ocultadasSociedades) },
          ]}
          pie={
            <>
              {totalOcultadas === 0 && "Ninguna baja registrada en este rango. "}
              {datos &&
                datos.ocultasSinFecha.personas + datos.ocultasSinFecha.sociedades > 0 &&
                `Sin fecha registrada: ${plural(datos.ocultasSinFecha.personas, "persona", "personas")} y ${plural(datos.ocultasSinFecha.sociedades, "sociedad", "sociedades")} (bajas anteriores al registro).`}
            </>
          }
        />
      </div>

      {datos?.islas && (
        <BloqueIslas islas={datos.islas} etiquetas={etiquetas} etiquetasLargas={etiquetasLargas} />
      )}
    </section>
  );
}

// ── Islas (componentes conexas de la red) ─────────────────────────────────
// Ver backend/src/redEvolucion.ts. Fotos mensuales: con granularidad semanal,
// cada semana muestra la foto del mes en que cierra.

// Paleta cualitativa para las islas 2.ª a 10.ª (9 líneas a la vez).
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

function BloqueIslas({
  islas,
  etiquetas,
  etiquetasLargas,
}: {
  islas: IslasEvolucion;
  etiquetas: string[];
  etiquetasLargas: string[];
}) {
  const comun = { etiquetas, etiquetasLargas };
  const mayor = islas.seguidas[0];
  const resto = islas.seguidas.slice(1);
  const ultimo = etiquetas.length - 1;
  const num = (v: number) => v.toLocaleString("es-AR");
  const pct = (v: number) => `${v.toLocaleString("es-AR", { maximumFractionDigits: 1 })} %`;
  const mesTexto = (m: string) => {
    const [a, mm] = m.split("-");
    return `${MESES[Number(mm) - 1]} ${a}`;
  };

  return (
    <div className="mt-8">
      <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-carbon/50">Islas de la red</h3>
      <p className="mb-4 max-w-3xl text-xs text-carbon/50">
        Una isla es un grupo de personas y sociedades conectadas entre sí por vínculos, directa o indirectamente.
        La red se reconstruye en el orden en que se publicó cada vínculo. Como la base no registra salidas de
        socios, las islas solo crecen o se fusionan: nunca se achican ni se parten. Fotos mensuales.
      </p>

      <div className="grid gap-5 lg:grid-cols-2">
        {mayor && (
          <GraficoSerieTemporal
            {...comun}
            titulo="Cómo se formó la isla mayor"
            subtitulo="Tamaño de la isla mayor de hoy en cada momento, y cuántos de sus nodos ya existían pero sueltos en otras islas que después se le unieron."
            modo="lineas"
            formatearValor={num}
            series={[
              { nombre: "La isla en ese momento", color: VINO, valores: mayor.serie.map((v) => v.mayor) },
              { nombre: "Sus nodos que ya existían", color: VINO_CLARO, valores: mayor.serie.map((v) => v.nodos) },
            ]}
            pie={
              ultimo >= 0
                ? `Hoy: ${num(mayor.nodos)} nodos. Creció ${pct((100 * (mayor.serie[ultimo]!.fusion || 0)) / Math.max(1, mayor.serie[ultimo]!.mayor - 1))} por fusión con otras islas y el resto por acreción (al cierre del rango).`
                : undefined
            }
          />
        )}

        <GraficoSerieTemporal
          {...comun}
          titulo="Peso de la isla mayor en la red"
          subtitulo="Porcentaje de todos los nodos (personas y sociedades con vínculos) que están en la isla más grande."
          modo="lineas"
          formatearValor={pct}
          series={[
            {
              nombre: "% en la isla mayor",
              color: VINO,
              valores: islas.red.map((r) => (r.nodos ? (100 * r.islaMayor) / r.nodos : null)),
            },
          ]}
        />

        <GraficoSerieTemporal
          {...comun}
          titulo="Las islas siguientes (2.ª a 10.ª de hoy)"
          subtitulo="Tamaño de cada una en cada momento. Los saltos verticales son fusiones con otra isla."
          modo="lineas"
          formatearValor={num}
          series={resto.map((isla, k) => ({
            nombre: `${isla.rango + 1}. ${recortar(isla.nombre, 22)}`,
            color: COLORES_ISLAS[k % COLORES_ISLAS.length]!,
            valores: isla.serie.map((v) => (v.mayor ? v.mayor : null)),
          }))}
        />

        <GraficoSerieTemporal
          {...comun}
          titulo="Islas medianas y grandes"
          subtitulo="Cantidad de islas con 10 nodos o más. Puede bajar: cuando dos se fusionan, cuentan como una."
          modo="lineas"
          formatearValor={num}
          series={[{ nombre: "Islas de 10+ nodos", color: VINO, valores: islas.red.map((r) => r.islas10) }]}
        />
      </div>

      {ultimo >= 0 && (
        <div className="mt-5 overflow-x-auto rounded-3xl bg-white p-6 sm:p-7">
          <p className="font-bold">Las 10 islas más grandes de hoy</p>
          <p className="mt-1 text-xs text-carbon/50">
            Nombradas por su sociedad con más vínculos. Crecimiento dentro del rango elegido, separado en acreción (se suma algo publicado en ese boletín: una sociedad nueva con algún
            socio que ya estaba) y fusión (se le une otra isla que ya existía).
          </p>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-carbon/50">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Isla</th>
                <th className="py-2 pr-3 text-right">Nodos hoy</th>
                <th className="py-2 pr-3">Desde</th>
                <th className="py-2 pr-3 text-right">Creció en el rango</th>
                <th className="py-2 pr-3 text-right">Por acreción</th>
                <th className="py-2 text-right">Por fusión</th>
              </tr>
            </thead>
            <tbody>
              {islas.seguidas.map((isla) => {
                const ini = isla.alInicio;
                const fin = isla.serie[ultimo]!;
                const crecio = fin.mayor - ini.mayor;
                return (
                  <tr key={isla.rango} className="border-t border-carbon/10">
                    <td className="py-2 pr-3 text-carbon/40">{isla.rango + 1}</td>
                    <td className="max-w-[18rem] truncate py-2 pr-3">
                      <Link to={`/sociedad/${isla.sociedadId}`} className="hover:text-vino hover:underline" title={isla.nombre}>
                        {isla.nombre}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-right font-bold text-vino">{num(isla.nodos)}</td>
                    <td className="py-2 pr-3 whitespace-nowrap text-carbon/60">{mesTexto(isla.primerMes)}</td>
                    <td className="py-2 pr-3 text-right">
                      {crecio > 0 ? `+${num(crecio)}` : "—"}
                      {crecio > 0 && ini.mayor > 0 && (
                        <span className="ml-1 text-xs text-carbon/40">({pct((100 * crecio) / ini.mayor)})</span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-right">{crecio > 0 ? num(fin.acrecion - ini.acrecion) : "—"}</td>
                    <td className="py-2 text-right">{crecio > 0 ? num(fin.fusion - ini.fusion) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function recortar(texto: string, max: number): string {
  return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto;
}
