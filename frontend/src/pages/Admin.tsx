import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FlechaIcon } from "../components/FlechaIcon";
import { GraficoSerieTemporal } from "../components/GraficoSerieTemporal";
import { SeccionEvolucion } from "../components/SeccionEvolucion";
import { SeccionUso } from "../components/SeccionUso";
import {
  actualizarModoSoloAdmin,
  alternarAdminUsuario,
  alternarOcultaPersona,
  alternarOcultaSociedad,
  cambiarProcesoAdmin,
  cancelarMailProgramadoAdmin,
  ejecutarProcesoAdmin,
  enviarMailPersonalizadoAdmin,
  type FilaRankingRed,
  type MailProgramado,
  type MetricasRedAdmin,
  obtenerMetricasRedAdmin,
  recalcularMetricasRedAdmin,
  obtenerMailsProgramadosAdmin,
  programarMailAdmin,
  obtenerConfiguracionAdmin,
  obtenerEstadisticasAdmin,
  obtenerGastoAnthropicAdmin,
  obtenerSerieGastoAdmin,
  obtenerLeadsAdmin,
  obtenerPersonasAdmin,
  obtenerProcesosAdmin,
  obtenerSociedadesAdmin,
  obtenerSociosJuridicosAdmin,
  obtenerSolicitudesInformeAdmin,
  obtenerUsuariosAdmin,
  vincularSocioJuridico,
  type EstadisticasAdmin,
  type EvolucionAdmin,
  type GastoAnthropic,
  type GranularidadGasto,
  type RangoGasto,
  type SerieGasto,
  type LeadAdmin,
  type PersonaAdmin,
  type ProcesoAdmin,
  type SociedadAdmin,
  type SocioJuridicoGrupo,
  type SolicitudInformeAdmin,
  type UsoAdmin,
  type UsuarioAdmin,
  enviarIndiceALista,
  enviarPruebaIndice,
  type EstadoMailIndice,
  obtenerEstadoMailIndice,
  urlVistaPreviaIndice,
} from "../lib/adminApi";
import { useAuth } from "../lib/auth";
import { cuit as formatCuit, dato, fecha } from "../lib/format";

