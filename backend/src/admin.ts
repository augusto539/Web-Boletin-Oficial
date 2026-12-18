import { type Request, type Response, Router } from "express";
import { asyncHandler } from "./asyncHandler.js";
import { pool } from "./auth.js";
import { cancelarMailProgramado, enviarMailPersonalizado } from "./mail.js";
import { sincronizarMailsProgramados } from "./mailsProgramados.js";
import {
  obtenerMetricasRedAdmin,
  recalcularMetricasRed,
  recalcularMetricasRedEnSegundoPlano,
} from "./redMetricasDb.js";
import { procesarNotificaciones } from "./notificaciones.js";
import { esGranularidad, obtenerEvolucion } from "./evolucion.js";
import { obtenerUsoAdmin } from "./uso.js";

// Todas las rutas de acá abajo ya pasaron por requireAdmin() (ver server.ts),
// así que req.usuario existe y es admin=true.
export const adminRouter = Router();

// Series temporales de Estadísticas (ver evolucion.ts). Sin desde/hasta:
// últimos 3 años hasta hoy.
adminRouter.get(
  "/evolucion",
  asyncHandler(async (req: Request, res: Response) => {
    const g = req.query.granularidad ?? "mes";
    if (!esGranularidad(g)) {
      return res.status(400).json({ error: "Granularidad inválida." });
    }
    const leer = (v: unknown) => (typeof v === "string" ? v : undefined);
    return res.json(await obtenerEvolucion(leer(req.query.desde), leer(req.query.hasta), g));
  }),
);

// Qué busca y descarga la gente, sin saber quién (ver uso.ts). Sin
// desde/hasta: los últimos 30 días.
adminRouter.get(
  "/uso",
  asyncHandler(async (req: Request, res: Response) => {
    const leer = (v: unknown) => (typeof v === "string" ? v : undefined);
    return res.json(await obtenerUsoAdmin(leer(req.query.desde), leer(req.query.hasta)));
  }),
);

// Métricas de teoría de grafos de la red societaria (ver redMetricas.ts).
// Se recalculan cada mañana (cron en server.ts); el botón del panel permite forzarlo.
adminRouter.get(
  "/red",
  asyncHandler(async (_req: Request, res: Response) => {
    return res.json(await obtenerMetricasRedAdmin());
  }),
);

adminRouter.post(
  "/red/recalcular",
  asyncHandler(async (_req: Request, res: Response) => {
    const r = await recalcularMetricasRed();
    return res.json(r);
  }),
);

// Disparo manual del cruce de notificaciones, para no depender del POST del
// job diario ni del cron de respaldo. Sin body mira los boletines de los
// últimos días; con {"boletines": ["12345"]} se acota a esos id_pdf.
adminRouter.post(
  "/notificaciones/procesar",
  asyncHandler(async (req: Request, res: Response) => {
    const boletines: string[] = Array.isArray(req.body?.boletines)
      ? req.body.boletines.map((v: unknown) => String(v)).filter(Boolean)
      : [];
    const resultado = await procesarNotificaciones(boletines);
    return res.json(resultado);
  }),
);

// La ejecución manual de los procesos automáticos (job diario, informes,
// etc.) está en procesos.ts.

