import { apollo } from "../apollo";
import {
  ESTILO_GRAFO_FICHA,
  LAYOUT_GRAFO_FICHA,
  elementosGrafoPersona,
  elementosGrafoSociedad,
} from "./grafoFicha";
import {
  GRAFO,
  GRAFO_PERSONA,
  type DataGrafo,
  type DataGrafoPersona,
  type Id,
} from "./queries";

// Imagen del grafo de una ficha para la hoja horizontal del PDF descargable.
//
// Se arma un grafo nuevo, oculto, en vez de fotografiar el de la página: el
// de la página carga recién al verse (puede no existir si se descarga sin
// scrollear) y queda con el zoom y la posición que dejó el usuario, que a
// propósito lo corta (arranca acercado). Este, en cambio, se encuadra
// ENTERO, etiquetas incluidas.

// Proporción del espacio libre para la imagen en la hoja A4 horizontal (ver
// PaginaGrafoPDF.tsx): 782 x 456 pt. El contenedor oculto tiene esa misma
// proporción, así la imagen calza justa sin estirarse ni dejar franjas.
export const ANCHO_IMAGEN_PT = 782;
export const ALTO_IMAGEN_PT = 456;
const PX_POR_PT = 2;
const ANCHO_PX = ANCHO_IMAGEN_PT * PX_POR_PT;
const ALTO_PX = ALTO_IMAGEN_PT * PX_POR_PT;
// Resolución de salida: 2 x 1564 px de ancho ≈ 290 dpi sobre los 782 pt.
const ESCALA_SALIDA = 2;
// Margen alrededor del grafo, en px del contenedor.
const MARGEN_PX = 40;
// Tope de zoom: sin esto, un grafo de 2 o 3 nodos llenaría la hoja con
// círculos gigantes. Mismo criterio que grafoVista.ts en la web (1,5 en un
// contenedor de ~1200 px), escalado a este contenedor más grande.
const ZOOM_MAXIMO = 2;

// Tope del estiramiento horizontal (ver estirarAlFormatoHorizontal): más
// que esto deforma demasiado los grafos muy "altos".
const ESTIRAMIENTO_MAXIMO = 2;

// El layout (cose) deja grafos más o menos redondos, y en una hoja apaisada
// eso desperdicia la mitad del ancho. Se separan los nodos en horizontal
// hasta que la caja del grafo tenga la proporción de la hoja: los nodos
// quedan más separados (sobre todo en el centro, donde se amontonan los
// nombres) y el grafo ocupa la hoja entera. Solo se estiran las posiciones,
// no los círculos ni las letras.
function estirarAlFormatoHorizontal(cy: import("cytoscape").Core): void {
  if (cy.nodes().length < 3) return;
  const caja = cy.nodes().boundingBox({ includeLabels: true });
  if (caja.w <= 0 || caja.h <= 0) return;
  const factor = Math.min(ESTIRAMIENTO_MAXIMO, (ANCHO_PX / ALTO_PX) * (caja.h / caja.w));
  if (factor <= 1) return;
  const centroX = caja.x1 + caja.w / 2;
  cy.nodes().positions((n) => {
    const p = n.position();
    return { x: centroX + (p.x - centroX) * factor, y: p.y };
  });
}

export interface ImagenGrafo {
  dataUrl: string;
  cantidadNodos: number;
}

async function elementos(tipo: "sociedad" | "persona", id: Id, nombre: string) {
  if (tipo === "sociedad") {
    const { data } = await apollo.query<DataGrafo>({ query: GRAFO, variables: { id } });
    const aristas = data?.grafoDeSociedad.nodes ?? [];
    return aristas.length ? elementosGrafoSociedad(aristas, id, nombre) : [];
  }
  const { data } = await apollo.query<DataGrafoPersona>({ query: GRAFO_PERSONA, variables: { id } });
  const aristas = data?.grafoDePersona.nodes ?? [];
  return aristas.length ? elementosGrafoPersona(aristas, id, nombre) : [];
}

// null si no hay vínculos o si algo falla: el PDF sale igual, sin la hoja.
export async function imagenGrafoFicha(
  tipo: "sociedad" | "persona",
  id: Id,
  nombre: string,
): Promise<ImagenGrafo | null> {
  let contenedor: HTMLDivElement | null = null;
  let cy: import("cytoscape").Core | null = null;
  try {
    const els = await elementos(tipo, id, nombre);
    if (els.length === 0) return null;

    // Cytoscape va aparte (pesa ~435 KB): solo se baja al pedir el PDF, y
    // si la ficha ya mostró el grafo, ya está en caché.
    const { default: cytoscape } = await import("cytoscape");

    // Fuera de pantalla pero renderizable (con display:none Cytoscape no
    // tiene tamaño y no dibuja).
    contenedor = document.createElement("div");
    contenedor.setAttribute("aria-hidden", "true");
    Object.assign(contenedor.style, {
      position: "fixed",
      left: "-100000px",
      top: "0",
      width: `${ANCHO_PX}px`,
      height: `${ALTO_PX}px`,
      pointerEvents: "none",
    });
    document.body.appendChild(contenedor);

    cy = cytoscape({
      container: contenedor,
      elements: els,
      style: ESTILO_GRAFO_FICHA,
      layout: LAYOUT_GRAFO_FICHA,
      // Fijo, para que el tamaño de salida no dependa de la pantalla
      // (retina = 2x) de quien descarga.
      pixelRatio: 1,
      userZoomingEnabled: false,
      userPanningEnabled: false,
      autoungrabify: true,
      autounselectify: true,
    });

    estirarAlFormatoHorizontal(cy);

    // Encuadre COMPLETO: fit() usa la caja de los elementos con sus
    // etiquetas, así que no se corta ningún nombre. Después, el tope de
    // zoom para grafos chicos, centrado.
    cy.fit(undefined, MARGEN_PX);
    if (cy.zoom() > ZOOM_MAXIMO) cy.zoom(ZOOM_MAXIMO);
    cy.center();

    // JPEG y no PNG: con fondo blanco liso se ve igual y pesa mucho menos.
    const dataUrl = cy.jpg({ bg: "#ffffff", full: false, scale: ESCALA_SALIDA, quality: 0.9 });
    return { dataUrl, cantidadNodos: cy.nodes().length };
  } catch (err) {
    console.error("No se pudo generar la imagen del grafo para el PDF:", err);
    return null;
  } finally {
    cy?.destroy();
    contenedor?.remove();
  }
}
