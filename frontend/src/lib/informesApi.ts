// Ver apollo.ts/adminApi.ts: mismo criterio, usar el host actual en vez de
// "localhost" fijo. A diferencia de adminApi.ts estos endpoints son
// públicos (sin auth) — el frontend los usa solo para hidratar; el HTML que
// ve un crawler ya viene armado server-side por backend/src/seo.ts, que lee
// las mismas tablas directo.
const API = import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:5050`;

export interface DepartamentoActivo {
  departamentoId: number;
  nombre: string;
  cantidadSociedades: number;
  cantidadUltimoAnio: number;
}

export interface DepartamentosActivos {
  departamentos: DepartamentoActivo[];
  actualizadoEl: string | null;
  sinDepartamento: number;
}

export interface DepartamentoPorAnio {
  departamentoId: number;
  nombre: string;
  valores: number[];
}

export interface DepartamentosPorAnio {
  anios: number[];
  departamentos: DepartamentoPorAnio[];
}

export interface Anuario {
  anio: number;
  sociedadesConstituidas: number;
  personasInvolucradas: number;
  grupoClaeMasActivo: string | null;
  departamentoMasActivo: string | null;
  tipoSociedadMasComun: string | null;
  actualizadoEl: string;
  // Párrafo propio del año, armado en el backend (anuarioResumen.ts) con las
  // mismas cifras; el HTML para buscadores muestra el mismo texto.
  resumen: string[];
  meses: { mes: number; cantidad: number }[];
  // "Otros" agrupa lo que pesa menos de 5% del total (ver informes.ts) --
  // ya viene recortado del backend, no hace falta repetir esa lógica acá.
  tipoSociedad: { tipo: string; cantidad: number }[];
  actividadesTop10: { grupoClae: string; cantidad: number }[];
  departamentos: { departamentoId: number; nombre: string; cantidad: number }[];
  // Departamento × tipo societario, del cubo de constituciones (backend
  // anuarioCruce.ts). Columnas fijas: S.A.S., S.A., S.R.L. y "Otros".
  departamentoTipo: {
    columnas: string[];
    filas: { departamento: string; valores: number[]; total: number }[];
    totales: number[];
    total: number;
  };
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`Error ${res.status} pidiendo ${path}`);
  return res.json();
}

export function obtenerDepartamentosActivos(): Promise<DepartamentosActivos> {
  return get("/api/informes/departamentos-activos");
}

export function obtenerDepartamentosPorAnio(): Promise<DepartamentosPorAnio> {
  return get("/api/informes/departamentos-por-anio");
}

export function obtenerAnuario(anio: number): Promise<Anuario> {
  return get(`/api/informes/anuario/${anio}`);
}

export function obtenerAniosDisponibles(): Promise<{ anios: number[] }> {
  return get("/api/informes/anuarios");
}

// --- Informes de nicho sectorial: directorio de entidades resuelto en vivo
// contra la base (ver backend/src/informesNicho.ts). Solo esto -- el resto
// del contenido de cada informe (texto, evolución anual, tipo de entidad,
// mapa por departamento) sigue viniendo de frontend/src/data/nicho*.ts, sin
// llamada a la API: son agregados curados a mano, sin sociedadId/personaId,
// sin riesgo de habeas data. Ver docs/plan_centralizar_habeas_data.md.

export interface SocioNicho {
  nombre: string;
  personaId?: number;
  sociedadId?: number;
}

export interface EntidadNicho {
  sociedadId: number;
  nombre: string;
  cuit: string | null;
  capital: number | null;
  tipo: string | null;
  publicacion: string | null;
  departamento: string | null;
  objetoSocial: string | null;
  socios: SocioNicho[];
  // Extras curados por informe -- opcionales porque no todos los usan.
  nombreGenerico?: boolean;
  categoria?: string;
}

export interface EntidadesNicho {
  entidades: EntidadNicho[];
  sociosRepetidos: { nombre: string; veces: number }[];
}

export function obtenerEntidadesNicho(slug: string): Promise<EntidadesNicho> {
  return get(`/api/informes/nicho/${slug}`);
}

// "La red societaria de Mendoza" (en vivo): ver backend/src/informeRed.ts.
// Solo sociedades con nombre; las personas, únicamente como cantidades.
export interface FilaSociedadRed {
  sociedadId: string;
  nombre: string;
  valor: number;
}

export interface InformeRed {
  actualizadoEl: string;
  cifras: {
    sociedades: number;
    personas: number;
    vinculos: number;
    islas: number;
    islaMayor: number;
    /** Fracción 0..1. */
    porcentajeIslaMayor: number;
    distanciaPromedio: number;
    diametro: number;
    personasEnVariasSociedades: number;
    comunidades: number;
    comunidadesEnIslaMayor: number;
  };
  tamanosIslas: { rango: string; islas: number }[];
  islaMayorPorAnio: { anio: number; tamano: number; porcentajeRed: number; nodosQueYaExistian: number }[];
  crecimientoIslaMayor: { acrecion: number; fusion: number };
  islasGrandes: {
    puesto: number;
    sociedadId: string;
    nombre: string;
    nodos: number;
    /** YYYY-MM */
    desde: string;
    acrecion: number;
    fusion: number;
  }[];
  concentracionPorAnio: {
    anio: number;
    debutantes: number;
    repetidores: number;
    porcentaje2oMas: number;
    porcentaje3oMas: number;
    porcentaje6oMas: number;
    miembrosPorConstitucion: number | null;
  }[];
  rankings: { masVinculos: FilaSociedadRed[]; puentes: FilaSociedadRed[]; centrales: FilaSociedadRed[] };
  comunidadesMayores: {
    nodos: number;
    sociedades: number;
    personas: number;
    sociedadesConActividad: number;
    sociedadReferencia: { sociedadId: string; nombre: string } | null;
    actividades: { nombre: string; sociedades: number }[];
  }[];
}

export function obtenerInformeRed(): Promise<InformeRed> {
  return get("/api/informes/red-societaria");
}

// "La pandemia y la creación de sociedades en Mendoza" (estudio fechado,
// cifras calculadas de la base): ver backend/src/informePandemia.ts.
export interface PeriodoPandemia {
  clave: "pre" | "aislamiento" | "distanciamiento" | "pos";
  etiqueta: string;
  detalle: string;
  constituciones: number;
  semanas: number;
  porSemana: number;
  tipos: { sas: number; srl: number; sa: number; otras: number };
  miembrosPorConstitucion: number | null;
  debutantes: number | null;
}

export interface InformePandemia {
  generadoEl: string;
  semanas: { semana: string; boletines: number; publicadas: number; firmadas: number }[];
  meses: { mes: string; constituciones: number }[];
  anios: { anio: number; total: number; segundoSemestre: number; sas: number }[];
  aislamiento: {
    desde: string;
    hasta: string;
    publicadasDesde: string;
    firmadas: number;
    firmadasPublicadasDespues: number;
    publicadas: number;
  };
  coladas: { sociedadId: string; nombre: string; firmada: string | null; publicada: string; actividad: string | null }[];
  demoraMensual: { mes: string; dias: number | null }[];
  primeraQuincenaMarzo: { anio: number; firmas: number }[];
  periodos: PeriodoPandemia[];
  actividades: { grupo: string; porPeriodo: Record<string, number> }[];
  actividadesConDato: Record<string, number>;
  departamentos: { departamento: string; porPeriodo: Record<string, number> }[];
  departamentosConDato: Record<string, number>;
}

export function obtenerInformePandemia(): Promise<InformePandemia> {
  return get("/api/informes/pandemia");
}

// --- "¿La economía crea sociedades?" (backend/src/informeMacro.ts) -----------

export interface MesMacro {
  mes: string;
  sas: number;
  sa: number;
  srl: number;
  total: number;
}

export interface AnioMacro {
  anio: number;
  total: number;
  sas: number;
  sa: number;
  srl: number;
  variacion: number | null;
  emae: number | null;
  empleoMendoza: number | null;
  pbgMendoza: number | null;
}

export interface PruebaMacro {
  r: number;
  p: number;
  n: number;
}

export interface VariablePruebaMacro {
  clave: string;
  nombre: string;
  principal: { d0: PruebaMacro | null; d4: PruebaMacro | null };
  sasSolas: PruebaMacro | null;
  total2019: PruebaMacro | null;
  total2020: PruebaMacro | null;
}

export interface InformeMacro {
  generadoEl: string;
  corte: string;
  seriesDescargadasEl: string;
  analisisDesde: string;
  pandemia: { desde: string; hasta: string };
  primeraSas: string | null;
  meses: MesMacro[];
  anios: AnioMacro[];
  indices: { mes: string; constituciones: number | null; emae: number | null; empleoMendoza: number | null }[];
  neutralizada: {
    mes: string;
    acciones: number | null;
    creditoReal: number | null;
    salarioReal: number | null;
    tipoCambioReal: number | null;
  }[];
  decreto209: {
    saFirmadasPorMes: { mes: string; sa: number }[];
    sa: {
      medianaAntes: number | null;
      medianaDespues: number | null;
      pct30MAntes: number;
      pct30MDespues: number;
      nAntes: number;
      nDespues: number;
    };
    sas: { medianaAntes: number | null; medianaDespues: number | null };
  };
  pruebas: VariablePruebaMacro[];
}

export function obtenerInformeMacro(): Promise<InformeMacro> {
  return get("/api/informes/economia");
}
