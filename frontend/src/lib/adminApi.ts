// Ver apollo.ts: mismo criterio, usar el host actual en vez de "localhost"
// fijo para que funcione igual entrando por LAN desde el celu.
const API =
  import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:5050`;

export interface EstadisticasAdmin {
  baseDeDatos: {
    sociedades: number;
    personas: number;
    relaciones: number;
    sociedadesOcultas: number;
    personasOcultas: number;
    boletinesExtraidos: number;
    emailsEnBase: number;
  };
  usuarios: {
    registrados: number;
    leads: number;
    /** Registro anónimo (migración 063): total y últimos 30 días. */
    cuentasEliminadas: number;
    cuentasEliminadas30d: number;
    busquedas: number;
    descargas: number;
    notificacionesActivas: number;
  };
  ultimosDatosCargados: {
    fecha: string | null;
    sociedadesNuevas: number;
    personasNuevas: number;
    sociedadesActualizadas: number;
    personasActualizadas: number;
  };
}

export interface SociedadAdmin {
  id: string;
  nombre: string;
  cuit: string | null;
  fechaConstitucion: string | null;
  domicilioElectronico: string | null;
  oculta: boolean;
  domicilioCompleto: string | null;
  claeGrupoNombre: string | null;
  claeDescripcion: string | null;
  socios: string | null;
}

export interface PersonaAdmin {
  id: string;
  nombre: string;
  documento: string | null;
  cuit: string | null;
  profesion: string | null;
  fechaNacimiento: string | null;
  domicilioElectronico: string | null;
  oculta: boolean;
  domicilioCompleto: string | null;
}

export interface UsuarioAdmin {
  id: string;
  nombre: string;
  mail: string;
  plan: string;
  admin: boolean;
  creadoEl: string;
}

export interface LeadAdmin {
  id: string;
  mail: string;
  /** radiografia | indice_mensual | radar_pro | autoridades_vigentes (migración 062). */
  lista: string;
  creadoEl: string;
}

export interface SolicitudInformeAdmin {
  id: string;
  texto: string;
  mail: string | null;
  creadoEl: string;
}

export interface HistorialItem {
  id: string;
  tipo: string;
  termino: string | null;
  resultados: number;
  creadoEl: string;
}

export interface DescargaItem {
  id: string;
  tipo: string;
  entidadNombre: string | null;
  formato: string;
  creadoEl: string;
}

export interface SocioJuridicoDetalle {
  vinculoId: number;
  sociedadId: string;
  sociedadNombre: string;
}

export interface SocioJuridicoGrupo {
  clave: string;
  nombreSugerido: string;
  cuitSugerido: string | null;
  citas: number;
  detalle: SocioJuridicoDetalle[];
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { credentials: "include" });
  if (!res.ok) throw new Error(`Error ${res.status} pidiendo ${path}`);
  return res.json();
}

async function patch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Error ${res.status} pidiendo ${path}`);
  return res.json();
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    credentials: "include",
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!res.ok) throw new Error(`Error ${res.status} pidiendo ${path}`);
  return res.json();
}

export function obtenerEstadisticasAdmin(): Promise<EstadisticasAdmin> {
  return get("/api/admin/estadisticas");
}

export interface GastoAnthropic {
  total: number;
  ultimos30Dias: number;
  hoy: number;
  /** Sobre lo medido por corrida (sin ajustes), días corridos. */
  mediaDiaria: number;
  /** mediaDiaria × 30,44. */
  mediaMensual: number;
  diasMedidos: number;
}

// Consulta aparte de /estadisticas: llama a la Usage & Cost Admin API de
// Anthropic (externa), puede tardar o fallar por su cuenta sin bloquear el
// resto del panel.
export function obtenerGastoAnthropicAdmin(): Promise<GastoAnthropic> {
  return get("/api/admin/gasto-anthropic");
}

export type RangoGasto = "mes" | "anio" | "todo";
export type GranularidadGasto = "dia" | "mes" | "anio";

export interface SerieGasto {
  rango: RangoGasto;
  granularidad: GranularidadGasto;
  /** periodo = primer día del período (YYYY-MM-DD, hora Mendoza). */
  puntos: { periodo: string; costo: number; llamadas: number }[];
  /** Ajustes manuales (gasto previo a la tabla), fuera de la serie. */
  ajustes: { fecha: string; costo: number; nota: string }[];
}

