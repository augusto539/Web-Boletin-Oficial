# Plan: informe "El efecto de la pandemia en la creación de sociedades"

Plan del 13/12/2026. **Todavía no hay código.** Las decisiones ya están tomadas
(ver §6). Las cifras de §1 salen de la base local y el 13/12/2026 las verifiqué
contra producción con consultas de solo lectura: **coinciden exactamente** (serie
semanal, totales anuales, 10 firmadas y 5 publicadas durante el aislamiento,
cobertura de `fecha_acto` del 98,5 %). Los pendientes de investigación de §5 ya
están cerrados.

---

## 1. Lo que muestran los datos

Consultas sobre `actos` (tipo "Constitucion"), `boletines` y `sociedades` en la
base local.

### 1.1 El apagón

Constituciones por semana (lunes de cada semana, por fecha del boletín):

| Semana     | Boletines | Constituciones publicadas | Constituciones firmadas (`fecha_acto`) |
|------------|-----------|---------------------------|----------------------------------------|
| 09/03/2020 | 5 | 50 | 61 |
| 16/03/2020 | 7 | 38 | 24 |
| 23/03/2020 | 6 | **0** | **0** |
| 30/03/2020 | 5 | 1 | 1 |
| 06/04/2020 | 3 | 0 | 0 |
| 13/04/2020 | 5 | 1 | 0 |
| 20/04/2020 | 6 | 1 | 3 |
| 27/04/2020 | 5 | 0 | 3 |
| 04/05/2020 | 6 | 2 | 2 |
| 11/05/2020 | 5 | 8 | 8 |
| 18/05/2020 | 5 | 22 | 23 |
| 01/06/2020 | 5 | 23 | 31 |
| 22/06/2020 | 5 | 60 | 57 |

- **El Boletín nunca dejó de salir.** Hubo entre 3 y 6 boletines por semana
  durante todo el período. Lo que se cortó fue la creación de sociedades, no la
  publicación. Ese contraste es el eje del informe.
- **Lo que se frenó fue la firma, no solo la publicación.** `actos.fecha_acto`
  es la fecha del acto constitutivo; ver la fuente I1 en §7. Entre el 20/03 y el
  10/05/2020 se firmaron solo **10** constituciones, y las 10 se publicaron
  después del 10/05.
- **Las 5 que se publicaron en pleno aislamiento estaban firmadas antes:**

  | Sociedad | Firmada | Publicada |
  |---|---|---|
  | A.S. Editora S.A.S. | 17/03 | 03/04 |
  | Analogica Inversora S.A.S. | 16/03 | 17/04 |
  | Mogige S.A.S. | 20/02 | 24/04 |
  | Black Rock Development SAS | 17/03 | 04/05 |
  | Bronce Mdz.ar S.A.S. | 18/03 | 04/05 |

  Fueron trámites que ya venían en curso y terminaron de salir.
- **Pico previo: evidencia débil, no afirmarlo como "apuro".** La semana del
  09/03 tuvo 61 firmas, el máximo del trimestre. Firmas entre el 2 y el 15 de
  marzo de cada año, en producción:

  | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 |
  |---|---|---|---|---|---|
  | 57 | 67 | **90** | 65 | 84 | 106 |

  2020 está por encima de 2019 y 2021, pero dentro de la tendencia creciente
  (2022 y 2023 también son altos). Además, el 01/03/2020 entró en vigencia el
  nuevo régimen de S.A.S. de la Resolución DPJ 420/2020 [N13], que es otra
  explicación posible. En el informe se muestra el dato, con esa salvedad.
- **Demora entre firma y publicación** (mediana): 11 días para las S.A.S. y 14
  para S.R.L. y S.A. en 2019. En junio de 2020 bajó a 8 días. La hipótesis es
  que la cola acumulada se procesó rápido.
- **Calidad del dato:** `fecha_acto` está cargada en el 98,5 % de las
  constituciones de 2019–2022. `sociedades.fecha_constitucion` cubre solo el
  53,7 % de la base (fuente I2), así que **no se usa**.

### 1.2 El rebote

| Año  | Constituciones | 2.º semestre |
|------|----------------|--------------|
| 2018 | 1.638 | 934 |
| 2019 | 2.104 | 1.184 |
| 2020 | 1.944 | **1.345** |
| 2021 | 2.401 | 1.407 |
| 2022 | 2.452 | 1.413 |

- 2020 perdió unas 7 semanas y aun así cerró solo 8 % abajo de 2019. El segundo
  semestre de 2020 superó en 14 % al de 2019.
- Por mes, 2020 superó a 2019 desde junio: jun 183, jul 233, ago 218, sep 205,
  oct 235, nov 230 y dic 224.
