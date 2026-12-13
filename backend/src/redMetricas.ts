import Graph from "graphology";
import louvain from "graphology-communities-louvain";
import { connectedComponents } from "graphology-components";
import pagerank from "graphology-metrics/centrality/pagerank.js";

// Métricas de teoría de grafos sobre la red de personas y sociedades.
//
// QUÉ ES LA RED
// Nodos: personas físicas ("p<id>") y sociedades ("s<id>"). Aristas: una por
// par persona–sociedad o sociedad socia–sociedad, sin importar cuántos roles
// tenga ese par (socio + gerente cuenta una sola vez). Se arma desde `vinculos`
// (ver cargarAristas en redMetricasDb.ts), así que:
//   - NO incluye escribanos: un escribano interviene en cientos de sociedades
//     sin tener relación con ellas, y como "hub" artificial uniría grupos que
//     no tienen nada que ver.
//   - NO incluye socios jurídicos sin resolver (nombre_juridico_fallback):
//     no son un nodo identificable.
//   - Incluye vínculos históricos (personas que ya salieron), igual que el
//     grafo de las fichas.
//   - Solo entidades visibles (oculta = false): habeas data.
//
// La red es BIPARTITA en su mayor parte (persona–sociedad). Por eso no se
// calculan densidad ni coeficiente de agrupamiento: en una red así dan ceros
// o números sin interpretación útil.
//
// Esta función es pura (no toca la base) para poder medirla y probarla aparte.

export interface MetricasNodo {
  tipo: "persona" | "sociedad";
  entidadId: string;
  grado: number;
  componente: number; // 0 = la más grande ("isla gigante")
  tamanoComponente: number;
  pagerank: number;
  intermediacion: number; // betweenness normalizada (0..1)
  kcore: number;
  comunidad: number; // Louvain
  // Fracción (0..1) de los nodos del mismo tipo con un valor estrictamente
  // menor: 0,92 = "más que el 92 % de las sociedades". Para las fichas.
  percentilGrado: number;
  percentilIntermediacion: number;
}

export interface MetricasGlobales {
  nodos: number;
  personas: number;
  sociedades: number;
  aristas: number;
  gradoPromedio: number;
  componentes: number;
  islaGigante: { nodos: number; personas: number; sociedades: number; porcentaje: number };
  componentesMayores: number[]; // tamaños de las 10 más grandes
  // Componentes agrupadas por tamaño: cuántas islas hay de 2, 3-5, 6-10, ...
  distribucionComponentes: Record<string, number>;
  // Grados de separación dentro de la isla gigante.
  diametro: number;
  distanciaPromedio: number;
  // Cuántas personas participan en 1, 2, 3, ... sociedades.
  distribucionGradoPersonas: Record<string, number>;
  personasEnVariasSociedades: number;
  comunidades: number;
  comunidadesEnIslaGigante: number;
  modularidad: number;
  kcoreMaximo: number;
}

export interface ResultadoRed {
  globales: MetricasGlobales;
  nodos: MetricasNodo[];
  duracionMs: Record<string, number>;
}

