// ARCHIVO GENERADO por backend/scripts/sincronizar-textos.mjs a partir de
// frontend/src/lib/paginasTextos.ts. No editar acá: editar el original.

// Textos que tienen que decir lo mismo en la página React y en el HTML que se
// sirve a los buscadores (backend/src/seo.ts): títulos de cada página, nombres
// de los informes y los textos de la landing que van en el HTML de "/".
//
// backend/scripts/sincronizar-textos.mjs copia este archivo tal cual a
// backend/src/textosInformes/, así que NO puede importar nada.

export const EMAIL_PRIVACIDAD = "privacidad@ingcome.com.ar";

// Título por defecto (el mismo de frontend/index.html): para las páginas que
// no tienen uno propio o mientras una ficha todavía está cargando.
export const TITULO_SITIO = "INGcome | Sociedades de Mendoza";

// Títulos de las páginas con ruta fija. Las rutas con HTML de servidor usan
// exactamente estos (seo.ts los lee de acá), así el <title> no cambia entre la
// primera carga y la navegación dentro del sitio.
export const TITULOS: Record<string, string> = {
  "/": "Sociedades de Mendoza: socios, autoridades y CUIT | INGcome",
  "/sociedades": "Directorio de sociedades de Mendoza | INGcome",
  "/sociedades/recientes": "Sociedades constituidas recientemente en Mendoza | INGcome",
  "/informes": "Informes sobre sociedades de Mendoza | INGcome",
  "/informes/economia": "¿La economía crea sociedades en Mendoza? | INGcome",
  "/informes/pandemia": "Pandemia y creación de sociedades en Mendoza | INGcome",
  "/informes/red-societaria": "Red societaria de Mendoza, en vivo | INGcome",
  "/informes/departamentos-mas-activos": "Departamentos con más sociedades en Mendoza | INGcome",
  "/informes/nicho-cannabis": "Empresas de cannabis en Mendoza (2017–2026) | INGcome",
  "/informes/nicho-enoturismo": "Empresas de enoturismo en Mendoza (2017–2026) | INGcome",
  "/informes/nicho-bodegas-boutique": "Bodegas boutique en Mendoza: 63 empresas | INGcome",
  "/informes/nicho-energia-renovable": "Empresas de energía solar y eólica en Mendoza | INGcome",
  "/informes/nicho-cripto-fintech": "Empresas cripto y fintech en Mendoza | INGcome",
  "/informes/nicho-software": "Empresas de software en Mendoza: 103 sociedades | INGcome",
  "/informes/nicho-servicios-profesionales": "Estudios de abogados y contadores en Mendoza | INGcome",
  "/informes/nicho-arquitectura": "Estudios de arquitectura en Mendoza | INGcome",
  "/informes/nicho-cafe": "Cafeterías y café de especialidad en Mendoza | INGcome",
  "/informes/nicho-cerveza": "Cervecerías artesanales en Mendoza | INGcome",
  "/informes/nicho-reciclaje": "Empresas de reciclaje en Mendoza | INGcome",
  "/informes/nicho-fideicomisos": "Empresas de fideicomisos en Mendoza | INGcome",
  "/informes/nicho-agencias-viajes": "Agencias de viajes en Mendoza: 168 empresas | INGcome",
  "/informes/nicho-seguridad-privada": "Empresas de seguridad privada en Mendoza | INGcome",
  "/informes/mujeres-fundadoras": "Mujeres que fundan empresas en Mendoza | INGcome",
  "/informes/actividades-clae": "Actividades de las empresas de Mendoza (CLAE) | INGcome",
  "/informes/analisis-redes": "Análisis de redes de las sociedades de Mendoza | INGcome",
  "/ia": "Consultá INGcome desde Claude, ChatGPT y otros asistentes de IA | INGcome",
  "/informes/indice-mensual": "Índice mensual de sociedades constituidas en Mendoza | INGcome",
  "/acerca": "Quiénes somos, metodología y cómo citarnos | INGcome",
  "/cuenta": "Mi cuenta | INGcome",
  "/baja": "Darme de baja | INGcome",
  "/busqueda-avanzada": "Búsqueda avanzada de sociedades | INGcome",
  "/notificaciones": "Alertas por mail | INGcome",
  "/login": "Ingresar | INGcome",
  "/registro": "Crear una cuenta | INGcome",
  "/olvide-contrasena": "Recuperar contraseña | INGcome",
  "/restablecer-contrasena": "Nueva contraseña | INGcome",
  "/terminos": "Términos de uso | INGcome",
  "/privacidad": "Política de privacidad | INGcome",
};

