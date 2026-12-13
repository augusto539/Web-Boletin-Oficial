import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Reveal } from "../components/Reveal";
import {
  obtenerHub,
  rutaListado,
  type EntradaHub,
  type HubDirectorio,
  type TipoListado,
} from "../lib/directorioApi";

// Directorio de sociedades (/sociedades): índice por departamento, año,
// actividad y letra. Mismos datos que el HTML server-side de seo.ts.
export default function Directorio() {
  const [hub, setHub] = useState<HubDirectorio | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    obtenerHub()
      .then(setHub)
      .catch(() => setError(true));
  }, []);

  return (
    <main className="relative min-h-screen overflow-hidden bg-humo px-6 pt-32 pb-20">
      <FondoPuntos />
      <div className="relative mx-auto max-w-5xl">
        <Reveal inmediato>
          <h1 className="text-4xl font-bold md:text-5xl">Directorio de sociedades de Mendoza</h1>
          <p className="mt-3 max-w-2xl text-lg text-carbon/60">
            {hub
              ? `Las ${hub.total.toLocaleString("es-AR")} sociedades publicadas en el Boletín Oficial de Mendoza, por departamento, año de constitución, actividad y orden alfabético.`
              : "Todas las sociedades publicadas en el Boletín Oficial de Mendoza, por departamento, año de constitución, actividad y orden alfabético."}
          </p>
          <Link
            to="/sociedades/recientes"
            className="mt-6 inline-block rounded-full bg-vino px-6 py-3 text-sm font-bold text-white transition-transform hover:scale-105"
          >
            Constituidas recientemente
          </Link>
        </Reveal>

        {error && (
          <p className="mt-10 rounded-3xl bg-white p-8 text-center text-sm text-carbon/50">
            No pudimos cargar el directorio. Probá de nuevo en unos minutos.
          </p>
        )}
        {!hub && !error && (
          <p className="mt-10 rounded-3xl bg-white p-8 text-center text-sm text-carbon/50">Cargando…</p>
        )}

        {hub && (
          <div className="mt-12 space-y-10">
            <Bloque titulo="Por orden alfabético">
              <ul className="flex flex-wrap gap-2">
                {hub.letras.map((l) => (
                  <li key={l.clave}>
                    <Link
                      to={rutaListado("letra", l.clave)}
                      aria-label={`${l.clave === "otros" ? "Números y otros signos" : `Letra ${l.nombre}`}: ${l.cantidad.toLocaleString("es-AR")} sociedades`}
                      className="flex h-11 min-w-11 items-center justify-center rounded-full bg-humo px-3 text-sm font-bold transition-colors hover:bg-vino hover:text-white"
                    >
                      {l.clave === "otros" ? "0–9" : l.nombre}
                    </Link>
                  </li>
                ))}
              </ul>
            </Bloque>
            <Bloque titulo="Por departamento">
              <ListaEntradas tipo="departamento" entradas={hub.departamentos} columnas />
            </Bloque>
            <Bloque titulo="Por año de constitución">
              <ListaEntradas tipo="anio" entradas={hub.anios} columnas />
            </Bloque>
            <Bloque titulo="Por actividad principal">
              <ListaEntradas tipo="actividad" entradas={hub.actividades} />
            </Bloque>
          </div>
        )}
      </div>
    </main>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <Reveal>
      <section className="rounded-3xl bg-white p-8 shadow-sm">
        <h2 className="mb-6 text-2xl font-bold">{titulo}</h2>
        {children}
      </section>
    </Reveal>
  );
}

function ListaEntradas({
  tipo,
  entradas,
  columnas = false,
}: {
  tipo: TipoListado;
  entradas: EntradaHub[];
  columnas?: boolean;
}) {
  return (
    <ul className={columnas ? "grid gap-x-8 gap-y-2 sm:grid-cols-2 md:grid-cols-3" : "space-y-2"}>
      {entradas.map((e) => (
        <li key={e.clave} className="flex items-baseline justify-between gap-4 text-sm">
          <Link
            to={rutaListado(tipo, e.clave)}
            className="font-bold text-carbon underline-offset-4 hover:text-vino hover:underline"
          >
            {e.nombre}
          </Link>
          <span className="shrink-0 text-carbon/50">{e.cantidad.toLocaleString("es-AR")}</span>
        </li>
      ))}
    </ul>
  );
}

function FondoPuntos() {
  return (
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
  );
}
