-- Página «Mi cuenta» (docs/plan_mi_cuenta.md): el usuario puede borrar su
-- historial, darse de baja de las listas y eliminar su cuenta.
--
-- 1. Registro de cuentas eliminadas, para saber cuántas se van y por qué.
--    Es ANÓNIMO a propósito: ni mail, ni nombre, ni id del usuario. Guardar
--    quién se fue anularía la supresión que pidió (Ley 25.326). Lo que queda
--    sirve para contar y para ver patrones (cuánto duró la cuenta, motivo).
CREATE TABLE cuentas_eliminadas (
    id BIGSERIAL PRIMARY KEY,
    eliminada_el TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Días entre el alta y la baja.
    dias_de_cuenta INTEGER NOT NULL,
    -- Cuántas alertas activas tenía (¿se va alguien que usaba el producto?).
    alertas_activas INTEGER NOT NULL DEFAULT 0,
    -- Opcional, de una lista cerrada: nunca texto libre, que podría traer
    -- datos personales.
    motivo TEXT CHECK (motivo IN ('no_lo_uso', 'no_encontre_lo_que_buscaba', 'privacidad', 'muchos_mails', 'otro'))
);

COMMENT ON TABLE cuentas_eliminadas IS
    E'@omit\nCuentas eliminadas por sus titulares, sin datos que las identifiquen (ver migración 063).';

GRANT SELECT, INSERT ON cuentas_eliminadas TO boletin_auth;
GRANT USAGE ON SEQUENCE cuentas_eliminadas_id_seq TO boletin_auth;
REVOKE ALL ON cuentas_eliminadas FROM boletin_api;

-- 2. Permisos de borrado que boletin_auth no tenía. El resto de lo que es del
--    usuario (sesiones, resets, alertas) cae solo por ON DELETE CASCADE.
GRANT DELETE ON usuarios TO boletin_auth;
GRANT DELETE ON historial_busquedas TO boletin_auth;
GRANT DELETE ON historial_descargas TO boletin_auth;
-- leads_informe va por mail, no por usuario: se borra aparte al eliminar la
-- cuenta y en cada baja de una lista.
GRANT DELETE ON leads_informe TO boletin_auth;