- **Agosto–septiembre de 2020 no muestra caída**, aunque el Gran Mendoza
  retrocedió de fase el 31/08/2020 (fuentes N9 y N10). Con la DPJ funcionando,
  las restricciones a la circulación ya no frenaban la creación de sociedades.

### 1.3 Tipo societario

- El porcentaje de S.A.S. sobre el total fue de 75–78 % habitual, 86 % en junio
  de 2020 y 68–70 % hacia fines de 2020 y en 2021.
- Hay que explicarlo con cuidado: en Mendoza las constituciones ya se podían
  tramitar en soporte digital desde 2018 (fuente N4), así que el pico de junio
  no se explica solo por la "digitalidad" de la S.A.S.
- **Control externo del conteo.** La base cuenta 1.479 S.A.S. constituidas en
  2020 (fecha de publicación). iProfesional cita al Estudio Pérez Hualde con
  1.524 para Mendoza en 2020 [N16]. La diferencia es del 3 % y puede venir del
  criterio de fecha o de entidades ocultas. Sirve como validación, citándolo.

### 1.4 Comparación con la Ciudad de Buenos Aires

Es la única serie mensual de otra jurisdicción que encontré [N16]: S.A.S.
inscriptas en CABA (IGJ, por pedido de acceso a la información pública).

| Ene | Feb | Mar | Abr | May | Jun |
|---|---|---|---|---|---|
| 493 | 403 | 281 | 37 | 45 | 28 |

- CABA cayó cerca de un 90 % y **no se recuperó en junio**. Mendoza cayó a cero,
  pero en junio ya estaba por encima de 2019.
- **No es una comparación limpia.** En CABA se sumó un cambio regulatorio: la
  IGJ endureció el control de las S.A.S. en 2020 y, con la RG 17/2020 del
  22/04/2020, dejó de aceptar firma electrónica en sus trámites [N17]. Además,
  la serie es de S.A.S. inscriptas y la nuestra es de constituciones
  publicadas. Va como recuadro de contexto, con esas aclaraciones.

### 1.5 Segunda ola de 2021

Constituciones por mes: marzo 191, abril 158, mayo 199, junio 167, julio 207.
Las restricciones de abril y mayo de 2021 [N18] **no dejaron marca clara**:
abril es el mes más bajo, pero tiene Semana Santa y está dentro de la variación
normal. Esas restricciones (toque de queda nocturno, eventos masivos) no
cerraron el registro ni las escribanías. El informe lo usa como contraste: en
2021 hubo restricciones sin cierre del registro, y la creación de sociedades no
se frenó.

### 1.6 Lo que no sirve

- **El objeto social no sirve para medir rubros.** En las S.A.S. es una lista
  que abarca casi todo, y una prueba con palabras clave dio ruido. Los rubros
  salen de `sociedad_actividades` (CLAE principal, `orden = 1`).

---

## 2. Explicación de la anomalía: cronología con fuentes

Los códigos entre corchetes remiten a §7.

