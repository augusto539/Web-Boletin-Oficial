# Plan: informe "¿La economía crea sociedades?"

Estado: **implementado** (13/12/2026), sin commitear. Decisiones del §6 confirmadas por el usuario: corte en junio de 2026, análisis principal desde 2021-07, ruta `/informes/economia`. Las cifras definitivas las da el endpoint `/api/informes/economia`; las tablas de este plan son de la exploración y pueden diferir en decimales.

Decidido:
- Es un **estudio fechado**.
- Se exploró primero y hay informe, con otro enfoque que el original. La pregunta original era "¿la creación de sociedades sigue al PBI?" y la respuesta es: no, la mueven las reglas.

Exploración hecha el 13/12/2026 con la base local. En producción se verificó solo lectura (§1.3).

---

## 1. Datos

### 1.1 Propios

- Constituciones por mes, tanto de publicación (`boletines.fecha`) como de firma (`actos.fecha_acto`). Se excluyen las sociedades ocultas.
- Separadas por tipo: S.A.S. (3), S.A. (1), S.R.L. (2) y otras.
- Capital inicial (`sociedades.capital_inicial`), para la prueba del Decreto 209/2024 (§2.3).
- **Universo del informe: solo sociedades comerciales (S.A., S.R.L., S.A.S.).**
  - Se dejan fuera los fideicomisos: aparecen recién en 2025 porque Mendoza abrió un registro de fideicomisos ese año [N5]. No son sociedades y meterían un salto artificial.
  - También quedan fuera las UTE, las asociaciones civiles y las fundaciones.
- **Primera S.A.S. publicada en la base: 11/09/2017.** La base arranca el 20/01/2017.

### 1.2 Macro

Se bajan de la API de Series de Tiempo de datos.gob.ar [M1].

| Variable | ID | Frec. | Hasta | Uso |
|---|---|---|---|---|
| EMAE original (INDEC, base 2004) | `143.3_NO_PR_2004_A_21` | mensual | 2026-08 | actividad nacional |
| Asalariados privados registrados **Mendoza**, desestacionalizado (SIPA) | `154.2_MOZAOZA_S_0_0_7` | mensual | 2026-07 | **única serie mensual de Mendoza** |
| IPC nacional (base dic-2016) | `148.3_INIVELNAL_DICI_M_26` | mensual | 2026-10 | inflación y deflactor |
| Índice de salarios | `149.1_TL_INDIIOS_OCTU_0_21` | mensual | 2026-08 | salario real (÷ IPC) |
| Préstamos personales en pesos | `91.1_DETALLE_PRLES_0_0_52` | mensual | 2026-09 | crédito real (÷ IPC) |
| Tipo de cambio real multilateral (BCRA, diario) | `116.4_TCRZE_2015_D_36_4` | diario → mensual | 2026-01 | tipo de cambio real |
| Badlar | `89.1_TIB_0_0_20` | mensual | 2026-09 | tasa real (− inflación) |

**PBG de Mendoza (DEIE).** Es anual, no hay serie oficial accesible por API y la DEIE cambió de base (de 1993 a 2004). Las cifras de prensa sirven solo para mostrar una tabla, no para correlacionar:

| Año | Variación | Fuente |
|---|---|---|
| 2017 | +1,4 % | [P1] |
| 2018 | +0,2 % | [P1] |
| 2019 | sin dato | — |
| 2020 | ≈ −7/−8 % | [P2][P4] |
| 2021 | +9,7 % | [P2] |
| 2022 | +4,0 % | [P3] |
| 2023 | −0,6 % | [P4] |
| 2024 | sin dato | — |
| 2025 | +1,6 %, provisorio | [P5] |

### 1.3 Verificación en producción (solo lectura, 13/12/2026)

- Totales anuales 2017–2025 por tipo (S.A.S., S.A., S.R.L.): **coinciden exactos con local.** La mediana del capital de las S.A. antes y después de marzo de 2024 también coincide.
- Producción tiene boletines hasta el 05/11/2026; local, hasta el 05/08/2026.

---