adminRouter.get(
  "/estadisticas",
  asyncHandler(async (_req: Request, res: Response) => {
    const { rows } = await pool().query<{
      sociedades: string;
      personas: string;
      relaciones: string;
      sociedades_baja: string;
      personas_baja: string;
      boletines_extraidos: string;
      emails_en_base: string;
      usuarios: string;
      leads: string;
      cuentas_eliminadas: string;
      cuentas_eliminadas_30d: string;
      busquedas: string;
      descargas: string;
      notificaciones_activas: string;
      carga_fecha: string | null;
      carga_sociedades_nuevas: string;
      carga_personas_nuevas: string;
      carga_sociedades_actualizadas: string;
      carga_personas_actualizadas: string;
    }>(`
    -- procesar_boletin() (cargar_incremental.py) carga cada boletín en una
    -- sola transacción -- Postgres fija now()/CURRENT_TIMESTAMP al inicio de
    -- la transacción, así que TODAS las filas creadas al cargar un boletín
    -- (sociedades, personas_fisicas, actos) comparten el MISMO created_at
    -- exacto. Eso permite distinguir "sociedad/persona nueva" (created_at =
    -- el de la transacción del último boletín) de "sociedad/persona ya
    -- existente que recibió un acto/vínculo nuevo" (tocada por el último
    -- boletín, pero con created_at de una carga anterior) sin heurísticas
    -- de fecha.
    WITH ultimo_boletin AS (
      SELECT id, fecha, created_at FROM boletines ORDER BY id DESC LIMIT 1
    ),
    sociedades_tocadas_ultimo AS (
      SELECT DISTINCT a.sociedad_id
      FROM actos a
      JOIN ultimo_boletin ub ON ub.id = a.boletin_id
    ),
    -- Persona tocada por el último boletín: entra en un vínculo nuevo
    -- (socio, autoridad, apoderado) o interviene como escribano de alguno
    -- de sus actos -- mismo criterio que buscarCoincidencias() en
    -- notificaciones.ts.
    personas_tocadas_ultimo AS (
      SELECT v.persona_id AS persona_id
        FROM vinculos v
        JOIN actos a ON a.id = v.acto_alta_id
        JOIN ultimo_boletin ub ON ub.id = a.boletin_id
       WHERE v.persona_id IS NOT NULL
       UNION
      SELECT a.escribano_id
        FROM actos a
        JOIN ultimo_boletin ub ON ub.id = a.boletin_id
       WHERE a.escribano_id IS NOT NULL
    )
    SELECT
      (SELECT count(*) FROM sociedades) AS sociedades,
      (SELECT count(*) FROM personas_fisicas) AS personas,
      (SELECT count(*) FROM vinculos) AS relaciones,
      (SELECT count(*) FROM sociedades WHERE oculta) AS sociedades_baja,
      (SELECT count(*) FROM personas_fisicas WHERE oculta) AS personas_baja,
      (SELECT count(*) FROM boletines) AS boletines_extraidos,
      (SELECT count(*) FROM sociedades WHERE domicilio_electronico IS NOT NULL AND domicilio_electronico <> '')
        + (SELECT count(*) FROM personas_fisicas WHERE domicilio_electronico IS NOT NULL AND domicilio_electronico <> '')
        AS emails_en_base,
      (SELECT count(*) FROM usuarios) AS usuarios,
      (SELECT count(*) FROM leads_informe) AS leads,
      (SELECT count(*) FROM cuentas_eliminadas) AS cuentas_eliminadas,
      (SELECT count(*) FROM cuentas_eliminadas WHERE eliminada_el > now() - interval '30 days') AS cuentas_eliminadas_30d,
      (SELECT count(*) FROM historial_busquedas) AS busquedas,
      (SELECT count(*) FROM historial_descargas) AS descargas,
      (SELECT count(*) FROM suscripciones_notificacion WHERE activa) AS notificaciones_activas,
      (SELECT fecha::text FROM ultimo_boletin) AS carga_fecha,
      (SELECT count(*) FROM sociedades s JOIN ultimo_boletin ub ON s.created_at = ub.created_at) AS carga_sociedades_nuevas,
      (SELECT count(*) FROM personas_fisicas p JOIN ultimo_boletin ub ON p.created_at = ub.created_at) AS carga_personas_nuevas,
      (
        SELECT count(*) FROM sociedades_tocadas_ultimo stu
        JOIN sociedades s ON s.id = stu.sociedad_id
        JOIN ultimo_boletin ub ON s.created_at <> ub.created_at
      ) AS carga_sociedades_actualizadas,
      (
        SELECT count(*) FROM personas_tocadas_ultimo ptu
        JOIN personas_fisicas p ON p.id = ptu.persona_id
        JOIN ultimo_boletin ub ON p.created_at <> ub.created_at
      ) AS carga_personas_actualizadas
  `);
    const r = rows[0];

    return res.json({
      baseDeDatos: {
        sociedades: Number(r.sociedades),
        personas: Number(r.personas),
        relaciones: Number(r.relaciones),
        sociedadesOcultas: Number(r.sociedades_baja),
        personasOcultas: Number(r.personas_baja),
        boletinesExtraidos: Number(r.boletines_extraidos),
        emailsEnBase: Number(r.emails_en_base),
      },
      usuarios: {
        registrados: Number(r.usuarios),
        leads: Number(r.leads),
        cuentasEliminadas: Number(r.cuentas_eliminadas),
        cuentasEliminadas30d: Number(r.cuentas_eliminadas_30d),
        busquedas: Number(r.busquedas),
        descargas: Number(r.descargas),
        notificacionesActivas: Number(r.notificaciones_activas),
      },
      ultimosDatosCargados: {
        fecha: r.carga_fecha,
        sociedadesNuevas: Number(r.carga_sociedades_nuevas),
        personasNuevas: Number(r.carga_personas_nuevas),
        sociedadesActualizadas: Number(r.carga_sociedades_actualizadas),
        personasActualizadas: Number(r.carga_personas_actualizadas),
      },
    });
  }),
);

// Suma gasto_extraccion_ia.costo_usd (estimado propio, calculado por
// extraer_sociedades.py con el pricing de Haiku -- ver run_diario.py
// _registrar_gasto_ia) desde `desde` hasta ahora. Reemplaza a la Usage &
// Cost Admin API de Anthropic: esa requiere una Admin API key, que solo
// existe para cuentas tipo Organización (no disponible para la cuenta
// individual de este proyecto).
// Filas de ajuste manual (gasto previo a la tabla, sin fecha real).
const ES_AJUSTE = "(llamadas = 0 AND nota IS NOT NULL)";

async function gastoEstimadoUSD(desde: Date): Promise<number> {
  const { rows } = await pool().query<{ total: string | null }>(
    "SELECT sum(costo_usd)::text AS total FROM gasto_extraccion_ia WHERE corrida_en >= $1",
    [desde],
  );
  return Number(rows[0].total ?? 0);
}

adminRouter.get(
  "/gasto-anthropic",
  asyncHandler(async (_req: Request, res: Response) => {
    const ahora = new Date();
    const inicioHoy = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate()));
    const hace30Dias = new Date(ahora.getTime() - 30 * 24 * 60 * 60 * 1000);
    const desdeSiempre = new Date(0);

    const [total, ultimos30Dias, hoy] = await Promise.all([
      gastoEstimadoUSD(desdeSiempre),
      gastoEstimadoUSD(hace30Dias),
      gastoEstimadoUSD(inicioHoy),
    ]);

    // Medias sobre lo medido por corrida (sin ajustes manuales, que no tienen
    // fecha real), desde la primera corrida registrada hasta hoy, contando
    // todos los días corridos (también los que no hubo boletín). Mes = 30,44
    // días, así el mes en curso a medias no tira la media para abajo.
    const { rows } = await pool().query<{ medido: string | null; dias: string | null }>(
      `SELECT sum(costo_usd)::text AS medido,
              (current_date - min(corrida_en)::date + 1)::text AS dias
         FROM gasto_extraccion_ia
        WHERE NOT ${ES_AJUSTE}`,
    );
    const medido = Number(rows[0].medido ?? 0);
    const dias = Number(rows[0].dias ?? 0);
    const mediaDiaria = dias > 0 ? medido / dias : 0;
    const mediaMensual = mediaDiaria * 30.44;

    return res.json({ total, ultimos30Dias, hoy, mediaDiaria, mediaMensual, diasMedidos: dias });
  }),
);