export function obtenerSerieGastoAdmin(
  rango: RangoGasto,
  granularidad: GranularidadGasto,
): Promise<SerieGasto> {
  return get(`/api/admin/gasto-anthropic/serie?rango=${rango}&granularidad=${granularidad}`);
}

export function obtenerUsuariosAdmin(
  first: number,
  offset: number,
): Promise<{ total: number; usuarios: UsuarioAdmin[] }> {
  return get(`/api/admin/usuarios?limit=${first}&offset=${offset}`);
}

export function obtenerLeadsAdmin(
  first: number,
  offset: number,
): Promise<{ total: number; leads: LeadAdmin[] }> {
  return get(`/api/admin/leads?limit=${first}&offset=${offset}`);
}

export function obtenerSolicitudesInformeAdmin(
  first: number,
  offset: number,
): Promise<{ total: number; solicitudes: SolicitudInformeAdmin[] }> {
  return get(`/api/admin/solicitudes-informe?limit=${first}&offset=${offset}`);
}

export function obtenerUsuarioAdmin(
  id: string,
): Promise<{ usuario: UsuarioAdmin }> {
  return get(`/api/admin/usuarios/${id}`);
}

export function alternarAdminUsuario(
  id: string,
  admin: boolean,
): Promise<{ usuario: UsuarioAdmin }> {
  return patch(`/api/admin/usuarios/${id}/admin`, { admin });
}

export function obtenerHistorialUsuario(
  id: string,
  first: number,
  offset: number,
): Promise<{ total: number; historial: HistorialItem[] }> {
  return get(
    `/api/admin/usuarios/${id}/historial?limit=${first}&offset=${offset}`,
  );
}

export function obtenerHistorialDescargasUsuario(
  id: string,
  first: number,
  offset: number,
): Promise<{ total: number; historial: DescargaItem[] }> {
  return get(
    `/api/admin/usuarios/${id}/historial-descargas?limit=${first}&offset=${offset}`,
  );
}

// `busqueda` (opcional): nombre, o CUIT/DNI si incluye dígitos -- ver
// leerBusqueda() en backend/src/admin.ts.
function paramBusqueda(busqueda?: string): string {
  const q = busqueda?.trim();
  return q ? `&q=${encodeURIComponent(q)}` : "";
}

export function obtenerSociedadesAdmin(
  first: number,
  offset: number,
  busqueda?: string,
): Promise<{ total: number; sociedades: SociedadAdmin[] }> {
  return get(`/api/admin/sociedades?limit=${first}&offset=${offset}${paramBusqueda(busqueda)}`);
}

export function alternarOcultaSociedad(
  id: string,
  oculta: boolean,
): Promise<{ sociedad: { id: string; oculta: boolean } }> {
  return patch(`/api/admin/sociedades/${id}/oculta`, { oculta });
}

export function obtenerPersonasAdmin(
  first: number,
  offset: number,
  busqueda?: string,
): Promise<{ total: number; personas: PersonaAdmin[] }> {
  return get(`/api/admin/personas?limit=${first}&offset=${offset}${paramBusqueda(busqueda)}`);
}

export function alternarOcultaPersona(
  id: string,
  oculta: boolean,
): Promise<{ persona: { id: string; oculta: boolean } }> {
  return patch(`/api/admin/personas/${id}/oculta`, { oculta });
}

export function obtenerConfiguracionAdmin(): Promise<{
  modoSoloAdmin: boolean;
}> {
  return get("/api/admin/configuracion");
}

export function actualizarModoSoloAdmin(
  modoSoloAdmin: boolean,
): Promise<{ modoSoloAdmin: boolean }> {
  return patch("/api/admin/configuracion", { modoSoloAdmin });
}

// Procesos automáticos del servidor (ver backend/src/procesos.ts): cada uno
// se puede ejecutar a mano y pausar. activo === null: no se puede saber ni
// cambiar desde este entorno (job diario en desarrollo local).
export interface ProcesoAdmin {
  id: string;
  nombre: string;
  cuando: string;
  detalle: string;
  activo: boolean | null;
}

