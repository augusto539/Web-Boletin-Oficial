# Plan (para más adelante): informe "La red societaria de Mendoza"

Estado: **pendiente**. Se decidió el 12/12/2026 hacer primero las métricas de red
en el panel de admin y después en las fichas; este informe queda para después.

## Idea

Un informe editorial (mismo estilo que los informes de nicho: gráficos, cifras
destacadas, PDF) sobre la estructura de la red de personas y sociedades del
Boletín Oficial de Mendoza.

## Contenido propuesto

- Cifras de la red: nodos (personas / sociedades), vínculos, componentes.
- La "isla gigante": qué porcentaje de las entidades está conectado entre sí.
- Grados de separación: diámetro y distancia promedio dentro de la isla gigante.
- Distribución de grados: cuántas personas participan en 1, 2, 3, 5+, 10+ sociedades.
- Comunidades (Louvain): agrupaciones naturales, con su tamaño y, si se puede,
  su actividad económica (CLAE) predominante.
- Rankings **de sociedades** (no de personas, ver privacidad): más socios,
  mayores "puentes" (intermediación), mayor PageRank.

## Decisiones ya tomadas / cuidados

- **Privacidad (Ley 25.326):** en el sitio público no publicar rankings de
  personas físicas (sería perfilar personas con nombre y apellido). Rankings
  de personas, solo en el admin.
- **Habeas data:** todo se calcula sobre entidades visibles (`oculta = false`).
- **Calidad de datos:** socios jurídicos sin resolver y personas duplicadas
  cortan conexiones; las cifras subestiman el tamaño real de los grupos.
  Decirlo en el informe.
- **Reutilizar** el cálculo nocturno de métricas de red que se hace para el
  admin (tablas `red_metricas_*`), no recalcular nada aparte.

## Datos de referencia (base local, 12/12/2026, con escribanos)

55.327 nodos (36.153 personas, 19.174 sociedades), 49.111 vínculos únicos,
10.341 componentes, isla gigante de 9.675 nodos; 7.305 personas en 2+ sociedades.
