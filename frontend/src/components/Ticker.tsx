const ITEMS = [
  "Boletín Oficial de Mendoza",
  "ARCA",
  "Constituciones",
  "Socios y autoridades",
  "Red de vínculos",
  "Informes",
  "Alertas por mail",
];

// Cinta continua estilo ventriloc, separando el hero de las estadísticas.
// 4 copias (no 2): con textos cortos, una sola copia de ITEMS puede ser más
// angosta que pantallas grandes, y con solo 2 copias el scroll se queda sin
// contenido para tapar el hueco cerca del final de cada ciclo. La animación
// se mueve -25% (el ancho de 1 copia sobre 4), así que necesita que 3 copias
// cubran el viewport — margen de sobra incluso en monitores ultra-wide.
//
// `items`: las últimas sociedades constituidas ("Nombre · S.A.S. · Luján de
// Cuyo"), que la landing pide a /api/mendoza-hoy. Mientras cargan (o si
// fallan) se muestran los textos fijos de ITEMS. Sigue siendo aria-hidden: la
// misma lista está, accesible y con links, en la sección "Mendoza hoy".
export function Ticker({ items }: { items?: string[] }) {
  const base = items && items.length > 0 ? items : ITEMS;
  const cuadruple = [...base, ...base, ...base, ...base];
  return (
    <div className="overflow-hidden bg-carbon py-3.5" aria-hidden="true">
      <div
        className="animate-ticker flex w-max items-center"
        // Misma velocidad con 7 textos cortos que con 24 nombres largos: la
        // duración crece con la cantidad (con los 7 fijos da los 28 s de
        // siempre). Los nombres son más largos, así que va un poco más lento.
        style={{ animationDuration: `${base.length * (items?.length ? 6 : 4)}s` }}
      >
        {cuadruple.map((item, i) => (
          <span
            key={i}
            className="flex items-center whitespace-nowrap text-xs uppercase tracking-[0.25em] text-white/70"
          >
            <span className="px-6">{item}</span>
            <span className="text-vino-claro">◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}
