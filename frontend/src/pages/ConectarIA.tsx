import { useState } from "react";
import { Link } from "react-router-dom";

// Cómo conectar el servidor MCP de INGcome (backend/src/mcp.ts) desde
// Claude, ChatGPT y otros asistentes. El HTML para crawlers de esta misma
// ruta se arma en backend/src/seo.ts ("/ia"): si cambia algo importante acá,
// actualizarlo también allá.

const URL_MCP = `${window.location.origin}/mcp`;

function Copiable({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso de portapapeles: el texto queda visible para copiarlo a mano.
    }
  }
  return (
    <div className="flex items-stretch overflow-hidden rounded-xl border border-carbon/15 bg-humo">
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap px-4 py-3 font-mono text-sm text-carbon">
        {texto}
      </code>
      <button
        type="button"
        onClick={copiar}
        aria-label={`Copiar ${etiqueta}`}
        className="shrink-0 bg-carbon px-4 text-sm font-bold text-white transition hover:bg-vino"
      >
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}

function Paso({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-vino text-xs font-bold text-white">
        {n}
      </span>
      <span>{children}</span>
    </li>
  );
}

const PREGUNTAS = [
  "¿Quiénes son los socios y autoridades de Grupo Mdd S.A.S.?",
  "¿Qué otras sociedades están registradas en el mismo domicilio que esta empresa?",
  "¿En qué sociedades de Mendoza figura Juan Pérez?",
  "¿Cuántas S.A.S. se constituyeron en Godoy Cruz en 2025?",
  "¿Qué sociedades que mencionan software en su objeto se constituyeron en las últimas dos semanas?",
];

const HERRAMIENTAS = [
  ["Buscar sociedades", "Por nombre (tolera errores de tipeo) o CUIT completo, con filtros por departamento, tipo societario y año."],
  ["Ficha de una sociedad", "Tipo, CUIT, constitución, capital, domicilio legal, objeto, socios y autoridades, últimos actos y posición en la red."],
  ["Mismo domicilio", "Otras sociedades con la misma calle y número como domicilio legal."],
  ["Sociedades vinculadas", "Las que comparten socios o autoridades, con las personas en común."],
  ["Sociedades de una persona", "Dado un nombre y apellido, en qué sociedades figura y con qué rol."],
  ["Constituciones recientes", "Lo publicado en el Boletín Oficial en los últimos días (hasta 30), con resumen por tipo y departamento, búsqueda por texto en el objeto social y paginado."],
  ["Estadísticas", "Constituciones desde 2017 con cualquier cruce de año, mes, departamento, tipo societario y rubro. Mismas cifras que los anuarios."],
];