| Fecha | Qué pasó | Fuente | Qué muestran los datos |
|---|---|---|---|
| 01/03/2020 | Entra en vigencia la Resolución DPJ 420/2020 (régimen de S.A.S.). El instrumento constitutivo debe ser escritura pública o instrumento privado **con firmas certificadas** en forma judicial, notarial, bancaria o ante un funcionario de la DPJ. | [N13] | — |
| 12/03/2020 | Mendoza declara la emergencia sanitaria (Decreto 359/2020). | [N5] | Semana del 09/03: pico de 61 firmas. |
| 17/03/2020 | Mendoza suspende los plazos administrativos hasta el 31/03 (Decreto 384/2020), con prórrogas sucesivas. | [N5] | Semana del 16/03: 24 firmas. |
| 20/03/2020 | Rige el aislamiento obligatorio nacional (DNU 297/2020, publicado ese día). | [N1] | Desde el 23/03: 0 publicaciones y 0 firmas. |
| 24/03/2020 | El Colegio Notarial de Mendoza comunica que abrir las oficinas de los registros notariales durante el aislamiento "es contraria a la ley". | [N14] | — |
| Abril de 2020 | La Decisión Administrativa 467/2020 habilita a los escribanos solo para casos puntuales, con las oficinas cerradas al público. | [N6] | 0 a 3 firmas por semana. |
| 27/04/2020 | El Decreto 556/2020 habilita en forma parcial la DPJ, y la Resolución DPJ 750/2020 lo instrumenta. Solo para estados contables, cambio de autoridades y certificados de vigencia: **las constituciones quedan afuera**. | [N2] | Sigue en 0–2. |
| 07/05/2020 | Se habilitan en el Gran Mendoza las peluquerías y las "profesiones liberales": abogados, ingenieros y contadores. La fuente no nombra a los escribanos. | [N7] | — |
| 11/05/2020 | Flexibilización ("fase 4") en el Gran Mendoza: industria con rotación por DNI. | [N11] | Semana del 11/05: 8. |
| 13/05/2020 | La Decisión Administrativa 766/2020 exceptúa en el Gran Mendoza al comercio en general (incluye inmobiliarias y empresas de servicios), bares y restaurantes. **No menciona escribanos ni profesiones.** | [N15] | — |
| 14/05/2020 | La Resolución MGTyJ 39/2020 habilita la DPJ y la Resolución DPJ 875/2020 permite ingresar **cualquier trámite** desde el 14/05: por correo electrónico, GDE y receptorías (incluido el Colegio Notarial), más atención presencial con turno. | [N3] | Semana del 18/05: 22. |
| 19/05/2020 | Nota oficial: la DPJ "rehabilita todos sus trámites" y retoma la atención presencial. | [N4] | Junio: 183 constituciones, más que en junio de 2019 (161). |
| 09/06/2020 | Mendoza pasa a distanciamiento (DISPO) por el DNU 520/2020 y el Decreto provincial 700/2020, vigente desde su publicación el martes 09/06 hasta el 28/06, con prórrogas. Administración pública de 9 a 18. | [N8] | 45 a 60 por semana. |
| 31/08/2020 | El Gran Mendoza retrocede de fase (Decreto 1078/2020). | [N9], [N10] | **Sin caída.** |
| 08/04/2021 y 02/05/2021 | Segunda ola: toque de queda nocturno y suspensión de eventos masivos (DNU nacionales y Decreto provincial 555/2021). El registro y las escribanías no cierran. | [N18] | Sin caída clara (abril 158, mayo 199). |

**Explicación, ya respaldada por las fuentes:**

1. **Para crear una S.A.S. había que firmar en persona.** El registro recibía
   el trámite en digital desde 2019 [N4], pero el instrumento constitutivo
   necesitaba firmas certificadas por escribano, banco, juez o funcionario de la
   DPJ [N13]. Ninguna de las cuatro vías era posible durante el aislamiento:
   - El Colegio Notarial declaró ilegal abrir las escribanías [N14], y la
     habilitación nacional era solo para casos impostergables [N6].
   - La DPJ estaba cerrada [N2].
   - Por eso caen a cero también las firmas, no solo las publicaciones.
2. **El registro reabrió por partes y las constituciones fueron lo último.** El
   27/04 volvieron balances, autoridades y certificados de vigencia, pero no las
   constituciones [N2]. Las constituciones volvieron el 14/05 [N3], y los datos
   se recuperan esa misma semana (8) y la siguiente (22).
3. **La flexibilización general no explica la recuperación.** Las profesiones
   liberales (07/05) y el comercio (13/05) se habilitaron casi al mismo tiempo,
   pero ninguna de esas normas menciona escribanos [N7], [N15]. Lo que coincide
   al día con la reapertura de constituciones es la Resolución 875. **Cautela:**
   ambas cosas pasan en la misma semana, así que el informe no puede separar
   del todo los dos efectos. Hay que decirlo así: "coincide con", no "fue
   causado por".
4. **Después, las restricciones ya no frenaron nada.** Ni el retroceso de fase
   de agosto de 2020 ni la segunda ola de 2021 se notan en los datos, porque no
   volvieron a cerrar el registro ni las escribanías.

**Lo que queda sin fuente y el informe no afirma:**
- La fecha exacta en que las escribanías de Mendoza volvieron a atender. No hay
  una norma específica: probablemente quedaron dentro de las "profesiones
  liberales" del 07/05, pero la fuente no las nombra. El texto dice "no
  encontramos una norma específica".

---

## 3. Estructura del informe

Página, PDF, HTML para buscadores y tarjeta en "Estudios fechados" del hub, con
la etiqueta `EtiquetaEstudio`.

0. **Resumen** con 4–5 hallazgos generados con datos del endpoint.
1. **La curva.** Serie semanal de constituciones de 2019 a 2022, con las fases
   oficiales sombreadas (ASPO, flexibilización, DISPO, retroceso) y los
   boletines por semana como línea de referencia.
2. **Siete semanas en cero.** Zoom de marzo a junio de 2020, publicación contra
   firma, y la cronología de §2 con la marca de cada norma sobre el gráfico.
