// Datos del estudio "¿La economía crea sociedades?" (/informes/economia).
// Plan, hallazgos y fuentes: docs/plan_informe_macro.md.
//
// Estudio FECHADO, con corte en SERIES_MACRO_CORTE (junio de 2026):
//   · las constituciones salen de la base (respetan las bajas: se excluyen las
//     sociedades ocultas), por mes de publicación;
//   · las series macro están fijas en data/seriesMacro.ts (las genera
//     scripts/bajarSeriesMacro.ts), así no cambian por revisiones del INDEC.
//
// Universo: solo sociedades comerciales (S.A., S.R.L., S.A.S.). Los
// fideicomisos aparecen recién en 2025 porque Mendoza abrió ese registro, y
// meterían un salto artificial.
//
// Método (§2 del plan): variación interanual de los totales de 12 meses
// móviles, sin la pandemia (03/2020–06/2021), con significancia por
// permutación circular por bloques de 12 meses (conserva la autocorrelación).
// La semilla es fija para que los p-valores sean reproducibles.
//
// PRIVACIDAD: solo agregados; no se nombra ninguna sociedad ni persona.
import { pool } from "./auth.js";
import { SERIES_MACRO, SERIES_MACRO_CORTE, SERIES_MACRO_DESCARGADAS_EL } from "./data/seriesMacro.js";

const TIPO = { sa: 1, srl: 2, sas: 3 } as const;
const DESDE_MES = "2017-01";
/** Período "limpio" del análisis principal: después de la pandemia y con la S.A.S. ya adoptada. */
export const ANALISIS_DESDE = "2021-07";
const PANDEMIA = { desde: "2020-03", hasta: "2021-06" };
const DESFASES = [0, 4] as const;
const PERMUTACIONES = 2000;

/**
 * PBG de Mendoza (DEIE), variación anual. No hay serie oficial accesible y la
 * DEIE cambió de base (1993 → 2004): son cifras de prensa, solo para mostrar.
 * Fuentes en el plan, §1.2 ([P1]–[P5]).
 */
const PBG_MENDOZA: Record<number, number | null> = {
  2018: 0.2,
  2019: null,
  2020: -8.0, // versión de 2023 [P4]; una nota anterior decía ≈ −7 % [P2]
  2021: 9.7,
  2022: 4.0,
  2023: -0.6,
  2024: null,
  2025: 1.6,
};

export interface MesMacro {
  mes: string;
  sas: number;
  sa: number;
  srl: number;
  total: number;
}

export interface AnioMacro {
  anio: number;
  total: number;
  sas: number;
  sa: number;
  srl: number;
  /** Variaciones % contra el año anterior (null sin dato). */
  variacion: number | null;
  emae: number | null;
  empleoMendoza: number | null;
  pbgMendoza: number | null;
}

export interface Prueba {
  r: number;
  p: number;
  n: number;
}

export interface VariablePrueba {
  clave: string;
  nombre: string;
  /** Análisis principal: S.A. + S.A.S., desde ANALISIS_DESDE, desfase 0 y 4 meses. */
  principal: { d0: Prueba | null; d4: Prueba | null };
  /** La misma prueba con las S.A.S. solas (muestra la señal falsa de la sustitución). */
  sasSolas: Prueba | null;
  /** Robustez: total de sociedades comerciales, desde 2019 y desde 2020, desfase 0. */
  total2019: Prueba | null;
  total2020: Prueba | null;
}

export interface InformeMacro {
  generadoEl: string;
  corte: string;
  seriesDescargadasEl: string;
  analisisDesde: string;
  pandemia: { desde: string; hasta: string };
  primeraSas: string | null;
  meses: MesMacro[];
  anios: AnioMacro[];
  /** Índices 2019 = 100 sobre 12 meses móviles (constituciones: suma; macro: promedio). */
  indices: { mes: string; constituciones: number | null; emae: number | null; empleoMendoza: number | null }[];
  /** Variaciones interanuales (12 meses móviles, %) para el gráfico de la serie neutralizada. */
  neutralizada: {
    mes: string;
    acciones: number | null;
    creditoReal: number | null;
    salarioReal: number | null;
    tipoCambioReal: number | null;
  }[];
  decreto209: {
    saFirmadasPorMes: { mes: string; sa: number }[];
    /** Mediana del capital inicial de las S.A./S.A.S. firmadas 12 meses antes y 12 meses después del 01/03/2024. */
    sa: { medianaAntes: number | null; medianaDespues: number | null; pct30MAntes: number; pct30MDespues: number; nAntes: number; nDespues: number };
    sas: { medianaAntes: number | null; medianaDespues: number | null };
  };
  pruebas: VariablePrueba[];
}

