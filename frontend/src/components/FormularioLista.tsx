import { type FormEvent, useState } from "react";
import { trackEvent } from "../lib/analytics";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:5050";

export type ListaLead = "indice_mensual" | "radar_pro" | "autoridades_vigentes";

// Formulario de un solo campo (mail) para anotarse en una lista: el Índice
// mensual o las listas de espera de lo que todavía no existe. Guarda en
// leads_informe con su `lista` (migración 062). Sin cuenta ni contraseña: la
// fricción mínima es el punto.
export function FormularioLista({
  lista,
  boton,
  listo,
  sobreOscuro = false,
}: {
  lista: ListaLead;
  boton: string;
  listo: string;
  sobreOscuro?: boolean;
}) {
  const [mail, setMail] = useState("");
  const [estado, setEstado] = useState<"idle" | "enviando" | "listo" | "error">("idle");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setEstado("enviando");
    try {
      const res = await fetch(`${API}/api/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mail, lista }),
      });
      if (!res.ok) throw new Error();
      // Evento recomendado de GA4 para formularios de suscripción.
      trackEvent("generate_lead", { formulario: lista });
      setEstado("listo");
    } catch {
      setEstado("error");
    }
  }

  if (estado === "listo") {
    return (
      <p className={`rounded-2xl p-5 font-bold ${sobreOscuro ? "bg-white/10" : "bg-humo text-carbon"}`}>{listo}</p>
    );
  }

  return (
    <div>
      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="email"
          required
          value={mail}
          onChange={(e) => setMail(e.target.value)}
          placeholder="tu@mail.com"
          aria-label="Tu mail"
          className={`w-full rounded-full px-5 py-3 text-carbon outline-none sm:max-w-xs ${sobreOscuro ? "bg-white" : "border border-carbon/15 bg-white focus:border-vino"}`}
        />
        <button
          type="submit"
          disabled={estado === "enviando"}
          className={`shrink-0 cursor-pointer rounded-full px-6 py-3 text-sm font-bold text-white transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60 ${sobreOscuro ? "bg-carbon" : "bg-vino"}`}
        >
          {estado === "enviando" ? "Enviando…" : boton}
        </button>
      </form>
      {estado === "error" && (
        <p className={`mt-2 text-sm ${sobreOscuro ? "text-white/70" : "text-carbon/60"}`}>
          No pudimos guardar tu mail. Probá de nuevo en un rato.
        </p>
      )}
    </div>
  );
}
