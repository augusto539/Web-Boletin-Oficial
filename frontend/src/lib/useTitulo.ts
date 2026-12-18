import { useEffect } from "react";

// Título de la pestaña para las páginas que lo conocen recién cuando llegan
// los datos (fichas y listados del directorio). El de las rutas fijas lo pone
// App.tsx al navegar, con tituloPorRuta() de paginasTextos.ts. Mismo formato
// que el <title> del HTML de servidor (backend/src/seo.ts).
export function useTitulo(titulo: string | null | undefined) {
  useEffect(() => {
    if (titulo) document.title = titulo;
  }, [titulo]);
}
