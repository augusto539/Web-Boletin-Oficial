# Plan de mejora de la landing (ingcome.com.ar)

> Estado: Fases 0, 1 y 2 implementadas (18/12/2026, sin desplegar; la Fase 2 sin el
> punto 20, que hace el usuario); la Fase 3, propuesta.
> Relevamiento del 18/12/2026.
>
> Base del análisis: producción (imagen `0f6cf20`, migraciones hasta la 059),
> los tres repos (web, pipeline y job diario), el documento «Qué hacer con lo
> construido» (diciembre de 2026) y una mirada a la competencia. Las cifras de
> producción salen de consultas de solo lectura de ese día (anexo A). Lo que es
> hipótesis está marcado como tal.

---

## 1. Resumen

**La landing está bien hecha, pero vende el producto de julio.** Desde
entonces se sumaron:

- 21 informes y 10 anuarios;
- el directorio;
- las alertas por mail;
- las descargas;
- desde hoy, el acceso desde asistentes de IA.

La landing no muestra casi nada de eso. Tiene un solo llamado a la acción (el
buscador) y ningún link a un informe.

Hay tres problemas de fondo:

1. **Para todo lo que no ejecuta JavaScript, la home está vacía.**
   - Es la única página importante sin HTML de servidor: no tiene canonical,
     Open Graph, JSON-LD ni contenido.
   - Compartida por WhatsApp o LinkedIn, no muestra título ni imagen.
   - Los crawlers de IA la ven en blanco.
   - No figura en ningún sitemap.
2. **El argumento de diferenciación quedó viejo.** La sección «Por qué acá y
   no en otro lado» dice que los buscadores nacionales no leen el Boletín de
   Mendoza. indicadores.ar lo lee: según su página de planes, desde 2000. Además
   tiene fichas, API, servidor MCP y plan pago (§6).
3. **No hay camino de conversión.** En cinco meses hubo 12 usuarios
   registrados, 1 lead, 0 alertas creadas y 0 pedidos de informe (§3).

A eso se suma un error de SEO que es también de privacidad. `robots.txt`
bloquea `/persona/`, así que Google nunca ve el `noindex` de esas páginas.
Mientras tanto, las fichas de sociedad las enlazan con el nombre completo de
la persona como texto del link (§5.2).

**Qué propongo, en orden:**

- **Fase 0, técnica (1-2 días):** HTML de servidor para la home, sitemap,
  arreglo de `robots.txt`, textos que prometen de más y eventos de medición.
- **Fase 1, contenido (1 semana):** reordenar la landing alrededor de «lo que
  pasa hoy en Mendoza», con datos que ya existen. Son las constituciones del
  día, el ritmo semanal y mensual, el mapa por departamento, los informes, las
  alertas y la IA.
- **Fase 2, producto (2-4 semanas):** el Índice mensual de creación de
  sociedades (la idea creativa n.º 1 del documento de diciembre), las listas
  de espera para el Radar pago y las autoridades vigentes, y páginas de
  confianza (quiénes somos, metodología, cómo citarnos).

Hay una ventana que conviene no perder. 2026 cierra en dos semanas y el
anuario 2026 ya está en vivo. La primera semana de enero es el mejor momento
para la primera nota de prensa con el número del año, con el método validado
antes (§7, bloque B).

---

## 2. Qué hay en línea hoy

### 2.1 Inventario de los tres repos en producción

| Capa | Estado al 18/12/2026 |
|---|---|
| Datos | 2.453 boletines, del 20/01/2017 al 18/12/2026 (el de hoy ya está cargado). 21.336 sociedades visibles, 38.374 personas, 85.248 vínculos y 23.168 actos. El 97 % de los actos son constituciones. |
| Ingesta (repo `job-diario-boletin-oficial`) | Job diario de lunes a viernes a las 06:30 de Mendoza. El job semanal de ARCA está instalado, pero su timer (`job-semanal-arca.timer`) está **deshabilitado**. Backup diario y reinicio semanal activos. |
| Web (este repo) | Imagen `0f6cf20` (servidor MCP), desplegada hoy; migraciones aplicadas hasta la 059. |
| Producto | Ver la lista debajo de la tabla. |
| SEO | HTML de servidor por ruta en `backend/src/seo.ts` para fichas, informes, directorio y `/ia`. `robots.txt`, `llms.txt` e imágenes OG por informe. Sitemaps con 20.797 fichas, 32 URLs de informes y 912 páginas de directorio. |
| Análisis (repo del pipeline) | `PLAN_extraccion_19550.md`: sin commitear; la sección 19.550 no está en producción. `PLAN_job_semanal_ARCA.md`: el código vive en el repo del job. `PLAN_ideas_informes_seo.md`: de ahí salieron los informes publicados. |

Lo que ofrece el producto hoy:

- buscador por nombre o CUIT;
- fichas de sociedad y de persona, con grafo y posición en la red;
- exploración del grafo;
- directorio por departamento, año, actividad y letra;
- constituidas recientemente;
- 21 informes y 10 anuarios;
- alertas por mail, que siguen una sociedad, una persona o un documento que
  todavía no apareció;
- descargas en PDF y Excel;
- el formulario «¿Qué informe estás buscando?»;
- acceso para IA (`/ia` y `/mcp`);
- panel de administración.

### 2.2 Qué de eso muestra la landing

