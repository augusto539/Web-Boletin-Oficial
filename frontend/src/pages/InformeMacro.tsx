import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DescargarIcon } from "../components/DescargarIcon";
import { EtiquetaEstudio } from "../components/EtiquetaEstudio";
import { FuenteDatos } from "../components/FuenteDatos";
import { type BandaTemporal, GraficoSerieTemporal } from "../components/GraficoSerieTemporal";
import { Reveal } from "../components/Reveal";
import { ModalRegistro } from "../components/auth/ModalRegistro";
import { registrarDescarga } from "../lib/descargasApi";
import {
  cita,
  derivados,
  erre,
  FUENTE_PBG,
  FUENTES,
  hitos,
  lectura,
  mejor,
  mesCorto,
  mesesTexto,
  mesLargo,
  METODOLOGIA,
  num,
  pesos,
  porTrimestre,
  pValor,
  resumen,
  SUBTITULO_INFORME_MACRO,
  TITULO_INFORME_MACRO,
  trimestre,
  variacion,
} from "../lib/informeMacroTextos";
import { type InformeMacro as Datos, obtenerInformeMacro, type PruebaMacro } from "../lib/informesApi";
import { useAccionConSesion } from "../lib/useAccionConSesion";

const VINO = "#691824";
const VINO_CLARO = "#c48b94";
const CARBON_SUAVE = "#4b5259";
const GRIS = "#a3a8ad";

// Estudio fechado. Las cifras salen de /api/informes/economia
// (backend/src/informeMacro.ts); textos, hitos y fuentes en
// lib/informeMacroTextos.ts. Plan: docs/plan_informe_macro.md.
export default function InformeMacro() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState(false);
  const [generando, setGenerando] = useState(false);
  const { modalAbierto, ejecutar, alExito, cerrar } = useAccionConSesion();

  useEffect(() => {
    obtenerInformeMacro()
      .then(setDatos)
      .catch(() => setError(true));
  }, []);

  async function descargar() {
    if (!datos) return;
    setGenerando(true);
    try {
      const { exportarMacroPDF } = await import("../lib/exportarInforme");
      await exportarMacroPDF(datos);
      registrarDescarga("informe_macro", "pdf", null, TITULO_INFORME_MACRO);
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
              <h1 className="mt-2 text-4xl font-bold md:text-5xl">{TITULO_INFORME_MACRO}</h1>
              <p className="mt-2 text-lg text-carbon/60">{SUBTITULO_INFORME_MACRO}</p>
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
            Se suele pensar que cuando la economía crece se crean más empresas, y que en las crisis se
            crean menos. Comparamos nueve años de constituciones de sociedades en Mendoza con la
            actividad, el empleo, el salario y el crédito. La respuesta corta: no es tan así.
          </p>
          <p className="mt-3 text-sm text-carbon/50">
            Fuente: Boletín Oficial de la Provincia de Mendoza, series oficiales de INDEC, Secretaría de
            Trabajo y BCRA, y normativa citada en cada caso
          </p>
          <EtiquetaEstudio datosHasta={datos ? mesLargo(datos.corte) : "junio de 2026"} />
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

function Cifra({ titulo, valor, detalle }: { titulo: string; valor: string; detalle: string }) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm">
      <p className="text-xs font-bold tracking-wider text-carbon/50 uppercase">{titulo}</p>
      <p className="mt-2 text-3xl font-bold text-vino">{valor}</p>
      <p className="mt-1 text-xs text-carbon/60">{detalle}</p>
    </div>
  );
}

/** Índice del primer elemento cuyo mes es >= `mes`. */
const indiceMes = (meses: string[], mes: string) => Math.max(0, meses.findIndex((m) => m >= mes));

function bandaPandemia(meses: string[], d: Datos): BandaTemporal[] {
  const desde = meses.findIndex((m) => m >= d.pandemia.desde);
  if (desde < 0 || meses[desde]! > d.pandemia.hasta) return [];
  let hasta = desde;
  meses.forEach((m, i) => {
    if (m <= d.pandemia.hasta) hasta = i;
  });
  return [{ desde, hasta, etiqueta: "Pandemia (afuera del análisis)", color: GRIS }];
}

