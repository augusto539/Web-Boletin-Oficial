// Evolución de las islas (componentes conexas) de la red societaria, mes a
// mes. Función pura: la llama el hilo de redMetricasWorker.ts junto con las
// métricas, y el resultado se guarda en red_metricas_globales.evolucion.
//
// Reconstruye la red agregando las aristas en el orden en que se publicaron
// (fecha del primer boletín de cada vínculo) con union-find, y saca una foto
// al cierre de cada mes. Como la base no registra salidas de socios, la red
// solo crece: las islas aparecen, crecen y se fusionan, nunca se parten.
//
// Para las islas más grandes de HOY se sigue su historia: en cada mes, cuántos
// de sus nodos ya existían, en cuántos pedazos sueltos estaban (fragmentos) y
// el tamaño del pedazo mayor (lo que en ese momento era "la isla"). El
// crecimiento se separa en acreción (se suma algo publicado en ese boletín,
// típicamente una sociedad nueva con algún socio que ya estaba) y fusión (se
// unen dos pedazos que ya existían antes).

export interface FotoMesRed {
  /** YYYY-MM */
  mes: string;
  nodos: number;
  islas: number;
  islaMayor: number;
  /** Islas con 10 nodos o más. */
  islas10: number;
}

export interface FotoMesIsla {
  mes: string;
  /** Nodos de la isla de hoy que ya existían. */
  nodos: number;
  /** En cuántos pedazos sueltos estaban. */
  fragmentos: number;
  /** Tamaño del pedazo mayor: la isla tal como era ese mes. */
  mayor: number;
  /** Acumulados desde el inicio: cuánto creció `mayor` por acreción (se suma
   * algo publicado en ese boletín) y por fusión (se le une un pedazo que ya
   * existía antes).
   * acrecion + fusion = mayor - 1. */
  acrecion: number;
  fusion: number;
}

export interface IslaSeguida {
  /** 0 = la isla más grande de hoy. */
  rango: number;
  nodos: number;
  /** Sociedad con más vínculos de la isla, para nombrarla (dato público). */
  sociedadReferenciaId: string;
  /** Primer mes en que existió algún nodo suyo. */
  primerMes: string;
  /** Solo los meses en que cambió algo; los demás repiten el anterior. */
  fotos: FotoMesIsla[];
}

export interface EvolucionIslas {
  meses: FotoMesRed[];
  islas: IslaSeguida[];
  /** Aristas sin fecha (sin boletín): no entran en la reconstrucción. */
  aristasSinFecha: number;
}

const ISLAS_SEGUIDAS = 10;
const UMBRAL_MEDIANA = 10;

class UnionFind {
  padre: Int32Array;
  tamano: Int32Array;
  constructor(n: number) {
    this.padre = new Int32Array(n);
    this.tamano = new Int32Array(n).fill(1);
    for (let i = 0; i < n; i++) this.padre[i] = i;
  }
  raiz(x: number): number {
    while (this.padre[x] !== x) {
      this.padre[x] = this.padre[this.padre[x]!]!;
      x = this.padre[x]!;
    }
    return x;
  }
}

