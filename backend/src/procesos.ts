import { promises as fs } from "node:fs";
import path from "node:path";
import { type Request, type Response, Router } from "express";
import { asyncHandler } from "./asyncHandler.js";
import { pool } from "./auth.js";
import { recalcularInformes } from "./informes.js";
import { sincronizarMailsProgramados } from "./mailsProgramados.js";
import { procesarNotificaciones } from "./notificaciones.js";
import { recalcularMetricasRedEnSegundoPlano } from "./redMetricasDb.js";

// Procesos automáticos del servidor, para la tabla de Configuración del
// panel admin: cada uno se puede ejecutar a mano y pausar/reactivar.
//
// - Los que corren en este backend (node-cron, ver server.ts) guardan su
//   interruptor en `configuraciones` (clave proceso_<id>_activo, migración
//   056) y el cron consulta procesoActivo() antes de correr.
// - El job diario corre en el host (systemd, repo job-diario-boletin-oficial)
//   y este contenedor solo comparte con él la carpeta JOB_DIARIO_TRIGGER_DIR.
//   Pausado = existe el archivo "pausado" ahí: el ExecCondition de
//   job-diario.service saltea la corrida del timer si lo encuentra, salvo que
//   también exista "lanzar" (o sea, que la pidió el botón de este panel).
//   El archivo es la única fuente de verdad, así que sobrevive a reinicios.
//
// Los horarios están en hora Mendoza (UTC-3) solo para mostrar: los reales
// viven en server.ts (UTC) y en job-diario.timer.

export type IdProceso = "job_diario" | "notificaciones" | "informes" | "red" | "mails";
type IdProcesoWeb = Exclude<IdProceso, "job_diario">;

interface DefinicionProceso {
  id: IdProceso;
  nombre: string;
  cuando: string;
  detalle: string;
  ejecutar: () => Promise<string>;
}

class ErrorProceso extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

function dirTrigger(): string | null {
  return process.env.JOB_DIARIO_TRIGGER_DIR || null;
}

async function existe(archivo: string): Promise<boolean> {
  return fs.access(archivo).then(
    () => true,
    () => false,
  );
}

const PROCESOS: DefinicionProceso[] = [
  {
    id: "job_diario",
    nombre: "Job diario",
    cuando: "Lunes a viernes, 6:30",
    detalle:
      "Descarga y procesa el boletín del día (corre en el servidor, repo aparte). Al terminar avisa a la web para mandar las notificaciones.",
    ejecutar: async () => {
      const dir = dirTrigger();
      if (!dir) throw new ErrorProceso(501, "JOB_DIARIO_TRIGGER_DIR no configurada en este entorno.");
      await fs.writeFile(path.join(dir, "lanzar"), new Date().toISOString());
      return "Disparado. Tarda unos minutos: revisá los logs por SSH o esperá el mail de resultado.";
    },
  },
  {
    id: "notificaciones",
    nombre: "Respaldo de notificaciones",
    cuando: "Todos los días, 7:30",
    detalle:
      "Revisa los boletines de los últimos días por si se perdió el aviso del job. No manda nada dos veces.",
    ejecutar: async () => {
      const r = await procesarNotificaciones();
      return `Listo: ${r.boletines} boletines revisados, ${r.usuariosNotificados} usuarios notificados.`;
    },
  },
  {
    id: "informes",
    nombre: "Recálculo de informes",
    cuando: "Todos los días, 7:30",
    detalle: "Recalcula los datos de /informes. Además corre cada vez que arranca la web.",
    ejecutar: async () => {
      const r = await recalcularInformes();
      return `Listo: ${r.departamentos} departamentos, ${r.anios} años, ${r.departamentosPorAnio} filas de serie histórica.`;
    },
  },
  {
    id: "red",
    nombre: "Métricas de red",
    cuando: "Todos los días, 7:45",
    detalle: "Métricas de grafos de la red societaria (panel de estadísticas e informe de la red).",
    ejecutar: async () => {
      // En la VM tarda ~3 min: no se espera, corre en un hilo aparte.
      recalcularMetricasRedEnSegundoPlano("panel admin");
      return "Disparado. En el servidor tarda unos 3 minutos.";
    },
  },
  {
    id: "mails",
    nombre: "Sincronizar mails programados",
    cuando: "Cada 10 minutos",
    detalle: "Le pregunta a Resend qué pasó con los mails programados y avisa si alguno falló.",
    ejecutar: async () => {
      await sincronizarMailsProgramados();
      return "Listo: mails programados sincronizados.";
    },
  },
];

