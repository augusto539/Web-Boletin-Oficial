import { useQuery } from "@apollo/client/react";
import cytoscape from "cytoscape";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { trackEvent } from "../lib/analytics";
import {
  COLORES_GRAFO,
  ESTILO_GRAFO_FICHA,
  GRIS_SIN_ACTOS,
  LAYOUT_GRAFO_FICHA,
  elementosGrafoPersona,
} from "../lib/grafoFicha";
import { GRAFO_PERSONA, type DataGrafoPersona, type Id } from "../lib/queries";
import { ajustarSiGrafoChico } from "./grafoVista";

const FACTOR_ZOOM = 1.2;

export function GrafoPersona({ personaId, nombre }: { personaId: Id; nombre: string }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const navigate = useNavigate();
  const { data, loading } = useQuery<DataGrafoPersona>(GRAFO_PERSONA, { variables: { id: personaId } });

  useEffect(() => {
    if (!contenedor.current || !data) return;

    // Nodos, aristas, estilos y layout: lib/grafoFicha.ts (compartido con
    // la imagen del grafo en el PDF descargable).
    const elementos = elementosGrafoPersona(data.grafoDePersona.nodes, personaId, nombre);

    const cy = cytoscape({
      container: contenedor.current,
      elements: elementos,
      userZoomingEnabled: false,
      autounselectify: true,
      style: ESTILO_GRAFO_FICHA,
      layout: LAYOUT_GRAFO_FICHA,
    });
    cyRef.current = cy;
    const contenedorEl = contenedor.current;

    // Si el grafo es chico (<= 5 nodos) se muestra completo y centrado.
    ajustarSiGrafoChico(cy);

    cy.on("tap", "node", (evento) => {
      const nodo = evento.target;
      if (nodo.data("tipo") === "sociedad" && !nodo.data("central")) {
        const id = String(nodo.id()).split("-")[1];
        if (id) {
          trackEvent("grafo_interaccion", { accion: "click_nodo", origen: "persona", tipo_destino: "sociedad" });
          navigate(`/sociedad/${id}`);
        }
      }
    });

    const tooltip = document.createElement("div");
    tooltip.textContent = "Ir a sociedad";
    tooltip.style.cssText = `
      position: absolute;
      pointer-events: none;
      background: #191d20;
      color: #fff;
      font-size: 12px;
      font-family: Arial, Helvetica, sans-serif;
      padding: 4px 10px;
      border-radius: 6px;
      white-space: nowrap;
      opacity: 0;
      transition: opacity 0.15s ease;
      z-index: 20;
      transform: translate(-50%, -135%);
    `;
    contenedorEl.style.position = "relative";
    contenedorEl.appendChild(tooltip);
    let tooltipTimeout: ReturnType<typeof setTimeout> | undefined;

    cy.on("mouseover", "node", (evento) => {
      const nodo = evento.target;
      const navegable = nodo.data("tipo") === "sociedad" && !nodo.data("central");
      contenedorEl.style.cursor = navegable ? "pointer" : "default";
      if (!navegable) return;
      const pos = nodo.renderedPosition();
      tooltip.style.left = `${pos.x}px`;
      tooltip.style.top = `${pos.y}px`;
      tooltipTimeout = setTimeout(() => {
        tooltip.style.opacity = "1";
      }, 500);
    });
    cy.on("mouseout", "node", () => {
      contenedorEl.style.cursor = "default";
      clearTimeout(tooltipTimeout);
      tooltip.style.opacity = "0";
    });
    cy.on("pan zoom drag", () => {
      clearTimeout(tooltipTimeout);
      tooltip.style.opacity = "0";
    });

    function alHacerWheel(e: WheelEvent) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = contenedorEl.getBoundingClientRect();
      const factor = e.deltaY < 0 ? FACTOR_ZOOM : 1 / FACTOR_ZOOM;
      cy.zoom({
        level: cy.zoom() * factor,
        renderedPosition: { x: e.clientX - rect.left, y: e.clientY - rect.top },
      });
    }
    contenedorEl.addEventListener("wheel", alHacerWheel, { passive: false });

    return () => {
      contenedorEl.removeEventListener("wheel", alHacerWheel);
      clearTimeout(tooltipTimeout);
      tooltip.remove();
      cy.destroy();
      cyRef.current = null;
    };
  }, [data, personaId, nombre, navigate]);

  function zoom(factor: number) {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({
      level: cy.zoom() * factor,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
    trackEvent("grafo_interaccion", { accion: factor > 1 ? "zoom_in" : "zoom_out", origen: "persona" });
  }

  function ajustarVista() {
    const cy = cyRef.current;
    if (cy && !ajustarSiGrafoChico(cy)) cy.fit(undefined, 40);
    trackEvent("grafo_interaccion", { accion: "ajustar_vista", origen: "persona" });
  }

  const vacio = !loading && (data?.grafoDePersona.nodes.length ?? 0) === 0;

  return (
    <div>
      <div className="relative">
        <div
          ref={contenedor}
          className="h-[480px] w-full rounded-3xl bg-humo"
          role="img"
          aria-label={`Red de vínculos de ${nombre}`}
        />
        <div className="absolute right-3 bottom-3 flex flex-col overflow-hidden rounded-xl bg-white shadow-md">
          <button
            type="button"
            onClick={() => zoom(FACTOR_ZOOM)}
            aria-label="Acercar"
            className="cursor-pointer border-b border-carbon/10 px-3 py-2 text-lg font-bold text-carbon transition-colors hover:bg-humo hover:text-vino"
          >
            +
          </button>
          <button
            type="button"
            onClick={ajustarVista}
            aria-label="Ajustar vista"
            className="cursor-pointer border-b border-carbon/10 px-3 py-1.5 text-xs text-carbon transition-colors hover:bg-humo hover:text-vino"
          >
            ⤢
          </button>
          <button
            type="button"
            onClick={() => zoom(1 / FACTOR_ZOOM)}
            aria-label="Alejar"
            className="cursor-pointer px-3 py-2 text-lg font-bold text-carbon transition-colors hover:bg-humo hover:text-vino"
          >
            −
          </button>
        </div>
      </div>
      {loading && <p className="mt-3 text-sm text-carbon/50">Cargando red de vínculos…</p>}
      {vacio && (
        <p className="mt-3 text-sm text-carbon/50">
          Esta persona todavía no tiene vínculos societarios registrados en la base.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-5 text-sm text-carbon/70">
        <Leyenda color={COLORES_GRAFO.persona} texto="Persona física" />
        <Leyenda color={COLORES_GRAFO.sociedad} texto="Sociedad" />
        <Leyenda color={GRIS_SIN_ACTOS} texto="Sociedad sin actos propios (mencionada como socia)" />
      </div>
      <div className="mt-2 flex flex-wrap gap-5 text-sm text-carbon/70">
        <LeyendaLinea punteada={false} texto="Es socio de" />
        <LeyendaLinea punteada texto="Otro vínculo (autoridad, escribano, etc.)" />
      </div>
      <p className="mt-2 max-w-2xl text-xs text-carbon/50">
        La flecha va desde {nombre} hacia cada sociedad de la que forma o formó parte.
      </p>
    </div>
  );
}

function Leyenda({ color, texto }: { color: string; texto: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
      {texto}
    </span>
  );
}

function LeyendaLinea({ punteada, texto }: { punteada: boolean; texto: string }) {
  return (
    <span className="flex items-center gap-2">
      <svg width="28" height="10" aria-hidden="true">
        <line
          x1="2"
          y1="5"
          x2="20"
          y2="5"
          stroke="#8a7a7e"
          strokeWidth="2"
          strokeDasharray={punteada ? "4,3" : undefined}
        />
        <polygon points="20,1 26,5 20,9" fill="#8a7a7e" />
      </svg>
      {texto}
    </span>
  );
}
