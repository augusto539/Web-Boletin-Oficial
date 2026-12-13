-- El recálculo de informes (backend/src/informes.ts) ahora borra las filas que
-- el cálculo ya no produce (un rubro que quedó en 0 en un año, una sociedad
-- que pasó a oculta, el cambio al criterio único de constituciones.ts). Antes
-- solo hacía upsert, así que esas filas quedaban con su número viejo.
GRANT DELETE ON
  informe_departamentos_activos,
  informe_departamento_por_anio,
  informe_anuario,
  informe_anuario_mes,
  informe_anuario_tipo_sociedad,
  informe_anuario_actividad
TO boletin_auth;
