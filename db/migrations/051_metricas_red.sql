-- Métricas de teoría de grafos sobre la red de personas y sociedades. Las
-- calcula el backend una vez por noche (y a demanda desde el panel de admin)
-- y las guarda acá: ver backend/src/redMetricas.ts (cálculo) y
-- backend/src/redMetricasDb.ts (carga y guardado).
--
-- Solo se calculan sobre entidades visibles (oculta = false). Si una entidad
-- se oculta entre dos cálculos, su fila queda hasta el próximo: por eso toda
-- lectura debe filtrar las ocultas con JOIN a sociedades / personas_fisicas.

-- Una fila por nodo de la red (persona o sociedad con al menos un vínculo).
-- Se reemplaza entera en cada cálculo.
CREATE TABLE red_metricas_nodo (
    tipo TEXT NOT NULL CHECK (tipo IN ('persona', 'sociedad')),
    entidad_id BIGINT NOT NULL,
    grado INTEGER NOT NULL,
    -- 0 = la componente más grande ("isla gigante").
    componente INTEGER NOT NULL,
    tamano_componente INTEGER NOT NULL,
    pagerank DOUBLE PRECISION NOT NULL,
    -- Betweenness normalizada (0..1).
    intermediacion DOUBLE PRECISION NOT NULL,
    kcore INTEGER NOT NULL,
    comunidad INTEGER NOT NULL,
    PRIMARY KEY (tipo, entidad_id)
);

CREATE INDEX red_metricas_nodo_grado_idx ON red_metricas_nodo (tipo, grado DESC);
CREATE INDEX red_metricas_nodo_intermediacion_idx ON red_metricas_nodo (tipo, intermediacion DESC);
CREATE INDEX red_metricas_nodo_pagerank_idx ON red_metricas_nodo (tipo, pagerank DESC);

-- Historial de métricas globales: una fila por cálculo, para poder ver cómo
-- evoluciona la red. `datos` es el objeto MetricasGlobales de redMetricas.ts.
CREATE TABLE red_metricas_globales (
    id BIGSERIAL PRIMARY KEY,
    calculado_el TIMESTAMPTZ NOT NULL DEFAULT now(),
    datos JSONB NOT NULL,
    duracion_ms INTEGER NOT NULL
);

CREATE INDEX red_metricas_globales_calculado_el_idx ON red_metricas_globales (calculado_el DESC);

COMMENT ON TABLE red_metricas_nodo IS E'@omit\nMétricas de red por nodo. Por ahora solo para el panel de admin; no exponer en la API pública.';
COMMENT ON TABLE red_metricas_globales IS E'@omit\nHistorial de métricas globales de la red. Solo para el panel de admin.';

GRANT SELECT, INSERT, DELETE ON red_metricas_nodo TO boletin_auth;
GRANT SELECT, INSERT ON red_metricas_globales TO boletin_auth;
GRANT USAGE ON SEQUENCE red_metricas_globales_id_seq TO boletin_auth;

REVOKE ALL ON red_metricas_nodo FROM boletin_api;
REVOKE ALL ON red_metricas_globales FROM boletin_api;
REVOKE ALL ON red_metricas_globales_id_seq FROM boletin_api;
