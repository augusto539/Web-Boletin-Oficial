// Reenvía a un mail personal vía Cloudflare Email Routing (no es una casilla
// nueva a revisar aparte).
export { EMAIL_PRIVACIDAD as EMAIL_BAJA_DATOS } from "./paginasTextos";

// Contacto general del footer (prensa, instituciones, clientes). Por ahora es
// la misma casilla que la de privacidad, que es la única con reenvío
// configurado en Cloudflare Email Routing. Cuando exista contacto@, cambiarlo
// acá y listo.
export { EMAIL_PRIVACIDAD as EMAIL_CONTACTO } from "./paginasTextos";

export const FUENTES = [
  {
    nombre: "ARCA — Registro Nacional de Sociedades",
    url: "https://www.argentina.gob.ar/justicia/registro-nacional-sociedades",
  },
  {
    nombre: "Boletín Oficial de Mendoza",
    url: "https://informacionoficial.mendoza.gob.ar/boletinoficial/",
  },
  {
    nombre: "AFIP — Padrón de Contribuyentes (Archivo Completo)",
    url: "https://www.afip.gob.ar/genericos/cInscripcion/archivoCompleto.asp",
  },
];
