-- Listas de mails de la landing (docs/plan_mejora_landing.md, fase 2).
--
-- leads_informe guardaba un solo tipo de lead: el mail para la "Radiografía
-- societaria" trimestral. Ahora la landing junta mails para varias cosas, y
-- una persona puede anotarse en más de una:
--   · indice_mensual       el Índice mensual de constituciones (reemplaza a
--                          la Radiografía);
--   · radar_pro            lista de espera del plan pago (filtros y alerta
--                          diaria de sociedades nuevas);
--   · autoridades_vigentes aviso cuando estén las autoridades vigentes y los
--                          cambios posteriores (sección 19.550 del Boletín);
--   · radiografia          los que se anotaron antes de este cambio.
--
-- Sirven para medir demanda antes de construir (por eso son listas y no
-- productos). Mismos permisos que antes: solo boletin_auth inserta y lee.
ALTER TABLE leads_informe
    ADD COLUMN lista TEXT NOT NULL DEFAULT 'radiografia'
        CHECK (lista IN ('radiografia', 'indice_mensual', 'radar_pro', 'autoridades_vigentes'));

ALTER TABLE leads_informe DROP CONSTRAINT leads_informe_mail_key;
ALTER TABLE leads_informe ADD CONSTRAINT leads_informe_mail_lista_key UNIQUE (mail, lista);

-- Sin default de acá en adelante: cada alta tiene que decir a qué lista va.
ALTER TABLE leads_informe ALTER COLUMN lista DROP DEFAULT;

COMMENT ON TABLE leads_informe IS
    E'@omit\nMails anotados desde la landing, por lista (ver migración 062). No exponer en la API pública.';
