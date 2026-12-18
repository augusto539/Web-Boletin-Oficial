import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import cors from "cors";
import { config } from "dotenv";
import express, { type NextFunction, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import cron from "node-cron";
import { sincronizarMailsProgramados } from "./mailsProgramados.js";
import { calcularMetricasRedSiFaltan, recalcularMetricasRed } from "./redMetricasDb.js";
import pluralize from "pluralize";
import { postgraphile } from "postgraphile";
import { adminRouter } from "./admin.js";
import { indiceEnviosRouter } from "./mailIndice.js";
import { authRouter, requireAdmin, usuarioDesdeToken } from "./auth.js";
import {
  cargarConfiguracion,
  configuracionAdminRouter,
  configuracionPublicaRouter,
  modoSoloAdminActivo,
} from "./configuracion.js";
import { descargasRouter } from "./descargas.js";
import { directorioRouter } from "./directorio.js";
import { mendozaHoyRouter } from "./mendozaHoy.js";
import { indiceMensualRouter } from "./indiceMensual.js";
import { historialRouter } from "./historial.js";
import { informesPublicoRouter, recalcularInformes } from "./informes.js";
import { informesNichoRouter } from "./informesNicho.js";
import { leadsRouter } from "./leads.js";
import { cuentaRouter } from "./cuenta.js";
import { notificacionesRouter, procesarNotificaciones } from "./notificaciones.js";
import { cargarProcesos, procesoActivo, procesosRouter } from "./procesos.js";
import { seoRouter } from "./seo.js";
import { solicitudesInformeRouter } from "./solicitudesInforme.js";
import { limpiarUsoAntiguo, usoRouter } from "./uso.js";
import { limpiarUsoMcpAntiguo, mcpRegistryAuthRouter, mcpRouter } from "./mcp.js";

config({ path: join(dirname(fileURLToPath(import.meta.url)), "..", "..", ".env") });

// El inflector por defecto de PostGraphile asume reglas de pluralización en
// inglés (solo saca la "s" final), lo que rompe nombres en español como
// "sociedades" -> "sociedade" en vez de "sociedad". `pluralize` es la misma
// instancia que usa PostGraphile internamente, así que estas reglas
// irregulares corrigen los nombres generados en el schema GraphQL.
const irregulares: Array<[singular: string, plural: string]> = [
  ["sociedad", "sociedades"],
  ["persona_fisica", "personas_fisicas"],
  ["vinculo", "vinculos"],
  ["acto", "actos"],
  ["boletin", "boletines"],
  ["sociedad_actividad", "sociedad_actividades"],
  ["provincia", "provincias"],
  ["departamento", "departamentos"],
  ["localidad", "localidades"],
  ["domicilio", "domicilios"],
  ["tipo_sociedad", "tipos_sociedad"],
  ["tipo_acto", "tipos_acto"],
  ["rol", "roles"],
  ["sector", "sectores"],
  ["estado_ganancias", "estados_ganancias"],
  ["estado_iva", "estados_iva"],
  ["actividad_clae", "actividades_clae"],
  ["grupo_clae", "grupos_clae"],
  ["tipo_match_arca", "tipos_match_arca"],
];
for (const [singular, plural] of irregulares) {
  pluralize.addIrregularRule(singular, plural);
}

const app = express();

// En producción, Caddy es el único reverse proxy delante de este proceso
// (ver docker-compose.prod.yml/deploy/Caddyfile) -- confiar en 1 solo hop
// hace que Express lea la IP real del cliente desde X-Forwarded-For en vez
// de la IP interna de Caddy. Necesario para que el rate limiting de abajo
// limite por usuario real y no por IP del proxy (que sería la misma para
// todo el tráfico).
app.set("trust proxy", 1);

// credentials: true para que el navegador mande/reciba las cookies de auth en
// los fetch cross-origin (front 5173 -> back 5050). Requiere origin explícito,
// no "*".
//
// En dev siempre se acepta cualquier origin puerto 5173 (no solo
// localhost, aunque el .env de dev traiga CORS_ORIGIN=http://localhost:5173
// como default documentado): así se puede entrar desde el celu por la IP de
// LAN de la máquina (para revisar el sitio en mobile) sin tocar el .env cada
// vez que esa IP cambia. En producción NODE_ENV=production fuerza el
// whitelist estricto de CORS_ORIGIN (ver docker-compose.prod.yml).
// Servidor MCP público (ver mcp.ts y docs/plan_servidor_mcp.md). Va ANTES del
// cors() general: ese solo acepta el origen del sitio y respondería él mismo
// los preflight OPTIONS. El router trae su propio CORS abierto (sin cookies),
// su body parser y sus límites de tráfico.
app.use("/mcp", mcpRouter);
app.use(mcpRegistryAuthRouter);

app.use(
  cors({
    origin:
      process.env.NODE_ENV === "production"
        ? (process.env.CORS_ORIGIN ?? "http://localhost:5173")
        : /^http:\/\/[^/]+:5173$/,
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json());

// El server de producción es una instancia chica de 1 vCPU compartida entre
// Postgres, este proceso y Caddy, sin límites de recursos por contenedor
// (ver docker-compose.prod.yml) y sin ningún otro freno de tráfico -- una
// ráfaga de requests (una expansión de grafo masiva multiplicada por varios
// usuarios, un script pegándole directo a /graphql sin pasar por el
// frontend, etc.) satura la única CPU y el sitio se pone lento para todos.
// Esto no previene un ataque serio, pero corta el caso más común: un burst
// accidental o un loop simple. /graphql tiene un límite más bajo porque ahí
// viven las queries más pesadas (grafoDeSociedad, búsqueda avanzada).
const limitadorApi = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Demasiadas solicitudes, probá de nuevo en un momento." },
});
const limitadorGraphql = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Demasiadas solicitudes, probá de nuevo en un momento." },
});
app.use("/api", limitadorApi);
app.use("/graphql", limitadorGraphql);

