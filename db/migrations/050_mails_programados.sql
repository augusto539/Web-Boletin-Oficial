-- Mails programados desde el tab "E-mail" del panel de admin. El envío lo
-- hace Resend (scheduledAt), no nosotros: esta tabla es el registro para
-- listarlos, cancelarlos y enterarnos si alguno falló (ver
-- backend/src/mailsProgramados.ts). Solo la usa el admin vía boletin_auth.
CREATE TABLE mails_programados (
    id BIGSERIAL PRIMARY KEY,
    destinatario TEXT NOT NULL,
    asunto TEXT NOT NULL,
    cuerpo TEXT NOT NULL,
    enviar_el TIMESTAMPTZ NOT NULL,
    -- ID del mail en Resend: con él se cancela y se consulta el estado.
    resend_id TEXT,
    estado TEXT NOT NULL DEFAULT 'programado'
        CHECK (estado IN ('programado', 'enviado', 'cancelado', 'error')),
    -- Motivo del error, si lo hubo.
    detalle TEXT,
    -- Se pone en true recién cuando el aviso de fallo salió de verdad, así
    -- un aviso que no pudo mandarse se reintenta en la corrida siguiente.
    aviso_error_enviado BOOLEAN NOT NULL DEFAULT false,
    creado_por BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
    creado_el TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_el TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX mails_programados_estado_enviar_el_idx ON mails_programados (estado, enviar_el);

COMMENT ON TABLE mails_programados IS E'@omit\nMails programados desde el panel de admin. No exponer en la API pública.';

GRANT SELECT, INSERT, UPDATE ON mails_programados TO boletin_auth;
GRANT USAGE ON SEQUENCE mails_programados_id_seq TO boletin_auth;

REVOKE ALL ON mails_programados FROM boletin_api;
REVOKE ALL ON mails_programados_id_seq FROM boletin_api;
