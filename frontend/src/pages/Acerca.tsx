import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { EMAIL_CONTACTO } from "../lib/constantes";
import { ACERCA_SECCIONES } from "../lib/paginasTextos";
import { scrollToSection } from "../lib/scroll";

// Quiénes somos, metodología y cómo citarnos: una sola página con anclas
// (/acerca#metodologia, /acerca#como-citarnos). Los textos están en
// paginasTextos.ts, compartidos con el HTML de servidor (seo.ts).
export default function Acerca() {
  const { hash } = useLocation();

  // App.tsx sube al tope en cada navegación: el salto al ancla va después.
  useEffect(() => {
    if (!hash) return;
    const timer = setTimeout(() => scrollToSection(hash), 150);
    return () => clearTimeout(timer);
  }, [hash]);

  return (
    <main className="bg-humo px-6 pt-32 pb-20">
      <div className="mx-auto max-w-3xl rounded-3xl bg-white p-10 md:p-14">
        <h1 className="text-4xl font-bold">Sobre INGcome</h1>
        <nav className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="Secciones">
          {ACERCA_SECCIONES.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              onClick={(e) => {
                e.preventDefault();
                history.replaceState(null, "", `#${s.id}`);
                scrollToSection(`#${s.id}`);
              }}
              className="rounded-full bg-humo px-3.5 py-1.5 font-bold text-carbon/80 hover:bg-vino hover:text-white"
            >
              {s.titulo}
            </a>
          ))}
        </nav>

        <div className="mt-10 space-y-10 leading-relaxed text-carbon/80">
          {ACERCA_SECCIONES.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <h2 className="mb-3 text-2xl font-bold text-carbon">{s.titulo}</h2>
              <div className="space-y-3">
                {s.parrafos.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </section>
          ))}

          <section id="contacto">
            <h2 className="mb-3 text-2xl font-bold text-carbon">Contacto</h2>
            <p>
              Para prensa, instituciones, errores en los datos o pedidos de informes:{" "}
              <a href={`mailto:${EMAIL_CONTACTO}`} className="font-bold text-vino underline underline-offset-4">
                {EMAIL_CONTACTO}
              </a>
              . También podés{" "}
              <Link to="/informes#pedir-informe" className="font-bold text-vino underline-offset-4 hover:underline">
                pedir un informe
              </Link>{" "}
              desde la página de informes.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
