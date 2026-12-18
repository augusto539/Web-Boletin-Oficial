import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import {
  type Actividad,
  borrarActividad,
  cambiarContrasena,
  cambiarLista,
  cambiarNombre,
  type Cuenta as DatosCuenta,
  cerrarOtrasSesiones,
  eliminarCuenta,
  type ListaMail,
  type MotivoBaja,
  obtenerActividad,
  obtenerCuenta,
  URL_EXPORTAR,
} from "../lib/cuentaApi";
import { ETIQUETAS_TIPO, ETIQUETAS_TIPO_DESCARGA } from "../lib/etiquetasUso";
import { fecha } from "../lib/format";

// «Mi cuenta». Plan: docs/plan_mi_cuenta.md. Backend: backend/src/cuenta.ts.

const LISTAS: Array<{ id: ListaMail; titulo: string; texto: string }> = [
  { id: "indice_mensual", titulo: "Índice mensual", texto: "Un mail al cerrar cada mes con la cifra de sociedades nuevas." },
  { id: "radar_pro", titulo: "Radar de sociedades nuevas", texto: "Aviso cuando lancemos el radar diario (lista de espera)." },
  { id: "autoridades_vigentes", titulo: "Autoridades vigentes", texto: "Aviso cuando sumemos los cambios de autoridades (lista de espera)." },
];

const MOTIVOS: Array<{ id: MotivoBaja; texto: string }> = [
  { id: "no_lo_uso", texto: "No lo uso" },
  { id: "no_encontre_lo_que_buscaba", texto: "No encontré lo que buscaba" },
  { id: "privacidad", texto: "Por privacidad" },
  { id: "muchos_mails", texto: "Recibo demasiados mails" },
  { id: "otro", texto: "Otro motivo" },
];

const input =
  "w-full rounded-xl border border-carbon/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-vino";
const botonPrimario =
  "cursor-pointer rounded-full bg-vino px-5 py-2.5 text-sm font-bold text-white transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60";
const botonSecundario =
  "cursor-pointer rounded-full border border-carbon/20 px-5 py-2.5 text-sm font-bold text-carbon transition-colors hover:bg-humo disabled:cursor-not-allowed disabled:opacity-60";

export default function Cuenta() {
  const { usuario, cargando } = useAuth();
  const [cuenta, setCuenta] = useState<DatosCuenta | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(() => {
    obtenerCuenta()
      .then(setCuenta)
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    if (usuario) recargar();
  }, [usuario, recargar]);

  if (!cargando && !usuario) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-humo px-6 pt-32 pb-20">
        <FondoPuntos />
        <div className="relative mx-auto max-w-3xl">
          <h1 className="text-4xl font-bold md:text-5xl">Mi cuenta</h1>
          <p className="mt-3 text-lg text-carbon/60">Ingresá para ver y administrar tu cuenta.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/login" className={botonPrimario}>
              Ingresar
            </Link>
            <Link to="/registro" className={botonSecundario}>
              Crear una cuenta gratis
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-humo px-6 pt-32 pb-20">
      <FondoPuntos />
      <div className="relative mx-auto max-w-3xl">
        <h1 className="text-4xl font-bold md:text-5xl">Mi cuenta</h1>
        {error && <p className="mt-4 text-sm text-vino">{error}</p>}
        {!cuenta ? (
          <p className="mt-10 text-sm text-carbon/50">Cargando…</p>
        ) : (
          <div className="mt-10 space-y-6">
            <TusDatos cuenta={cuenta} />
            <Seguridad cuenta={cuenta} onCambio={recargar} />
            <Bloque titulo="Alertas">
              <p className="text-carbon/70">
                {cuenta.alertasActivas === 0
                  ? "No tenés alertas activas."
                  : `Tenés ${cuenta.alertasActivas} ${cuenta.alertasActivas === 1 ? "alerta activa" : "alertas activas"}.`}
              </p>
              <Link to="/notificaciones" className="mt-3 inline-block font-bold text-vino hover:underline">
                Administrar alertas →
              </Link>
            </Bloque>
            <MailsQueRecibis cuenta={cuenta} onCambio={recargar} />
            <TuActividad />
            <Privacidad cuenta={cuenta} />
          </div>
        )}
      </div>
    </main>
  );
}