// Serie temporal del gasto estimado (tarjeta "Gasto API" del panel):
// rango = últimos 30 días, último año o todo; granularidad = día, mes o año.
// Períodos en hora Mendoza, con los vacíos en 0 (días sin corrida).
// Las filas de ajuste manual (llamadas = 0 con nota, p. ej. el acumulado
// previo a la tabla fechado el 01/01/2026) quedan fuera: no son gasto de
// ese período y aplastarían el gráfico. Se devuelven aparte en `ajustes`.
const RANGOS_GASTO = { mes: "30 days", anio: "1 year", todo: null } as const;
const GRANULARIDADES_GASTO = { dia: "day", mes: "month", anio: "year" } as const;

adminRouter.get(
  "/gasto-anthropic/serie",
  asyncHandler(async (req: Request, res: Response) => {
    const rango = String(req.query.rango ?? "mes");
    const gran = String(req.query.granularidad ?? "dia");
    if (!(rango in RANGOS_GASTO) || !(gran in GRANULARIDADES_GASTO)) {
      return res.status(400).json({ error: "Rango o granularidad inválidos." });
    }
    const intervalo = RANGOS_GASTO[rango as keyof typeof RANGOS_GASTO];
    const unidad = GRANULARIDADES_GASTO[gran as keyof typeof GRANULARIDADES_GASTO];
    const { rows } = await pool().query<{ periodo: string; costo: string; llamadas: string }>(
      `WITH g AS (
         SELECT corrida_en AT TIME ZONE 'America/Argentina/Mendoza' AS local, costo_usd, llamadas
           FROM gasto_extraccion_ia
          WHERE NOT ${ES_AJUSTE}
       ),
       lim AS (
         SELECT date_trunc($1, COALESCE(
                  (now() AT TIME ZONE 'America/Argentina/Mendoza') - $2::interval,
                  (SELECT min(local) FROM g),
                  now() AT TIME ZONE 'America/Argentina/Mendoza')) AS desde,
                date_trunc($1, now() AT TIME ZONE 'America/Argentina/Mendoza') AS hasta,
                -- Corte exacto del rango: el primer período puede empezar
                -- antes (p. ej. "último mes" agrupado por año arranca el 1/1),
                -- pero solo suma lo que cae dentro del rango.
                COALESCE((now() AT TIME ZONE 'America/Argentina/Mendoza') - $2::interval,
                         '-infinity'::timestamp) AS corte
       ),
       periodos AS (
         SELECT generate_series(lim.desde, lim.hasta, ('1 ' || $1)::interval) AS p FROM lim
       )
       SELECT to_char(periodos.p, 'YYYY-MM-DD') AS periodo,
              COALESCE(sum(g.costo_usd), 0)::text AS costo,
              COALESCE(sum(g.llamadas), 0)::text AS llamadas
         FROM periodos
         CROSS JOIN lim
         LEFT JOIN g ON date_trunc($1, g.local) = periodos.p AND g.local >= lim.corte
        GROUP BY periodos.p
        ORDER BY periodos.p`,
      [unidad, intervalo],
    );
    const ajustes = await pool().query<{ fecha: string; costo: string; nota: string }>(
      // Fecha nominal (UTC): el ajuste se cargó como 01/01/2026 00:00 UTC, que
      // en hora Mendoza todavía es 31/12/2025.
      `SELECT to_char(corrida_en AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS fecha,
              costo_usd::text AS costo, nota
         FROM gasto_extraccion_ia WHERE ${ES_AJUSTE} ORDER BY corrida_en`,
    );
    return res.json({
      rango,
      granularidad: gran,
      puntos: rows.map((r) => ({ periodo: r.periodo, costo: Number(r.costo), llamadas: Number(r.llamadas) })),
      ajustes: ajustes.rows.map((r) => ({ fecha: r.fecha, costo: Number(r.costo), nota: r.nota })),
    });
  }),
);

interface UsuarioAdminRow {
  id: string;
  nombre: string;
  mail: string;
  plan: string;
  admin: boolean;
  creado_el: string;
}

function usuarioAdminJson(u: UsuarioAdminRow) {
  return { id: u.id, nombre: u.nombre, mail: u.mail, plan: u.plan, admin: u.admin, creadoEl: u.creado_el };
}

adminRouter.get(
  "/usuarios",
  asyncHandler(async (req: Request, res: Response) => {
    const limite = Math.min(Number(req.query.limit) || 100, 500);
    const offset = Number(req.query.offset) || 0;

    const [{ rows: totalRows }, { rows }] = await Promise.all([
      pool().query<{ count: string }>("SELECT count(*) FROM usuarios"),
      pool().query<UsuarioAdminRow>(
        "SELECT id, nombre, mail, plan, admin, creado_el FROM usuarios ORDER BY creado_el DESC LIMIT $1 OFFSET $2",
        [limite, offset],
      ),
    ]);

    return res.json({
      total: Number(totalRows[0].count),
      usuarios: rows.map(usuarioAdminJson),
    });
  }),
);

