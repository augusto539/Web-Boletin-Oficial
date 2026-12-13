import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DescargarIcon } from "../components/DescargarIcon";
import { EtiquetaEstudio } from "../components/EtiquetaEstudio";
import { FuenteDatos } from "../components/FuenteDatos";
import { GraficoBarras } from "../components/GraficoBarras";
import { GraficoSerieTemporal } from "../components/GraficoSerieTemporal";
import { Reveal } from "../components/Reveal";
import { ModalRegistro } from "../components/auth/ModalRegistro";
import { registrarDescarga } from "../lib/descargasApi";
import {
  cita,
  CRONOLOGIA,
  dec,
  derivados,
  EVENTOS_POSTERIORES,
  fechaCorta,
  FUENTES,
  indiceSemana,
  mesCorto,
  mesLargo,
  METODOLOGIA,
  num,
  pct,
  periodo,
  primerMesPorEncima,
  resumen,
  semanaCorta,
  SUBTITULO_INFORME_PANDEMIA,
  TITULO_INFORME_PANDEMIA,
} from "../lib/informePandemiaTextos";
import { type InformePandemia as Datos, obtenerInformePandemia } from "../lib/informesApi";
import { useAccionConSesion } from "../lib/useAccionConSesion";

const VINO = "#691824";
const VINO_CLARO = "#c48b94";
const CARBON_SUAVE = "#4b5259";
const GRIS = "#a3a8ad";

// Estudio fechado sobre 2019–2022. Las cifras salen de /api/informes/pandemia
// (backend/src/informePandemia.ts); textos, cronología y fuentes en
// lib/informePandemiaTextos.ts. Plan: docs/plan_informe_pandemia.md.
export default function InformePandemia() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState(false);
  const [generando, setGenerando] = useState(false);
  const { modalAbierto, ejecutar, alExito, cerrar } = useAccionConSesion();

  useEffect(() => {
    obtenerInformePandemia()
      .then(setDatos)
      .catch(() => setError(true));
  }, []);

  async function descargar() {
    if (!datos) return;
    setGenerando(true);
    try {
      const { exportarPandemiaPDF } = await import("../lib/exportarInforme");
      await exportarPandemiaPDF(datos);
      registrarDescarga("informe_pandemia", "pdf", null, TITULO_INFORME_PANDEMIA);
    } finally {
      setGenerando(false);
    }
  }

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
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-wider text-vino uppercase">Informe de datos · Estudios</p>
              <h1 className="mt-2 text-4xl font-bold md:text-5xl">{TITULO_INFORME_PANDEMIA}</h1>
              <p className="mt-2 text-lg text-carbon/60">{SUBTITULO_INFORME_PANDEMIA}</p>
            </div>
            <button
              type="button"
              onClick={() => ejecutar(descargar)}
              disabled={generando || !datos}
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
          <p className="mt-4 max-w-2xl text-lg text-carbon/70">
            En marzo de 2020 la creación de sociedades en Mendoza se detuvo casi por completo durante
            siete semanas. No dejó de salir el Boletín Oficial: lo que se cerraron fueron las puertas
            donde se firma una sociedad. Este estudio reconstruye qué pasó, por qué y cómo fue el
            rebote.
          </p>
          <p className="mt-3 text-sm text-carbon/50">
            Fuente: Boletín Oficial de la Provincia de Mendoza (2019–2022) y normativa citada en cada
            caso
          </p>
          <EtiquetaEstudio
            datosHasta="de 2019 a 2022"
            aclaracion="Período cerrado: las cifras se calculan sobre la base y solo cambian si una sociedad pide la baja de sus datos."
          />
        </Reveal>

        {error && (
          <p className="mt-10 rounded-3xl bg-white p-6 text-sm text-carbon/70 shadow-sm">
            No pudimos cargar el informe en este momento. Probá de nuevo en unos minutos.
          </p>
        )}
        {!datos && !error && <p className="mt-10 text-sm text-carbon/50">Cargando el informe…</p>}
        {datos && <Contenido d={datos} />}
      </div>

      {modalAbierto && (
        <ModalRegistro titulo="Registrate gratis para descargar" onExito={alExito} onCerrar={cerrar} />
      )}
    </main>
  );
}

