import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { bajaDeLista } from "../lib/cuentaApi";

const NOMBRES: Record<string, string> = {
  indice_mensual: "el Índice mensual",
  radar_pro: "la lista del Radar de sociedades nuevas",
  autoridades_vigentes: "la lista de Autoridades vigentes",
};

// Destino del link «Darme de baja» al pie de cada mail de una lista
// (linkBajaLista en backend/src/leads.ts). Funciona sin sesión.
export default function BajaLista() {
  const [params] = useSearchParams();
  const mail = params.get("mail") ?? "";
  const lista = params.get("lista") ?? "";
  const token = params.get("token") ?? "";
  const [estado, setEstado] = useState<"procesando" | "listo" | "error">("procesando");
  const [error, setError] = useState("");

  useEffect(() => {
    bajaDeLista(mail, lista, token)
      .then(() => setEstado("listo"))
      .catch((e: Error) => {
        setError(e.message);
        setEstado("error");
      });
  }, [mail, lista, token]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-humo px-6 pt-20 pb-10">
      <div className="w-full max-w-md rounded-3xl bg-white p-10 text-center shadow-sm">
        {estado === "procesando" && <p className="text-carbon/60">Procesando la baja…</p>}
        {estado === "listo" && (
          <>
            <h1 className="text-2xl font-bold">Listo, te dimos de baja</h1>
            <p className="mt-3 text-carbon/70">
              {mail} ya no va a recibir {NOMBRES[lista] ?? "esa lista"}.
            </p>
          </>
        )}
        {estado === "error" && (
          <>
            <h1 className="text-2xl font-bold">No pudimos darte de baja</h1>
            <p className="mt-3 text-carbon/70">{error}</p>
            <p className="mt-3 text-sm text-carbon/60">
              Si tenés cuenta, podés hacerlo desde{" "}
              <Link to="/cuenta" className="font-bold text-vino underline">
                Mi cuenta
              </Link>
              .
            </p>
          </>
        )}
      </div>
    </main>
  );
}
