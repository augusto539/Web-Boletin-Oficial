import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { DescargarIcon } from "../components/DescargarIcon";
import { FormularioLista } from "../components/FormularioLista";
import { GraficoBarras } from "../components/GraficoBarras";
import { GraficoBarrasHorizontal } from "../components/GraficoBarrasHorizontal";
import { Reveal } from "../components/Reveal";
import { ModalRegistro } from "../components/auth/ModalRegistro";
import { registrarDescarga } from "../lib/descargasApi";
import { fecha } from "../lib/format";
import {
  type EdicionIndice,
  formatoVariacion,
  obtenerEdicionIndice,
  obtenerSerieIndice,
  periodoCorto,
  type SerieIndice,
} from "../lib/indiceApi";
import {
  BAJADA_INDICE,
  METODOLOGIA_INDICE,
  NOTAS_PERIODO_INDICE,
  nombrePeriodo,
} from "../lib/paginasTextos";
import { useAccionConSesion } from "../lib/useAccionConSesion";
import NotFound from "./NotFound";

const VINO = "#691824";
const VINO_CLARO = "#c9a3a9";
const MESES_GRAFICO = 13;

// /informes/indice-mensual           → la última edición (último mes cerrado)
// /informes/indice-mensual/2026-11   → la edición de ese mes (archivo)
// Mismos datos y textos que el HTML de servidor (seo.ts).
export default function InformeIndiceMensual() {
  const { periodo: periodoParam } = useParams();
  const [serie, setSerie] = useState<SerieIndice | null>(null);
  // undefined = cargando, null = no existe.
  const [edicion, setEdicion] = useState<EdicionIndice | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const [generando, setGenerando] = useState(false);
  const { modalAbierto, ejecutar, alExito, cerrar } = useAccionConSesion();

  useEffect(() => {
    obtenerSerieIndice().then(setSerie).catch(() => setError(true));
  }, []);

  const periodo = periodoParam ?? serie?.serie.at(-1)?.periodo;

  useEffect(() => {
    if (!periodo) return;
    let vigente = true;
    setEdicion(undefined);
    obtenerEdicionIndice(periodo)
      .then((e) => vigente && setEdicion(e))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [periodo]);

  const grafico = useMemo(() => {
    if (!serie || !periodo) return [];
    const i = serie.serie.findIndex((p) => p.periodo === periodo);
    return serie.serie.slice(Math.max(0, i - MESES_GRAFICO + 1), i + 1).map((p) => ({
      etiqueta: nombrePeriodo(p.periodo),
      etiquetaEje: periodoCorto(p.periodo),
      valor: p.total,
      color: p.periodo === periodo ? VINO : NOTAS_PERIODO_INDICE[p.periodo] ? "#e5d5d8" : VINO_CLARO,
    }));
  }, [serie, periodo]);

  // PDF de la edición que se está viendo. Mismo circuito que el anuario:
  // pide cuenta (ModalRegistro) y registra la descarga.
  async function descargar() {
    if (!edicion || !serie) return;
    setGenerando(true);
    try {
      const i = serie.serie.findIndex((p) => p.periodo === edicion.periodo);
      const ultimos = serie.serie.slice(Math.max(0, i - MESES_GRAFICO + 1), i + 1);
      const { exportarIndiceMensualPDF } = await import("../lib/exportarInforme");
      await exportarIndiceMensualPDF(edicion, ultimos, serie.referencia);
      // entidad_id es numérico: el período va como AAAAMM (202611).
      registrarDescarga("informe_indice_mensual", "pdf", Number(edicion.periodo.replace("-", "")), `Índice mensual ${edicion.periodo}`);
    } finally {
      setGenerando(false);
    }
  }

  if (edicion === null) return <NotFound />;

  const titulo = periodoParam
    ? `Sociedades constituidas en Mendoza en ${nombrePeriodo(periodoParam)}`
    : "Índice mensual de sociedades constituidas en Mendoza";
  const nota = periodo ? NOTAS_PERIODO_INDICE[periodo] : undefined;

  return (
    <main className="relative min-h-screen overflow-hidden bg-humo px-6 pt-32 pb-20">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(circle, rgba(105,24,36,0.16) 1.5px, transparent 1.5px)",
          backgroundSize: "20px 20px",
          maskImage: "radial-gradient(black, transparent 80%)",
          WebkitMaskImage: "radial-gradient(black, transparent 80%)",
        }}
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-4xl">
        <Reveal inmediato>
          <p>
            <Link to="/informes" className="text-sm font-bold text-vino underline-offset-4 hover:underline">
              Informes
            </Link>
            {periodoParam && (
              <>
                {" / "}
                <Link
                  to="/informes/indice-mensual"
                  className="text-sm font-bold text-vino underline-offset-4 hover:underline"
                >
                  Índice mensual
                </Link>
              </>
            )}
          </p>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <h1 className="text-4xl font-bold md:text-5xl">{titulo}</h1>
            <button
              type="button"
              onClick={() => ejecutar(descargar)}
              disabled={!edicion || !serie || generando}
              className="flex shrink-0 cursor-pointer items-center gap-2 rounded-full bg-vino px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-vino-oscuro disabled:cursor-not-allowed disabled:opacity-60"
            >
              {generando ? (
                "Generando…"
              ) : (
                <>
                  <DescargarIcon /> Descargar PDF
                </>
              )}
            </button>
          </div>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-carbon/70">{BAJADA_INDICE}</p>
          {serie && (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-carbon/60">
              <span className="rounded-full bg-vino px-3 py-1 text-xs font-bold text-white">Mensual</span>
              <span>
                {periodo && `Edición de ${nombrePeriodo(periodo)}. `}
                Datos al boletín del {fecha(serie.referencia)}.
              </span>
            </div>
          )}
        </Reveal>

        {error && (
          <p className="mt-10 text-carbon/60">No pudimos cargar el índice. Probá de nuevo en unos minutos.</p>
        )}
        {!error && !edicion && <p className="mt-10 text-center text-sm text-carbon/50">Cargando…</p>}

        {edicion && (
          <>
            <Reveal delay={0.05}>
              <Resumen edicion={edicion} />
              {nota && (
                <p className="mt-4 rounded-2xl border border-vino/30 bg-white p-5 text-sm leading-relaxed text-carbon/80">
                  <strong>Atención:</strong> {nota}
                </p>
              )}
            </Reveal>

            <Reveal delay={0.1}>
              <div className="mt-10">
                <GraficoBarras
                  titulo="Últimos 13 meses"
                  subtitulo="Sociedades constituidas por mes de primera publicación"
                  datos={grafico}
                  etiquetaUnidad="sociedades"
                />
              </div>
            </Reveal>

            <div className="mt-10 grid gap-6">
              <Reveal delay={0.1}>
                <GraficoBarrasHorizontal
                  titulo="Por tipo de sociedad"
                  datos={edicion.porTipo.map((t) => ({ etiqueta: t.tipo, valor: t.cantidad }))}
                  etiquetaUnidad="sociedades"
                />
              </Reveal>
              <Reveal delay={0.15}>
                <GraficoBarrasHorizontal
                  titulo="Por departamento"
                  subtitulo={
                    edicion.sinDepartamento
                      ? `${edicion.sinDepartamento} sin domicilio cargado todavía.`
                      : undefined
                  }
                  datos={edicion.porDepartamento.map((d) => ({ etiqueta: d.nombre, valor: d.cantidad }))}
                  etiquetaUnidad="sociedades"
                />
              </Reveal>
            </div>

            <Reveal delay={0.1}>
              <div className="mt-10 rounded-3xl bg-vino p-8 text-white">
                <h2 className="text-2xl font-bold">Recibí el índice cada mes</h2>
                <p className="mt-2 mb-5 text-white/80">
                  Un mail corto al cerrar cada mes, con la cifra y el link a la edición. Nada más.
                </p>
                <FormularioLista
                  lista="indice_mensual"
                  boton="Suscribirme"
                  listo="Listo. Te llega con la próxima edición."
                  sobreOscuro
                />
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <section className="mt-10 rounded-3xl bg-white p-8 shadow-sm">
                <h2 className="text-2xl font-bold">
                  Las {edicion.total.toLocaleString("es-AR")} sociedades de {nombrePeriodo(edicion.periodo)}
                </h2>
                <ul className="mt-5 columns-1 gap-8 text-sm sm:columns-2">
                  {edicion.sociedades.map((s) => (
                    <li key={s.id} className="mb-1.5 break-inside-avoid">
                      <Link to={`/sociedad/${s.id}`} className="font-bold text-carbon hover:text-vino hover:underline">
                        {s.nombre}
                      </Link>
                      {s.departamento && <span className="text-carbon/50"> · {s.departamento}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            </Reveal>

            <nav className="mt-8 flex justify-between gap-4 text-sm font-bold" aria-label="Ediciones">
              {edicion.anterior ? (
                <Link to={`/informes/indice-mensual/${edicion.anterior}`} className="text-vino hover:underline">
                  ← {nombrePeriodo(edicion.anterior)}
                </Link>
              ) : (
                <span />
              )}
              {edicion.siguiente && (
                <Link to={`/informes/indice-mensual/${edicion.siguiente}`} className="text-vino hover:underline">
                  {nombrePeriodo(edicion.siguiente)} →
                </Link>
              )}
            </nav>
          </>
        )}

        {serie && <Archivo serie={serie} actual={periodo} />}

        <Reveal delay={0.1}>
          <section className="mt-10 rounded-3xl bg-white p-8 shadow-sm">
            <h2 className="text-2xl font-bold">Metodología</h2>
            <div className="mt-4 space-y-3 leading-relaxed text-carbon/75">
              {METODOLOGIA_INDICE.map((m) => (
                <p key={m.titulo}>
                  <strong>{m.titulo}</strong> {m.texto}
                </p>
              ))}
              <p>
                Más sobre cómo se arma la base en{" "}
                <Link to="/acerca#metodologia" className="font-bold text-vino hover:underline">
                  metodología
                </Link>
                .
              </p>
            </div>
          </section>
        </Reveal>
      </div>
      {modalAbierto && (
        <ModalRegistro titulo="Registrate gratis para descargar" onExito={alExito} onCerrar={cerrar} />
      )}
    </main>
  );
}

function Resumen({ edicion: e }: { edicion: EdicionIndice }) {
  const mes = nombrePeriodo(e.periodo).split(" de ")[0];
  const anio = e.periodo.slice(0, 4);
  const acumuladoVar =
    e.acumuladoAnioAnterior && e.acumuladoAnioAnterior > 0
      ? (e.acumuladoAnio - e.acumuladoAnioAnterior) / e.acumuladoAnioAnterior
      : null;

  return (
    <div className="mt-10 grid gap-6 rounded-3xl bg-white p-8 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
      <Dato
        etiqueta={`Sociedades nuevas en ${mes}`}
        valor={e.total.toLocaleString("es-AR")}
        detalle={`${e.ediciones} ediciones del Boletín`}
      />
      <Dato
        etiqueta={`Contra ${mes} de ${Number(anio) - 1}`}
        valor={e.variacionInteranual !== null ? formatoVariacion(e.variacionInteranual) : "—"}
        detalle={e.mismoMesAnioAnterior !== null ? `${e.mismoMesAnioAnterior.toLocaleString("es-AR")} sociedades` : undefined}
      />
      <Dato
        etiqueta={`Enero a ${mes} de ${anio}`}
        valor={e.acumuladoAnio.toLocaleString("es-AR")}
        detalle={acumuladoVar !== null ? `${formatoVariacion(acumuladoVar)} contra el mismo período de ${Number(anio) - 1}` : undefined}
      />
      <Dato
        etiqueta={`Entre los ${mes} desde 2017`}
        valor={`${e.puestoMismoMes}.º`}
        detalle={
          e.esMaximoSerie
            ? "Y el mes con más constituciones de toda la serie."
            : e.puestoMismoMes === 1
              ? `El ${mes} con más constituciones.`
              : `De ${e.aniosComparados} años.`
        }
      />
    </div>
  );
}

function Dato({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle?: string }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-widest text-carbon/50">{etiqueta}</p>
      <p className="mt-1 text-3xl font-bold text-vino">{valor}</p>
      {detalle && <p className="mt-1 text-sm text-carbon/60">{detalle}</p>}
    </div>
  );
}

function Archivo({ serie, actual }: { serie: SerieIndice; actual: string | undefined }) {
  const porAnio = new Map<string, SerieIndice["serie"]>();
  for (const p of serie.serie) {
    const anio = p.periodo.slice(0, 4);
    porAnio.set(anio, [...(porAnio.get(anio) ?? []), p]);
  }
  const anios = [...porAnio.keys()].sort().reverse();

  return (
    <Reveal delay={0.1}>
      <section className="mt-10 rounded-3xl bg-white p-8 shadow-sm">
        <h2 className="text-2xl font-bold">Todas las ediciones</h2>
        {serie.enCurso && (
          <p className="mt-2 text-sm text-carbon/60">
            {nombrePeriodo(serie.enCurso.periodo)}, en curso: {serie.enCurso.total.toLocaleString("es-AR")} hasta el{" "}
            {fecha(serie.enCurso.hasta)}.
          </p>
        )}
        <div className="mt-5 space-y-4">
          {anios.map((anio) => (
            <div key={anio} className="flex flex-wrap items-baseline gap-x-3 gap-y-2 text-sm">
              <span className="w-12 font-bold text-carbon/50">{anio}</span>
              {porAnio.get(anio)!.map((p) => (
                <Link
                  key={p.periodo}
                  to={`/informes/indice-mensual/${p.periodo}`}
                  className={`rounded-full px-3 py-1 font-bold transition-colors ${
                    p.periodo === actual ? "bg-vino text-white" : "bg-humo text-carbon/80 hover:bg-vino hover:text-white"
                  }`}
                  title={`${nombrePeriodo(p.periodo)}: ${p.total} sociedades`}
                >
                  {periodoCorto(p.periodo).split(" ")[0]} {p.total}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </section>
    </Reveal>
  );
}