| Pieza en producción | En la landing hoy |
|---|---|
| Buscador de sociedades | Sí, en el hero |
| Cifras de la base | Sí («La base, en números») |
| Grafo | Sí, demo en vivo de Grupo Mdd S.A.S. |
| Directorio | Un link debajo de las cifras |
| Constituidas recientemente | No (solo en el footer) |
| 21 informes y 10 anuarios | No (solo el ítem «Informes» del menú) |
| Alertas por mail | No (solo el ítem «Notificaciones» del menú) |
| Descargas en PDF y Excel | No |
| Acceso desde asistentes de IA | Una pregunta del FAQ y un link en el footer |
| «¿Qué informe estás buscando?» | No |
| Para qué sirve registrarse | No se explica. Las descargas y las alertas piden cuenta (`useAccionConSesion`), pero la landing nunca lo dice. |
| Búsqueda de personas | No. La etiqueta del hero dice «razón social, nombre o CUIT/DNI», pero ese buscador solo busca sociedades. |

---

## 3. Qué dicen los datos de uso

El documento de diciembre pedía, como tarea de la semana 1, mirar en
producción las tablas de demanda. Esto es lo que hay, en agregados y sin datos
personales:

| Indicador | Valor |
|---|---|
| Usuarios registrados, sin admins | 12 desde julio, entre 1 y 3 por mes |
| Mails para la «Radiografía trimestral» | 1, de noviembre |
| Alertas creadas | 0, y 0 mails de alerta enviados |
| Pedidos de informe | 0 |
| Búsquedas con sesión (sin admins) | 76: 56 en septiembre, 13 en octubre y 7 en noviembre. Cada mes son de un solo usuario; 3 usuarios distintos en total. |
| Búsquedas por CUIT | 10, de las cuales 9 no tuvieron resultado |
| Descargas con sesión (sin admins) | 6: 5 fichas en PDF y 1 informe |
| Uso anónimo y MCP (migraciones 058 y 059) | En cero: se desplegaron hoy |

**Lectura.** Todavía no hay demanda medible. Eso ordena todo lo demás: antes
de construir producto nuevo (19.550, radar pago, KYB), la landing tiene que
conseguir tráfico y convertirlo.

Dos preguntas que estos datos no responden:

- **Cuánto tráfico llega.** GA4 está activo y el evento `buscar` distingue
  `ubicacion: landing`. Desde acá no tengo acceso a GA4.
- **Cuánto se pierde en la landing.**

En 30 días, las tablas de uso anónimo van a dar la primera foto de qué se busca
y cuánto queda sin resultado.

Las búsquedas por CUIT sin resultado tienen una causa estructural: solo el
57 % de las sociedades de la base tiene CUIT (12.172 de 21.336). Las más
nuevas todavía no lo tienen en ARCA, y las de otras provincias no están en la
base. El estado vacío del buscador es un callejón sin salida justo donde más
gente cae (§8).

---

## 4. Diagnóstico, sección por sección

### Hero

- **Qué funciona.** El título es claro y propio («Quién es socio de quién en
  Mendoza»), y el buscador está arriba.
- **Problemas.**
  - La bajada y el buscador entran con animación a los 0,9 s y 1,05 s, más
    0,7 s de transición. La acción principal tarda casi 2 segundos en estar
    disponible.
  - La etiqueta «Buscá por razón social, nombre o CUIT/DNI» promete búsqueda
    de personas y por DNI que ese buscador no hace. Quien escribe un nombre de
    persona o un DNI recibe «No encontramos sociedades».
  - En celular el buscador queda al pie de la primera pantalla y el
    placeholder se corta. «Registrarse» queda escondido en el menú.
  - No hay un segundo llamado a la acción ni una señal de que la base está
    viva.
- **Propuesta.**
  - Sacar la demora de entrada del buscador.
  - Alinear la etiqueta con lo que hace («Buscá una sociedad por nombre o
    CUIT»). Sumar personas es otra opción; esa decisión es tuya.
  - Debajo, ejemplos para tocar: rubros o tipos de sociedad, nunca personas.
  - Una línea viva: «Esta semana se publicaron 63 sociedades nuevas · verlas».
  - Un segundo llamado a la acción: «Seguí una sociedad y te avisamos por mail».

### Cinta (Ticker)

- **Problema.** Es decorativa (`aria-hidden`) y anuncia «Cesiones de cuotas»,
  «Aumentos de capital» y «Autoridades». En toda la base hay 33 cesiones y 11
  aumentos de capital sobre 23.168 actos.
- **Propuesta.** Reemplazarla por una cinta real con las últimas sociedades
  constituidas, con tipo y departamento: «Ejemplo S.A.S. · Luján de Cuyo».
  - Es el adelanto gratis del Radar.
  - Le da a la página un movimiento que es información y no adorno.
  - Muestra solo sociedades, nunca personas.

### La base, en números

- **Qué funciona.** Cifras grandes y la fecha del último boletín, que hoy es
  la de hoy.
- **Problemas.**
  - Las cifras se piden desde el navegador y cuentan desde cero. En una
    pestaña en segundo plano la animación quedó congelada en «2.046
    sociedades». Un crawler que renderiza puede capturar un valor intermedio.
  - «Actos societarios publicados» (20.959) repite casi lo mismo que
    «sociedades», porque el 97 % de los actos son constituciones.
  - No dice nada del ritmo.
- **Propuesta.**
  - Que las cifras vengan en el HTML del servidor.
  - Cambiar «actos» por una cifra de ritmo: «226 sociedades nuevas en los
    últimos 30 días».
  - Sumar «2.453 boletines leídos desde 2017».
  - Dejar la fecha como «Actualizado hoy».

### Qué encontrás (con la demo del grafo)

- **Qué funciona.** El grafo en vivo es lo más vistoso de la página.
- **Problemas.**
  - «Historial de actos: constituciones, cesiones, aumentos de capital» y
    «autoridades» prometen más de lo que hay. Mientras la sección 19.550 no
    esté en producción, las autoridades son las designadas al constituir. El
    historial de casi todas las sociedades es solo la constitución.
  - No menciona las alertas, las descargas ni los informes.