## 2. Hallazgos

### 2.1 El total no sigue a la economía

Constituciones comerciales por año contra el promedio anual del EMAE y del empleo privado registrado de Mendoza:

| Año | Constituciones | Var. | S.A.S. | S.A. | S.R.L. | EMAE | Empleo Mza |
|---|---|---|---|---|---|---|---|
| 2018 | 1.603 | — | 819 | 501 | 283 | −3,4 % | +1,1 % |
| 2019 | 2.082 | +30 % | 1.588 | 336 | 158 | −2,0 % | −0,8 % |
| 2020 | 1.925 | −8 % | 1.479 | 286 | 160 | −9,9 % | −5,8 % |
| 2021 | 2.354 | +22 % | 1.746 | 366 | 242 | +10,4 % | −0,1 % |
| 2022 | 2.395 | +2 % | 1.840 | 371 | 184 | +6,0 % | +4,2 % |
| 2023 | 2.621 | +9 % | 2.079 | 388 | 154 | −1,9 % | +1,8 % |
| 2024 | 2.756 | +5 % | 2.415 | 217 | 124 | −1,4 % | +0,2 % |
| 2025 | 2.558 | −7 % | 2.329 | 157 | 72 | +4,5 % | +0,2 % |

(Las columnas de constituciones suman S.A.S. + S.A. + S.R.L. Hay que recalcularlas en el endpoint.)

- Solo 2020 y 2021 van en la misma dirección que la economía, por la pandemia y el rebote.
- Correlación del total con el EMAE (variación interanual de 12 meses móviles, sin pandemia):
  - desde 2019: r ≈ −0,40 (p ≈ 0,4);
  - desde 2020: ≈ 0.
- Con el empleo privado de Mendoza: r entre −0,1 y −0,4, nunca significativo.

### 2.2 Las reglas sí mueven la serie: tres cortes institucionales

1. **2017–2019: llega la S.A.S.**
   - La Ley 27.349 (abril de 2017) crea la figura [N1]. En la base, la primera S.A.S. de Mendoza aparece publicada el 11/09/2017. Después pasan de 25 por mes a fines de 2017 a 76 en junio de 2018.
   - El total crece +125 % en 2018 y +30 % en 2019 mientras S.A. y S.R.L. caen (S.A. de 501 a 336): hubo sustitución y figura nueva, no más actividad.
   - Mendoza dictó su reglamentación propia recién con la Res. DPJ 420/2020, vigente desde el 01/03/2020 [N2]. Antes inscribía S.A.S. bajo la ley nacional.
2. **2020: pandemia.** Siete semanas sin constituciones; se explica en el informe de la pandemia (enlazarlo).
3. **2024: Decreto 209/2024.** Sube el capital mínimo de las S.A. de $100.000 a $30.000.000 desde el 01/03/2024 [N3].
   - **S.A. firmadas por mes:** 30–42 entre julio y diciembre de 2023, y 4–21 desde marzo de 2024.
   - **Mediana del capital de las S.A.:** $500.000 antes, **$30.000.000 exactos** después. El 89 % de las S.A. posteriores declara ≥ $30 M, contra el 2 % de las anteriores.
   - **Mediana del capital de las S.A.S.:** de $400.000 a $1.000.000. No las alcanza: siguen con un mínimo de 2 salarios mínimos.
   - **Resultado:** las S.A. bajan de 388 (2023) a 217 (2024) y 157 (2025), y las S.A.S. suben de 2.079 a 2.415.
   - Las S.R.L. también bajan (154, 124, 72) sin una norma que las afecte directamente. Quedan como sustitución gradual hacia la S.A.S.; no se encontró una norma específica (ver §5).

### 2.3 Sacando las reglas del medio

La sustitución S.A. → S.A.S. de 2024 coincidió con la recesión y fabricaba correlaciones: las S.A.S. parecían contracíclicas y las S.A., procíclicas. La prueba es mirar **S.A. + S.A.S. juntas**, o las tres sociedades juntas, que neutraliza la sustitución.