adminRouter.get(
  "/usuarios/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const { rows } = await pool().query<UsuarioAdminRow>(
      "SELECT id, nombre, mail, plan, admin, creado_el FROM usuarios WHERE id = $1",
      [req.params.id],
    );
    const usuario = rows[0];
    if (!usuario) return res.status(404).json({ error: "Usuario no encontrado." });
    return res.json({ usuario: usuarioAdminJson(usuario) });
  }),
);

// Toggle de admin=true/false. Se bloquea la auto-degradación para que un
// admin no pueda quitarse el permiso por error y quedar afuera del panel.
adminRouter.patch(
  "/usuarios/:id/admin",
  asyncHandler(async (req: Request, res: Response) => {
    const nuevoAdmin = req.body?.admin;
    if (typeof nuevoAdmin !== "boolean") {
      return res.status(400).json({ error: "Falta el campo admin (boolean)." });
    }
    if (String(req.usuario?.id) === String(req.params.id) && !nuevoAdmin) {
      return res.status(400).json({ error: "No podés quitarte tu propio permiso de admin." });
    }

    const { rows } = await pool().query<UsuarioAdminRow>(
      "UPDATE usuarios SET admin = $1 WHERE id = $2 RETURNING id, nombre, mail, plan, admin, creado_el",
      [nuevoAdmin, req.params.id],
    );
    const usuario = rows[0];
    if (!usuario) return res.status(404).json({ error: "Usuario no encontrado." });
    return res.json({ usuario: usuarioAdminJson(usuario) });
  }),
);

adminRouter.get(
  "/usuarios/:id/historial",
  asyncHandler(async (req: Request, res: Response) => {
    const limite = Math.min(Number(req.query.limit) || 100, 500);
    const offset = Number(req.query.offset) || 0;
    const usuarioId = req.params.id;

    const [{ rows: totalRows }, { rows }] = await Promise.all([
      pool().query<{ count: string }>("SELECT count(*) FROM historial_busquedas WHERE usuario_id = $1", [
        usuarioId,
      ]),
      pool().query<{ id: string; tipo: string; termino: string | null; resultados: number; creado_el: string }>(
        `SELECT id, tipo, termino, resultados, creado_el FROM historial_busquedas
       WHERE usuario_id = $1 ORDER BY creado_el DESC LIMIT $2 OFFSET $3`,
        [usuarioId, limite, offset],
      ),
    ]);

    return res.json({
      total: Number(totalRows[0].count),
      historial: rows.map((h) => ({
        id: h.id,
        tipo: h.tipo,
        termino: h.termino,
        resultados: h.resultados,
        creadoEl: h.creado_el,
      })),
    });
  }),
);

adminRouter.get(
  "/usuarios/:id/historial-descargas",
  asyncHandler(async (req: Request, res: Response) => {
    const limite = Math.min(Number(req.query.limit) || 100, 500);
    const offset = Number(req.query.offset) || 0;
    const usuarioId = req.params.id;

    const [{ rows: totalRows }, { rows }] = await Promise.all([
      pool().query<{ count: string }>("SELECT count(*) FROM historial_descargas WHERE usuario_id = $1", [
        usuarioId,
      ]),
      pool().query<{
        id: string;
        tipo: string;
        entidad_nombre: string | null;
        formato: string;
        creado_el: string;
      }>(
        `SELECT id, tipo, entidad_nombre, formato, creado_el FROM historial_descargas
       WHERE usuario_id = $1 ORDER BY creado_el DESC LIMIT $2 OFFSET $3`,
        [usuarioId, limite, offset],
      ),
    ]);

    return res.json({
      total: Number(totalRows[0].count),
      historial: rows.map((h) => ({
        id: h.id,
        tipo: h.tipo,
        entidadNombre: h.entidad_nombre,
        formato: h.formato,
        creadoEl: h.creado_el,
      })),
    });
  }),
);

adminRouter.get(
  "/leads",
  asyncHandler(async (req: Request, res: Response) => {
    const limite = Math.min(Number(req.query.limit) || 100, 500);
    const offset = Number(req.query.offset) || 0;

    const [{ rows: totalRows }, { rows }] = await Promise.all([
      pool().query<{ count: string }>("SELECT count(*) FROM leads_informe"),
      pool().query<{ id: string; mail: string; lista: string; creado_el: string }>(
        "SELECT id, mail, lista, creado_el FROM leads_informe ORDER BY creado_el DESC LIMIT $1 OFFSET $2",
        [limite, offset],
      ),
    ]);

    return res.json({
      total: Number(totalRows[0].count),
      leads: rows.map((l) => ({ id: l.id, mail: l.mail, lista: l.lista, creadoEl: l.creado_el })),
    });
  }),
);

adminRouter.get(
  "/solicitudes-informe",
  asyncHandler(async (req: Request, res: Response) => {
    const limite = Math.min(Number(req.query.limit) || 100, 500);
    const offset = Number(req.query.offset) || 0;

    const [{ rows: totalRows }, { rows }] = await Promise.all([
      pool().query<{ count: string }>("SELECT count(*) FROM solicitudes_informe"),
      pool().query<{ id: string; texto: string; mail: string | null; creado_el: string }>(
        "SELECT id, texto, mail, creado_el FROM solicitudes_informe ORDER BY creado_el DESC LIMIT $1 OFFSET $2",
        [limite, offset],
      ),
    ]);

    return res.json({
      total: Number(totalRows[0].count),
      solicitudes: rows.map((s) => ({
        id: s.id,
        texto: s.texto,
        mail: s.mail,
        creadoEl: s.creado_el,
      })),
    });
  }),
);

