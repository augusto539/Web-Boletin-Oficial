// ARCHIVO GENERADO por backend/scripts/sincronizar-textos.mjs a partir de
// frontend/src/lib/informeMacroTextos.ts. No editar acá: editar el original.

// Textos, hitos y fuentes del estudio "¿La economía crea sociedades?",
// compartidos entre la página y el PDF. Las cifras salen siempre del endpoint
// (backend/src/informeMacro.ts); acá no hay números escritos a mano salvo los
// de la normativa. Plan, hallazgos y fuentes: docs/plan_informe_macro.md.
import type { InformeMacro, Prueba as PruebaMacro, VariablePrueba as VariablePruebaMacro } from "../informeMacro.js";
import { dec, fechaCorta, mesLargo, num, pct } from "./informePandemiaTextos.js";

export { dec, fechaCorta, mesCorto, mesLargo, num, pct } from "./informePandemiaTextos.js";

export const TITULO_INFORME_MACRO = "¿La economía crea sociedades?";
export const SUBTITULO_INFORME_MACRO = "Nueve años de constituciones en Mendoza contra la actividad, el empleo y el salario";

/** 30000000 → "$30.000.000" */
export const pesos = (v: number) => `$${Math.round(v).toLocaleString("es-AR")}`;
/** Variación con signo: 9.4 → "+9,4 %" */
export const variacion = (v: number | null, decimales = 1) =>
  v === null ? "sin dato" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${pct(Math.abs(v), decimales)}`;
/** Correlación con signo y coma: -0.71 → "−0,71" */
export const erre = (r: number) => `${r < 0 ? "−" : r > 0 ? "+" : ""}${dec(Math.abs(r), 2)}`;
export const pValor = (p: number) => (p < 0.001 ? "< 0,001" : dec(p, p < 0.01 ? 3 : 2));

/** Lectura de una prueba: solo "relación clara" si es fuerte Y difícil de explicar por azar. */
export function lectura(pr: PruebaMacro | null): "clara" | "debil" | "nula" | null {
  if (!pr) return null;
  if (Math.abs(pr.r) >= 0.5 && pr.p < 0.05) return "clara";
  if (Math.abs(pr.r) >= 0.3) return "debil";
  return "nula";
}

/** "2024-03" → "1.er trim. 24" no hace falta: el eje trimestral usa "T1 24". */
export const trimestre = (mes: string) => `T${Math.floor((Number(mes.slice(5, 7)) - 1) / 3) + 1} ${mes.slice(2, 4)}`;

/** Agrupa los meses por trimestre (para el gráfico apilado por tipo). */
export function porTrimestre(d: InformeMacro) {
  const grupos = new Map<string, { trimestre: string; sas: number; sa: number; srl: number; meses: number }>();
  for (const m of d.meses) {
    if (m.mes < "2017-07") continue;
    const t = trimestre(m.mes);
    const g = grupos.get(t) ?? { trimestre: t, sas: 0, sa: 0, srl: 0, meses: 0 };
    g.sas += m.sas;
    g.sa += m.sa;
    g.srl += m.srl;
    g.meses += 1;
    grupos.set(t, g);
  }
  // Solo trimestres completos.
  return [...grupos.values()].filter((g) => g.meses === 3);
}

// --- Fuentes ---------------------------------------------------------------
// Numeradas en el orden en que se citan en la página.
export interface FuenteMacro {
  id: string;
  titulo: string;
  url: string;
}

export const FUENTES: FuenteMacro[] = [
  {
    id: "api",
    titulo:
      "Series de Tiempo de datos.gob.ar: EMAE (INDEC), asalariados privados registrados de Mendoza (SIPA), IPC, índice de salarios, préstamos personales, tipo de cambio real multilateral y Badlar (BCRA)",
    url: "https://apis.datos.gob.ar/series/api/",
  },
  {
    id: "oeru",
    titulo: "OERU, Universidad Nacional de Cuyo: Producto Bruto Geográfico de Mendoza 2018 (datos de la DEIE)",
    url: "https://fce.uncuyo.edu.ar/oeru/upload/pbg-2018texto.pdf",
  },
  {
    id: "losandes21",
    titulo: "Los Andes: el PBG de Mendoza creció 9,7 % en 2021",
    url: "https://www.losandes.com.ar/economia/pbg-mendoza-crecio-97-pero-se-achico-en-la-ultima-decada/",
  },
  {
    id: "losandes22",
    titulo: "Los Andes: en 2022 el PBG de Mendoza creció 4 %",
    url: "https://www.losandes.com.ar/economia/en-2022-el-pbg-de-mendoza-crecio-4-por-debajo-del-52-del-pbi-nacional/",
  },
  {
    id: "losandes23",
    titulo: "Los Andes: en 2023 la economía mendocina cayó 0,6 %",
    url: "https://www.losandes.com.ar/economia/en-2023-la-economia-mendocina-cayo-06-y-solo-crecio-2-en-10-anos/",
  },
  {
    id: "elsol25",
    titulo: "El Sol: la economía de Mendoza creció 1,6 % en 2025 (estimación provisoria)",
    url: "https://www.elsol.com.ar/mendoza/la-economia-de-mendoza-crecio-16-en-2025-y-acelero-respecto-de-2024/",
  },
  {
    id: "ley27349",
    titulo: "Ley 27.349 de Apoyo al Capital Emprendedor (2017), Título III: crea la Sociedad por Acciones Simplificada",
    url: "http://servicios.infoleg.gob.ar/infolegInternet/anexos/270000-274999/273567/norma.htm",
  },
  {
    id: "res420",
    titulo: "Gobierno de Mendoza: la Resolución DPJ 420/2020 reglamenta la S.A.S. desde el 01/03/2020",
    url: "https://www.mendoza.gov.ar/prensa/el-gobierno-de-mendoza-reglamenta-la-sociedad-por-acciones-simplificadas-2/",
  },
  {
    id: "decreto209",
    titulo: "Decreto 209/2024: fija en $30.000.000 el capital mínimo de las sociedades anónimas (vigente desde el 01/03/2024)",
    url: "https://www.argentina.gob.ar/normativa/nacional/decreto-209-2024-396992/texto",
  },
  {
    id: "fideicomisos",
    titulo: "Gobierno de Mendoza: nuevo registro de contratos de fideicomiso desde el 01/01/2025 (Resolución DPJ 5555/2024)",
    url: "https://www.mendoza.gov.ar/prensa/mendoza-presenta-nuevo-registro-para-contratos-de-fideicomiso/",
  },
];

export const cita = (id: string) => FUENTES.findIndex((f) => f.id === id) + 1;

/** Fuentes del PBG de Mendoza por año (tabla anual). */
export const FUENTE_PBG: Record<number, string> = {
  2018: "oeru",
  2020: "losandes23",
  2021: "losandes21",
  2022: "losandes22",
  2023: "losandes23",
  2025: "elsol25",
};

// --- Hitos de las reglas -----------------------------------------------------

export interface HitoMacro {
  /** Mes en que cae el hito, AAAA-MM. */
  mes: string;
  corto: string;
  texto: string;
  fuentes: string[];
}

export function hitos(d: InformeMacro): HitoMacro[] {
  return [
    {
      mes: (d.primeraSas ?? "2017-09-11").slice(0, 7),
      corto: "Primera S.A.S.",
      texto: `${d.primeraSas ? fechaCorta(d.primeraSas) : "Septiembre de 2017"}: se publica la primera S.A.S. de Mendoza en la base. La figura la creó la Ley 27.349 ese mismo año.`,
      fuentes: ["ley27349"],
    },
    {
      mes: "2020-03",
      corto: "Reglamento S.A.S. y pandemia",
      texto:
        "Marzo de 2020: el 1.º rige el reglamento provincial de la S.A.S. (Res. DPJ 420/2020) y el 20 empieza el aislamiento, que frena las constituciones siete semanas.",
      fuentes: ["res420"],
    },
    {
      mes: "2024-03",
      corto: "Decreto 209/2024",
      texto: "01/03/2024: el capital mínimo de una S.A. pasa de $100.000 a $30.000.000 (Decreto 209/2024).",
      fuentes: ["decreto209"],
    },
  ];
}

// --- Cifras derivadas --------------------------------------------------------

export function derivados(d: InformeMacro) {
  const prueba = (clave: string) => d.pruebas.find((p) => p.clave === clave);
  // Años "normales": sin la pandemia ni el rebote, y con año anterior completo.
  const normales = d.anios.filter((a) => a.anio !== 2020 && a.anio !== 2021 && a.variacion !== null && a.emae !== null);
  const contra = normales.filter((a) => Math.sign(a.variacion!) !== Math.sign(a.emae!));
  const anio = (y: number) => d.anios.find((a) => a.anio === y);
  const sa23 = anio(2023);
  const sa25 = anio(2025);
  const primero = d.anios[0];
  const ultimo = d.anios.at(-1);
  return {
    emae: prueba("emae"),
    empleo: prueba("empleoMendoza"),
    credito: prueba("creditoReal"),
    salario: prueba("salarioReal"),
    tcr: prueba("tipoCambioReal"),
    normales,
    contra,
    sa23,
    sa25,
    caidaSa: sa23 && sa25 && sa23.sa ? ((sa25.sa - sa23.sa) / sa23.sa) * 100 : null,
    primero,
    ultimo,
  };
}

/** La correlación más fuerte del análisis principal (desfase 0 o 4), por variable. */
export function mejor(v: VariablePruebaMacro | undefined): (PruebaMacro & { desfase: number }) | null {
  if (!v) return null;
  const c = [
    v.principal.d0 && { ...v.principal.d0, desfase: 0 },
    v.principal.d4 && { ...v.principal.d4, desfase: 4 },
  ].filter((x): x is PruebaMacro & { desfase: number } => !!x);
  return c.sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0] ?? null;
}

export function resumen(d: InformeMacro): string[] {
  const x = derivados(d);
  const emae = mejor(x.emae);
  const empleo = mejor(x.empleo);
  const credito = mejor(x.credito);
  const salario = mejor(x.salario);
  const lineas: string[] = [];
  lineas.push(
    `La cantidad de sociedades que se crean no acompaña a la economía. Dejando de lado la pandemia y el rebote, en ${x.contra.length} de ${x.normales.length} años las constituciones fueron para el lado contrario que la actividad.`,
  );
  lineas.push(
    "Los grandes saltos de la serie los explican las reglas: la llegada de la S.A.S. en 2017, la pandemia en 2020 y la suba del capital mínimo de las sociedades anónimas en 2024.",
  );
  if (x.sa23 && x.sa25 && x.caidaSa !== null)
    lineas.push(
      `Desde que una S.A. exige $30.000.000 de capital, se crean menos: ${num(x.sa23.sa)} en 2023 y ${num(x.sa25.sa)} en 2025 (${variacion(x.caidaSa, 0)}). La mediana del capital declarado pasó de ${pesos(d.decreto209.sa.medianaAntes ?? 0)} a ${pesos(d.decreto209.sa.medianaDespues ?? 0)}.`,
    );
  if (emae && empleo)
    lineas.push(
      `Sacando del medio esos cambios de reglas, la relación con la actividad nacional (r = ${erre(emae.r)}) y con el empleo de Mendoza (r = ${erre(empleo.r)}) es prácticamente nula.`,
    );
  if (credito && salario)
    lineas.push(
      `La única señal que queda es al revés de lo que se esperaría: se crean más sociedades cuando cae el crédito real (r = ${erre(credito.r)}). Con el salario real va en el mismo sentido, pero más débil (r = ${erre(salario.r)}). Con un solo ciclo de datos, es una hipótesis, no una conclusión.`,
    );
  return lineas;
}

export const METODOLOGIA: { titulo: string; texto: string }[] = [
  {
    titulo: "Qué se cuenta.",
    texto:
      "Las constituciones de sociedades anónimas (S.A.), de responsabilidad limitada (S.R.L.) y por acciones simplificadas (S.A.S.) publicadas en el Boletín Oficial de Mendoza, por mes de publicación. Se dejan afuera los fideicomisos, que Mendoza empezó a registrar en 2025 y no son sociedades, las uniones transitorias, las asociaciones y las fundaciones. No se incluyen las entidades que pidieron la baja de sus datos.",
  },
  {
    titulo: "Las series económicas.",
    texto:
      "Son las oficiales de la API de Series de Tiempo del Estado nacional, guardadas el día del estudio para que las cifras no cambien con revisiones posteriores. La actividad es el Estimador Mensual de Actividad Económica del INDEC, que es nacional: Mendoza no publica una serie mensual propia y su Producto Bruto Geográfico es anual y sale con atraso. La única serie mensual de Mendoza es el empleo privado registrado (SIPA). El salario y el crédito se pasan a valores reales con el índice de precios al consumidor. Las cifras del PBG de Mendoza vienen de prensa y de la Universidad Nacional de Cuyo: la DEIE cambió de base y no hay una serie oficial comparable, por eso solo se muestran y no se usan en los cálculos.",
  },
  {
    titulo: "Cómo se compara.",
    texto:
      "Se comparan variaciones, no niveles, porque los niveles crecen con el tiempo y cualquier par de series con tendencia parece relacionado. Cada punto es la variación interanual del total de los últimos doce meses, que suaviza el ruido de un mes a otro. Se prueba la economía del mismo mes y la de cuatro meses antes, por si las decisiones de crear una sociedad reaccionan con retraso.",
  },
  {
    titulo: "Qué se deja afuera.",
    texto:
      "La pandemia (marzo de 2020 a junio de 2021), que hundió y después hizo rebotar todas las series a la vez y fabricaría una correlación. El análisis principal empieza en julio de 2021, cuando la S.A.S. ya estaba adoptada; los períodos desde 2019 y desde 2020 se muestran como control.",
  },
  {
    titulo: "Cómo se neutraliza el cambio de reglas.",
    texto:
      "Desde marzo de 2024 muchas sociedades que antes habrían sido S.A. se constituyen como S.A.S. Si se miran las S.A.S. solas, ese traspaso parece una reacción a la economía, porque coincidió con la recesión. Por eso el análisis principal suma S.A. y S.A.S.: el traspaso entre ellas se cancela.",
  },
  {
    titulo: "Azar y muchas pruebas.",
    texto:
      "Para cada correlación se calcula qué tan seguido aparecería una igual de fuerte por casualidad, rotando una serie respecto de la otra (permutación por bloques de doce meses, que respeta que los meses vecinos se parecen). Se probaron siete variables, dos desfases y varias versiones de la serie: con tantas pruebas, alguna sale \"significativa\" por azar. Por eso la tabla muestra todas, también las que no dieron.",
  },
  {
    titulo: "Lo que no se puede afirmar.",
    texto:
      "Una correlación no dice qué causa qué. Y desde 2021 hay un solo ciclo económico completo: una única subida y bajada no alcanza para distinguir una relación de una coincidencia. Los próximos años dirán si el patrón se repite.",
  },
];

export const mesesTexto = (d: InformeMacro) => `${mesLargo(d.analisisDesde)} a ${mesLargo(d.corte)}`;
