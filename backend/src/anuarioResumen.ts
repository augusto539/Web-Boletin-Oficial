// Párrafo propio de cada anuario, armado con sus cifras: qué tuvo de
// particular ese año (variación contra el anterior, lugar en la serie, tipo
// societario, mes pico, departamento y actividad). Lo usan la API (la página
// en React lo muestra) y el HTML para buscadores (seo.ts), así los dos dicen
// lo mismo. Antes los diez anuarios eran casi idénticos para Google: mismo
// texto, solo cambiaban los números de las tablas.
import type { Pool } from "pg";

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const num = (v: number) => Math.round(v).toLocaleString("es-AR");
const pct = (parte: number, total: number) =>
  `${((100 * parte) / Math.max(1, total)).toLocaleString("es-AR", { maximumFractionDigits: 0 })} %`;
const ORDINAL = ["", "primer", "segundo", "tercer", "cuarto", "quinto", "sexto", "séptimo", "octavo", "noveno", "décimo"];

export async function resumenAnuario(pool: Pool, anio: number): Promise<string[]> {
  const [serie, meses, tipos, deps, acts] = await Promise.all([
    pool.query<{ anio: number; n: number }>(
      "SELECT anio, sociedades_constituidas AS n FROM informe_anuario ORDER BY anio",
    ),
    pool.query<{ mes: number; n: number }>(
      "SELECT mes, cantidad_sociedades AS n FROM informe_anuario_mes WHERE anio = $1 ORDER BY n DESC, mes",
      [anio],
    ),
    pool.query<{ tipo: string; n: number }>(
      "SELECT tipo_sociedad AS tipo, cantidad_sociedades AS n FROM informe_anuario_tipo_sociedad WHERE anio = $1 ORDER BY n DESC, tipo",
      [anio],
    ),
    pool.query<{ nombre: string; n: number }>(
      `SELECT d.nombre, i.cantidad_sociedades AS n
       FROM informe_departamento_por_anio i JOIN departamentos d ON d.id = i.departamento_id
       WHERE i.anio = $1 ORDER BY n DESC, d.nombre LIMIT 2`,
      [anio],
    ),
    pool.query<{ grupo: string; n: number }>(
      "SELECT grupo_clae AS grupo, cantidad_sociedades AS n FROM informe_anuario_actividad WHERE anio = $1 ORDER BY n DESC, grupo LIMIT 1",
      [anio],
    ),
  ]);

  const fila = serie.rows.find((r) => r.anio === anio);
  if (!fila) return [];
  const total = fila.n;
  const enCurso = anio >= new Date().getFullYear();
  const lineas: string[] = [];

  if (enCurso) {
    lineas.push(
      `En lo que va de ${anio} se constituyeron ${num(total)} sociedades en Mendoza. Es el año en curso: la cifra crece con cada boletín, y las sociedades firmadas en las últimas semanas todavía no se publicaron.`,
    );
  } else {
    const anterior = serie.rows.find((r) => r.anio === anio - 1);
    let frase = `En ${anio} se constituyeron ${num(total)} sociedades en Mendoza`;
    if (anterior && anterior.n > 0) {
      const v = ((total - anterior.n) / anterior.n) * 100;
      frase +=
        Math.abs(v) < 0.5
          ? `, prácticamente las mismas que en ${anio - 1} (${num(anterior.n)})`
          : `, ${Math.abs(v).toLocaleString("es-AR", { maximumFractionDigits: 0 })} % ${v > 0 ? "más" : "menos"} que en ${anio - 1} (${num(anterior.n)})`;
    }
    // Lugar en la serie, solo entre años cerrados.
    const cerrados = serie.rows.filter((r) => r.anio < new Date().getFullYear());
    const puesto = [...cerrados].sort((a, b) => b.n - a.n).findIndex((r) => r.anio === anio) + 1;
    // El primer año de la serie no se rankea: "el que menos desde 2017",
    // dicho de 2017, no dice nada.
    if (cerrados.length >= 3 && puesto >= 1 && anio > cerrados[0]!.anio) {
      const desde = cerrados[0]!.anio;
      if (puesto === 1) frase += `: el año con más constituciones desde ${desde}`;
      else if (puesto === cerrados.length) frase += `: el año con menos constituciones desde ${desde}`;
      else if (puesto <= 3) frase += `: el ${ORDINAL[puesto]} año con más constituciones desde ${desde}`;
    }
    lineas.push(`${frase}.`);
  }

  const tipo = tipos.rows[0];
  const totalTipos = tipos.rows.reduce((s, r) => s + r.n, 0);
  const mes = meses.rows[0];
  const partes: string[] = [];
  if (tipo && totalTipos > 0) partes.push(`El ${pct(tipo.n, totalTipos)} fueron ${tipo.tipo}`);
  if (mes && mes.n > 0 && !enCurso) partes.push(`el mes con más constituciones fue ${MESES[mes.mes - 1]} (${num(mes.n)})`);
  if (partes.length) lineas.push(`${partes.join(", y ")}.`);

  const [d1, d2] = deps.rows;
  const act = acts.rows[0];
  const territorio: string[] = [];
  if (d1) {
    territorio.push(
      `${d1.nombre} concentró ${num(d1.n)} constituciones (${pct(d1.n, total)})${d2 ? `, seguido de ${d2.nombre} (${num(d2.n)})` : ""}`,
    );
  }
  if (act) {
    territorio.push(`la actividad principal más frecuente fue ${act.grupo.charAt(0).toLowerCase()}${act.grupo.slice(1)}, con ${num(act.n)} sociedades`);
  }
  if (territorio.length) lineas.push(`${territorio.join("; ")}.`);

  // Cierra cada oración sin duplicar el punto de una abreviatura ("S.A.S.").
  return lineas.map((l) => l.replace(/\.\.$/, "."));
}
