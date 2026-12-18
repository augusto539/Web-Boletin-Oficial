import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Reveal } from "../components/Reveal";
import { fecha } from "../lib/format";
import { useTitulo } from "../lib/useTitulo";
import {
  obtenerListado,
  POR_PAGINA,
  rutaListado,
  type Listado,
  type TipoListado,
} from "../lib/directorioApi";
import NotFound from "./NotFound";

const TIPOS: TipoListado[] = ["departamento", "anio", "actividad", "letra"];

// Listado paginado del directorio: /sociedades/:tipo/:clave?pagina=N y
// /sociedades/recientes. Mismos datos y mismo orden que el HTML server-side
// de seo.ts (backend/src/directorio.ts es la única fuente).
export default function DirectorioListado({ recientes = false }: { recientes?: boolean }) {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const tipo = (recientes ? "recientes" : params.tipo) as TipoListado;
  const clave = recientes ? "" : (params.clave ?? "");
  const paginaParam = searchParams.get("pagina");
  const pagina = paginaParam === null ? 1 : Number(paginaParam);

  // undefined = cargando, null = no existe.
  const [listado, setListado] = useState<Listado | null | undefined>(undefined);
  const [error, setError] = useState(false);

  const tipoValido = recientes || TIPOS.includes(tipo);

  useEffect(() => {
    if (!tipoValido || !Number.isInteger(pagina) || pagina < 1) {
      setListado(null);
      return;
    }
    let vigente = true;
    setListado(undefined);
    setError(false);
    obtenerListado(tipo, clave, pagina)
      .then((l) => vigente && setListado(l))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [tipo, clave, pagina, tipoValido]);

  useTitulo(listado ? `${listado.titulo} | INGcome` : null);

  if (listado === null) return <NotFound />;

  const desde = listado ? (listado.pagina - 1) * POR_PAGINA + 1 : 0;
  const hasta = listado ? desde + listado.items.length - 1 : 0;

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
      <div className="relative mx-auto max-w-5xl">
        <Reveal inmediato>
          <Link
            to="/sociedades"
            className="text-sm font-bold text-vino underline-offset-4 hover:underline"
          >
            ← Directorio de sociedades
          </Link>
          <h1 className="mt-4 text-4xl font-bold md:text-5xl">{listado?.titulo ?? "Cargando…"}</h1>
          {listado && <p className="mt-3 max-w-3xl text-lg text-carbon/60">{listado.descripcion}</p>}
        </Reveal>

        {error && (
          <p className="mt-10 rounded-3xl bg-white p-8 text-center text-sm text-carbon/50">
            No pudimos cargar el listado. Probá de nuevo en unos minutos.
          </p>
        )}

        {listado && (
          <Reveal delay={0.05}>
            <section className="mt-10 overflow-hidden rounded-3xl bg-white shadow-sm">
              {listado.paginas > 1 && (
                <p className="border-b border-carbon/10 px-8 py-4 text-sm text-carbon/50">
                  Mostrando {desde.toLocaleString("es-AR")}–{hasta.toLocaleString("es-AR")} de{" "}
                  {listado.total.toLocaleString("es-AR")}
                </p>
              )}
              <ul className="divide-y divide-carbon/10">
                {listado.items.map((it) => (
                  <li key={it.id} className="px-8 py-4">
                    <Link
                      to={`/sociedad/${it.id}`}
                      className="font-bold text-carbon underline-offset-4 hover:text-vino hover:underline"
                    >
                      {it.nombre}
                    </Link>
                    <p className="mt-1 text-sm text-carbon/60">
                      {[
                        it.tipoSociedad,
                        it.fechaConstitucion ? `Constituida el ${fecha(it.fechaConstitucion)}` : null,
                        it.departamento,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
            <Paginacion listado={listado} />
          </Reveal>
        )}
      </div>
    </main>
  );
}

function Paginacion({ listado: l }: { listado: Listado }) {
  if (l.paginas <= 1) return null;
  const base =
    "flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm font-bold transition-colors";
  return (
    <nav aria-label="Páginas" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      {l.pagina > 1 && (
        <Link to={rutaListado(l.tipo, l.clave, l.pagina - 1)} className={`${base} bg-white hover:bg-vino hover:text-white`}>
          Anterior
        </Link>
      )}
      {Array.from({ length: l.paginas }, (_, i) => i + 1).map((n) =>
        n === l.pagina ? (
          <span key={n} aria-current="page" className={`${base} bg-vino text-white`}>
            {n}
          </span>
        ) : (
          <Link
            key={n}
            to={rutaListado(l.tipo, l.clave, n)}
            className={`${base} bg-white hover:bg-vino hover:text-white`}
          >
            {n}
          </Link>
        ),
      )}
      {l.pagina < l.paginas && (
        <Link to={rutaListado(l.tipo, l.clave, l.pagina + 1)} className={`${base} bg-white hover:bg-vino hover:text-white`}>
          Siguiente
        </Link>
      )}
    </nav>
  );
}