3. **Las cinco que se colaron.** Tabla con firma y publicación, links a sus
   fichas y su rubro CLAE.
4. **La reapertura del registro.** Las semanas del 11/05 al 22/06 contra las
   resoluciones de la DPJ, y la demora entre firma y publicación antes y
   después.
5. **El rebote.** 2019 contra 2020 por mes, la curva acumulada (cuándo se
   "recuperaron" las semanas perdidas) y 2021–2022 como nuevo piso.
6. **Antes, durante y después**, comparando cuatro períodos:
   - pre: 20/03/2019 a 19/03/2020;
   - aislamiento: 20/03/2020 a 08/06/2020;
   - distanciamiento: 09/06/2020 a 31/12/2020;
   - pospandemia: 2021–2022.

   Comparaciones:
   - tipo societario;
   - rubros CLAE: grupos que ganan o pierden peso, con un mínimo de casos;
   - departamentos;
   - miembros por constitución;
   - fundadores debutantes contra repetidores: ¿la pandemia sumó gente nueva?
7. **Metodología y límites:**
   - fecha de firma contra fecha de publicación;
   - el capital nominal no es comparable por la inflación de 2020, así que no
     se usa;
   - sin datos de bajas no se puede medir la supervivencia;
   - se excluyen las entidades ocultas;
   - las cifras de 2020 pueden cambiar levemente si se oculta alguna sociedad.
8. **Fuentes**, todas las de §7.

**Privacidad:** sociedades con nombre sí; personas solo como cantidades.

---

## 4. Diseño técnico (sin implementar)

- **Endpoint** `GET /api/informes/pandemia` en `informesPublicoRouter`. Se
  calcula de la base y se cachea en memoria: el período está cerrado y no hace
  falta recalcularlo. El cache se invalida al ocultar o desocultar entidades.
  - Serie semanal 2019–2022: firmas, publicaciones y boletines.
  - Las sociedades publicadas entre el 20/03 y el 10/05/2020, con fecha de firma.
  - Demora mediana de firma a publicación por mes.
  - Comparaciones por período: tipo, CLAE, departamento, miembros y debutantes.
  - Fases y normas como constante en el backend: fecha, etiqueta y código de
    fuente.
- **Frontend:**
  - `pages/InformePandemia.tsx` y `components/pdf/InformePandemiaPDF.tsx`.
  - `GraficoSerieTemporal`, que ya existe, con una variante para sombrear las
    fases y marcar eventos.
  - Textos compartidos en `lib/informePandemiaTextos.ts`, como en el informe de
    la red.
- **Integración:** `seo.ts` (página y sitemap), `descargas.ts`,
  `descargasApi.ts`, `AdminUsuario.tsx` (tipo `informe_pandemia`) y la tarjeta en
  el hub.

---

## 5. Pendientes de investigación (cerrados el 13/12/2026)

1. ~~Resolución DPJ 3600/2018 y firma certificada.~~ **Cerrado.** La 3600
   digitalizó la presentación del trámite [N4], pero la Resolución DPJ 420/2020
   exige firmas certificadas en el instrumento constitutivo de la S.A.S. [N13].
2. ~~Habilitación de los escribanos en Mendoza.~~ **Cerrado sin norma
   específica.** Hay un comunicado del Colegio Notarial del 24/03/2020 que
   declara ilegal abrir las escribanías [N14]. No hay norma provincial de
   reapertura: la DA 766/2020 no los menciona [N15] y la nota del 07/05 tampoco
   [N7]. El informe lo dice explícitamente.
3. ~~Textos de la DA 766/2020 y del DISPO.~~ **Cerrado.** DA 766 leída [N15].
   El DISPO rige desde el 09/06/2020 por el Decreto 700/2020 [N8]. El Decreto
   1078/2020 sigue citado solo por la prensa [N10], lo que alcanza porque los
   datos no muestran efecto.
4. ~~Segunda ola de 2021.~~ **Cerrado.** Hubo restricciones de abril y mayo
   [N18] y no dejaron marca en los datos (§1.5).
5. ~~Comparación nacional.~~ **Cerrado parcialmente.** No hay series
   nacionales. Para CABA hay S.A.S. por mes de enero a junio de 2020 [N16],
   con salvedades por los cambios regulatorios de la IGJ [N17] (§1.4).
6. ~~Recalcular en producción.~~ **Cerrado.** Coincide exactamente con la base
   local; ver el encabezado.

Lo único abierto para la etapa de código: la variante de
`GraficoSerieTemporal` con fases sombreadas y marcas de eventos.

---

## 6. Decisiones tomadas (13/12/2026)

1. Los datos salen de un **endpoint** que calcula desde la base, no de cifras
   fijas en `data/*.ts`.
