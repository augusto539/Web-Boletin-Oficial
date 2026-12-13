-- Evolución de las islas de la red societaria (ver backend/src/redEvolucion.ts):
-- foto mensual de la red y la historia de las 10 islas más grandes de hoy.
-- Se calcula junto con las métricas (mismo hilo, mismo recálculo nocturno y
-- al ocultar/desocultar) y se guarda como JSON en la misma fila: son ~1.500
-- valores chicos que solo lee el panel de admin, enteros, de una vez.
ALTER TABLE red_metricas_globales ADD COLUMN evolucion jsonb;

-- Cada recálculo agrega una fila (historial de las métricas globales), pero la
-- evolución pesa ~100 KB: solo la conserva la última fila, el recálculo vacía
-- la de las anteriores (ver redMetricasDb.ts).
GRANT UPDATE (evolucion) ON red_metricas_globales TO boletin_auth;
