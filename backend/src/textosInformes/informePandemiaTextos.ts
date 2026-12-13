// ARCHIVO GENERADO por backend/scripts/sincronizar-textos.mjs a partir de
// frontend/src/lib/informePandemiaTextos.ts. No editar acá: editar el original.

// Textos, cronología y fuentes del estudio "La pandemia y la creación de
// sociedades en Mendoza", compartidos entre la página y el PDF. Las cifras
// salen siempre del endpoint (backend/src/informePandemia.ts); acá no hay
// números escritos a mano. Investigación y fuentes: docs/plan_informe_pandemia.md.
import type { InformePandemia, PeriodoPandemia } from "../informePandemia.js";

export const TITULO_INFORME_PANDEMIA = "La pandemia y la creación de sociedades en Mendoza";
export const SUBTITULO_INFORME_PANDEMIA = "Siete semanas sin sociedades nuevas, y lo que vino después";

export const num = (v: number) => Math.round(v).toLocaleString("es-AR");
export const pct = (v: number, decimales = 0) =>
  `${v.toLocaleString("es-AR", { maximumFractionDigits: decimales, minimumFractionDigits: decimales })} %`;
export const dec = (v: number, decimales = 1) =>
  v.toLocaleString("es-AR", { maximumFractionDigits: decimales, minimumFractionDigits: decimales });

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
/** "2020-03-23" → "23/03/2020" */
export const fechaCorta = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};
/** "2020-03-23" → "23 mar 20" (eje de la serie semanal) */
export const semanaCorta = (iso: string) => {
  const [a, m, d] = iso.split("-");
  return `${Number(d)} ${MESES[Number(m) - 1]} ${a!.slice(2)}`;
};
/** "2020-03" → "mar 20" */
export const mesCorto = (mes: string) => {
  const [a, m] = mes.split("-");
  return `${MESES[Number(m) - 1]} ${a!.slice(2)}`;
};
/** "2020-03" → "marzo de 2020" */
export const mesLargo = (mes: string) => {
  const [a, m] = mes.split("-");
  return `${MESES_LARGOS[Number(m) - 1]} de ${a}`;
};

/** Índice de la semana (lunes) que contiene la fecha. */
export function indiceSemana(semanas: InformePandemia["semanas"], fecha: string): number {
  let i = 0;
  for (let k = 0; k < semanas.length; k++) if (semanas[k]!.semana <= fecha) i = k;
  return i;
}

// --- Fuentes ---------------------------------------------------------------
// Numeradas en el orden en que se citan. Las marcadas en el plan como "solo
// búsqueda" que no hacen falta para el argumento quedaron afuera.
export interface FuentePandemia {
  id: string;
  titulo: string;
  url: string;
}