2. **Fases oficiales:** ASPO, flexibilización, DISPO y retroceso, con las
   fechas de §2.
3. **Investigación externa:** sí, citando todas las fuentes (§7).
4. El "después" llega **hasta 2022**.

---

## 7. Fuentes consultadas y qué saqué de cada una

**Leída** quiere decir que abrí el documento y leí su texto. **Solo búsqueda**
quiere decir que el dato viene del resumen del buscador y hay que verificarlo
antes de publicar.

### Internas

- **[I1]** `Info Boletin Oficial/extraer_sociedades.py`, línea 165, del repo del
  pipeline. *Leída.* La definición del campo `fecha_acto` que usa el extractor:
  para una constitución es "la fecha del acto constitutivo". Con eso confirmé
  que la caída a cero es de firmas y no solo de publicaciones.
- **[I2]** `Info Boletin Oficial/Analisis/redes/temporal.py` y
  `PLAN_analisis_de_redes.md`, del mismo repo. *Leída.* Que
  `sociedades.fecha_constitucion` cubre solo el 53,7 % de la base. Por eso uso
  `actos.fecha_acto`.

### Normativa y fuentes oficiales

- **[N1]** Decreto DNU 297/2020, Boletín Oficial de la Nación.
  https://www.boletinoficial.gob.ar/detalleAviso/primera/227042/20200320
  Registro de la Cámara de Diputados:
  https://www4.hcdn.gob.ar/dependencias/dip/covid/Registro_Decretos_PEN.pdf
  *Solo búsqueda.* Firmado el 19/03/2020, publicado y vigente desde el
  20/03/2020. Aislamiento obligatorio del 20 al 31/03, prorrogado por los
  DNU 325, 355, 408, 459, 493 y 520/2020.
- **[N2]** Resolución DPJ 750/2020, del 27/04/2020.
  https://www.mendoza.gov.ar/wp-content/uploads/sites/19/2020/05/Resolucion-General-DPJ-750.pdf
  *Leída* (PDF). Tres datos clave:
  - El Decreto provincial 556/2020 habilitó la DPJ solo en forma parcial, para
    estados contables, cambio de autoridades y certificados de vigencia. Las
    constituciones no están en la lista.
  - Esos trámites "no han podido ser normalmente presentados" por la
    emergencia.
  - La DPJ ya aceptaba "reservas de denominación, constituciones e
    inscripciones" en soporte digital desde la Resolución General 3600/2018.
- **[N3]** Resolución DPJ 875/2020, del 14/05/2020.
  https://www.mendoza.gov.ar/wp-content/uploads/sites/19/2020/05/ResolucionGeneralDPJ-875.pdf
  Copia en el Boletín Oficial de Mendoza:
  https://boe.mendoza.gov.ar/publico/pdf_pedido/f6a43fc9b43790acd94eebbc88f1c6b7ca53abaa66
  *Leída* (PDF de mendoza.gov.ar).
  - Cita como base la Resolución MGTyJ 39/2020, que "habilita
    administrativamente el funcionamiento" de la DPJ y amplía lo del Decreto
    556/2020.
  - El artículo 1 permite desde el 14/05/2020 ingresar o continuar trámites por
    correo electrónico y por receptorías GDE (Consejo de Ciencias Económicas,
    Colegio de Abogados, Colegio Notarial y municipios).
  - Agrega atención presencial excepcional, incluida la rúbrica de libros.

  Es la fecha que coincide con la recuperación de los datos.
- **[N4]** Gobierno de Mendoza, "A partir de hoy, la Dirección de Personas
  Jurídicas rehabilita todos sus trámites y retoma la atención en forma
  presencial", 19/05/2020.
  https://www.mendoza.gov.ar/prensa/a-partir-de-hoy-la-direccion-de-personas-juridicas-rehabilita-todos-sus-tramites-y-retoma-la-atencion-en-forma-presencial-2/
  *Leída.*
  - Con la publicación de la Resolución 875 la DPJ dispuso "la reanudación
    total de su actividad".
  - Gestión por correo electrónico y GDE, con archivos PDF de hasta 50 MB.

  Ojo: la nota dice "a partir de hoy" (19/05) y la resolución dice "a partir del
  14 de mayo". En el informe uso el 14/05 como fecha normativa y menciono la
  publicación.