export function tituloAnuario(anio: number | string): string {
  return `Anuario ${anio}: sociedades constituidas en Mendoza | INGcome`;
}

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** "2026-11" → "noviembre de 2026". */
export function nombrePeriodo(periodo: string): string {
  const [anio, mes] = periodo.split("-").map(Number);
  return `${MESES[(mes ?? 1) - 1]} de ${anio}`;
}

export function tituloIndice(periodo: string): string {
  return `Sociedades constituidas en Mendoza en ${nombrePeriodo(periodo)} | INGcome`;
}

// Título de una ruta según su path. Las fichas (/sociedad, /persona) y los
// listados del directorio lo completan ellas mismas cuando llegan los datos.
export function tituloPorRuta(pathname: string): string {
  const exacto = TITULOS[pathname.replace(/\/$/, "") || "/"];
  if (exacto) return exacto;
  const anuario = /^\/informes\/anuario-(\d{4})$/.exec(pathname);
  if (anuario) return tituloAnuario(anuario[1]!);
  const indice = /^\/informes\/indice-mensual\/(\d{4}-\d{2})$/.exec(pathname);
  if (indice) return tituloIndice(indice[1]!);
  return TITULO_SITIO;
}

// Nombre de cada informe tal como aparece en su <h1>, para los links.
export const NOMBRE_INFORME: Record<string, string> = {
  "departamentos-mas-activos": "Departamentos más activos en Mendoza",
  "red-societaria": "La red societaria de Mendoza",
  economia: "¿La economía crea sociedades?",
  pandemia: "La pandemia y la creación de sociedades en Mendoza",
  "nicho-cannabis": "Cannabis y cáñamo en Mendoza",
  "nicho-enoturismo": "Enoturismo en Mendoza",
  "nicho-bodegas-boutique": "Bodegas boutique en Mendoza",
  "nicho-energia-renovable": "Energía solar y eólica en Mendoza",
  "nicho-cripto-fintech": "Cripto y fintech en Mendoza",
  "nicho-software": "Desarrollo de software en Mendoza",
  "nicho-servicios-profesionales": "Abogados, contadores y escribanos en Mendoza",
  "nicho-arquitectura": "Arquitectura en Mendoza",
  "nicho-cafe": "Café de especialidad en Mendoza",
  "nicho-cerveza": "Cerveza artesanal en Mendoza",
  "nicho-reciclaje": "Reciclaje y economía circular en Mendoza",
  "nicho-fideicomisos": "Servicios de fideicomisos en Mendoza",
  "nicho-agencias-viajes": "Agencias de viajes en Mendoza",
  "nicho-seguridad-privada": "Seguridad privada en Mendoza",
  "mujeres-fundadoras": "Las mujeres que fundan empresas en Mendoza",
  "actividades-clae": "Qué hacen realmente las empresas mendocinas",
  "analisis-redes": "El mapa oculto de las sociedades mendocinas",
  "indice-mensual": "Índice mensual de sociedades constituidas",
};

// ── Índice mensual ─────────────────────────────────────────────────────────
// Método: backend/src/indiceMensual.ts. Validación contra el Registro
// Nacional: docs/plan_mejora_landing.md §13.

