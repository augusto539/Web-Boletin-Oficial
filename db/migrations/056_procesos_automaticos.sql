-- Interruptores de los procesos automáticos, editables desde el panel de
-- admin (tab Configuración, tabla "Procesos automáticos"; ver
-- backend/src/procesos.ts). true = corre en su horario; false = pausado
-- hasta que se reactive a mano. Se pueden seguir ejecutando a mano igual.
--
-- El job diario NO está acá: corre en el host (systemd), no en este backend,
-- y su pausa es el archivo "pausado" en /opt/job-diario/trigger (ver
-- procesos.ts y el ExecCondition de job-diario.service).
INSERT INTO configuraciones (clave, valor) VALUES
    ('proceso_informes_activo', true),
    ('proceso_notificaciones_activo', true),
    ('proceso_red_activo', true),
    ('proceso_mails_activo', true)
ON CONFLICT (clave) DO NOTHING;