// ---------------------------------------------------------------- utilidades

type Serie = Map<string, number>;

const mesMenos = (mes: string, k: number) => {
  const [y, m] = mes.split("-").map(Number) as [number, number];
  const t = y * 12 + (m - 1) - k;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
};

const enPandemia = (mes: string) => mes >= PANDEMIA.desde && mes <= PANDEMIA.hasta;

function suma12(s: Serie, mes: string): number | null {
  let t = 0;
  for (let k = 0; k < 12; k++) {
    const v = s.get(mesMenos(mes, k));
    if (v === undefined) return null;
    t += v;
  }
  return t;
}

/** Variación interanual (log, %) del total de 12 meses móviles. Para promedios da lo mismo. */
function varIa12(s: Serie, mes: string): number | null {
  const a = suma12(s, mes);
  const b = suma12(s, mesMenos(mes, 12));
  return a && b ? Math.log(a / b) * 100 : null;
}

const real = (s: Serie, ipc: Serie): Serie =>
  new Map([...s].filter(([m]) => ipc.has(m)).map(([m, v]) => [m, v / ipc.get(m)!]));

function correlacion(x: number[], y: number[]): number {
  const n = x.length;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i]! - mx;
    const dy = y[i]! - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}

// Generador con semilla (mulberry32): p-valores reproducibles entre pedidos.
function aleatorio(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Correlación entre la variable macro (adelantada `desfase` meses) y la serie
 * de constituciones, sin la pandemia, con p por permutación circular por
 * bloques: se rota una serie respecto de la otra al menos 12 meses.
 */
function probar(x: (mes: string) => number | null, y: (mes: string) => number | null, meses: string[], desde: string, desfase: number): Prueba | null {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const m of meses) {
    if (m < desde || enPandemia(m) || enPandemia(mesMenos(m, desfase))) continue;
    const vx = x(mesMenos(m, desfase));
    const vy = y(m);
    if (vx === null || vy === null) continue;
    xs.push(vx);
    ys.push(vy);
  }
  const n = xs.length;
  if (n < 24) return null;
  const r = correlacion(xs, ys);
  const azar = aleatorio(20261213);
  let extremos = 0;
  for (let i = 0; i < PERMUTACIONES; i++) {
    const k = 12 + Math.floor(azar() * (n - 24 + 1));
    const rotada = [...ys.slice(k), ...ys.slice(0, k)];
    if (Math.abs(correlacion(xs, rotada)) >= Math.abs(r)) extremos++;
  }
  return { r: Math.round(r * 100) / 100, p: Math.round((extremos / PERMUTACIONES) * 1000) / 1000, n };
}

const mediana = (v: number[]) => {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const i = Math.floor(s.length / 2);
  return s.length % 2 ? s[i]! : (s[i - 1]! + s[i]!) / 2;
};

// -------------------------------------------------------------------- caché

let cache: { clave: string; datos: Promise<InformeMacro> } | null = null;

export async function obtenerInformeMacro(): Promise<InformeMacro> {
  const { rows } = await pool().query<{ clave: string }>(
    `SELECT concat_ws('-',
              (SELECT count(*) FROM sociedades WHERE oculta),
              (SELECT max(id) FROM registro_ocultamientos)) AS clave`,
  );
  const clave = rows[0]!.clave;
  if (!cache || cache.clave !== clave) {
    const datos = calcular();
    cache = { clave, datos };
    datos.catch(() => {
      if (cache?.datos === datos) cache = null;
    });
  }
  return cache.datos;
}

// ------------------------------------------------------------------- cálculo

const CONSTITUCIONES = `
  SELECT a.fecha_acto AS firma, b.fecha AS pub, s.tipo_sociedad_id AS tipo, s.capital_inicial AS capital
    FROM actos a
    JOIN tipos_acto t ON t.id = a.tipo_acto_id AND t.nombre = 'Constitucion'
    JOIN boletines b ON b.id = a.boletin_id
    JOIN sociedades s ON s.id = a.sociedad_id AND NOT s.oculta
   WHERE s.tipo_sociedad_id IN (${TIPO.sa}, ${TIPO.srl}, ${TIPO.sas})`;