- **Propuesta.**
  - Ajustar el texto a lo que hay: «socios fundadores y autoridades designadas
    en la constitución, con link al edicto».
  - Sumar tarjetas de alertas, descargas e IA.
  - Agregar un «Próximamente: autoridades vigentes y cambios de cada sociedad»
    con botón «Avisame». Mide la demanda de 19.550 antes de pagar la
    extracción.

### Por qué acá y no en otro lado

- **Problema.** El argumento central ya no es cierto (§6).
- **Propuesta.** Reescribirla con diferenciales verificables (§6, punto 1).

### Para quién

- **Problemas.** Son tres segmentos, ninguno con una acción concreta. Faltan
  prensa e investigación, instituciones, plataformas y desarrolladores, y
  emprendedores.
- **Propuesta.** Seis perfiles, cada uno con su llamado a la acción (§7,
  bloque H).

### Radiografía societaria (formulario de mail)

- **Problema.** Promete un informe trimestral que nunca salió, y juntó 1 mail.
- **Propuesta.**
  - Reemplazarla por el Índice mensual (§7, bloque B), con la última edición
    a la vista ahí mismo.
  - Aclarar la frecuencia y qué se hace con el mail, con link a la política
    de privacidad.

### Datos públicos, manejados en serio

- **Qué funciona.** Está bien planteada.
- **Detalle.** El Boletín aparece con tres direcciones distintas: una en la
  landing y el footer, otra en `llms.txt` y otra en los links de las fichas.
  Conviene unificarlas.
  - Landing y footer: `informacionoficial.mendoza.gob.ar`.
  - `llms.txt`: `boletinoficial.mendoza.gov.ar`.
  - Fichas: `boe.mendoza.gov.ar`.

### Preguntas frecuentes

- **Problemas.**
  - «Estamos terminando de cargar el historial completo desde 2017» quedó
    viejo: la base está completa desde el 20/01/2017.
  - Faltan preguntas: «¿En qué se diferencian de otros buscadores?», «¿Qué no
    tienen todavía?» (autoridades vigentes, concursos y quiebras), «¿Me avisan
    si una sociedad cambia?», «¿Puedo citar los datos? ¿Cómo?» y «¿Para qué
    sirve registrarme?».

### Footer

- **Problemas.** No hay forma de contacto (solo el mail de privacidad), ni
  «Quiénes somos», ni links a informes. Para prensa, instituciones y clientes
  de empresa, la falta de contacto es un callejón sin salida.
- **Contraste.** El competidor tiene «Contacto», «Quiénes somos» y FAQ en el
  footer.

---

## 5. SEO

### 5.1 La home no tiene HTML de servidor

**Qué medí.**

- `curl https://ingcome.com.ar/` devuelve 1.816 bytes con el
  `<div id="root"></div>` vacío.
- Tiene solo el título genérico («INGcome | Sociedades de Mendoza») y la
  descripción. No tiene canonical, Open Graph, Twitter Card ni JSON-LD.
- `seoRouter` tiene rutas para `/sociedad`, `/persona`, `/informes/*`,
  `/sociedades/*` e `/ia`, pero no para `/`, que sirve `express.static` con el
  `index.html` pelado.
- La imagen `frontend/public/og/sitio.png` existe, pero nunca se usa para la
  home.
- La home no está en ningún sitemap.

**Por qué importa.**

