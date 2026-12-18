# Plan — Servidor MCP de INGcome (acceso desde asistentes de IA)

Escrito el 2026-12-18. Nada implementado. Es para decidir antes de tocar
código.

**Objetivo:** que Claude, ChatGPT y otros asistentes puedan consultar los
datos de INGcome de forma sencilla y que cada respuesta lleve al usuario a
la ficha del sitio. El objetivo es sumar tráfico, no reemplazar el sitio.

---

## 1. Expectativa realista de tráfico

- Un servidor MCP **no aparece solo** en los asistentes. Cada usuario tiene
  que agregarlo a mano (URL en "conectores" de Claude o "plugins" de
  ChatGPT), salvo que entre en los directorios oficiales. El público inicial
  son usuarios que ya conocen INGcome o lo encuentran en un directorio.
- El asistente lee la respuesta y **decide** si muestra el link. Para
  maximizar clics, cada resultado lleva su `url` y la respuesta dice
  explícitamente qué queda solo en el sitio (historial completo, grafo,
  PDF, notificaciones).
- Para tráfico desde IA "sin instalar nada", lo que más pesa sigue siendo
  que los buscadores de los asistentes (ChatGPT Search, Perplexity, Claude
  con búsqueda web) lean bien las fichas: eso ya lo cubre el trabajo de SEO
  hecho. El MCP es un complemento y un diferencial de producto.

## 2. Arquitectura

- **Dentro del backend actual**, no un servicio aparte: una ruta `POST /mcp`
  en el mismo Express, con el SDK oficial `@modelcontextprotocol/sdk`
  (TypeScript) y transporte **Streamable HTTP** (el estándar actual; el
  viejo HTTP+SSE quedó reemplazado). URL pública:
  `https://ingcome.com.ar/mcp`. Caddy ya pasa todo al contenedor `app`.
- **Sin estado** (stateless): cada llamada es independiente, no se guardan
  sesiones en memoria. Más simple y no crece la RAM con los clientes.
- **Solo lectura** y con el rol `boletin_api`, el mismo de PostGraphile.
  Así la RLS de `oculta` aplica sola: lo ocultado por habeas data no sale
  por el MCP sin escribir un solo `WHERE`. Nunca usar `boletin_auth` ni
  `boletin_admin` acá.
- Todas las herramientas marcadas `readOnlyHint: true`, con descripción
  clara en español y esquema de salida.
- Las consultas reutilizan lo que ya existe (búsqueda difusa con trigram,
  funciones de ficha, tablas de informes precalculadas, `metricas_red_*`).
  Nada de cálculo pesado en vivo: el grafo y la red se leen precalculados.

## 3. Qué datos se brindan

### Herramientas propuestas (v1)

| Herramienta | Entrada | Devuelve (máx.) |
|---|---|---|
| `buscar_sociedades` | nombre o CUIT de la **sociedad**; filtros opcionales: departamento, tipo, año de constitución | 10 resultados: nombre, tipo, CUIT, fecha de constitución, departamento, `url` |
| `ver_sociedad` | id | Ficha resumida: datos básicos, capital, objeto social (recortado), domicilio legal, socios y autoridades **vigentes** (nombre + rol), últimos 5 actos con fecha, posición en la red, `url` |
| `sociedades_mismo_domicilio` | id de sociedad | Hasta 20 sociedades con el mismo domicilio, con `url` (el ejemplo del documento: hoy hay un domicilio compartido por 94 sociedades) |
| `sociedades_vinculadas` | id de sociedad | Hasta 20 sociedades que comparten socios o autoridades (1 salto), con el nombre del nexo y `url` |
| `constituciones_recientes` | días (≤ 30), departamento y tipo opcionales | Hasta 20 constituciones, con `url` a la ficha y a `/sociedades/recientes` |
| `estadisticas_constituciones` | año, departamento o tipo | Cifras de las tablas de informes ya calculadas, con `url` al anuario o informe |
| `buscar_persona` | nombre y apellido | Hasta 5 coincidencias; de cada una, solo las sociedades donde figura: nombre de la sociedad, rol, desde/hasta y `url` de la sociedad (ver salvaguardas abajo) |

