# Modelo de datos de producción

Generado desde el esquema real de `boletin_sociedades` en producción el 12/12/2026. **37 tablas. 1 vista. 202 columnas. 35 claves foráneas. 83 índices.** Filas totales: ~230.748. Boletines cargados: 2017-01-20 a 2026-08-28.

> Este archivo se generó leyendo el catálogo de Postgres, no a mano. Si el esquema cambia (nueva migración), hay que regenerarlo.

## Cómo leer los diagramas

- Línea continua = clave foránea real. Línea punteada = relación lógica que la base no obliga con una clave foránea.
- `||--o{` = una fila de la tabla padre tiene cero o muchas de la hija. `|o--o{` = la clave foránea es opcional (puede ser nula).
- `PK` clave primaria · `FK` clave foránea · `UK` valor único.

## Visión general

Las 37 tablas y cómo se conectan, sin campos. Línea continua = clave foránea; punteada = relación lógica sin clave foránea.

```mermaid
erDiagram
  actividades_clae
  actos
  boletines
  configuraciones
  departamentos
  domicilios
  estados_ganancias
  estados_iva
  gasto_extraccion_ia
  grupos_clae
  historial_busquedas
  historial_descargas
  informe_anuario
  informe_anuario_actividad
  informe_anuario_mes
  informe_anuario_tipo_sociedad
  informe_departamento_por_anio
  informe_departamentos_activos
  leads_informe
  localidades
  notificaciones_enviadas
  personas_fisicas
  provincias
  resets_contrasena
  roles
  schema_migrations
  sectores
  sesiones
  sociedad_actividades
  sociedades
  solicitudes_informe
  suscripciones_notificacion
  tipos_acto
  tipos_match_arca
  tipos_sociedad
  usuarios
  vinculos
  boletines |o--o{ actos : "boletin_id"
  personas_fisicas |o--o{ actos : "escribano_id"
  sociedades ||--o{ actos : "sociedad_id"
  tipos_acto ||--o{ actos : "tipo_acto_id"
  provincias ||--o{ departamentos : "provincia_id"
  localidades |o--o{ domicilios : "localidad_id"
  departamentos ||--o{ localidades : "departamento_id"
  domicilios |o--o{ personas_fisicas : "domicilio_id"
  actividades_clae ||--o{ sociedad_actividades : "clae_codigo"
  grupos_clae |o--o{ sociedad_actividades : "clae_grupo"
  sociedades ||--o{ sociedad_actividades : "sociedad_id"
  domicilios |o--o{ sociedades : "domicilio_id"
  estados_ganancias |o--o{ sociedades : "estado_ganancias_id"
  estados_iva |o--o{ sociedades : "estado_iva_id"
  sectores |o--o{ sociedades : "sector_id"
  tipos_match_arca |o--o{ sociedades : "tipo_match_arca_id"
  tipos_sociedad |o--o{ sociedades : "tipo_sociedad_id"
  actos |o--o{ vinculos : "acto_alta_id"
  actos |o--o{ vinculos : "acto_baja_id"
  personas_fisicas |o--o{ vinculos : "persona_id"
  roles ||--o{ vinculos : "rol_id"
  sociedades ||--o{ vinculos : "sociedad_id"
  sociedades |o--o{ vinculos : "sociedad_miembro_id"
  usuarios ||--o{ sesiones : "usuario_id"
  usuarios ||--o{ resets_contrasena : "usuario_id"
  usuarios ||--o{ historial_busquedas : "usuario_id"
  departamentos ||--o{ informe_departamentos_activos : "departamento_id"
  departamentos ||--o{ informe_departamento_por_anio : "departamento_id"
  usuarios ||--o{ suscripciones_notificacion : "usuario_id"
  sociedades |o--o{ suscripciones_notificacion : "sociedad_id"
  personas_fisicas |o--o{ suscripciones_notificacion : "persona_id"
  suscripciones_notificacion ||--o{ notificaciones_enviadas : "suscripcion_id"
  boletines ||--o{ notificaciones_enviadas : "boletin_id"
  actos ||--o{ notificaciones_enviadas : "acto_id"
  usuarios ||--o{ historial_descargas : "usuario_id"
  informe_anuario ||..o{ informe_anuario_actividad : "anio"
  informe_anuario ||..o{ informe_anuario_mes : "anio"
  informe_anuario ||..o{ informe_anuario_tipo_sociedad : "anio"
  sociedades ||..o{ historial_descargas : "entidad_id (tipo=sociedad)"
  personas_fisicas ||..o{ historial_descargas : "entidad_id (tipo=persona)"
```

## Entidades y relaciones

Sociedades, personas, vínculos, actos y boletines, con todos sus campos y los catálogos que usan.

