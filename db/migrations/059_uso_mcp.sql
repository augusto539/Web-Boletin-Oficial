-- Uso del servidor MCP (backend/src/mcp.ts, docs/plan_servidor_mcp.md), SIN
-- saber quién: ni IP, ni usuario, ni lo que se buscó (en buscar_persona eso
-- sería un nombre de persona). Solo qué herramienta, cuántos resultados dio,
-- qué familia de cliente la llamó (por User-Agent) y cuánto tardó.
-- `hora` se redondea a la hora en punto, igual que uso_busquedas (058).
-- Se conserva 12 meses (limpieza diaria en server.ts). Solo lo lee el admin.
CREATE TABLE uso_mcp (
    id BIGSERIAL PRIMARY KEY,
    hora TIMESTAMPTZ NOT NULL DEFAULT date_trunc('hour', now()),
    herramienta TEXT NOT NULL,
    resultados INTEGER NOT NULL DEFAULT 0,
    cliente TEXT NOT NULL CHECK (cliente IN ('claude', 'chatgpt', 'otro')),
    duracion_ms INTEGER NOT NULL,
    error BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX uso_mcp_hora_idx ON uso_mcp (hora);

COMMENT ON TABLE uso_mcp IS E'@omit\nUso anónimo del servidor MCP. Solo admin.';

GRANT SELECT, INSERT, DELETE ON uso_mcp TO boletin_auth;
GRANT USAGE ON SEQUENCE uso_mcp_id_seq TO boletin_auth;

REVOKE ALL ON uso_mcp FROM boletin_api;
REVOKE ALL ON uso_mcp_id_seq FROM boletin_api;
