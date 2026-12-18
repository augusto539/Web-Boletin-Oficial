# Plan — Cruces de estadísticas (MCP + anuarios) y ajustes del MCP tras la prueba real

Escrito el 2026-12-18, después de probar el conector desde Claude con
producción. **Implementado en local el mismo día** (sin commit): ver
"Estado" al final.

## Qué salió de la prueba

1. **"Bodega Atamisque S.A." tiene la ficha vacía en producción** (id 17281):
   sin socios, actos, CUIT ni fecha. No es un error del MCP: hay **828
   fichas así** (de 21.336), y solo 27 de ellas figuran como socias de otra
   sociedad. Las demás son restos del pipeline, que es dueño de la base.
   `buscar_sociedades` hoy las devuelve igual que a las fichas con datos, y
   el asistente cae en la vacía.
2. **"¿Cuántas S.A.S. en Godoy Cruz en 2025?"**: el dato existe (son **225**
   de las 243 sociedades de ese año y departamento; medido en producción con
   el mismo criterio del anuario), pero ni el MCP ni las páginas cruzan
   departamento con tipo. Los anuarios tienen las dos cosas por separado.
3. **"Sociedades de software de las últimas dos semanas"** falló por dos
   motivos:
   - `constituciones_recientes` devuelve 20 de 111 y no hay forma de pedir
     el resto.
   - La actividad (CLAE) **casi nunca está en las recientes**: 1 de 115 en
     los últimos 14 días. La actividad llega del padrón de ARCA cuando la
     sociedad ya tiene CUIT, semanas después. Lo único disponible para
     clasificarlas es el objeto social (todas lo tienen, unos 380
     caracteres en promedio), que en las S.A.S. suele ser un texto genérico
     con decenas de rubros.

## A. Datos: una tabla "cubo" de constituciones

Nueva tabla `informe_constituciones_cubo` (migración 060, en este repo,
igual que las demás `informe_*`):

| columna | |
|---|---|
| `anio`, `mes` | fecha de constitución, criterio de `SQL_CONSTITUCIONES` |
| `departamento_id` | NULL = sin domicilio cargado |
| `tipo_sociedad_id` | |
| `grupo_clae` | actividad principal (`orden = 1`), NULL = sin actividad |
| `cantidad` | |

- Se recalcula con los demás informes (cron de las 07:30). Cuesta unos
  0,3 s por día.
- Se calcula de antemano porque calcular un cruce en el momento tarda unos
  250 ms en la VM, y con el MCP abierto al público eso puede repetirse
  cientos de veces por minuto. Sobre el cubo, cualquier cruce tarda ~1 ms.
- Tamaño: como mucho una fila por combinación existente (menos de 15 mil
  filas, ~1 MB).
- Control: la suma del cubo por año tiene que dar igual que
  `informe_anuario.sociedades_constituidas`. Va como prueba en el recálculo:
  si no coincide, se loguea un error.

## B. MCP: `estadisticas_constituciones` con filtros y agrupación

Se amplía la herramienta existente en lugar de sumar otra (menos
herramientas = el asistente elige mejor). Parámetros nuevos, todos
opcionales:

- `desde_anio`, `hasta_anio`, `mes`
- `departamento`, `tipo` (acepta siglas, como ya hace `buscar_sociedades`),
  `actividad` (texto que se busca en el nombre del grupo CLAE)
- `agrupar_por`: `anio` | `mes` | `departamento` | `tipo` | `actividad`

Responde el total y, si se agrupa, la tabla (como mucho 30 filas, ordenadas).
Con filtro por actividad, avisa la cobertura: qué parte de las sociedades
del período tiene actividad cargada (en 2026 es baja, por lo explicado en el
punto 3). Sin parámetros responde lo mismo que hoy. Lleva el link al
anuario del año, o a `/informes` si el período abarca varios años.

Así, "¿cuántas S.A.S. en Godoy Cruz en 2025?" pasa a ser una sola llamada
con la respuesta exacta.

## C. MCP: `constituciones_recientes` completo

- **Resumen de toda la ventana, siempre:** total, por tipo y por
  departamento (calculado en el momento: como mucho 30 días, ~200 filas).
- **Paginado:** parámetro `pagina`, 25 por página, con `hay_mas`. Así el
  asistente puede recorrer las 111.
- **Extracto del objeto social** (primeros ~200 caracteres) en cada
  resultado, para que el asistente pueda clasificar sin abrir ficha por
  ficha.
- **Filtro `texto`:** busca en nombre y objeto social (sin acentos). La
  respuesta avisa que el objeto de muchas S.A.S. enumera decenas de rubros,
  así que una coincidencia no prueba que esa sea la actividad real.
- **Filtro `actividad`:** se aplica, pero se avisa que en las recientes casi
  no hay actividad cargada.

## D. MCP: fichas vacías y fechas imposibles

- `buscar_sociedades` manda al final las fichas sin actos ni vínculos y las
  marca con `sin_datos_publicados: true`, con una nota corta. No se ocultan:
  si es la única coincidencia, el usuario igual tiene que saber que existe.