// Generador pseudoaleatorio con semilla: Louvain es aleatorio y, sin esto,
// cada corrida daría comunidades distintas para los mismos datos.
function rngConSemilla(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cubeta(n: number, cortes: number[]): string {
  // cortes = [1, 2, 3, 5, 10] → "1", "2", "3-4", "5-9", "10+"
  for (let i = 0; i < cortes.length; i++) {
    const desde = cortes[i];
    const hasta = i + 1 < cortes.length ? cortes[i + 1] - 1 : Infinity;
    if (n >= desde && n <= hasta) {
      if (hasta === Infinity) return `${desde}+`;
      return desde === hasta ? `${desde}` : `${desde}-${hasta}`;
    }
  }
  return `<${cortes[0]}`;
}

// Intermediación (betweenness) normalizada, algoritmo de Brandes, sobre la
// adyacencia compacta. Implementación propia y no la de graphology-metrics:
// esa reinicia estructuras del tamaño de TODA la red por cada nodo de origen
// (54 mil × 54 mil), y tardaba ~13 s en una Mac con la red real. Acá cada BFS
// limpia solo lo que visitó, así que el costo lo pone el tamaño de cada
// componente.
//
// Es async y cede el control cada CEDER_CADA orígenes: el cálculo corre en
// el mismo proceso que sirve el sitio y no debe congelarlo.
const CEDER_CADA = 500;

async function intermediacion(
  n: number,
  inicio: Int32Array,
  vecinos: Int32Array,
): Promise<Float64Array> {
  const cb = new Float64Array(n);
  const sigma = new Float64Array(n);
  const delta = new Float64Array(n);
  const dist = new Int32Array(n).fill(-1);
  const pila = new Int32Array(n);
  const cola = new Int32Array(n);

  for (let s = 0; s < n; s++) {
    if (s % CEDER_CADA === 0 && s > 0) await new Promise((r) => setImmediate(r));
    // BFS desde s, contando caminos más cortos (sigma).
    let cabeza = 0;
    let fin = 0;
    let tope = 0;
    sigma[s] = 1;
    dist[s] = 0;
    cola[fin++] = s;
    while (cabeza < fin) {
      const v = cola[cabeza++];
      pila[tope++] = v;
      const dv = dist[v];
      for (let k = inicio[v]; k < inicio[v + 1]; k++) {
        const w = vecinos[k];
        if (dist[w] < 0) {
          dist[w] = dv + 1;
          cola[fin++] = w;
        }
        if (dist[w] === dv + 1) sigma[w] += sigma[v];
      }
    }
    // Acumulación hacia atrás (dependencias, delta).
    for (let j = tope - 1; j >= 0; j--) {
      const w = pila[j];
      const dw = dist[w];
      for (let k = inicio[w]; k < inicio[w + 1]; k++) {
        const v = vecinos[k];
        if (dist[v] === dw - 1) delta[v] += (sigma[v] / sigma[w]) * (1 + delta[w]);
      }
      if (w !== s) cb[w] += delta[w];
    }
    // Limpieza solo de lo visitado.
    for (let j = 0; j < tope; j++) {
      const v = pila[j];
      sigma[v] = 0;
      delta[v] = 0;
      dist[v] = -1;
    }
  }

  // Red no dirigida: cada par se contó dos veces (una desde cada punta).
  // Normalización estándar: dividir por la cantidad de pares (n-1)(n-2)/2.
  const escala = n > 2 ? 1 / ((n - 1) * (n - 2)) : 0;
  for (let i = 0; i < n; i++) cb[i] *= escala;
  return cb;
}

// percentil = cuántos del grupo tienen un valor estrictamente menor, sobre
// el total. Con empates (el 80 % de las personas tiene grado 1) todos los
// empatados reciben el mismo percentil, el más bajo.
function asignarPercentil(
  grupo: MetricasNodo[],
  valor: (x: MetricasNodo) => number,
  asignar: (x: MetricasNodo, p: number) => void,
): void {
  const total = grupo.length;
  if (total === 0) return;
  const ordenados = [...grupo].sort((a, b) => valor(a) - valor(b));
  let menores = 0;
  for (let i = 0; i < total; i++) {
    if (i > 0 && valor(ordenados[i]) !== valor(ordenados[i - 1])) menores = i;
    asignar(ordenados[i], menores / total);
  }
}

export async function calcularMetricasRed(aristas: Array<[string, string]>): Promise<ResultadoRed> {
  const duracionMs: Record<string, number> = {};
  const medir = <T>(etapa: string, fn: () => T): T => {
    const t0 = performance.now();
    const r = fn();
    duracionMs[etapa] = Math.round(performance.now() - t0);
    return r;
  };
  const medirAsync = async <T>(etapa: string, fn: () => Promise<T>): Promise<T> => {
    const t0 = performance.now();
    const r = await fn();
    duracionMs[etapa] = Math.round(performance.now() - t0);
    return r;
  };

  // ── Grafo ────────────────────────────────────────────────────────────────
  const grafo = medir("armado", () => {
    const g = new Graph({ type: "undirected", multi: false, allowSelfLoops: false });
    for (const [a, b] of aristas) {
      if (a === b) continue;
      g.mergeNode(a);
      g.mergeNode(b);
      g.mergeEdge(a, b);
    }
    return g;
  });

  const ids = grafo.nodes();
  const n = ids.length;
  const indice = new Map<string, number>();
  ids.forEach((id, i) => indice.set(id, i));

  // Adyacencia compacta (CSR) para los recorridos propios: mucho más rápida
  // que iterar el grafo de graphology en los BFS del diámetro.
  const inicio = new Int32Array(n + 1);
  ids.forEach((id, i) => {
    inicio[i + 1] = inicio[i] + grafo.degree(id);
  });
  const vecinos = new Int32Array(inicio[n]);
  ids.forEach((id, i) => {
    let k = inicio[i];
    grafo.forEachNeighbor(id, (v) => {
      vecinos[k++] = indice.get(v)!;
    });
  });

  // ── Componentes ──────────────────────────────────────────────────────────
  const componenteDe = new Int32Array(n);
  const tamanoComp: number[] = [];
  medir("componentes", () => {
    const comps = connectedComponents(grafo).sort((x, y) => y.length - x.length);
    comps.forEach((c, ci) => {
      tamanoComp.push(c.length);
      for (const id of c) componenteDe[indice.get(id)!] = ci;
    });
  });

  // ── PageRank ─────────────────────────────────────────────────────────────
  const pr = medir("pagerank", () => pagerank(grafo, { getEdgeWeight: null }));

  // ── Intermediación (betweenness) ────────────────────────────────────────
  const bcArr = await medirAsync("intermediacion", () => intermediacion(n, inicio, vecinos));

  // ── Núcleo k (k-core), algoritmo de Batagelj–Zaversnik, O(aristas) ──────
  const kcore = medir("kcore", () => {
    const grado = new Int32Array(n);
    let maxG = 0;
    for (let i = 0; i < n; i++) {
      grado[i] = inicio[i + 1] - inicio[i];
      if (grado[i] > maxG) maxG = grado[i];
    }
    const bin = new Int32Array(maxG + 1);
    for (let i = 0; i < n; i++) bin[grado[i]]++;
    let s = 0;
    for (let d = 0; d <= maxG; d++) {
      const c = bin[d];
      bin[d] = s;
      s += c;
    }
    const pos = new Int32Array(n);
    const vert = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i] = bin[grado[i]]++;
      vert[pos[i]] = i;
    }
    for (let d = maxG; d > 0; d--) bin[d] = bin[d - 1];
    bin[0] = 0;
    for (let i = 0; i < n; i++) {
      const v = vert[i];
      for (let k = inicio[v]; k < inicio[v + 1]; k++) {
        const u = vecinos[k];
        if (grado[u] > grado[v]) {
          const du = grado[u];
          const pu = pos[u];
          const pw = bin[du];
          const w = vert[pw];
          if (u !== w) {
            pos[u] = pw;
            vert[pu] = w;
            pos[w] = pu;
            vert[pw] = u;
          }
          bin[du]++;
          grado[u]--;
        }
      }
    }
    return grado; // al final, grado[i] = núcleo de i
  });

  // ── Comunidades (Louvain) ────────────────────────────────────────────────
  const lv = medir("comunidades", () =>
    louvain.detailed(grafo, { rng: rngConSemilla(20261212), getEdgeWeight: null }),
  );

  // ── Diámetro y distancia promedio en la isla gigante ────────────────────
  // BFS desde cada nodo de la isla gigante. Exacto (no muestreado): con
  // ~10 mil nodos son ~10^8 pasos, segundos en arreglos tipados.
  const { diametro, distanciaPromedio } = medir("distancias", () => {
    const enGigante: number[] = [];
    for (let i = 0; i < n; i++) if (componenteDe[i] === 0) enGigante.push(i);
    const dist = new Int32Array(n).fill(-1);
    const cola = new Int32Array(n);
    let maxD = 0;
    let suma = 0;
    let pares = 0;
    for (const origen of enGigante) {
      let cabeza = 0;
      let fin = 0;
      cola[fin++] = origen;
      dist[origen] = 0;
      while (cabeza < fin) {
        const v = cola[cabeza++];
        const dv = dist[v];
        for (let k = inicio[v]; k < inicio[v + 1]; k++) {
          const u = vecinos[k];
          if (dist[u] === -1) {
            dist[u] = dv + 1;
            cola[fin++] = u;
            suma += dv + 1;
            pares++;
            if (dv + 1 > maxD) maxD = dv + 1;
          }
        }
      }
      for (let j = 0; j < fin; j++) dist[cola[j]] = -1;
    }
    return { diametro: maxD, distanciaPromedio: pares ? suma / pares : 0 };
  });

  // ── Armado de resultados ─────────────────────────────────────────────────
  const nodos: MetricasNodo[] = ids.map((id, i) => ({
    tipo: id.startsWith("p") ? "persona" : "sociedad",
    entidadId: id.slice(1),
    grado: inicio[i + 1] - inicio[i],
    componente: componenteDe[i],
    tamanoComponente: tamanoComp[componenteDe[i]],
    pagerank: pr[id] ?? 0,
    intermediacion: bcArr[i],
    kcore: kcore[i],
    comunidad: lv.communities[id] ?? -1,
    percentilGrado: 0,
    percentilIntermediacion: 0,
  }));
  for (const tipo of ["persona", "sociedad"] as const) {
    const delTipo = nodos.filter((x) => x.tipo === tipo);
    asignarPercentil(delTipo, (x) => x.grado, (x, p) => (x.percentilGrado = p));
    asignarPercentil(delTipo, (x) => x.intermediacion, (x, p) => (x.percentilIntermediacion = p));
  }

  const personas = nodos.filter((x) => x.tipo === "persona");
  const gigante = nodos.filter((x) => x.componente === 0);
  const distribucionGradoPersonas: Record<string, number> = {};
  for (const p of personas) {
    const c = cubeta(p.grado, [1, 2, 3, 5, 10]);
    distribucionGradoPersonas[c] = (distribucionGradoPersonas[c] ?? 0) + 1;
  }
  const distribucionComponentes: Record<string, number> = {};
  for (const t of tamanoComp) {
    const c = cubeta(t, [2, 3, 6, 11, 51, 101, 1001]);
    distribucionComponentes[c] = (distribucionComponentes[c] ?? 0) + 1;
  }

  const globales: MetricasGlobales = {
    nodos: n,
    personas: personas.length,
    sociedades: n - personas.length,
    aristas: grafo.size,
    gradoPromedio: n ? (2 * grafo.size) / n : 0,
    componentes: tamanoComp.length,
    islaGigante: {
      nodos: gigante.length,
      personas: gigante.filter((x) => x.tipo === "persona").length,
      sociedades: gigante.filter((x) => x.tipo === "sociedad").length,
      porcentaje: n ? gigante.length / n : 0,
    },
    componentesMayores: tamanoComp.slice(0, 10),
    distribucionComponentes,
    diametro,
    distanciaPromedio,
    distribucionGradoPersonas,
    personasEnVariasSociedades: personas.filter((p) => p.grado >= 2).length,
    comunidades: lv.count,
    comunidadesEnIslaGigante: new Set(gigante.map((x) => x.comunidad)).size,
    modularidad: lv.modularity,
    kcoreMaximo: nodos.reduce((m, x) => Math.max(m, x.kcore), 0),
  };

  return { globales, nodos, duracionMs };
}