// A diferencia de la búsqueda pública (GraphQL vía boletin_api, filtrada por
// RLS a oculta=false), estos dos listados usan boletin_auth para mostrar
// también las sociedades/personas ya ocultas — si no, un admin nunca podría
// encontrarlas de vuelta para desocultarlas. Por lo mismo la barra de
// búsqueda de abajo NO reusa buscar_sociedades()/buscar_personas(): esas
// funciones descartan las ocultas.

interface Busqueda {
  termino: string;
  // Lo tipeado reducido a [A-Z0-9], solo si contiene al menos un dígito — o
  // sea, solo cuando lo buscado puede ser un CUIT/DNI. "Lescano" no dispara
  // la comparación por documento; "30-71561506" sí, y matchea el CUIT
  // guardado como "30715615068" (todos los CUIT de la base son dígitos
  // puros). Las letras se conservan para los ~130 documentos extranjeros
  // alfanuméricos ("F69182487").
  clave: string | null;
}

function leerBusqueda(q: unknown): Busqueda | null {
  if (typeof q !== "string") return null;
  const termino = q.trim().slice(0, 100);
  if (!/[\p{L}\p{N}]/u.test(termino)) return null;
  const clave = termino.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return { termino, clave: /\d/.test(clave) ? clave : null };
}

// Condición SQL "contiene el texto" sobre el nombre (siempre) y sobre las
// columnas de identificación (solo si lo tipeado tiene dígitos). Agrega sus
// parámetros a `params` y devuelve el WHERE listo, o "" si no hay búsqueda.
//
// Nombre: se compara contra nombre_normalizado usando normalizar_nombre()
// (038), que replica la normalización del pipeline -- con upper(unaccent())
// "Viajo Fácil S.A." daría "VIAJO FACIL S.A." y no matchearía el
// "VIAJO FACIL SA" guardado. normalizar_nombre() además convierte en espacio
// todo lo que no sea [A-Z0-9], así que un "%" o "_" tipeado no actúa como
// comodín del LIKE. NULLIF por si la normalización deja la cadena vacía (un
// término de solo símbolos raros): sin él quedaría LIKE '%%' y matchearía
// todo. Usa el índice GIN de trigramas que ya existe sobre nombre_normalizado
// (38 ms medidos sobre 20 mil sociedades).
function whereBusqueda(
  busqueda: Busqueda | null,
  params: unknown[],
  alias: string,
  columnasId: string[],
): string {
  if (!busqueda) return "";
  params.push(busqueda.termino);
  const condiciones = [
    `${alias}.nombre_normalizado LIKE '%' || NULLIF(normalizar_nombre($${params.length}), '') || '%'`,
  ];
  if (busqueda.clave) {
    params.push(busqueda.clave);
    const p = `$${params.length}`;
    for (const col of columnasId) {
      condiciones.push(`upper(${alias}.${col}) LIKE '%' || ${p} || '%'`);
    }
  }
  return `WHERE ${condiciones.join(" OR ")}`;
}

interface SociedadAdminRow {
  id: string;
  nombre: string;
  cuit: string | null;
  fecha_constitucion: string | null;
  domicilio_electronico: string | null;
  oculta: boolean;
  domicilio_completo: string | null;
  clae_grupo_nombre: string | null;
  clae_descripcion: string | null;
  socios: string | null;
}

adminRouter.get(
  "/sociedades",
  asyncHandler(async (req: Request, res: Response) => {
    const limite = Math.min(Number(req.query.limit) || 100, 500);
    const offset = Number(req.query.offset) || 0;
    const params: unknown[] = [];
    const where = whereBusqueda(leerBusqueda(req.query.q), params, "s", ["cuit"]);
    const pLimite = `$${params.length + 1}`;
    const pOffset = `$${params.length + 2}`;

    const [{ rows: totalRows }, { rows }] = await Promise.all([
      pool().query<{ count: string }>(`SELECT count(*) FROM sociedades s ${where}`, params),
      pool().query<SociedadAdminRow>(
        `WITH socios AS (
         SELECT v.sociedad_id,
                string_agg(DISTINCT COALESCE(pf.nombre, sm.nombre, v.nombre_juridico_fallback), ', ') AS nombres
         FROM vinculos v
         LEFT JOIN personas_fisicas pf ON pf.id = v.persona_id
         LEFT JOIN sociedades sm ON sm.id = v.sociedad_miembro_id
         GROUP BY v.sociedad_id
       ),
       -- "orden = 1" no es único por sociedad en los datos reales: la vista
       -- sociedad_actividad_principal (migración 061) deja una sola fila por
       -- sociedad, priorizando la actividad activa (AC) y de menor orden.
       actividad_principal AS (
         SELECT sociedad_id, clae_codigo, clae_grupo FROM sociedad_actividad_principal
       )
       SELECT
         s.id, s.nombre, s.cuit, s.fecha_constitucion::text AS fecha_constitucion, s.domicilio_electronico, s.oculta,
         d.domicilio_completo,
         gc.nombre AS clae_grupo_nombre,
         ac.descripcion AS clae_descripcion,
         soc.nombres AS socios
       FROM sociedades s
       LEFT JOIN domicilios d ON d.id = s.domicilio_id
       LEFT JOIN actividad_principal ap ON ap.sociedad_id = s.id
       LEFT JOIN actividades_clae ac ON ac.codigo = ap.clae_codigo
       LEFT JOIN grupos_clae gc ON gc.codigo = ap.clae_grupo
       LEFT JOIN socios soc ON soc.sociedad_id = s.id
       ${where}
       ORDER BY s.nombre
       LIMIT ${pLimite} OFFSET ${pOffset}`,
        [...params, limite, offset],
      ),
    ]);

    return res.json({
      total: Number(totalRows[0].count),
      sociedades: rows.map((s) => ({
        id: s.id,
        nombre: s.nombre,
        cuit: s.cuit,
        fechaConstitucion: s.fecha_constitucion,
        domicilioElectronico: s.domicilio_electronico,
        oculta: s.oculta,
        domicilioCompleto: s.domicilio_completo,
        claeGrupoNombre: s.clae_grupo_nombre,
        claeDescripcion: s.clae_descripcion,
        socios: s.socios,
      })),
    });
  }),
);