```mermaid
erDiagram
  boletines {
    int id PK
    date fecha
    varchar id_pdf UK
    timestamptz created_at
  }
  actos {
    bigint id PK
    bigint sociedad_id FK
    int tipo_acto_id FK
    date fecha_acto
    date fecha_publicacion
    int boletin_id FK
    text descripcion
    numeric capital_anterior
    numeric capital_nuevo
    bigint escribano_id FK
    varchar registro_notarial
    timestamptz created_at
  }
  sociedades {
    bigint id PK
    varchar nombre
    varchar nombre_normalizado
    varchar cuit UK
    int tipo_sociedad_id FK
    bool empleador
    date fecha_constitucion
    numeric capital_inicial
    text objeto_social
    int sector_id FK
    bigint domicilio_id FK
    varchar domicilio_electronico
    int estado_ganancias_id FK
    int estado_iva_id FK
    int tipo_match_arca_id FK
    bool oculta
    timestamptz created_at
    timestamptz updated_at
  }
  personas_fisicas {
    bigint id PK
    varchar nombre
    varchar nombre_normalizado
    varchar tipo_documento
    varchar documento
    varchar cuit UK
    varchar profesion
    date fecha_nacimiento
    bigint domicilio_id FK
    varchar domicilio_electronico
    bool oculta
    timestamptz created_at
    timestamptz updated_at
  }
  vinculos {
    bigint id PK
    bigint sociedad_id FK
    int rol_id FK
    bigint persona_id FK
    bigint sociedad_miembro_id FK
    varchar cuit_juridico_fallback
    varchar nombre_juridico_fallback
    numeric porcentaje
    numeric cuotas_inicial
    numeric cuotas_actual
    date fecha_entrada
    date fecha_salida
    bigint acto_alta_id FK
    bigint acto_baja_id FK
    timestamptz created_at
  }
  roles {
    int id PK
    varchar nombre UK
    varchar descripcion
  }
  tipos_acto {
    int id PK
    varchar nombre UK
    varchar descripcion
  }
  tipos_sociedad {
    int id PK
    varchar nombre UK
    varchar abreviatura
  }
  sectores {
    int id PK
    varchar nombre UK
  }
  estados_ganancias {
    int id PK
    varchar nombre UK
    varchar descripcion
  }
  estados_iva {
    int id PK
    varchar nombre UK
    varchar descripcion
  }
  tipos_match_arca {
    int id PK
    varchar nombre UK
    varchar descripcion
  }
  domicilios
  boletines |o--o{ actos : "boletin_id"
  personas_fisicas |o--o{ actos : "escribano_id"
  sociedades ||--o{ actos : "sociedad_id"
  tipos_acto ||--o{ actos : "tipo_acto_id"
  domicilios |o--o{ personas_fisicas : "domicilio_id"
  domicilios |o--o{ sociedades : "domicilio_id"
  estados_ganancias |o--o{ sociedades : "estado_ganancias_id"
  estados_iva |o--o{ sociedades : "estado_iva_id"
  sectores |o--o{ sociedades : "sector_id"
  tipos_match_arca |o--o{ sociedades : "tipo_match_arca_id"
  tipos_sociedad |o--o{ sociedades : "tipo_sociedad_id"
  actos |o--o{ vinculos : "acto_alta_id"
  actos |o--o{ vinculos : "acto_baja_id"
  personas_fisicas |o--o{ vinculos : "persona_id"
  roles ||--o{ vinculos : "rol_id"
  sociedades ||--o{ vinculos : "sociedad_id"
  sociedades |o--o{ vinculos : "sociedad_miembro_id"
```

## Actividad económica y geografía

Dónde está cada entidad (domicilio → localidad → departamento → provincia) y a qué se dedica (CLAE).

```mermaid
erDiagram
  sociedad_actividades {
    bigint id PK
    bigint sociedad_id FK
    varchar clae_codigo FK
    varchar clae_grupo FK
    int orden
    varchar estado
    timestamptz created_at
  }
  actividades_clae {
    varchar codigo PK
    varchar descripcion
  }
  grupos_clae {
    varchar codigo PK
    varchar nombre
  }
  domicilios {
    bigint id PK
    text domicilio_completo
    varchar calle
    varchar numero
    varchar piso
    varchar depto
    bigint localidad_id FK
    varchar codigo_postal
  }
  localidades {
    bigint id PK
    varchar nombre
    int departamento_id FK
  }
  departamentos {
    int id PK
    varchar nombre
    int provincia_id FK
  }
  provincias {
    int id PK
    varchar nombre UK
  }
  sociedades
  personas_fisicas
  provincias ||--o{ departamentos : "provincia_id"
  localidades |o--o{ domicilios : "localidad_id"
  departamentos ||--o{ localidades : "departamento_id"
  domicilios |o--o{ personas_fisicas : "domicilio_id"
  actividades_clae ||--o{ sociedad_actividades : "clae_codigo"
  grupos_clae |o--o{ sociedad_actividades : "clae_grupo"
  sociedades ||--o{ sociedad_actividades : "sociedad_id"
  domicilios |o--o{ sociedades : "domicilio_id"
```

## Usuarios y seguimiento

Cuentas, sesiones, historial de uso y el circuito de notificaciones.

```mermaid
erDiagram
  usuarios {
    bigint id PK
    text mail UK
    text contrasena_hash
    text nombre
    text plan
    bool admin
    timestamptz creado_el
  }
  sesiones {
    bigint id PK
    bigint usuario_id FK
    text token_hash UK
    timestamptz expira_el
    timestamptz creado_el
    timestamptz revocada_el
  }
  resets_contrasena {
    bigint id PK
    bigint usuario_id FK
    text token_hash UK
    timestamptz expira_el
    timestamptz creado_el
    timestamptz usado_el
  }
  historial_busquedas {
    bigint id PK
    bigint usuario_id FK
    text tipo
    text termino
    int resultados
    timestamptz creado_el
  }
  historial_descargas {
    bigint id PK
    bigint usuario_id FK
    text tipo
    bigint entidad_id
    text entidad_nombre
    text formato
    timestamptz creado_el
  }
  suscripciones_notificacion {
    bigint id PK
    bigint usuario_id FK
    bigint sociedad_id FK
    bigint persona_id FK
    text documento
    text etiqueta
    bool activa
    timestamptz creada_el
  }
  notificaciones_enviadas {
    bigint id PK
    bigint suscripcion_id FK
    int boletin_id FK
    bigint acto_id FK
    timestamptz enviada_el
  }
  leads_informe {
    bigint id PK
    text mail UK
    timestamptz creado_el
  }
  solicitudes_informe {
    bigint id PK
    text texto
    text mail
    timestamptz creado_el
  }
  sociedades
  personas_fisicas
  actos
  boletines
  boletines |o--o{ actos : "boletin_id"
  personas_fisicas |o--o{ actos : "escribano_id"
  sociedades ||--o{ actos : "sociedad_id"
  usuarios ||--o{ sesiones : "usuario_id"
  usuarios ||--o{ resets_contrasena : "usuario_id"
  usuarios ||--o{ historial_busquedas : "usuario_id"
  usuarios ||--o{ suscripciones_notificacion : "usuario_id"
  sociedades |o--o{ suscripciones_notificacion : "sociedad_id"
  personas_fisicas |o--o{ suscripciones_notificacion : "persona_id"
  suscripciones_notificacion ||--o{ notificaciones_enviadas : "suscripcion_id"
  boletines ||--o{ notificaciones_enviadas : "boletin_id"
  actos ||--o{ notificaciones_enviadas : "acto_id"
  usuarios ||--o{ historial_descargas : "usuario_id"
  sociedades ||..o{ historial_descargas : "entidad_id (tipo=sociedad)"
  personas_fisicas ||..o{ historial_descargas : "entidad_id (tipo=persona)"
```