Todos los links llevan `?utm_source=mcp` para medir en Analytics el tráfico
que trae el MCP. La etiqueta canonical de cada página ya evita que Google
los cuente como duplicados.

### Qué NO se brinda

- **De personas físicas: nunca DNI, CUIT, fecha de nacimiento, domicilio ni
  domicilio electrónico**, aunque la ficha `/persona/:id` los muestre. Un
  dato que entra a la conversación de un asistente queda en los registros
  de un tercero (Anthropic, OpenAI) y fuera de nuestro control: si después
  alguien pide la baja, se oculta en el sitio pero no se puede borrar de
  ahí.
- **Búsqueda por DNI o CUIT de persona:** no. Es la consulta típica de
  quien quiere perfilar a alguien.
- Sin links a `/persona/:id` (ya están fuera de Google por `robots.txt`).
- Sin listados masivos: no hay herramienta que devuelva "todas las
  sociedades", y toda lista tiene tope (ver §5).

### Búsqueda por persona (decidido: opción B, 2026-12-18)

`buscar_persona` responde "¿en qué sociedades figura Fulano?", con estas
salvaguardas:

- **Pide nombre y apellido:** al menos dos palabras de 3 o más letras. Un
  apellido suelto ("García") no busca nada: evita listados masivos de
  personas.
- **Coincidencia estricta:** cada palabra buscada tiene que estar
  *completa* en el nombre (en cualquier orden, sin importar acentos), sin
  tolerancia a errores de tipeo. "Antonio Torre" no trae a "Antonio
  Torrecilla". Máximo 5 coincidencias; si hay más, la respuesta le pide al
  asistente que consiga el nombre completo.
- **No acepta números:** si el texto trae dígitos (DNI, CUIT) se rechaza.
- **Se apaga con el modo solo-admin** (Configuración del admin), igual
  que la búsqueda avanzada del sitio.
- **Nada de la persona:** ni DNI, CUIT, fecha de nacimiento ni domicilio.
  Ni siquiera el id interno ni un link a `/persona/:id`. Los homónimos se
  distinguen solo por sus sociedades ("Coincidencia 1", "Coincidencia 2").
- **El link es siempre a la ficha de la sociedad.**
- **Personas ocultas no aparecen** (RLS de `boletin_api`), igual que en el
  sitio.
- **El registro de uso no guarda el nombre buscado,** solo que hubo una
  búsqueda de persona y cuántas coincidencias dio.
- La política de privacidad tiene que mencionar este canal antes de
  publicarlo.

## 4. Costo en el servidor

Datos de hoy (VM de 1 CPU y 956 MB de RAM): carga promedio 0,2; la web usa
96 MB, Postgres 89 MB y quedan ~450 MB disponibles. La base pesa 120 MB.

**Rendimiento por llamada (estimado):**
- Cada herramienta hace de 1 a 4 consultas. La búsqueda difusa por nombre
  medida en producción tarda ~30 ms; las lecturas por id usan índices y
  tardan pocos ms. Total por llamada: **10–80 ms** de base, más el armado
  de la respuesta.
- Respuestas de **1–8 KB**: ancho de banda despreciable.
- Capacidad aproximada: con 1 CPU, varias decenas de llamadas por segundo
  antes de notar algo en la web. El volumen esperado al principio son
  cientos por día, muy lejos de ese techo.
- `sociedades_mismo_domicilio` no compara `domicilio_id` (la misma
  dirección está cargada muchas veces con textos distintos) sino una clave
  "calle + número" sacada del texto, sin piso ni oficina. Si el domicilio no
  tiene calle y número ("Provincia de Mendoza", que junta ~100 sociedades
  sin relación) o es sobre una ruta, no compara. Prefiltra por el número con
  LIKE: 10–90 ms en local.

**Memoria:** el SDK suma unos 15–25 MB al proceso de Node (estimado, a
medir al implementarlo). Al ser stateless, no crece con la cantidad de
clientes.

**Almacenamiento:** una tabla de uso anónima, igual que `uso_busquedas`:
herramienta, hora redondeada, cantidad de resultados, cliente (Claude,
ChatGPT u otro, según lo que declara al conectarse) y duración. Unos 100
bytes por fila con índice: a 1.000 llamadas por día son **~35 MB por año**,
con borrado automático a los 12 meses. Sin IP ni texto de búsquedas de
personas.

