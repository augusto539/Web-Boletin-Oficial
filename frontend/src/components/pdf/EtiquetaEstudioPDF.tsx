import { Text } from "@react-pdf/renderer";
import { VINO } from "./estilosPDF";

// Versión PDF de components/EtiquetaEstudio.tsx.
export function EtiquetaEstudioPDF({ datosHasta = "julio de 2026" }: { datosHasta?: string }) {
  return (
    <Text style={{ fontSize: 8.5, color: VINO, marginTop: 6 }}>
      Estudio fechado: datos hasta {datosHasta}. Las cifras y gráficos no se actualizan solos.
    </Text>
  );
}