## Informes precalculados

Agregados que alimentan /informes. Las tres tablas por año se unen por `anio` sin clave foránea.

```mermaid
erDiagram
  informe_anuario {
    int anio PK
    int sociedades_constituidas
    int personas_involucradas
    text grupo_clae_mas_activo
    text departamento_mas_activo
    text tipo_sociedad_mas_comun
    timestamptz actualizado_el
  }
  informe_anuario_actividad {
    int anio PK
    text grupo_clae PK
    int cantidad_sociedades
    timestamptz actualizado_el
  }
  informe_anuario_mes {
    int anio PK
    int mes PK
    int cantidad_sociedades
    timestamptz actualizado_el
  }
  informe_anuario_tipo_sociedad {
    int anio PK
    text tipo_sociedad PK
    int cantidad_sociedades
    timestamptz actualizado_el
  }
  informe_departamento_por_anio {
    int departamento_id PK, FK
    int anio PK
    int cantidad_sociedades
    timestamptz actualizado_el
  }
  informe_departamentos_activos {
    int departamento_id PK, FK
    int cantidad_sociedades
    int cantidad_ultimo_anio
    timestamptz actualizado_el
  }
  departamentos
  departamentos ||--o{ informe_departamentos_activos : "departamento_id"
  departamentos ||--o{ informe_departamento_por_anio : "departamento_id"
  informe_anuario ||..o{ informe_anuario_actividad : "anio"
  informe_anuario ||..o{ informe_anuario_mes : "anio"
  informe_anuario ||..o{ informe_anuario_tipo_sociedad : "anio"
```

## Reglas del modelo que no se ven en el diagrama

- **Un vínculo tiene exactamente una punta de origen** (CHECK): una persona física (80.406). una sociedad socia (286) o un socio jurídico sin resolver (650). Ver `vinculos`.
- **Una suscripción sigue exactamente una cosa** (CHECK): una sociedad, una persona o un documento que todavía no tiene ficha.
- **CUIT**: 11 dígitos sin guiones (CHECK) y único, en `sociedades`, `personas_fisicas` y los CUIT de respaldo de `vinculos`.
- **Actividad CLAE**: `estado` solo admite `AC` (activa) o `BD` (de baja). Una sociedad no repite un mismo CLAE (único por sociedad y código).
- **Avisos**: único por (suscripción, acto): la base impide avisar dos veces lo mismo.
- **Cascadas**: al borrar una sociedad se borran sus actos, vínculos, actividades y suscripciones; al borrar un usuario se borran sus sesiones, historial y suscripciones.
- **Habeas data**: hay 1 sociedad y 6 personas ocultas. Ocultar una entidad la saca de la ficha, la búsqueda, el grafo, los socios y los informes (ver Seguridad).

## Referencia de tablas

### Entidades del Boletín

El corazón del modelo: lo que se extrae de cada edición del Boletín Oficial.

#### `boletines` · 2.378 filas

Una fila por edición del Boletín Oficial cargada. `id_pdf` es único: es lo que vuelve idempotente al job diario (nunca carga dos veces la misma edición).

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | integer | no | PK |  |
| `fecha` | date | no |  | Fecha de la edición. |
| `id_pdf` | character varying(40) | sí | UK | ID de la edición en el sitio del Boletín. Único: da la idempotencia del job. |
| `created_at` | timestamp with time zone | no |  | default `now()` |

#### `actos` · 22.089 filas

Eventos societarios publicados en un boletín: constitución, aumento de capital, cesión de cuotas, designación de autoridades, etc. El escribano interviniente se modela como persona.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `sociedad_id` | bigint | no | FK | → sociedades.id (borra en cascada) |
| `tipo_acto_id` | integer | no | FK | → tipos_acto.id |
| `fecha_acto` | date | sí |  | Fecha del acto en sí. |
| `fecha_publicacion` | date | sí |  | Fecha de publicación en el Boletín. |
| `boletin_id` | integer | sí | FK | → boletines.id |
| `descripcion` | text | sí |  |  |
| `capital_anterior` | numeric(18,2) | sí |  | Capital antes del acto (aumentos y reducciones). |
| `capital_nuevo` | numeric(18,2) | sí |  | Capital después del acto. |
| `escribano_id` | bigint | sí | FK | El escribano es una persona física. → personas_fisicas.id |
| `registro_notarial` | character varying(120) | sí |  | Número de registro notarial, texto libre. |
| `created_at` | timestamp with time zone | no |  | default `now()` |

#### `sociedades` · 20.342 filas