export const FUENTES: FuentePandemia[] = [
  {
    id: "dnu297",
    titulo: "Decreto DNU 297/2020 (aislamiento social, preventivo y obligatorio), Boletín Oficial de la Nación, 20/03/2020",
    url: "https://www.boletinoficial.gob.ar/detalleAviso/primera/227042/20200320",
  },
  {
    id: "res420",
    titulo: "Resolución DPJ 420/2020, régimen de las S.A.S. en Mendoza, 14/02/2020 (vigente desde el 01/03/2020)",
    url: "https://www.mendoza.gov.ar/wp-content/uploads/sites/19/2020/02/Res.420-14-02.pdf",
  },
  {
    id: "res3600",
    titulo: "Diario Mendoza Sur: digitalización de trámites en la DPJ (Resolución 3600/2018), diciembre de 2018",
    url: "https://diariomendozasur.com/regionales/modernizacion-del-estado-digitalizacion-de-tramites-en-la-direccion-de-personas-juridicas",
  },
  {
    id: "colegio",
    titulo: "Comunicado del Colegio Notarial de Mendoza, 24/03/2020 (publicado por el Colegio de Abogados)",
    url: "http://colabogmza.com.ar/comunicado-del-colegio-notarial-de-mendoza/",
  },
  {
    id: "da467",
    titulo: "Luján Hoy: qué servicios pueden prestar los escribanos durante la cuarentena (Decisión Administrativa 467/2020), 14/04/2020",
    url: "https://www.lujanhoy.com.ar/2020/04/14/que-servicios-pueden-prestar-los-escribanos-durante-la-cuarentena/",
  },
  {
    id: "res750",
    titulo: "Resolución DPJ 750/2020, habilitación parcial de la Dirección de Personas Jurídicas, 27/04/2020",
    url: "https://www.mendoza.gov.ar/wp-content/uploads/sites/19/2020/05/Resolucion-General-DPJ-750.pdf",
  },
  {
    id: "profesiones",
    titulo: "El Nueve: habilitaron la actividad de peluquerías y otras profesiones en Mendoza, 07/05/2020",
    url: "https://noticiero9.elnueve.com/contenidos/habilitaron-la-actividad-de-peluquerias-y-otras-profesiones-en-mendoza_20200507/",
  },
  {
    id: "da766",
    titulo: "Decisión Administrativa 766/2020, excepciones al aislamiento en Mendoza, Salta y Jujuy, 13/05/2020",
    url: "https://www.argentina.gob.ar/normativa/nacional/norma-337411/texto",
  },
  {
    id: "res875",
    titulo: "Resolución DPJ 875/2020, reanudación de todos los trámites, 14/05/2020",
    url: "https://www.mendoza.gov.ar/wp-content/uploads/sites/19/2020/05/ResolucionGeneralDPJ-875.pdf",
  },
  {
    id: "prensa875",
    titulo: "Gobierno de Mendoza: la Dirección de Personas Jurídicas rehabilita todos sus trámites, 19/05/2020",
    url: "https://www.mendoza.gov.ar/prensa/a-partir-de-hoy-la-direccion-de-personas-juridicas-rehabilita-todos-sus-tramites-y-retoma-la-atencion-en-forma-presencial-2/",
  },
  {
    id: "dec700",
    titulo: "Unidiversidad: publicaron el decreto que reglamenta la fase de distanciamiento social en Mendoza (Decreto 700/2020), 09/06/2020",
    url: "https://www.unidiversidad.com.ar/publicaron-el-decreto-que-reglamenta-la-fase-de-distanciamiento-social-en-mendoza",
  },
  {
    id: "retroceso",
    titulo: "Unidiversidad: retrocedemos de fase, qué actividades volverán a suspenderse en Mendoza, agosto de 2020",
    url: "https://www.unidiversidad.com.ar/retrocedemos-de-fase-que-actividades-volveran-a-suspenderse-en-mendoza",
  },
  {
    id: "olas2021",
    titulo: "Gobierno de Mendoza: «El DNU se aplica en toda la provincia» (segunda ola), 08/04/2021",
    url: "https://www.mendoza.gov.ar/prensa/suarez-el-dnu-se-aplica-en-toda-la-provincia/",
  },
  {
    id: "iprofesional",
    titulo: "iProfesional: emprendedores y SAS, en qué provincia conviene abrir una sociedad, 19/02/2021",
    url: "https://www.iprofesional.com/politica/333686-emprendedores-que-provincia-es-la-mejor-para-abrir-tu-negocio",
  },
  {
    id: "igj",
    titulo: "Lerman & Szlak: cambios en las reglas de las S.A.S. durante 2020 (IGJ)",
    url: "https://lermanszlak.com/simplified-joint-stock-companies-relevant-changes-during-2020/",
  },
];

/** Número de cita ("[3]") de una fuente. */
export const cita = (id: string) => {
  const i = FUENTES.findIndex((f) => f.id === id);
  if (i < 0) throw new Error(`Fuente desconocida: ${id}`);
  return i + 1;
};

// --- Cronología --------------------------------------------------------------
export interface EventoPandemia {
  fecha: string;
  corto: string;
  texto: string;
  fuentes: string[];
}