export const BAJADA_INDICE =
  "Cuántas sociedades se constituyen cada mes en Mendoza, contadas edicto por edicto en el Boletín Oficial desde 2017. Se publica al cerrar cada mes.";

export const METODOLOGIA_INDICE: Array<{ titulo: string; texto: string }> = [
  {
    titulo: "Qué se cuenta.",
    texto: "Cada sociedad cuenta una sola vez, en el mes en que el Boletín Oficial de Mendoza publicó por primera vez su edicto de constitución. Si el edicto se vuelve a publicar (fe de erratas, republicación), no se cuenta de nuevo.",
  },
  {
    titulo: "Por qué la fecha de publicación.",
    texto: "Así la cifra de un mes queda cerrada apenas termina el mes. Contando por fecha de contrato, cada mes seguiría creciendo durante semanas con los edictos que se publican tarde. Por eso el índice puede no coincidir con el anuario, que cuenta por fecha de contrato.",
  },
  {
    titulo: "Validación.",
    texto: "Contando por fecha de contrato, entre 2018 y 2025 la base y el Registro Nacional de Sociedades (ARCA) difieren menos de un 6 % por año, y mes a mes van casi pegadas. El Registro tarda semanas en dar de alta las sociedades nuevas, así que no sirve para comparar los últimos meses.",
  },
  {
    titulo: "Días hábiles.",
    texto: "La cantidad de ediciones del Boletín cambia de un mes a otro (entre 17 y 22) por feriados y fines de semana largos. Al comparar meses conviene mirarla.",
  },
  {
    titulo: "Período.",
    texto: "La serie empieza en febrero de 2017: la base arranca con el boletín del 20 de enero de 2017, así que enero de 2017 está incompleto.",
  },
];

// Meses con un problema de datos conocido, que se muestran con su nota.
export const NOTAS_PERIODO_INDICE: Record<string, string> = {
  "2026-07":
    "Cifra incompleta: faltan unas 50 sociedades. Cruzando con el Registro Nacional de Sociedades, de las constituidas entre fines de junio y fines de julio de 2026 falta en esta base entre el 26 % y el 50 % según la semana, contra un 7 % habitual. Varios boletines de julio quedaron cargados a medias y se van a volver a procesar.",
};

// ── Quiénes somos, metodología y cómo citarnos (/acerca) ──────────────────

export const ACERCA_SECCIONES: Array<{ id: string; titulo: string; parrafos: string[] }> = [
  {
    id: "quienes-somos",
    titulo: "Quiénes somos",
    parrafos: [
      "INGcome es un proyecto independiente de INGcome Consultora, hecho en Mendoza. Estructura la información societaria que la provincia publica en el Boletín Oficial para que se pueda buscar, cruzar y analizar.",
      "No está afiliado al Gobierno de Mendoza ni al Boletín Oficial.",
    ],
  },
  {
    id: "metodologia",
    titulo: "Metodología",
    parrafos: [
      "Fuentes. La fuente principal es el Boletín Oficial de Mendoza: los edictos de constitución, modificación y demás actos societarios. Cada sociedad se cruza con el padrón de ARCA y con el Registro Nacional de Sociedades para sumar su CUIT, su actividad y su estado.",
      "Cobertura. Todos los boletines desde el 20 de enero de 2017. Cada mañana de lunes a viernes se carga el boletín del día. Hoy la base se arma sobre todo con las constituciones: los socios y autoridades de cada ficha son los designados al constituir la sociedad. Los cambios posteriores (nuevas autoridades, cesiones de cuotas, aumentos de capital) y los concursos y quiebras se publican en otras secciones del Boletín, que estamos sumando.",
      "Extracción. Un proceso automatizado lee cada publicación y estructura sus datos: nombre, tipo, domicilio, capital, objeto, socios y autoridades. Cuando un dato es ambiguo o está incompleto, preferimos dejarlo vacío antes que inventarlo.",
      "Errores. Hay dos fuentes de error: los del propio Boletín (un CUIT, una fecha o un capital mal publicados se reflejan igual acá) y los de la extracción. Cada dato tiene link a la publicación original para poder verificarlo. Si encontrás un error, escribinos.",
      "Privacidad. Las fichas de personas no se indexan en buscadores, el acceso para asistentes de IA no comparte DNI, CUIT ni domicilio de personas y no calculamos puntajes de riesgo. Cualquier persona puede pedir la rectificación o supresión de sus datos (Ley 25.326).",
    ],
  },
  {
    id: "como-citarnos",
    titulo: "Cómo citarnos",
    parrafos: [
      "Si usás los datos o los informes en una nota, un trabajo o un informe propio, te pedimos que cites a INGcome y, cuando corresponda, al Boletín Oficial de Mendoza como fuente primaria.",
      "La base: INGcome (2026). Sociedades comerciales de Mendoza publicadas en el Boletín Oficial [base de datos]. https://ingcome.com.ar. Consultado el día/mes/año.",
      "Un informe: INGcome (año). Título del informe. Dirección de la página del informe. Consultado el día/mes/año.",
      "Para una cifra puntual o un cruce que no esté publicado, escribinos: lo armamos.",
    ],
  },
];