Sociedades y entidades jurídicas. La clave natural es el CUIT (único cuando existe). Incluye el cruce con los padrones de ARCA (CLAE, Ganancias, IVA, empleador).

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `nombre` | character varying(255) | no |  |  |
| `nombre_normalizado` | character varying(255) | no |  | Nombre sin acentos ni puntuación, con abreviaturas colapsadas (S.A. → SA). Lo calcula el pipeline. Base de la búsqueda difusa (índice de trigramas). Oculto en la API. |
| `cuit` | character varying(11) | sí | UK | 11 dígitos sin guiones (CHECK). Único. |
| `tipo_sociedad_id` | integer | sí | FK | → tipos_sociedad.id |
| `empleador` | boolean | sí |  | Dato de ARCA: figura como empleadora. |
| `fecha_constitucion` | date | sí |  |  |
| `capital_inicial` | numeric(18,2) | sí |  |  |
| `objeto_social` | text | sí |  |  |
| `sector_id` | integer | sí | FK | → sectores.id |
| `domicilio_id` | bigint | sí | FK | → domicilios.id |
| `domicilio_electronico` | character varying(255) | sí |  |  |
| `estado_ganancias_id` | integer | sí | FK | Cruce con el padrón de ARCA. → estados_ganancias.id |
| `estado_iva_id` | integer | sí | FK | Cruce con el padrón de ARCA. → estados_iva.id |
| `tipo_match_arca_id` | integer | sí | FK | Cómo se resolvió el cruce contra el Registro Nacional de Sociedades. → tipos_match_arca.id |
| `oculta` | boolean | no |  | Baja por habeas data. Las políticas RLS la esconden de todo el sitio público (ficha, búsqueda, grafo, informes, sitemap). default `false` |
| `created_at` | timestamp with time zone | no |  | default `now()` |
| `updated_at` | timestamp with time zone | no |  | Lo mantiene el trigger `trg_sociedades_updated`. default `now()` |

#### `personas_fisicas` · 36.796 filas

Personas físicas que aparecen como socios, administradores o escribanos. Clave natural: CUIT (único cuando existe).

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `nombre` | character varying(255) | no |  |  |
| `nombre_normalizado` | character varying(255) | no |  | Igual que en sociedades. Oculto en la API. |
| `tipo_documento` | character varying(20) | sí |  | DNI, CI, PAS, LE, etc. |
| `documento` | character varying(30) | sí |  | Documento tal como figura en el boletín. Hay ~130 alfanuméricos (extranjeros). |
| `cuit` | character varying(11) | sí | UK | 11 dígitos sin guiones (CHECK). Único. |
| `profesion` | character varying(120) | sí |  |  |
| `fecha_nacimiento` | date | sí |  |  |
| `domicilio_id` | bigint | sí | FK | → domicilios.id |
| `domicilio_electronico` | character varying(255) | sí |  |  |
| `oculta` | boolean | no |  | Baja por habeas data. Ver `sociedades.oculta`. default `false` |
| `created_at` | timestamp with time zone | no |  | default `now()` |
| `updated_at` | timestamp with time zone | no |  | Lo mantiene el trigger `trg_personas_updated`. default `now()` |

#### `vinculos` · 81.342 filas

La arista del grafo: quién participa de qué sociedad y con qué rol. Cada fila tiene exactamente UNA punta 'de origen': una persona, una sociedad socia ya resuelta, o un socio jurídico todavía sin resolver (nombre/CUIT de respaldo).

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `sociedad_id` | bigint | no | FK | La sociedad de la que se forma parte. Si se borra, se borran sus vínculos. → sociedades.id (borra en cascada) |
| `rol_id` | integer | no | FK | → roles.id |
| `persona_id` | bigint | sí | FK | Punta 1 de 3 posibles: una persona física. → personas_fisicas.id |
| `sociedad_miembro_id` | bigint | sí | FK | Punta 2 de 3: una sociedad socia ya resuelta a una fila de `sociedades`. CHECK: distinta de la propia sociedad. → sociedades.id |
| `cuit_juridico_fallback` | character varying(11) | sí |  | CUIT del socio jurídico sin resolver (11 dígitos). |
| `nombre_juridico_fallback` | character varying(255) | sí |  | Punta 3 de 3: socio persona jurídica que el pipeline no pudo resolver a una sociedad. El panel admin permite 'vincularlo'. |
| `porcentaje` | numeric(7,4) | sí |  | Participación en %. |
| `cuotas_inicial` | numeric(18,2) | sí |  | Cuotas o acciones al ingresar. |
| `cuotas_actual` | numeric(18,2) | sí |  | Cuotas o acciones vigentes. |
| `fecha_entrada` | date | sí |  |  |
| `fecha_salida` | date | sí |  |  |
| `acto_alta_id` | bigint | sí | FK | Acto en el que la persona entró. → actos.id |
| `acto_baja_id` | bigint | sí | FK | Acto en el que salió, si salió. → actos.id |
| `created_at` | timestamp with time zone | no |  | default `now()` |

#### `sociedad_actividades` · 25.978 filas

Actividades económicas (CLAE) declaradas por cada sociedad. Una sociedad puede tener varias; `orden = 1` es la principal.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `sociedad_id` | bigint | no | FK | → sociedades.id (borra en cascada) |
| `clae_codigo` | character varying(12) | no | FK | → actividades_clae.codigo |
| `clae_grupo` | character varying(3) | sí | FK | Grupo de 3 dígitos del CLAE. → grupos_clae.codigo |
| `orden` | integer | sí |  | 1 = actividad principal. |
| `estado` | character varying(2) | sí |  | AC = activa, BD = de baja (CHECK). |
| `created_at` | timestamp with time zone | no |  | default `now()` |

### Catálogos

Tablas chicas de referencia (valores que se repiten).

#### `tipos_acto` · 27 filas

Catálogo de tipos de acto societario (Constitución, Modificación de estatuto, Cesión de cuotas…).

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | integer | no | PK |  |
| `nombre` | character varying(80) | no | UK |  |
| `descripcion` | character varying(255) | sí |  |  |