- **[N5]** Medidas provinciales de marzo a junio de 2020, según resúmenes de
  búsqueda. *Solo búsqueda.* Fuentes:
  - Nicholson y Cano, "Plazos judiciales y administrativos":
    https://nicholsonycano.com.ar/plazos-judiciales-y-administrativos/
  - FEMZA sobre el Decreto 384:
    http://femza.org.ar/coronavirus-alcances-del-decreto-384-de-emergencia-sanitaria-en-mendoza-hasta-el-31-de-marzo/
  - Ministerio de Economía de la Nación, medidas tributarias de Mendoza:
    https://www.argentina.gob.ar/economia/politicatributaria/covid19provinciales/mendoza

  Qué dicen:
  - Decreto 359/2020: emergencia sanitaria, del 12/03.
  - Decreto 384/2020: suspensión de plazos administrativos del 17 al 31/03,
    prorrogada por los decretos 472, 512, 563, 612 y 657.
  - Los plazos vuelven a correr el 09/06/2020 según una fuente, o el 07/06
    según otra: verificar.
  - Nueva suspensión desde el 31/08/2020.
- **[N6]** Luján Hoy, "¿Qué servicios pueden prestar los escribanos durante la
  cuarentena?", 14/04/2020. Es una nota de un escribano, no el texto oficial.
  https://www.lujanhoy.com.ar/2020/04/14/que-servicios-pueden-prestar-los-escribanos-durante-la-cuarentena/
  *Leída.*
  - La Decisión Administrativa 467/2020 "habilitó parcialmente el servicio
    notarial", "única y exclusivamente" para trámites de actividades
    exceptuadas, poderes para jubilados y casos impostergables.
  - Las oficinas siguen cerradas al público.
  - No da la fecha de vigencia ni habla de sociedades.
  - Es de alcance nacional; la nota no es de Mendoza.
- **[N7]** El Nueve (Noticiero 9), "Habilitaron la actividad de peluquerías y
  otras profesiones en Mendoza", 07/05/2020.
  https://noticiero9.elnueve.com/contenidos/habilitaron-la-actividad-de-peluquerias-y-otras-profesiones-en-mendoza_20200507/
  *Leída.*
  - El 07/05/2020 se habilitan peluquerías y "profesiones liberales" en el Gran
    Mendoza, con ejemplos: abogados, ingenieros y contadores.
  - No nombra a los escribanos, así que no lo uso como fecha de habilitación
    notarial.
- **[N8]** MDZ, "Oficial: Alberto extendió la cuarentena y Mendoza pasa al
  distanciamiento social", 08/06/2020, y Decreto 700/2020 en el Boletín Oficial
  de Mendoza.
  - https://www.mdzol.com/politica/2020/6/8/oficial-alberto-extendio-la-cuarentena-mendoza-pasa-al-distanciamiento-social-84207.html
  - https://boe.mendoza.gov.ar/publico/pdf_pedido/8495e1ae5567a27c7e120a90d90348c1b7091ca470

  Unidiversidad, "Publicaron el decreto que reglamenta la fase de
  distanciamiento social en Mendoza", 09/06/2020:
  https://www.unidiversidad.com.ar/publicaron-el-decreto-que-reglamenta-la-fase-de-distanciamiento-social-en-mendoza
  *Leída* (la nota de Unidiversidad, que transcribe el decreto).
  - Decreto 700/2020: "rige desde este martes", es decir, el 09/06/2020.
  - Artículo 13: vigencia "desde la fecha de su publicación".
  - Artículo 1: hasta las 24 h del 28/06/2020.
  - Artículo 3 i): administración pública de 9 a 18.

  **Fecha confirmada: 09/06/2020.**
- **[N9]** Gobierno de Mendoza, "Quedaron suspendidas las reuniones familiares
  y se cierran los bares por 15 días" (Decreto 935/2020, 03/08/2020), y Decreto
  1014/2020.
  - https://www.mendoza.gov.ar/prensa/quedaron-suspendidas-las-reuniones-familiares-y-las-juntadas-en-bares/
  - https://www.mendoza.gov.ar/prensa/wp-content/uploads/sites/5/2020/08/Decreto-1014.pdf

  *Solo búsqueda.* Restricciones a reuniones y bares desde el 03/08/2020,
  prorrogadas hasta el 31/08.
- **[N10]** Unidiversidad, "Retrocedemos de fase: qué actividades volverán a
  suspenderse en Mendoza", y Diario Uno sobre el decreto del 19/08/2020.
  - https://www.unidiversidad.com.ar/retrocedemos-de-fase-que-actividades-volveran-a-suspenderse-en-mendoza
  - https://www.diariouno.com.ar/politica/coronavirus-mendoza-letra-chica-nuevo-decreto-establece-restricciones-08192020_j3GJwyrcY

  *Solo búsqueda.* El gobernador anunció el 28/08 que desde el lunes 31/08/2020
  el área urbana del Gran Mendoza retrocede de fase. El Decreto 1078/2020 regula
  esas medidas.
