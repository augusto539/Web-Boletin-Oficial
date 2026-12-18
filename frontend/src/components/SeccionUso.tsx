import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { obtenerUsoAdmin, type UsoAdmin } from "../lib/adminApi";
import { ETIQUETAS_TIPO, ETIQUETAS_TIPO_DESCARGA } from "../lib/etiquetasUso";
import { MESES } from "../lib/evolucionFormato";
import { GraficoSerieTemporal } from "./GraficoSerieTemporal";

// Sección "Qué busca y descarga la gente" de Estadísticas (admin): uso anónimo
// que arma backend/src/uso.ts. No hay usuario, IP ni forma de saber quién fue.

const VINO = "#691824";
const VINO_CLARO = "#c48b94";

type Rango = "30" | "90" | "365" | "todo";

const RANGOS: { id: Rango; etiqueta: string }[] = [
  { id: "30", etiqueta: "30 días" },
  { id: "90", etiqueta: "90 días" },
  { id: "365", etiqueta: "1 año" },
  { id: "todo", etiqueta: "Todo" },
];

const num = (n: number) => n.toLocaleString("es-AR");
const pct = (parte: number, total: number) =>
  total ? `${((100 * parte) / total).toLocaleString("es-AR", { maximumFractionDigits: 0 })} %` : "—";
const fmtFecha = (f: string) => f.split("-").reverse().join("/");

function hoyISO(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Mendoza" });
}

function restarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
}

function etiquetaPeriodo(periodo: string, g: UsoAdmin["granularidad"]): string {
  const [a, m, d] = periodo.split("-");
  return g === "mes" ? `${MESES[Number(m) - 1]} ${a!.slice(2)}` : `${d}/${m}`;
}

