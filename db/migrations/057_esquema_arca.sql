-- Esquema privado "arca": foto actual + diario de cambios de los padrones
-- públicos de ARCA (condición tributaria) y del Registro Nacional de
-- Sociedades, que carga el job semanal (repo job-diario-boletin-oficial,
-- módulo arca_semanal/). Plan completo: "Info Boletin Oficial/
-- PLAN_job_semanal_ARCA.md", §4.
--
-- PRIVADO POR CONSTRUCCIÓN (nada de esto se publica por ahora):
--   1. PostGraphile solo inspecciona el esquema "public"
--      (backend/src/server.ts: postgraphile(DATABASE_URL_API, "public", ...)).
--   2. Ni boletin_api ni boletin_auth reciben ningún permiso acá. El
--      ALTER DEFAULT PRIVILEGES de 007_rls.sql es "IN SCHEMA public", así que
--      no alcanza a las tablas de este esquema.
-- Solo boletin_admin (dueño, el rol del job) lee y escribe.
--
-- Principios (§4.1 del plan):
--   - Se guardan los códigos TAL COMO VIENEN (AC, NI, S, N, vacío); se
--     traducen en consultas/vistas, nunca al guardar.
--   - "ausencia" no es "baja": la fila queda con presente=false y los
--     últimos valores conocidos.
--   - arca.cambios solo recibe INSERT; cada evento lleva la ventana
--     (ventana_desde, ventana_hasta] entre dos observaciones.
--   - public.sociedades NO se toca: el cruce es por CUIT en las consultas.

CREATE SCHEMA IF NOT EXISTS arca;
REVOKE ALL ON SCHEMA arca FROM PUBLIC;
COMMENT ON SCHEMA arca IS
    'Padrones ARCA y Registro Nacional de Sociedades (job semanal). PRIVADO: sin GRANT a boletin_api/boletin_auth; PostGraphile no lo inspecciona.';

-- ── Corridas ───────────────────────────────────────────────────────────────
-- Una fila por fuente por corrida. Además de auditoría, guarda el estado que
-- necesita la corrida siguiente: ETag / last_modified para saber si hay
-- archivo nuevo, filas_validas para el control de volumen y fecha_archivo
-- para armar las ventanas.
CREATE TABLE arca.corridas (
    id            serial PRIMARY KEY,
    fuente        text NOT NULL CHECK (fuente IN ('afip', 'registro_nacional')),
    tipo          text NOT NULL DEFAULT 'semanal'
                    CHECK (tipo IN ('semanal', 'linea_base', 'historica', 'manual')),
    estado        text NOT NULL
                    CHECK (estado IN ('en_curso', 'ok', 'sin_cambios', 'abortada', 'error')),
    iniciada_en   timestamptz NOT NULL DEFAULT now(),
    terminada_en  timestamptz,
    fecha_archivo date,           -- fecha interna del archivo (ej. 20261212 en el nombre del .tmp)
    url           text,
    archivo       text,           -- nombre del miembro dentro del zip
    etag          text,
    last_modified timestamptz,
    bytes         bigint,
    sha256        text,
    filas_leidas  int,
    filas_validas int,
    altas         int,
    ausencias     int,
    reapariciones int,
    cambios       int,
    motivo        text,           -- por qué abortó, falló o no hubo cambios
    duracion_seg  numeric(10,1),
    rss_pico_mb   int
);
CREATE INDEX corridas_fuente_estado_idx ON arca.corridas (fuente, estado, id DESC);

-- ── Foto actual: padrón de ARCA, personas jurídicas de todo el país ───────
CREATE TABLE arca.padron_pj (
    cuit           bigint PRIMARY KEY,
    ganancias      varchar(2) NOT NULL DEFAULT '',   -- AC NI EX NC
    iva            varchar(2) NOT NULL DEFAULT '',   -- AC NI EX NA XN AN
    empleador      varchar(1) NOT NULL DEFAULT '',   -- S N (o vacío)
    presente       boolean NOT NULL DEFAULT true,
    visto_desde    date NOT NULL,                    -- primera observación (la historia puede adelantarla)
    ausente_desde  date,
    actualizado_en date NOT NULL
);