async function calcular(): Promise<InformeMacro> {
  const q = <T extends object>(sql: string, params: unknown[] = []) =>
    pool()
      .query<T>(sql, params)
      .then((r) => r.rows);

  const corteFin = `${SERIES_MACRO_CORTE}-01`;
  const [mesesDb, primera, saFirmadas, capitales] = await Promise.all([
    q<MesMacro>(
      `WITH c AS (${CONSTITUCIONES})
       SELECT to_char(g, 'YYYY-MM') AS mes,
              count(c.tipo) FILTER (WHERE c.tipo = ${TIPO.sas})::int AS sas,
              count(c.tipo) FILTER (WHERE c.tipo = ${TIPO.sa})::int AS sa,
              count(c.tipo) FILTER (WHERE c.tipo = ${TIPO.srl})::int AS srl,
              count(c.tipo)::int AS total
         FROM generate_series($1::date, $2::date, '1 month') g
         LEFT JOIN c ON date_trunc('month', c.pub) = g
        GROUP BY g ORDER BY g`,
      [`${DESDE_MES}-01`, corteFin],
    ),
    q<{ fecha: string | null }>(
      `WITH c AS (${CONSTITUCIONES}) SELECT to_char(min(pub), 'YYYY-MM-DD') AS fecha FROM c WHERE tipo = ${TIPO.sas}`,
    ),
    q<{ mes: string; sa: number }>(
      `WITH c AS (${CONSTITUCIONES})
       SELECT to_char(g, 'YYYY-MM') AS mes, count(c.tipo)::int AS sa
         FROM generate_series('2023-01-01'::date, '2025-12-01'::date, '1 month') g
         LEFT JOIN c ON date_trunc('month', c.firma) = g AND c.tipo = ${TIPO.sa}
        GROUP BY g ORDER BY g`,
    ),
    // Doce meses antes y doce después de la vigencia del Decreto 209/2024 (01/03/2024).
    q<{ tipo: number; despues: boolean; capital: string }>(
      `WITH c AS (${CONSTITUCIONES})
       SELECT tipo, firma >= '2024-03-01' AS despues, capital::text AS capital
         FROM c
        WHERE firma BETWEEN '2023-03-01' AND '2025-02-28' AND capital IS NOT NULL AND tipo IN (${TIPO.sa}, ${TIPO.sas})`,
    ),
  ]);

  const meses = mesesDb.map((m) => m.mes);
  const serieDb = (k: keyof Omit<MesMacro, "mes">): Serie => new Map(mesesDb.map((m) => [m.mes, m[k]]));
  const total = serieDb("total");
  const sas = serieDb("sas");
  const acciones: Serie = new Map(mesesDb.map((m) => [m.mes, m.sa + m.sas]));

  const macro = (k: keyof typeof SERIES_MACRO): Serie => new Map(SERIES_MACRO[k].datos);
  const emae = macro("emae");
  const empleo = macro("empleoMendoza");
  const ipc = macro("ipc");
  const salarioReal = real(macro("salarios"), ipc);
  const creditoReal = real(macro("prestamosPersonales"), ipc);
  const tcr = macro("tipoCambioReal");
  const badlar = macro("badlar");

  const inflacionIa = (m: string) => {
    const a = ipc.get(m);
    const b = ipc.get(mesMenos(m, 12));
    return a && b ? Math.log(a / b) * 100 : null;
  };
  const promedio12 = (f: (m: string) => number | null) => (m: string) => {
    let t = 0;
    for (let k = 0; k < 12; k++) {
      const v = f(mesMenos(m, k));
      if (v === null) return null;
      t += v;
    }
    return t / 12;
  };

  const variables: { clave: string; nombre: string; x: (m: string) => number | null }[] = [
    { clave: "emae", nombre: "Actividad económica nacional (EMAE)", x: (m) => varIa12(emae, m) },
    { clave: "empleoMendoza", nombre: "Empleo privado registrado en Mendoza", x: (m) => varIa12(empleo, m) },
    { clave: "salarioReal", nombre: "Salario real", x: (m) => varIa12(salarioReal, m) },
    { clave: "creditoReal", nombre: "Crédito personal real", x: (m) => varIa12(creditoReal, m) },
    { clave: "tipoCambioReal", nombre: "Tipo de cambio real", x: (m) => varIa12(tcr, m) },
    { clave: "inflacion", nombre: "Inflación interanual", x: inflacionIa },
    {
      clave: "badlarReal",
      nombre: "Tasa de interés real (Badlar menos inflación)",
      x: promedio12((m) => {
        const b = badlar.get(m);
        const i = inflacionIa(m);
        return b === undefined || i === null ? null : b - i;
      }),
    },
  ];

  const yAcciones = (m: string) => varIa12(acciones, m);
  const ySas = (m: string) => varIa12(sas, m);
  const yTotal = (m: string) => varIa12(total, m);

  const pruebas: VariablePrueba[] = variables.map((v) => ({
    clave: v.clave,
    nombre: v.nombre,
    principal: {
      d0: probar(v.x, yAcciones, meses, ANALISIS_DESDE, DESFASES[0]),
      d4: probar(v.x, yAcciones, meses, ANALISIS_DESDE, DESFASES[1]),
    },
    sasSolas: probar(v.x, ySas, meses, ANALISIS_DESDE, DESFASES[1]),
    total2019: probar(v.x, yTotal, meses, "2019-01", 0),
    total2020: probar(v.x, yTotal, meses, "2020-01", 0),
  }));

  // Años completos.
  const promedioAnio = (s: Serie, y: number) => {
    const v = [...s].filter(([m]) => m.startsWith(`${y}-`)).map(([, x]) => x);
    return v.length === 12 ? v.reduce((a, b) => a + b, 0) / 12 : null;
  };
  const pct = (a: number | null, b: number | null) => (a !== null && b ? Math.round((a / b - 1) * 1000) / 10 : null);
  const anios: AnioMacro[] = [];
  for (let y = 2018; y <= Number(SERIES_MACRO_CORTE.slice(0, 4)); y++) {
    const del = mesesDb.filter((m) => m.mes.startsWith(`${y}-`));
    if (del.length < 12) continue;
    const ant = mesesDb.filter((m) => m.mes.startsWith(`${y - 1}-`));
    const sumar = (rs: MesMacro[], k: keyof Omit<MesMacro, "mes">) => rs.reduce((a, r) => a + r[k], 0);
    anios.push({
      anio: y,
      total: sumar(del, "total"),
      sas: sumar(del, "sas"),
      sa: sumar(del, "sa"),
      srl: sumar(del, "srl"),
      variacion: ant.length === 12 ? pct(sumar(del, "total"), sumar(ant, "total")) : null,
      emae: pct(promedioAnio(emae, y), promedioAnio(emae, y - 1)),
      empleoMendoza: pct(promedioAnio(empleo, y), promedioAnio(empleo, y - 1)),
      pbgMendoza: PBG_MENDOZA[y] ?? null,
    });
  }

  // Índices 2019 = 100 (12 meses terminados en diciembre de 2019).
  const base = (s: Serie) => suma12(s, "2019-12");
  const bTotal = base(total);
  const bEmae = base(emae);
  const bEmpleo = base(empleo);
  const indice = (s: Serie, b: number | null, m: string) => {
    const v = suma12(s, m);
    return v !== null && b ? Math.round((v / b) * 1000) / 10 : null;
  };
  const r1 = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10);
  const desdeGraficos = meses.filter((m) => m >= "2018-12");

  const capitalesDe = (tipo: number, despues: boolean) =>
    capitales.filter((c) => c.tipo === tipo && c.despues === despues).map((c) => Number(c.capital));
  const saAntes = capitalesDe(TIPO.sa, false);
  const saDespues = capitalesDe(TIPO.sa, true);
  const sobre30 = (v: number[]) => (v.length ? Math.round((v.filter((x) => x >= 30_000_000).length / v.length) * 1000) / 10 : 0);

  return {
    generadoEl: new Date().toISOString(),
    corte: SERIES_MACRO_CORTE,
    seriesDescargadasEl: SERIES_MACRO_DESCARGADAS_EL,
    analisisDesde: ANALISIS_DESDE,
    pandemia: PANDEMIA,
    primeraSas: primera[0]?.fecha ?? null,
    meses: mesesDb,
    anios,
    indices: desdeGraficos.map((m) => ({
      mes: m,
      constituciones: indice(total, bTotal, m),
      emae: indice(emae, bEmae, m),
      empleoMendoza: indice(empleo, bEmpleo, m),
    })),
    neutralizada: meses
      .filter((m) => m >= "2019-01")
      .map((m) => ({
        mes: m,
        acciones: r1(varIa12(acciones, m)),
        creditoReal: r1(varIa12(creditoReal, m)),
        salarioReal: r1(varIa12(salarioReal, m)),
        tipoCambioReal: r1(varIa12(tcr, m)),
      })),
    decreto209: {
      saFirmadasPorMes: saFirmadas,
      sa: {
        medianaAntes: mediana(saAntes),
        medianaDespues: mediana(saDespues),
        pct30MAntes: sobre30(saAntes),
        pct30MDespues: sobre30(saDespues),
        nAntes: saAntes.length,
        nDespues: saDespues.length,
      },
      sas: { medianaAntes: mediana(capitalesDe(TIPO.sas, false)), medianaDespues: mediana(capitalesDe(TIPO.sas, true)) },
    },
    pruebas,
  };
}