#### `roles` · 260 filas

Catálogo de roles de un vínculo (Socio, Administrador Titular, Administrador Suplente, Gerente…).

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | integer | no | PK |  |
| `nombre` | character varying(80) | no | UK |  |
| `descripcion` | character varying(255) | sí |  |  |

#### `tipos_sociedad` · 11 filas

Catálogo de formas societarias: S.A., S.R.L., S.A.S., A.C., S.C., Sucursal Extranjera, Cooperativa, Fundación, Fideicomiso, U.T., Otro.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | integer | no | PK |  |
| `nombre` | character varying(80) | no | UK |  |
| `abreviatura` | character varying(20) | sí |  |  |

#### `sectores` · 0 filas

Catálogo de sectores económicos. Hoy está vacío y ninguna sociedad lo usa.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | integer | no | PK |  |
| `nombre` | character varying(120) | no | UK |  |

#### `estados_ganancias` · 3 filas

Estado en Ganancias según ARCA: Activo, No Inscripto, Exento.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | integer | no | PK |  |
| `nombre` | character varying(80) | no | UK |  |
| `descripcion` | character varying(255) | sí |  |  |

#### `estados_iva` · 3 filas

Condición frente al IVA según ARCA: Resp. Inscripto, Exento, No Inscripto.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | integer | no | PK |  |
| `nombre` | character varying(80) | no | UK |  |
| `descripcion` | character varying(255) | sí |  |  |

#### `tipos_match_arca` · 3 filas

Resultado del cruce de una sociedad contra el Registro Nacional de Sociedades: exacto, exacto múltiple, sin match.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | integer | no | PK |  |
| `nombre` | character varying(80) | no | UK |  |
| `descripcion` | character varying(255) | sí |  |  |

#### `actividades_clae` · 1.017 filas

Nomenclador de actividades (CLAE) con su descripción: unos mil códigos.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `codigo` | character varying(12) | no | PK |  |
| `descripcion` | character varying(255) | no |  |  |

#### `grupos_clae` · 225 filas

Agrupación de los CLAE en 225 grupos de 3 dígitos.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `codigo` | character varying(3) | no | PK |  |
| `nombre` | character varying(255) | no |  |  |

### Geografía

Dónde está cada sociedad o persona.

#### `provincias` · 1 filas

Provincias. Hoy solo Mendoza.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | integer | no | PK |  |
| `nombre` | character varying(80) | no | UK |  |

#### `departamentos` · 18 filas

Los 18 departamentos de Mendoza.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | integer | no | PK |  |
| `nombre` | character varying(120) | no |  |  |
| `provincia_id` | integer | no | FK | → provincias.id |

#### `localidades` · 424 filas

Localidades de cada departamento (424).

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `nombre` | character varying(120) | no |  |  |
| `departamento_id` | integer | no | FK | → departamentos.id |

#### `domicilios` · 37.871 filas

Domicilios normalizados. Los comparten sociedades y personas; `domicilio_completo` conserva el texto original del boletín.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `domicilio_completo` | text | sí |  | Texto original del boletín. |
| `calle` | character varying(150) | sí |  |  |
| `numero` | character varying(20) | sí |  |  |
| `piso` | character varying(30) | sí |  |  |
| `depto` | character varying(30) | sí |  |  |
| `localidad_id` | bigint | sí | FK | → localidades.id |
| `codigo_postal` | character varying(12) | sí |  |  |

### Usuarios y seguimiento

Cuentas, sesiones, historial de uso y notificaciones. Nada de esto se expone en la API pública (@omit).

#### `usuarios` · 12 filas

Cuentas de la app. La contraseña se guarda solo como hash. `admin` habilita el panel de administración.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `mail` | text | no | UK |  |
| `contrasena_hash` | text | no |  | Hash de la contraseña. |
| `nombre` | text | no |  |  |
| `plan` | text | no |  | Por defecto 'free'. default `'free'::text` |
| `admin` | boolean | no |  | default `false` |
| `creado_el` | timestamp with time zone | no |  | default `now()` |

#### `sesiones` · 165 filas

Sesiones activas (refresh tokens). Se guarda el hash del token, nunca el token.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `usuario_id` | bigint | no | FK | → usuarios.id (borra en cascada) |
| `token_hash` | text | no | UK | Hash del refresh token. Único. |
| `expira_el` | timestamp with time zone | no |  |  |
| `creado_el` | timestamp with time zone | no |  | default `now()` |
| `revocada_el` | timestamp with time zone | sí |  | Si tiene fecha, la sesión fue cerrada. |

#### `resets_contrasena` · 1 filas

Tokens de recuperación de contraseña (solo hash), con vencimiento y marca de uso.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `usuario_id` | bigint | no | FK | → usuarios.id (borra en cascada) |
| `token_hash` | text | no | UK | Hash del token enviado por mail. Único. |
| `expira_el` | timestamp with time zone | no |  |  |
| `creado_el` | timestamp with time zone | no |  | default `now()` |
| `usado_el` | timestamp with time zone | sí |  | Si tiene fecha, el token ya se usó. |

#### `historial_busquedas` · 84 filas

Búsquedas que hicieron los usuarios registrados. Tipos: sociedad_nombre, sociedad_cuit, sociedad_avanzada, persona_avanzada.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `usuario_id` | bigint | no | FK | → usuarios.id (borra en cascada) |
| `tipo` | text | no |  | sociedad_nombre, sociedad_cuit, sociedad_avanzada o persona_avanzada. |
| `termino` | text | sí |  |  |
| `resultados` | integer | no |  | default `0` |
| `creado_el` | timestamp with time zone | no |  | default `now()` |

#### `historial_descargas` · 7 filas

