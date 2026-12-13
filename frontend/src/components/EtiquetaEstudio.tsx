import { Link } from "react-router-dom";

// Etiqueta de los estudios fechados: sus cifras y gráficos salen de un
// relevamiento hecho una vez y NO se recalculan solos. Distinto de los
// informes en vivo (anuarios, departamentos, red societaria), que muestran
// "Actualizado el …". Ver docs/pendientes_informes.md. El mismo texto está en
// el PDF (pdf/EtiquetaEstudioPDF.tsx) y en seo.ts (ETIQUETA_ESTUDIO_HTML).
export const DATOS_HASTA_ESTUDIOS = "julio de 2026";

export function EtiquetaEstudio({
  datosHasta = DATOS_HASTA_ESTUDIOS,
  enVivo,
  nota,
  aclaracion = "Las cifras y gráficos no se actualizan solos.",
}: {
  datosHasta?: string;
  /** Reemplaza "Las cifras y gráficos no se actualizan solos." */
  aclaracion?: string;
  enVivo?: { to: string; texto: string };
  nota?: string;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-carbon/60">
      <span className="rounded-full bg-vino/10 px-3 py-1 text-xs font-bold text-vino">
        Estudio fechado · {datosHasta.startsWith("de ") ? `datos ${datosHasta}` : `datos hasta ${datosHasta}`}
      </span>
      <span>
        {aclaracion}{nota ? ` ${nota}` : ""}
        {enVivo && (
          <>
            {" "}
            <Link to={enVivo.to} className="font-bold text-vino hover:underline">
              {enVivo.texto}
            </Link>
          </>
        )}
      </span>
    </div>
  );
}

/** Para los informes que se recalculan solos. */
export function EtiquetaEnVivo({ actualizado }: { actualizado: string }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-carbon/60">
      <span className="rounded-full bg-vino px-3 py-1 text-xs font-bold text-white">En vivo</span>
      <span>Actualizado el {actualizado} · se recalcula solo con cada boletín nuevo.</span>
    </div>
  );
}