function Contenido({ d }: { d: Datos }) {
  const x = derivados(d);
  const hs = hitos(d);
  const emae = mejor(x.emae);
  const credito = mejor(x.credito);

  const mesesIndices = d.indices.map((i) => i.mes);
  const trims = porTrimestre(d);
  const etiquetasTrim = trims.map((t) => t.trimestre);
  // Mismo período que las correlaciones principales.
  const neut = d.neutralizada.filter((n) => n.mes >= d.analisisDesde);
  const mesesNeut = neut.map((n) => n.mes);
  const sa = d.decreto209.sa;
  const saMes = d.decreto209.saFirmadasPorMes;
  const promedioSa = (desde: string, hasta: string) => {
    const v = saMes.filter((m) => m.mes >= desde && m.mes <= hasta).map((m) => m.sa);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  };
  const saAntes = promedioSa("2023-03", "2024-02");
  const saDespues = promedioSa("2024-03", "2025-02");

  return (
    <>
      <Reveal delay={0.05}>
        <div className="mt-10 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-bold">Resumen</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-carbon/80">
            {resumen(d).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Cifra
            titulo="Años a contramano"
            valor={`${x.contra.length} de ${x.normales.length}`}
            detalle="las constituciones fueron para el lado opuesto que la actividad"
          />
          <Cifra
            titulo="Relación con la actividad"
            valor={emae ? `r = ${erre(emae.r)}` : "—"}
            detalle="prácticamente nula (0 = ninguna, ±1 = total)"
          />
          <Cifra
            titulo="Capital de una S.A."
            valor={`${pesos(sa.medianaAntes ?? 0).replace(".000", " mil")} → ${pesos((sa.medianaDespues ?? 0) / 1e6)} M`}
            detalle="mediana del capital declarado, antes y después de marzo de 2024"
          />
          <Cifra
            titulo="Relación con el crédito real"
            valor={credito ? `r = ${erre(credito.r)}` : "—"}
            detalle="más sociedades cuando cae el crédito: una hipótesis"
          />
        </div>
      </Reveal>

      {/* 1. Dos curvas */}
      <Reveal delay={0.1}>
        <div className="mt-10">
          <GraficoSerieTemporal
            titulo="1. Dos curvas que no se parecen"
            subtitulo="Constituciones, actividad y empleo de Mendoza, últimos 12 meses en cada punto (índice 2019 = 100)"
            etiquetas={mesesIndices.map(mesCorto)}
            etiquetasLargas={mesesIndices.map(mesLargo)}
            modo="lineas"
            series={[
              { nombre: "Constituciones", color: VINO, valores: d.indices.map((i) => i.constituciones) },
              { nombre: "Actividad (EMAE)", color: CARBON_SUAVE, valores: d.indices.map((i) => i.emae) },
              { nombre: "Empleo privado Mendoza", color: GRIS, valores: d.indices.map((i) => i.empleoMendoza) },
            ]}
            formatearValor={(v) => v.toLocaleString("es-AR", { maximumFractionDigits: 1 })}
            bandas={bandaPandemia(mesesIndices, d)}
            ejeDesdeCero={false}
            pie={
              <>
                Las constituciones crecieron un {variacion((d.indices.at(-1)?.constituciones ?? 100) - 100, 0).replace("+", "")} respecto
                de 2019. La actividad y el empleo, apenas se movieron. Fuente de las series económicas: <Cita id="api" />
              </>
            }
          />
        </div>
      </Reveal>

      <Reveal delay={0.15}>
        <div className="mt-4 overflow-x-auto rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-bold">Año por año</h2>
          <p className="mt-1 text-sm text-carbon/60">
            Variación contra el año anterior. En gris, los años en que las constituciones fueron para el
            mismo lado que la actividad.
          </p>
          <table className="mt-4 w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-carbon/10 text-left text-xs tracking-wider text-carbon/50 uppercase">
                <th className="py-2 pr-3 font-bold">Año</th>
                <th className="py-2 pr-3 text-right font-bold">Constituciones</th>
                <th className="py-2 pr-3 text-right font-bold">Var.</th>
                <th className="py-2 pr-3 text-right font-bold">Actividad nacional</th>
                <th className="py-2 pr-3 text-right font-bold">Empleo Mendoza</th>
                <th className="py-2 text-right font-bold">PBG Mendoza</th>
              </tr>
            </thead>
            <tbody>
              {d.anios.map((a) => {
                const mismo = a.variacion !== null && a.emae !== null && Math.sign(a.variacion) === Math.sign(a.emae);
                return (
                  <tr key={a.anio} className={`border-b border-carbon/5 ${mismo ? "text-carbon/45" : ""}`}>
                    <td className="py-2 pr-3 font-bold">{a.anio}</td>
                    <td className="py-2 pr-3 text-right">{num(a.total)}</td>
                    <td className="py-2 pr-3 text-right font-bold">{variacion(a.variacion, 0)}</td>
                    <td className="py-2 pr-3 text-right">{variacion(a.emae)}</td>
                    <td className="py-2 pr-3 text-right">{variacion(a.empleoMendoza)}</td>
                    <td className="py-2 text-right">
                      {variacion(a.pbgMendoza)}
                      {FUENTE_PBG[a.anio] && <Cita id={FUENTE_PBG[a.anio]!} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-carbon/50">
            El salto de 2018 es la llegada de la S.A.S., que todavía no existía en la mayor parte de 2017.
            El PBG de Mendoza es anual y viene de prensa y de la Universidad Nacional de Cuyo: no hay una
            serie oficial comparable, por eso no entra en los cálculos.
          </p>
        </div>
      </Reveal>

      {/* 2. Las reglas */}
      <Reveal delay={0.2}>
        <div className="mt-10">
          <GraficoSerieTemporal
            titulo="2. Lo que sí mueve la serie: las reglas"
            subtitulo="Constituciones por trimestre y por tipo de sociedad"
            etiquetas={etiquetasTrim}
            modo="barras"
            series={[
              { nombre: "S.A.S.", color: VINO, valores: trims.map((t) => t.sas) },
              { nombre: "S.A.", color: CARBON_SUAVE, valores: trims.map((t) => t.sa) },
              { nombre: "S.R.L.", color: VINO_CLARO, valores: trims.map((t) => t.srl) },
            ]}
            marcas={hs.map((h) => ({ indice: Math.max(0, etiquetasTrim.indexOf(trimestre(h.mes))), etiqueta: h.corto }))}
            pie={
              <ol className="space-y-1">
                {hs.map((h, k) => (
                  <li key={h.mes}>
                    <strong>{k + 1}.</strong> {h.texto}
                    {h.fuentes.map((f) => (
                      <Cita key={f} id={f} />
                    ))}
                  </li>
                ))}
              </ol>
            }
          />
        </div>
      </Reveal>

      <Reveal delay={0.25}>
        <div className="mt-4 space-y-4">
          <Tarjeta titulo="Tres cambios de reglas explican los grandes saltos">
            <p>
              <strong className="text-carbon">La llegada de la S.A.S.</strong> La Ley 27.349 creó en 2017 una
              sociedad más simple y barata de armar
              <Cita id="ley27349" />. En Mendoza, la primera se publicó el{" "}
              {d.primeraSas ? d.primeraSas.split("-").reverse().join("/") : "—"}. En 2018 y 2019 las constituciones
              se dispararon mientras la economía caía: no era más actividad, era una figura nueva, que además le
              quitó lugar a las S.A. y a las S.R.L. La provincia la reglamentó recién en marzo de 2020
              <Cita id="res420" />.
            </p>
            <p>
              <strong className="text-carbon">La pandemia.</strong> En marzo de 2020 las constituciones se
              frenaron siete semanas porque se cerraron las vías para certificar firmas. Lo contamos en detalle en{" "}
              <Link to="/informes/pandemia" className="font-bold text-vino hover:underline">
                La pandemia y la creación de sociedades
              </Link>
              .
            </p>
            <p>
              <strong className="text-carbon">El capital mínimo de las S.A.</strong> Desde el 01/03/2024, una
              sociedad anónima necesita $30.000.000 de capital; antes alcanzaba con $100.000
              <Cita id="decreto209" />. Las S.A.S., que piden dos salarios mínimos, no cambiaron. El efecto se ve
              en los datos con una precisión poco común:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Se firmaban unas {num(saAntes)} S.A. por mes en el año previo; en el año siguiente, unas{" "}
                {num(saDespues)}.
              </li>
              <li>
                La mediana del capital declarado pasó de {pesos(sa.medianaAntes ?? 0)} a{" "}
                <strong className="text-carbon">{pesos(sa.medianaDespues ?? 0)}</strong>: la mitad de las S.A.
                nuevas pone exactamente el mínimo. Antes, solo el {num(sa.pct30MAntes)} % declaraba $30 millones o
                más; después, el {num(sa.pct30MDespues)} %.
              </li>
              <li>
                Las S.A.S. ocuparon ese lugar. Su mediana de capital apenas se movió (de{" "}
                {pesos(d.decreto209.sas.medianaAntes ?? 0)} a {pesos(d.decreto209.sas.medianaDespues ?? 0)}).
              </li>
            </ul>
            <p className="text-xs text-carbon/55">
              Las S.R.L. también vienen bajando, sin una norma que las afecte directamente: parece un traspaso
              gradual hacia la S.A.S. Los fideicomisos, que Mendoza registra desde 2025
              <Cita id="fideicomisos" />, quedan afuera de este estudio porque no son sociedades.
            </p>
          </Tarjeta>
        </div>
      </Reveal>

      <Reveal delay={0.25}>
        <div className="mt-4">
          <GraficoSerieTemporal
            titulo="S.A. firmadas por mes, antes y después del Decreto 209/2024"
            subtitulo="Por fecha de firma del acto constitutivo"
            etiquetas={saMes.map((m) => mesCorto(m.mes))}
            etiquetasLargas={saMes.map((m) => mesLargo(m.mes))}
            modo="barras"
            series={[{ nombre: "S.A.", color: CARBON_SUAVE, valores: saMes.map((m) => m.sa) }]}
            marcas={[{ indice: indiceMes(saMes.map((m) => m.mes), "2024-03"), etiqueta: "Decreto 209/2024" }]}
            pie={
              <>
                1. 01/03/2024: entra en vigencia el capital mínimo de $30.000.000. Enero suele ser bajo por la feria.
                <Cita id="decreto209" />
              </>
            }
          />
        </div>
      </Reveal>

      {/* 3. Sacando las reglas del medio */}
      <Reveal delay={0.3}>
        <div className="mt-10">
          <Tarjeta titulo="3. Sacando las reglas del medio">
            <p>
              El traspaso de S.A. a S.A.S. de 2024 coincidió con una recesión. Si se miran las S.A.S. solas, parecen
              crecer cuando la economía cae; si se miran las S.A. solas, parecen caer con ella. Las dos lecturas son
              un espejismo del cambio de reglas.
            </p>
            <p>
              Para neutralizarlo, sumamos S.A. y S.A.S.: el traspaso entre ellas se cancela. Y miramos desde{" "}
              {mesesTexto(d)}, después de la pandemia y con la S.A.S. ya adoptada.
            </p>
          </Tarjeta>
        </div>
      </Reveal>

      <Reveal delay={0.3}>
        <div className="mt-4 space-y-4">
          <GraficoSerieTemporal
            titulo="S.A. + S.A.S.: variación interanual"
            subtitulo={`Últimos 12 meses contra los 12 anteriores, en %, de ${mesesTexto(d)}`}
            etiquetas={mesesNeut.map(mesCorto)}
            etiquetasLargas={mesesNeut.map(mesLargo)}
            modo="lineas"
            series={[{ nombre: "S.A. + S.A.S.", color: VINO, valores: neut.map((n) => n.acciones) }]}
            formatearValor={(v) => `${v.toLocaleString("es-AR", { maximumFractionDigits: 1 })} %`}
            bandas={bandaPandemia(mesesNeut, d)}
          />
          <GraficoSerieTemporal
            titulo="Crédito, salario y dólar real: variación interanual"
            subtitulo="Últimos 12 meses contra los 12 anteriores, en %, descontada la inflación"
            etiquetas={mesesNeut.map(mesCorto)}
            etiquetasLargas={mesesNeut.map(mesLargo)}
            modo="lineas"
            series={[
              { nombre: "Crédito personal real", color: CARBON_SUAVE, valores: neut.map((n) => n.creditoReal) },
              { nombre: "Salario real", color: VINO_CLARO, valores: neut.map((n) => n.salarioReal) },
              { nombre: "Tipo de cambio real", color: GRIS, valores: neut.map((n) => n.tipoCambioReal) },
            ]}
            formatearValor={(v) => `${v.toLocaleString("es-AR", { maximumFractionDigits: 1 })} %`}
            bandas={bandaPandemia(mesesNeut, d)}
            pie={
              <>
                Entre 2022 y 2024 cayeron el salario y el crédito real, y las constituciones crecieron. En 2025 el crédito
                real se disparó y las constituciones bajaron. El tipo de cambio real llega hasta diciembre de 2025.
                <Cita id="api" />
              </>
            }
          />
        </div>
      </Reveal>

      <Reveal delay={0.35}>
        <TablaPruebas d={d} />
      </Reveal>

      {/* 4. Hipótesis */}
      <Reveal delay={0.4}>
        <div className="mt-10">
          <Tarjeta titulo="4. Una hipótesis, no una conclusión">
            <p>
              Lo único que queda después de sacar las reglas del medio es una relación al revés de la intuición: se
              crean más sociedades cuando el crédito y el salario real se achican, y menos cuando se recuperan.
            </p>
            <p>
              Hay explicaciones posibles. Cuando el ingreso cae, más gente formaliza un emprendimiento propio o
              ordena su patrimonio en una sociedad. Cuando vuelve el crédito barato, la plata va a consumo o a otras
              inversiones.
            </p>
            <p>
              Pero desde 2021 hay un solo ciclo: una bajada (2022–2024) y una subida (2025). Un único episodio no
              alcanza para separar una relación de una coincidencia. Si el patrón se repite en el próximo ciclo,
              habrá algo; si no, fue casualidad. Volveremos a mirarlo con más datos.
            </p>
          </Tarjeta>
        </div>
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
              <li key={f.id} id={`fuente-${i + 1}`} className="flex scroll-mt-28 gap-2">
                <span className="w-6 shrink-0 text-right font-bold text-vino">[{i + 1}]</span>
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-carbon/80 hover:text-vino hover:underline">
                  {f.titulo}
                </a>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-carbon/50">
            Series económicas descargadas el {d.seriesDescargadasEl.split("-").reverse().join("/")}.
          </p>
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

function CeldaPrueba({ p }: { p: PruebaMacro | null }) {
  if (!p) return <td className="py-2 pr-3 text-right text-carbon/40">—</td>;
  const l = lectura(p);
  const clase = l === "clara" ? "font-bold text-vino" : l === "debil" ? "text-carbon" : "text-carbon/45";
  return (
    <td className={`py-2 pr-3 text-right ${clase}`}>
      {erre(p.r)}
      <span className="block text-[10px] font-normal text-carbon/45">p {pValor(p.p)}</span>
    </td>
  );
}

function TablaPruebas({ d }: { d: Datos }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-3xl bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-lg font-bold">Todas las variables que probamos</h2>
      <p className="mt-1 text-sm text-carbon/60">
        Correlación (r) entre cada variable y la creación de sociedades: 0 es ninguna relación, +1 o −1 una relación
        perfecta. Debajo, la probabilidad (p) de ver una correlación así de fuerte por puro azar. En{" "}
        <strong className="text-vino">color</strong>, las relaciones claras (|r| ≥ 0,5 y p &lt; 0,05); en gris, las
        débiles o nulas.
      </p>
      <table className="mt-4 w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-carbon/10 text-xs tracking-wider text-carbon/50 uppercase">
            <th className="py-2 pr-3 text-left font-bold">Variable</th>
            <th className="py-2 pr-3 text-right font-bold">
              S.A. + S.A.S.
              <span className="block text-[10px] font-normal normal-case">mismo mes</span>
            </th>
            <th className="py-2 pr-3 text-right font-bold">
              S.A. + S.A.S.
              <span className="block text-[10px] font-normal normal-case">4 meses antes</span>
            </th>
            <th className="py-2 pr-3 text-right font-bold">
              S.A.S. solas
              <span className="block text-[10px] font-normal normal-case">espejismo</span>
            </th>
            <th className="py-2 pr-3 text-right font-bold">
              Total desde 2019
              <span className="block text-[10px] font-normal normal-case">control</span>
            </th>
            <th className="py-2 text-right font-bold">
              Total desde 2020
              <span className="block text-[10px] font-normal normal-case">control</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {d.pruebas.map((v) => (
            <tr key={v.clave} className="border-b border-carbon/5">
              <td className="py-2 pr-3">{v.nombre}</td>
              <CeldaPrueba p={v.principal.d0} />
              <CeldaPrueba p={v.principal.d4} />
              <CeldaPrueba p={v.sasSolas} />
              <CeldaPrueba p={v.total2019} />
              <CeldaPrueba p={v.total2020} />
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-carbon/50">
        Las dos primeras columnas son el análisis principal ({mesesTexto(d)}). "S.A.S. solas" muestra la relación que
        aparece si no se neutraliza el traspaso de S.A. a S.A.S. Las columnas de control usan el total de sociedades
        desde 2019 y desde 2020 (sin la pandemia en ningún caso); la de 2019 incluye la adopción de la S.A.S., que
        coincidió con la devaluación de 2018.
      </p>
    </div>
  );
}