Correlaciones con la serie neutralizada (S.A. + S.A.S.), desde 2021-07, sin pandemia:

| Variable | Desfase 0 | Desfase 4 meses |
|---|---|---|
| EMAE | +0,08 | −0,13 |
| Empleo Mendoza | −0,29 | −0,15 |
| Salario real | −0,59 | −0,43 |
| Crédito real | −0,67 | −0,69 |
| Tipo de cambio real | +0,48 | +0,54 |

- **Con la actividad y con el empleo de Mendoza la relación desaparece.**
- **Queda una señal con el crédito y el salario real:** se crean más sociedades cuando caen, y menos cuando se recuperan.
  - 2022–2024: caen el salario y el crédito y sube el dólar real; las constituciones crecen.
  - 2025: el crédito real crece +80 % interanual, el salario se recupera y el peso se aprecia; las constituciones bajan −7 %.
- **Por qué es solo una hipótesis:**
  - Desde 2021 hay **un solo ciclo**, y un único episodio no permite separar la relación de la coincidencia.
  - Los p-valores van de < 0,01 a 0,2 según la variante.
  - Se hicieron muchas pruebas: alrededor de 4 series propias × 8 variables × 7 desfases × 3 períodos.
- Lectura posible, presentada como hipótesis: cuando el ingreso y el crédito se achican, más gente formaliza un emprendimiento propio u ordena su patrimonio en una sociedad. Cuando hay crédito barato, se consume o se invierte por otras vías.

### 2.4 Inflación y tasa

- Tasa Badlar real: sin relación clara en ninguna variante.
- Inflación interanual: débil y no significativa en la serie neutralizada (r ≈ +0,26/+0,39). Con las S.A.S. solas da r ≈ +0,67, pero es el mismo espejismo del traspaso S.A. → S.A.S.: la inflación alta de 2023–2024 coincidió con el Decreto 209. (En la exploración se había anotado "sin relación en todas las variantes"; con el cálculo final no es así para las S.A.S. solas.)
- La "inflación mensual" se sacó: daba lo mismo que la interanual y sumaba una prueba más.

---

## 3. Estructura del informe

**Título:** "¿La economía crea sociedades?"
**Subtítulo:** "Nueve años de constituciones en Mendoza contra el PBI, el empleo y el salario"
**Etiqueta:** `EtiquetaEstudio` con datos hasta junio de 2026 (§6).

0. **Resumen** (bullets calculados con los datos):
   - el total no sigue a la economía;
   - los grandes saltos son cambios de reglas;
   - una vez neutralizadas, la única señal es con el crédito y el salario real, y es una hipótesis.
1. **Dos curvas que no se parecen.**
   - Gráfico: constituciones (12 meses móviles, índice 2019 = 100) contra EMAE y empleo privado de Mendoza (mismo índice), de 2018 a 2026, con la pandemia sombreada.
   - Tabla anual: constituciones, EMAE, empleo de Mendoza y PBG de Mendoza de prensa, marcando "sin dato" donde falta.
2. **Lo que sí mueve la serie: las reglas.**
   - Gráfico apilado por tipo (S.A.S., S.A., S.R.L.) por trimestre, con marcas numeradas: 11/09/2017 primera S.A.S.; 01/03/2020 Res. 420; 20/03/2020 aislamiento; 01/03/2024 Decreto 209.
   - Recuadro del Decreto 209: S.A. firmadas por mes antes y después, y mediana del capital ($500.000 → $30.000.000).
   - Enlace al informe de la pandemia.
3. **Sacando las reglas del medio.**
   - Gráfico: variación interanual de S.A. + S.A.S. contra crédito real y salario real (eje invertido o dos paneles).
   - Tabla con **todas** las variables probadas (r y p, desfase 0 y 4), incluidas las que no dieron, por transparencia.
4. **Una hipótesis, no una conclusión.**
   - El ciclo 2022–2025, por qué un solo ciclo no alcanza y qué datos lo confirmarían (los próximos años).
