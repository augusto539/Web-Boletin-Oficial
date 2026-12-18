import Lenis from "lenis";

// Scroll suave con inercia para toda la app (estilo ventriloc).
export const lenis = new Lenis({ autoRaf: true });

export function scrollToSection(selector: string) {
  // Al entrar directo a una URL con ancla (/acerca#metodologia), Lenis puede
  // no haber medido todavía el alto del contenido recién montado y el
  // scroll queda en 0: que lo mida antes de moverse.
  lenis.resize();
  lenis.scrollTo(selector, { offset: -72 });
}
