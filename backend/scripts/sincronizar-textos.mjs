// Copia los textos de los estudios fechados (frontend/src/lib/*Textos.ts) a
// backend/src/textosInformes/, para que el HTML que se sirve a los buscadores
// (seo.ts) use exactamente las mismas frases que la página en React.
//
// Los archivos del frontend son funciones puras: solo importan TIPOS de
// ./informesApi. Acá se reescribe ese import para que apunte a los tipos del
// backend (las mismas estructuras: el frontend las recibe por la API), y se
// agrega .js a los imports relativos (ESM de Node).
//
// Corre solo en "dev" y "build" del backend: NO editar a mano los archivos
// generados; editar los del frontend.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const aca = dirname(fileURLToPath(import.meta.url));
const origen = join(aca, "../../frontend/src/lib");
const destino = join(aca, "../src/textosInformes");

const TIPOS = {
  "informePandemiaTextos.ts": 'import type { InformePandemia, PeriodoPandemia } from "../informePandemia.js";',
  "informeMacroTextos.ts":
    'import type { InformeMacro, Prueba as PruebaMacro, VariablePrueba as VariablePruebaMacro } from "../informeMacro.js";',
  "informeRedTextos.ts": 'import type { InformeRed } from "../informeRed.js";',
};

mkdirSync(destino, { recursive: true });
for (const [archivo, importTipos] of Object.entries(TIPOS)) {
  let src = readFileSync(join(origen, archivo), "utf8");
  const antes = src;
  src = src.replace(/^import type \{[^}]*\} from "\.\/informesApi";$/m, importTipos);
  if (src === antes) throw new Error(`${archivo}: no encontré el import de tipos de ./informesApi`);
  src = src.replace(/from "\.\/(informe\w+Textos)"/g, 'from "./$1.js"');
  const cabecera =
    "// ARCHIVO GENERADO por backend/scripts/sincronizar-textos.mjs a partir de\n" +
    `// frontend/src/lib/${archivo}. No editar acá: editar el original.\n\n`;
  writeFileSync(join(destino, archivo), cabecera + src);
}

// Archivos sin ningún import (títulos de página y textos de la landing): se
// copian tal cual.
for (const archivo of ["paginasTextos.ts"]) {
  const src = readFileSync(join(origen, archivo), "utf8");
  if (/^import /m.test(src)) throw new Error(`${archivo}: no puede importar nada (se copia tal cual)`);
  const cabecera =
    "// ARCHIVO GENERADO por backend/scripts/sincronizar-textos.mjs a partir de\n" +
    `// frontend/src/lib/${archivo}. No editar acá: editar el original.\n\n`;
  writeFileSync(join(destino, archivo), cabecera + src);
}
console.log(`textos de informes sincronizados en ${destino}`);