5. **Metodología y límites**:
   - qué se cuenta;
   - por qué variaciones interanuales de 12 meses móviles;
   - exclusión de la pandemia;
   - permutación por bloques;
   - multiplicidad de pruebas;
   - las series son nacionales salvo el empleo;
   - el PBG solo es anual.
6. **Fuentes** numeradas.

---

## 4. Diseño técnico

Sigue el patrón de `informePandemia.ts`.

- **Series macro estáticas en el repo**, porque el estudio es fechado: `backend/src/datos/seriesMacro.json`, con la fecha de descarga, el ID, la descripción y los pares [mes, valor].
  - Un script `backend/scripts/bajarSeriesMacro.ts` las regenera desde la API (no corre en producción).
  - Así el informe no depende de que la API esté arriba y las cifras no cambian por revisiones del INDEC.
- **`backend/src/informeMacro.ts`**:
  - cuenta las constituciones por mes y tipo desde la base, excluyendo ocultas, con la misma clave de caché que pandemia (ocultamientos);
  - cruza con las series estáticas y calcula las variaciones, las correlaciones y los p por permutación con semilla fija, para que sean reproducibles;
  - el costo es bajo: alrededor de 8 variables × 2 desfases × 3.000 permutaciones × 60 puntos.
- **Endpoint `GET /api/informes/macro`** en `informes.ts`.
- **Frontend:**
  - `lib/informeMacroTextos.ts` (textos, fuentes, eventos);
  - `pages/InformeMacro.tsx`, que reusa `GraficoSerieTemporal` (bandas y marcas ya existen);
  - un gráfico apilado nuevo, o reusar `GraficoBarras` apilado si existe;
  - `components/pdf/InformeMacroPDF.tsx`, que reusa `LineasPDF` (habría que extraerlo de `InformePandemiaPDF` a un componente propio);
  - `exportarMacroPDF`.
- **Integración:** ruta `/informes/economia`; tarjeta en "Estudios fechados"; HTML para buscadores en `seo.ts` con sitemap y lista de informes; tipo de descarga `informe_macro` y su etiqueta en admin.
- **Privacidad:** solo agregados. No se nombra ninguna sociedad ni persona.

---

## 5. Pendientes

Cerrados en esta ronda:
- ✅ **Caída de S.A. y S.R.L. en 2024–2025.** La de las S.A. la explica el Decreto 209/2024 [N3], verificado con el capital declarado. La de las S.R.L. queda como sustitución gradual: no se encontró una norma específica. La ley orgánica de la DPJ de 2024 (Ley 9577) [N4] amplió competencias y creó el registro de fideicomisos [N5]; no hay evidencia de que cambie el costo de una S.R.L.
- ✅ **Serie de Mendoza más frecuente:** asalariados privados registrados (SIPA), mensual y desestacionalizada [M1]. No muestra relación.
- ✅ **Verificación en producción** (§1.3).

Abiertos, ninguno bloquea:
- **Serie oficial del PBG de la DEIE** (base 2004, 2017–2025), para reemplazar las cifras de prensa y completar 2019 y 2024. Si no aparece, la tabla queda con "sin dato".
- **Empleadores de la SRT por provincia** (mensual): sería mejor que el empleo para medir la creación de empresas, pero no está en la API. Queda para una versión futura.
- **Cierres de sociedades** (pedido del 13/12/2026): cuando el pipeline extraiga la sección del Boletín con disoluciones y liquidaciones, probar las mismas variables contra los cierres. Detalle en `docs/pendientes_informes.md` §3.

---

## 6. Decisiones a confirmar antes de programar

1. **Corte de datos: junio de 2026.** Es el último mes con todas las series salvo el tipo de cambio real, que llega a enero de 2026 en la API; se usa hasta donde llega y se aclara.
2. **Período del análisis estadístico:**
   - el gráfico va de 2018 a 2026;
   - las correlaciones principales van desde 2021-07, el período "limpio": después de la pandemia y con la S.A.S. ya adoptada;
   - las de 2019 y 2020 se muestran como robustez.
3. **Ruta:** `/informes/economia`.

---

## 7. Fuentes