- **[N11]** Flexibilización de mayo de 2020. *Solo búsqueda.*
  - El Cronista, "Cómo se inició la fase 4 de la cuarentena en las grandes
    ciudades del interior", 11/05/2020:
    https://www.cronista.com/economiapolitica/Como-se-inicio-la-fase-4-de-la-cuarentena-en-las-grandes-ciudades-del-interior-20200511-0036.html
  - MendoVoz, "Cuarentena flexibilizada: así se aplicará en Mendoza", 11/05/2020:
    https://www.mendovoz.com/actualidad/provinciales/2020/5/11/cuarentena-flexibilizada-asi-se-aplicara-en-mendoza-84600.html
  - Página 12, "Cuarentena: nuevas actividades habilitadas en Mendoza, Salta y
    Jujuy": https://www.pagina12.com.ar/265587-cuarentena-nuevas-actividades-habilitadas-en-mendoza-salta-y

  Qué dicen:
  - Desde el 11/05 se habilita la industria en Mendoza, con rotación por DNI, y
    el aislamiento se prorroga hasta el 24/05.
  - El 13/05 la Decisión Administrativa 766/2020 exceptúa del aislamiento al
    comercio en general en el Gran Mendoza.
- **[N12]** Gobierno de Mendoza, "La atención en la Dirección de Personas
  Jurídicas en tiempos de Pandemia", 20/12/2020.
  https://www.mendoza.gov.ar/prensa/la-atencion-en-la-direccion-de-personas-juridicas-en-tiempos-de-pandemia/
  *Leída.*
  - Confirma que desde mayo "se habilitó la gestión por internet para todo tipo
    de trámites" (Resolución 875/2020).
  - Menciona "más de 50 terminales de acceso remoto" para el personal.
  - Sirve para el párrafo sobre la digitalización forzada del registro.

- **[N13]** Resolución DPJ 420/2020, régimen de S.A.S. en Mendoza, del
  14/02/2020. https://www.mendoza.gov.ar/wp-content/uploads/sites/19/2020/02/Res.420-14-02.pdf
  Anexo I publicado por el Colegio Notarial:
  https://www.cnmza.org.ar/archivo/2020/RESOLUCION%20420%20ANEXO%20I%20(1).pdf
  *Leída* (PDF). Es la pieza que explica por qué se frenaron las firmas:
  - El artículo 4 fija la vigencia desde el 01/03/2020.
  - El Anexo I exige como instrumento constitutivo una "escritura pública o
    instrumento privado con las firmas de sus otorgantes certificadas en forma
    judicial, notarial, bancaria o por funcionario autorizado" de la DPJ.
  - Remite a la Resolución 3600/2018 para la copia digital, y anticipa que
    cuando haya sistema propio "sólo se admitirá la presentación de documento
    digital auténtico". En 2020 todavía no existía.
- **[N14]** Comunicado del Colegio Notarial de Mendoza, publicado por el Colegio
  de Abogados de Mendoza el 24/03/2020.
  http://colabogmza.com.ar/comunicado-del-colegio-notarial-de-mendoza/
  *Leída.* El Consejo Superior sostiene que "es contraria a la ley la apertura
  de las oficinas de los Registros Notariales" mientras dure el aislamiento.
  Confirma que la vía notarial para certificar firmas estaba cerrada.
- **[N15]** Decisión Administrativa 766/2020 de la Jefatura de Gabinete,
  firmada el 12/05/2020 y publicada el 13/05/2020 (Boletín Oficial 34.379).
  https://www.argentina.gob.ar/normativa/nacional/norma-337411/texto
  *Leída.*
  - Exceptúa del aislamiento actividades en Mendoza (Anexo I), Salta y Jujuy.
  - El Anexo de Mendoza incluye "comercio en general (incluye inmobiliarias,
    empresas de servicio...)", lotería, bares, restaurantes, mudanzas y servicio
    doméstico.
  - **No menciona escribanos, actividad notarial ni profesiones liberales.**
- **[N16]** iProfesional, "Emprendedores y SAS: en qué provincia te conviene
  abrir una sociedad para empezar tu propio negocio", 19/02/2021.
  https://www.iprofesional.com/politica/333686-emprendedores-que-provincia-es-la-mejor-para-abrir-tu-negocio
  *Leída.* Dos datos:
  - S.A.S. inscriptas en CABA en 2020, por pedido de acceso a la información:
    enero 493, febrero 403, marzo 281, abril 37, mayo 45 y junio 28.
  - Mendoza: "En 2020 se crearon 1.524 SAS", según el Estudio Pérez Hualde.
    Lo uso como validación externa de nuestro conteo (1.479).
