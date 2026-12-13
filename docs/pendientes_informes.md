# Pendientes de /informes (anotado el 13/12/2026)

**Ambos puntos hechos el 13/12/2026.** Estudios fechados: `components/EtiquetaEstudio.tsx`
(web), `pdf/EtiquetaEstudioPDF.tsx` y `ETIQUETA_ESTUDIO_HTML` en `seo.ts`; la fecha
"julio de 2026" es `DATOS_HASTA_ESTUDIOS`. Para el próximo relevamiento hay que
actualizarla ahí y en el hub. Informes en vivo: `EtiquetaEnVivo`. El hub tiene
las secciones "Informes en vivo" y "Estudios fechados".

## 1. Etiqueta de fecha en todos los informes

Casi todos los informes son **estudios fechados**: sus cifras están fijas en
`frontend/src/data/*.ts` (y su copia `backend/src/data/*.ts` para el HTML de
SEO en `seo.ts`) desde el día en que se hizo el análisis, y no se recalculan.
Hoy el lector no tiene forma de saberlo.

Hacer en todos lo mismo que ya tiene "El mapa oculto" (`InformeAnalisisRedes.tsx`,
13/12/2026): una etiqueta visible "Análisis al dd/mm/aaaa" debajo del encabezado,
una línea equivalente en el PDF y en el HTML de SEO, y, si existe, un link a
la versión que se actualiza sola.

- Conviene un componente común (p. ej. `EtiquetaEstudioFechado`) en vez de
  copiar el bloque en cada página.
- Hay que averiguar la fecha real de cada estudio (los `git log` de cada
  `data/*.ts` y los documentos fuente en el repo del pipeline,
  `Resultados/Informes/`, sirven de guía).
- Los informes que ya se recalculan solos (anuarios y departamentos más
  activos, ver `recalcularInformes` en `backend/src/informes.ts`) llevan en
  cambio "Actualizado el …" con la fecha del último recálculo.

## 2. Sección nueva en el hub para los estudios que se actualizan solos

En `InformesHub.tsx`, separar los informes **en vivo** (se recalculan solos:
anuarios, departamentos más activos, "La red societaria de Mendoza") de los
**estudios fechados** (nichos, mujeres fundadoras, actividades CLAE, "El mapa
oculto"…), cada grupo con su título y una línea que explique la diferencia.

## 3. Informe "¿La economía crea sociedades?": sumar los cierres (pendiente, 13/12/2026)

Cuando el pipeline extraiga la otra sección del Boletín donde se publican las
disoluciones, liquidaciones y cancelaciones de sociedades, buscar relaciones de
esos cierres con las mismas variables macro del informe (`backend/src/data/seriesMacro.ts`,
`backend/src/informeMacro.ts`): EMAE, empleo privado de Mendoza, salario real,
crédito real, tipo de cambio real, inflación y Badlar. Hipótesis a probar: los
cierres deberían ser más procíclicos (suben en las recesiones) que las
constituciones. Usar el mismo método (variación interanual de 12 meses móviles,
sin pandemia, permutación por bloques) y, si da algo, sumar una sección
"aperturas contra cierres" al informe. Detalle del método en
`docs/plan_informe_macro.md`.
