import type cytoscape from "cytoscape";

// Vista inicial de los grafos de las fichas (sociedad y persona).
//
// Un grafo chico (pocos nodos) tiene que verse ENTERO y centrado: no hay más
// información en pantalla que compense que se corte. Uno grande, en cambio,
// se deja acercado y cortado a propósito: ya hay bastante para ver y mirarlo
// completo achicaría todo hasta volverlo ilegible.
//
// El total cuenta todos los nodos, incluido el central.
export const MAX_NODOS_GRAFO_CHICO = 5;

// Tope de zoom para el grafo chico: sin él, "ajustar" lo agranda hasta llenar
// todo el recuadro y 2 o 3 nodos se ven enormes.
const ZOOM_MAX_GRAFO_CHICO = 1.5;

export function esGrafoChico(cy: cytoscape.Core): boolean {
  return cy.nodes().length <= MAX_NODOS_GRAFO_CHICO;
}

// Encuadra el grafo completo y lo centra. Devuelve false (sin tocar nada) si
// el grafo es grande, para que quien llama aplique su vista habitual.
export function ajustarSiGrafoChico(cy: cytoscape.Core, padding = 40): boolean {
  if (!esGrafoChico(cy)) return false;
  cy.fit(undefined, padding);
  if (cy.zoom() > ZOOM_MAX_GRAFO_CHICO) {
    cy.zoom({
      level: ZOOM_MAX_GRAFO_CHICO,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
  }
  cy.center();
  return true;
}
