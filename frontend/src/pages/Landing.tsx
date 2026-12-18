import { motion } from "framer-motion";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CargarAlVerse } from "../components/CargarAlVerse";
import { CountUp } from "../components/CountUp";
import { FlechaIcon } from "../components/FlechaIcon";
import { FormularioLista, type ListaLead } from "../components/FormularioLista";
import { Reveal } from "../components/Reveal";
import { SearchBox } from "../components/SearchBox";
import { Ticker } from "../components/Ticker";
import { trackEvent } from "../lib/analytics";
import { useAuth } from "../lib/auth";
import { useConfiguracion } from "../lib/configuracion";
import { EMAIL_BAJA_DATOS, FUENTES } from "../lib/constantes";
import { obtenerCifras, type CifrasBase } from "../lib/directorioApi";
import { fecha } from "../lib/format";
import { obtenerMendozaHoy, type MendozaHoy } from "../lib/mendozaHoyApi";
import { formatoVariacion, obtenerSerieIndice, periodoCorto, type SerieIndice } from "../lib/indiceApi";
import { HERO_BAJADA, nombrePeriodo, PREGUNTAS_FRECUENTES } from "../lib/paginasTextos";
import { scrollToSection } from "../lib/scroll";

// Estructura y porqué de cada bloque: docs/plan_mejora_landing.md (§7 y
// anexo B). Regla de privacidad que vale para toda la página: solo se
// muestran sociedades y agregados, nunca nombres de personas (Ley 25.326).

// Cargados bajo demanda: Cytoscape (grafo) y las siluetas del mapa pesan, y
// las dos secciones viven bien abajo de la página. Si se importan estáticos
// quedan en el bundle principal y se parsean aunque nadie scrollee hasta ahí.
const GrafoSociedad = lazy(() =>
  import("../components/GrafoSociedad").then((m) => ({ default: m.GrafoSociedad })),
);
const MapaMendoza = lazy(() =>
  import("../components/MapaMendoza").then((m) => ({ default: m.MapaMendoza })),
);

// Sociedad real con red rica (19 vínculos) que usamos como demo en vivo del
// grafo — no es un mock, es el mismo componente que ve cualquier usuario en
// /sociedad/987. OJO: el id es un valor concreto de la base actual; si se
// recarga/repuebla la base los ids pueden cambiar y hay que actualizarlo acá
// (buscar "Grupo Mdd S.A.S." y usar su id nuevo).
const SOCIEDAD_DEMO_ID = "987";
const SOCIEDAD_DEMO_NOMBRE = "Grupo Mdd S.A.S.";

