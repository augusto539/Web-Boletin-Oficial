-- Registro de cada vez que el admin oculta o desoculta una persona o sociedad
-- (habeas data). Hasta ahora solo existía el booleano `oculta`, así que no
-- había forma de saber CUÁNDO se dio de baja algo: lo necesita la serie
-- temporal "datos ocultos" de Estadísticas.
--
-- Es una tabla aparte y no una columna `oculta_desde` en sociedades /
-- personas_fisicas porque esas tablas son del pipeline (dueño del schema de
-- datos); la web solo agrega lo suyo. De paso queda el historial completo
-- (ocultar → desocultar → ocultar) y quién lo hizo.
--
-- La escribe backend/src/admin.ts (PATCH .../oculta), solo cuando el valor
-- realmente cambia. Las bajas anteriores a esta migración se cargan a mano
-- con su fecha real (nota = 'carga manual').
CREATE TABLE registro_ocultamientos (
    id BIGSERIAL PRIMARY KEY,
    tipo TEXT NOT NULL CHECK (tipo IN ('persona', 'sociedad')),
    entidad_id BIGINT NOT NULL,
    -- true = se ocultó, false = se volvió a mostrar.
    oculta BOOLEAN NOT NULL,
    fecha TIMESTAMPTZ NOT NULL DEFAULT now(),
    usuario_id BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
    nota TEXT
);

CREATE INDEX registro_ocultamientos_entidad_idx
    ON registro_ocultamientos (tipo, entidad_id, fecha DESC);

COMMENT ON TABLE registro_ocultamientos IS E'@omit\nHistorial de ocultamientos (habeas data). Solo admin.';

GRANT SELECT, INSERT ON registro_ocultamientos TO boletin_auth;
GRANT USAGE ON SEQUENCE registro_ocultamientos_id_seq TO boletin_auth;

REVOKE ALL ON registro_ocultamientos FROM boletin_api;
REVOKE ALL ON registro_ocultamientos_id_seq FROM boletin_api;