// Mismo fondo de puntos que el admin y los informes.
function FondoPuntos() {
  return (
    <div
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage: "radial-gradient(circle, rgba(105,24,36,0.16) 1.5px, transparent 1.5px)",
        backgroundSize: "20px 20px",
        maskImage: "radial-gradient(black, transparent 80%)",
        WebkitMaskImage: "radial-gradient(black, transparent 80%)",
      }}
      aria-hidden="true"
    />
  );
}

function Bloque({ titulo, children, peligro = false }: { titulo: string; children: ReactNode; peligro?: boolean }) {
  return (
    <section className={`rounded-3xl bg-white p-8 shadow-sm ${peligro ? "border border-vino/30" : ""}`}>
      <h2 className="mb-4 text-2xl font-bold">{titulo}</h2>
      {children}
    </section>
  );
}

function Aviso({ texto, error = false }: { texto: string | null; error?: boolean }) {
  if (!texto) return null;
  return <p className={`mt-3 text-sm ${error ? "text-vino" : "text-carbon/60"}`}>{texto}</p>;
}

function TusDatos({ cuenta }: { cuenta: DatosCuenta }) {
  const { usuario, actualizarUsuario } = useAuth();
  const [nombre, setNombre] = useState(cuenta.nombre);
  const [estado, setEstado] = useState<{ texto: string; error: boolean } | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const r = await cambiarNombre(nombre);
      if (usuario) actualizarUsuario({ ...usuario, nombre: r.nombre });
      setNombre(r.nombre);
      setEstado({ texto: "Guardado.", error: false });
    } catch (err) {
      setEstado({ texto: (err as Error).message, error: true });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Bloque titulo="Tus datos">
      <form onSubmit={guardar} className="space-y-4">
        <div>
          <label htmlFor="cuenta-nombre" className="mb-1.5 block text-sm font-bold">
            Nombre
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="cuenta-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={80}
              required
              className={input}
            />
            <button type="submit" disabled={guardando || nombre.trim() === cuenta.nombre} className={botonPrimario}>
              Guardar
            </button>
          </div>
        </div>
      </form>
      <Aviso texto={estado?.texto ?? null} error={estado?.error} />
      <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs font-bold uppercase tracking-widest text-carbon/50">Mail</dt>
          <dd className="mt-1 break-all">{cuenta.mail}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-widest text-carbon/50">Cuenta creada</dt>
          <dd className="mt-1">{fecha(cuenta.creadoEl.slice(0, 10))}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-widest text-carbon/50">Plan</dt>
          <dd className="mt-1">{cuenta.plan === "free" ? "Gratis" : cuenta.plan}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs text-carbon/50">
        Para cambiar el mail, por ahora escribinos: todavía no podemos verificar una dirección nueva desde acá.
      </p>
    </Bloque>
  );
}

