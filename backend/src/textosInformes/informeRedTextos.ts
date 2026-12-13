// ARCHIVO GENERADO por backend/scripts/sincronizar-textos.mjs a partir de
// frontend/src/lib/informeRedTextos.ts. No editar acá: editar el original.

// Textos y formatos del informe "La red societaria de Mendoza" (en vivo),
// compartidos entre la página web y el PDF. El informe se actualiza solo, así
// que NINGÚN texto lleva cifras fijas: todo lo que cambia se arma acá con los
// datos del día. Ver backend/src/informeRed.ts.
import type { InformeRed } from "../informeRed.js";

export const TITULO_INFORME_RED = "La red societaria de Mendoza";
export const SUBTITULO_INFORME_RED = "Quién está conectado con quién, en vivo";

export const num = (v: number) => Math.round(v).toLocaleString("es-AR");
export const pct = (v: number, decimales = 1) =>
  `${v.toLocaleString("es-AR", { maximumFractionDigits: decimales })} %`;
export const dec = (v: number, decimales = 1) =>
  v.toLocaleString("es-AR", { maximumFractionDigits: decimales, minimumFractionDigits: decimales });

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
/** "2017-05" → "mayo de 2017" */
export const mesTexto = (mes: string) => {
  const [a, m] = mes.split("-");
  return `${MESES[Number(m) - 1]} de ${a}`;
};

/** Fecha del último cálculo, en hora de Mendoza (el cálculo puede correr
 * pasada la medianoche UTC y, con la fecha UTC, mostraría el día siguiente). */
