import type cytoscape from "cytoscape";
import type { Arista, Id } from "./queries";

// Construcción de los grafos de las fichas (sociedad y persona): nodos,
// aristas, estilos, layout y leyenda. Compartido por los componentes web
// (components/GrafoSociedad.tsx, GrafoPersona.tsx) y la imagen del PDF
// descargable (lib/imagenGrafoFicha.ts), para que se vean igual.

export const COLORES_GRAFO = {
  sociedad: "#691824",
  persona: "#191d20",
  escribano: "#8a2433",
} as const;
export const GRIS_SIN_ACTOS = "#c9c9c9";
const GRIS_SIN_TIPO = "#999";

export function idNodo(tipo: string | null, id: Id | null): string {
  return `${tipo ?? "x"}-${id ?? "0"}`;
}

// La base real tiene ~100 variantes de nombres de rol (Socio, Socia, Socia
// Comanditada, Accionista, Socio Cedente...), así que la detección es por
// substring, no por catálogo cerrado.
function esSocio(relacion: string | null): boolean {
  return /soci[oa]|accionista/i.test(relacion ?? "");
}

// Los escribanos ya no son un tipo de nodo aparte (origen_tipo siempre es
// 'persona' o 'sociedad' en la vista real) — se detectan por el texto de la
// relación ("Escribano interviniente" desde el acto, o el rol "Escribano").
function esEscribano(relacion: string | null): boolean {
  return /escribano/i.test(relacion ?? "");
}

// Grafo de una sociedad (dos niveles, ver grafo_de_sociedad en la base).
export function elementosGrafoSociedad(
  aristas: Arista[],
  sociedadId: Id,
  nombre: string,
): cytoscape.ElementDefinition[] {
  const central = idNodo("sociedad", sociedadId);

  // relacion describe el rol del ORIGEN de la arista respecto del destino
  // (ej: "López es Director Titular DE Inversiones del Oeste"), así que
  // solo se cuelga del nodo origen — nunca del destino, que no tiene ese
  // rol, es quien lo recibe.
  const relacionesPorNodo = new Map<string, Set<string>>();
  for (const a of aristas) {
    const clave = idNodo(a.origenTipo, a.origenId);
    if (clave === central || !a.relacion) continue;
    if (!relacionesPorNodo.has(clave)) relacionesPorNodo.set(clave, new Set());
    relacionesPorNodo.get(clave)!.add(a.relacion);
  }

  // Una sociedad sin actos propios capturados (típicamente, recién
  // promovida desde un socio jurídico sin resolver — ver
  // 036_socios_juridicos.sql) puede aparecer como origen o como destino
  // según la arista, así que se agrega desde los dos lados.
  const sinActosPorNodo = new Map<string, boolean>();
  for (const a of aristas) {
    if (a.origenSinActos) sinActosPorNodo.set(idNodo(a.origenTipo, a.origenId), true);
    if (a.destinoSinActos) sinActosPorNodo.set(idNodo(a.destinoTipo, a.destinoId), true);
  }

  const nodos = new Map<string, cytoscape.ElementDefinition>();
  nodos.set(central, {
    data: {
      id: central,
      label: nombre,
      tipo: "sociedad",
      central: true,
      sinActos: sinActosPorNodo.get(central) ?? false,
    },
  });

  function agregarNodo(tipo: string | null, id: Id | null, nombreNodo: string | null) {
    const clave = idNodo(tipo, id);
    if (clave === central || nodos.has(clave)) return;
    const relaciones = [...(relacionesPorNodo.get(clave) ?? [])];
    const escribano = relaciones.some(esEscribano);
    const sinActos = sinActosPorNodo.get(clave) ?? false;
    const label =
      relaciones.length > 0
        ? `${nombreNodo ?? "(sin nombre)"}\n(${relaciones.join(", ")})`
        : (nombreNodo ?? "(sin nombre)");
    nodos.set(clave, {
      data: { id: clave, label, tipo: tipo ?? "x", central: false, escribano, sinActos },
    });
  }
  for (const a of aristas) {
    agregarNodo(a.origenTipo, a.origenId, a.origenNombre);
    agregarNodo(a.destinoTipo, a.destinoId, a.destinoNombre);
  }

  return [
    ...nodos.values(),
    ...aristas.map((a, i) => ({
      data: {
        id: `e${i}`,
        source: idNodo(a.origenTipo, a.origenId),
        target: idNodo(a.destinoTipo, a.destinoId),
        socio: esSocio(a.relacion),
      },
    })),
  ];
}

