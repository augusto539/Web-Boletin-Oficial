import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useConfiguracion } from "../lib/configuracion";
import { CerrarIcon } from "./CerrarIcon";
import { Logo } from "./Logo";
import { MenuIcon } from "./MenuIcon";

// Páginas de la barra (desktop y mobile). "Preguntas frecuentes" salió de
// acá: era un ancla de la landing que, desde cualquier otra página, te
// sacaba a la home; ahora está en el footer. Entró el directorio, que era el
// único índice navegable de la base y solo se llegaba desde el footer.
const PAGINAS: Array<{ to: string; etiqueta: string; soloSiBusquedaAvanzada?: boolean }> = [
  { to: "/sociedades", etiqueta: "Directorio" },
  { to: "/busqueda-avanzada", etiqueta: "Búsqueda avanzada", soloSiBusquedaAvanzada: true },
  { to: "/informes", etiqueta: "Informes" },
  { to: "/notificaciones", etiqueta: "Alertas" },
];

function esActual(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function Nav() {
  const [conFondo, setConFondo] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { usuario, cargando, logout } = useAuth();
  const { modoSoloAdmin } = useConfiguracion();
  const puedeVerBusquedaAvanzada = !modoSoloAdmin || usuario?.admin;

  async function cerrarSesion() {
    setMenuAbierto(false);
    await logout();
    navigate("/");
  }

  useEffect(() => {
    const onScroll = () => setConFondo(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Cambiar de página con el menú mobile abierto lo dejaría tapando la
  // página siguiente.
  useEffect(() => {
    setMenuAbierto(false);
  }, [pathname]);

  // Sobre el hero bordó la nav es transparente con texto blanco; al scrollear
  // (o fuera de la landing, o con el menú mobile abierto) pasa a blanco con
  // texto oscuro.
  const claro = pathname === "/" && !conFondo && !menuAbierto;
  const paginas = PAGINAS.filter((p) => !p.soloSiBusquedaAvanzada || puedeVerBusquedaAvanzada);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        claro ? "bg-transparent" : "bg-white/95 shadow-sm backdrop-blur"
      }`}
    >
      <nav className="mx-auto flex h-18 max-w-7xl items-center justify-between px-6">
        <Link to="/" aria-label="INGcome, inicio">
          <Logo claro={claro} className="h-25 w-auto" prioridad />
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {paginas.map((p) => {
            const actual = esActual(pathname, p.to);
            return (
              <Link
                key={p.to}
                to={p.to}
                aria-current={actual ? "page" : undefined}
                className={`text-sm underline-offset-8 transition-opacity hover:opacity-70 ${
                  claro ? "text-white" : "text-carbon"
                } ${actual ? "font-bold underline decoration-vino decoration-2" : ""}`}
              >
                {p.etiqueta}
              </Link>
            );
          })}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {cargando ? null : usuario ? (
            <>
              {usuario.admin && (
                <Link
                  to="/admin"
                  className={`px-2 py-2 text-sm transition-opacity hover:opacity-70 ${
                    claro ? "text-white" : "text-carbon"
                  }`}
                >
                  Admin
                </Link>
              )}
              <Link
                to="/cuenta"
                title="Mi cuenta"
                aria-current={pathname === "/cuenta" ? "page" : undefined}
                className={`text-sm font-bold underline-offset-8 transition-opacity hover:opacity-70 ${
                  claro ? "text-white" : "text-carbon"
                } ${pathname === "/cuenta" ? "underline decoration-vino decoration-2" : ""}`}
              >
                {usuario.nombre}
              </Link>
              <button
                onClick={cerrarSesion}
                className={`cursor-pointer rounded-full px-5 py-2 text-sm font-bold transition-transform hover:scale-105 ${
                  claro ? "bg-white text-vino" : "bg-vino text-white"
                }`}
              >
                Salir
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className={`px-4 py-2 text-sm transition-opacity hover:opacity-70 ${
                  claro ? "text-white" : "text-carbon"
                }`}
              >
                Ingresar
              </Link>
              <Link
                to="/registro"
                className={`rounded-full px-5 py-2 text-sm font-bold transition-transform hover:scale-105 ${
                  claro ? "bg-white text-vino" : "bg-vino text-white"
                }`}
              >
                Registrarse
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuAbierto((v) => !v)}
          aria-label={menuAbierto ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuAbierto}
          className={`flex cursor-pointer text-2xl md:hidden ${claro ? "text-white" : "text-carbon"}`}
        >
          {menuAbierto ? <CerrarIcon /> : <MenuIcon />}
        </button>
      </nav>

      {menuAbierto && (
        <div className="border-t border-carbon/10 bg-white px-6 py-4 md:hidden">
          <div className="flex flex-col">
            {paginas.map((p) => (
              <Link
                key={p.to}
                to={p.to}
                aria-current={esActual(pathname, p.to) ? "page" : undefined}
                className={`rounded-xl px-3 py-3 text-sm text-carbon hover:bg-humo ${
                  esActual(pathname, p.to) ? "bg-humo font-bold" : ""
                }`}
              >
                {p.etiqueta}
              </Link>
            ))}
          </div>

          <div className="mt-2 border-t border-carbon/10 pt-3">
            {cargando ? null : usuario ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between px-3">
                  <Link to="/cuenta" className="text-sm font-bold text-carbon">
                    {usuario.nombre} <span className="font-normal text-carbon/50">· Mi cuenta</span>
                  </Link>
                  {usuario.admin && (
                    <Link to="/admin" className="text-sm text-vino underline-offset-4 hover:underline">
                      Admin
                    </Link>
                  )}
                </div>
                <button
                  onClick={cerrarSesion}
                  className="cursor-pointer rounded-full bg-vino px-5 py-2.5 text-sm font-bold text-white"
                >
                  Salir
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link to="/login" className="rounded-xl px-3 py-3 text-sm text-carbon hover:bg-humo">
                  Ingresar
                </Link>
                <Link
                  to="/registro"
                  className="rounded-full bg-vino px-5 py-2.5 text-center text-sm font-bold text-white"
                >
                  Registrarse
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