function Seguridad({ cuenta, onCambio }: { cuenta: DatosCuenta; onCambio: () => void }) {
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [estado, setEstado] = useState<{ texto: string; error: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function cambiar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try {
      await cambiarContrasena(actual, nueva);
      setActual("");
      setNueva("");
      setEstado({ texto: "Listo: cambiamos la contraseña y cerramos las sesiones en otros dispositivos.", error: false });
      onCambio();
    } catch (err) {
      setEstado({ texto: (err as Error).message, error: true });
    } finally {
      setOcupado(false);
    }
  }

  async function cerrarOtras() {
    setOcupado(true);
    try {
      await cerrarOtrasSesiones();
      setEstado({ texto: "Cerramos las sesiones en otros dispositivos.", error: false });
      onCambio();
    } catch (err) {
      setEstado({ texto: (err as Error).message, error: true });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Bloque titulo="Seguridad">
      <form onSubmit={cambiar} className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="cuenta-actual" className="mb-1.5 block text-sm font-bold">
            Contraseña actual
          </label>
          <input
            id="cuenta-actual"
            type="password"
            autoComplete="current-password"
            value={actual}
            onChange={(e) => setActual(e.target.value)}
            required
            className={input}
          />
        </div>
        <div>
          <label htmlFor="cuenta-nueva" className="mb-1.5 block text-sm font-bold">
            Contraseña nueva
          </label>
          <input
            id="cuenta-nueva"
            type="password"
            autoComplete="new-password"
            minLength={8}
            placeholder="Mínimo 8 caracteres"
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
            required
            className={input}
          />
        </div>
        <div className="sm:col-span-2">
          <button type="submit" disabled={ocupado} className={botonPrimario}>
            Cambiar contraseña
          </button>
        </div>
      </form>

      <div className="mt-6 flex flex-col gap-3 border-t border-carbon/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-carbon/70">
          {cuenta.sesionesAbiertas <= 1
            ? "Tu cuenta está abierta solo en este dispositivo."
            : `Tu cuenta está abierta en ${cuenta.sesionesAbiertas} sesiones (contando esta).`}
        </p>
        <button
          type="button"
          onClick={cerrarOtras}
          disabled={ocupado || cuenta.sesionesAbiertas <= 1}
          className={botonSecundario}
        >
          Cerrar las otras sesiones
        </button>
      </div>
      <Aviso texto={estado?.texto ?? null} error={estado?.error} />
    </Bloque>
  );
}

function MailsQueRecibis({ cuenta, onCambio }: { cuenta: DatosCuenta; onCambio: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [ocupada, setOcupada] = useState<ListaMail | null>(null);

  async function alternar(lista: ListaMail, activa: boolean) {
    setOcupada(lista);
    setError(null);
    try {
      await cambiarLista(lista, activa);
      onCambio();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setOcupada(null);
    }
  }

  return (
    <Bloque titulo="Mails que recibís">
      <ul className="divide-y divide-carbon/10">
        {LISTAS.map((l) => {
          const activa = cuenta.listas.includes(l.id);
          return (
            <li key={l.id} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
              <div>
                <p className="font-bold">{l.titulo}</p>
                <p className="text-sm text-carbon/60">{l.texto}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={activa}
                aria-label={l.titulo}
                disabled={ocupada === l.id}
                onClick={() => alternar(l.id, !activa)}
                className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors disabled:opacity-60 ${
                  activa ? "bg-vino" : "bg-carbon/20"
                }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${activa ? "left-6" : "left-1"}`}
                />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-carbon/50">
        Los avisos de tus alertas se manejan desde <Link to="/notificaciones" className="underline">Alertas</Link>.
      </p>
      <Aviso texto={error} error />
    </Bloque>
  );
}

function enlaceDescarga(d: Actividad["descargas"][number]): string | null {
  if (!d.entidadId) return null;
  if (d.tipo === "sociedad") return `/sociedad/${d.entidadId}`;
  if (d.tipo === "persona") return `/persona/${d.entidadId}`;
  if (d.tipo === "informe_anuario") return `/informes/anuario-${d.entidadId}`;
  if (d.tipo === "informe_indice_mensual") return `/informes/indice-mensual/${d.entidadId.slice(0, 4)}-${d.entidadId.slice(4)}`;
  return null;
}

function TuActividad() {
  const [actividad, setActividad] = useState<Actividad | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [estado, setEstado] = useState<string | null>(null);

  useEffect(() => {
    obtenerActividad()
      .then(setActividad)
      .catch(() => setActividad({ busquedas: [], descargas: [] }));
  }, []);

  async function borrar() {
    try {
      await borrarActividad();
      setActividad({ busquedas: [], descargas: [] });
      setEstado("Borramos tu historial.");
    } catch (err) {
      setEstado((err as Error).message);
    } finally {
      setConfirmando(false);
    }
  }

  const vacia = actividad && actividad.busquedas.length === 0 && actividad.descargas.length === 0;

  return (
    <Bloque titulo="Tu actividad">
      <p className="text-sm text-carbon/60">
        Guardamos tus búsquedas y descargas asociadas a tu cuenta para entender qué se usa del sitio. Acá ves las
        últimas 20 de cada una y podés borrarlas.
      </p>
      {!actividad ? (
        <p className="mt-4 text-sm text-carbon/50">Cargando…</p>
      ) : vacia ? (
        <p className="mt-4 text-sm text-carbon/70">No hay actividad guardada.</p>
      ) : (
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-bold uppercase tracking-widest text-carbon/50">Búsquedas</h3>
            <ul className="space-y-2 text-sm">
              {actividad.busquedas.map((b, i) => (
                <li key={`${b.creadoEl}-${i}`}>
                  <span className="font-bold">{b.termino || "(sin texto)"}</span>
                  <span className="text-carbon/50">
                    {" · "}
                    {ETIQUETAS_TIPO[b.tipo] ?? b.tipo} · {b.resultados} resultados · {fecha(b.creadoEl.slice(0, 10))}
                  </span>
                </li>
              ))}
              {actividad.busquedas.length === 0 && <li className="text-carbon/50">Ninguna.</li>}
            </ul>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-bold uppercase tracking-widest text-carbon/50">Descargas</h3>
            <ul className="space-y-2 text-sm">
              {actividad.descargas.map((d, i) => {
                const link = enlaceDescarga(d);
                const nombre = d.entidadNombre ?? ETIQUETAS_TIPO_DESCARGA[d.tipo] ?? d.tipo;
                return (
                  <li key={`${d.creadoEl}-${i}`}>
                    {link ? (
                      <Link to={link} className="font-bold text-vino hover:underline">
                        {nombre}
                      </Link>
                    ) : (
                      <span className="font-bold">{nombre}</span>
                    )}
                    <span className="text-carbon/50">
                      {" · "}
                      {d.formato.toUpperCase()} · {fecha(d.creadoEl.slice(0, 10))}
                    </span>
                  </li>
                );
              })}
              {actividad.descargas.length === 0 && <li className="text-carbon/50">Ninguna.</li>}
            </ul>
          </div>
        </div>
      )}
      {!vacia && actividad && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {confirmando ? (
            <>
              <span className="text-sm">¿Borrar todo tu historial? No se puede deshacer.</span>
              <button type="button" onClick={borrar} className={botonPrimario}>
                Sí, borrar
              </button>
              <button type="button" onClick={() => setConfirmando(false)} className={botonSecundario}>
                Cancelar
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmando(true)} className={botonSecundario}>
              Borrar mi historial
            </button>
          )}
        </div>
      )}
      <Aviso texto={estado} />
    </Bloque>
  );
}

function Privacidad({ cuenta }: { cuenta: DatosCuenta }) {
  const { actualizarUsuario } = useAuth();
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [contrasena, setContrasena] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [motivo, setMotivo] = useState<MotivoBaja | "">("");
  const [error, setError] = useState<string | null>(null);
  const [eliminando, setEliminando] = useState(false);

  async function eliminar(e: FormEvent) {
    e.preventDefault();
    setEliminando(true);
    setError(null);
    try {
      await eliminarCuenta(contrasena, confirmacion, motivo || null);
      actualizarUsuario(null);
      navigate("/", { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setEliminando(false);
    }
  }

  return (
    <Bloque titulo="Privacidad" peligro>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-carbon/70">
          Descargá en un archivo todo lo que guardamos asociado a tu cuenta.
        </p>
        <a href={URL_EXPORTAR} className={botonSecundario}>
          Descargar mis datos
        </a>
      </div>

      <div className="mt-6 border-t border-carbon/10 pt-6">
        <h3 className="font-bold">Eliminar mi cuenta</h3>
        {cuenta.admin ? (
          <p className="mt-2 text-sm text-carbon/60">
            Las cuentas de administrador no se eliminan desde acá.
          </p>
        ) : !abierto ? (
          <>
            <p className="mt-2 text-sm text-carbon/70">
              Borra tu cuenta, tus alertas, tu historial y tus suscripciones a nuestros mails, en el momento. No se
              puede deshacer.
            </p>
            <button type="button" onClick={() => setAbierto(true)} className={`${botonSecundario} mt-4 text-vino`}>
              Quiero eliminar mi cuenta
            </button>
          </>
        ) : (
          <form onSubmit={eliminar} className="mt-4 space-y-4">
            <div>
              <label htmlFor="baja-motivo" className="mb-1.5 block text-sm font-bold">
                ¿Por qué te vas? <span className="font-normal text-carbon/50">(opcional)</span>
              </label>
              <select
                id="baja-motivo"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value as MotivoBaja | "")}
                className={input}
              >
                <option value="">Prefiero no decir</option>
                {MOTIVOS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.texto}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="baja-contrasena" className="mb-1.5 block text-sm font-bold">
                Tu contraseña
              </label>
              <input
                id="baja-contrasena"
                type="password"
                autoComplete="current-password"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                required
                className={input}
              />
            </div>
            <div>
              <label htmlFor="baja-confirmacion" className="mb-1.5 block text-sm font-bold">
                Escribí ELIMINAR para confirmar
              </label>
              <input
                id="baja-confirmacion"
                value={confirmacion}
                onChange={(e) => setConfirmacion(e.target.value)}
                required
                className={input}
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={eliminando || confirmacion !== "ELIMINAR" || !contrasena}
                className={botonPrimario}
              >
                {eliminando ? "Eliminando…" : "Eliminar mi cuenta"}
              </button>
              <button type="button" onClick={() => setAbierto(false)} className={botonSecundario}>
                Cancelar
              </button>
            </div>
            <Aviso texto={error} error />
          </form>
        )}
      </div>
    </Bloque>
  );
}