// Auth (REST) va antes de PostGraphile; son rutas separadas de la API GraphQL.
// Antes que /api/auth: ver el comentario de cuenta.ts.
app.use("/api/auth/cuenta", cuentaRouter);
app.use("/api/auth", authRouter);
app.use("/api/admin/indice-mensual", requireAdmin(), indiceEnviosRouter);
app.use("/api/admin", requireAdmin(), adminRouter);
app.use("/api/admin", requireAdmin(), configuracionAdminRouter);
app.use("/api/admin", requireAdmin(), procesosRouter);
app.use("/api/configuracion", configuracionPublicaRouter);
app.use("/api/leads", leadsRouter);
app.use("/api/solicitudes-informe", solicitudesInformeRouter);
app.use("/api/historial", historialRouter);
app.use("/api/descargas", descargasRouter);
app.use("/api/uso", usoRouter);
app.use("/api/informes", informesPublicoRouter);
app.use("/api/informes/nicho", informesNichoRouter);
app.use("/api/notificaciones", notificacionesRouter);
app.use("/api/directorio", directorioRouter);
app.use("/api/mendoza-hoy", mendozaHoyRouter);
app.use("/api/indice-mensual", indiceMensualRouter);

// "Modo solo administradores" (tab Configuración de /admin): bloquea la
// búsqueda avanzada para cualquiera que no sea admin. El front también
// oculta el punto de entrada (Nav, rutas), pero eso es solo UX — esta es
// la protección real, porque es una operación GraphQL pública que
// cualquiera podría llamar directo sin pasar por la UI.
//
// grafoDeSociedad/grafoDePersona NO se bloquean acá a propósito: son las
// mismas queries que usan los mini-grafos de vínculos embebidos en las
// fichas de Sociedad/Persona (siempre públicas, no forman parte de este
// toggle) — bloquearlas rompería esas páginas para todo el mundo. La
// exploración interactiva (/exploracion) queda protegida solo a nivel de
// ruta en el frontend (RutaSoloAdminSiActivo); no hay forma de distinguir
// "vengo del mini-grafo" de "vengo de /exploracion" en la misma query.
const OPERACIONES_SOLO_ADMIN = ["buscarSociedadesAvanzado", "buscarPersonasAvanzado"];
app.use("/graphql", async (req, res, next) => {
  if (!modoSoloAdminActivo()) return next();
  const query = typeof req.body?.query === "string" ? req.body.query : "";
  if (!OPERACIONES_SOLO_ADMIN.some((op) => query.includes(op))) return next();

  const usuario = await usuarioDesdeToken(req.cookies?.access_token);
  if (usuario?.admin) return next();

  return res.status(200).json({
    errors: [{ message: "Esta función está disponible solo para administradores por el momento." }],
  });
});

app.use(
  postgraphile(process.env.DATABASE_URL_API, "public", {
    watchPg: process.env.NODE_ENV !== "production",
    // El rol de queries (boletin_api) es de solo lectura a propósito; el modo
    // watch necesita privilegios de owner para instalar sus triggers de
    // notificación de cambios de schema, así que se los damos aparte.
    ownerConnectionString: process.env.DATABASE_URL,
    graphiql: true,
    enhanceGraphiql: true,
    dynamicJson: true,
    // Respeta los GRANT/RLS reales de Postgres al armar el schema, en vez de
    // exponer todo e ignorar los permisos del rol boletin_api.
    ignoreRBAC: false,
    // La API es de solo lectura por ahora: la carga de datos la hace el
    // pipeline Python directo contra Postgres, no esta API.
    disableDefaultMutations: true,
  }),
);

// SEO: title/description/canonical/JSON-LD únicos por sociedad/persona,
// inyectados sobre el mismo index.html de la SPA (ver seo.ts). También sirve
// robots.txt y el sitemap. Antes del catch-all de abajo para poder
// interceptar esas rutas puntuales.
app.use(seoRouter);