-- ── Foto actual: Registro Nacional de Sociedades, Mendoza ──────────────────
-- Una sociedad entra si tiene domicilio fiscal o legal en Mendoza. Si después
-- se muda, NO se borra: queda con en_mendoza=false (y un evento "mudanza"),
-- y se la sigue mirando por si vuelve.
CREATE TABLE arca.rn_sociedades (
    cuit                   bigint PRIMARY KEY,
    razon_social           text,
    razon_social_norm      text,      -- misma normalización que sociedades.nombre_normalizado (038)
    tipo_societario        text,
    fecha_contrato_social  date,
    dom_fiscal_provincia   text,
    dom_fiscal_localidad   text,
    dom_fiscal_estado      text,
    dom_legal_provincia    text,
    dom_legal_localidad    text,
    fecha_actualizacion_rn timestamp, -- la que trae el propio registro
    en_mendoza             boolean NOT NULL DEFAULT true,
    presente               boolean NOT NULL DEFAULT true,
    visto_desde            date NOT NULL,
    ausente_desde          date,
    actualizado_en         date NOT NULL
);
CREATE INDEX rn_sociedades_norm_idx ON arca.rn_sociedades (razon_social_norm);

CREATE TABLE arca.rn_actividades (
    cuit             bigint   NOT NULL REFERENCES arca.rn_sociedades ON DELETE CASCADE,
    actividad_codigo int      NOT NULL,
    orden            smallint,
    estado           text,            -- AC / BD
    vigencia         text,
    PRIMARY KEY (cuit, actividad_codigo)
);

-- ── Diario de cambios (append-only) ────────────────────────────────────────
-- campo: alta | ausencia | reaparicion
--        afip: ganancias | iva | empleador
--        registro_nacional: razon_social | tipo_societario | mudanza
--          | dom_fiscal_provincia | dom_fiscal_localidad | dom_fiscal_estado
--          | dom_legal_provincia | dom_legal_localidad
--          | actividad_alta | actividad_baja (sale del listado) | actividad_estado (AC↔BD)
--        En los eventos de actividad, valor_* lleva "codigo" o "codigo:estado".
CREATE TABLE arca.cambios (
    id             bigserial PRIMARY KEY,
    corrida_id     int    NOT NULL REFERENCES arca.corridas,
    fuente         text   NOT NULL CHECK (fuente IN ('afip', 'registro_nacional')),
    cuit           bigint NOT NULL,
    campo          text   NOT NULL,
    valor_anterior text,
    valor_nuevo    text,
    ventana_desde  date   NOT NULL,   -- fecha de la observación anterior
    ventana_hasta  date   NOT NULL,   -- fecha de la observación donde se vio el cambio
    CHECK (ventana_desde <= ventana_hasta)
);
CREATE INDEX cambios_cuit_idx ON arca.cambios (cuit);
CREATE INDEX cambios_ventana_campo_idx ON arca.cambios (ventana_hasta, campo);
CREATE INDEX cambios_corrida_idx ON arca.cambios (corrida_id);

-- ── Staging (UNLOGGED: sin WAL; se vacían en cada corrida) ─────────────────
-- Sin índices ni PK: se cargan con COPY y se deduplican en el SQL del diff.
CREATE UNLOGGED TABLE arca.stg_padron_pj (
    cuit      bigint,
    ganancias varchar(2),
    iva       varchar(2),
    empleador varchar(1)
);
CREATE UNLOGGED TABLE arca.stg_rn_sociedades (
    cuit                   bigint,
    razon_social           text,
    razon_social_norm      text,
    tipo_societario        text,
    fecha_contrato_social  date,
    dom_fiscal_provincia   text,
    dom_fiscal_localidad   text,
    dom_fiscal_estado      text,
    dom_legal_provincia    text,
    dom_legal_localidad    text,
    fecha_actualizacion_rn timestamp,
    en_mendoza             boolean
);
CREATE UNLOGGED TABLE arca.stg_rn_actividades (
    cuit             bigint,
    actividad_codigo int,
    orden            smallint,
    estado           text,
    vigencia         text
);

-- ── Vista de análisis interno ──────────────────────────────────────────────
CREATE VIEW arca.v_cambios_sociedades AS
SELECT c.*, s.id AS sociedad_id, s.nombre AS sociedad_nombre
FROM arca.cambios c
JOIN public.sociedades s ON s.cuit = c.cuit::text;

-- Cinturón y tiradores: por si algún día alguien agrega un DEFAULT PRIVILEGES
-- global, que estas tablas sigan cerradas para los roles de la web.
REVOKE ALL ON ALL TABLES    IN SCHEMA arca FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA arca FROM PUBLIC;