// ── Landing ────────────────────────────────────────────────────────────────

export const HERO_TITULO = "Quién es socio de quién en Mendoza";
export const HERO_BAJADA =
  "Sociedades, socios, autoridades y actos publicados en el Boletín Oficial de Mendoza desde 2017. Cada dato con link a su fuente. Gratis durante la beta.";

export const PREGUNTAS_FRECUENTES: Array<{ q: string; a: string }> = [
  {
    q: "¿De dónde salen los datos?",
    a: "Del Boletín Oficial de Mendoza, publicación por publicación. Cruzamos cada sociedad con el padrón de ARCA (ex AFIP) para verificar su estado.",
  },
  {
    q: "¿Cada cuánto se actualiza?",
    a: "Todas las mañanas de lunes a viernes, con el boletín del día. El historial está completo desde enero de 2017.",
  },
  {
    q: "¿Qué período cubre?",
    a: "Desde enero de 2017 hasta el último boletín publicado.",
  },
  {
    q: "¿Qué no tienen todavía?",
    a: "Hoy la base se arma sobre todo con las constituciones: los socios y autoridades de cada ficha son los que se designaron al constituir la sociedad. Los cambios posteriores (nuevas autoridades, cesiones de cuotas, aumentos de capital) y los concursos y quiebras se publican en otras secciones del Boletín, que estamos sumando.",
  },
  {
    q: "¿Para qué sirve crear una cuenta?",
    a: "Para descargar fichas e informes en PDF y Excel, y para recibir alertas por mail cuando se publica algo nuevo de una sociedad o persona que seguís. Es gratis.",
  },
  {
    q: "¿Es legal?",
    a: "Sí. Toda la información es la que el Boletín Oficial de Mendoza ya publicó — nosotros la estructuramos y citamos la fuente en cada dato.",
  },
  {
    q: "¿Cómo pido la baja de mis datos?",
    a: `Escribiendo a ${EMAIL_PRIVACIDAD}. Conforme a la Ley 25.326, podés pedir la rectificación o supresión de tu información personal.`,
  },
  {
    q: "¿Puedo consultarlo desde ChatGPT o Claude?",
    a: "Sí. Tenemos un acceso para asistentes de IA (servidor MCP), gratis y sin cuenta: le preguntás a tu asistente y responde con los datos y el link a cada ficha. Las instrucciones para agregarlo están en ingcome.com.ar/ia.",
  },
  {
    q: "¿Va a ser pago?",
    a: "La beta es gratis. Va a haber planes pagos más adelante, y avisamos con tiempo antes de cobrar nada.",
  },
];