Cada fuente lleva lo que se sacó de ella. *Leída* = se leyó la página o el documento. *Solo búsqueda* = el dato viene del fragmento que devolvió el buscador.

### Internas
- **[I1] Base del Boletín Oficial de Mendoza (este sitio).** Constituciones por mes, tipo, fecha de firma y capital inicial; primera S.A.S. el 11/09/2017; mediana del capital de las S.A. de $500.000 a $30.000.000.
- **[I2] Informe "La pandemia y la creación de sociedades"** (`/informes/pandemia`). Explica el corte de 2020.

### Macro
- **[M1] API Series de Tiempo, datos.gob.ar** — https://apis.datos.gob.ar/series/api/. Todas las series de la tabla §1.2 (IDs ahí), incluida la de asalariados privados registrados de Mendoza (SIPA). *Consultada (descarga JSON).*
- **[M2] Dataset EMAE, datos.gob.ar** — https://datos.gob.ar/dataset/sspm-estimador-mensual-actividad-economica-emae-base-2004. Ficha: fuente primaria INDEC, base 2004. *Solo búsqueda.*

### PBG de Mendoza (prensa y academia)
- **[P1] OERU UNCuyo, PBG 2018** — https://fce.uncuyo.edu.ar/oeru/upload/pbg-2018texto.pdf. 2017: +1,4 %; 2018: +0,2 % (datos de la DEIE). *Solo búsqueda.*
- **[P2] Los Andes, "PBG Mendoza creció 9,7%…"** — https://www.losandes.com.ar/economia/pbg-mendoza-crecio-97-pero-se-achico-en-la-ultima-decada/. 2021: +9,7 %; 2020: ≈ −7 %; la DEIE pasó de base 1993 a 2004. *Solo búsqueda.*
- **[P3] Los Andes, PBG 2022** — https://www.losandes.com.ar/economia/en-2022-el-pbg-de-mendoza-crecio-4-por-debajo-del-52-del-pbi-nacional/. 2022: +4 %. *Solo búsqueda.*
- **[P4] Los Andes, PBG 2023** — https://www.losandes.com.ar/economia/en-2023-la-economia-mendocina-cayo-06-y-solo-crecio-2-en-10-anos/. 2023: −0,6 %; 2020: −8 % (otra versión de la serie). *Solo búsqueda.*
- **[P5] El Sol, PBG 2025** — https://www.elsol.com.ar/mendoza/la-economia-de-mendoza-crecio-16-en-2025-y-acelero-respecto-de-2024/. 2025: +1,6 %, provisorio; la versión final de la DEIE sale a mitad de año. *Solo búsqueda.*
- **[P6] Diario San Rafael, "Ocho indicadores para leer la economía de Mendoza…"** — https://diariosanrafael.com.ar/ocho-indicadores-para-leer-la-economia-de-mendoza-en-medio-de-la-recesion-nacional/. Mendoza no tiene un equivalente provincial del EMAE. *Solo búsqueda.*
- **[P7] Indicadores académicos de actividad de Mendoza** — https://bdigital.uncu.edu.ar/objetos_digitales/12325/pizzi-indicadorcompuestoactividadeconomicamendoza.pdf y https://bdigital.uncu.edu.ar/objetos_digitales/15384/17-indicadoreconmicoregional.pdf. Existen indicadores mensuales, pero llegan hasta alrededor de 2017 y no son series vigentes; se descartaron. *Solo búsqueda.*