## 5. Abuso y límites

- Las llamadas de Claude y ChatGPT salen de **sus** servidores, no de la
  computadora del usuario (a confirmar al implementarlo). El límite por IP
  de la web no distingue usuarios ahí: miles de personas compartirían la
  IP de Anthropic.
- Por eso, tres límites:
  1. **Global:** por ejemplo 300 llamadas por minuto entre todos, para que
     el MCP nunca pueda tumbar la web.
  2. **Por IP:** por ejemplo 60 por minuto, contra quien se conecte
     directo con un script.
  3. **Por respuesta:** topes de filas (10–20) y sin paginar más allá de
     unas pocas páginas, así copiar la base entera por acá es más lento que
     leer el sitemap, que ya es público.
- Riesgo residual: alguien puede igual recorrer muchas fichas de a una.
  Es el mismo riesgo que ya tiene el sitio con el HTML público.

## 6. Autenticación y cobro

- **v1 sin login (authless). Decidido el 2026-12-18.** Es lo único
  compatible con "sumar tráfico": cualquiera pega la URL y funciona. Hay que confirmar al implementarlo que
  Claude y ChatGPT aceptan conectores sin autenticación en todos los planes.
- **Cobrar por uso**, como dice el documento original, exige OAuth con la
  cuenta de INGcome: un servidor de autorización con registro de clientes
  (Dynamic Client Registration o Client ID Metadata Documents, que es lo
  que hoy recomienda OpenAI). Es bastante más trabajo que el MCP en sí.
- Propuesta: v1 gratis con límites y medir uso. Si hay demanda, v2 con
  OAuth: herramientas o topes extra para cuentas pagas.

## 7. Difusión

- Página en el sitio, por ejemplo `/ia`, con la URL y los pasos para
  agregarlo en Claude y en ChatGPT.
- Publicarlo en el registro oficial de MCP (registry.modelcontextprotocol.io)
  y postularlo a los directorios de conectores de Anthropic y de OpenAI
  (requisitos a revisar al momento de postular).
- Un `llms.txt` en la raíz que describa el sitio y mencione el MCP.

## 8. Medición

- Sección en el panel admin (Estadísticas): llamadas por día, por
  herramienta y por cliente; búsquedas sin resultados.
- En Analytics, el tráfico con `utm_source=mcp`: es el número que dice si
  cumple el objetivo.

## 9. Fases

1. **v1 (base):** ruta `/mcp`, las 7 herramientas, límites, tabla de uso,
   pruebas con el MCP Inspector y con Claude y ChatGPT reales.
   *Hecho en local (2026-12-18):* `backend/src/mcp.ts`, migración
   `059_uso_mcp.sql`, montado en `server.ts`. Probado con curl y con el
   cliente oficial del SDK. Falta: probar desde Claude y ChatGPT reales
   (necesita estar en producción).
2. **Difusión:** página `/ia`, `llms.txt`, registro y directorios,
   actualización de la política de privacidad.
   *Hecho en local (2026-12-18):* página `/ia` (React + HTML para crawlers en
   `seo.ts`, en el sitemap del directorio), sección MCP en `llms.txt`,
   privacidad y términos actualizados, pregunta nueva en el FAQ de la
   portada, link en el footer, `deploy/mcp-registry/server.json` validado y
   ruta `/.well-known/mcp-registry-auth`. Falta, con el sitio en producción:
   generar la clave y publicar en el registro, y postular al directorio de
   Anthropic (pasos y textos en `deploy/mcp-registry/README.md`).
3. **Medición:** sección en el admin.
4. **v2 (si hay demanda):** OAuth con la cuenta de INGcome y cobro.

## 10. Decisiones (2026-12-18)

1. Personas: **opción B**, con las salvaguardas de §3.
2. v1 **gratis y sin login**.
3. `buscar_sociedades` **acepta CUIT de sociedad**. Devuelve también
   sociedades dadas de baja, marcadas como tales (criterio por defecto;
   cambiar si se prefiere solo activas).