// Solo en producción (o cuando ya se corrió `npm run build --workspace
// frontend`) existe frontend/dist: en dev, el frontend corre aparte con
// `vite dev` en su propio puerto, así que esto queda inerte y no afecta el
// flujo de desarrollo habitual.
const distDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "frontend", "dist");
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  // Cualquier ruta que no matcheó arriba (ni /api, ni SEO, ni un archivo del
  // build) es una ruta de React Router: se le manda el index.html y el
  // router del lado del cliente resuelve.
  app.get("*", (_req, res) => {
    res.sendFile(join(distDir, "index.html"));
  });
}

// Error handler global, al final de todos los app.use()/app.get() (Express
// solo lo reconoce como error handler por tener 4 parámetros). Sin esto, un
// error en un handler async que ya pasó por asyncHandler() (ver
// asyncHandler.ts) igual tumbaba el proceso entero: Express no tiene a quién
// más mandarle el error, y sin un handler acá la promesa rechazada quedaba
// sin manejar. Ahora responde 500 y el proceso sigue vivo.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  if (res.headersSent) return;
  res.status(500).json({ error: "Error interno del servidor." });
});

await cargarConfiguracion();
// Interruptores de los procesos automáticos (ver procesos.ts): cada cron de
// abajo consulta procesoActivo() antes de correr, así se pueden pausar desde
// el panel admin sin tocar el código. Si falla la lectura, quedan activos.
await cargarProcesos().catch((err) => console.error("[procesos] error al cargar los interruptores:", err));

// Precómputo de /informes: una vez al arrancar (no bloquea el arranque si
// falla — un error acá no debería tirar abajo todo el servidor) + una vez
// por día, 10:30 UTC (07:30 Mendoza): una hora después del timer del job
// diario (09:30 UTC, ver repo job-diario-boletin-oficial), así los informes
// muestran el boletín de esa misma mañana. Si el job se demora más de una
// hora, el boletín entra en el recálculo del día siguiente. El recálculo al
// arrancar corre aunque el proceso esté pausado (lo pausado es el horario).
// Para forzarlo antes: tabla de procesos del panel admin (procesos.ts).
recalcularInformes().catch((err) => console.error("[informes] error en el recálculo inicial:", err));
cron.schedule("30 10 * * *", () => {
  if (!procesoActivo("informes")) return console.log("[informes] recálculo diario pausado desde el panel");
  recalcularInformes().catch((err) => console.error("[informes] error en el recálculo diario:", err));
});

// Red de contención de las notificaciones, NO el mecanismo principal: lo
// normal es que el job diario dispare POST /api/notificaciones/procesar
// apenas termina de cargar (ver notificaciones.ts). Esto cubre el caso de
// que ese POST se pierda — típicamente, el backend reiniciándose justo en
// ese momento. Corre una hora después del timer del job (09:30 UTC) y barre los
// boletines de los últimos días; re-procesar no manda nada dos veces.
cron.schedule("30 10 * * *", () => {
  if (!procesoActivo("notificaciones")) return console.log("[notificaciones] respaldo pausado desde el panel");
  procesarNotificaciones().catch((err) =>
    console.error("[notificaciones] error en la corrida de respaldo:", err),
  );
});

// Reconcilia los mails programados desde el panel de admin: pregunta a Resend
// qué pasó con los que ya debieron salir y avisa por mail si alguno falló.
cron.schedule("*/10 * * * *", () => {
  if (!procesoActivo("mails")) return;
  sincronizarMailsProgramados().catch((err) =>
    console.error("[mails programados] error en la sincronización:", err),
  );
});

// Métricas de red (teoría de grafos) para el panel de admin. 10:45 UTC
// (07:45 Mendoza), un rato después del recálculo de informes para no
// solaparse con él en una VM de 1 CPU: la red ya tiene el boletín del día.
// Al arrancar solo se calculan si nunca se calcularon.
calcularMetricasRedSiFaltan().catch((err) => console.error("[red] error en el cálculo inicial:", err));
cron.schedule("45 10 * * *", () => {
  if (!procesoActivo("red")) return console.log("[red] recálculo diario pausado desde el panel");
  recalcularMetricasRed().catch((err) => console.error("[red] error en el recálculo diario:", err));
});

// Uso anónimo (migración 058): se conserva 12 meses.
cron.schedule("20 4 * * *", () => {
  limpiarUsoAntiguo().catch((err) => console.error("[uso] error en la limpieza diaria:", err));
  limpiarUsoMcpAntiguo().catch((err) => console.error("[mcp] error en la limpieza diaria:", err));
});

const port = Number(process.env.PORT ?? 5000);
app.listen(port, () => {
  console.log(`PostGraphile escuchando en http://localhost:${port}/graphiql`);
});
