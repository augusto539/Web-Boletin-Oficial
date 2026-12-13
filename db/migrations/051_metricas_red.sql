-- Métricas de teoría de grafos sobre la red de personas y sociedades. Las
-- calcula el backend una vez por noche (y a demanda desde el panel de admin)
-- y las guarda acá: ver backend/src/redMetricas.ts (cálculo) y
-- backend/src/redMetricasDb.ts (carga y guardado).
--
-- Solo se calculan sobre entidades visibles (oculta = false), y ocultar o
-- desocultar desde el admin dispara un recálculo. Aun así, entre el cambio y
-- el fin del recálculo (unos segundos) la fila vieja sigue acá: por eso toda
-- lectura filtra las ocultas con JOIN a sociedades / personas_fisicas.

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
    -- Fracción (0..1) de los nodos del mismo tipo con valor estrictamente
    -- menor. Para las fichas: "más vínculos que el 92 % de las sociedades".
    percentil_grado DOUBLE PRECISION NOT NULL,
    percentil_intermediacion DOUBLE PRECISION NOT NULL,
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

COMMENT ON TABLE red_metricas_nodo IS E'@omit\nMétricas de red por nodo. La API pública las lee solo a través de metricas_red_de_sociedad / metricas_red_de_persona.';
COMMENT ON TABLE red_metricas_globales IS E'@omit\nHistorial de métricas globales de la red. Solo para el panel de admin.';

GRANT SELECT, INSERT, DELETE ON red_metricas_nodo TO boletin_auth;
GRANT SELECT, INSERT ON red_metricas_globales TO boletin_auth;
GRANT USAGE ON SEQUENCE red_metricas_globales_id_seq TO boletin_auth;

REVOKE ALL ON red_metricas_globales FROM boletin_api;
REVOKE ALL ON red_metricas_globales_id_seq FROM boletin_api;

-- ── Lectura pública para las fichas ─────────────────────────────────────
-- Solo lo que muestra el bloque "Posición en la red" de cada ficha: nada de
-- comunidades, PageRank ni rankings. SECURITY INVOKER (el default): el JOIN
-- a sociedades / personas_fisicas pasa por la RLS de quien llama, así que
-- para boletin_api una entidad oculta no devuelve fila aunque sus métricas
-- todavía no se hayan recalculado.
CREATE FUNCTION metricas_red_de_sociedad(sociedad_id bigint)
RETURNS TABLE(grado integer, tamano_componente integer, en_isla_gigante boolean,
              percentil_grado double precision, percentil_intermediacion double precision)
LANGUAGE sql STABLE AS $$
    SELECT m.grado, m.tamano_componente, m.componente = 0,
           m.percentil_grado, m.percentil_intermediacion
      FROM red_metricas_nodo m
      JOIN sociedades s ON s.id = m.entidad_id
     WHERE m.tipo = 'sociedad' AND m.entidad_id = sociedad_id;
$$;

CREATE FUNCTION metricas_red_de_persona(persona_id bigint)
RETURNS TABLE(grado integer, tamano_componente integer, en_isla_gigante boolean,
              percentil_grado double precision, percentil_intermediacion double precision)
LANGUAGE sql STABLE AS $$
    SELECT m.grado, m.tamano_componente, m.componente = 0,
           m.percentil_grado, m.percentil_intermediacion
      FROM red_metricas_nodo m
      JOIN personas_fisicas p ON p.id = m.entidad_id
     WHERE m.tipo = 'persona' AND m.entidad_id = persona_id;
$$;

-- La tabla sigue @omit (PostGraphile no la expone); el SELECT es para que
-- las funciones de arriba, que corren como quien llama, puedan leerla.
GRANT SELECT ON red_metricas_nodo TO boletin_api;
GRANT EXECUTE ON FUNCTION metricas_red_de_sociedad(bigint) TO boletin_api, boletin_auth;
GRANT EXECUTE ON FUNCTION metricas_red_de_persona(bigint) TO boletin_api, boletin_auth;