export function obtenerProcesosAdmin(): Promise<{ procesos: ProcesoAdmin[] }> {
  return get("/api/admin/procesos");
}

// El job diario y las métricas de red solo se disparan (no se espera a que
// terminen); el resto devuelve el resultado ya hecho.
export function ejecutarProcesoAdmin(id: string): Promise<{ mensaje: string }> {
  return pedirConMensaje(`/api/admin/procesos/${id}/ejecutar`, { method: "POST" });
}

export function cambiarProcesoAdmin(
  id: string,
  activo: boolean,
): Promise<{ procesos: ProcesoAdmin[] }> {
  return pedirConMensaje(`/api/admin/procesos/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ activo }),
  });
}

export function obtenerSociosJuridicosAdmin(): Promise<{
  grupos: SocioJuridicoGrupo[];
}> {
  return get("/api/admin/socios-juridicos");
}

export function vincularSocioJuridico(
  nombre: string,
  cuit: string | null,
  vinculoIds: number[],
): Promise<{ sociedadId: string; nombre: string }> {
  return post("/api/admin/socios-juridicos/vincular", {
    nombre,
    cuit,
    vinculoIds,
  });
}

export function enviarMailPersonalizadoAdmin(
  destinatario: string,
  asunto: string,
  cuerpo: string,
): Promise<{ ok: boolean }> {
  return post("/api/admin/mail/enviar", { destinatario, asunto, cuerpo });
}

export interface MailProgramado {
  id: string;
  destinatario: string;
  asunto: string;
  enviarEl: string;
  estado: "programado" | "enviado" | "cancelado" | "error";
  detalle: string | null;
}

// A diferencia de post(), acá el motivo del rechazo importa (p. ej. Resend
// rechazó la fecha), así que se devuelve el mensaje del backend.
async function pedirConMensaje<T>(path: string, init: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, { credentials: "include", ...init });
  if (!res.ok) {
    const cuerpo = await res.json().catch(() => null);
    throw new Error(cuerpo?.error ?? `Error ${res.status} pidiendo ${path}`);
  }
  return res.json();
}

export function programarMailAdmin(
  destinatario: string,
  asunto: string,
  cuerpo: string,
  enviarEl: string,
): Promise<{ ok: boolean; id: string }> {
  return pedirConMensaje("/api/admin/mail/programar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ destinatario, asunto, cuerpo, enviarEl }),
  });
}

export function obtenerMailsProgramadosAdmin(): Promise<{ mails: MailProgramado[] }> {
  return get("/api/admin/mail/programados");
}

export function cancelarMailProgramadoAdmin(id: string): Promise<{ ok: boolean }> {
  return pedirConMensaje(`/api/admin/mail/programados/${id}`, { method: "DELETE" });
}

// ── Métricas de red (teoría de grafos) ────────────────────────────────────

export interface MetricasRedGlobales {
  nodos: number;
  personas: number;
  sociedades: number;
  aristas: number;
  gradoPromedio: number;
  componentes: number;
  islaGigante: { nodos: number; personas: number; sociedades: number; porcentaje: number };
  componentesMayores: number[];
  distribucionComponentes: Record<string, number>;
  diametro: number;
  distanciaPromedio: number;
  distribucionGradoPersonas: Record<string, number>;
  personasEnVariasSociedades: number;
  comunidades: number;
  comunidadesEnIslaGigante: number;
  modularidad: number;
  kcoreMaximo: number;
}

export interface FilaRankingRed {
  id: string;
  nombre: string;
  valor: number;
  tamanoComponente: number;
}

export interface MetricasRedAdmin {
  calculadoEl: string | null;
  duracionMs: number | null;
  globales: MetricasRedGlobales | null;
  rankings: Partial<
    Record<
      | "personasPorGrado"
      | "personasPorIntermediacion"
      | "sociedadesPorGrado"
      | "sociedadesPorIntermediacion"
      | "sociedadesPorPagerank",
      FilaRankingRed[]
    >
  >;
}

export function obtenerMetricasRedAdmin(): Promise<MetricasRedAdmin> {
  return get("/api/admin/red");
}

export function recalcularMetricasRedAdmin(): Promise<unknown> {
  return post("/api/admin/red/recalcular");
}

// Series temporales de Estadísticas (backend/src/evolucion.ts).
export type GranularidadEvolucion = "semana" | "mes" | "trimestre" | "anio";

export interface PuntoEvolucion {
  periodo: string;
  boletines: number;
  constituciones: number;
  otrosActos: number;
  ocultadasPersonas: number;
  ocultadasSociedades: number;
  personasDebutantes: number;
  personasRepetidoras: number;
  miembrosPorConstitucion: number | null;
  distribucion: Record<"1" | "2" | "3-5" | "6+", number>;
}

export interface EvolucionAdmin {
  desde: string;
  hasta: string;
  granularidad: GranularidadEvolucion;
  primerBoletin: string | null;
  puntos: PuntoEvolucion[];
  ocultasSinFecha: { personas: number; sociedades: number };
  islas: IslasEvolucion | null;
}

export interface ValoresIsla {
  /** Nodos de la isla de hoy que ya existían. */
  nodos: number;
  fragmentos: number;
  /** La isla tal como era: su pedazo mayor. */
  mayor: number;
  /** Acumulados: crecimiento de `mayor` por acreción y por fusión. */
  acrecion: number;
  fusion: number;
}

export interface IslasEvolucion {
  calculadoEl: string;
  /** Uno por punto, alineado con `puntos`. */
  red: { nodos: number; islas: number; islaMayor: number; islas10: number }[];
  seguidas: {
    rango: number;
    nodos: number;
    sociedadId: string;
    nombre: string;
    primerMes: string;
    /** Foto justo antes del rango: base para "creció en el rango". */
    alInicio: ValoresIsla;
    serie: ValoresIsla[];
  }[];
}

export function obtenerEvolucionAdmin(
  granularidad: GranularidadEvolucion,
  desde?: string,
  hasta?: string,
): Promise<EvolucionAdmin> {
  const q = new URLSearchParams({ granularidad });
  if (desde) q.set("desde", desde);
  if (hasta) q.set("hasta", hasta);
  return get(`/api/admin/evolucion?${q}`);
}

// Qué busca y descarga la gente, sin saber quién (backend/src/uso.ts).
export interface UsoAdmin {
  desde: string;
  hasta: string;
  granularidad: "dia" | "mes";
  periodos: { periodo: string; busquedas: number; sinResultados: number; descargas: number }[];
  busquedasPorTipo: { tipo: string; n: number; sinResultados: number }[];
  topTerminos: { tipo: string; termino: string; n: number; resultadosPromedio: number }[];
  sinResultados: { tipo: string; termino: string; n: number }[];
  cuits: { clase: "persona" | "empresa" | "otro"; n: number; sinResultados: number }[];
  descargasPorTipo: { tipo: string; formato: string; n: number }[];
  topFichas: { tipo: "sociedad" | "persona"; id: string; nombre: string; n: number }[];
  primerRegistro: string | null;
}

export function obtenerUsoAdmin(desde: string, hasta: string): Promise<UsoAdmin> {
  return get(`/api/admin/uso?${new URLSearchParams({ desde, hasta })}`);
}

// Mail del Índice mensual (backend/src/mailIndice.ts).
export interface EnvioIndice {
  periodo: string;
  prueba: boolean;
  destinatarios: number;
  fallidos: number;
  enviadoEl: string;
}

export interface EstadoMailIndice {
  ultimoPeriodo: string | null;
  suscriptores: number;
  envios: EnvioIndice[];
}

export function obtenerEstadoMailIndice(): Promise<EstadoMailIndice> {
  return get("/api/admin/indice-mensual");
}

export function urlVistaPreviaIndice(periodo: string): string {
  return `${API}/api/admin/indice-mensual/vista-previa/${periodo}`;
}

export function enviarPruebaIndice(periodo: string, mail: string): Promise<{ ok: boolean; mail: string }> {
  return pedirConMensaje("/api/admin/indice-mensual/prueba", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ periodo, mail }),
  });
}

export function enviarIndiceALista(periodo: string): Promise<{ ok: boolean; enviados: number; fallidos: number }> {
  return pedirConMensaje("/api/admin/indice-mensual/enviar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ periodo }),
  });
}