Descargas de fichas e informes en PDF/Excel. `entidad_id` apunta a una sociedad o a una persona según `tipo`, por eso no tiene clave foránea.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `usuario_id` | bigint | no | FK | → usuarios.id (borra en cascada) |
| `tipo` | text | no |  | sociedad, persona o informe_* (uno por informe). |
| `entidad_id` | bigint | sí |  | Sociedad o persona según `tipo`. Sin FK porque es polimórfico. |
| `entidad_nombre` | text | sí |  |  |
| `formato` | text | no |  | pdf o excel. |
| `creado_el` | timestamp with time zone | no |  | default `now()` |

#### `suscripciones_notificacion` · 2 filas

Qué quiere seguir cada usuario. Exactamente UNA de tres cosas: una sociedad, una persona, o un documento (DNI/CUIT) que todavía no tiene ficha.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `usuario_id` | bigint | no | FK | → usuarios.id (borra en cascada) |
| `sociedad_id` | bigint | sí | FK | → sociedades.id (borra en cascada) |
| `persona_id` | bigint | sí | FK | → personas_fisicas.id (borra en cascada) |
| `documento` | text | sí |  | DNI/CUIT de alguien que todavía no tiene ficha. Cuando aparece, el sistema re-apunta la suscripción a su id real. |
| `etiqueta` | text | sí |  |  |
| `activa` | boolean | no |  | Permite pausar sin borrar. default `true` |
| `creada_el` | timestamp with time zone | no |  | default `now()` |

#### `notificaciones_enviadas` · 0 filas

Registro de avisos ya mandados. La restricción única (suscripción, acto) es lo que evita avisar dos veces lo mismo.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `suscripcion_id` | bigint | no | FK | → suscripciones_notificacion.id (borra en cascada) |
| `boletin_id` | integer | no | FK | → boletines.id (borra en cascada) |
| `acto_id` | bigint | no | FK | Con `suscripcion_id` forma la clave única que evita avisos repetidos. → actos.id (borra en cascada) |
| `enviada_el` | timestamp with time zone | no |  | default `now()` |

#### `leads_informe` · 1 filas

Mails capturados en la landing del informe trimestral.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `mail` | text | no | UK |  |
| `creado_el` | timestamp with time zone | no |  | default `now()` |

#### `solicitudes_informe` · 0 filas

Pedidos de informes nuevos hechos desde /informes (texto libre y mail opcional).

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `texto` | text | no |  |  |
| `mail` | text | sí |  |  |
| `creado_el` | timestamp with time zone | no |  | default `now()` |

### Informes precalculados

Agregados que recalcula el backend (cron diario 04:00 UTC y botón del panel admin) para que /informes cargue al instante.

#### `informe_anuario` · 10 filas

Resumen por año: sociedades constituidas, personas involucradas y los 'más activos'. Un registro por año.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `anio` | integer | no | PK |  |
| `sociedades_constituidas` | integer | no |  |  |
| `personas_involucradas` | integer | no |  |  |
| `grupo_clae_mas_activo` | text | sí |  |  |
| `departamento_mas_activo` | text | sí |  |  |
| `tipo_sociedad_mas_comun` | text | sí |  |  |
| `actualizado_el` | timestamp with time zone | no |  | default `now()` |

#### `informe_anuario_actividad` · 1.229 filas

Sociedades constituidas por año y grupo CLAE.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `anio` | integer | no | PK |  |
| `grupo_clae` | text | no | PK |  |
| `cantidad_sociedades` | integer | no |  |  |
| `actualizado_el` | timestamp with time zone | no |  | default `now()` |

#### `informe_anuario_mes` · 116 filas

Sociedades constituidas por año y mes.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `anio` | integer | no | PK |  |
| `mes` | integer | no | PK |  |
| `cantidad_sociedades` | integer | no |  |  |
| `actualizado_el` | timestamp with time zone | no |  | default `now()` |

#### `informe_anuario_tipo_sociedad` · 73 filas

Sociedades constituidas por año y tipo societario.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `anio` | integer | no | PK |  |
| `tipo_sociedad` | text | no | PK |  |
| `cantidad_sociedades` | integer | no |  |  |
| `actualizado_el` | timestamp with time zone | no |  | default `now()` |

#### `informe_departamento_por_anio` · 177 filas

Serie histórica: sociedades por departamento y año.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `departamento_id` | integer | no | PK, FK | → departamentos.id |
| `anio` | integer | no | PK |  |
| `cantidad_sociedades` | integer | no |  |  |
| `actualizado_el` | timestamp with time zone | no |  | default `now()` |

#### `informe_departamentos_activos` · 18 filas

Ranking de departamentos: total histórico y último año.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `departamento_id` | integer | no | PK, FK | → departamentos.id |
| `cantidad_sociedades` | integer | no |  |  |
| `cantidad_ultimo_anio` | integer | no |  | Sociedades constituidas en el último año. |
| `actualizado_el` | timestamp with time zone | no |  | default `now()` |

### Operación y sistema

Configuración y bookkeeping de la plataforma.

#### `gasto_extraccion_ia` · 22 filas

Costo de API de cada corrida del job diario: llamadas, tokens (con caché) y costo estimado en USD.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `id` | bigint | no | PK |  |
| `corrida_en` | timestamp with time zone | no |  | Cuándo corrió el job. default `now()` |
| `llamadas` | integer | no |  |  |
| `tokens_input` | integer | no |  |  |
| `tokens_output` | integer | no |  |  |
| `tokens_cache_write` | integer | no |  |  |
| `tokens_cache_read` | integer | no |  |  |
| `costo_usd` | numeric(10,4) | no |  | Costo estimado, con precios de Haiku. |
| `nota` | text | sí |  |  |

#### `configuraciones` · 1 filas