const fmtUSD = (n: number | null | undefined) =>
  n == null || Number.isNaN(n)
    ? "…"
    : `US$ ${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type Pestana = "estadisticas" | "configuracion" | "datos" | "email";

const PESTANAS: { id: Pestana; etiqueta: string }[] = [
  { id: "estadisticas", etiqueta: "Estadísticas de la página" },
  { id: "configuracion", etiqueta: "Configuración" },
  { id: "datos", etiqueta: "Datos" },
  { id: "email", etiqueta: "E-mail" },
];

export default function Admin() {
  const [pestana, setPestana] = useState<Pestana>("estadisticas");

  return (
    <main className="relative min-h-screen overflow-hidden bg-humo px-6 pt-32 pb-20">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(105,24,36,0.16) 1.5px, transparent 1.5px)",
          backgroundSize: "20px 20px",
          maskImage: "radial-gradient(black, transparent 80%)",
          WebkitMaskImage: "radial-gradient(black, transparent 80%)",
        }}
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-6xl">
        <h1 className="text-4xl font-bold md:text-5xl">Admin</h1>
        <p className="mt-3 text-lg text-carbon/60">Panel interno de INGcome.</p>

        <div className="mt-8 flex gap-2 border-b border-carbon/10">
          {PESTANAS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPestana(p.id)}
              className={`cursor-pointer rounded-t-xl px-5 py-3 text-sm font-bold transition-colors ${
                pestana === p.id
                  ? "border-b-2 border-vino text-vino"
                  : "text-carbon/50 hover:text-carbon"
              }`}
            >
              {p.etiqueta}
            </button>
          ))}
        </div>
      </div>

      <div
        className={`relative mx-auto ${pestana === "datos" ? "max-w-none" : "max-w-6xl"}`}
      >
        {pestana === "estadisticas" && <TabEstadisticas />}
        {pestana === "configuracion" && <TabConfiguracion />}
        {pestana === "datos" && <TabDatos />}
        {pestana === "email" && <TabEmail />}
      </div>
    </main>
  );
}

function TarjetaEstadistica({
  etiqueta,
  valor,
  tamanioValor = "text-4xl",
}: {
  etiqueta: string;
  valor: string;
  /** Clase de tamaño de fuente para el valor -- achicar cuando el texto es
   * largo (montos, fechas) y no entra en una sola línea con el tamaño
   * default. */
  tamanioValor?: string;
}) {
  return (
    <div className="flex h-full min-h-[7.5rem] flex-col rounded-3xl bg-white p-7">
      <p className="text-xs font-bold uppercase tracking-widest text-carbon/50">
        {etiqueta}
      </p>
      {/* mt-auto ancla el valor al borde de abajo de la tarjeta, sin
          importar si la etiqueta de arriba ocupa una línea o dos. */}
      <p
        className={`mt-auto pt-2 font-bold whitespace-nowrap text-vino ${tamanioValor}`}
      >
        {valor}
      </p>
    </div>
  );
}

function CategoriaEstadisticas({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-4 text-xs font-bold uppercase tracking-widest text-carbon/50">
        {titulo}
      </h2>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {children}
      </div>
    </section>
  );
}

// Serie temporal del gasto estimado de la API (ver /gasto-anthropic/serie
// en backend/src/admin.ts): rango y agrupación elegibles.
const RANGOS_GASTO: { id: RangoGasto; etiqueta: string }[] = [
  { id: "mes", etiqueta: "Último mes" },
  { id: "anio", etiqueta: "Último año" },
  { id: "todo", etiqueta: "Todo" },
];
const GRANULARIDADES_GASTO: { id: GranularidadGasto; etiqueta: string }[] = [
  { id: "dia", etiqueta: "Por día" },
  { id: "mes", etiqueta: "Por mes" },
  { id: "anio", etiqueta: "Por año" },
];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function etiquetaGasto(periodo: string, g: GranularidadGasto, larga: boolean): string {
  const [a, m, d] = periodo.split("-");
  if (g === "anio") return a;
  if (g === "mes") return larga ? `${MESES_CORTOS[Number(m) - 1]} ${a}` : `${MESES_CORTOS[Number(m) - 1]} ${a.slice(2)}`;
  return larga ? `${d}/${m}/${a}` : `${d}/${m}`;
}

function SerieGastoApi() {
  const [rango, setRango] = useState<RangoGasto>("mes");
  const [granularidad, setGranularidad] = useState<GranularidadGasto>("dia");
  const [datos, setDatos] = useState<SerieGasto | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError(false);
    obtenerSerieGastoAdmin(rango, granularidad)
      .then((d) => vigente && setDatos(d))
      .catch(() => vigente && setError(true))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [rango, granularidad]);

  const puntos = datos?.puntos ?? [];
  const g = datos?.granularidad ?? granularidad;
  const total = puntos.reduce((s, p) => s + p.costo, 0);
  const conGasto = puntos.filter((p) => p.costo > 0).length;
  const usd2 = (v: number) =>
    `US$ ${v.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const ajustes = datos?.ajustes ?? [];

  const boton = (activo: boolean) =>
    `cursor-pointer rounded-full border px-3 py-1 font-bold transition-colors ${
      activo
        ? "border-vino bg-vino text-white"
        : "border-carbon/15 bg-white text-carbon/60 hover:border-vino hover:text-vino"
    }`;

  return (
    <section className="-mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2 text-xs">
        {RANGOS_GASTO.map((r) => (
          <button key={r.id} type="button" onClick={() => setRango(r.id)} className={boton(rango === r.id)}>
            {r.etiqueta}
          </button>
        ))}
        <select
          value={granularidad}
          onChange={(e) => setGranularidad(e.target.value as GranularidadGasto)}
          className="cursor-pointer rounded-full border border-carbon/15 bg-white px-3 py-1 font-bold text-carbon/70"
          aria-label="Agrupar por"
        >
          {GRANULARIDADES_GASTO.map((gr) => (
            <option key={gr.id} value={gr.id}>
              {gr.etiqueta}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p className="rounded-2xl bg-white p-4 text-sm text-vino">No se pudo cargar la serie de gasto.</p>
      )}
      {datos && (
        <div className={cargando ? "opacity-60" : ""}>
          <GraficoSerieTemporal
            titulo="Gasto estimado de la API"
            subtitulo={`${usd2(total)} en el período · ${conGasto} de ${puntos.length} ${
              g === "dia" ? "días" : g === "mes" ? "meses" : "años"
            } con gasto`}
            etiquetas={puntos.map((p) => etiquetaGasto(p.periodo, g, false))}
            etiquetasLargas={puntos.map((p) => etiquetaGasto(p.periodo, g, true))}
            series={[{ nombre: "Gasto", color: "#691824", valores: puntos.map((p) => p.costo) }]}
            modo="barras"
            topeMinimoBarras={0}
            formatearValor={usd2}
            pie={
              ajustes.length > 0 &&
              `No incluye ${ajustes.length === 1 ? "el ajuste manual" : "los ajustes manuales"} de ${ajustes
                .map((a) => `${usd2(a.costo)} (${etiquetaGasto(a.fecha, "dia", true)})`)
                .join(", ")}: gasto previo a que se empezara a registrar por corrida, que sí cuenta en "Gasto total".`
            }
          />
        </div>
      )}
    </section>
  );
}

// ── Red societaria (métricas de teoría de grafos) ────────────────────────
// Cifras calculadas cada mañana por el backend (ver backend/src/redMetricas.ts).
// La red: personas y sociedades unidas por vínculos de socio/autoridad, sin
// escribanos ni socios jurídicos sin resolver, solo entidades visibles.

const ORDEN_GRADOS = ["1", "2", "3-4", "5-9", "10+"];

function RankingRed({
  titulo,
  explicacion,
  filas,
  ruta,
  formato,
}: {
  titulo: string;
  explicacion: string;
  filas: FilaRankingRed[] | undefined;
  ruta: "persona" | "sociedad";
  formato: (v: number) => string;
}) {
  return (
    <div className="rounded-3xl bg-white p-7">
      <p className="font-bold">{titulo}</p>
      <p className="mt-1 text-xs text-carbon/50">{explicacion}</p>
      <ol className="mt-4 space-y-2 text-sm">
        {(filas ?? []).map((f, i) => (
          <li key={f.id} className="flex items-baseline gap-3">
            <span className="w-5 shrink-0 text-right text-carbon/40">{i + 1}</span>
            <Link
              to={`/${ruta}/${f.id}`}
              className="min-w-0 flex-1 truncate hover:text-vino hover:underline"
              title={f.nombre}
            >
              {f.nombre}
            </Link>
            <span className="shrink-0 font-bold text-vino">{formato(f.valor)}</span>
          </li>
        ))}
        {filas && filas.length === 0 && <li className="text-carbon/50">Sin datos.</li>}
      </ol>
    </div>
  );
}

function SeccionRed({ onDatos }: { onDatos: (r: MetricasRedAdmin | null) => void }) {
  const [red, setRed] = useState<MetricasRedAdmin | null>(null);
  const [error, setError] = useState(false);
  const [recalculando, setRecalculando] = useState(false);

  function cargar() {
    obtenerMetricasRedAdmin()
      .then((r) => {
        setRed(r);
        setError(false);
      })
      .catch(() => setError(true));
  }
  useEffect(cargar, []);
  useEffect(() => onDatos(red), [red, onDatos]);

  function recalcular() {
    setRecalculando(true);
    recalcularMetricasRedAdmin()
      .then(cargar)
      .catch(() => setError(true))
      .finally(() => setRecalculando(false));
  }

  const g = red?.globales ?? null;
  const num = (n: number | undefined) => (n === undefined ? "…" : n.toLocaleString("es-AR"));
  const dec = (n: number | undefined, d = 1) =>
    n === undefined ? "…" : n.toLocaleString("es-AR", { maximumFractionDigits: d, minimumFractionDigits: d });
  const pct = (n: number | undefined) =>
    n === undefined ? "…" : `${(n * 100).toLocaleString("es-AR", { maximumFractionDigits: 1 })} %`;
  // PageRank como "veces el promedio": el promedio es 1/nodos.
  const vecesPromedio = (v: number) => (g ? `${dec(v * g.nodos)}×` : "…");
  const fmtIntermediacion = (v: number) =>
    `${(v * 100).toLocaleString("es-AR", { maximumFractionDigits: 3, minimumFractionDigits: 3 })} %`;

  const maxDist = g ? Math.max(...Object.values(g.distribucionGradoPersonas)) : 1;

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-carbon/50">
          Red societaria
        </h2>
        <div className="flex items-center gap-3 text-xs text-carbon/50">
          {red?.calculadoEl && (
            <span>
              Calculado el{" "}
              {new Date(red.calculadoEl).toLocaleString("es-AR", {
                timeZone: "America/Argentina/Mendoza",
                dateStyle: "short",
                timeStyle: "short",
              })}
            </span>
          )}
          <button
            type="button"
            onClick={recalcular}
            disabled={recalculando}
            className="cursor-pointer rounded-full border border-vino px-3 py-1 font-bold text-vino transition-colors hover:bg-vino hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {recalculando ? "Recalculando…" : "Recalcular"}
          </button>
        </div>
      </div>

      {error && (
        <p className="mb-4 text-sm font-bold text-red-600">
          No se pudieron cargar las métricas de la red.
        </p>
      )}
      {red && !g && !error && (
        <p className="mb-4 text-sm text-carbon/60">
          Todavía no se calcularon. Apretá “Recalcular”.
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <TarjetaEstadistica etiqueta="Personas en la red" valor={num(g?.personas)} />
        <TarjetaEstadistica etiqueta="Sociedades en la red" valor={num(g?.sociedades)} />
        <TarjetaEstadistica etiqueta="Vínculos únicos" valor={num(g?.aristas)} />
        <TarjetaEstadistica etiqueta="Islas (componentes)" valor={num(g?.componentes)} />
        <TarjetaEstadistica
          etiqueta="Isla gigante"
          valor={g ? `${num(g.islaGigante.nodos)} (${pct(g.islaGigante.porcentaje)})` : "…"}
          tamanioValor="text-2xl"
        />
        <TarjetaEstadistica
          etiqueta="Distancia promedio en la isla gigante"
          valor={g ? `${dec(g.distanciaPromedio)} saltos` : "…"}
          tamanioValor="text-2xl"
        />
        <TarjetaEstadistica
          etiqueta="Diámetro de la isla gigante"
          valor={g ? `${num(g.diametro)} saltos` : "…"}
          tamanioValor="text-2xl"
        />
        <TarjetaEstadistica
          etiqueta="Personas en 2 o más sociedades"
          valor={num(g?.personasEnVariasSociedades)}
        />
        <TarjetaEstadistica
          etiqueta="Comunidades en la isla gigante"
          valor={num(g?.comunidadesEnIslaGigante)}
        />
        <TarjetaEstadistica etiqueta="Núcleo k máximo" valor={num(g?.kcoreMaximo)} />
      </div>

      {g && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl bg-white p-7">
            <p className="font-bold">¿En cuántas sociedades participa cada persona?</p>
            <div className="mt-4 space-y-2 text-sm">
              {ORDEN_GRADOS.filter((k) => g.distribucionGradoPersonas[k] !== undefined).map((k) => {
                const v = g.distribucionGradoPersonas[k];
                return (
                  <div key={k} className="flex items-center gap-3">
                    <span className="w-10 shrink-0 text-right text-carbon/60">{k}</span>
                    <div className="h-4 flex-1 rounded-full bg-humo">
                      <div
                        className="h-4 rounded-full bg-vino"
                        style={{ width: `${Math.max(1, (v / maxDist) * 100)}%` }}
                      />
                    </div>
                    <span className="w-28 shrink-0 text-right font-bold">
                      {num(v)} <span className="font-normal text-carbon/50">({pct(v / g.personas)})</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="rounded-3xl bg-white p-7">
            <p className="font-bold">Las islas más grandes</p>
            <p className="mt-1 text-xs text-carbon/50">
              Cantidad de personas y sociedades conectadas entre sí, sin vínculo con el resto.
            </p>
            <p className="mt-4 text-sm">
              {g.componentesMayores.map((t) => num(t)).join(" · ")}
            </p>
            <p className="mt-4 text-xs text-carbon/50">
              La red no incluye escribanos (intervienen en cientos de sociedades sin
              tener relación con ellas) ni socios jurídicos sin resolver, y solo
              cuenta entidades visibles. Un “salto” es pasar de una persona a una
              sociedad o viceversa.
            </p>
          </div>
        </div>
      )}

      {g && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
          <RankingRed
            titulo="Personas en más sociedades"
            explicacion="Grado: cantidad de sociedades distintas en las que la persona es o fue socia o autoridad."
            filas={red?.rankings.personasPorGrado}
            ruta="persona"
            formato={(v) => num(v)}
          />
          <RankingRed
            titulo="Personas puente"
            explicacion="Intermediación: porcentaje de los caminos más cortos de la red que pasan por la persona. Conecta grupos que de otro modo no se tocarían."
            filas={red?.rankings.personasPorIntermediacion}
            ruta="persona"
            formato={fmtIntermediacion}
          />
          <RankingRed
            titulo="Sociedades con más vínculos"
            explicacion="Grado: cantidad de personas y sociedades distintas vinculadas."
            filas={red?.rankings.sociedadesPorGrado}
            ruta="sociedad"
            formato={(v) => num(v)}
          />
          <RankingRed
            titulo="Sociedades puente"
            explicacion="Intermediación: porcentaje de los caminos más cortos de la red que pasan por la sociedad."
            filas={red?.rankings.sociedadesPorIntermediacion}
            ruta="sociedad"
            formato={fmtIntermediacion}
          />
          <RankingRed
            titulo="Sociedades más centrales (PageRank)"
            explicacion="Importancia según con quién está conectada, en veces el promedio de la red."
            filas={red?.rankings.sociedadesPorPagerank}
            ruta="sociedad"
            formato={vecesPromedio}
          />
        </div>
      )}
    </section>
  );
}

function TabEstadisticas() {
  const [est, setEst] = useState<EstadisticasAdmin | null>(null);
  const [gasto, setGasto] = useState<GastoAnthropic | null>(null);
  const [red, setRed] = useState<MetricasRedAdmin | null>(null);
  const [evolucion, setEvolucion] = useState<EvolucionAdmin | null>(null);
  const [uso, setUso] = useState<UsoAdmin | null>(null);
  const [generandoPdf, setGenerandoPdf] = useState(false);
  const [errorPdf, setErrorPdf] = useState(false);

  async function descargarPdf() {
    if (!est) return;
    setGenerandoPdf(true);
    setErrorPdf(false);
    try {
      const { exportarEstadisticasAdminPDF } = await import("../lib/exportarAdmin");
      await exportarEstadisticasAdminPDF({ est, gasto, red, evolucion, uso });
    } catch {
      setErrorPdf(true);
    } finally {
      setGenerandoPdf(false);
    }
  }

  useEffect(() => {
    obtenerEstadisticasAdmin()
      .then(setEst)
      .catch(() => setEst(null));
    // Consulta aparte: pega a la API de Anthropic (externa), no debe
    // bloquear ni tumbar el resto del panel si tarda o falla.
    obtenerGastoAnthropicAdmin()
      .then(setGasto)
      .catch(() => setGasto(null));
  }, []);

  const fmt = (n: number | undefined) =>
    n === undefined ? "…" : n.toLocaleString("es-AR");

  return (
    <div className="mt-6 space-y-10">
      <div className="flex flex-wrap items-center justify-end gap-3 text-xs">
        {errorPdf && <span className="font-bold text-red-600">No se pudo generar el PDF.</span>}
        {!est && <span className="text-carbon/50">Cargando estadísticas…</span>}
        <button
          type="button"
          onClick={descargarPdf}
          disabled={!est || generandoPdf}
          title="Todas las cifras y gráficos de esta pestaña, tal como están ahora (la evolución con el rango elegido)"
          className="cursor-pointer rounded-full bg-vino px-4 py-2 font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {generandoPdf ? "Generando PDF…" : "Descargar PDF"}
        </button>
      </div>

      <CategoriaEstadisticas titulo="Base de datos">
        <TarjetaEstadistica
          etiqueta="Personas físicas ocultas"
          valor={fmt(est?.baseDeDatos.personasOcultas)}
        />
        <TarjetaEstadistica
          etiqueta="Sociedades ocultas"
          valor={fmt(est?.baseDeDatos.sociedadesOcultas)}
        />
        <TarjetaEstadistica
          etiqueta="Boletines extraídos"
          valor={fmt(est?.baseDeDatos.boletinesExtraidos)}
        />
        <TarjetaEstadistica
          etiqueta="Emails en la base"
          valor={fmt(est?.baseDeDatos.emailsEnBase)}
        />
      </CategoriaEstadisticas>

      <CategoriaEstadisticas titulo="Últimos datos cargados">
        <TarjetaEstadistica
          etiqueta="Fecha del último boletín"
          valor={est ? fecha(est.ultimosDatosCargados.fecha) : "…"}
          tamanioValor="text-2xl"
        />
        <TarjetaEstadistica
          etiqueta="Sociedades nuevas"
          valor={fmt(est?.ultimosDatosCargados.sociedadesNuevas)}
        />
        <TarjetaEstadistica
          etiqueta="Personas físicas nuevas"
          valor={fmt(est?.ultimosDatosCargados.personasNuevas)}
        />
        <TarjetaEstadistica
          etiqueta="Sociedades actualizadas"
          valor={fmt(est?.ultimosDatosCargados.sociedadesActualizadas)}
        />
        <TarjetaEstadistica
          etiqueta="Personas actualizadas"
          valor={fmt(est?.ultimosDatosCargados.personasActualizadas)}
        />
      </CategoriaEstadisticas>

      <CategoriaEstadisticas titulo="Gasto API">
        <TarjetaEstadistica
          etiqueta="Gasto total"
          valor={fmtUSD(gasto?.total)}
          tamanioValor="text-2xl"
        />
        <TarjetaEstadistica
          etiqueta="Últimos 30 días"
          valor={fmtUSD(gasto?.ultimos30Dias)}
          tamanioValor="text-2xl"
        />
        <TarjetaEstadistica
          etiqueta="Hoy"
          valor={fmtUSD(gasto?.hoy)}
          tamanioValor="text-2xl"
        />
        <TarjetaEstadistica
          etiqueta="Media diaria"
          valor={fmtUSD(gasto?.mediaDiaria)}
          tamanioValor="text-2xl"
        />
        <TarjetaEstadistica
          etiqueta="Media mensual"
          valor={fmtUSD(gasto?.mediaMensual)}
          tamanioValor="text-2xl"
        />
      </CategoriaEstadisticas>

      <SerieGastoApi />

      <SeccionRed onDatos={setRed} />

      <CategoriaEstadisticas titulo="Usuarios">
        <TarjetaEstadistica
          etiqueta="Usuarios registrados"
          valor={fmt(est?.usuarios.registrados)}
        />
        <TarjetaEstadistica etiqueta="Leads" valor={fmt(est?.usuarios.leads)} />
        <TarjetaEstadistica
          etiqueta="Búsquedas"
          valor={fmt(est?.usuarios.busquedas)}
        />
        <TarjetaEstadistica
          etiqueta="Descargas"
          valor={fmt(est?.usuarios.descargas)}
        />
        <TarjetaEstadistica
          etiqueta="Notificaciones activas"
          valor={fmt(est?.usuarios.notificacionesActivas)}
        />
        <TarjetaEstadistica
          etiqueta="Cuentas eliminadas"
          valor={fmt(est?.usuarios.cuentasEliminadas)}
        />
        <TarjetaEstadistica
          etiqueta="Eliminadas (últimos 30 días)"
          valor={fmt(est?.usuarios.cuentasEliminadas30d)}
        />
      </CategoriaEstadisticas>

      <SeccionEvolucion onDatos={setEvolucion} />

      <SeccionUso onDatos={setUso} />
    </div>
  );
}

function Toggle({
  activo,
  disabled,
  onClick,
}: {
  activo: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      disabled={disabled}
      onClick={onClick}
      className={`relative h-8 w-14 shrink-0 cursor-pointer rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        activo ? "bg-vino" : "bg-carbon/20"
      }`}
    >
      <span
        className={`absolute top-1 left-0 h-6 w-6 rounded-full bg-white shadow transition-transform ${
          activo ? "translate-x-7" : "translate-x-1"
        }`}
      />
    </button>
  );
}

function TabConfiguracion() {
  const [modoSoloAdmin, setModoSoloAdmin] = useState<boolean | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    obtenerConfiguracionAdmin()
      .then((d) => setModoSoloAdmin(d.modoSoloAdmin))
      .catch(() => setModoSoloAdmin(false));
  }, []);

  function alAlternar() {
    if (modoSoloAdmin === null) return;
    const nuevoValor = !modoSoloAdmin;
    setModoSoloAdmin(nuevoValor);
    setGuardando(true);
    actualizarModoSoloAdmin(nuevoValor)
      .catch(() => setModoSoloAdmin(!nuevoValor))
      .finally(() => setGuardando(false));
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="rounded-3xl bg-white p-7">
        <div className="flex items-center justify-between gap-6">
          <div>
            <p className="font-bold">Modo solo administradores</p>
            <p className="mt-1.5 max-w-xl text-sm text-carbon/60">
              Mientras esté activo, la búsqueda avanzada, la exploración del
              grafo y el buscador de la portada quedan ocultos e inaccesibles
              para cualquier visitante que no sea administrador.
            </p>
          </div>
          <Toggle
            activo={modoSoloAdmin ?? false}
            disabled={modoSoloAdmin === null || guardando}
            onClick={alAlternar}
          />
        </div>
      </div>

      <TablaProcesos />
    </div>
  );
}

// Procesos automáticos del servidor (ver backend/src/procesos.ts). El
// interruptor pausa solo el horario automático: "Ejecutar" funciona igual
// con el proceso pausado.
function TablaProcesos() {
  const [procesos, setProcesos] = useState<ProcesoAdmin[] | null>(null);
  const [error, setError] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [mensajes, setMensajes] = useState<
    Record<string, { texto: string; error: boolean }>
  >({});

  useEffect(() => {
    obtenerProcesosAdmin()
      .then((d) => setProcesos(d.procesos))
      .catch(() => setError(true));
  }, []);

  function avisar(id: string, texto: string, esError: boolean) {
    setMensajes((m) => ({ ...m, [id]: { texto, error: esError } }));
  }

  function alEjecutar(p: ProcesoAdmin) {
    setOcupado(p.id);
    avisar(p.id, "", false);
    ejecutarProcesoAdmin(p.id)
      .then((r) => avisar(p.id, r.mensaje, false))
      .catch((e: Error) => avisar(p.id, e.message, true))
      .finally(() => setOcupado(null));
  }

  function alAlternar(p: ProcesoAdmin) {
    if (p.activo === null) return;
    setOcupado(p.id);
    cambiarProcesoAdmin(p.id, !p.activo)
      .then((d) => {
        setProcesos(d.procesos);
        avisar(
          p.id,
          p.activo
            ? "Pausado: no va a correr solo hasta que lo reactives."
            : "Reactivado: vuelve a correr en su horario.",
          false,
        );
      })
      .catch((e: Error) => avisar(p.id, e.message, true))
      .finally(() => setOcupado(null));
  }

  return (
    <div className="rounded-3xl bg-white p-7">
      <p className="font-bold">Procesos automáticos</p>
      <p className="mt-1.5 max-w-2xl text-sm text-carbon/60">
        Lo que el servidor corre solo, en hora de Mendoza. El interruptor pausa
        el horario automático hasta que lo vuelvas a activar; "Ejecutar" lo
        corre ahora aunque esté pausado.
      </p>
      {error && (
        <p className="mt-4 text-sm font-bold text-red-600">
          No se pudieron cargar los procesos.
        </p>
      )}
      {procesos && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-widest text-carbon/50">
              <tr>
                <th className="pb-2 pr-4">Nombre</th>
                <th className="pb-2 pr-4">Cuándo</th>
                <th className="pb-2 pr-4">Detalle</th>
                <th className="pb-2 pr-4" />
                <th className="pb-2 text-right">Activo</th>
              </tr>
            </thead>
            <tbody>
              {procesos.map((p) => {
                const msj = mensajes[p.id];
                return (
                  <tr key={p.id} className="border-t border-carbon/10 align-top">
                    <td className="py-3 pr-4 font-bold">
                      {p.nombre}
                      {p.activo === false && (
                        <span className="mt-1 block w-fit rounded-full bg-carbon/10 px-2 py-0.5 text-xs font-bold text-carbon/60">
                          Pausado
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4">{p.cuando}</td>
                    <td className="py-3 pr-4 text-carbon/70">
                      {p.detalle}
                      {msj?.texto && (
                        <span
                          className={`mt-1.5 block font-bold ${msj.error ? "text-red-600" : "text-vino"}`}
                        >
                          {msj.texto}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => alEjecutar(p)}
                        disabled={ocupado !== null}
                        className="cursor-pointer rounded-full bg-vino px-4 py-2 text-sm font-bold whitespace-nowrap text-white transition-colors hover:bg-vino-oscuro disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {ocupado === p.id ? "Ejecutando…" : "Ejecutar"}
                      </button>
                    </td>
                    <td className="py-3 text-right">
                      <span
                        className="inline-block"
                        title={
                          p.activo === null
                            ? "No disponible en este entorno"
                            : undefined
                        }
                      >
                        <Toggle
                          activo={p.activo ?? false}
                          disabled={p.activo === null || ocupado !== null}
                          onClick={() => alAlternar(p)}
                        />
                      </span>
                    </td>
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

// Plantilla del aviso de baja de datos personales (habeas data). Devuelve el
// asunto y el cuerpo en texto plano, listos para editar a mano antes de
// enviar. Los IDs son los de las fichas ya dadas de baja: sirven para que la
// persona verifique que la ficha ya no existe.
const SITIO_PUBLICO = "https://ingcome.com.ar";

function plantillaBajaDatos(datos: {
  nombre: string;
  nombreCompleto: string;
  personaId: string;
  sociedadIds: string;
}): { asunto: string; cuerpo: string } {
  const ids = (txt: string) =>
    txt
      .split(/[\s,;]+/)
      .map((x) => x.trim())
      .filter((x) => /^\d+$/.test(x));
  const links = [
    ...ids(datos.personaId).map((id) => `* ${SITIO_PUBLICO}/persona/${id}`),
    ...ids(datos.sociedadIds).map((id) => `* ${SITIO_PUBLICO}/sociedad/${id}`),
  ];
  const nombre = datos.nombre.trim() || "[nombre]";
  const completo = datos.nombreCompleto.trim() || "[nombre completo]";
  const bloqueLinks = links.length
    ? `Adjuntamos el link de la ficha de la persona física, de sociedad para que corrobore su supresión:\n\n${links.join("\n")}\n\n`
    : "";
  return {
    asunto: "Baja de datos personales - INGcome",
    cuerpo:
      `Buenas tardes ${nombre}\n` +
      `Conforme a su petición hemos suprimido la información acerca de “${completo}” eliminando su ficha de persona física, relaciones con sociedades y otras personas físicas.\n\n` +
      bloqueLinks +
      `Así mismo el día de la fecha se han enviado las peticiones de desindexación correspondientes.\n\n` +
      `Atte. equipo de privacidad INGcome`,
  };
}

// Los mails se programan en hora de Mendoza (UTC-3, sin horario de verano):
// el input datetime-local no trae zona, así que se le agrega acá.
function aIsoMendoza(valorLocal: string): string {
  return new Date(`${valorLocal}:00-03:00`).toISOString();
}

function formatoMendoza(iso: string): string {
  return new Date(iso).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Mendoza",
    dateStyle: "short",
    timeStyle: "short",
  });
}

const ETIQUETA_ESTADO_MAIL: Record<MailProgramado["estado"], string> = {
  programado: "Programado",
  enviado: "Enviado",
  cancelado: "Cancelado",
  error: "Falló",
};

// Mail suelto a mano, sin ligar a ningún flujo automático de la app -- sale
// siempre desde privacidad@ingcome.com.ar (ver enviarMailPersonalizado en
// backend/src/mail.ts), con el cuerpo tipeado acá insertado dentro del
// mismo layout de marca (header vino + "INGcome") que usan el resto de los
// mails transaccionales.
// Envío del mail del Índice mensual a la lista 'indice_mensual'. El backend
// rechaza un segundo envío real del mismo mes (indice_envios, migración 064).
function MailIndiceMensual() {
  const { usuario } = useAuth();
  const [estado, setEstado] = useState<EstadoMailIndice | null>(null);
  const [periodo, setPeriodo] = useState("");
  const [mailPrueba, setMailPrueba] = useState(usuario?.mail ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState<{ ok: boolean; texto: string } | null>(null);

  function cargar() {
    obtenerEstadoMailIndice()
      .then((e) => {
        setEstado(e);
        setPeriodo((p) => p || e.ultimoPeriodo || "");
      })
      .catch(() => {});
  }
  useEffect(cargar, []);

  const yaEnviado = estado?.envios.some((e) => e.periodo === periodo && !e.prueba) ?? false;

  function correr(accion: () => Promise<string>) {
    setOcupado(true);
    setResultado(null);
    accion()
      .then((texto) => setResultado({ ok: true, texto }))
      .catch((e: Error) => setResultado({ ok: false, texto: e.message }))
      .finally(() => {
        setOcupado(false);
        cargar();
      });
  }

  function alEnviarPrueba() {
    correr(() => enviarPruebaIndice(periodo, mailPrueba.trim()).then((r) => `Prueba enviada a ${r.mail}.`));
  }

  function alEnviarLista() {
    if (!estado) return;
    const ok = window.confirm(
      `¿Mandar el Índice de ${periodo} a ${estado.suscriptores} suscriptores? Solo se puede enviar una vez por mes.`,
    );
    if (!ok) return;
    correr(() =>
      enviarIndiceALista(periodo).then(
        (r) => `Enviado a ${r.enviados} suscriptores${r.fallidos ? `; fallaron ${r.fallidos}` : ""}.`,
      ),
    );
  }

  return (
    <div className="rounded-3xl bg-white p-7">
      <p className="font-bold">Mail del Índice mensual</p>
      <p className="mt-1.5 text-sm text-carbon/60">
        {estado ? `${estado.suscriptores} suscriptores en la lista.` : "Cargando…"} Cada uno recibe
        su propio link de baja.
      </p>
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block font-bold">Mes</span>
          <input
            type="month"
            value={periodo}
            max={estado?.ultimoPeriodo ?? undefined}
            onChange={(e) => setPeriodo(e.target.value)}
            className="rounded-full border border-carbon/15 px-4 py-2"
          />
        </label>
        <a
          href={periodo ? urlVistaPreviaIndice(periodo) : undefined}
          target="_blank"
          rel="noreferrer"
          className="rounded-full border border-carbon/15 px-5 py-2 text-sm font-bold hover:bg-humo"
        >
          Vista previa
        </a>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="min-w-64 flex-1 text-sm">
          <span className="mb-1 block font-bold">Mandar prueba a</span>
          <input
            type="email"
            value={mailPrueba}
            onChange={(e) => setMailPrueba(e.target.value)}
            className="w-full rounded-full border border-carbon/15 px-4 py-2"
          />
        </label>
        <button
          type="button"
          disabled={ocupado || !periodo || !mailPrueba.trim()}
          onClick={alEnviarPrueba}
          className="rounded-full border border-vino px-5 py-2 text-sm font-bold text-vino disabled:opacity-40"
        >
          Enviar prueba
        </button>
        <button
          type="button"
          disabled={ocupado || !periodo || yaEnviado || !estado?.suscriptores}
          onClick={alEnviarLista}
          className="rounded-full bg-vino px-5 py-2 text-sm font-bold text-white disabled:opacity-40"
        >
          {yaEnviado ? "Ya enviado" : `Enviar a la lista (${estado?.suscriptores ?? 0})`}
        </button>
      </div>
      {resultado && (
        <p className={`mt-3 text-sm ${resultado.ok ? "text-green-700" : "text-vino"}`}>{resultado.texto}</p>
      )}
      {estado && estado.envios.length > 0 && (
        <table className="mt-5 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-widest text-carbon/50">
            <tr>
              <th className="py-1 font-bold">Mes</th>
              <th className="py-1 font-bold">Tipo</th>
              <th className="py-1 font-bold">Destinatarios</th>
              <th className="py-1 font-bold">Enviado</th>
            </tr>
          </thead>
          <tbody>
            {estado.envios.map((e) => (
              <tr key={e.enviadoEl} className="border-t border-carbon/10">
                <td className="py-1.5">{e.periodo}</td>
                <td className="py-1.5">{e.prueba ? "Prueba" : "Real"}</td>
                <td className="py-1.5">
                  {e.destinatarios}
                  {e.fallidos ? ` (fallaron ${e.fallidos})` : ""}
                </td>
                <td className="py-1.5">{formatoMendoza(e.enviadoEl)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function TabEmail() {
  const [destinatario, setDestinatario] = useState("");
  const [asunto, setAsunto] = useState("");
  const [cuerpo, setCuerpo] = useState("");
  const [bajaNombre, setBajaNombre] = useState("");
  const [bajaCompleto, setBajaCompleto] = useState("");
  const [bajaPersonaId, setBajaPersonaId] = useState("");
  const [bajaSociedadIds, setBajaSociedadIds] = useState("");
  const [enviarEl, setEnviarEl] = useState("");
  const [programados, setProgramados] = useState<MailProgramado[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<{
    ok: boolean;
    texto: string;
  } | null>(null);

  const formularioValido =
    destinatario.trim() && asunto.trim() && cuerpo.trim();

  function cargarPlantillaBaja() {
    const { asunto: a, cuerpo: c } = plantillaBajaDatos({
      nombre: bajaNombre,
      nombreCompleto: bajaCompleto,
      personaId: bajaPersonaId,
      sociedadIds: bajaSociedadIds,
    });
    setAsunto(a);
    setCuerpo(c);
    setResultado(null);
  }

  function cargarProgramados() {
    obtenerMailsProgramadosAdmin()
      .then((r) => setProgramados(r.mails))
      .catch(() => {});
  }

  useEffect(cargarProgramados, []);

  function limpiarFormulario() {
    setDestinatario("");
    setAsunto("");
    setCuerpo("");
    setEnviarEl("");
  }

  function alEnviar(e: React.FormEvent) {
    e.preventDefault();
    if (!formularioValido || enviando) return;
    setEnviando(true);
    setResultado(null);
    const programar = enviarEl !== "";
    const para = destinatario.trim();
    const pedido = programar
      ? programarMailAdmin(para, asunto.trim(), cuerpo, aIsoMendoza(enviarEl))
      : enviarMailPersonalizadoAdmin(para, asunto.trim(), cuerpo);
    pedido
      .then(() => {
        setResultado({
          ok: true,
          texto: programar
            ? `Mail programado para ${formatoMendoza(aIsoMendoza(enviarEl))} (hora de Mendoza), a ${para}.`
            : `Mail enviado a ${para}.`,
        });
        limpiarFormulario();
        cargarProgramados();
      })
      .catch((err) =>
        setResultado({
          ok: false,
          texto:
            programar && err instanceof Error
              ? err.message
              : "Hubo un error, probá de nuevo.",
        }),
      )
      .finally(() => setEnviando(false));
  }

  function alCancelar(id: string) {
    if (!window.confirm("¿Cancelar este mail programado?")) return;
    cancelarMailProgramadoAdmin(id)
      .then(() => setResultado({ ok: true, texto: "Mail cancelado." }))
      .catch((err) =>
        setResultado({
          ok: false,
          texto: err instanceof Error ? err.message : "No se pudo cancelar.",
        }),
      )
      .finally(cargarProgramados);
  }

  return (
    <div className="mt-6">
      <MailIndiceMensual />
      <div className="mt-6 rounded-3xl bg-white p-7">
        <p className="font-bold">Enviar mail</p>
        <p className="mt-1.5 text-sm text-carbon/60">
          Sale desde{" "}
          <span className="font-bold">privacidad@ingcome.com.ar</span>, con el
          cuerpo insertado dentro del layout de marca de INGcome.
        </p>
        <div className="mt-5 rounded-2xl border border-carbon/10 bg-humo/40 p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-carbon/50">
            Plantilla: baja de datos personales
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <input
              aria-label="Nombre para el saludo"
              value={bajaNombre}
              onChange={(e) => setBajaNombre(e.target.value)}
              placeholder="Nombre (saludo): Julián"
              className="rounded-lg border border-carbon/15 bg-white px-3 py-2 text-sm"
            />
            <input
              aria-label="Nombre completo de la persona dada de baja"
              value={bajaCompleto}
              onChange={(e) => setBajaCompleto(e.target.value)}
              placeholder="Nombre completo: Julián Micic de Rosas"
              className="rounded-lg border border-carbon/15 bg-white px-3 py-2 text-sm"
            />
            <input
              aria-label="ID de la ficha de persona"
              value={bajaPersonaId}
              onChange={(e) => setBajaPersonaId(e.target.value)}
              placeholder="ID de persona: 27405"
              className="rounded-lg border border-carbon/15 bg-white px-3 py-2 text-sm"
            />
            <input
              aria-label="IDs de las fichas de sociedad"
              value={bajaSociedadIds}
              onChange={(e) => setBajaSociedadIds(e.target.value)}
              placeholder="IDs de sociedad (separados por coma): 14985"
              className="rounded-lg border border-carbon/15 bg-white px-3 py-2 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={cargarPlantillaBaja}
            className="mt-3 cursor-pointer rounded-full border border-vino px-4 py-2 text-sm font-bold text-vino transition-colors hover:bg-vino hover:text-white"
          >
            Cargar plantilla
          </button>
          <p className="mt-2 text-xs text-carbon/50">
            Rellena asunto y cuerpo (podés editarlos antes de enviar). Los IDs
            son los de las fichas dadas de baja; si los dejás vacíos, el mail
            sale sin los links.
          </p>
        </div>
        <form onSubmit={alEnviar} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="mail-destinatario"
              className="text-xs font-bold uppercase tracking-widest text-carbon/50"
            >
              Destinatario
            </label>
            <input
              id="mail-destinatario"
              type="email"
              required
              value={destinatario}
              onChange={(e) => setDestinatario(e.target.value)}
              placeholder="persona@ejemplo.com"
              className="mt-1.5 w-full rounded-lg border border-carbon/15 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="mail-asunto"
              className="text-xs font-bold uppercase tracking-widest text-carbon/50"
            >
              Asunto
            </label>
            <input
              id="mail-asunto"
              type="text"
              required
              value={asunto}
              onChange={(e) => setAsunto(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-carbon/15 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="mail-cuerpo"
              className="text-xs font-bold uppercase tracking-widest text-carbon/50"
            >
              Cuerpo del mail
            </label>
            <textarea
              id="mail-cuerpo"
              required
              rows={10}
              value={cuerpo}
              onChange={(e) => setCuerpo(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-carbon/15 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="mail-enviar-el"
              className="text-xs font-bold uppercase tracking-widest text-carbon/50"
            >
              Programar envío (opcional)
            </label>
            <input
              id="mail-enviar-el"
              type="datetime-local"
              value={enviarEl}
              onChange={(e) => setEnviarEl(e.target.value)}
              className="mt-1.5 rounded-lg border border-carbon/15 px-3 py-2 text-sm"
            />
            {enviarEl && (
              <button
                type="button"
                onClick={() => setEnviarEl("")}
                className="ml-3 cursor-pointer text-xs font-bold text-vino underline"
              >
                Quitar y enviar ahora
              </button>
            )}
            <p className="mt-1.5 text-xs text-carbon/50">
              Hora de Mendoza. Vacío = se envía ahora. Hasta 30 días hacia
              adelante.
            </p>
          </div>
          {resultado && (
            <p
              className={`text-sm font-bold ${resultado.ok ? "text-vino" : "text-red-600"}`}
            >
              {resultado.texto}
            </p>
          )}
          <button
            type="submit"
            disabled={!formularioValido || enviando}
            className="cursor-pointer rounded-full bg-vino px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-vino-oscuro disabled:cursor-not-allowed disabled:opacity-60"
          >
            {enviando ? (enviarEl ? "Programando…" : "Enviando…") : enviarEl ? "Programar" : "Enviar"}
          </button>
        </form>
      </div>

      {programados.length > 0 && (
        <div className="mt-6 rounded-3xl bg-white p-7">
          <p className="font-bold">Mails programados</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-widest text-carbon/50">
                <tr>
                  <th className="pb-2 pr-4">Se envía</th>
                  <th className="pb-2 pr-4">Destinatario</th>
                  <th className="pb-2 pr-4">Asunto</th>
                  <th className="pb-2 pr-4">Estado</th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody>
                {programados.map((m) => (
                  <tr key={m.id} className="border-t border-carbon/10 align-top">
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {formatoMendoza(m.enviarEl)}
                    </td>
                    <td className="py-2 pr-4">{m.destinatario}</td>
                    <td className="py-2 pr-4">{m.asunto}</td>
                    <td
                      className={`py-2 pr-4 font-bold ${m.estado === "error" ? "text-red-600" : ""}`}
                      title={m.detalle ?? undefined}
                    >
                      {ETIQUETA_ESTADO_MAIL[m.estado]}
                      {m.estado === "error" && m.detalle && (
                        <span className="block text-xs font-normal">
                          {m.detalle}
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-right">
                      {m.estado === "programado" && (
                        <button
                          type="button"
                          onClick={() => alCancelar(m.id)}
                          className="cursor-pointer text-xs font-bold text-vino underline"
                        >
                          Cancelar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

const POR_PAGINA = 100;

type SubPestana =
  | "sociedades"
  | "personas"
  | "usuarios"
  | "leads"
  | "solicitudes-informe"
  | "socios-juridicos";

const SUBPESTANAS: { id: SubPestana; etiqueta: string }[] = [
  { id: "sociedades", etiqueta: "Sociedades" },
  { id: "personas", etiqueta: "Personas físicas" },
  { id: "usuarios", etiqueta: "Usuarios" },
  { id: "leads", etiqueta: "Leads" },
  { id: "solicitudes-informe", etiqueta: "Informes pedidos" },
  { id: "socios-juridicos", etiqueta: "Socios jurídicos" },
];

// Sub-pestañas que muestran la barra de búsqueda, con el placeholder de cada
// una (qué campos busca de verdad el backend en cada tabla).
const PLACEHOLDER_BUSQUEDA: Partial<Record<SubPestana, string>> = {
  sociedades: "Buscar sociedad por nombre o CUIT…",
  personas: "Buscar persona por nombre, CUIT o DNI…",
  "socios-juridicos": "Buscar socio jurídico por nombre o CUIT…",
};

function TabDatos() {
  const [sub, setSub] = useState<SubPestana>("sociedades");
  // Una sola barra compartida: el texto sobrevive al cambiar entre
  // Sociedades / Personas / Socios jurídicos, para buscar el mismo nombre en
  // los tres lados sin volver a tipearlo.
  const [busqueda, setBusqueda] = useState("");
  // Versión con debounce, la que dispara pedidos al backend: sin esto cada
  // tecla sería un request.
  const [busquedaAplicada, setBusquedaAplicada] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setBusquedaAplicada(busqueda.trim()), 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  const placeholder = PLACEHOLDER_BUSQUEDA[sub];

  return (
    <div className="mt-6">
      {/* overflow-x-auto solo hasta sm: en desktop ya entran todas las
          pestañas en una línea. Sin esto (y sin shrink-0 en los botones) el
          <main> con overflow-hidden de más arriba directamente recortaba las
          últimas pestañas ("Usuarios", "Leads") fuera de pantalla en mobile,
          sin ninguna forma de llegar a ellas. */}
      <div className="mb-5 flex gap-2 overflow-x-auto sm:overflow-visible">
        {SUBPESTANAS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSub(s.id)}
            className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
              sub === s.id
                ? "bg-vino text-white"
                : "bg-white text-carbon/60 hover:bg-carbon/10"
            }`}
          >
            {s.etiqueta}
          </button>
        ))}
      </div>

      {placeholder && (
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="mb-5 w-full max-w-md rounded-full border border-carbon/10 bg-white px-5 py-2.5 text-sm"
        />
      )}

      {/* key = término: al cambiar la búsqueda la tabla se remonta, lo que
          vuelve a la página 1 sin un pedido intermedio con la página vieja. */}
      {sub === "sociedades" && (
        <TablaSociedades key={busquedaAplicada} busqueda={busquedaAplicada} />
      )}
      {sub === "personas" && (
        <TablaPersonas key={busquedaAplicada} busqueda={busquedaAplicada} />
      )}
      {sub === "usuarios" && <TablaUsuarios />}
      {sub === "leads" && <TablaLeads />}
      {sub === "solicitudes-informe" && <TablaSolicitudesInforme />}
      {/* Socios jurídicos filtra en el navegador (ya tiene todo cargado):
          recibe el texto sin debounce, el filtro es instantáneo y no pide
          nada al backend. */}
      {sub === "socios-juridicos" && <TablaSociosJuridicos busqueda={busqueda} />}
    </div>
  );
}

function Paginador({
  pagina,
  totalPaginas,
  onCambiar,
}: {
  pagina: number;
  totalPaginas: number;
  onCambiar: (p: number) => void;
}) {
  if (totalPaginas <= 1) return null;
  return (
    <div className="mt-5 flex items-center justify-center gap-4">
      <button
        type="button"
        disabled={pagina <= 1}
        onClick={() => onCambiar(pagina - 1)}
        className="cursor-pointer rounded-full bg-white px-5 py-2 text-sm font-bold text-carbon disabled:cursor-not-allowed disabled:opacity-40"
      >
        <FlechaIcon className="mr-1 scale-x-[-1]" /> Anterior
      </button>
      <span className="text-sm text-carbon/60">
        Página {pagina} de {totalPaginas}
      </span>
      <button
        type="button"
        disabled={pagina >= totalPaginas}
        onClick={() => onCambiar(pagina + 1)}
        className="cursor-pointer rounded-full bg-white px-5 py-2 text-sm font-bold text-carbon disabled:cursor-not-allowed disabled:opacity-40"
      >
        Siguiente <FlechaIcon className="ml-1" />
      </button>
    </div>
  );
}

function BotonOculta({
  oculta,
  onClick,
}: {
  oculta: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors ${
        oculta
          ? "bg-vino text-white hover:bg-vino-oscuro"
          : "bg-humo text-carbon/60 hover:bg-carbon/10"
      }`}
    >
      {oculta ? "Desocultar" : "Ocultar"}
    </button>
  );
}

function textoConteo(
  cargando: boolean,
  mostrados: number,
  total: number,
  busqueda: string,
): string {
  if (cargando) return "Cargando…";
  if (busqueda && total === 0) return `Sin resultados para "${busqueda}".`;
  const base = `Mostrando ${mostrados} de ${total.toLocaleString("es-AR")}`;
  return busqueda ? `${base} resultados para "${busqueda}"` : base;
}

function TablaSociedades({ busqueda }: { busqueda: string }) {
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<{
    total: number;
    sociedades: SociedadAdmin[];
  }>({
    total: 0,
    sociedades: [],
  });
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    // "vigente": si cambia la página antes de que vuelva la respuesta, la
    // vieja se descarta -- si no, una respuesta lenta podría pisar a una más
    // nueva y dejar en pantalla la página equivocada.
    let vigente = true;
    setCargando(true);
    obtenerSociedadesAdmin(POR_PAGINA, (pagina - 1) * POR_PAGINA, busqueda)
      .then((d) => vigente && setDatos(d))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [pagina, busqueda]);

  function alAlternarOculta(s: SociedadAdmin) {
    const nuevoValor = !s.oculta;
    setDatos((d) => ({
      ...d,
      sociedades: d.sociedades.map((x) =>
        x.id === s.id ? { ...x, oculta: nuevoValor } : x,
      ),
    }));
    alternarOcultaSociedad(s.id, nuevoValor).catch(() => {
      setDatos((d) => ({
        ...d,
        sociedades: d.sociedades.map((x) =>
          x.id === s.id ? { ...x, oculta: s.oculta } : x,
        ),
      }));
    });
  }

  const totalPaginas = Math.ceil(datos.total / POR_PAGINA);

  return (
    <div className="rounded-3xl bg-white p-7">
      <p className="mb-4 text-sm text-carbon/50">
        {textoConteo(cargando, datos.sociedades.length, datos.total, busqueda)}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1300px] text-left text-sm">
          <thead>
            <tr className="border-b border-carbon/10 text-xs uppercase tracking-widest text-carbon/50">
              <th className="py-3 pr-4">Nombre</th>
              <th className="py-3 pr-4">CUIT</th>
              <th className="py-3 pr-4">Clae principal</th>
              <th className="py-3 pr-4">Descripción del clae</th>
              <th className="py-3 pr-4">Constitución</th>
              <th className="py-3 pr-4">Socios</th>
              <th className="py-3 pr-4">Domicilio</th>
              <th className="py-3 pr-4">Domicilio electrónico</th>
              <th className="py-3">Visibilidad</th>
            </tr>
          </thead>
          <tbody>
            {datos.sociedades.map((s) => (
              <tr
                key={s.id}
                className={`border-b border-carbon/5 last:border-0 align-top ${s.oculta ? "opacity-50" : ""}`}
              >
                <td className="py-3 pr-4 font-bold">
                  <Link
                    to={`/sociedad/${s.id}`}
                    className="text-vino underline-offset-4 hover:underline"
                  >
                    {s.nombre}
                  </Link>
                </td>
                <td className="py-3 pr-4">
                  {s.cuit ? formatCuit(s.cuit) : dato(null)}
                </td>
                <td className="py-3 pr-4">{dato(s.claeGrupoNombre)}</td>
                <td className="py-3 pr-4">{dato(s.claeDescripcion)}</td>
                <td className="py-3 pr-4">{fecha(s.fechaConstitucion)}</td>
                <td className="py-3 pr-4">{dato(s.socios)}</td>
                <td className="py-3 pr-4">{dato(s.domicilioCompleto)}</td>
                <td className="py-3 pr-4">{dato(s.domicilioElectronico)}</td>
                <td className="py-3">
                  <BotonOculta
                    oculta={s.oculta}
                    onClick={() => alAlternarOculta(s)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginador
        pagina={pagina}
        totalPaginas={totalPaginas}
        onCambiar={setPagina}
      />
    </div>
  );
}

function TablaPersonas({ busqueda }: { busqueda: string }) {
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<{
    total: number;
    personas: PersonaAdmin[];
  }>({
    total: 0,
    personas: [],
  });
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    // Ver TablaSociedades: descarta respuestas de una página ya abandonada.
    let vigente = true;
    setCargando(true);
    obtenerPersonasAdmin(POR_PAGINA, (pagina - 1) * POR_PAGINA, busqueda)
      .then((d) => vigente && setDatos(d))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [pagina, busqueda]);

  function alAlternarOculta(p: PersonaAdmin) {
    const nuevoValor = !p.oculta;
    setDatos((d) => ({
      ...d,
      personas: d.personas.map((x) =>
        x.id === p.id ? { ...x, oculta: nuevoValor } : x,
      ),
    }));
    alternarOcultaPersona(p.id, nuevoValor).catch(() => {
      setDatos((d) => ({
        ...d,
        personas: d.personas.map((x) =>
          x.id === p.id ? { ...x, oculta: p.oculta } : x,
        ),
      }));
    });
  }

  const totalPaginas = Math.ceil(datos.total / POR_PAGINA);

  return (
    <div className="rounded-3xl bg-white p-7">
      <p className="mb-4 text-sm text-carbon/50">
        {textoConteo(cargando, datos.personas.length, datos.total, busqueda)}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1200px] text-left text-sm">
          <thead>
            <tr className="border-b border-carbon/10 text-xs uppercase tracking-widest text-carbon/50">
              <th className="py-3 pr-4">Nombre</th>
              <th className="py-3 pr-4">DNI</th>
              <th className="py-3 pr-4">CUIT</th>
              <th className="py-3 pr-4">Profesión</th>
              <th className="py-3 pr-4">Nacimiento</th>
              <th className="py-3 pr-4">Domicilio</th>
              <th className="py-3 pr-4">Domicilio electrónico</th>
              <th className="py-3">Visibilidad</th>
            </tr>
          </thead>
          <tbody>
            {datos.personas.map((p) => (
              <tr
                key={p.id}
                className={`border-b border-carbon/5 last:border-0 align-top ${p.oculta ? "opacity-50" : ""}`}
              >
                <td className="py-3 pr-4 font-bold">
                  <Link
                    to={`/persona/${p.id}`}
                    className="text-vino underline-offset-4 hover:underline"
                  >
                    {p.nombre}
                  </Link>
                </td>
                <td className="py-3 pr-4">{dato(p.documento)}</td>
                <td className="py-3 pr-4">
                  {p.cuit ? formatCuit(p.cuit) : dato(null)}
                </td>
                <td className="py-3 pr-4">{dato(p.profesion)}</td>
                <td className="py-3 pr-4">{fecha(p.fechaNacimiento)}</td>
                <td className="py-3 pr-4">{dato(p.domicilioCompleto)}</td>
                <td className="py-3 pr-4">{dato(p.domicilioElectronico)}</td>
                <td className="py-3">
                  <BotonOculta
                    oculta={p.oculta}
                    onClick={() => alAlternarOculta(p)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginador
        pagina={pagina}
        totalPaginas={totalPaginas}
        onCambiar={setPagina}
      />
    </div>
  );
}

function TablaUsuarios() {
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<{
    total: number;
    usuarios: UsuarioAdmin[];
  }>({
    total: 0,
    usuarios: [],
  });
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    setCargando(true);
    obtenerUsuariosAdmin(POR_PAGINA, (pagina - 1) * POR_PAGINA)
      .then(setDatos)
      .finally(() => setCargando(false));
  }, [pagina]);

  function alAlternarAdmin(usuario: UsuarioAdmin) {
    setDatos((d) => ({
      ...d,
      usuarios: d.usuarios.map((u) =>
        u.id === usuario.id ? { ...u, admin: !u.admin } : u,
      ),
    }));
    alternarAdminUsuario(usuario.id, !usuario.admin).catch(() => {
      // Si falla (ej. intentar auto-degradarse), se revierte el cambio optimista.
      setDatos((d) => ({
        ...d,
        usuarios: d.usuarios.map((u) =>
          u.id === usuario.id ? { ...u, admin: usuario.admin } : u,
        ),
      }));
    });
  }

  const totalPaginas = Math.ceil(datos.total / POR_PAGINA);

  return (
    <div className="rounded-3xl bg-white p-7">
      <p className="mb-4 text-sm text-carbon/50">
        {cargando
          ? "Cargando…"
          : `Mostrando ${datos.usuarios.length} de ${datos.total.toLocaleString("es-AR")}`}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead>
            <tr className="border-b border-carbon/10 text-xs uppercase tracking-widest text-carbon/50">
              <th className="py-3 pr-4">Nombre</th>
              <th className="py-3 pr-4">Mail</th>
              <th className="py-3 pr-4">Creado</th>
              <th className="py-3">Admin</th>
            </tr>
          </thead>
          <tbody>
            {datos.usuarios.map((u) => (
              <tr key={u.id} className="border-b border-carbon/5 last:border-0">
                <td className="py-3 pr-4 font-bold">
                  <Link
                    to={`/admin/usuarios/${u.id}`}
                    className="text-vino underline-offset-4 hover:underline"
                  >
                    {u.nombre}
                  </Link>
                </td>
                <td className="py-3 pr-4">{u.mail}</td>
                <td className="py-3 pr-4">{fecha(u.creadoEl.slice(0, 10))}</td>
                <td className="py-3">
                  <button
                    type="button"
                    onClick={() => alAlternarAdmin(u)}
                    className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors ${
                      u.admin
                        ? "bg-vino text-white hover:bg-vino-oscuro"
                        : "bg-humo text-carbon/60 hover:bg-carbon/10"
                    }`}
                  >
                    {u.admin ? "Quitar admin" : "Dar admin"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginador
        pagina={pagina}
        totalPaginas={totalPaginas}
        onCambiar={setPagina}
      />
    </div>
  );
}

// Grupos de socios jurídicos (personas jurídicas citadas como socias de
// otras sociedades) que el pipeline no pudo resolver a una fila propia —
// ver 036_socios_juridicos.sql. "Vincular" crea (o reutiliza, si el CUIT ya
// existe) una sociedad real y repunta todos los vínculos del grupo. No hay
// paginación acá: son ~300 grupos en total, entra cómodo en una sola tabla.
// Versión en el navegador de normalizar_nombre() (migración 038, que a su vez
// replica la del pipeline): sin acentos, sin puntuación y con las
// abreviaturas societarias colapsadas, así "s.a." encuentra a "Foo SA" y
// viceversa. Se aplica a los dos lados de la comparación.
function normalizarParaBuscar(texto: string): string {
  return texto
    .toUpperCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\./g, " ")
    .replace(/\s+/g, " ")
    .replace(/\bS A S\b/g, "SAS")
    .replace(/\bS A U\b/g, "SAU")
    .replace(/\bS A\b/g, "SA")
    .replace(/\bS R L\b/g, "SRL")
    .replace(/\bS C\b/g, "SC")
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function TablaSociosJuridicos({ busqueda }: { busqueda: string }) {
  const [grupos, setGrupos] = useState<SocioJuridicoGrupo[] | null>(null);
  const [ediciones, setEdiciones] = useState<
    Record<string, { nombre: string; cuit: string }>
  >({});
  const [vinculando, setVinculando] = useState<string | null>(null);

  useEffect(() => {
    obtenerSociosJuridicosAdmin()
      .then((d) => setGrupos(d.grupos))
      .catch(() => setGrupos([]));
  }, []);

  function campo(g: SocioJuridicoGrupo) {
    return (
      ediciones[g.clave] ?? {
        nombre: g.nombreSugerido,
        cuit: g.cuitSugerido ?? "",
      }
    );
  }

  function alEditar(
    clave: string,
    campoEditado: "nombre" | "cuit",
    valor: string,
    g: SocioJuridicoGrupo,
  ) {
    setEdiciones((e) => ({
      ...e,
      [clave]: { ...campo(g), [campoEditado]: valor },
    }));
  }

  async function alVincular(g: SocioJuridicoGrupo) {
    const { nombre, cuit } = campo(g);
    setVinculando(g.clave);
    try {
      await vincularSocioJuridico(
        nombre,
        cuit.trim() || null,
        g.detalle.map((d) => d.vinculoId),
      );
      setGrupos((gs) => (gs ?? []).filter((x) => x.clave !== g.clave));
    } catch {
      // Se deja el grupo en la lista para reintentar; sin toast en este panel.
    } finally {
      setVinculando(null);
    }
  }

  // Se filtra contra el nombre y el CUIT SUGERIDOS (los originales), no
  // contra lo que el admin está editando en los inputs: si no, la fila
  // desaparecería en medio de la edición apenas el texto dejara de matchear.
  // Mismo criterio que el backend: el CUIT solo entra en juego si lo tipeado
  // tiene dígitos.
  const termino = normalizarParaBuscar(busqueda);
  const digitos = busqueda.replace(/\D/g, "");
  const visibles = (grupos ?? []).filter(
    (g) =>
      !termino ||
      normalizarParaBuscar(g.nombreSugerido).includes(termino) ||
      (digitos !== "" && (g.cuitSugerido ?? "").replace(/\D/g, "").includes(digitos)),
  );

  return (
    <div className="rounded-3xl bg-white p-7">
      <p className="mb-4 text-sm text-carbon/50">
        {grupos === null
          ? "Cargando…"
          : termino && visibles.length === 0
            ? `Sin resultados para "${busqueda.trim()}".`
            : termino
              ? `${visibles.length} de ${grupos.length} socios jurídicos sin vincular`
              : `${grupos.length} socios jurídicos sin vincular`}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead>
            <tr className="border-b border-carbon/10 text-xs uppercase tracking-widest text-carbon/50">
              <th className="py-3 pr-4">Nombre</th>
              <th className="py-3 pr-4">CUIT</th>
              <th className="py-3 pr-4">Citas</th>
              <th className="py-3 pr-4">Sociedades que lo citan</th>
              <th className="py-3"></th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((g) => {
              const { nombre, cuit } = campo(g);
              return (
                <tr
                  key={g.clave}
                  className="border-b border-carbon/5 last:border-0 align-top"
                >
                  <td className="py-3 pr-4">
                    <input
                      value={nombre}
                      onChange={(e) =>
                        alEditar(g.clave, "nombre", e.target.value, g)
                      }
                      className="w-56 rounded-lg border border-carbon/15 px-2.5 py-1.5 text-sm font-bold"
                    />
                  </td>
                  <td className="py-3 pr-4">
                    <input
                      value={cuit}
                      onChange={(e) =>
                        alEditar(g.clave, "cuit", e.target.value, g)
                      }
                      placeholder="Sin CUIT"
                      className="w-32 rounded-lg border border-carbon/15 px-2.5 py-1.5 text-sm"
                    />
                  </td>
                  <td className="py-3 pr-4">{g.citas}</td>
                  <td className="py-3 pr-4 text-carbon/70">
                    {g.detalle
                      .slice(0, 4)
                      .map((d) => d.sociedadNombre)
                      .join(" · ")}
                    {g.detalle.length > 4 && ` +${g.detalle.length - 4} más`}
                  </td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => alVincular(g)}
                      disabled={vinculando === g.clave}
                      className="cursor-pointer rounded-full bg-vino px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-vino-oscuro disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {vinculando === g.clave ? "Vinculando…" : "Vincular"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const NOMBRE_LISTA_LEAD: Record<string, string> = {
  radiografia: "Radiografía (vieja)",
  indice_mensual: "Índice mensual",
  radar_pro: "Radar Pro",
  autoridades_vigentes: "Autoridades vigentes",
};

function TablaLeads() {
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<{ total: number; leads: LeadAdmin[] }>({
    total: 0,
    leads: [],
  });
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    setCargando(true);
    obtenerLeadsAdmin(POR_PAGINA, (pagina - 1) * POR_PAGINA)
      .then(setDatos)
      .finally(() => setCargando(false));
  }, [pagina]);

  const totalPaginas = Math.ceil(datos.total / POR_PAGINA);

  return (
    <div className="rounded-3xl bg-white p-7">
      <p className="mb-4 text-sm text-carbon/50">
        {cargando
          ? "Cargando…"
          : `Mostrando ${datos.leads.length} de ${datos.total.toLocaleString("es-AR")}`}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[400px] text-left text-sm">
          <thead>
            <tr className="border-b border-carbon/10 text-xs uppercase tracking-widest text-carbon/50">
              <th className="py-3 pr-4">Mail</th>
              <th className="py-3 pr-4">Lista</th>
              <th className="py-3">Creado</th>
            </tr>
          </thead>
          <tbody>
            {datos.leads.map((l) => (
              <tr key={l.id} className="border-b border-carbon/5 last:border-0">
                <td className="py-3 pr-4 font-bold">{l.mail}</td>
                <td className="py-3 pr-4">{NOMBRE_LISTA_LEAD[l.lista] ?? l.lista}</td>
                <td className="py-3">{fecha(l.creadoEl.slice(0, 10))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginador
        pagina={pagina}
        totalPaginas={totalPaginas}
        onCambiar={setPagina}
      />
    </div>
  );
}

function TablaSolicitudesInforme() {
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<{
    total: number;
    solicitudes: SolicitudInformeAdmin[];
  }>({
    total: 0,
    solicitudes: [],
  });
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    setCargando(true);
    obtenerSolicitudesInformeAdmin(POR_PAGINA, (pagina - 1) * POR_PAGINA)
      .then(setDatos)
      .finally(() => setCargando(false));
  }, [pagina]);

  const totalPaginas = Math.ceil(datos.total / POR_PAGINA);

  return (
    <div className="rounded-3xl bg-white p-7">
      <p className="mb-4 text-sm text-carbon/50">
        {cargando
          ? "Cargando…"
          : `Mostrando ${datos.solicitudes.length} de ${datos.total.toLocaleString("es-AR")}`}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[500px] text-left text-sm">
          <thead>
            <tr className="border-b border-carbon/10 text-xs uppercase tracking-widest text-carbon/50">
              <th className="py-3 pr-4">Pedido</th>
              <th className="py-3 pr-4">Mail</th>
              <th className="py-3">Creado</th>
            </tr>
          </thead>
          <tbody>
            {datos.solicitudes.map((s) => (
              <tr key={s.id} className="border-b border-carbon/5 last:border-0">
                <td className="py-3 pr-4">{s.texto}</td>
                <td className="py-3 pr-4 font-bold">{s.mail ?? "—"}</td>
                <td className="py-3 whitespace-nowrap">
                  {fecha(s.creadoEl.slice(0, 10))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginador
        pagina={pagina}
        totalPaginas={totalPaginas}
        onCambiar={setPagina}
      />
    </div>
  );
}
