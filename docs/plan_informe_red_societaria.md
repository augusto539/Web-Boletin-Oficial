# Plan: informe "La red societaria de Mendoza" (en vivo)

Estado: **plan, para revisar** (13/12/2026). Reemplaza el borrador del 12/12.

## Qué es y en qué se diferencia de lo que ya hay

Ya existe un informe publicado sobre el mismo tema: **"El mapa oculto de las
sociedades mendocinas"** (`/informes/analisis-redes`). Es **estático**: todos sus
números están fijos en `frontend/src/data/analisisRedes.ts` y vienen de un
análisis externo hecho una sola vez (p. ej. isla mayor de 1.618 nodos; hoy la red
real tiene 3.510). Su valor es narrativo: el papel de los domicilios, el quiebre
de 2022, los casos de Embarca y del holding energético.

El informe nuevo es **en vivo**: se arma solo con el cálculo nocturno de la red
(el mismo del panel de admin), así que sus cifras siempre están al día y cambian
al ocultar una entidad. Los dos se enlazan entre sí: el viejo explica *por qué*
la red es como es; el nuevo muestra *cómo está hoy y cómo viene cambiando*.

## Secciones

0. **Encabezado.** Título, "Actualizado el dd/mm/aaaa" (fecha del último cálculo),
   botón de descarga en PDF (pide registro, como el resto).
1. **Cifras clave** (tarjetas): sociedades, personas y vínculos en la red; islas;
   % de la red en la isla mayor; grados de separación (distancia promedio y
   diámetro de la isla mayor).
2. **Un archipiélago.** Distribución de islas por tamaño (2, 3, 4–9, 10–99, 100+
   nodos): la mayoría son una sociedad con sus 2 o 3 socios.
3. **Cómo se formó la isla mayor.** Su tamaño año a año y el % de la red que
   ocupa; cuánto creció por fusión con otras islas y cuánto por acreción.
4. **Las otras islas grandes.** Las 10 mayores de hoy, nombradas por su sociedad
   con más vínculos (con link a la ficha), tamaño, desde cuándo existen y cómo
   crecieron.
5. **¿Más gente con más sociedades?** Por año: personas que fundan su primera
   sociedad y las que ya tenían otra; % de personas con 2+, 3+ y 6+ sociedades;
   miembros promedio por sociedad nueva.
6. **Las sociedades más conectadas.** Tres rankings de **sociedades** (top 10):
   más vínculos, mayores puentes (intermediación) y más centrales (PageRank),
   con link a la ficha y una línea que explica cada medida en criollo.
7. **Comunidades** (Louvain): cuántas hay, tamaño de las mayores y, para cada una
   de las 5 mayores, la actividad (CLAE) más frecuente entre sus sociedades.
8. **Metodología y límites.** Qué es la red (sin escribanos, sin socios jurídicos
   sin resolver, solo entidades visibles); la base no registra salidas, así que
   las islas no se achican; duplicados de personas cortan conexiones (las cifras
   subestiman los grupos); cálculo diario. Link a "El mapa oculto".
9. **Glosario corto:** isla, puente, PageRank, comunidad.

Todo con los componentes de gráficos que ya existen (`GraficoBarras`,
`GraficoLinea`, `GraficoBarrasHorizontal`, `GraficoSerieTemporal`) y el mismo
estilo visual de los otros informes.

## Privacidad (Ley 25.326)

- **Ningún ranking ni listado de personas físicas.** Las personas aparecen solo
  como cantidades agregadas. Sociedades sí (son personas jurídicas, y sus
  fichas ya son públicas).
- **Ocultas:** todo sale de la red de entidades visibles. Los rankings de
  sociedades se leen a través de RLS (ver abajo), así que una sociedad oculta
  desaparece del informe en el acto, sin esperar el recálculo.

## Datos: de dónde salen y cómo llegan al sitio público

- **Se calcula una sola vez, junto con las métricas de red** (recálculo nocturno,
  botón del admin y al ocultar/desocultar). No se agrega ningún cálculo nuevo de
  grafos: se reusa `red_metricas_nodo`, `red_metricas_globales` y la evolución
  de las islas; solo se suman unas consultas SQL de agregación (tamaños de islas,
  comunidades con su CLAE, la concentración por año de `evolucion.ts`).
- **Migración nueva** con dos tablas para la API pública (rol `boletin_api`):
  - `informe_red_societaria`: una fila con un JSON de **agregados puros** (cifras,
    distribuciones, series por año, islas sin nombre de personas).
  - `informe_red_ranking` (tipo de ranking, posición, `sociedad_id`, valor): se
    expone junto con el nombre de la sociedad, con RLS. Una sociedad oculta no
    aparece.
  Ninguna de las dos tiene `persona_id`.
- El frontend las lee por GraphQL, como el anuario.

## Pasos de implementación

1. Migración 054 (tablas + grants + comentarios de PostGraphile).
2. Backend: `informeRed.ts` arma y guarda el informe al final de cada
   recálculo de la red (en la misma transacción).
3. Frontend: página `InformeRedSocietaria.tsx`, ruta `/informes/red-societaria`,
   tarjeta en `InformesHub`, links cruzados con "El mapa oculto".
4. PDF descargable (`exportarInforme.tsx` + componente react-pdf), mismo
   formato que los demás informes.
5. Verificación: datos contra el panel de admin, ocultar una sociedad del
   ranking y ver que desaparece, PDF.

## Para decidir

1. ¿Informe nuevo en vivo (recomendado) o reemplazar los números de "El mapa
   oculto"? Mezclar números vivos con un texto escrito para números fijos
   deja frases que dejan de ser ciertas.
2. **"El mapa oculto" publica hoy un ranking de 10 personas con nombre,
   apellido y profesión** (sección 4, "Quiénes son los puentes estructurales").
   Choca con la regla de no rankear personas en el sitio público. ¿Lo
   anonimizamos (solo profesión, o "Persona 1…10") o lo dejamos?
3. ¿El PDF va en la primera versión o después?
4. ¿Incluimos la sección de comunidades con su actividad CLAE? Es la parte más
   "nueva" pero también la más difícil de explicar.