// Oculta o desoculta y, si el valor cambió de verdad, lo anota en
// registro_ocultamientos (migración 052) en la misma sentencia: no puede
// quedar un cambio sin registrar ni un registro sin cambio.
async function cambiarOculta(
  tipo: "persona" | "sociedad",
  id: string | undefined,
  oculta: boolean,
  usuarioId: string | number | null,
): Promise<{ id: string; oculta: boolean }[]> {
  const tabla = tipo === "persona" ? "personas_fisicas" : "sociedades";
  const { rows } = await pool().query<{ id: string; oculta: boolean }>(
    `WITH antes AS (SELECT id, oculta FROM ${tabla} WHERE id = $2),
     cambio AS (
       UPDATE ${tabla} t SET oculta = $1 FROM antes WHERE t.id = antes.id
       RETURNING t.id, t.oculta, antes.oculta AS oculta_antes
     ),
     registro AS (
       INSERT INTO registro_ocultamientos (tipo, entidad_id, oculta, usuario_id)
       SELECT $3, id, oculta, $4 FROM cambio WHERE oculta IS DISTINCT FROM oculta_antes
     )
     SELECT id, oculta FROM cambio`,
    [oculta, id, tipo, usuarioId],
  );
  return rows;
}

adminRouter.patch(
  "/sociedades/:id/oculta",
  asyncHandler(async (req: Request, res: Response) => {
    const oculta = req.body?.oculta;
    if (typeof oculta !== "boolean") {
      return res.status(400).json({ error: "Falta el campo oculta (boolean)." });
    }
    const rows = await cambiarOculta("sociedad", req.params.id, oculta, req.usuario?.id ?? null);
    if (!rows[0]) return res.status(404).json({ error: "Sociedad no encontrada." });
    // Ocultar/desocultar cambia la red: las métricas de los vecinos y los
    // percentiles de todos (ver redMetricasDb.ts).
    recalcularMetricasRedEnSegundoPlano(`sociedad ${rows[0].id} oculta=${rows[0].oculta}`);
    return res.json({ sociedad: rows[0] });
  }),
);

interface PersonaAdminRow {
  id: string;
  nombre: string;
  documento: string | null;
  cuit: string | null;
  profesion: string | null;
  fecha_nacimiento: string | null;
  domicilio_electronico: string | null;
  oculta: boolean;
  domicilio_completo: string | null;
}

adminRouter.get(
  "/personas",
  asyncHandler(async (req: Request, res: Response) => {
    const limite = Math.min(Number(req.query.limit) || 100, 500);
    const offset = Number(req.query.offset) || 0;
    const params: unknown[] = [];
    const where = whereBusqueda(leerBusqueda(req.query.q), params, "p", ["cuit", "documento"]);
    const pLimite = `$${params.length + 1}`;
    const pOffset = `$${params.length + 2}`;

    const [{ rows: totalRows }, { rows }] = await Promise.all([
      pool().query<{ count: string }>(`SELECT count(*) FROM personas_fisicas p ${where}`, params),
      pool().query<PersonaAdminRow>(
        `SELECT
         p.id, p.nombre, p.documento, p.cuit, p.profesion,
         p.fecha_nacimiento::text AS fecha_nacimiento,
         p.domicilio_electronico, p.oculta,
         d.domicilio_completo
       FROM personas_fisicas p
       LEFT JOIN domicilios d ON d.id = p.domicilio_id
       ${where}
       ORDER BY p.nombre
       LIMIT ${pLimite} OFFSET ${pOffset}`,
        [...params, limite, offset],
      ),
    ]);

    return res.json({
      total: Number(totalRows[0].count),
      personas: rows.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        documento: p.documento,
        cuit: p.cuit,
        profesion: p.profesion,
        fechaNacimiento: p.fecha_nacimiento,
        domicilioElectronico: p.domicilio_electronico,
        oculta: p.oculta,
        domicilioCompleto: p.domicilio_completo,
      })),
    });
  }),
);

adminRouter.patch(
  "/personas/:id/oculta",
  asyncHandler(async (req: Request, res: Response) => {
    const oculta = req.body?.oculta;
    if (typeof oculta !== "boolean") {
      return res.status(400).json({ error: "Falta el campo oculta (boolean)." });
    }
    const rows = await cambiarOculta("persona", req.params.id, oculta, req.usuario?.id ?? null);
    if (!rows[0]) return res.status(404).json({ error: "Persona no encontrada." });
    // Ocultar/desocultar cambia la red: las métricas de los vecinos y los
    // percentiles de todos (ver redMetricasDb.ts).
    recalcularMetricasRedEnSegundoPlano(`persona ${rows[0].id} oculta=${rows[0].oculta}`);
    return res.json({ persona: rows[0] });
  }),
);