export function SeccionUso({ onDatos }: { onDatos?: (d: UsoAdmin | null) => void } = {}) {
  const [rango, setRango] = useState<Rango>("30");
  const [datos, setDatos] = useState<UsoAdmin | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const hasta = hoyISO();
    const desde = rango === "todo" ? "2000-01-01" : restarDias(hasta, Number(rango) - 1);
    let vigente = true;
    setCargando(true);
    obtenerUsoAdmin(desde, hasta)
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
  }, [rango]);

  useEffect(() => onDatos?.(datos), [datos, onDatos]);

  const periodos = datos?.periodos ?? [];
  const g = datos?.granularidad ?? "dia";
  const busquedas = datos?.busquedasPorTipo.reduce((s, t) => s + t.n, 0) ?? 0;
  const sinResultados = datos?.busquedasPorTipo.reduce((s, t) => s + t.sinResultados, 0) ?? 0;
  const descargas = datos?.descargasPorTipo.reduce((s, t) => s + t.n, 0) ?? 0;
  const cuitsPersona = datos?.cuits.find((c) => c.clase === "persona")?.n ?? 0;
  const cuitsEmpresa = datos?.cuits.find((c) => c.clase === "empresa")?.n ?? 0;

  // Descargas por tipo, con pdf y excel en la misma fila.
  const porTipoDescarga = new Map<string, { pdf: number; excel: number }>();
  for (const d of datos?.descargasPorTipo ?? []) {
    const fila = porTipoDescarga.get(d.tipo) ?? { pdf: 0, excel: 0 };
    fila[d.formato === "excel" ? "excel" : "pdf"] += d.n;
    porTipoDescarga.set(d.tipo, fila);
  }
  const descargasFilas = [...porTipoDescarga.entries()]
    .map(([tipo, v]) => ({ tipo, ...v, total: v.pdf + v.excel }))
    .sort((a, b) => b.total - a.total);

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-carbon/50">
          Qué busca y descarga la gente
        </h2>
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
        </div>
      </div>
      <p className="mb-4 max-w-3xl text-xs text-carbon/50">
        Anónimo: no se guarda quién busca o descarga (ni usuario, ni IP), y la hora se redondea. Se cuentan los
        visitantes con y sin cuenta; las búsquedas y descargas de los admins no. Se conservan 12 meses.
      </p>

      {error && (
        <p className="mb-4 rounded-2xl bg-white p-4 text-sm text-vino">No se pudo cargar el uso.</p>
      )}

      {datos && (
        <p className="mb-4 text-xs text-carbon/50">
          {fmtFecha(datos.desde)} a {fmtFecha(datos.hasta)}
          {cargando && " · actualizando…"}
          {datos.primerRegistro && rango === "todo" && ` · el registro empieza el ${fmtFecha(datos.desde)}`}
        </p>
      )}

      <div className={cargando && datos ? "opacity-60" : ""}>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Tarjeta etiqueta="Búsquedas" valor={datos ? num(busquedas) : "…"} />
          <Tarjeta
            etiqueta="Sin resultados"
            valor={datos ? `${num(sinResultados)} (${pct(sinResultados, busquedas)})` : "…"}
            chico
          />
          <Tarjeta etiqueta="Descargas" valor={datos ? num(descargas) : "…"} />
          <Tarjeta
            etiqueta="Búsquedas por CUIT"
            valor={datos ? `${num(cuitsEmpresa)} empresas · ${num(cuitsPersona)} personas` : "…"}
            chico
          />
        </div>

        {datos && busquedas + descargas === 0 && (
          <p className="mt-5 rounded-2xl bg-white p-5 text-sm text-carbon/60">
            Todavía no hay registros en este rango. Empiezan a juntarse desde que se publicó esta función.
          </p>
        )}

        {datos && busquedas + descargas > 0 && (
          <>
            <div className="mt-5">
              <GraficoSerieTemporal
                etiquetas={periodos.map((p) => etiquetaPeriodo(p.periodo, g))}
                etiquetasLargas={periodos.map((p) =>
                  g === "mes" ? etiquetaPeriodo(p.periodo, g) : fmtFecha(p.periodo),
                )}
                titulo={`Búsquedas y descargas por ${g === "mes" ? "mes" : "día"}`}
                subtitulo="Cada barra suma lo que pasó en el período."
                modo="barras"
                series={[
                  { nombre: "Búsquedas", color: VINO, valores: periodos.map((p) => p.busquedas) },
                  { nombre: "Descargas", color: VINO_CLARO, valores: periodos.map((p) => p.descargas) },
                ]}
              />
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              <Lista titulo="Búsquedas más repetidas" vacio="Nada en este rango.">
                {datos.topTerminos.map((t) => (
                  <Fila
                    key={`${t.tipo}-${t.termino}`}
                    texto={t.termino}
                    detalle={`${ETIQUETAS_TIPO[t.tipo] ?? t.tipo} · ${t.resultadosPromedio === 0 ? "sin resultados" : `~${num(t.resultadosPromedio)} resultados`}`}
                    valor={num(t.n)}
                  />
                ))}
              </Lista>

              <Lista
                titulo="Búsquedas sin resultados"
                explicacion="Lo que la gente busca y no encuentra: pueden ser sociedades que faltan, nombres mal escritos o búsquedas que el sitio no resuelve bien."
                vacio="Ninguna búsqueda quedó sin resultados."
              >
                {datos.sinResultados.map((t) => (
                  <Fila
                    key={`${t.tipo}-${t.termino}`}
                    texto={t.termino}
                    detalle={ETIQUETAS_TIPO[t.tipo] ?? t.tipo}
                    valor={num(t.n)}
                  />
                ))}
              </Lista>

              <Lista titulo="Qué se descarga" vacio="Sin descargas en este rango.">
                {descargasFilas.map((d) => (
                  <Fila
                    key={d.tipo}
                    texto={ETIQUETAS_TIPO_DESCARGA[d.tipo] ?? d.tipo}
                    detalle={d.excel > 0 ? `${num(d.pdf)} PDF · ${num(d.excel)} Excel` : undefined}
                    valor={num(d.total)}
                  />
                ))}
              </Lista>

              <Lista
                titulo="Fichas más descargadas"
                explicacion="Solo sociedades y personas con ficha visible: las dadas de baja no figuran."
                vacio="Sin descargas de fichas en este rango."
              >
                {datos.topFichas.map((f) => (
                  <li key={`${f.tipo}-${f.id}`} className="flex items-baseline gap-3 text-sm">
                    <Link
                      to={`/${f.tipo}/${f.id}`}
                      className="min-w-0 flex-1 truncate hover:text-vino hover:underline"
                      title={f.nombre}
                    >
                      {f.nombre}
                      <span className="ml-2 text-xs text-carbon/40">
                        {f.tipo === "persona" ? "persona" : "sociedad"}
                      </span>
                    </Link>
                    <span className="shrink-0 font-bold text-vino">{num(f.n)}</span>
                  </li>
                ))}
              </Lista>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function Tarjeta({ etiqueta, valor, chico = false }: { etiqueta: string; valor: string; chico?: boolean }) {
  return (
    <div className="flex h-full min-h-[7.5rem] flex-col rounded-3xl bg-white p-7">
      <p className="text-xs font-bold uppercase tracking-widest text-carbon/50">{etiqueta}</p>
      <p className={`mt-auto pt-2 font-bold text-vino ${chico ? "text-xl" : "text-4xl"}`}>{valor}</p>
    </div>
  );
}

function Lista({
  titulo,
  explicacion,
  vacio,
  children,
}: {
  titulo: string;
  explicacion?: string;
  vacio: string;
  children: React.ReactNode;
}) {
  const hayFilas = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return (
    <div className="rounded-3xl bg-white p-7">
      <p className="font-bold">{titulo}</p>
      {explicacion && <p className="mt-1 text-xs text-carbon/50">{explicacion}</p>}
      <ol className="mt-4 space-y-2">
        {hayFilas ? children : <li className="text-sm text-carbon/50">{vacio}</li>}
      </ol>
    </div>
  );
}

function Fila({ texto, detalle, valor }: { texto: string; detalle?: string; valor: string }) {
  return (
    <li className="flex items-baseline gap-3 text-sm">
      <span className="min-w-0 flex-1 truncate" title={texto}>
        {texto}
        {detalle && <span className="ml-2 text-xs text-carbon/40">{detalle}</span>}
      </span>
      <span className="shrink-0 font-bold text-vino">{valor}</span>
    </li>
  );
}