/** Lo que pasó entre marzo y junio de 2020 (gráfico de detalle y tabla). */
export const CRONOLOGIA: EventoPandemia[] = [
  {
    fecha: "2020-03-01",
    corto: "Nuevo régimen de S.A.S.",
    texto:
      "Entra en vigencia el nuevo régimen de S.A.S. en Mendoza. El contrato de constitución debe llevar las firmas certificadas por escribano, banco, juez o un funcionario de Personas Jurídicas.",
    fuentes: ["res420"],
  },
  {
    fecha: "2020-03-20",
    corto: "Aislamiento obligatorio",
    texto: "Rige el aislamiento social, preventivo y obligatorio en todo el país (DNU 297/2020).",
    fuentes: ["dnu297"],
  },
  {
    fecha: "2020-03-24",
    corto: "Escribanías cerradas",
    texto:
      "El Colegio Notarial de Mendoza comunica que abrir las escribanías durante el aislamiento es contrario a la ley. A nivel nacional, los escribanos solo pueden atender casos impostergables.",
    fuentes: ["colegio", "da467"],
  },
  {
    fecha: "2020-04-27",
    corto: "Personas Jurídicas, en parte",
    texto:
      "Personas Jurídicas reabre en forma parcial, solo para balances, cambios de autoridades y certificados de vigencia. Las constituciones quedan afuera.",
    fuentes: ["res750"],
  },
  {
    fecha: "2020-05-07",
    corto: "Profesiones liberales",
    texto:
      "Se habilitan las profesiones liberales en el Gran Mendoza. La comunicación oficial nombra abogados, ingenieros y contadores, no escribanos.",
    fuentes: ["profesiones"],
  },
  {
    fecha: "2020-05-14",
    corto: "Personas Jurídicas, todo",
    texto:
      "Personas Jurídicas vuelve a recibir todos los trámites: por correo electrónico, por el sistema GDE, en las receptorías de los colegios profesionales y en forma presencial con turno. El 13/05 se había habilitado el comercio en general.",
    fuentes: ["res875", "prensa875", "da766"],
  },
  {
    fecha: "2020-06-09",
    corto: "Distanciamiento",
    texto: "Mendoza pasa de aislamiento a distanciamiento social (Decreto provincial 700/2020).",
    fuentes: ["dec700"],
  },
];

/** Eventos posteriores, marcados en la serie larga. */
export const EVENTOS_POSTERIORES: EventoPandemia[] = [
  {
    fecha: "2020-08-31",
    corto: "Retroceso de fase",
    texto: "El Gran Mendoza retrocede de fase por el aumento de casos.",
    fuentes: ["retroceso"],
  },
  {
    fecha: "2021-04-08",
    corto: "Segunda ola",
    texto:
      "Segunda ola: toque de queda nocturno y suspensión de eventos masivos. El registro y las escribanías siguen funcionando.",
    fuentes: ["olas2021"],
  },
];

// --- Cifras derivadas ----------------------------------------------------------
export function periodo(d: InformePandemia, clave: PeriodoPandemia["clave"]) {
  return d.periodos.find((p) => p.clave === clave)!;
}

const DIA = 86_400_000;

export function derivados(d: InformePandemia) {
  const a = d.aislamiento;
  const dias = (Date.parse(a.hasta) - Date.parse(a.desde)) / DIA + 1;
  const pre = periodo(d, "pre");
  const esperadas = (pre.porSemana * dias) / 7;
  const boletines = d.semanas
    .filter((s) => s.semana >= "2020-03-23" && s.semana <= "2020-05-04")
    .reduce((t, s) => t + s.boletines, 0);
  const semanasEnCero = d.semanas.filter(
    (s) => s.semana >= "2020-03-23" && s.semana <= "2020-05-04" && s.publicadas <= 2,
  ).length;
  const coladasFirmadasAntes = d.coladas.filter((c) => c.firmada && c.firmada < a.desde).length;
  const sem = (fecha: string) => d.semanas.find((s) => s.semana === fecha);
  const anio = (y: number) => d.anios.find((x) => x.anio === y);
  const a19 = anio(2019);
  const a20 = anio(2020);
  const a21 = anio(2021);
  const a22 = anio(2022);
  return {
    dias,
    esperadas,
    boletines,
    semanasEnCero,
    coladasFirmadasAntes,
    semana11Mayo: sem("2020-05-11")?.publicadas ?? 0,
    semana18Mayo: sem("2020-05-18")?.publicadas ?? 0,
    variacion2020: a19 && a20 ? (100 * (a20.total - a19.total)) / a19.total : 0,
    variacionSegundoSemestre:
      a19 && a20 ? (100 * (a20.segundoSemestre - a19.segundoSemestre)) / a19.segundoSemestre : 0,
    a19,
    a20,
    a21,
    a22,
  };
}