Interruptores de la plataforma (clave → booleano). Hoy existe `modo_solo_admin`, que oculta la búsqueda y el grafo a quien no sea admin.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `clave` | text | no | PK | Hoy: modo_solo_admin. |
| `valor` | boolean | no |  | default `false` |
| `actualizado_el` | timestamp with time zone | no |  | default `now()` |

#### `schema_migrations` · 42 filas

Migraciones SQL de la web ya aplicadas (`db/migrations`), con fecha de aplicación.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `filename` | text | no | PK | Nombre del archivo de migración. |
| `applied_at` | timestamp with time zone | no |  | default `now()` |

### Vista

#### `vw_grafo_aristas` · vista

Vista del pipeline: une las tres clases de arista del grafo (persona→sociedad, sociedad socia→sociedad, escribano→sociedad). Corre con permisos de su dueño y no se expone en la API; el grafo público sale de las funciones `grafo_de_*`.

| Campo | Tipo | Nulo | Clave | Nota |
|---|---|---|---|---|
| `origen_tipo` | text | sí |  |  |
| `origen_id` | bigint | sí |  |  |
| `origen_nombre` | character varying(255) | sí |  |  |
| `destino_tipo` | text | sí |  |  |
| `destino_id` | bigint | sí |  |  |
| `destino_nombre` | character varying(255) | sí |  |  |
| `relacion` | character varying | sí |  |  |

## Seguridad

### Roles

| Rol | Para qué |
|---|---|
| `boletin_admin` | Dueño de las tablas. Lo usan el pipeline (job diario) y las migraciones. Está exento de RLS: ve todo, incluidas las ocultas. |
| `boletin_api` | Sitio público: PostGraphile (GraphQL), HTML para buscadores y los directorios de los informes. Solo lectura y sujeto a RLS: no ve nada oculto. Tiene el JIT apagado. |
| `boletin_auth` | Backend de cuentas y panel admin. Ve todo (para poder desocultar), puede marcar `oculta`, crear sociedades (al promover socios jurídicos) y reapuntar vínculos. Dueño de uso de usuarios, sesiones e historial. |

### Políticas de seguridad por fila (RLS)

Activas en `sociedades`, `personas_fisicas` y `vinculos`.

| Tabla | Política | Acción | Rol | Qué hace |
|---|---|---|---|---|
| `sociedades` | `sociedades_boletin_auth_insert` | INSERT | boletin_auth | Puede insertar (promoción de socios jurídicos). |
| `sociedades` | `sociedades_boletin_auth_update` | UPDATE | boletin_auth | Puede modificar filas (acotado por los permisos de columna). |
| `sociedades` | `sociedades_boletin_auth_select` | SELECT | boletin_auth | Ve todas las filas. |
| `sociedades` | `sociedades_ocultar_habeas_data` | SELECT | boletin_api | Solo deja pasar filas con `oculta = false` (en vínculos: las tres puntas visibles). |
| `vinculos` | `vinculos_boletin_auth_update` | UPDATE | boletin_auth | Puede modificar filas (acotado por los permisos de columna). |
| `vinculos` | `vinculos_boletin_auth_select` | SELECT | boletin_auth | Ve todas las filas. |
| `vinculos` | `vinculos_ocultar_habeas_data` | SELECT | boletin_api | Solo deja pasar filas con `oculta = false` (en vínculos: las tres puntas visibles). |
| `personas_fisicas` | `personas_fisicas_boletin_auth_update` | UPDATE | boletin_auth | Puede modificar filas (acotado por los permisos de columna). |
| `personas_fisicas` | `personas_fisicas_boletin_auth_select` | SELECT | boletin_auth | Ve todas las filas. |
| `personas_fisicas` | `personas_fisicas_ocultar_habeas_data` | SELECT | boletin_api | Solo deja pasar filas con `oculta = false` (en vínculos: las tres puntas visibles). |

## Funciones

| Función | Qué hace |
|---|---|
| `buscar_personas(termino text, limite integer)` | Autocomplete de personas por nombre. Excluye las ocultas. |
| `buscar_personas_avanzado(termino text, departamento_id integer, fecha_nac_desde date, fecha_nac_hasta date, limite integer)` | Búsqueda con filtros: nombre, departamento, rango de fecha de nacimiento. |
| `buscar_personas_por_cuit(termino text, limite integer)` | Búsqueda por CUIT o documento. |
| `buscar_sociedades(termino text, limite integer)` | Autocomplete por nombre, tolerante a errores de tipeo y palabras pegadas. Excluye las ocultas. |
| `buscar_sociedades_avanzado(termino text, grupo_clae text, tipo_sociedad_id integer, departamento_id integer, fecha_desde date, fecha_hasta date, limite integer)` | Búsqueda con filtros: nombre, grupo CLAE, tipo de sociedad, departamento, rango de fechas. |
| `buscar_sociedades_por_cuit(termino text, limite integer)` | Búsqueda por CUIT (parcial). |
| `estadisticas_ultimo_anio()` | Cifras del último año para la portada. |
| `grafo_de_persona(persona_id bigint)` | Grafo de un nivel alrededor de una persona. Filtra las ocultas. |
| `grafo_de_personas_lote(persona_ids bigint[])` | Versión en lote de `grafo_de_persona`. |
| `grafo_de_sociedad(sociedad_id bigint)` | Grafo de dos niveles alrededor de una sociedad. Filtra las aristas con alguna punta oculta. |
| `grafo_de_sociedades_lote(sociedad_ids bigint[])` | Versión en lote de `grafo_de_sociedad` (la usa la exploración). |
| `normalizar_nombre(s text)` | Replica exactamente la normalización del pipeline (sin acentos ni puntuación, S.A. → SA). Se usa para cruzar nombres y en la búsqueda del panel admin. |
| `set_updated_at()` | Función de los triggers que mantienen `updated_at`. |

## Triggers