// Mismo slug que slugDepartamento() en backend/src/directorio.ts.
function slugDepartamento(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function clicCta(itemId: string) {
  trackEvent("select_content", { content_type: "landing_cta", item_id: itemId });
}

export default function Landing() {
  const location = useLocation();
  // Una sola consulta para el hero, la cinta y la sección "Mendoza hoy".
  const [hoy, setHoy] = useState<MendozaHoy | null>(null);

  useEffect(() => {
    obtenerMendozaHoy().then(setHoy).catch(() => setHoy(null));
  }, []);

  useEffect(() => {
    const destino = (location.state as { scrollTo?: string } | null)?.scrollTo;
    if (destino) {
      const timer = setTimeout(() => scrollToSection(`#${destino}`), 120);
      return () => clearTimeout(timer);
    }
  }, [location.state]);

  const itemsCinta = useMemo(
    () =>
      hoy?.ultimas.map((s) => [s.nombre, s.tipo, s.departamento].filter(Boolean).join(" · ")) ??
      undefined,
    [hoy],
  );

  return (
    <>
      <Hero hoy={hoy} />
      <Ticker items={itemsCinta} />
      <NumerosEnVivo hoy={hoy} />
      <SeccionMendozaHoy hoy={hoy} />
      <QuePodesHacer />
      <InformesDestacados anio={hoy?.referencia ? Number(hoy.referencia.slice(0, 4)) : null} />
      <PorQueIngcome />
      <ParaQuien />
      <IndiceMensual />
      <Proximamente />
      <DatosPublicos />
      <Faq />
    </>
  );
}

function Hero({ hoy }: { hoy: MendozaHoy | null }) {
  const { usuario } = useAuth();
  const { modoSoloAdmin } = useConfiguracion();
  const puedeBuscar = !modoSoloAdmin || usuario?.admin;

  return (
    <section className="relative flex min-h-screen flex-col justify-center bg-vino px-6 pt-24 pb-16 text-white">
      <div
        className="dots pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.4) 1.5px, transparent 1.5px)",
          backgroundSize: "20px 20px",
          maskImage: "radial-gradient(black, transparent 80%)",
          WebkitMaskImage: "radial-gradient(black, transparent 80%)",
        }}
        aria-hidden="true"
      />

      <div className="mx-auto w-full max-w-7xl">
        <motion.p
          className="mb-6 text-sm uppercase tracking-[0.3em] text-white/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.8 }}
        >
          Información pública, estructurada
        </motion.p>

        {/* Sin animación de entrada a propósito: es el elemento LCP de la
            página, y una animación que arranca invisible (aunque sea corta)
            retrasa el momento en que Lighthouse la cuenta como "pintada" —
            en el peor caso (CPU/red lentas) eso sumaba varios segundos al
            LCP. */}
        <h1 className="max-w-4xl text-5xl leading-[1.05] font-bold md:text-7xl">
          Quién es socio de quién
          <br />
          <span className="text-white/60">en Mendoza</span>
        </h1>

        {/* La bajada y el buscador tampoco animan: antes entraban a los
            0,9 s y 1,05 s (más 0,7 s de transición), así que la acción
            principal de la página tardaba casi 2 segundos en aparecer. */}
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">{HERO_BAJADA}</p>

        {puedeBuscar && (
          <div className="mt-10">
            {/* Solo sociedades: el buscador no busca personas ni DNI. */}
            <p className="mb-2.5 text-sm font-bold text-white/70">
              Buscá una sociedad por nombre o CUIT
            </p>
            <SearchBox sobreOscuro />
          </div>
        )}

        {/* Línea viva: el alto queda reservado mientras carga, para que la
            llegada del dato no mueva nada (CLS). */}
        <div className="mt-8 flex min-h-12 flex-col gap-3 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
          <p className={`text-white/80 transition-opacity ${hoy ? "opacity-100" : "opacity-0"}`}>
            <span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-400 align-middle" aria-hidden="true" />
            En los últimos 7 días se publicaron{" "}
            <strong className="text-white">{hoy?.ultimos7.toLocaleString("es-AR") ?? "…"} sociedades nuevas</strong>
            .{" "}
            <button
              type="button"
              onClick={() => {
                clicCta("hero_ver_nuevas");
                scrollToSection("#hoy");
              }}
              className="cursor-pointer font-bold text-white underline underline-offset-4"
            >
              Verlas
            </button>
          </p>
          <Link
            to="/notificaciones"
            onClick={() => clicCta("hero_alertas")}
            className="font-bold text-white/80 underline-offset-4 hover:text-white hover:underline"
          >
            Seguí una sociedad y te avisamos por mail <FlechaIcon className="ml-1" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function NumerosEnVivo({ hoy }: { hoy: MendozaHoy | null }) {
  const [cifras, setCifras] = useState<CifrasBase | null>(null);
  useEffect(() => {
    obtenerCifras().then(setCifras).catch(() => setCifras(null));
  }, []);
  const loading = !cifras;
  const ultimoBoletin = cifras?.ultimoBoletin;

  return (
    <section id="datos" className="bg-humo px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <h2 className="text-4xl font-bold md:text-5xl">La base, en números</h2>
          <p className="mt-2 text-sm text-carbon/50">
            Datos desde enero de 2017.{" "}
            {ultimoBoletin && `Actualizado al boletín del ${fecha(ultimoBoletin)}.`}
          </p>
        </Reveal>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 md:grid-cols-4">
          <Reveal delay={0.05}>
            <article className="h-full rounded-3xl bg-white p-8">
              <p className="text-5xl font-bold text-vino">
                {loading ? "…" : <CountUp valor={cifras?.sociedades ?? 0} />}
              </p>
              <p className="mt-3 text-carbon/70">sociedades registradas</p>
            </article>
          </Reveal>
          <Reveal delay={0.12}>
            <article className="h-full rounded-3xl bg-white p-8">
              <p className="text-5xl font-bold text-vino">
                {loading ? "…" : <CountUp valor={cifras?.personas ?? 0} />}
              </p>
              <p className="mt-3 text-carbon/70">personas con participación societaria</p>
            </article>
          </Reveal>
          {/* Antes: "actos societarios publicados", que repetía casi lo mismo
              que "sociedades" (el 97 % de los actos son constituciones). El
              ritmo dice algo nuevo: que la base está viva. */}
          <Reveal delay={0.19}>
            <article className="h-full rounded-3xl bg-white p-8">
              <p className="text-5xl font-bold text-vino">
                {hoy ? <CountUp valor={hoy.ultimos30} /> : "…"}
              </p>
              <p className="mt-3 text-carbon/70">sociedades nuevas en los últimos 30 días</p>
            </article>
          </Reveal>
          <Reveal delay={0.26}>
            <article className="flex h-full flex-col justify-center rounded-3xl bg-vino p-8 text-white">
              <p className="text-2xl leading-tight font-bold">
                {ultimoBoletin ? fecha(ultimoBoletin) : "…"}
              </p>
              <p className="mt-3 text-white/70">
                último boletín cargado. Se actualiza cada mañana de lunes a viernes.
              </p>
            </article>
          </Reveal>
        </div>

        <Reveal delay={0.3}>
          <p className="mt-8 text-carbon/70">
            ¿Preferís recorrer la base?{" "}
            <Link
              to="/sociedades"
              onClick={() => clicCta("directorio")}
              className="font-bold text-vino underline-offset-4 hover:underline"
            >
              Explorá el directorio de sociedades
            </Link>{" "}
            por departamento, año, actividad o letra.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

const ULTIMAS_EN_LISTA = 8;

function SeccionMendozaHoy({ hoy }: { hoy: MendozaHoy | null }) {
  const valorPorNombre = useMemo(
    () => new Map((hoy?.porDepartamento ?? []).map((d) => [d.nombre, d.cantidad])),
    [hoy],
  );
  const sas = hoy?.porTipo.find((t) => t.tipo === "S.A.S.")?.cantidad ?? 0;
  const pctSas = hoy && hoy.ultimos30 > 0 ? Math.round((sas / hoy.ultimos30) * 100) : null;

  return (
    <section id="hoy" className="bg-white px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <h2 className="text-4xl font-bold md:text-5xl">Mendoza hoy</h2>
          <p className="mt-3 max-w-2xl text-lg text-carbon/70">
            Las sociedades que se constituyen en la provincia, a medida que el Boletín Oficial
            publica sus edictos.
            {pctSas !== null && ` En los últimos 30 días, ${pctSas} de cada 100 fueron S.A.S.`}
          </p>
        </Reveal>

        <div className="mt-12 grid gap-6 lg:grid-cols-[2fr_3fr]">
          <Reveal delay={0.05}>
            <div className="h-full rounded-3xl bg-humo p-6 sm:p-8">
              <h3 className="text-lg font-bold">Las últimas publicadas</h3>
              {/* Alto mínimo reservado para que la lista no empuje la página
                  al llegar (CLS). */}
              <ul className="mt-4 min-h-[480px] divide-y divide-carbon/10">
                {(hoy?.ultimas ?? []).slice(0, ULTIMAS_EN_LISTA).map((s) => (
                  <li key={s.id} className="py-3">
                    <Link
                      to={`/sociedad/${s.id}`}
                      onClick={() => clicCta("hoy_ficha")}
                      className="font-bold text-carbon underline-offset-4 hover:text-vino hover:underline"
                    >
                      {s.nombre}
                    </Link>
                    <p className="mt-0.5 text-sm text-carbon/60">
                      {[s.tipo, s.departamento, `publicada el ${fecha(s.publicada)}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </li>
                ))}
                {!hoy && <li className="py-3 text-carbon/50">Cargando…</li>}
              </ul>
              <Link
                to="/sociedades/recientes"
                onClick={() => clicCta("hoy_recientes")}
                className="mt-4 inline-block font-bold text-vino underline-offset-4 hover:underline"
              >
                Ver las constituidas recientemente <FlechaIcon className="ml-1" />
              </Link>
            </div>
          </Reveal>

          <Reveal delay={0.12}>
            <CargarAlVerse alto={640}>
              <Suspense fallback={<div className="h-[640px] w-full rounded-3xl bg-humo" />}>
                <MapaMendoza
                  titulo="Últimos 30 días, por departamento"
                  subtitulo={
                    hoy
                      ? `${hoy.ultimos30.toLocaleString("es-AR")} sociedades nuevas${hoy.sinDepartamento ? ` (${hoy.sinDepartamento} sin domicilio cargado todavía)` : ""}.`
                      : "Cargando…"
                  }
                  valorPorNombre={valorPorNombre}
                />
              </Suspense>
            </CargarAlVerse>
          </Reveal>
        </div>

        {hoy && hoy.porDepartamento.length > 0 && (
          <Reveal delay={0.15}>
            <div className="mt-8 flex flex-wrap items-center gap-2 text-sm">
              <span className="mr-1 text-carbon/60">Todas las sociedades de:</span>
              {hoy.porDepartamento.slice(0, 8).map((d) => (
                <Link
                  key={d.nombre}
                  to={`/sociedades/departamento/${slugDepartamento(d.nombre)}`}
                  onClick={() => clicCta("hoy_departamento")}
                  className="rounded-full bg-humo px-3.5 py-1.5 font-bold text-carbon/80 transition-colors hover:bg-vino hover:text-white"
                >
                  {d.nombre}
                </Link>
              ))}
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}

const BLOQUES_QUE_PODES_HACER: Array<{
  titulo: string;
  texto: string;
  link?: { to: string; texto: string; id: string };
}> = [
  {
    titulo: "Ficha completa de sociedad",
    texto: "Socios, autoridades designadas, capital, objeto social y domicilio — todo en una página.",
  },
  {
    titulo: "Ficha de persona",
    texto: "Todas las sociedades de las que alguien es o fue socio, en un solo lugar.",
  },
  {
    titulo: "Edictos con su fuente",
    texto: "La constitución de cada sociedad y los demás actos publicados en el Boletín, cada uno con link al PDF original.",
  },
  {
    titulo: "Alertas por mail",
    texto: "Seguí una sociedad, una persona o un CUIT que todavía no está en la base: te avisamos cuando se publica algo nuevo.",
    link: { to: "/notificaciones", texto: "Crear una alerta", id: "alertas" },
  },
  {
    titulo: "Descargas en PDF y Excel",
    texto: "Fichas e informes completos para tu legajo o tu análisis. Solo hace falta una cuenta gratis.",
    link: { to: "/registro", texto: "Crear una cuenta", id: "descargas_registro" },
  },
  {
    titulo: "Desde tu asistente de IA",
    texto: "Preguntale a Claude o ChatGPT por una sociedad y te responde con los datos y el link a la ficha. Gratis y sin cuenta.",
    link: { to: "/ia", texto: "Cómo conectarlo", id: "ia" },
  },
];

function QuePodesHacer() {
  const { usuario } = useAuth();
  const { modoSoloAdmin } = useConfiguracion();
  const puedeExplorar = !modoSoloAdmin || usuario?.admin;
  // Con sesión iniciada, "Crear una cuenta" no tiene sentido.
  const bloques = BLOQUES_QUE_PODES_HACER.map((b) =>
    usuario && b.link?.id === "descargas_registro" ? { ...b, link: undefined } : b,
  );

  return (
    <section className="bg-humo px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <h2 className="text-4xl font-bold md:text-5xl">Qué podés hacer</h2>
        </Reveal>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {bloques.map((b, i) => (
            <Reveal key={b.titulo} delay={(i % 3) * 0.08}>
              <article className="flex h-full flex-col rounded-3xl bg-white p-8">
                <h3 className="text-xl font-bold">{b.titulo}</h3>
                <p className="mt-3 leading-relaxed text-carbon/70">{b.texto}</p>
                {b.link && (
                  <Link
                    to={b.link.to}
                    onClick={() => clicCta(b.link!.id)}
                    className="mt-auto pt-5 font-bold text-vino underline-offset-4 hover:underline"
                  >
                    {b.link.texto} <FlechaIcon className="ml-1" />
                  </Link>
                )}
              </article>
            </Reveal>
          ))}
        </div>

        <Reveal delay={0.3}>
          <div className="mt-6 rounded-3xl bg-white p-8">
            <h3 className="text-xl font-bold">Red de vínculos navegable</h3>
            <p className="mt-3 leading-relaxed text-carbon/70">
              Quién es socio de quién, y a través de qué otras empresas. Esta es la red real de{" "}
              <Link
                to={`/sociedad/${SOCIEDAD_DEMO_ID}`}
                className="font-bold text-vino underline-offset-4 hover:underline"
              >
                {SOCIEDAD_DEMO_NOMBRE}
              </Link>{" "}
              — probala, se puede tocar.
            </p>
            {puedeExplorar && (
              <Link
                to={`/exploracion/sociedad/${SOCIEDAD_DEMO_ID}`}
                state={{ nombre: SOCIEDAD_DEMO_NOMBRE }}
                onClick={() => clicCta("red_completa")}
                className="mt-5 inline-block cursor-pointer rounded-full bg-vino px-5 py-2.5 text-sm font-bold text-white transition-transform hover:scale-105"
              >
                Ver red completa
              </Link>
            )}
            <CargarAlVerse alto={480} className="mt-6">
              <Suspense fallback={<div className="h-[480px] w-full rounded-3xl bg-humo" />}>
                <GrafoSociedad sociedadId={SOCIEDAD_DEMO_ID} nombre={SOCIEDAD_DEMO_NOMBRE} />
              </Suspense>
            </CargarAlVerse>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// Tres tarjetas: el anuario del año (en vivo), un estudio y otro en vivo.
// Usan la misma imagen que se comparte en redes (public/og/).
function InformesDestacados({ anio }: { anio: number | null }) {
  const anioAnuario = anio ?? new Date().getFullYear();
  const informes = [
    {
      slug: `anuario-${anioAnuario}`,
      etiqueta: "En vivo",
      titulo: `Anuario ${anioAnuario}`,
      texto: "Cuántas sociedades se constituyeron este año en Mendoza, mes a mes, por tipo, rubro y departamento.",
    },
    {
      slug: "economia",
      etiqueta: "Estudio",
      titulo: "¿La economía crea sociedades?",
      texto: "Las constituciones de Mendoza contra la actividad, el empleo, el crédito y el tipo de cambio desde 2017.",
    },
    {
      slug: "red-societaria",
      etiqueta: "En vivo",
      titulo: "La red societaria de Mendoza",
      texto: "Cómo se conectan las sociedades mendocinas a través de sus socios, recalculada todos los días.",
    },
  ];

  return (
    <section className="bg-white px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-4xl font-bold md:text-5xl">Informes</h2>
              <p className="mt-3 max-w-2xl text-lg text-carbon/70">
                Anuarios, estudios y nichos sectoriales armados con la base, con el método explicado.
              </p>
            </div>
            <Link
              to="/informes"
              onClick={() => clicCta("informes_todos")}
              className="font-bold text-vino underline-offset-4 hover:underline"
            >
              Ver todos los informes <FlechaIcon className="ml-1" />
            </Link>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {informes.map((inf, i) => (
            <Reveal key={inf.slug} delay={i * 0.08}>
              <Link
                to={`/informes/${inf.slug}`}
                onClick={() => clicCta(`informe_${inf.slug}`)}
                className="group flex h-full flex-col overflow-hidden rounded-3xl bg-humo transition-transform hover:-translate-y-1"
              >
                <img
                  src={`/og/${inf.slug}.png`}
                  alt=""
                  width={1200}
                  height={630}
                  loading="lazy"
                  className="aspect-[1200/630] w-full object-cover"
                />
                <div className="flex flex-1 flex-col p-6">
                  <p className="text-xs font-bold uppercase tracking-widest text-vino">{inf.etiqueta}</p>
                  <h3 className="mt-2 text-xl font-bold group-hover:text-vino">{inf.titulo}</h3>
                  <p className="mt-2 leading-relaxed text-carbon/70">{inf.texto}</p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// Reemplaza a "Por qué acá y no en otro lado", cuyo argumento ("los
// buscadores nacionales no leen el Boletín de Mendoza") dejó de ser cierto.
// Sin nombrar a nadie, con diferenciales que se pueden verificar. Ver §6
// de docs/plan_mejora_landing.md.
const DIFERENCIALES = [
  {
    titulo: "Mendoza, a fondo",
    texto: "Leemos el Boletín Oficial de Mendoza edicto por edicto desde 2017. Casi todas las sociedades de la base tienen sus socios o autoridades cargados, cada uno con link al edicto que lo publicó. Los registros nacionales listan las sociedades mendocinas, pero no quiénes las integran.",
  },
  {
    titulo: "Análisis, no solo fichas",
    texto: "Anuarios que se actualizan solos, estudios con el método explicado y nichos sectoriales.",
  },
  {
    titulo: "Gratis, sin publicidad y sin muro",
    texto: "La ficha completa se ve sin cuenta. La cuenta, también gratis, suma descargas y alertas.",
  },
  {
    titulo: "Tu IA, sin claves ni créditos",
    texto: "El acceso para asistentes de IA es abierto: no pide cuenta, clave ni pago por consulta.",
  },
  {
    titulo: "Privacidad como regla",
    texto: "Las fichas de personas no se indexan en buscadores, no calculamos puntajes de riesgo y atendemos cada pedido de baja (Ley 25.326).",
  },
];

function PorQueIngcome() {
  return (
    <section className="bg-carbon px-6 py-24 text-white">
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <h2 className="text-4xl font-bold md:text-5xl">Por qué INGcome</h2>
        </Reveal>
        <div className="mt-12 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
          {DIFERENCIALES.map((d, i) => (
            <Reveal key={d.titulo} delay={(i % 3) * 0.08}>
              <h3 className="text-xl font-bold">{d.titulo}</h3>
              <p className="mt-2 leading-relaxed text-white/70">{d.texto}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const SEGMENTOS = [
  {
    para: "Estudios contables",
    texto: "Seguí la cartera de clientes y enterate por mail cuando se publica algo nuevo de cada uno.",
    cta: { to: "/notificaciones", texto: "Crear alertas", id: "para_contables" },
  },
  {
    para: "Escribanías y abogados",
    texto: "Ficha con link al edicto original y descarga en PDF para tu legajo o tu due diligence.",
    cta: { to: "/busqueda-avanzada", texto: "Buscar una sociedad", id: "para_escribanias" },
  },
  {
    para: "Prospección comercial",
    texto: "Las sociedades nuevas de tu rubro y tu departamento, apenas se publican.",
    cta: { to: "/sociedades/recientes", texto: "Ver las recientes", id: "para_prospeccion" },
  },
  {
    para: "Prensa e investigación",
    texto: "Anuarios y estudios con el método explicado y las fuentes citadas, listos para usar.",
    cta: { to: "/informes", texto: "Ver los informes", id: "para_prensa" },
  },
  {
    para: "Instituciones y municipios",
    texto: "¿Necesitás un informe de tu departamento o de tu sector? Contanos qué estás buscando.",
    cta: { to: "/informes#pedir-informe", texto: "Pedir un informe", id: "para_instituciones" },
  },
  {
    para: "Plataformas y desarrolladores",
    texto: "Conectá la base a tu asistente o a tu sistema con nuestro servidor MCP abierto.",
    cta: { to: "/ia", texto: "Ver cómo conectarlo", id: "para_desarrolladores" },
  },
];

function ParaQuien() {
  return (
    <section className="bg-humo px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <h2 className="text-4xl font-bold md:text-5xl">Para quién</h2>
        </Reveal>
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {SEGMENTOS.map((s, i) => (
            <Reveal key={s.para} delay={(i % 3) * 0.08}>
              <article className="flex h-full flex-col rounded-3xl bg-white p-8">
                <p className="text-xs font-bold uppercase tracking-widest text-vino">{s.para}</p>
                <p className="mt-3 text-lg leading-relaxed text-carbon/80">{s.texto}</p>
                <Link
                  to={s.cta.to}
                  onClick={() => clicCta(s.cta.id)}
                  className="mt-auto pt-5 font-bold text-vino underline-offset-4 hover:underline"
                >
                  {s.cta.texto} <FlechaIcon className="ml-1" />
                </Link>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// Reemplaza a la "Radiografía trimestral" (que nunca salió): el Índice
// mensual sí existe y se puede ver antes de suscribirse.
function IndiceMensual() {
  const [serie, setSerie] = useState<SerieIndice | null>(null);
  useEffect(() => {
    obtenerSerieIndice().then(setSerie).catch(() => setSerie(null));
  }, []);

  const ultimos = serie?.serie.slice(-13) ?? [];
  const ultimo = ultimos.at(-1);
  const maximo = Math.max(1, ...ultimos.map((p) => p.total));

  return (
    <section className="bg-vino px-6 py-24 text-white">
      <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-widest text-white/60">Índice mensual</p>
          <h2 className="mt-3 text-4xl font-bold md:text-5xl">
            {ultimo ? (
              <>
                {ultimo.total.toLocaleString("es-AR")} sociedades nuevas en {nombrePeriodo(ultimo.periodo)}
              </>
            ) : (
              "Cuántas sociedades se crean cada mes"
            )}
          </h2>
          {ultimo?.variacionInteranual != null && (
            <p className="mt-4 text-2xl font-bold">
              {formatoVariacion(ultimo.variacionInteranual)}{" "}
              <span className="text-base font-normal text-white/70">contra el mismo mes del año anterior</span>
            </p>
          )}
          <p className="mt-4 text-lg leading-relaxed text-white/80">
            Contadas edicto por edicto en el Boletín Oficial, con archivo de cada mes desde 2017. Recibilo por mail
            al cerrar cada mes.
          </p>
          <div className="mt-8">
            <FormularioLista
              lista="indice_mensual"
              boton="Recibir el índice"
              listo="Listo. Te llega con la próxima edición."
              sobreOscuro
            />
          </div>
          <Link
            to="/informes/indice-mensual"
            onClick={() => clicCta("indice_mensual")}
            className="mt-6 inline-block font-bold text-white underline-offset-4 hover:underline"
          >
            Ver el índice completo <FlechaIcon className="ml-1" />
          </Link>
        </Reveal>

        {ultimos.length > 0 && (
          <Reveal delay={0.1}>
            <figure>
              <div className="flex h-56 items-end gap-1.5" role="img" aria-label="Sociedades constituidas en los últimos 13 meses">
                {ultimos.map((p, i) => (
                  <Link
                    key={p.periodo}
                    to={`/informes/indice-mensual/${p.periodo}`}
                    title={`${nombrePeriodo(p.periodo)}: ${p.total}`}
                    className={`flex-1 rounded-t-md transition-opacity hover:opacity-100 ${
                      i === ultimos.length - 1 ? "bg-white" : "bg-white/40 opacity-90"
                    }`}
                    style={{ height: `${(p.total / maximo) * 100}%` }}
                  />
                ))}
              </div>
              <figcaption className="mt-3 flex justify-between text-xs text-white/60">
                <span>{periodoCorto(ultimos[0]!.periodo)}</span>
                <span>Últimos 13 meses</span>
                <span>{periodoCorto(ultimos.at(-1)!.periodo)}</span>
              </figcaption>
            </figure>
          </Reveal>
        )}
      </div>
    </section>
  );
}

// Listas de espera: medir demanda antes de construir (plan §7, bloques J y K).
// Prometen solo lo que está en camino; nada de fechas.
const PROXIMAMENTE: Array<{ lista: ListaLead; titulo: string; texto: string; boton: string }> = [
  {
    lista: "autoridades_vigentes",
    titulo: "Autoridades vigentes y cambios",
    texto:
      "Hoy las fichas muestran a los socios y autoridades de la constitución. Estamos sumando los cambios posteriores (designaciones, renuncias, cesiones de cuotas) y los concursos y quiebras.",
    boton: "Avisame",
  },
  {
    lista: "radar_pro",
    titulo: "Radar de sociedades nuevas",
    texto:
      "Un mail cada mañana con las sociedades nuevas que te interesan, filtradas por rubro, departamento o tipo, y exportables a planilla.",
    boton: "Sumarme a la lista",
  },
];

function Proximamente() {
  return (
    <section className="bg-humo px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <h2 className="text-4xl font-bold md:text-5xl">Próximamente</h2>
          <p className="mt-3 max-w-2xl text-lg text-carbon/60">
            Lo que estamos armando. Dejá tu mail y te avisamos cuando esté.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {PROXIMAMENTE.map((p, i) => (
            <Reveal key={p.lista} delay={i * 0.08}>
              <article className="flex h-full flex-col rounded-3xl bg-white p-8">
                <h3 className="text-2xl font-bold">{p.titulo}</h3>
                <p className="mt-3 mb-6 text-lg leading-relaxed text-carbon/75">{p.texto}</p>
                <div className="mt-auto">
                  <FormularioLista lista={p.lista} boton={p.boton} listo="Anotado. Te avisamos cuando esté." />
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function DatosPublicos() {
  return (
    <section id="nosotros" className="bg-white px-6 py-24">
      <div className="mx-auto grid max-w-7xl gap-12 md:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <h2 className="text-4xl font-bold md:sticky md:top-28 md:text-5xl">
            Datos públicos, <span className="text-vino">manejados en serio</span>
          </h2>
        </Reveal>

        <div className="space-y-6 text-lg leading-relaxed text-carbon/80">
          <Reveal>
            <p>
              Todo lo que se muestra acá proviene de información que la provincia y la nación
              publican de forma libre:
            </p>
            <ul className="mt-4 space-y-2">
              {FUENTES.map((f) => (
                <li key={f.url}>
                  <a
                    href={f.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-vino underline-offset-4 hover:underline"
                  >
                    {f.nombre} <FlechaIcon className="ml-1" />
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="rounded-2xl bg-humo p-6 text-base text-carbon/70">
              Conforme a la Ley 25.326 de Protección de Datos Personales, cualquier persona puede
              solicitar la rectificación o supresión de su información personal escribiendo a{" "}
              <a
                href={`mailto:${EMAIL_BAJA_DATOS}`}
                className="font-bold text-vino underline underline-offset-4"
              >
                {EMAIL_BAJA_DATOS}
              </a>
              .
            </p>
          </Reveal>
          <Reveal delay={0.15}>
            <p className="text-base text-carbon/50">
              Más detalle en{" "}
              <Link to="/terminos" className="font-bold text-vino underline-offset-4 hover:underline">
                Términos de uso
              </Link>{" "}
              y{" "}
              <Link
                to="/privacidad"
                className="font-bold text-vino underline-offset-4 hover:underline"
              >
                Privacidad
              </Link>
              .
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" className="bg-humo px-6 py-24">
      <div className="mx-auto max-w-3xl">
        <Reveal>
          <h2 className="text-4xl font-bold md:text-5xl">Preguntas frecuentes</h2>
        </Reveal>

        <div className="mt-10 space-y-3">
          {PREGUNTAS_FRECUENTES.map((p, i) => (
            <Reveal key={p.q} delay={i * 0.05}>
              <details className="group rounded-2xl bg-white p-6">
                <summary className="cursor-pointer list-none font-bold text-carbon">
                  <span className="flex items-center justify-between gap-4">
                    {p.q}
                    <span className="shrink-0 text-vino transition-transform group-open:rotate-45">
                      +
                    </span>
                  </span>
                </summary>
                <p className="mt-3 leading-relaxed text-carbon/70">{p.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