- **[N17]** Lerman & Szlak, "Simplified Corporations: change in the ground
  rules during 2020" (en inglés).
  https://lermanszlak.com/simplified-joint-stock-companies-relevant-changes-during-2020/
  y abogados.com.ar, "IGJ continúa reforzando los controles a las SAS":
  https://abogados.com.ar/igj-continua-reforzando-los-controles-a-las-sas/25868
  *Solo búsqueda.*
  - La RG IGJ 17/2020, del 22/04/2020, dejó de aceptar firma electrónica para
    los trámites de S.A.S.
  - La RG IGJ 4/2020 sumó control de legalidad a todos sus actos.

  Explica por qué CABA no es comparable sin aclaraciones. Si el recuadro de
  CABA queda en el informe, conviene leer el texto de la RG 17/2020 en el
  Boletín Oficial antes de citarla.
- **[N18]** Gobierno de Mendoza, "Suarez: El DNU se aplica en toda la
  provincia", 08/04/2021.
  https://www.mendoza.gov.ar/prensa/suarez-el-dnu-se-aplica-en-toda-la-provincia/
  *Leída.* Alerta sanitaria de 0:30 a 5:30, eventos masivos suspendidos,
  límite de 6 personas por mesa. No menciona oficinas públicas ni escribanías.

  Complemento sobre mayo de 2021: Decreto provincial 555/2021, del 02/05/2021
  (https://e-legis-ar.msal.gov.ar/legisalud/migration/pdf/mendec555_2021.pdf),
  y Decreto 605/2021, del 13/05/2021
  (https://e-legis-ar.msal.gov.ar/legisalud/migration/pdf/mendec605_2021.pdf).
  *Solo búsqueda.* Mendoza adhiere en parte al DNU 287/2021 con restricciones
  de circulación.

### Contexto macroeconómico (opcional, para el párrafo del rebote)

- **[M1]** Infobae, "La actividad económica cayó 20,6% en mayo y acumuló una
  baja de 13,2% en los primeros cinco meses de 2020", 22/07/2020.
  https://www.infobae.com/economia/2020/07/22/la-actividad-economica-cayo-206-en-mayo-y-acumulo-una-baja-de-132-en-los-primeros-cinco-meses-de-2020/
  *Solo búsqueda.* Abril de 2020 fue el piso de la actividad. Sirve para
  contrastar: la economía se desplomó, pero la creación de sociedades se
  recuperó por encima de 2019 en pocos meses.
- **[M2]** Centro CEPA, "Evolución de indicadores económicos en pandemia: ¿cómo
  finalizó el 2020?"
  https://centrocepa.com.ar/documentos/informes/284-evolucion-de-indicadores-economicos-en-pandemia-como-finalizo-el-2020.html
  *Solo búsqueda.* Después de la caída de abril y mayo, varios indicadores
  volvieron a niveles prepandemia a fin de 2020.

### Consultadas sin resultado útil

- **El Territorio** (Misiones), "Los escribanos, contadores y abogados
  detallaron protocolos", 17/04/2020:
  https://www.elterritorio.com.ar/noticias/2020/04/17/659250-los-escribanos-contadores-y-abogados-detallaron-protocolos
  *Solo búsqueda.* Es de **otra provincia**, así que no la uso.
- **Errepar**, "Acciones de organismos provinciales de personas jurídicas en
  cuarentena": https://blog.errepar.com/personas-juridicas-covid19/
  Redirige a la portada del sitio; no pude leer la nota. Podría servir para
  comparar Mendoza con otras provincias, así que hay que buscarla en otra URL.
- **Búsquedas de estadísticas nacionales de constituciones en 2020** (IGJ,
  Registro Nacional de Sociedades): no encontré series mensuales públicas. Los
  resultados eran de Ecuador, Perú y Colombia, y no corresponden.
- **Norma de Mendoza que habilitó a los escribanos:** no existe una norma
  específica que yo haya podido encontrar. Diario Uno (28/04/2020) lista las
  actividades exceptuadas, pero el resumen no menciona a los escribanos. Diario
  Uno, "Cómo sigue la cuarentena en Mendoza: letra chica del decreto"
  (https://www.diariouno.com.ar/politica/como-sigue-la-cuarentena-mendoza-letra-chica-del-decreto-n579809),
  es del 06/10/2020 y trata de clubes: no sirve.
  https://www.diariouno.com.ar/sociedad/listado-actividades-permitidas-cuarentena-provincia-mendoza-04282020_sqEhehz9N
