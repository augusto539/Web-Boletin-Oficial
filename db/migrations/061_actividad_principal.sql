-- Una sola actividad principal por sociedad.
--
-- sociedad_actividades (la carga el pipeline desde el padrón de ARCA) tiene
-- más de una fila con orden = 1 en ~1.075 sociedades: ARCA conserva el orden
-- de una actividad dada de baja (estado 'BD') junto a la activa ('AC').
-- Todas las consultas que hacían JOIN ... AND sa.orden = 1 contaban esas
-- sociedades dos o más veces (ranking de actividades del anuario, directorio
-- por actividad, informes de pandemia y red).
--
-- Criterio (el mismo que ya usaba el panel de admin): la actividad activa
-- de menor orden; si no hay ninguna activa, la de menor orden; si empatan
-- (49 sociedades tienen dos activas con orden 1), la primera cargada. Es una
-- vista, así que sigue sola a cada recarga del pipeline.
CREATE VIEW sociedad_actividad_principal AS
SELECT DISTINCT ON (sociedad_id) sociedad_id, clae_codigo, clae_grupo, estado, orden
FROM sociedad_actividades
ORDER BY sociedad_id, (estado = 'AC') DESC NULLS LAST, orden ASC NULLS LAST, id;

COMMENT ON VIEW sociedad_actividad_principal IS
    E'@omit\nActividad principal única por sociedad (ver migración 061).';

GRANT SELECT ON sociedad_actividad_principal TO boletin_api, boletin_auth;