// Grafo de 1 solo salto: en vw_grafo_aristas el origen siempre es esta misma
// persona (grafo_de_persona filtra por eso) y el destino siempre una
// sociedad, así que acá los roles describen "qué es esta persona EN esa
// sociedad" — se cuelgan del nodo destino, al revés que en el de sociedad
// (donde el origen varía y el destino es siempre la sociedad central).
export function elementosGrafoPersona(
  aristas: Arista[],
  personaId: Id,
  nombre: string,
): cytoscape.ElementDefinition[] {
  const central = idNodo("persona", personaId);

  const rolesPorSociedad = new Map<string, Set<string>>();
  for (const a of aristas) {
    if (!a.relacion) continue;
    const clave = idNodo(a.destinoTipo, a.destinoId);
    if (!rolesPorSociedad.has(clave)) rolesPorSociedad.set(clave, new Set());
    rolesPorSociedad.get(clave)!.add(a.relacion);
  }

  const nodos = new Map<string, cytoscape.ElementDefinition>();
  nodos.set(central, {
    data: { id: central, label: nombre, tipo: "persona", central: true },
  });
  for (const a of aristas) {
    const clave = idNodo(a.destinoTipo, a.destinoId);
    if (nodos.has(clave)) continue;
    const roles = [...(rolesPorSociedad.get(clave) ?? [])];
    const label =
      roles.length > 0
        ? `${a.destinoNombre ?? "(sin nombre)"}\n(${roles.join(", ")})`
        : (a.destinoNombre ?? "(sin nombre)");
    nodos.set(clave, {
      data: {
        id: clave,
        label,
        tipo: a.destinoTipo ?? "x",
        central: false,
        sinActos: a.destinoSinActos ?? false,
      },
    });
  }

  return [
    ...nodos.values(),
    ...aristas.map((a, i) => ({
      data: {
        id: `e${i}`,
        source: central,
        target: idNodo(a.destinoTipo, a.destinoId),
        socio: esSocio(a.relacion),
      },
    })),
  ];
}

export const ESTILO_GRAFO_FICHA: cytoscape.StylesheetJson = [
  {
    selector: "node",
    style: {
      "background-color": (n: cytoscape.NodeSingular) =>
        n.data("escribano")
          ? COLORES_GRAFO.escribano
          : n.data("sinActos")
            ? GRIS_SIN_ACTOS
            : (COLORES_GRAFO[n.data("tipo") as keyof typeof COLORES_GRAFO] ?? GRIS_SIN_TIPO),
      // +10% de área clickeable/arrastrable respecto del tamaño visual
      // original (26px / 46px), para que cueste menos "fallarle" al nodo y
      // terminar arrastrando el fondo (todo el grafo) en vez de moverlo a él.
      width: (n: cytoscape.NodeSingular) => (n.data("central") ? 46 : 26) * 1.1,
      height: (n: cytoscape.NodeSingular) => (n.data("central") ? 46 : 26) * 1.1,
      label: "data(label)",
      "font-size": 11,
      "font-family": "Arial, Helvetica, sans-serif",
      color: "#191d20",
      "text-valign": "bottom",
      "text-margin-y": 6,
      "text-wrap": "wrap",
      "text-max-width": "140",
      // El texto también cuenta como parte "agarrable" del nodo (si no,
      // clickear el nombre debajo del nodo cae al fondo y termina
      // arrastrando el grafo entero).
      "text-events": "yes",
      // Por encima de aristas y de las etiquetas de otros nodos, para que
      // siempre gane el click el nodo y no lo que esté detrás.
      "z-index": 10,
    },
  },
  {
    selector: "edge",
    style: {
      width: 1.5,
      "line-color": "#d8c6ca",
      "curve-style": "bezier",
      // Más separación entre aristas paralelas (ej: una persona que es
      // socia Y presidenta de la misma sociedad) para que la línea sólida
      // y la punteada no se solapen y se puedan distinguir.
      "control-point-step-size": 60,
      "line-style": (e: cytoscape.EdgeSingular) => (e.data("socio") ? "solid" : "dashed"),
      // Arista dirigida: la flecha apunta de quien tiene el rol (origen)
      // hacia la sociedad donde lo tiene (destino).
      "target-arrow-shape": "triangle",
      "target-arrow-color": "#d8c6ca",
      "arrow-scale": 0.9,
      "z-index": 0,
    },
  },
  // Sin overlay de "toque" al hacer click/tap sobre nodos o aristas.
  {
    selector: ":active",
    style: {
      "overlay-opacity": 0,
    },
  },
];

export const LAYOUT_GRAFO_FICHA: cytoscape.CoseLayoutOptions = {
  name: "cose",
  animate: false,
  padding: 40,
  // idealEdgeLength fija la longitud de "reposo" de cada arista; el default
  // de Cytoscape es 32px.
  idealEdgeLength: 32 * 2,
  nodeRepulsion: 200048,
};

// Leyenda de cada grafo (la web la dibuja con HTML, el PDF con react-pdf).
export function leyendaGrafoFicha(tipo: "sociedad" | "persona"): {
  colores: { color: string; texto: string }[];
  lineas: { punteada: boolean; texto: string }[];
} {
  const sinActos = { color: GRIS_SIN_ACTOS, texto: "Sociedad sin actos propios (mencionada como socia)" };
  return {
    colores:
      tipo === "sociedad"
        ? [
            { color: COLORES_GRAFO.sociedad, texto: "Sociedad" },
            { color: COLORES_GRAFO.persona, texto: "Persona física" },
            { color: COLORES_GRAFO.escribano, texto: "Escribano" },
            sinActos,
          ]
        : [
            { color: COLORES_GRAFO.persona, texto: "Persona física" },
            { color: COLORES_GRAFO.sociedad, texto: "Sociedad" },
            sinActos,
          ],
    lineas: [
      { punteada: false, texto: "Es socio de" },
      { punteada: true, texto: "Otro vínculo (autoridad, escribano, etc.)" },
    ],
  };
}
