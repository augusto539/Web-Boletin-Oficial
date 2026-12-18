# Plan: página «Mi cuenta»

> Estado: implementado (18/12/2026, sin desplegar). Decisiones: el usuario puede
> borrar su historial; la cuenta se elimina en el momento; cambiar el mail queda
> para cuando haya verificación de mail. Se sumó un registro anónimo de cuentas
> eliminadas (`cuentas_eliminadas`, migración 063) que se ve en el admin.

## 1. Por qué

Hoy, con la sesión iniciada, el nombre en la barra es texto sin link. Un usuario
no puede cambiar su contraseña (solo «olvidé mi contraseña», cerrando sesión),
no puede ver ni borrar lo que guardamos de él, y no puede darse de baja.
Además:

- La Ley 25.326 da derecho de acceso, rectificación y supresión también sobre
  los **datos de cuenta**. Hoy solo se puede pedir por mail.
- La política de privacidad está desactualizada respecto de la cuenta (§6).
- Antes de mandar el primer mail del Índice mensual hace falta una forma de
  darse de baja de las listas, y hoy no existe.

## 2. Qué hay en la base

| Tabla | Qué guarda del usuario | Al borrar el usuario |
|---|---|---|
| `usuarios` | mail, nombre, hash de contraseña, plan, admin, alta | — |
| `sesiones` | una fila por inicio de sesión (sin IP ni navegador), 30 días | se borra (CASCADE) |
| `resets_contrasena` | pedidos de «olvidé mi contraseña» | se borra (CASCADE) |
| `historial_busquedas` | cada búsqueda, con el usuario | se borra (CASCADE) |
| `historial_descargas` | cada descarga, con el usuario | se borra (CASCADE) |
| `suscripciones_notificacion` | sus alertas | se borra (CASCADE) |
| `leads_informe` | mails anotados en listas; **por mail, no por usuario** | **no se borra**: hay que hacerlo a mano |
| `mails_programados.creado_por` | solo para admins | queda en NULL |

## 3. Qué tendría

Ruta `/cuenta`, protegida (sin sesión → `/login` y vuelta) y `noindex`. En la
barra, el nombre pasa a ser el link (en mobile también).

**A. Tus datos**
- Nombre, editable.
- Mail, solo lectura. Cambiarlo requiere verificar el mail nuevo, y hoy no hay
  verificación de mail en ningún lado: queda para después (§5).
- Fecha de alta y plan («Gratis»).

**B. Seguridad**
- Cambiar contraseña: actual + nueva (mínimo 8, igual que el registro). Al
  cambiarla se cierran las otras sesiones.
- «Cerrar sesión en todos los dispositivos», con la cantidad de sesiones
  abiertas. No se muestra dispositivo ni lugar porque no los guardamos, y no
  conviene empezar a guardarlos para esto.

**C. Alertas**
- Cuántas alertas activas tenés y link a `/notificaciones`. No duplicar esa
  página.

**D. Mails que recibís**
- Las tres listas (Índice mensual, Radar de sociedades nuevas, Autoridades
  vigentes), cada una con un interruptor. El vínculo es por el mail de la
  cuenta.
- La misma baja tiene que funcionar **sin sesión**, desde el link de cada mail
  (token firmado), porque la mayoría de los anotados no tiene cuenta.

**E. Tu actividad**
- Últimas 20 búsquedas y descargas, cada una con un link para repetirla.
- «Borrar mi historial».
- Es lo que hoy ve el admin en la ficha del usuario: mostrárselo a él también
  es la forma honesta de guardarlo.

**F. Privacidad**
- «Descargar mis datos»: un JSON con todo lo de la tabla del §2 (derecho de
  acceso).
- «Eliminar mi cuenta»: pide la contraseña y escribir «ELIMINAR». Borra el
  usuario (el CASCADE se lleva el resto) y sus filas de `leads_informe`, cierra
  la sesión y manda un mail de confirmación.
- Un admin no puede eliminarse a sí mismo desde acá, para no quedarse sin
  administradores.

## 4. Backend

Rutas nuevas en `backend/src/cuenta.ts`, todas con `requireUsuario()` salvo
la baja por token:

| Método y ruta | Hace |
|---|---|
| `GET /api/cuenta` | datos, sesiones abiertas, alertas activas, listas |
| `PATCH /api/cuenta` | cambia el nombre |
| `POST /api/cuenta/contrasena` | cambia la contraseña y revoca las otras sesiones |
| `POST /api/cuenta/cerrar-sesiones` | revoca todas menos la actual |
| `GET /api/cuenta/actividad` | últimas búsquedas y descargas |
| `DELETE /api/cuenta/actividad` | borra su historial |
| `PUT /api/cuenta/listas` | alta y baja en listas |
| `GET /api/cuenta/exportar` | el JSON del derecho de acceso |
| `DELETE /api/cuenta` | elimina la cuenta |
| `GET /api/leads/baja?token=…` | baja de una lista desde un mail, sin sesión |

Migración: probablemente ninguna. Revisar si `boletin_auth` tiene `DELETE` sobre
`historial_*`, `leads_informe` y `usuarios`; si no, una migración de grants.

Frontend: `pages/Cuenta.tsx`, `lib/cuentaApi.ts`, ruta en `App.tsx`, título en
`paginasTextos.ts`, link en `Nav.tsx`, `noindex` en `robots`/SSR.

## 5. Fuera de este plan

- Cambiar el mail: necesita verificación (mail con link) y hoy no hay ninguna.
  Cuando se haga, conviene verificar también el mail al registrarse.
- Plan pago y facturación: no existen todavía (Radar está en lista de espera).
- Segundo factor de autenticación.

## 6. Arreglar junto con esto: política de privacidad

- «Datos de cuenta» dice que solo guardamos nombre y mail. Falta el historial de
  búsquedas y descargas **identificado** (con el usuario), quién lo ve y cuánto
  se guarda.
- Habla del «informe trimestral», que ya no existe: ahora son las listas del
  Índice mensual, Radar y Autoridades vigentes.
- Sumar que la baja, el acceso y la supresión de la cuenta se hacen desde «Mi
  cuenta».

## 7. Esfuerzo

Un día de trabajo aproximadamente: el backend es CRUD chico sobre tablas que ya
existen, y la página son seis bloques. Lo más delicado es eliminar la cuenta y
el token de baja.
