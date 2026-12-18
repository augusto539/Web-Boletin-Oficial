import { pdf } from "@react-pdf/renderer";
import { EstadisticasAdminPDF } from "../components/pdf/EstadisticasAdminPDF";
import type { EstadisticasAdmin, EvolucionAdmin, GastoAnthropic, MetricasRedAdmin, UsoAdmin } from "./adminApi";

// Se importa con await import() desde Admin.tsx para dejar @react-pdf/renderer
// fuera del bundle principal.
export async function exportarEstadisticasAdminPDF(datos: {
  est: EstadisticasAdmin;
  gasto: GastoAnthropic | null;
  red: MetricasRedAdmin | null;
  evolucion: EvolucionAdmin | null;
  uso: UsoAdmin | null;
}) {
  const generado = new Date().toISOString();
  const blob = await pdf(<EstadisticasAdminPDF {...datos} generado={generado} />).toBlob();
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `estadisticas-admin-${generado.slice(0, 16).replace(/[T:]/g, "-")}.pdf`;
  enlace.click();
  URL.revokeObjectURL(url);
}
