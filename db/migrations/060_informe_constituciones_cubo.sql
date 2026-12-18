-- "Cubo" de constituciones: cuántas sociedades se constituyeron por año,
-- mes, departamento, tipo societario y actividad principal, todo cruzado.
-- Lo usan la herramienta estadisticas_constituciones del MCP (mcp.ts) y la
-- sección "Departamento × tipo societario" de los anuarios. Ver
-- docs/plan_mcp_cruces_y_recientes.md.
--
-- Mismo criterio de "constituida en el año X" que el resto de los informes
-- (SQL_CONSTITUCIONES en constituciones.ts): la suma por año da igual que
-- informe_anuario.sociedades_constituidas, porque acá las dimensiones que
-- faltan quedan en NULL en vez de descartar la sociedad.
--
-- Precalculada (recalcularInformes(), una vez por día) porque cruzar en el
-- momento cuesta ~250 ms en la VM y el MCP es público; sobre esta tabla, ~1 ms.
-- Sin clave primaria: las dimensiones admiten NULL. Se reemplaza entera en
-- una transacción en cada recálculo.
CREATE TABLE informe_constituciones_cubo (
    anio integer NOT NULL,
    mes integer NOT NULL CHECK (mes BETWEEN 1 AND 12),
    departamento_id integer REFERENCES departamentos (id),  -- NULL: sin domicilio
    -- Sin FK en tipo y actividad: son catálogos del pipeline y una FK desde
    -- una tabla derivada le podría trabar una recarga. Se recalcula a diario.
    tipo_sociedad_id integer,                                -- NULL: sin tipo
    grupo_clae varchar(3),                                   -- grupos_clae.codigo; NULL: sin actividad (sa.orden = 1)
    cantidad integer NOT NULL CHECK (cantidad > 0)
);

CREATE INDEX informe_constituciones_cubo_anio_idx ON informe_constituciones_cubo (anio);

COMMENT ON TABLE informe_constituciones_cubo IS
    E'@omit\nConstituciones por año, mes, departamento, tipo y actividad (ver mcp.ts).';

GRANT SELECT, INSERT, DELETE ON informe_constituciones_cubo TO boletin_auth;
GRANT SELECT ON informe_constituciones_cubo TO boletin_api;