export const fechaActualizacion = (iso: string) =>
  new Date(iso).toLocaleDateString("es-AR", {
    timeZone: "America/Argentina/Mendoza",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

/** Intermediación (0..1) como % de los caminos más cortos que pasan por ahí. */
export const fmtPuente = (v: number) =>
  `${(v * 100).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;

/** PageRank como "veces el promedio" (el promedio es 1/nodos). */
export const fmtCentralidad = (v: number, d: InformeRed) =>
  `${dec(v * (d.cifras.sociedades + d.cifras.personas))}×`;

export const ETIQUETAS_TAMANO_ISLA: Record<string, string> = {
  "2": "2",
  "3-5": "3 a 5",
  "6-10": "6 a 10",
  "11-50": "11 a 50",
  "51-100": "51 a 100",
  "101-1000": "101 a 1.000",
  "1001+": "Más de 1.000",
};

/** Pasos persona → sociedad → persona: dos pasos = un "apretón de manos". */
export const apretones = (distancia: number) => Math.round(distancia / 2);

export function resumen(d: InformeRed): string[] {
  const c = d.cifras;
  const islasChicas = d.tamanosIslas
    .filter((t) => t.rango === "2" || t.rango === "3-5")
    .reduce((s, t) => s + t.islas, 0);
  const crec = d.crecimientoIslaMayor;
  const total = crec.acrecion + crec.fusion;
  // El primer año de la base no sirve de comparación (sin historia previa,
  // todos son "debutantes"): se compara contra el segundo.
  const base = d.concentracionPorAnio[1];
  const ultimo = d.concentracionPorAnio.at(-1);
  const repetidores = (p: InformeRed["concentracionPorAnio"][number]) =>
    p.debutantes + p.repetidores ? (100 * p.repetidores) / (p.debutantes + p.repetidores) : 0;

  const lineas = [
    `${num(c.sociedades)} sociedades y ${num(c.personas)} personas forman ${num(c.islas)} islas: grupos conectados entre sí por ser socios o autoridades. ${pct((100 * islasChicas) / Math.max(1, c.islas), 0)} de esas islas tienen 5 nodos o menos — una sociedad y sus pocos socios.`,
    `La isla mayor reúne ${num(c.islaMayor)} personas y sociedades (${pct(100 * c.porcentajeIslaMayor)} de la red). Dentro de ella, dos miembros cualesquiera están en promedio a ${num(apretones(c.distanciaPromedio))} "apretones de manos" de distancia.`,
  ];
  if (total > 0) {
    lineas.push(
      `La isla mayor no creció sumando sociedades de a una: ${pct((100 * crec.fusion) / total, 0)} de su crecimiento vino de fusionarse con otras islas que ya existían.`,
    );
  }
  if (base && ultimo && base !== ultimo) {
    const sube = repetidores(ultimo) >= repetidores(base);
    lineas.push(
      `${sube ? "Cada vez más" : "Cada vez menos"} fundadores repiten: en ${ultimo.anio}, ${pct(repetidores(ultimo), 0)} de las personas que sumaron una sociedad ya tenía otra (en ${base.anio}, ${pct(repetidores(base), 0)}). Hoy ${pct(ultimo.porcentaje2oMas)} de las personas de la red está en dos sociedades o más.`,
    );
  }
  return lineas;
}

export const GLOSARIO: { termino: string; definicion: string }[] = [
  {
    termino: "Vínculo",
    definicion: "Una persona (o una sociedad) que es socia o autoridad de una sociedad.",
  },
  {
    termino: "Isla",
    definicion:
      "Un grupo de personas y sociedades conectadas entre sí por vínculos, de forma directa o a través de otros. Entre dos islas no hay ningún camino.",
  },
  {
    termino: "Apretón de manos",
    definicion:
      "Un paso de persona a persona a través de una sociedad que comparten. Es la versión societaria de los \"seis grados de separación\".",
  },
  {
    termino: "Acreción y fusión",
    definicion:
      "Las dos formas en que crece una isla: por acreción se suma algo nuevo (una sociedad recién constituida con algún socio que ya estaba); por fusión se le une otra isla que ya existía.",
  },
  {
    termino: "Puente",
    definicion:
      "Qué parte de los caminos más cortos entre todos los pares de la red pasa por una sociedad. Una sociedad puente une grupos que sin ella quedarían lejos o desconectados.",
  },
  {
    termino: "Centralidad (PageRank)",
    definicion:
      "Importancia por estar conectada con entidades a su vez bien conectadas, expresada en veces el promedio de la red. Es el mismo principio con que Google ordenaba páginas web.",
  },
  {
    termino: "Comunidad",
    definicion:
      "Un subgrupo dentro de una isla cuyos miembros están mucho más conectados entre sí que con el resto. Se detectan con el método de Louvain.",
  },
];

export const METODOLOGIA: { titulo: string; texto: string }[] = [
  {
    titulo: "Qué es la red.",
    texto:
      "Personas y sociedades unidas por vínculos de socio o autoridad publicados en el Boletín Oficial desde 2017. No incluye escribanos (certifican, no participan) ni socios que son sociedades que todavía no pudimos identificar en la base.",
  },
  {
    titulo: "Se actualiza sola.",
    texto:
      "Todas las cifras se recalculan cada noche con los boletines nuevos. La fecha de arriba indica el último cálculo.",
  },
  {
    titulo: "La red solo crece.",
    texto:
      "El Boletín publica casi exclusivamente constituciones; las salidas de socios casi nunca se publican. Por eso las islas aparecen, crecen y se fusionan, pero en estos datos nunca se achican ni se parten.",
  },
  {
    titulo: "Las cifras subestiman los grupos.",
    texto:
      "Si una misma persona aparece escrita de dos formas distintas, o una sociedad socia no se pudo identificar, se corta una conexión que existe. Los grupos reales pueden ser más grandes que los que se ven acá.",
  },
  {
    titulo: "Privacidad.",
    texto:
      "Este informe no lista personas físicas: las personas aparecen solo como cantidades, y los rankings y grupos se nombran por sociedades. No incluye a quienes pidieron la baja de sus datos.",
  },
  {
    titulo: "Nada de esto implica irregularidad.",
    texto:
      "Ser \"puente\" o \"central\" describe una posición dentro de una red, no una conducta.",
  },
];
