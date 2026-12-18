// Tabla "Departamento × tipo societario" de cada anuario, sobre el cubo de
// constituciones (migración 060). La usan la API del anuario (la página en
// React y su PDF) y el HTML para buscadores (seo.ts), así los dos muestran
// las mismas cifras. Ver docs/plan_mcp_cruces_y_recientes.md (E).
import type { Pool } from "pg";

// Columnas fijas para poder comparar años entre sí: las tres formas que
// concentran casi todo, y el resto junto.
const COLUMNAS_FIJAS = ["S.A.S.", "S.A.", "S.R.L."];
const OTROS = "Otros";
const SIN_DOMICILIO = "Sin domicilio cargado";

export interface CruceDepartamentoTipo {
  columnas: string[];
  filas: { departamento: string; valores: number[]; total: number }[];
  totales: number[];
  total: number;
}

export async function cruceDepartamentoTipo(pool: Pool, anio: number): Promise<CruceDepartamentoTipo> {
  const { rows } = await pool.query<{ departamento: string; tipo: string; n: number }>(
    `SELECT coalesce(dep.nombre, '${SIN_DOMICILIO}') AS departamento,
            coalesce(ts.abreviatura, ts.nombre, 'Sin tipo') AS tipo,
            sum(k.cantidad)::int AS n
       FROM informe_constituciones_cubo k
       LEFT JOIN departamentos dep ON dep.id = k.departamento_id
       LEFT JOIN tipos_sociedad ts ON ts.id = k.tipo_sociedad_id
      WHERE k.anio = $1
      GROUP BY 1, 2`,
    [anio],
  );

  const hayOtros = rows.some((r) => !COLUMNAS_FIJAS.includes(r.tipo));
  const columnas = hayOtros ? [...COLUMNAS_FIJAS, OTROS] : [...COLUMNAS_FIJAS];
  const indice = (tipo: string) => {
    const i = COLUMNAS_FIJAS.indexOf(tipo);
    return i >= 0 ? i : columnas.length - 1;
  };

  const porDepartamento = new Map<string, number[]>();
  for (const r of rows) {
    const valores = porDepartamento.get(r.departamento) ?? columnas.map(() => 0);
    valores[indice(r.tipo)] += r.n;
    porDepartamento.set(r.departamento, valores);
  }

  const filas = [...porDepartamento.entries()]
    .map(([departamento, valores]) => ({ departamento, valores, total: valores.reduce((a, b) => a + b, 0) }))
    // Por total, y "Sin domicilio cargado" siempre al final.
    .sort(
      (a, b) =>
        Number(a.departamento === SIN_DOMICILIO) - Number(b.departamento === SIN_DOMICILIO) ||
        b.total - a.total ||
        a.departamento.localeCompare(b.departamento, "es"),
    );
  const totales = columnas.map((_, i) => filas.reduce((acc, f) => acc + f.valores[i], 0));
  return { columnas, filas, totales, total: totales.reduce((a, b) => a + b, 0) };
}

const num = (v: number) => v.toLocaleString("es-AR");

// Dos frases con los cruces más buscables ("S.A.S. en Godoy Cruz en 2025"),
// para el HTML que lee Google.
export function frasesCruce(anio: number, c: CruceDepartamentoTipo): string[] {
  const conDomicilio = c.filas.filter((f) => f.departamento !== SIN_DOMICILIO);
  if (conDomicilio.length === 0) return [];
  const iSas = c.columnas.indexOf("S.A.S.");
  const primeros = conDomicilio.slice(0, 3);
  const frases = [
    `En ${anio} se constituyeron ${primeros
      .map((f) => `${num(f.valores[iSas])} S.A.S. en ${f.departamento}`)
      .join(", ")
      .replace(/, ([^,]*)$/, " y $1")}.`,
  ];
  const iSa = c.columnas.indexOf("S.A.");
  const iSrl = c.columnas.indexOf("S.R.L.");
  const masSa = [...conDomicilio].sort((a, b) => b.valores[iSa] - a.valores[iSa])[0];
  const masSrl = [...conDomicilio].sort((a, b) => b.valores[iSrl] - a.valores[iSrl])[0];
  if (masSa.valores[iSa] > 0 && masSrl.valores[iSrl] > 0) {
    frases.push(
      masSa.departamento === masSrl.departamento
        ? `${masSa.departamento} fue además el departamento con más sociedades anónimas (${num(masSa.valores[iSa])}) y con más S.R.L. (${num(masSrl.valores[iSrl])}).`
        : `El departamento con más sociedades anónimas fue ${masSa.departamento} (${num(masSa.valores[iSa])}) y el de más S.R.L., ${masSrl.departamento} (${num(masSrl.valores[iSrl])}).`,
    );
  }
  return frases;
}