/** Mes de 2020 desde el cual TODOS los meses siguientes superan al mismo mes de 2019. */
export function primerMesPorEncima(d: InformePandemia): string | null {
  const supera = (m: number) => {
    const mm = String(m).padStart(2, "0");
    const a = d.meses.find((x) => x.mes === `2020-${mm}`);
    const b = d.meses.find((x) => x.mes === `2019-${mm}`);
    return !!a && !!b && a.constituciones > b.constituciones;
  };
  let desde: number | null = null;
  for (let m = 12; m >= 4 && supera(m); m--) desde = m;
  return desde === null ? null : `2020-${String(desde).padStart(2, "0")}`;
}

export function resumen(d: InformePandemia): string[] {
  const x = derivados(d);
  const a = d.aislamiento;
  const lineas = [
    `Entre el ${fechaCorta(a.desde)} y el ${fechaCorta(a.hasta)} se firmaron ${num(a.firmadas)} constituciones de sociedades en todo Mendoza. A un ritmo normal, el del año anterior, hubieran sido unas ${num(x.esperadas)}.`,
    `El Boletín Oficial nunca dejó de salir: publicó ${num(x.boletines)} ediciones en esas semanas. Lo que se frenó fue la firma. Para crear una sociedad había que certificar firmas ante escribano, banco, juez o Personas Jurídicas, y las cuatro vías estaban cerradas.`,
    `Las ${num(d.coladas.length)} sociedades que se publicaron en pleno aislamiento ${x.coladasFirmadasAntes === d.coladas.length ? "habían sido firmadas antes" : `incluyen ${num(x.coladasFirmadasAntes)} firmadas antes`} del ${fechaCorta(a.desde)}: eran trámites que ya venían en curso.`,
    `La recuperación coincide con la reapertura de Personas Jurídicas para todos los trámites, el 14/05/2020: ${num(x.semana11Mayo)} constituciones esa semana y ${num(x.semana18Mayo)} la siguiente.`,
  ];
  if (x.a19 && x.a20) {
    lineas.push(
      `2020 cerró con ${num(x.a20.total)} constituciones, apenas ${pct(Math.abs(x.variacion2020))} ${x.variacion2020 < 0 ? "menos" : "más"} que 2019. El segundo semestre superó al de 2019 en ${pct(x.variacionSegundoSemestre)}${x.a21 && x.a21.total > x.a19.total ? `, y 2021 marcó un récord: ${num(x.a21.total)}` : ""}.`,
    );
  }
  return lineas;
}

export const METODOLOGIA: { titulo: string; texto: string }[] = [
  {
    titulo: "Qué se cuenta.",
    texto:
      "Las constituciones de sociedades publicadas en el Boletín Oficial de Mendoza entre 2019 y 2022. No se incluyen las entidades que pidieron la baja de sus datos.",
  },
  {
    titulo: "Dos fechas.",
    texto:
      "Cada constitución tiene la fecha en que se firmó el contrato, tal como figura en el edicto, y la fecha en que se publicó. La firma muestra cuándo se decidió crear la sociedad; la publicación, cuándo terminó el trámite. La fecha de firma figura en el 98,5 % de los edictos del período.",
  },
  {
    titulo: "Períodos.",
    texto:
      "Siguen las fases oficiales: aislamiento desde el 20/03/2020 y distanciamiento desde el 09/06/2020. Cada constitución se ubica por su fecha de publicación. El período «Aislamiento» tiene pocas sociedades, y la mayoría se publicó en sus últimas semanas, así que sus porcentajes deben leerse con cautela.",
  },
  {
    titulo: "Causas.",
    texto:
      "La caída coincide con el cierre de las vías para certificar firmas, y la recuperación coincide con la reapertura de Personas Jurídicas. Pero el comercio y las profesiones se habilitaron en la misma semana, así que los datos no permiten separar del todo un efecto del otro. No encontramos una norma de Mendoza que fije cuándo volvieron a atender las escribanías.",
  },
  {
    titulo: "Fundadores nuevos.",
    texto:
      "«Debutante» es quien aparece por primera vez en la base en esa constitución. La base arranca en 2017, así que con los años es natural que haya más repetidores: comparar períodos cercanos es más justo que comparar los extremos.",
  },
  {
    titulo: "Lo que no se mide.",
    texto:
      "El capital inicial no se compara entre años por la inflación. Tampoco hay datos de disolución, así que no se puede saber cuántas sociedades de la pandemia siguen activas.",
  },
];
