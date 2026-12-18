-- Qué busca y qué descarga la gente, SIN saber quién.
--
-- Son tablas aparte de historial_busquedas / historial_descargas (esas llevan
-- usuario_id y solo existen para usuarios logueados). Acá no hay usuario, IP,
-- navegador ni cookie, y nada permite unir una fila con una persona:
--   * `hora` se redondea a la hora en punto. Con la hora exacta se podría
--     cruzar contra el historial identificado y descubrir quién fue.
--   * Las búsquedas por CUIT guardan solo los 2 primeros dígitos (20/23/24/27
--     = persona, 30/33/34 = empresa): el CUIT de una persona lleva el DNI.
--   * El backend descarta el texto si parece un DNI/CUIT escrito en el cuadro
--     de nombre (ver backend/src/uso.ts).
--   * De las descargas se guarda el id de la ficha, no el nombre: el nombre se
--     busca al armar el reporte, así que una baja (oculta) deja de figurar sola.
--
-- Se conservan 12 meses (limpieza diaria en server.ts). Solo las lee el admin.
CREATE TABLE uso_busquedas (
    id BIGSERIAL PRIMARY KEY,
    hora TIMESTAMPTZ NOT NULL DEFAULT date_trunc('hour', now()),
    tipo TEXT NOT NULL
        CHECK (tipo IN ('sociedad_nombre', 'sociedad_cuit', 'sociedad_avanzada', 'persona_avanzada')),
    termino TEXT,
    resultados INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE uso_descargas (
    id BIGSERIAL PRIMARY KEY,
    hora TIMESTAMPTZ NOT NULL DEFAULT date_trunc('hour', now()),
    tipo TEXT NOT NULL,
    formato TEXT NOT NULL CHECK (formato IN ('pdf', 'excel')),
    -- id de la sociedad/persona; en el anuario, el año; NULL en el resto.
    entidad_id BIGINT
);

CREATE INDEX uso_busquedas_hora_idx ON uso_busquedas (hora);
CREATE INDEX uso_descargas_hora_idx ON uso_descargas (hora);

COMMENT ON TABLE uso_busquedas IS E'@omit\nBúsquedas anónimas (sin usuario). Solo admin.';
COMMENT ON TABLE uso_descargas IS E'@omit\nDescargas anónimas (sin usuario). Solo admin.';

GRANT SELECT, INSERT, DELETE ON uso_busquedas, uso_descargas TO boletin_auth;
GRANT USAGE ON SEQUENCE uso_busquedas_id_seq, uso_descargas_id_seq TO boletin_auth;

REVOKE ALL ON uso_busquedas, uso_descargas FROM boletin_api;
REVOKE ALL ON uso_busquedas_id_seq, uso_descargas_id_seq FROM boletin_api;