function Cita({ id }: { id: string }) {
  const n = cita(id);
  return (
    <a href={`#fuente-${n}`} className="align-super text-[0.7em] font-bold text-vino hover:underline">
      [{n}]
    </a>
  );
}

function Tarjeta({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-lg font-bold">{titulo}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-carbon/80">{children}</div>
    </div>
  );
}

function Contenido({ d }: { d: Datos }) {
  const x = derivados(d);
  const a = d.aislamiento;
  const pre = periodo(d, "pre");

  // Serie larga.
  const iAisl = indiceSemana(d.semanas, "2020-03-20");
  const iDisp = indiceSemana(d.semanas, "2020-06-09");
  const iFin2020 = indiceSemana(d.semanas, "2020-12-31");
  const marcasLargas = [CRONOLOGIA.find((e) => e.fecha === "2020-05-14")!, ...EVENTOS_POSTERIORES];

  // Detalle de febrero a julio de 2020.
  const zoom = d.semanas.filter((s) => s.semana >= "2020-02-03" && s.semana <= "2020-07-27");
  const bolZoom = zoom.filter((s) => s.semana >= "2020-03-23" && s.semana <= "2020-05-04").map((s) => s.boletines);
  const eventosZoom = CRONOLOGIA.filter((e) => e.fecha >= "2020-02-03");

  // Rebote: un año por serie, de enero a diciembre.
  const aniosRebote = [2019, 2020, 2021, 2022];
  const coloresRebote = [GRIS, VINO, VINO_CLARO, CARBON_SUAVE];
  const primerMes = primerMesPorEncima(d);

  const demora = d.demoraMensual.filter((m) => m.mes <= "2021-12");
  const marzo = d.primeraQuincenaMarzo;

  return (
    <>
      <Reveal delay={0.05}>
        <div className="mt-10 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-bold">Resumen</h2>
          <ul className="mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-carbon/80">
            {resumen(d).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { etiqueta: "Firmadas en el aislamiento", valor: num(a.firmadas), nota: `de ~${num(x.esperadas)} esperables` },
            { etiqueta: "Semanas casi en cero", valor: num(x.semanasEnCero), nota: "2 o menos publicadas" },
            { etiqueta: "Boletines en ese lapso", valor: num(x.boletines), nota: "nunca dejó de salir" },
            {
              etiqueta: "2.º semestre 2020",
              valor: `${x.variacionSegundoSemestre >= 0 ? "+" : ""}${pct(x.variacionSegundoSemestre)}`,
              nota: "contra el de 2019",
            },
          ].map((t) => (
            <div key={t.etiqueta} className="rounded-3xl bg-white p-5 shadow-sm">
              <p className="text-xs font-bold tracking-wider text-carbon/50 uppercase">{t.etiqueta}</p>
              <p className="mt-2 text-3xl font-bold text-vino">{t.valor}</p>
              <p className="mt-1 text-xs text-carbon/50">{t.nota}</p>
            </div>
          ))}
        </div>
      </Reveal>

      {/* 1. La curva */}
      <Reveal delay={0.15}>
        <div className="mt-10">
          <GraficoSerieTemporal
            titulo="1. Cuatro años de sociedades, semana a semana"
            subtitulo="Constituciones publicadas por semana en el Boletín Oficial de Mendoza, 2019–2022"
            etiquetas={d.semanas.map((s) => semanaCorta(s.semana))}
            etiquetasLargas={d.semanas.map((s) => `Semana del ${fechaCorta(s.semana)}`)}
            series={[{ nombre: "Constituciones", color: VINO, valores: d.semanas.map((s) => s.publicadas) }]}
            modo="lineas"
            bandas={[
              { desde: iAisl, hasta: iDisp - 1, etiqueta: "Aislamiento" },
              { desde: iDisp, hasta: iFin2020, etiqueta: "Distanciamiento", color: "#c48b94" },
            ]}
            marcas={marcasLargas.map((e) => ({ indice: indiceSemana(d.semanas, e.fecha), etiqueta: e.corto }))}
            pie={
              <ol className="space-y-0.5">
                {marcasLargas.map((e, k) => (
                  <li key={e.fecha}>
                    <strong>{k + 1}.</strong> {fechaCorta(e.fecha)}: {e.texto}{" "}
                    {e.fuentes.map((f) => (
                      <Cita key={f} id={f} />
                    ))}
                  </li>
                ))}
              </ol>
            }
          />
          <p className="mt-3 text-sm leading-relaxed text-carbon/70">
            Antes de la pandemia se publicaban unas {num(pre.porSemana)} constituciones por semana. El
            pozo de 2020 es el único de los cuatro años: ni el retroceso de fase de agosto de 2020 ni
            la segunda ola de 2021 dejaron una marca parecida.
          </p>
        </div>
      </Reveal>

      {/* 2. Siete semanas */}
      <Reveal delay={0.2}>
        <div className="mt-10 space-y-4">
          <GraficoSerieTemporal
            titulo="2. Siete semanas en cero"
            subtitulo="Constituciones por semana, de febrero a julio de 2020: por fecha de firma y por fecha de publicación"
            etiquetas={zoom.map((s) => semanaCorta(s.semana))}
            etiquetasLargas={zoom.map((s) => `Semana del ${fechaCorta(s.semana)} · ${s.boletines} boletines`)}
            series={[
              { nombre: "Firmadas", color: VINO, valores: zoom.map((s) => s.firmadas) },
              { nombre: "Publicadas", color: GRIS, valores: zoom.map((s) => s.publicadas) },
            ]}
            modo="lineas"
            bandas={[
              {
                desde: indiceSemana(zoom, "2020-03-20"),
                hasta: indiceSemana(zoom, "2020-06-08"),
                etiqueta: "Aislamiento",
              },
            ]}
            marcas={eventosZoom.map((e) => ({ indice: indiceSemana(zoom, e.fecha), etiqueta: e.corto }))}
            pie={`Mientras tanto, el Boletín Oficial publicó entre ${Math.min(...bolZoom)} y ${Math.max(...bolZoom)} ediciones por semana.`}
          />
          <Tarjeta titulo="Por qué se frenó: la firma, no el Boletín">
            <p>
              Desde 2019, Personas Jurídicas recibe las constituciones en formato digital
              <Cita id="res3600" />. Pero el contrato de una S.A.S. tiene que llevar las{" "}
              <strong>firmas certificadas</strong> por un escribano, un banco, un juez o un funcionario
              de Personas Jurídicas
              <Cita id="res420" />. Durante el aislamiento las cuatro vías estuvieron cerradas: el
              Colegio Notarial consideró ilegal abrir las escribanías
              <Cita id="colegio" /> y Personas Jurídicas no atendía.
            </p>
            <p>
              Por eso no solo cayeron las publicaciones: también las firmas. Entre el{" "}
              {fechaCorta(a.desde)} y el {fechaCorta(a.hasta)} se firmaron {num(a.firmadas)}{" "}
              constituciones en toda la provincia
              {a.firmadasPublicadasDespues === a.firmadas
                ? ", y todas se publicaron después de esa fecha"
                : `, ${num(a.firmadasPublicadasDespues)} de ellas publicadas después`}
              .
            </p>
            <ol className="mt-2 space-y-2 border-l-2 border-vino/20 pl-4">
              {eventosZoom.map((e, k) => (
                <li key={e.fecha}>
                  <span className="font-bold text-carbon">
                    {k + 1}. {fechaCorta(e.fecha)}
                  </span>{" "}
                  · {e.texto}{" "}
                  {e.fuentes.map((f) => (
                    <Cita key={f} id={f} />
                  ))}
                </li>
              ))}
            </ol>
          </Tarjeta>
        </div>
      </Reveal>

      {/* 3. Las que se colaron */}
      <Reveal delay={0.25}>
        <div className="mt-10 overflow-x-auto rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-bold">3. Las {num(d.coladas.length)} que se colaron</h2>
          <p className="mt-1 text-sm text-carbon/60">
            Constituciones publicadas entre el {fechaCorta(a.publicadasDesde)} y el {fechaCorta(a.hasta)}.
            {x.coladasFirmadasAntes === d.coladas.length &&
              " Todas se habían firmado antes del aislamiento: eran trámites que ya estaban en curso."}
          </p>
          <table className="mt-4 w-full min-w-[560px] text-left text-sm">
            <thead className="text-xs tracking-wider text-carbon/50 uppercase">
              <tr>
                <th className="py-2 pr-3">Sociedad</th>
                <th className="py-2 pr-3">Firmada</th>
                <th className="py-2 pr-3">Publicada</th>
                <th className="py-2">Actividad principal</th>
              </tr>
            </thead>
            <tbody>
              {d.coladas.map((c) => (
                <tr key={c.sociedadId} className="border-t border-carbon/10">
                  <td className="py-2.5 pr-3">
                    <Link to={`/sociedad/${c.sociedadId}`} className="font-bold hover:text-vino hover:underline">
                      {c.nombre}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap">{c.firmada ? fechaCorta(c.firmada) : "—"}</td>
                  <td className="py-2.5 pr-3 whitespace-nowrap">{fechaCorta(c.publicada)}</td>
                  <td className="py-2.5 text-carbon/70">{c.actividad ?? "Sin dato"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>

      {/* 4. La reapertura */}
      <Reveal delay={0.3}>
        <div className="mt-10 space-y-4">
          <Tarjeta titulo="4. La reapertura del registro">
            <p>
              Personas Jurídicas reabrió por partes. El 27/04/2020 volvió solo para balances, cambios de
              autoridades y certificados de vigencia
              <Cita id="res750" />. Las constituciones recién se pudieron presentar desde el 14/05/2020
              <Cita id="res875" />
              <Cita id="prensa875" />. Esa semana se publicaron {num(x.semana11Mayo)}, y la siguiente{" "}
              {num(x.semana18Mayo)}.
            </p>
            <p>
              <strong>Una cautela:</strong> en esos mismos días se habilitaron las profesiones liberales
              <Cita id="profesiones" /> y el comercio en general
              <Cita id="da766" />. Ninguna de esas normas nombra a los escribanos, y no encontramos una
              norma de Mendoza que fije cuándo volvieron a atender. La recuperación coincide con la
              reapertura del registro, pero los datos no permiten atribuírsela solo a ella.
            </p>
          </Tarjeta>
          <GraficoSerieTemporal
            titulo="Cuánto tardaba en publicarse una sociedad"
            subtitulo="Días entre la firma y la publicación (mediana de cada mes), 2019–2021"
            etiquetas={demora.map((m) => mesCorto(m.mes))}
            etiquetasLargas={demora.map((m) => mesLargo(m.mes))}
            series={[{ nombre: "Días", color: VINO, valores: demora.map((m) => m.dias) }]}
            modo="lineas"
            formatearValor={(v) => `${num(v)} días`}
            pie="En abril y mayo de 2020 se publicaron los pocos trámites que habían quedado pendientes de marzo: de ahí el salto. Después de la reapertura, la demora volvió enseguida a lo normal."
          />
        </div>
      </Reveal>

      {/* 5. El rebote */}
      <Reveal delay={0.35}>
        <div className="mt-10 space-y-4">
          <GraficoSerieTemporal
            titulo="5. El rebote"
            subtitulo="Constituciones publicadas por mes, un año por línea"
            etiquetas={["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]}
            series={aniosRebote.map((y, k) => ({
              nombre: String(y),
              color: coloresRebote[k]!,
              valores: Array.from(
                { length: 12 },
                (_, m) => d.meses.find((r) => r.mes === `${y}-${String(m + 1).padStart(2, "0")}`)?.constituciones ?? null,
              ),
            }))}
            modo="lineas"
          />
          <Tarjeta titulo="La demanda contenida">
            <p>
              Las sociedades que no se crearon en abril no se perdieron: se crearon después.
              {primerMes && ` Desde ${mesLargo(primerMes)}, cada mes de 2020 superó al mismo mes de 2019.`}{" "}
              {x.a19 && x.a20 && (
                <>
                  El año cerró con {num(x.a20.total)} constituciones, {pct(Math.abs(x.variacion2020))}{" "}
                  {x.variacion2020 < 0 ? "menos" : "más"} que 2019, aunque se perdieron casi dos meses.
                </>
              )}{" "}
              {x.a21 && x.a22 && (
                <>
                  2021 ({num(x.a21.total)}) y 2022 ({num(x.a22.total)}) quedaron en un nivel más alto que
                  antes de la pandemia.
                </>
              )}
            </p>
            {x.a20 && (
              <p className="text-xs text-carbon/50">
                Control externo: la base cuenta {num(x.a20.sas)} S.A.S. constituidas en Mendoza en 2020. Un
                relevamiento del Estudio Pérez Hualde, citado por iProfesional, cuenta 1.524
                <Cita id="iprofesional" />.
              </p>
            )}
          </Tarjeta>
          <div className="grid gap-4 md:grid-cols-2">
            <GraficoBarras
              titulo="¿Hubo apuro antes del cierre?"
              subtitulo="Constituciones firmadas entre el 2 y el 15 de marzo de cada año"
              datos={marzo.map((m) => ({ etiqueta: String(m.anio), valor: m.firmas }))}
              etiquetaUnidad="firmas"
            />
            <Tarjeta titulo="Probablemente no">
              <p>
                La primera quincena de marzo de 2020 tuvo más firmas que la de 2019 y la de 2021. Pero la
                serie crece año a año (2022 y 2023 también son altos) y el 1 de marzo de 2020 había entrado
                en vigencia el nuevo régimen de S.A.S.
                <Cita id="res420" />. Con estos datos no se puede afirmar que haya habido un apuro por la
                pandemia.
              </p>
            </Tarjeta>
          </div>
          <Tarjeta titulo="¿Y en otros lugares?">
            <p>
              No hay estadísticas públicas mensuales para todo el país. En la Ciudad de Buenos Aires, un
              pedido de acceso a la información mostró que las S.A.S. inscriptas pasaron de 493 en enero
              de 2020 a 37 en abril y 28 en junio
              <Cita id="iprofesional" />. Allí, a diferencia de Mendoza, no hubo rebote en junio. La
              comparación no es directa: ese año la Inspección General de Justicia endureció los
              requisitos para las S.A.S. y dejó de aceptar la firma electrónica
              <Cita id="igj" />.
            </p>
          </Tarjeta>
        </div>
      </Reveal>

      {/* 6. Antes, durante y después */}
      <Reveal delay={0.4}>
        <AntesDuranteDespues d={d} />
      </Reveal>

      <Reveal delay={0.45}>
        <div className="mt-10">
          <Tarjeta titulo="Metodología y límites">
            {METODOLOGIA.map((m) => (
              <p key={m.titulo}>
                <strong className="text-carbon">{m.titulo}</strong> {m.texto}
              </p>
            ))}
          </Tarjeta>
        </div>
      </Reveal>

      <Reveal delay={0.5}>
        <div className="mt-10 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-bold">Fuentes</h2>
          <ol className="mt-4 space-y-2 text-sm">
            {FUENTES.map((f, i) => (
              <li key={f.id} id={`fuente-${i + 1}`} className="flex gap-2 scroll-mt-28">
                <span className="w-6 shrink-0 text-right font-bold text-vino">[{i + 1}]</span>
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-carbon/80 hover:text-vino hover:underline">
                  {f.titulo}
                </a>
              </li>
            ))}
          </ol>
        </div>
      </Reveal>

      <Reveal delay={0.55}>
        <div className="mt-10">
          <FuenteDatos />
        </div>
      </Reveal>
    </>
  );
}

function AntesDuranteDespues({ d }: { d: Datos }) {
  const ps = d.periodos;
  const filas: { etiqueta: string; valores: string[] }[] = [
    { etiqueta: "Constituciones", valores: ps.map((p) => num(p.constituciones)) },
    { etiqueta: "Por semana", valores: ps.map((p) => dec(p.porSemana)) },
    { etiqueta: "S.A.S.", valores: ps.map((p) => pct(p.tipos.sas)) },
    { etiqueta: "S.R.L.", valores: ps.map((p) => pct(p.tipos.srl)) },
    { etiqueta: "S.A.", valores: ps.map((p) => pct(p.tipos.sa)) },
    {
      etiqueta: "Socios y autoridades por sociedad",
      valores: ps.map((p) => (p.miembrosPorConstitucion === null ? "—" : dec(p.miembrosPorConstitucion))),
    },
    {
      etiqueta: "Personas que fundan por primera vez",
      valores: ps.map((p) => (p.debutantes === null ? "—" : pct(p.debutantes))),
    },
  ];
  const deptos = d.departamentos.slice(0, 8);

  return (
    <div className="mt-10 space-y-4">
      <div className="overflow-x-auto rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-lg font-bold">6. Antes, durante y después</h2>
        <p className="mt-1 text-sm text-carbon/60">
          Las sociedades de cada fase, por fecha de publicación. El período de aislamiento tiene pocos
          casos y casi todos de sus últimas semanas: sus porcentajes son orientativos.
        </p>
        <TablaPeriodos d={d} filas={filas} />
        <p className="mt-3 text-sm leading-relaxed text-carbon/70">
          El perfil de las sociedades casi no cambió: el mismo peso de las S.A.S., la misma cantidad de
          socios y autoridades. La pandemia cambió cuántas sociedades se crearon y cuándo, no qué tipo de
          sociedades.
        </p>
      </div>

      <div className="overflow-x-auto rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <h3 className="font-bold">Actividades más frecuentes</h3>
        <p className="mt-1 text-xs text-carbon/50">
          Grupo CLAE de la actividad principal, como % de las sociedades de cada período con actividad
          registrada en ARCA ({ps.map((p) => `${p.etiqueta.toLowerCase()}: ${num(d.actividadesConDato[p.clave] ?? 0)}`).join(" · ")}).
        </p>
        <TablaPeriodos
          d={d}
          filas={d.actividades.map((a) => ({
            etiqueta: a.grupo,
            valores: ps.map((p) => pct(a.porPeriodo[p.clave] ?? 0, 1)),
          }))}
        />
      </div>

      <div className="overflow-x-auto rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <h3 className="font-bold">Departamentos</h3>
        <p className="mt-1 text-xs text-carbon/50">
          % de las sociedades de cada período con domicilio identificado. Los 8 departamentos con más
          sociedades.
        </p>
        <TablaPeriodos
          d={d}
          filas={deptos.map((x) => ({
            etiqueta: x.departamento,
            valores: ps.map((p) => pct(x.porPeriodo[p.clave] ?? 0, 1)),
          }))}
        />
      </div>
    </div>
  );
}

function TablaPeriodos({ d, filas }: { d: Datos; filas: { etiqueta: string; valores: string[] }[] }) {
  return (
    <table className="mt-4 w-full min-w-[600px] text-left text-sm">
      <thead className="text-xs tracking-wider text-carbon/50 uppercase">
        <tr>
          <th className="py-2 pr-3" />
          {d.periodos.map((p) => (
            <th key={p.clave} className="py-2 pr-3 text-right">
              {p.etiqueta}
              <span className="block text-[10px] font-normal tracking-normal normal-case">{p.detalle}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.map((f) => (
          <tr key={f.etiqueta} className="border-t border-carbon/10">
            <td className="py-2 pr-3 text-carbon/80">{f.etiqueta}</td>
            {f.valores.map((v, i) => (
              <td key={d.periodos[i]!.clave} className={`py-2 pr-3 text-right ${i === 1 ? "text-carbon/50" : "font-bold text-carbon"}`}>
                {v}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