### Normativa
- **[N1] Ley 27.349 (Apoyo al Capital Emprendedor), abril de 2017.** Crea la S.A.S. Se cita por su número; falta poner el enlace a InfoLEG al programar.
- **[N2] Gobierno de Mendoza, "El Gobierno de Mendoza reglamenta la Sociedad por Acciones Simplificadas", 27/02/2020** — https://www.mendoza.gov.ar/prensa/el-gobierno-de-mendoza-reglamenta-la-sociedad-por-acciones-simplificadas-2/. La Res. DPJ 420/2020 rige desde el 01/03/2020; capital mínimo de 2 salarios mínimos; constitución en 48 h. *Leída.*
- **[N3] Decreto 209/2024** — https://www.argentina.gob.ar/normativa/nacional/decreto-209-2024-396992/texto. Capital mínimo de las S.A. de $100.000 a $30.000.000 (art. 186, Ley 19.550), desde el 01/03/2024; la S.R.L. no tiene capital mínimo legal. Confirmado por resumen en CPCECABA (https://web.cpcecba.org.ar/empresas-se-eleva-el-capital-minimo-para-constituirse-como-sociedad-anonima/) y Ámbito (https://www.ambito.com/economia/sociedades-anonimas-el-gobierno-actualiza-el-capital-social-exigido-despues-12-anos-n5957670). *Solo búsqueda; leer el texto oficial al programar.*
- **[N4] Ley orgánica de la DPJ de Mendoza (Ley 9577), sancionada en septiembre de 2024** — https://www.mendoza.gov.ar/prensa/gobierno-presento-en-san-rafael-la-ley-organica-de-la-direccion-de-personas-juridicas-y-registro-publico/. Amplió competencias de la DPJ, incluido el registro de fideicomisos. El número de ley se infiere de resoluciones posteriores que la citan. *Solo búsqueda.* La nota de MDZ sobre la sanción (https://www.mdzol.com/politica/2024/9/25/oficial-sancionaron-una-ley-para-que-sea-mas-facil-crear-empresas-en-mendoza-1154752.html) devolvió 403 y no se pudo leer.
- **[N5] Res. DPJ 5555/2024 y "Mendoza presenta nuevo registro para contratos de fideicomiso"** — https://www.mendoza.gov.ar/wp-content/uploads/sites/19/2024/12/Resolucion-No-5555.pdf y https://www.mendoza.gov.ar/prensa/mendoza-presenta-nuevo-registro-para-contratos-de-fideicomiso/. Registro de fideicomisos desde el 01/01/2025: explica por qué aparecen fideicomisos en la base desde 2025 y por qué se excluyen. *Solo búsqueda.*

### Consultadas sin resultado útil
- **OEDE, estadísticas provinciales** — https://www.argentina.gob.ar/trabajo/estadisticas/oede-estadisticas-provinciales. Las series de empresas por provincia son anuales; el empleo mensual se tomó de la API [M1]. *Solo búsqueda.*
- **El Sol, empresas empleadoras en Mendoza (SRT)** — https://www.elsol.com.ar/mendoza/mendoza-perdio-casi-700-empresas-en-el-ultimo-ano-en-medio-de-una-caida-que-golpea-a-casi-todo-el-pais/. La SRT publica empleadores por provincia, pero no está en la API; queda para el futuro. *Solo búsqueda.*
- **Normativa de la DPJ de Mendoza sobre S.A./S.R.L. en 2024** (atencionciudadana.mendoza.gob.ar, boe.mendoza.gov.ar): no apareció ninguna norma provincial que explique la caída de las S.R.L.

---

## 8. Implementación (13/12/2026)

- `backend/scripts/bajarSeriesMacro.ts` → genera `backend/src/data/seriesMacro.ts` (series fijas, corte 2026-06; el tipo de cambio real llega a 2025-12).
- `backend/src/informeMacro.ts` + `GET /api/informes/economia` (caché por ocultamientos; permutaciones con semilla fija, 2.000 por prueba).
- `frontend/src/lib/informeMacroTextos.ts`, `pages/InformeMacro.tsx`, `components/pdf/InformeMacroPDF.tsx`.
- `components/pdf/SerieTemporalPDF.tsx`: gráfico de series y tabla para PDF, sacados de `InformePandemiaPDF.tsx` (que ahora los reusa).
- `GraficoSerieTemporal.tsx`: admite valores negativos en líneas y `ejeDesdeCero={false}`.
- Ruta, tarjeta del hub, HTML para buscadores, sitemap y tipo de descarga `informe_macro`.
- En el PDF, Helvetica no tiene "−" ni "≥": se reemplazan (ver `sinMenos` en el PDF).