export default function ConectarIA() {
  return (
    <main className="bg-humo px-6 pt-32 pb-20">
      <div className="mx-auto max-w-3xl rounded-3xl bg-white p-10 md:p-14">
        <p className="text-sm font-bold uppercase tracking-widest text-vino">Asistentes de IA</p>
        <h1 className="mt-2 text-4xl font-bold">Consultá INGcome desde tu asistente de IA</h1>
        <p className="mt-4 text-lg leading-relaxed text-carbon/80">
          Conectá Claude, ChatGPT u otro asistente compatible con MCP a la base de sociedades de
          Mendoza. Le preguntás en tus palabras y responde con los datos del Boletín Oficial y el
          link a cada ficha. <strong>Gratis y sin crear cuenta.</strong>
        </p>

        <div className="mt-8">
          <p className="mb-2 text-sm font-bold text-carbon">Dirección del servidor</p>
          <Copiable texto={URL_MCP} etiqueta="la dirección del servidor" />
          <p className="mt-2 text-sm text-carbon/50">Sin autenticación. Transporte Streamable HTTP.</p>
        </div>

        <div className="mt-12 space-y-10 leading-relaxed text-carbon/80">
          <section>
            <h2 className="mb-3 text-xl font-bold text-carbon">Claude (web y app de escritorio)</h2>
            <ol className="space-y-2">
              <Paso n={1}>
                Abrí <strong>Configuración → Conectores</strong> y elegí{" "}
                <strong>Agregar conector personalizado</strong>.
              </Paso>
              <Paso n={2}>
                Nombre: <em>INGcome</em>. URL: la dirección de arriba. No hace falta configurar
                OAuth ni credenciales.
              </Paso>
              <Paso n={3}>
                Guardá y, en un chat nuevo, activá INGcome desde el menú de herramientas.
              </Paso>
            </ol>
            <p className="mt-3 text-sm text-carbon/50">
              En el plan gratuito de Claude se puede agregar un conector personalizado.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-bold text-carbon">ChatGPT</h2>
            <ol className="space-y-2">
              <Paso n={1}>
                En ChatGPT web, entrá a la sección de apps o conectores y elegí agregar un{" "}
                <strong>servidor MCP personalizado</strong> (<em>Add custom MCP server</em>).
              </Paso>
              <Paso n={2}>
                Nombre: <em>INGcome</em>. URL del servidor: la dirección de arriba. Autenticación:{" "}
                <strong>sin autenticación</strong> (<em>No authentication</em>).
              </Paso>
              <Paso n={3}>Aceptá el aviso, crealo e instalalo; después activalo en el chat.</Paso>
            </ol>
            <p className="mt-3 text-sm text-carbon/50">
              La disponibilidad depende del plan y en algunos casos hay que activar el modo
              desarrollador. OpenAI cambia seguido estos menús: si no encontrás la opción, buscá
              “servidor MCP” en la ayuda de ChatGPT.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-bold text-carbon">Claude Code, Cursor y otros clientes</h2>
            <p className="mb-2">En Claude Code:</p>
            <Copiable
              texto={`claude mcp add --transport http ingcome ${URL_MCP}`}
              etiqueta="el comando de Claude Code"
            />
            <p className="mt-4 mb-2">
              En clientes que se configuran con JSON (Cursor y similares):
            </p>
            <Copiable
              texto={JSON.stringify({ mcpServers: { ingcome: { url: URL_MCP } } })}
              etiqueta="la configuración JSON"
            />
          </section>

          <section>
            <h2 className="mb-3 text-xl font-bold text-carbon">Para probar</h2>
            <ul className="space-y-2">
              {PREGUNTAS.map((p) => (
                <li key={p} className="rounded-xl bg-humo px-4 py-3 text-carbon">
                  “{p}”
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-bold text-carbon">Qué puede consultar</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              {HERRAMIENTAS.map(([titulo, detalle]) => (
                <div key={titulo}>
                  <dt className="font-bold text-carbon">{titulo}</dt>
                  <dd className="text-sm">{detalle}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4">
              Solo lectura: el asistente no puede modificar nada. Las respuestas traen el link a
              la ficha, donde está el resto: historial completo de actos con el edicto original,
              grafo de vínculos, descarga en PDF o Excel y avisos cuando la sociedad publica algo
              nuevo.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-bold text-carbon">Qué no comparte</h2>
            <p>
              De las personas solo se informa el nombre y sus sociedades: nunca DNI, CUIT, fecha de
              nacimiento ni domicilio. Para buscar a una persona hace falta nombre y apellido; no se
              puede buscar por documento. Los datos dados de baja a pedido del titular tampoco
              aparecen por esta vía. Más detalle en la{" "}
              <Link to="/privacidad" className="font-bold text-vino underline-offset-4 hover:underline">
                política de privacidad
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-bold text-carbon">Límites</h2>
            <p>
              El servicio es gratuito y tiene un límite de consultas por minuto para que el sitio
              siga andando para todos. Los datos vienen de edictos oficiales y pueden tener errores
              de carga: no reemplazan un certificado ni la consulta a la fuente. Rigen los{" "}
              <Link to="/terminos" className="font-bold text-vino underline-offset-4 hover:underline">
                términos de uso
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