// Socios jurídicos: sociedades citadas como socias de otras (en el mismo
// acto de constitución/modificación) que el pipeline no pudo resolver a una
// fila propia — quedan en vinculos.nombre_juridico_fallback/
// cuit_juridico_fallback (ver 036_socios_juridicos.sql). Estos dos
// endpoints "promueven" ese fallback a una sociedad real (mínima) y
// repuntan sociedad_miembro_id, con lo que dejan de ser texto suelto y
// pasan a ser nodos reales del grafo y fichas linkeables.

interface SocioJuridicoDetalle {
  vinculoId: number;
  sociedadId: number;
  sociedadNombre: string;
}

interface SocioJuridicoRow {
  clave: string;
  nombre_sugerido: string;
  cuit_sugerido: string | null;
  citas: string;
  detalle: SocioJuridicoDetalle[];
}

adminRouter.get(
  "/socios-juridicos",
  asyncHandler(async (_req: Request, res: Response) => {
    // Agrupa por CUIT (sin puntuación) cuando hay, y si no por nombre
    // normalizado sin puntos finales — así "Dax Energy Holdings S.p.A" y
    // "...S.p.A." (mismo CUIT, distinto texto) caen en el mismo grupo. No
    // es perfecto para el caso de una misma empresa citada a veces con CUIT
    // y a veces sin (quedan en dos grupos separados), pero el POST de abajo
    // resuelve ese caso solo: al vincular el segundo grupo, el dedupe por
    // nombre_normalizado encuentra la sociedad que ya creó el primero.
    const { rows } = await pool().query<SocioJuridicoRow>(`
      WITH fallback AS (
        SELECT
          v.id AS vinculo_id,
          v.sociedad_id,
          s.nombre AS sociedad_nombre,
          v.nombre_juridico_fallback,
          v.cuit_juridico_fallback,
          COALESCE(
            NULLIF(regexp_replace(v.cuit_juridico_fallback, '\\D', '', 'g'), ''),
            normalizar_nombre(v.nombre_juridico_fallback)
          ) AS clave
        FROM vinculos v
        JOIN sociedades s ON s.id = v.sociedad_id
        WHERE v.nombre_juridico_fallback IS NOT NULL
      )
      SELECT
        clave,
        (array_agg(nombre_juridico_fallback ORDER BY length(nombre_juridico_fallback) DESC))[1] AS nombre_sugerido,
        (array_agg(cuit_juridico_fallback) FILTER (WHERE cuit_juridico_fallback IS NOT NULL))[1] AS cuit_sugerido,
        count(*) AS citas,
        json_agg(
          json_build_object('vinculoId', vinculo_id, 'sociedadId', sociedad_id::text, 'sociedadNombre', sociedad_nombre)
          ORDER BY sociedad_nombre
        ) AS detalle
      FROM fallback
      GROUP BY clave
      ORDER BY citas DESC, nombre_sugerido
    `);

    return res.json({
      grupos: rows.map((r) => ({
        clave: r.clave,
        nombreSugerido: r.nombre_sugerido,
        cuitSugerido: r.cuit_sugerido,
        citas: Number(r.citas),
        detalle: r.detalle,
      })),
    });
  }),
);

adminRouter.post(
  "/socios-juridicos/vincular",
  asyncHandler(async (req: Request, res: Response) => {
    const nombre = req.body?.nombre;
    const cuit = req.body?.cuit;
    const vinculoIds = req.body?.vinculoIds;

    if (typeof nombre !== "string" || !nombre.trim()) {
      return res.status(400).json({ error: "Falta el campo nombre." });
    }
    if (!Array.isArray(vinculoIds) || vinculoIds.length === 0 || !vinculoIds.every((id) => Number.isInteger(id))) {
      return res.status(400).json({ error: "Falta vinculoIds (array de números)." });
    }
    const cuitLimpio = typeof cuit === "string" && cuit.trim() ? cuit.trim() : null;

    let sociedadId: number | null = null;

    if (cuitLimpio) {
      const { rows } = await pool().query<{ id: number }>("SELECT id FROM sociedades WHERE cuit = $1 LIMIT 1", [
        cuitLimpio,
      ]);
      sociedadId = rows[0]?.id ?? null;
    }
    if (!sociedadId) {
      const { rows } = await pool().query<{ id: number }>(
        "SELECT id FROM sociedades WHERE nombre_normalizado = normalizar_nombre($1) LIMIT 1",
        [nombre],
      );
      sociedadId = rows[0]?.id ?? null;
    }
    if (!sociedadId) {
      const { rows } = await pool().query<{ id: number }>(
        // $1 va dos veces con contextos de tipo distintos (columna varchar vs.
        // argumento text de normalizar_nombre) -- Postgres no puede unificar
        // un solo tipo para el mismo placeholder en esos dos usos ("inconsistent
        // types deduced for parameter $1", 42P08). Se pasa como dos params
        // separados para evitarlo.
        "INSERT INTO sociedades (nombre, nombre_normalizado, cuit) VALUES ($1, normalizar_nombre($2), $3) RETURNING id",
        [nombre, nombre, cuitLimpio],
      );
      sociedadId = rows[0].id;
    }

    await pool().query(
      `UPDATE vinculos
       SET sociedad_miembro_id = $1, nombre_juridico_fallback = NULL, cuit_juridico_fallback = NULL
       WHERE id = ANY($2)`,
      [sociedadId, vinculoIds],
    );

    return res.json({ sociedadId, nombre });
  }),
);

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Mail suelto disparado a mano desde el tab "E-mail" del panel de admin —
// no ligado a ningún flujo automático, siempre sale desde
// privacidad@ingcome.com.ar (ver enviarMailPersonalizado en mail.ts).
adminRouter.post(
  "/mail/enviar",
  asyncHandler(async (req: Request, res: Response) => {
    const destinatario = req.body?.destinatario;
    const asunto = req.body?.asunto;
    const cuerpo = req.body?.cuerpo;

    if (typeof destinatario !== "string" || !REGEX_EMAIL.test(destinatario.trim())) {
      return res.status(400).json({ error: "Destinatario inválido." });
    }
    if (typeof asunto !== "string" || !asunto.trim()) {
      return res.status(400).json({ error: "Falta el asunto." });
    }
    if (typeof cuerpo !== "string" || !cuerpo.trim()) {
      return res.status(400).json({ error: "Falta el cuerpo del mail." });
    }

    const resultado = await enviarMailPersonalizado(destinatario.trim(), asunto.trim(), cuerpo);
    if (!resultado.ok) {
      return res.status(502).json({ error: resultado.error ?? "Resend rechazó el envío." });
    }
    return res.json({ ok: true });
  }),
);