const clave = (id: IdProcesoWeb) => `proceso_${id}_activo`;

// Cache en memoria, igual que modo_solo_admin (ver configuracion.ts): el
// cron de mails corre cada 10 minutos y no hace falta ir a la base cada vez.
// Si la fila no existe (migración 056 sin aplicar), el proceso queda activo:
// nunca se apaga algo por accidente.
const activos = new Map<IdProcesoWeb, boolean>();

export async function cargarProcesos(): Promise<void> {
  const { rows } = await pool().query<{ clave: string; valor: boolean }>(
    "SELECT clave, valor FROM configuraciones WHERE clave LIKE 'proceso\\_%\\_activo'",
  );
  for (const r of rows) {
    const id = r.clave.replace(/^proceso_/, "").replace(/_activo$/, "") as IdProcesoWeb;
    activos.set(id, r.valor);
  }
}

export function procesoActivo(id: IdProcesoWeb): boolean {
  return activos.get(id) ?? true;
}

async function estadoJobDiario(): Promise<boolean | null> {
  const dir = dirTrigger();
  if (!dir || !(await existe(dir))) return null;
  return !(await existe(path.join(dir, "pausado")));
}

async function listar() {
  const job = await estadoJobDiario();
  return PROCESOS.map((p) => ({
    id: p.id,
    nombre: p.nombre,
    cuando: p.cuando,
    detalle: p.detalle,
    // null = no se puede saber ni cambiar desde acá (dev local sin la carpeta
    // compartida con el host).
    activo: p.id === "job_diario" ? job : procesoActivo(p.id),
  }));
}

function buscar(id: string): DefinicionProceso | undefined {
  return PROCESOS.find((p) => p.id === id);
}

// Montado bajo /api/admin, ya pasa por requireAdmin() (ver server.ts).
export const procesosRouter = Router();

procesosRouter.get(
  "/procesos",
  asyncHandler(async (_req: Request, res: Response) => {
    return res.json({ procesos: await listar() });
  }),
);

procesosRouter.post(
  "/procesos/:id/ejecutar",
  asyncHandler(async (req: Request, res: Response) => {
    const p = buscar(req.params.id);
    if (!p) return res.status(404).json({ error: "No existe ese proceso." });
    try {
      return res.json({ mensaje: await p.ejecutar() });
    } catch (err) {
      if (err instanceof ErrorProceso) return res.status(err.status).json({ error: err.message });
      console.error(`[procesos] error al ejecutar ${p.id} a mano:`, err);
      return res.status(500).json({ error: "Hubo un error al ejecutarlo." });
    }
  }),
);

procesosRouter.patch(
  "/procesos/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const p = buscar(req.params.id);
    if (!p) return res.status(404).json({ error: "No existe ese proceso." });
    const activo = req.body?.activo;
    if (typeof activo !== "boolean") {
      return res.status(400).json({ error: "Falta el campo activo (boolean)." });
    }
    if (p.id === "job_diario") {
      const dir = dirTrigger();
      if (!dir || !(await existe(dir))) {
        return res.status(501).json({ error: "JOB_DIARIO_TRIGGER_DIR no configurada en este entorno." });
      }
      const archivo = path.join(dir, "pausado");
      if (activo) await fs.rm(archivo, { force: true });
      else await fs.writeFile(archivo, new Date().toISOString());
    } else {
      const r = await pool().query(
        "UPDATE configuraciones SET valor = $2, actualizado_el = now() WHERE clave = $1",
        [clave(p.id), activo],
      );
      if (r.rowCount === 0) {
        return res.status(500).json({ error: "Falta la migración 056 (fila de configuración)." });
      }
      activos.set(p.id, activo);
    }
    console.log(`[procesos] ${p.id} ${activo ? "reactivado" : "pausado"} desde el panel`);
    return res.json({ procesos: await listar() });
  }),
);