- Google ejecuta JavaScript, pero en una segunda pasada.
- Las vistas previas de WhatsApp, LinkedIn, X y Facebook no lo ejecutan.
- Los crawlers de IA más grandes tampoco: según
  [Vercel](https://vercel.com/blog/the-rise-of-the-ai-crawler), GPTBot y
  ClaudeBot no renderizan JavaScript (Gemini y AppleBot sí).
- El HTML inicial de la home no tiene ni un link. La página con más autoridad
  del sitio no le pasa nada a ninguna otra hasta que alguien la renderiza.

**Propuesta.** Agregar `seoRouter.get("/")` con el mismo patrón que
`/sociedades` (`renderHtml` y `contentHtml`).

- **title** (unos 60 caracteres): «Sociedades de Mendoza: socios, autoridades y
  CUIT | INGcome».
- **description**, armada con cifras vivas: «Buscá entre 20.797 sociedades de
  Mendoza: socios, autoridades y actos del Boletín Oficial desde 2017,
  actualizado cada mañana hábil. Gratis.»
- **canonical** `https://ingcome.com.ar/`, más Open Graph y Twitter Card con
  `og/sitio.png`. También puede ser una imagen nueva con las cifras.
- **JSON-LD:**
  - `Organization`: nombre, url, logo y mail de contacto; `sameAs` cuando haya
    redes.
  - `WebSite`: nombre y `alternateName`, para el nombre del sitio en Google.
    No vale la pena el `SearchAction`, porque Google
    [sacó el cuadro de búsqueda en noviembre de 2024](https://developers.google.com/search/blog/2024/10/sitelinks-search-box).
  - `Dataset` para el corpus completo, con descripción, cobertura temporal y
    espacial, autor y fuente. Lo vuelve encontrable en Google Dataset Search y
    suma para el paper P2.
- **contenidoHtml:**
  - el H1 y la bajada;
  - las cifras;
  - las **últimas 20 constituciones con link a su ficha**, para que las fichas
    nuevas se descubran todos los días desde la página más fuerte del sitio;
  - links a informes destacados, a los 18 departamentos del directorio y a
    `/ia`;
  - las preguntas frecuentes en texto.
- **Sitemap:** sumar `/`, con `lastmod` igual a la fecha del último boletín.
- **Para medir después:** LCP y CLS. El patrón ya se usa en fichas e informes,
  pero la home es la página más sensible.

### 5.2 `robots.txt` le esconde a Google el `noindex` de `/persona/`

**Qué hay hoy.**

- `robots.txt` tiene `Disallow: /persona/`.
- Las páginas de persona responden `noindex, follow`.
- El HTML de servidor de las fichas de sociedad, y el de los informes de
  nicho, enlazan a `/persona/{id}` con el nombre completo como texto del link.

**El problema.** Google no puede rastrear una URL bloqueada, así que nunca lee
su `noindex`. Si otras páginas la enlazan, la URL puede quedar indexada sin
contenido; así lo explica la
[documentación de Google sobre noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing).
Hay miles de links internos apuntando ahí. Es justo lo que el `noindex` buscaba
evitar (Ley 25.326).

**Cómo verificarlo.** En Search Console, Páginas, revisar «Indexada, aunque
bloqueada por robots.txt».

**Arreglo.** Dejar que Googlebot y Bingbot entren a `/persona/` para que vean
el `noindex`, y mantener el bloqueo para el resto, crawlers de IA incluidos:

```
User-agent: Googlebot
User-agent: Bingbot
Disallow: /admin
Disallow: /login
Disallow: /registro
Disallow: /notificaciones
Disallow: /olvide-contrasena
Disallow: /restablecer-contrasena

User-agent: *
Disallow: /admin
Disallow: /login
Disallow: /registro
Disallow: /notificaciones
Disallow: /olvide-contrasena
Disallow: /restablecer-contrasena
Disallow: /persona/

Sitemap: https://ingcome.com.ar/sitemap.xml
```

Google aplica el grupo más específico para su user agent, por eso el grupo de
Googlebot repite los demás `Disallow`. Conviene sumar dos cosas:

- el header `X-Robots-Tag: noindex` en `/persona/*`;
- opcionalmente, `rel="nofollow"` en los links a personas del HTML de
  servidor, para que se rastreen menos.

### 5.3 Resto del sitio

- **Títulos en la SPA.** `document.title` nunca cambia al navegar dentro del
  sitio. El título de la pestaña queda viejo y GA4 registra el `page_title`
  equivocado en cada navegación interna. Se arregla con un hook `useTitulo()`
  que use los mismos títulos que `seo.ts`.
- **IndexNow.** Entran unas 12 fichas nuevas por día hábil (226 en 30 días).
  Avisar a IndexNow después de cada carga llega a Bing, Yandex, Naver, Seznam
  y Yep. Google no lo usa
  ([indexnow.org](https://www.indexnow.org/searchengines)). Sumar también Bing
  Webmaster Tools, que importa la configuración de Search Console.
- **Search Console.** Revisar cuántas de las 20.797 fichas están indexadas,
  qué consultas traen gente a la home y el reporte de §5.2. Esto lo tenés que
  mirar vos; yo no tengo acceso.
- **Registro MCP y directorios.** `deploy/mcp-registry/README.md` ya está
  listo, y el servidor quedó en producción hoy. Publicarlo da descubrimiento y
  links entrantes. [glama.ai ya lista el MCP del competidor](https://glama.ai/mcp/connectors/ar.indicadores/empresas).
- **Velocidad.** El bundle principal pesa 562 KB (182 KB comprimido) y la
  home lo baja entero, con framer-motion incluido para las animaciones del
  hero. Es prioridad baja frente a lo anterior; la regla práctica es no sumar
  más animación.
- **FAQPage.** No vale la pena agregarlo esperando resultados enriquecidos:
  Google los
  [limitó a sitios de gobierno y salud en agosto de 2023](https://developers.google.com/search/blog/2023/08/howto-faq-changes).
  El texto del FAQ en el HTML sí sirve para buscadores y asistentes de IA.
- **Palabras clave.** No tengo una herramienta de volumen de búsqueda. Las
  consultas objetivo de la home son hipótesis, a confirmar con Search Console:
  «sociedades de Mendoza», «buscar sociedad por CUIT Mendoza», «socios de una
  empresa Mendoza», «sociedades constituidas Mendoza», «Boletín Oficial
  Mendoza sociedades» y «SAS Mendoza».

---

## 6. Competencia: el «Por qué acá» ya no se sostiene

Lo que muestra indicadores.ar en sus propias páginas (leídas el 18/12/2026:
[home](https://indicadores.ar/), [planes](https://indicadores.ar/pro),
[API](https://indicadores.ar/api-empresas),
[escribanos](https://indicadores.ar/casos-de-uso/escribanos),
[ficha de ejemplo de Mendoza](https://indicadores.ar/empresa/30709636614-soca-s-a)):

- **Cobertura.** Las 24 jurisdicciones. Para Mendoza declara 387 mil
  publicaciones desde 2000. Sus cifras no son del todo consistentes entre
  páginas: 1,3 millones de empresas en una, 1,5 millones en otra.
- **Ficha.** Datos de ARCA y del BCRA, directorio vigente, personas
  vinculadas, juicios, listas de sanciones y red societaria. También historia
  societaria con link al boletín (incluido el de Mendoza) y un score de riesgo
  que solo se ve en Pro.
- **Modelo.**
  - Plan gratis con publicidad, hasta 3 CUITs seguidos y 2 PDF por mes.
  - Pro a $29.900 por mes y Estudio a $99.000 por mes.
  - API por créditos, de $25 a $40 por consulta.
  - MCP con API key.
- **Home.**
  - Buscador de empresas y personas, y cifras.
  - «Novedades del registro en vivo» y un resumen semanal: 619 empresas
    nacidas entre el 12 y el 18/12.
  - Casos de uso por profesión y una suscripción por mail.

**Implicancias.**

1. **Reescribir el «Por qué acá».** Sin nombrar a nadie, con diferenciales que
   se pueden verificar:
   - **Mendoza a fondo.** Socios y autoridades de 20.374 sociedades mendocinas
     (el 95 % de la base), cada uno con link al edicto que lo publicó. El
     Registro Nacional de Sociedades lista 57.661 sociedades con domicilio en
     Mendoza, pero sin socios ni autoridades.
   - **Análisis, no solo fichas.** 21 informes y 10 anuarios con método
     explicado.
   - **Gratis, sin publicidad y sin muro** para la ficha completa.
   - **IA sin cuenta.** El servidor MCP no pide API key ni créditos.
   - **Privacidad como regla.** Las personas no se indexan y no hay score
     crediticio (el art. 26 de la Ley 25.326 regula esa actividad). Hay
     registro de supresiones y las estadísticas de uso son anónimas.
2. **Revisar supuestos del documento de diciembre.**
   - **M1 (KYB).** El «hueco provincial» es más chico: ya hay un jugador local
     que vende API por CUIT para las 24 jurisdicciones.
   - **M8 (MCP).** Ya no es único; la diferencia de INGcome es que es gratis y
     sin key.
   - **Radar (B).** Hay un precio de referencia en pesos: Pro a $29.900 por
     mes, con 25 CUITs y alertas en el día.
3. **Medir antes de suponer.** Tomar 50 sociedades mendocinas de 2025-2026 al
   azar y comparar ambos sitios en tres cosas: quién tiene los socios, quién
   tiene el último acto y con cuántos días de demora. Eso dice dónde INGcome es
   mejor de verdad. Mi hipótesis, a verificar: socios de las S.A.S. nuevas y
   velocidad. La mediana entre firma y publicación es de 4 días en 2026.

---

## 7. Qué agregar para llamar la atención

Todo sale de datos que ya están en la base, salvo donde se aclara.

**A. «Mendoza hoy», debajo del hero.** Una línea viva y la cinta real de
constituciones.

- Hoy: 63 sociedades en los últimos 7 días y 226 en los últimos 30.
- Fuente: `/sociedades/recientes`, que ya existe.
- Es la versión gratis del Radar.

**B. Índice mensual de creación de sociedades** (idea creativa n.º 1 del
documento).

- La cifra del mes y un gráfico de 13 meses, publicados en una fecha fija, por
  ejemplo el quinto día hábil.
- Su página propia (`/informes/indice-mensual`) lleva un archivo por mes, que
  además sirve para SEO: «sociedades constituidas en Mendoza en noviembre de
  2026».
- Reemplaza al formulario de la Radiografía.
- **Método (cerrado el 18/12/2026, ver §13):** mes de la **primera
  publicación** del edicto de constitución. Así la cifra de un mes queda
  cerrada apenas termina el mes; por fecha de contrato seguiría creciendo
  semanas con los edictos tardíos. El anuario cuenta por contrato, así que
  pueden diferir.
- La cifra «+9 % del Registro Nacional» de la primera versión de este plan era
  un artefacto: el Registro tarda en dar de alta las sociedades nuevas y
  octubre-diciembre de 2026 todavía están muy incompletos ahí. Comparando
  enero-septiembre, las dos fuentes dan 2026 bien arriba de 2025: +24 % la
  base, +18 % el Registro (§13).

**C. El dato del mes.** Una tarjeta rotativa con un hallazgo y link a su
página.

| Hallazgo | Fuente | Página hoy |
|---|---|---|
| 95 % de las sociedades nuevas son S.A.S. (214 de 226 en 30 días) | Medido hoy | Faltaría |
| Mediana de 4 días entre firma y publicación (2026) | Medido hoy | Faltaría |
| 46,7 % de las constituciones de 2025 con objeto social de plantilla | Documento de diciembre, 3.3 | Faltaría |
| 6 de cada 10 sociedades de 2017-2019 hoy figuran como empleadoras (foto única, no panel) | Documento de diciembre, 3.4 | Faltaría |
| 1 de cada 4 sociedades nuevas tiene un socio que fundó otra en los 4 años previos | Documento de diciembre, 3.6 | Faltaría |
| El Decreto 209/2024 y el traspaso de S.A. a S.A.S. | «¿La economía crea sociedades?» | Existe |
| La pandemia frenó las constituciones | Informe de pandemia | Existe |

Cada dato puede tener su imagen para compartir: ya existe
`frontend/scripts/generar_og.py`.

**D. Informes destacados.** Tres tarjetas, una por tipo: el último estudio
fechado, un informe en vivo y un nicho. Cada una con el hallazgo principal, la
imagen OG que ya existe y «ver todos».

**E. Mapa de los últimos 30 días por departamento.**

- Hoy: Capital 46, Guaymallén 40, Luján de Cuyo 25, Godoy Cruz 25, San Rafael
  19, Las Heras 17, Maipú 15 y el resto con menos.
- `MapaMendoza.tsx` ya existe.
- Cada departamento enlaza a su página del directorio: son 18 páginas locales
  para SEO.

**F. «Seguí a tus clientes».** Explica las alertas por mail, que tienen 0
usuarios porque casi nadie sabe que existen.

- Muestra un ejemplo del mail de aviso.
- Botón: «Crear una alerta gratis».
- El backend ya permite seguir un CUIT o DNI que todavía no está en la base
  (`autoVincularPorDocumento` en `notificaciones.ts`).

**G. «Preguntale a tu IA».** El MCP está en producción desde hoy.

- Un ejemplo de pregunta y respuesta.
- Un link a `/ia`.
- El diferencial: gratis y sin cuenta.

**H. Para quién, con un llamado a la acción por perfil.**

| Perfil | Llamado a la acción |
|---|---|
| Estudios contables | Alertas sobre la cartera |
| Escribanías y abogados | Ficha con link al edicto y descarga en PDF |
| Prospección comercial | Constituidas recientemente y Radar |
| Prensa e investigación | Informes y «cómo citarnos» |
| Instituciones y municipios | Informes a medida (`solicitudes_informe` ya existe) |
| Plataformas y desarrolladores | MCP y contacto para datos o API |

**I. Cómo lo hacemos.** Una sección de confianza:

- 2.453 boletines leídos desde 2017;
- extracción automatizada con IA;
- cada dato con link al edicto;
- errores conocidos y cómo reportarlos;
- link a una página de metodología.

La historia de «USD 118 por una década» del documento de diciembre es un buen
argumento para talleres (M7). En la home puede restarle valor a la percepción
de un producto de datos. **Decisión tuya.**

**J. Próximamente, con lista de espera.** Autoridades vigentes y cambios
(19.550), y concursos y quiebras.

- Botón «Avisame cuando esté».
- Mide la demanda antes de pagar la extracción. Es el mes 1 del documento.

**K. Radar Pro, con lista de espera.** Filtros por rubro y departamento, y
alerta diaria.

- Botón «Sumarme».
- Mide la disposición a pagar antes de construir el cobro. Es el mes 2 del
  documento.

---

## 8. Conversión y medición

- **Estado vacío del buscador.** Hoy dice «No encontramos sociedades por ese
  CUIT» y termina ahí. Propuesta: «No está en la base de Mendoza. Puede ser de
  otra provincia, anterior a 2017 o tan nueva que ARCA todavía no le asignó
  CUIT. [Avisame si aparece]».
  - El backend ya lo soporta.
  - Con el 43 % de las sociedades sin CUIT, ese mensaje va a aparecer seguido.
- **Explicar para qué sirve registrarse.** Descargas en PDF y Excel, alertas y
  la imagen del grafo, que hoy piden cuenta sin decirlo antes.
- **Eventos de GA4 que faltan.**
  - El formulario de mail (`generate_lead`).
  - El registro (`sign_up`).
  - Los clics en los llamados a la acción de la landing (`select_content`, con
    la sección).
  - Las visitas a `/ia`.
  - Marcar `sign_up`, `generate_lead` y `notificacion_alta` como eventos clave.
- **Embudo a mirar.** Visitas a la home, porcentaje que busca, porcentaje que
  abre una ficha, y porcentaje que se registra o crea una alerta. La línea de
  base sale en 30 días, con GA4 y el uso anónimo.
- **«Lo más buscado».** Solo cuando haya datos anónimos acumulados, solo
  sociedades y nunca personas.

---

## 9. Alineación con «Qué hacer con lo construido»

| Recomendación del documento | Qué cambia en la landing |
|---|---|
| Semana 1: medir la demanda real | Hecho en este plan (§3): todavía no hay demanda medible |
| N.º 1: AVISO 19.550 a producción | Ahora: textos honestos. Después: «Próximamente: autoridades vigentes» con lista de espera (J) |
| N.º 2: historial semanal del padrón ARCA | Fuera de la landing. El timer del job semanal está deshabilitado en el servidor |
| N.º 3: Radar con cobro (B) | «Mendoza hoy» (A) y lista de espera del Radar Pro (K) |
| N.º 4: proveedor KYB (M1) | Perfil «Plataformas y desarrolladores» (H). Revisar el supuesto (§6) |
| N.º 5 y 6: papers | Página de metodología y «cómo citarnos». JSON-LD `Dataset`. DOI cuando exista |
| N.º 7: observatorio (M3) | Perfil «Instituciones» con pedido de informe a medida (H) |
| Idea: Índice mensual | Bloque B. Primera edición en enero, con 2026 cerrado |
| Idea: canal «Sociedades nuevas de hoy» | Cinta y línea viva (A); el canal de WhatsApp después |
| Idea: verificador de nombres | Más adelante: una pestaña «¿Está libre este nombre?» en el buscador |
| M8: servidor MCP | Bloque G y publicación en el registro (§5.3) |
| «Lo que sigue siendo un no» | Se mantiene: ningún ranking ni «más buscado» con personas |

---

## 10. Hoja de ruta

**Fase 0: técnica (1-2 días)** — hecha el 18/12/2026, sin desplegar. Los
títulos de página, los nombres de informe y los textos de la home (bajada y
preguntas frecuentes) ahora viven en `frontend/src/lib/paginasTextos.ts`, que
`sincronizar-textos.mjs` copia al backend: la SPA y `seo.ts` usan los mismos.

1. HTML de servidor para `/`: title, description, canonical, OG, JSON-LD,
   contenido y links (§5.1).
2. `/` en el sitemap.
3. `robots.txt` y `X-Robots-Tag` en `/persona/` (§5.2), después de mirar
   Search Console.
4. `document.title` en la SPA.
5. Textos: la etiqueta del buscador, la pregunta frecuente desactualizada, el
   «historial de actos» y la cinta.
6. Sacar la demora de entrada del buscador.
7. Eventos de GA4 (§8).

**Fase 1: contenido con lo que ya existe (alrededor de 1 semana)** — hecha el
18/12/2026, sin desplegar. Los datos de "Mendoza hoy" salen de
`backend/src/mendozaHoy.ts` (`/api/mendoza-hoy`), que también alimenta el HTML
de servidor de la home. Pendiente: crear una casilla `contacto@` (hoy el
footer usa `privacidad@`, ver `EMAIL_CONTACTO` en `frontend/src/lib/constantes.ts`).

8. «Mendoza hoy»: línea viva y cinta real (A).
9. Cifras de ritmo en el HTML del servidor.
10. Mapa de los últimos 30 días (E).
11. Bloques de alertas (F), IA (G) y descargas.
12. Informes destacados (D).
13. Nuevo «Por qué INGcome» (§6).
14. «Para quién» con llamados a la acción (H).
15. Footer con contacto, quiénes somos e informes.
16. Estado vacío del buscador con «Avisame si aparece» (§8).

**Fase 2: nuevo (2-4 semanas)**

17. Índice mensual (B): método, validación con el Registro Nacional, página
    con archivo por mes y suscripción. Primera edición en la primera semana de
    enero, con 2026 cerrado. **Hecho**: `backend/src/indiceMensual.ts`
    (`/api/indice-mensual`), página `/informes/indice-mensual` y
    `/informes/indice-mensual/AAAA-MM` (HTML de servidor, Dataset en JSON-LD,
    sitemap con cada mes, imagen OG), bloque en la landing en lugar de la
    Radiografía. **Falta el envío del mail mensual**: hoy solo se juntan las
    suscripciones (lista `indice_mensual`).
18. Listas de espera para Radar Pro (K) y autoridades vigentes (J). **Hecho**:
    migración 062 (`leads_informe.lista`), `POST /api/leads` con `lista`,
    bloque «Próximamente» en la landing y columna «Lista» en el admin.
19. Páginas «Quiénes somos», «Metodología» y «Cómo citarnos». **Hecho**, en una
    sola página `/acerca` con anclas. Faltan los datos del equipo (quién está
    detrás), que no se inventaron.
20. Publicación del MCP en el registro oficial y en directorios. **Lo hace el
    usuario** con sus credenciales: pasos en `deploy/mcp-registry/README.md`.

**Fase 3: difusión (1-3 meses)**

21. IndexNow y Bing Webmaster Tools.
22. Prensa local con el índice y el anuario 2026. Contacto con CEM, FEM y
    UNCuyo.
23. Comparación con el competidor sobre 50 sociedades (§6).
24. Ideas del documento: canal de WhatsApp y verificador de nombres.

---

## 11. Lo que no haría

- Nombrar competidores en la landing.
- Mostrar «lo más buscado» con personas, o cualquier ranking con nombres de
  personas.
- Agregar `FAQPage` esperando resultados enriquecidos (§5.3).
- Publicar «2026, año récord» sin cerrar el método (§7, bloque B).
- Sumar más animaciones al hero.

---

## 12. Fuentes

**Internas**

- Código:
  - `frontend/src/pages/Landing.tsx`
  - `frontend/src/components/SearchBox.tsx`, `Ticker.tsx` y `Footer.tsx`
  - `frontend/src/lib/constantes.ts`, `analytics.ts` y `useAccionConSesion.ts`
  - `backend/src/seo.ts`, `server.ts` y `notificaciones.ts`
  - `db/migrations/013_busqueda_cuit.sql`
- Documentos: `docs/pendientes.md` y `deploy/mcp-registry/README.md`.
- Repo del pipeline: `PLAN_ideas_informes_seo.md`.
- Documento «Qué hacer con lo construido» (diciembre de 2026), secciones 1 a 9.
- Sitio en vivo, leído con `curl` el 18/12/2026: HTML de la home, `robots.txt`,
  `llms.txt`, sitemaps, `/api/directorio/cifras` y bundle principal.
- Producción: consultas de solo lectura del anexo A, y estado de contenedores
  y timers del servidor.

**Externas** (consultadas el 18/12/2026)

- Google Search Central, [bloquear la indexación con noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing):
  un `noindex` no se lee si `robots.txt` bloquea la página.
- Google Search Central, [desbloquear una página bloqueada por robots.txt](https://support.google.com/webmasters/answer/13144973).
- Google Search Central, [adiós al cuadro de búsqueda de sitelinks](https://developers.google.com/search/blog/2024/10/sitelinks-search-box)
  (octubre de 2024): `WebSite` sigue sirviendo para el nombre del sitio.
- Google Search Central, [cambios en los resultados enriquecidos HowTo y FAQ](https://developers.google.com/search/blog/2023/08/howto-faq-changes)
  (agosto de 2023).
- Vercel, [The rise of the AI crawler](https://vercel.com/blog/the-rise-of-the-ai-crawler)
  (diciembre de 2024): los crawlers de IA más grandes no ejecutan JavaScript.
- IndexNow, [buscadores que lo soportan](https://www.indexnow.org/searchengines).
- indicadores.ar: [home](https://indicadores.ar/), [planes](https://indicadores.ar/pro),
  [API](https://indicadores.ar/api-empresas),
  [caso de uso escribanos](https://indicadores.ar/casos-de-uso/escribanos),
  [ficha de ejemplo](https://indicadores.ar/empresa/30709636614-soca-s-a).
- glama.ai, [ficha del conector MCP de indicadores.ar](https://glama.ai/mcp/connectors/ar.indicadores/empresas).

---

## 13. Validación del Índice mensual contra el Registro Nacional

Consulta de producción del 18/12/2026, solo lectura. Constituciones por año
según tres criterios: la base por fecha de contrato, la base por primera
publicación y el Registro Nacional de Sociedades (ARCA) por fecha de contrato,
filtrado a Mendoza.

| Año | Base, contrato | Base, publicación | Registro Nacional |
|---|---|---|---|
| 2017 | 816 | 766 | 1.383 (la base empieza el 20/01/2017) |
| 2018 | 1.465 | 1.502 | 1.504 |
| 2019 | 1.756 | 1.818 | 1.771 |
| 2020 | 1.721 | 1.731 | 1.729 |
| 2021 | 2.108 | 2.143 | 2.210 |
| 2022 | 2.184 | 2.189 | 2.324 |
| 2023 | 2.394 | 2.430 | 2.497 |
| 2024 | 2.409 | 2.455 | 2.390 |
| 2025 | 2.304 | 2.336 | 2.180 |
| 2026 | 2.654 | 2.787 | 2.146 (alta atrasada) |

- Con el mismo criterio (contrato), entre 2018 y 2025 la base y el Registro
  difieren menos de un 6 % por año, y mes a mes van casi pegadas.
- Todas las constituciones de la base que tienen CUIT están en el Registro.
- Días entre contrato y publicación (mediana / percentil 90): 2022 9/49,
  2023 8/43, 2024 8/35, 2025 7/35, 2026 4/18.
- El Registro tarda en dar de alta: noviembre de 2026 tiene 69 filas contra
  211 de la base por contrato.
- **Julio de 2026 está incompleto (revisado el 18/12/2026).** Todos los
  boletines están registrados (números de edición correlativos), pero varios
  trajeron muy pocos edictos: 1 el 06/07 y el 16/07, 3 el 13/07 y el 24/07, 4
  el 17/07, 6 el 15/07 y el 27/07, contra unos 11 habituales. Cruzando el
  Registro Nacional por semana de contrato (por CUIT o por nombre normalizado),
  la parte que falta en la base es del 6-8 % en mayo y junio, pero sube a
  26 % (semana del 29/06), 50 % (06/07), 39 % (13/07) y 29 % (20/07), y vuelve
  al 6 % el 27/07. Son unas 50 sociedades faltantes, que coinciden con lo que
  les falta a los días flojos. Esos boletines vinieron de la carga histórica
  de julio (registrados entre el 11 y el 27/07), no del job diario. Hay que
  reprocesarlos con el pipeline.
- **Confirmado contra los PDFs (18/12/2026).** Se bajaron del sitio oficial
  las ediciones 32629 (06/07), 32635 (16/07), 32728 (30/11) y 32729 (01/12),
  y se buscaron por nombre las constituciones del texto en la base:
  - 06/07: 6 constituciones en el PDF, 2 en la base (faltan Block Training,
    Ianagro Global, Filo Verde y Frío del Oeste).
  - 16/07: 11 en el PDF, 4 en la base (faltan 7: Areon Energy, Frío y Pan,
    Grupo Doca, Lavallefix, Nexolta, Gealtec y Agroquinte).
  - 01/12: 4 en el PDF, 1 en la base (faltan Zero Group, Sosqasa y Cotton
    Project; Mega Group ya estaba por una publicación anterior).
  - 30/11: sin faltantes. El edicto de «Tesla Materiales» es un cambio de
    razón social, no una constitución.
  Es un piso: el cruce es por nombre y solo vio los nombres que la búsqueda
  de texto pudo extraer. La sección «Contratos Sociales» estaba en los cuatro
  PDFs, así que el problema no es que falte la sección sino que la
  extracción dejó edictos afuera. Hay que reprocesar los boletines de julio
  y el del 01/12 con el pipeline y revisar por qué se perdieron.

## Anexo A. Consultas de producción (18/12/2026, solo lectura)

Todas se corrieron con `SET default_transaction_read_only = on`, como
`boletin_admin`, contra `app-postgres-1`.

- **Cifras base.** Conteos de `sociedades` y `personas_fisicas` con
  `NOT oculta`; `vinculos`, `actos` y `boletines` con su mínimo y máximo de
  fecha.
- **Demanda.** Conteos de `usuarios` (por `creado_el` y `admin`),
  `leads_informe`, `solicitudes_informe`, `suscripciones_notificacion`,
  `notificaciones_enviadas`, `historial_busquedas` (por mes, tipo y sin
  resultado, excluyendo admins), `historial_descargas`, `uso_busquedas`,
  `uso_descargas` y `uso_mcp`. Solo agregados, sin mails ni términos.
- **Constituciones.** Primera `fecha_publicacion` por sociedad de los actos
  cuyo tipo empieza con «Constituci», excluyendo ocultas:
  - por año y de enero a noviembre;
  - últimos 7 y 30 días;
  - últimos 30 días por tipo societario y por departamento.
- **Registro Nacional.** `arca.rn_sociedades` con `en_mendoza AND presente`,
  por año de `fecha_contrato_social` (actualizado el 15/12/2026). Cruce por
  CUIT con `sociedades`.
- **Cobertura.** Sociedades con al menos un vínculo (20.374), con CUIT
  (12.172) y empleadoras (3.752).
- **Velocidad registral.** Mediana de `fecha_publicacion - fecha_acto` en las
  constituciones de 2026: 4 días.

## Anexo B. Estructura propuesta para la nueva landing

```
1. Hero
   H1 «Quién es socio de quién en Mendoza» + bajada
   Buscador (sin demora) + ejemplos para tocar
   «Esta semana: 63 sociedades nuevas · verlas»   [Seguí una sociedad →]
2. Cinta real: últimas constituciones (nombre · tipo · departamento)
3. Mendoza en números
   ritmo 7/30 días · sociedades · boletines leídos · actualizado hoy
   mini gráfico de 13 meses (Índice) + mapa de 30 días por departamento
4. Qué podés hacer
   Buscar · Seguir (alertas) · Explorar la red (demo del grafo)
   Descargar (PDF/Excel) · Preguntarle a tu IA
5. Informes destacados (3 tarjetas con hallazgo) + dato del mes
6. Por qué INGcome (5 diferenciales verificables)
7. Para quién (6 perfiles, un llamado a la acción cada uno)
8. Próximamente: autoridades vigentes · concursos y quiebras · Radar Pro
   [Avisame] / [Sumarme]
9. Suscripción: Índice mensual por mail
10. Datos públicos, manejados en serio (ya existe)
11. Preguntas frecuentes (actualizadas)
12. Footer: contacto · quiénes somos · metodología · informes · IA · legales
```