- `ver_sociedad` de una ficha vacía lo dice explícitamente, para que el
  asistente no lo atribuya a "constituida antes de 2017".
- `fecha_constitucion` usa el mismo criterio que los anuarios. Hay fechas
  imposibles en la base (2027, 2201, 2203, 2206): esas se reemplazan por la
  primera publicación en lugar de mostrarse tal cual.

## E. Páginas de informes: el cruce en el anuario

**Recomendado:** una sección nueva en cada anuario, **"Departamento × tipo
societario"**:

- Tabla con filas por departamento y columnas S.A.S., S.A., S.R.L., Otros y
  Total, con sombreado por intensidad. En pantallas angostas se ven el
  total y la S.A.S., y el resto se abre.
- También en el HTML para crawlers (`seo.ts`), con frases como "En 2025 se
  constituyeron 225 S.A.S. en Godoy Cruz". Esas son las consultas de cola
  larga que hoy no responde ninguna página.
- También en el PDF descargable del anuario.

**Alternativa evaluada y descartada por ahora:** una página por
departamento y año (`/informes/anuario-2025/godoy-cruz`, unas 180 páginas).
Suma muchas URLs con poco contenido propio cada una, justo cuando Google
está indexando poco. Conviene esperar a que Search Console muestre
búsquedas de ese tipo. El cubo de la parte A ya deja todo listo para
hacerlas después sin tocar datos.

## F. Página `/ia`

- Pregunta 1: cambiar la sociedad por una con ficha completa. "Grupo Mod"
  **no existe** en la base. Candidatas con datos: Grupo Mdd S.A.S. (19
  vínculos), Grupo Allpa S.A.S. (8 vínculos, 3 actos) o Bodega Morato
  Gonzalez S.A.S. (6 vínculos, 3 actos, cambio de autoridades en 2026).
- Pregunta 4: queda, porque con C pasa a tener una respuesta útil. Igual se
  reformula a algo que el objeto social sí resuelve bien ("…que mencionen
  software en su objeto…").

## Orden y tamaño

1. D + F (chico, independiente).
2. A + B (migración, recálculo, herramienta).
3. C.
4. E (frontend + `seo.ts` + PDF).

Todo se prueba en local con curl y el cliente del SDK, igual que la fase 1.
Para el cubo, además se compara contra las cifras de producción medidas acá
(225 S.A.S. en Godoy Cruz 2025, sobre 243).

## Fuera de alcance (repo del pipeline)

- Las 828 fichas vacías: entender de dónde salen y si se pueden completar o
  limpiar.
- Las fechas de constitución imposibles en `sociedades.fecha_constitucion`.

## Estado (2026-12-18)

Hecho en local y probado (curl, cliente del SDK y navegador):

- **D + F:** fichas vacías marcadas (`sin_datos_publicados`) y penalizadas
  en el orden (restan 0,2 de parecido, en lugar de ir siempre al final: así
  una coincidencia exacta vacía sigue antes que un nombre apenas parecido);
  nota explícita en `ver_sociedad`; fechas imposibles reemplazadas con el
  criterio de los anuarios. Pregunta 1 de `/ia`: Grupo Mdd S.A.S.
- **A:** migración `060_informe_constituciones_cubo.sql` + recálculo en
  `informes.ts`, con control contra `informe_anuario` (coincide en todos
  los años).
- **Encontrado al armar A:** `sociedad_actividades` tiene varias filas con
  `orden = 1` en ~1.075 sociedades (ARCA conserva la actividad dada de baja
  junto a la activa). Todas las consultas con `JOIN … AND sa.orden = 1`
  contaban esas sociedades dos o más veces: el ranking de actividades de
  los anuarios en producción estaba inflado entre 5 y 10 % por año (2025:
  1.610 contra 1.535). Migración `061_actividad_principal.sql`: vista
  `sociedad_actividad_principal` (una por sociedad: la activa de menor
  orden, mismo criterio que ya usaba el admin). La usan ahora informes,
  directorio, pandemia, red, ficha, admin y MCP.
- **B:** `estadisticas_constituciones` con filtros (año/rango, mes,
  departamento, tipo, rubro) y `agrupar_por`, sobre el cubo, con aviso de
  cobertura de rubro. Sinónimos para rubros que el nomenclador de ARCA no
  nombra ("software" → programación y consultoría informática; "vino" →
  elaboración de bebidas).
- **C:** `constituciones_recientes` con resumen de toda la ventana, paginado
  de a 25, filtro `texto` (primero las que lo tienen en el nombre; extracto
  del objeto centrado en la palabra) y `actividad`. Ya no recorre toda la
  base: 10–20 ms.
- **E:** sección "Departamento × tipo societario" en el anuario (página,
  HTML para crawlers con dos frases de cola larga, y PDF).

Pendiente: deploy (CI aplica 060 y 061; el cubo se llena en el primer
recálculo al arrancar) y volver a probar las tres preguntas desde Claude.
