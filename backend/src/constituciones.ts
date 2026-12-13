// Criterio único de "sociedad constituida en el año X", compartido por los
// informes (informes.ts) y el directorio (directorio.ts), para que el anuario
// de un año y el listado de ese año den la misma cifra.
//
//  · Se cuenta cada sociedad UNA vez. Un mismo edicto de constitución suele
//    publicarse más de una vez (republicaciones, fe de erratas): contar actos
//    inflaba los anuarios alrededor de un 10 %.
//  · La fecha es la del contrato (sociedades.fecha_constitucion). Si falta, o
//    es imposible (posterior a hoy: errores de tipeo del edicto como "2201"),
//    se usa la primera publicación del edicto de constitución.
//  · Solo entran sociedades con al menos un acto de constitución publicado y
//    no ocultas (habeas data).

/** Años con anuario: la base arranca con los boletines de 2017. */
export const PRIMER_ANIO_ANUARIO = 2017;

/**
 * Subconsulta con una fila por sociedad constituida: sociedad_id,
 * fecha (la de constitución, según el criterio de arriba), anio, mes y
 * primera_publicacion. Usar como `FROM (${SQL_CONSTITUCIONES}) c`.
 */
export const SQL_CONSTITUCIONES = `
  SELECT
    x.sociedad_id,
    x.fecha,
    extract(year FROM x.fecha)::int AS anio,
    extract(month FROM x.fecha)::int AS mes,
    x.primera_publicacion
  FROM (
    SELECT
      s.id AS sociedad_id,
      min(a.fecha_publicacion) AS primera_publicacion,
      COALESCE(
        CASE WHEN s.fecha_constitucion <= current_date THEN s.fecha_constitucion END,
        min(a.fecha_publicacion)
      ) AS fecha
    FROM sociedades s
    JOIN actos a ON a.sociedad_id = s.id
    JOIN tipos_acto ta ON ta.id = a.tipo_acto_id AND ta.nombre = 'Constitucion'
    WHERE s.oculta = FALSE
    GROUP BY s.id
  ) x
`;