// Programación de mails: el envío lo hace Resend a la hora indicada (ver
// mailsProgramados.ts). Resend limita qué tan adelante se puede programar; si
// rechaza la fecha, el motivo vuelve tal cual en la respuesta.
const MAX_DIAS_PROGRAMADO = 30;

adminRouter.post(
  "/mail/programar",
  asyncHandler(async (req: Request, res: Response) => {
    const { destinatario, asunto, cuerpo, enviarEl } = req.body ?? {};

    if (typeof destinatario !== "string" || !REGEX_EMAIL.test(destinatario.trim())) {
      return res.status(400).json({ error: "Destinatario inválido." });
    }
    if (typeof asunto !== "string" || !asunto.trim()) {
      return res.status(400).json({ error: "Falta el asunto." });
    }
    if (typeof cuerpo !== "string" || !cuerpo.trim()) {
      return res.status(400).json({ error: "Falta el cuerpo del mail." });
    }
    const fecha = typeof enviarEl === "string" ? new Date(enviarEl) : null;
    if (!fecha || Number.isNaN(fecha.getTime())) {
      return res.status(400).json({ error: "Fecha de envío inválida." });
    }
    const ahora = Date.now();
    if (fecha.getTime() < ahora + 60_000) {
      return res.status(400).json({ error: "La fecha de envío tiene que ser futura." });
    }
    if (fecha.getTime() > ahora + MAX_DIAS_PROGRAMADO * 24 * 3600_000) {
      return res
        .status(400)
        .json({ error: `Solo se puede programar hasta ${MAX_DIAS_PROGRAMADO} días hacia adelante.` });
    }

    const resultado = await enviarMailPersonalizado(destinatario.trim(), asunto.trim(), cuerpo, fecha);
    if (!resultado.ok || !resultado.id) {
      return res.status(502).json({ error: resultado.error ?? "Resend rechazó la programación." });
    }

    try {
      const { rows } = await pool().query<{ id: string }>(
        `INSERT INTO mails_programados (destinatario, asunto, cuerpo, enviar_el, resend_id, creado_por)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [destinatario.trim(), asunto.trim(), cuerpo, fecha, resultado.id, req.usuario?.id ?? null],
      );
      return res.json({ ok: true, id: rows[0].id });
    } catch (err) {
      // Resend ya lo tiene programado pero no quedó registro acá: se cancela
      // para que no salga un mail que el panel no puede mostrar ni cancelar.
      console.error("Error guardando el mail programado, se cancela en Resend:", err);
      await cancelarMailProgramado(resultado.id);
      return res.status(500).json({ error: "No se pudo guardar el mail programado." });
    }
  }),
);

adminRouter.get(
  "/mail/programados",
  asyncHandler(async (_req: Request, res: Response) => {
    // Primero se reconcilia el estado, así la lista nunca muestra como
    // "programado" algo que ya salió o falló.
    await sincronizarMailsProgramados().catch((err) =>
      console.error("[mails programados] error al sincronizar:", err),
    );
    const { rows } = await pool().query(
      `SELECT id, destinatario, asunto, enviar_el AS "enviarEl", estado, detalle
         FROM mails_programados
        ORDER BY (estado = 'programado') DESC, enviar_el DESC
        LIMIT 50`,
    );
    return res.json({ mails: rows });
  }),
);

adminRouter.delete(
  "/mail/programados/:id",
  asyncHandler(async (req: Request, res: Response) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: "ID inválido." });
    const { rows } = await pool().query<{ estado: string; resend_id: string | null }>(
      "SELECT estado, resend_id FROM mails_programados WHERE id = $1",
      [req.params.id],
    );
    if (rows.length === 0) return res.status(404).json({ error: "No existe ese mail." });
    if (rows[0].estado !== "programado") {
      return res.status(409).json({ error: `Ya no se puede cancelar (estado: ${rows[0].estado}).` });
    }
    if (rows[0].resend_id) {
      const r = await cancelarMailProgramado(rows[0].resend_id);
      if (!r.ok) {
        return res.status(502).json({ error: r.error ?? "Resend no pudo cancelarlo (¿ya salió?)." });
      }
    }
    await pool().query(
      "UPDATE mails_programados SET estado = 'cancelado', actualizado_el = now() WHERE id = $1",
      [req.params.id],
    );
    return res.json({ ok: true });
  }),
);
