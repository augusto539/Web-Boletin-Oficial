import { parentPort, workerData } from "node:worker_threads";
import { calcularMetricasRed, type MetricasGlobales, type MetricasNodo } from "./redMetricas.js";

// Corre calcularMetricasRed en un hilo aparte (ver calcularEnHilo en
// redMetricasDb.ts). Recibe las aristas por workerData.
//
// No devuelve los ~56 mil nodos como objetos: pasarlos al hilo principal
// (copia + armado de los parámetros de la consulta) volvía a bloquearlo
// ~50 ms en una Mac, que en la VM de producción son segundos. Devuelve cada
// columna ya escrita como literal de arreglo de Postgres ("{1,2,3}"), que se
// copia casi gratis y va directo como parámetro del INSERT ... unnest(...).

export interface ResultadoHilo {
  globales: MetricasGlobales;
  etapasMs: Record<string, number>;
  cantidadNodos: number;
  // Mismo orden que las columnas del INSERT en redMetricasDb.ts.
  columnas: string[];
}

export const COLUMNAS_NODO: Array<(x: MetricasNodo) => string | number> = [
  (x) => x.tipo, // 'persona' | 'sociedad': sin caracteres que escapar
  (x) => x.entidadId, // solo dígitos
  (x) => x.grado,
  (x) => x.componente,
  (x) => x.tamanoComponente,
  (x) => x.pagerank,
  (x) => x.intermediacion,
  (x) => x.kcore,
  (x) => x.comunidad,
  (x) => x.percentilGrado,
  (x) => x.percentilIntermediacion,
];

function literalArreglo(nodos: MetricasNodo[], valor: (x: MetricasNodo) => string | number): string {
  // String() de un número da "1.2e-7" para valores chicos: Postgres lo
  // acepta como float8.
  return `{${nodos.map((x) => String(valor(x))).join(",")}}`;
}

if (parentPort) {
  const aristas = workerData as Array<[string, string]>;
  calcularMetricasRed(aristas).then(
    (r) => {
      const mensaje: ResultadoHilo = {
        globales: r.globales,
        etapasMs: r.duracionMs,
        cantidadNodos: r.nodos.length,
        columnas: COLUMNAS_NODO.map((c) => literalArreglo(r.nodos, c)),
      };
      parentPort!.postMessage({ ok: true, resultado: mensaje });
    },
    (err: unknown) =>
      parentPort!.postMessage({
        ok: false,
        error: err instanceof Error ? (err.stack ?? err.message) : String(err),
      }),
  );
}
