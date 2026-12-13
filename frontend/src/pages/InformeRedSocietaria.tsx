import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DescargarIcon } from "../components/DescargarIcon";
import { FuenteDatos } from "../components/FuenteDatos";
import { GraficoBarras } from "../components/GraficoBarras";
import { GraficoLinea } from "../components/GraficoLinea";
import { Reveal } from "../components/Reveal";
import { ModalRegistro } from "../components/auth/ModalRegistro";
import { registrarDescarga } from "../lib/descargasApi";
import {
  apretones,
  dec,
  fechaActualizacion,
  ETIQUETAS_TAMANO_ISLA,
  fmtCentralidad,
  fmtPuente,
  GLOSARIO,
  METODOLOGIA,
  mesTexto,
  num,
  pct,
  resumen,
  SUBTITULO_INFORME_RED,
  TITULO_INFORME_RED,
} from "../lib/informeRedTextos";
import { type FilaSociedadRed, type InformeRed, obtenerInformeRed } from "../lib/informesApi";
import { useAccionConSesion } from "../lib/useAccionConSesion";

const VINO = "#691824";
const VINO_CLARO = "#c48b94";
const CARBON_SUAVE = "#4b5259";

// Informe en vivo: todo sale de /api/informes/red-societaria (recalculado
// cada noche con la red). Ver lib/informeRedTextos.ts para los textos.
export default function InformeRedSocietaria() {
  const [datos, setDatos] = useState<InformeRed | null>(null);
  const [error, setError] = useState(false);
  const [generando, setGenerando] = useState(false);
  const { modalAbierto, ejecutar, alExito, cerrar } = useAccionConSesion();

  useEffect(() => {
    obtenerInformeRed()
      .then(setDatos)
      .catch(() => setError(true));
  }, []);

  async function descargar() {
    if (!datos) return;
    setGenerando(true);
    try {
      const { exportarRedSocietariaPDF } = await import("../lib/exportarInforme");
      await exportarRedSocietariaPDF(datos);
      registrarDescarga("informe_red_societaria", "pdf", null, TITULO_INFORME_RED);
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
              <p className="text-xs font-bold tracking-wider text-vino uppercase">
                Informe en vivo · Análisis de redes
              </p>
              <h1 className="mt-2 text-4xl font-bold md:text-5xl">{TITULO_INFORME_RED}</h1>
              <p className="mt-2 text-lg text-carbon/60">{SUBTITULO_INFORME_RED}</p>
              {datos && (
                <p className="mt-2 text-sm text-carbon/50">
                  Actualizado el {fechaActualizacion(datos.actualizadoEl)} · se recalcula cada noche
                </p>
              )}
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
            Cada sociedad que se constituye en Mendoza une a un grupo de personas. Cuando alguien
            participa en más de una, esas sociedades quedan conectadas. Este informe mira el
            registro completo como esa gran red y la actualiza todos los días.
          </p>
          <p className="mt-3 text-sm text-carbon/50">
            ¿Por qué la red tiene esta forma? Lo explica el estudio{" "}
            <Link to="/informes/analisis-redes" className="font-bold text-vino hover:underline">
              El mapa oculto de las sociedades mendocinas
            </Link>{" "}
            (análisis al 31/07/2026).
          </p>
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

function Contenido({ d }: { d: InformeRed }) {
  const c = d.cifras;
  const crec = d.crecimientoIslaMayor;
  const totalCrec = crec.acrecion + crec.fusion;
  const anios = d.islaMayorPorAnio.map((a) => String(a.anio));
  const conc = d.concentracionPorAnio;

  const tarjetas = [
    { etiqueta: "Sociedades en la red", valor: num(c.sociedades) },
    { etiqueta: "Personas en la red", valor: num(c.personas) },
    { etiqueta: "Vínculos", valor: num(c.vinculos) },
    { etiqueta: "Islas", valor: num(c.islas) },
    { etiqueta: "En la isla mayor", valor: pct(100 * c.porcentajeIslaMayor) },
    { etiqueta: "Apretones de manos (promedio)", valor: num(apretones(c.distanciaPromedio)) },
  ];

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
        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {tarjetas.map((t) => (
            <div key={t.etiqueta} className="rounded-3xl bg-white p-5 shadow-sm">
              <p className="text-xs font-bold tracking-wider text-carbon/50 uppercase">{t.etiqueta}</p>
              <p className="mt-2 text-3xl font-bold text-vino">{t.valor}</p>
            </div>
          ))}
        </div>
      </Reveal>

      {/* 1. Archipiélago */}
      <Reveal delay={0.15}>
        <div className="mt-10">
          <GraficoBarras
            titulo="1. Un archipiélago"
            subtitulo="Cantidad de islas según cuántas personas y sociedades reúnen"
            datos={d.tamanosIslas.map((t) => ({
              etiqueta: `${ETIQUETAS_TAMANO_ISLA[t.rango] ?? t.rango} nodos`,
              etiquetaEje: ETIQUETAS_TAMANO_ISLA[t.rango] ?? t.rango,
              valor: t.islas,
            }))}
            etiquetaUnidad="islas"
          />
          <p className="mt-2 text-xs text-carbon/40">
            La gran mayoría de las islas son una sociedad con sus pocos socios, sin conexión con
            ninguna otra. Solo {num(d.tamanosIslas.filter((t) => ["51-100", "101-1000", "1001+"].includes(t.rango)).reduce((s, t) => s + t.islas, 0))}{" "}
            superan los 50 nodos.
          </p>
        </div>
      </Reveal>

      {/* 2. Isla mayor */}
      <Reveal delay={0.2}>
        <div className="mt-10">
          <GraficoLinea
            titulo="2. Cómo se formó la isla mayor"
            subtitulo="La isla más grande de hoy, al cierre de cada año"
            etiquetas={anios}
            formatearValor={num}
            series={[
              { nombre: "Tamaño de la isla en ese momento", color: VINO, valores: d.islaMayorPorAnio.map((a) => a.tamano) },
              {
                nombre: "Sus miembros que ya existían, todavía en otras islas",
                color: VINO_CLARO,
                valores: d.islaMayorPorAnio.map((a) => a.nodosQueYaExistian),
              },
            ]}
          />
          <div className="mt-4 rounded-3xl bg-white p-6 text-sm leading-relaxed text-carbon/80 shadow-sm sm:p-8">
            <p>
              Hoy la isla mayor reúne <strong className="text-carbon">{num(c.islaMayor)}</strong>{" "}
              personas y sociedades, el {pct(100 * c.porcentajeIslaMayor)} de toda la red. La
              distancia entre la línea clara y la oscura muestra a sus futuros miembros cuando
              todavía estaban sueltos, en islas separadas: la isla no creció sumando sociedades de a
              una, sino absorbiendo islas enteras.
            </p>
            {totalCrec > 0 && (
              <p className="mt-3">
                De todo lo que creció,{" "}
                <strong className="text-carbon">{pct((100 * crec.fusion) / totalCrec, 0)}</strong> fue
                por <strong className="text-carbon">fusión</strong> con islas que ya existían y{" "}
                {pct((100 * crec.acrecion) / totalCrec, 0)} por <strong className="text-carbon">acreción</strong>{" "}
                (sociedades nuevas que se le sumaron). Dentro de ella, dos miembros cualesquiera
                están en promedio a {num(apretones(c.distanciaPromedio))} apretones de manos; los
                más alejados, a {num(apretones(c.diametro))}.
              </p>
            )}
          </div>
        </div>
      </Reveal>

      {/* 3. Islas grandes */}
      <Reveal delay={0.25}>
        <div className="mt-10 overflow-x-auto rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-bold">3. Las islas más grandes</h2>
          <p className="mt-1 text-sm text-carbon/60">
            Cada isla se nombra por su sociedad con más vínculos.
          </p>
          <table className="mt-4 w-full min-w-[560px] text-left text-sm">
            <thead className="text-xs tracking-wider text-carbon/50 uppercase">
              <tr>
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Isla de…</th>
                <th className="py-2 pr-3 text-right">Personas y sociedades</th>
                <th className="py-2 pr-3">Desde</th>
                <th className="py-2 text-right">Creció por fusión</th>
              </tr>
            </thead>
            <tbody>
              {d.islasGrandes.map((i) => {
                const total = i.acrecion + i.fusion;
                return (
                  <tr key={i.puesto} className="border-t border-carbon/10">
                    <td className="py-2.5 pr-3 text-carbon/40">{i.puesto}</td>
                    <td className="py-2.5 pr-3">
                      <Link to={`/sociedad/${i.sociedadId}`} className="font-bold hover:text-vino hover:underline">
                        {i.nombre}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-bold text-vino">{num(i.nodos)}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-carbon/60">{mesTexto(i.desde)}</td>
                    <td className="py-2.5 text-right text-carbon/70">
                      {total > 0 ? pct((100 * i.fusion) / total, 0) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Reveal>

      {/* 4. Concentración */}
      <Reveal delay={0.3}>
        <div className="mt-10 grid gap-6">
          <GraficoLinea
            titulo="4. ¿Más gente con más sociedades?"
            subtitulo="De las personas que suman una sociedad cada año, qué parte ya tenía otra"
            etiquetas={conc.slice(1).map((p) => String(p.anio))}
            formatearValor={(v) => pct(v, 0)}
            datos={conc.slice(1).map((p) => ({
              etiqueta: String(p.anio),
              valor: p.debutantes + p.repetidores ? (100 * p.repetidores) / (p.debutantes + p.repetidores) : 0,
            }))}
          />
          <GraficoLinea
            titulo="Personas con varias sociedades"
            subtitulo="Porcentaje de todas las personas de la red, acumulado al cierre de cada año"
            etiquetas={conc.map((p) => String(p.anio))}
            formatearValor={(v) => pct(v)}
            series={[
              { nombre: "2 o más", color: VINO, valores: conc.map((p) => p.porcentaje2oMas) },
              { nombre: "3 o más", color: VINO_CLARO, valores: conc.map((p) => p.porcentaje3oMas) },
              { nombre: "6 o más", color: CARBON_SUAVE, valores: conc.map((p) => p.porcentaje6oMas) },
            ]}
          />
          <p className="text-xs text-carbon/40">
            El primer gráfico arranca en {conc[1]?.anio ?? ""}: la base empieza en {conc[0]?.anio ?? ""}, y
            ese año todos figuran como primera sociedad porque no hay historia previa. Las sociedades
            nuevas tienen en promedio {conc.at(-1)?.miembrosPorConstitucion ? dec(conc.at(-1)!.miembrosPorConstitucion!) : "—"}{" "}
            socios y autoridades
            {conc[0]?.miembrosPorConstitucion
              ? ` (en ${conc[0].anio}, ${dec(conc[0].miembrosPorConstitucion)})`
              : ""}
            .
          </p>
        </div>
      </Reveal>

      {/* 5. Rankings */}
      <Reveal delay={0.35}>
        <div className="mt-10">
          <h2 className="text-lg font-bold">5. Las sociedades más conectadas</h2>
          <p className="mt-1 text-sm text-carbon/60">
            Tres formas distintas de medir la importancia de una sociedad dentro de la red.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <Ranking
              titulo="Más vínculos"
              explicacion="Cantidad de socios y autoridades distintos."
              filas={d.rankings.masVinculos}
              formato={(v) => num(v)}
            />
            <Ranking
              titulo="Puentes"
              explicacion="Qué parte de los caminos más cortos de la red pasa por ella."
              filas={d.rankings.puentes}
              formato={fmtPuente}
            />
            <Ranking
              titulo="Más centrales"
              explicacion="PageRank: conectada con entidades a su vez bien conectadas (veces el promedio)."
              filas={d.rankings.centrales}
              formato={(v) => fmtCentralidad(v, d)}
            />
          </div>
        </div>
      </Reveal>

      {/* 6. Comunidades */}
      <Reveal delay={0.4}>
        <div className="mt-10 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-bold">6. Comunidades: los grupos dentro de las islas</h2>
          <p className="mt-2 text-sm leading-relaxed text-carbon/80">
            Una isla grande no es un bloque parejo: adentro hay grupos mucho más conectados entre sí
            que con el resto. La isla mayor se divide en {num(c.comunidadesEnIslaMayor)} comunidades.
            Estas son las {d.comunidadesMayores.length} más grandes de toda la red, con las
            actividades (CLAE) más frecuentes entre sus sociedades:
          </p>
          <div className="mt-5 space-y-4">
            {d.comunidadesMayores.map((com, k) => (
              <div key={k} className="rounded-2xl border border-carbon/10 p-4">
                <p className="text-sm">
                  <strong className="text-vino">Comunidad {k + 1}</strong>
                  {com.sociedadReferencia && (
                    <>
                      {" "}
                      · en torno a{" "}
                      <Link
                        to={`/sociedad/${com.sociedadReferencia.sociedadId}`}
                        className="font-bold hover:text-vino hover:underline"
                      >
                        {com.sociedadReferencia.nombre}
                      </Link>
                    </>
                  )}
                </p>
                <p className="mt-1 text-xs text-carbon/50">
                  {num(com.sociedades)} sociedades y {num(com.personas)} personas
                </p>
                {com.actividades.length > 0 && (
                  <ul className="mt-2 space-y-0.5 text-sm text-carbon/70">
                    {com.actividades.map((a) => (
                      <li key={a.nombre}>
                        {a.nombre}{" "}
                        <span className="text-carbon/40">
                          ({num(a.sociedades)} de {num(com.sociedadesConActividad)} con actividad registrada)
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-carbon/40">
            Ninguna comunidad está dominada por un solo rubro: lo que las une son las personas, no
            la actividad. Las comunidades se recalculan con la red y pueden cambiar de un día a otro
            cuando entran sociedades nuevas.
          </p>
        </div>
      </Reveal>

      {/* Glosario */}
      <Reveal delay={0.45}>
        <div className="mt-10 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-bold">Glosario</h2>
          <dl className="mt-4 space-y-3 text-sm leading-relaxed">
            {GLOSARIO.map((g) => (
              <div key={g.termino}>
                <dt className="font-bold text-carbon">{g.termino}</dt>
                <dd className="text-carbon/70">{g.definicion}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Reveal>

      {/* Metodología */}
      <Reveal delay={0.5}>
        <div className="mt-10 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-bold">Metodología y límites</h2>
          <div className="mt-4 space-y-3 text-sm leading-relaxed text-carbon/80">
            {METODOLOGIA.map((m) => (
              <p key={m.titulo}>
                <strong className="text-carbon">{m.titulo}</strong> {m.texto}
              </p>
            ))}
          </div>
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

function Ranking({
  titulo,
  explicacion,
  filas,
  formato,
}: {
  titulo: string;
  explicacion: string;
  filas: FilaSociedadRed[];
  formato: (v: number) => string;
}) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm">
      <p className="font-bold">{titulo}</p>
      <p className="mt-1 text-xs text-carbon/50">{explicacion}</p>
      <ol className="mt-3 space-y-1.5 text-sm">
        {filas.map((f, i) => (
          <li key={f.sociedadId} className="flex items-baseline gap-2">
            <span className="w-4 shrink-0 text-right text-xs text-carbon/40">{i + 1}</span>
            <Link
              to={`/sociedad/${f.sociedadId}`}
              className="min-w-0 flex-1 truncate hover:text-vino hover:underline"
              title={f.nombre}
            >
              {f.nombre}
            </Link>
            <span className="shrink-0 text-xs font-bold text-vino">{formato(f.valor)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
