-- Envíos del mail del Índice mensual (backend/src/mailIndice.ts).
--
-- Una fila por envío, de prueba o real. Sirve para dos cosas: que el admin
-- vea qué edición salió, cuándo y a cuántos; y que una edición no se mande
-- dos veces a la lista por un doble clic (el backend rechaza un segundo envío
-- real del mismo período). No guarda los destinatarios: la lista es
-- leads_informe y la cantidad alcanza para el registro.
CREATE TABLE indice_envios (
    id BIGSERIAL PRIMARY KEY,
    periodo TEXT NOT NULL CHECK (periodo ~ '^\d{4}-\d{2}$'),
    prueba BOOLEAN NOT NULL,
    destinatarios INTEGER NOT NULL,
    fallidos INTEGER NOT NULL DEFAULT 0,
    enviado_por BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
    enviado_el TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Como mucho un envío real por edición.
CREATE UNIQUE INDEX indice_envios_real_unico ON indice_envios (periodo) WHERE NOT prueba;

COMMENT ON TABLE indice_envios IS E'@omit\nEnvíos del mail del Índice mensual (ver migración 064).';

GRANT SELECT, INSERT ON indice_envios TO boletin_auth;
GRANT USAGE ON SEQUENCE indice_envios_id_seq TO boletin_auth;
REVOKE ALL ON indice_envios FROM boletin_api;