export function calcularEvolucionIslas(aristas: Array<[string, string]>, fechas: Array<string | null>): EvolucionIslas {
  // Índices numéricos de los nodos y aristas fechadas, en orden cronológico.
  const indice = new Map<string, number>();
  const ids: string[] = [];
  const idx = (id: string) => {
    let i = indice.get(id);
    if (i === undefined) {
      i = ids.length;
      indice.set(id, i);
      ids.push(id);
    }
    return i;
  };
  const fechadas: Array<{ a: number; b: number; fecha: string; mes: string }> = [];
  let aristasSinFecha = 0;
  aristas.forEach(([a, b], k) => {
    const f = fechas[k];
    if (!f) {
      aristasSinFecha++;
      return;
    }
    fechadas.push({ a: idx(a), b: idx(b), fecha: f, mes: f.slice(0, 7) });
  });
  fechadas.sort((x, y) => (x.fecha < y.fecha ? -1 : x.fecha > y.fecha ? 1 : 0));
  const n = ids.length;

  // 1.ª pasada: islas finales, para saber cuáles seguir.
  const final = new UnionFind(n);
  const grado = new Int32Array(n);
  for (const { a, b } of fechadas) {
    grado[a]!++;
    grado[b]!++;
    unir(final, a, b);
  }
  const porRaiz = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const r = final.raiz(i);
    let l = porRaiz.get(r);
    if (!l) porRaiz.set(r, (l = []));
    l.push(i);
  }
  const top = [...porRaiz.values()]
    .sort((x, y) => y.length - x.length || Math.min(...x) - Math.min(...y))
    .slice(0, ISLAS_SEGUIDAS);
  const islaDe = new Int8Array(n).fill(-1);
  const islas: IslaSeguida[] = top.map((nodos, rango) => {
    let ref = -1;
    for (const i of nodos) {
      islaDe[i] = rango;
      if (ids[i]!.startsWith("s") && (ref === -1 || grado[i]! > grado[ref]!)) ref = i;
    }
    return { rango, nodos: nodos.length, sociedadReferenciaId: ids[ref]!.slice(1), primerMes: "", fotos: [] };
  });

  // 2.ª pasada: cronológica, con foto al cierre de cada mes.
  const uf = new UnionFind(n);
  const existe = new Uint8Array(n);
  // Fecha en que apareció el primer nodo de cada pedazo (en la raíz): un
  // pedazo nacido en el mismo boletín que se está procesando es parte de lo
  // que se publica hoy (p. ej. una sociedad nueva con sus socios nuevos), no
  // una isla que ya existía. Sin esto, según el orden de las aristas dentro
  // de una constitución, sumarla contaba como fusión.
  const nacio: string[] = new Array(n);
  let nodos = 0;
  let componentes = 0;
  let islaMayor = 0;
  let islas10 = 0;
  const est = islas.map(() => ({ nodos: 0, fragmentos: 0, mayor: 0, acrecion: 0, fusion: 0, cambio: false }));
  const meses: FotoMesRed[] = [];

  const sacarFoto = (mes: string) => {
    meses.push({ mes, nodos, islas: componentes, islaMayor, islas10 });
    est.forEach((e, k) => {
      if (!e.cambio) return;
      e.cambio = false;
      const isla = islas[k]!;
      if (!isla.primerMes) isla.primerMes = mes;
      isla.fotos.push({
        mes,
        nodos: e.nodos,
        fragmentos: e.fragmentos,
        mayor: e.mayor,
        acrecion: e.acrecion,
        fusion: e.fusion,
      });
    });
  };

  const aparecer = (i: number) => {
    if (existe[i]) return false;
    existe[i] = 1;
    nacio[i] = fechaActual;
    nodos++;
    componentes++;
    islaMayor = Math.max(islaMayor, 1);
    const k = islaDe[i]!;
    if (k >= 0) {
      const e = est[k]!;
      e.nodos++;
      e.fragmentos++;
      e.mayor = Math.max(e.mayor, 1);
      e.cambio = true;
    }
    return true;
  };

  let mesActual = fechadas[0]?.mes ?? null;
  let fechaActual = "";
  for (const { a, b, fecha, mes } of fechadas) {
    fechaActual = fecha;
    if (mes !== mesActual) {
      // Meses sin aristas en el medio: repiten la foto anterior.
      for (let m = mesActual!; m < mes; m = mesSiguiente(m)) sacarFoto(m);
      mesActual = mes;
    }
    aparecer(a);
    aparecer(b);
    const ra = uf.raiz(a);
    const rb = uf.raiz(b);
    if (ra === rb) continue;
    const ta = uf.tamano[ra]!;
    const tb = uf.tamano[rb]!;
    const unido = ta + tb;
    componentes--;
    islaMayor = Math.max(islaMayor, unido);
    islas10 += (unido >= UMBRAL_MEDIANA ? 1 : 0) - (ta >= UMBRAL_MEDIANA ? 1 : 0) - (tb >= UMBRAL_MEDIANA ? 1 : 0);
    // Viejo = ya existía antes de este boletín.
    const viejoA = nacio[ra]! < fecha;
    const viejoB = nacio[rb]! < fecha;
    unir(uf, ra, rb);
    nacio[uf.raiz(ra)] = nacio[ra]! < nacio[rb]! ? nacio[ra]! : nacio[rb]!;
    const k = islaDe[a]!; // a y b terminan en la misma isla final
    if (k >= 0) {
      const e = est[k]!;
      e.fragmentos--;
      // Se reparte el crecimiento del pedazo mayor (la isla "tal como era"):
      // si se unen dos pedazos que ya existían antes de este boletín,
      // fusión; si no (entra algo publicado hoy), acreción. Así
      // acrecion + fusion = mayor - 1, siempre.
      const antes = e.mayor;
      e.mayor = Math.max(e.mayor, unido);
      const crecio = e.mayor - antes;
      if (viejoA && viejoB) e.fusion += crecio;
      else e.acrecion += crecio;
      e.cambio = true;
    }
  }
  if (mesActual) sacarFoto(mesActual);

  return { meses, islas, aristasSinFecha };
}

function unir(uf: UnionFind, a: number, b: number): void {
  let ra = uf.raiz(a);
  let rb = uf.raiz(b);
  if (ra === rb) return;
  if (uf.tamano[ra]! < uf.tamano[rb]!) [ra, rb] = [rb, ra];
  uf.padre[rb] = ra;
  uf.tamano[ra]! += uf.tamano[rb]!;
}

function mesSiguiente(mes: string): string {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
}