- `trg_personas_updated` en `personas_fisicas` (UPDATE): actualiza `updated_at`.
- `trg_sociedades_updated` en `sociedades` (UPDATE): actualiza `updated_at`.

## Extensiones

`plpgsql`, `pg_trgm`, `unaccent`. `pg_trgm` da la búsqueda difusa; `unaccent` ignora acentos.

## Índices

| Tabla | Índice | Definición |
|---|---|---|
| `actos` | `idx_actos_boletin` | USING btree (boletin_id) |
| `actos` | `idx_actos_sociedad` | USING btree (sociedad_id) |
| `boletines` | `boletines_id_pdf_key` | UNIQUE USING btree (id_pdf) |
| `departamentos` | `departamentos_provincia_id_nombre_key` | UNIQUE USING btree (provincia_id, nombre) |
| `domicilios` | `idx_domicilios_localidad` | USING btree (localidad_id) |
| `estados_ganancias` | `estados_ganancias_nombre_key` | UNIQUE USING btree (nombre) |
| `estados_iva` | `estados_iva_nombre_key` | UNIQUE USING btree (nombre) |
| `gasto_extraccion_ia` | `idx_gasto_extraccion_ia_corrida_en` | USING btree (corrida_en) |
| `historial_busquedas` | `historial_busquedas_usuario_id_idx` | USING btree (usuario_id, creado_el DESC) |
| `historial_descargas` | `historial_descargas_usuario_id_idx` | USING btree (usuario_id, creado_el DESC) |
| `leads_informe` | `leads_informe_mail_key` | UNIQUE USING btree (mail) |
| `localidades` | `localidades_departamento_id_nombre_key` | UNIQUE USING btree (departamento_id, nombre) |
| `notificaciones_enviadas` | `notificaciones_enviadas_suscripcion_id_acto_id_key` | UNIQUE USING btree (suscripcion_id, acto_id) |
| `personas_fisicas` | `idx_personas_documento` | USING btree (documento) |
| `personas_fisicas` | `idx_personas_nombre` | USING btree (nombre) WHERE (oculta = false) |
| `personas_fisicas` | `idx_personas_nombre_trgm` | USING gin (nombre_normalizado gin_trgm_ops) |
| `personas_fisicas` | `personas_fisicas_cuit_key` | UNIQUE USING btree (cuit) |
| `provincias` | `provincias_nombre_key` | UNIQUE USING btree (nombre) |
| `resets_contrasena` | `resets_contrasena_token_hash_key` | UNIQUE USING btree (token_hash) |
| `resets_contrasena` | `resets_contrasena_usuario_id_idx` | USING btree (usuario_id) |
| `roles` | `roles_nombre_key` | UNIQUE USING btree (nombre) |
| `sectores` | `sectores_nombre_key` | UNIQUE USING btree (nombre) |
| `sesiones` | `sesiones_token_hash_key` | UNIQUE USING btree (token_hash) |
| `sesiones` | `sesiones_usuario_id_idx` | USING btree (usuario_id) |
| `sociedad_actividades` | `idx_soc_actividades_clae` | USING btree (clae_codigo) |
| `sociedad_actividades` | `idx_soc_actividades_grupo` | USING btree (clae_grupo) |
| `sociedad_actividades` | `idx_soc_actividades_sociedad` | USING btree (sociedad_id) |
| `sociedad_actividades` | `sociedad_actividades_sociedad_id_clae_codigo_key` | UNIQUE USING btree (sociedad_id, clae_codigo) |
| `sociedades` | `idx_sociedades_nombre_trgm` | USING gin (nombre_normalizado gin_trgm_ops) |
| `sociedades` | `idx_sociedades_sector` | USING btree (sector_id) |
| `sociedades` | `sociedades_cuit_key` | UNIQUE USING btree (cuit) |
| `solicitudes_informe` | `solicitudes_informe_creado_el_idx` | USING btree (creado_el DESC) |
| `suscripciones_notificacion` | `suscripciones_notificacion_documento_idx` | UNIQUE USING btree (usuario_id, documento) WHERE (documento IS NOT NULL) |
| `suscripciones_notificacion` | `suscripciones_notificacion_persona_idx` | UNIQUE USING btree (usuario_id, persona_id) WHERE (persona_id IS NOT NULL) |
| `suscripciones_notificacion` | `suscripciones_notificacion_por_documento_idx` | USING btree (documento) WHERE (activa AND (documento IS NOT NULL)) |
| `suscripciones_notificacion` | `suscripciones_notificacion_por_persona_idx` | USING btree (persona_id) WHERE (activa AND (persona_id IS NOT NULL)) |
| `suscripciones_notificacion` | `suscripciones_notificacion_por_sociedad_idx` | USING btree (sociedad_id) WHERE (activa AND (sociedad_id IS NOT NULL)) |
| `suscripciones_notificacion` | `suscripciones_notificacion_sociedad_idx` | UNIQUE USING btree (usuario_id, sociedad_id) WHERE (sociedad_id IS NOT NULL) |
| `tipos_acto` | `tipos_acto_nombre_key` | UNIQUE USING btree (nombre) |
| `tipos_match_arca` | `tipos_match_arca_nombre_key` | UNIQUE USING btree (nombre) |
| `tipos_sociedad` | `tipos_sociedad_nombre_key` | UNIQUE USING btree (nombre) |
| `usuarios` | `usuarios_mail_key` | UNIQUE USING btree (mail) |
| `vinculos` | `idx_vinculos_cuit_juridico` | USING btree (cuit_juridico_fallback) |
| `vinculos` | `idx_vinculos_persona` | USING btree (persona_id) |
| `vinculos` | `idx_vinculos_soc_miembro` | USING btree (sociedad_miembro_id) |
| `vinculos` | `idx_vinculos_sociedad` | USING btree (sociedad_id) |
