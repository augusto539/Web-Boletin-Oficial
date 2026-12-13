-- Carga manual de las bajas (habeas data) hechas antes de que existiera
-- registro_ocultamientos (052). Fecha = cuando llegó el pedido por mail
-- (hora de Mendoza); la baja se hizo ese mismo día o el siguiente.
-- Los pedidos están en el correo de privacidad, etiqueta "INGcome/Baja de
-- datos". Acá van solo los ids: los nombres no se guardan en el repo.
--
-- Solo inserta si la entidad está oculta HOY y todavía no tiene registro:
-- en una base de desarrollo (copia sin las bajas) no hace nada, y correrla
-- dos veces no duplica.
INSERT INTO registro_ocultamientos (tipo, entidad_id, oculta, fecha, nota)
SELECT b.tipo, b.entidad_id, true, b.fecha::timestamptz, 'carga manual: fecha del pedido por mail'
  FROM (VALUES
    -- Pedido del 04/11/2026: la sociedad y sus tres titulares.
    ('sociedad', 20057, '2026-11-04 05:54-03'),
    ('persona',  36298, '2026-11-04 05:54-03'),
    ('persona',  36299, '2026-11-04 05:54-03'),
    ('persona',  36300, '2026-11-04 05:54-03'),
    -- Pedido del 08/11/2026 (solo la persona; la sociedad sigue visible).
    ('persona',  29967, '2026-11-08 03:21-03'),
    -- Pedido del 21/11/2026 (solo la persona).
    ('persona',   9344, '2026-11-21 17:36-03'),
    -- Pedido del 30/11/2026 (solo la persona).
    ('persona',  27405, '2026-11-30 16:48-03')
  ) AS b (tipo, entidad_id, fecha)
 WHERE CASE b.tipo
         WHEN 'persona'  THEN EXISTS (SELECT 1 FROM personas_fisicas p WHERE p.id = b.entidad_id AND p.oculta)
         WHEN 'sociedad' THEN EXISTS (SELECT 1 FROM sociedades s WHERE s.id = b.entidad_id AND s.oculta)
       END
   AND NOT EXISTS (
         SELECT 1 FROM registro_ocultamientos r
          WHERE r.tipo = b.tipo AND r.entidad_id = b.entidad_id
       );
