import { Link } from "react-router-dom";
import { EMAIL_BAJA_DATOS } from "../lib/constantes";

const enlace = "font-bold text-vino underline-offset-4 hover:underline";

export default function Privacidad() {
  return (
    <main className="bg-humo px-6 pt-32 pb-20">
      <div className="mx-auto max-w-3xl rounded-3xl bg-white p-10 md:p-14">
        <h1 className="text-4xl font-bold">Privacidad</h1>
        <p className="mt-2 text-sm text-carbon/50">Última actualización: 18 de diciembre de 2026.</p>

        <div className="mt-10 space-y-8 leading-relaxed text-carbon/80">
          <section>
            <h2 className="mb-2 text-xl font-bold text-carbon">Qué datos manejamos</h2>
            <p>Distinguimos tres tipos de datos, con tratamiento distinto:</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong>Datos de sociedades y personas físicas</strong>: nombre, CUIT/DNI,
                domicilio y participaciones societarias publicadas por el Boletín Oficial de
                Mendoza. Son datos ya públicos por su propia naturaleza — el Boletín los publicó
                primero, nosotros los estructuramos.
              </li>
              <li>
                <strong>Datos de tu cuenta</strong>, si te registrás:
                <ul className="mt-2 list-[circle] space-y-1 pl-5">
                  <li>tu nombre, tu mail y la fecha de alta (la contraseña se guarda hasheada, nunca en texto plano);</li>
                  <li>las alertas que programás;</li>
                  <li>
                    <strong>tu historial de búsquedas y descargas</strong>: qué buscaste (el texto,
                    el tipo de búsqueda y cuántos resultados dio) y qué ficha o informe descargaste,
                    con fecha y hora, asociado a tu cuenta;
                  </li>
                  <li>
                    tus sesiones abiertas (cuándo se abrieron y cuándo vencen; no guardamos IP, lugar
                    ni dispositivo).
                  </li>
                </ul>
              </li>
              <li>
                <strong>Mails de nuestras listas</strong>: si dejás tu mail para el Índice mensual
                o para una lista de espera (Radar de sociedades nuevas, Autoridades vigentes),
                guardamos el mail, la lista y la fecha. No hace falta tener cuenta.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-bold text-carbon">Para qué usamos cada dato</h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Los datos de sociedades y personas, para el propósito del sitio: búsqueda, fichas,
                red de vínculos e informes.
              </li>
              <li>Tu mail de cuenta, para el login y para mandarte los avisos de tus alertas.</li>
              <li>
                Tu historial de búsquedas y descargas, para entender qué se usa del sitio y qué
                falta. Lo ve el equipo de INGcome, también por usuario, y lo ves vos en{" "}
                <Link to="/cuenta" className={enlace}>
                  Mi cuenta
                </Link>
                .
              </li>
              <li>Los mails de las listas, solo para mandarte lo que pediste.</li>
            </ul>
            <p className="mt-3">No vendemos ni compartimos tu mail ni tu historial con terceros.</p>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-bold text-carbon">Estadísticas de uso anónimas</h2>
            <p>
              Además del historial de las cuentas, anotamos qué se busca y qué se descarga en
              forma anónima, también para quien no tiene cuenta: el texto buscado (por ejemplo, el
              nombre de una sociedad), cuántos resultados dio, y qué ficha o informe se descargó.
              En este registro <strong>no anotamos quién lo hace</strong>: no guardamos usuario,
              dirección IP ni navegador, la hora se redondea a la hora en punto y no se puede
              vincular con una cuenta. Si buscás por CUIT solo anotamos si es de una persona o de
              una empresa, no el número, y descartamos los textos que parecen un DNI o un CUIT.
              Estos registros los ve únicamente el equipo de INGcome, se usan en forma agregada y
              se borran a los 12 meses.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-bold text-carbon">Consultas desde asistentes de IA</h2>
            <p>
              Ofrecemos un{" "}
              <Link to="/ia" className={enlace}>
                acceso para asistentes de IA
              </Link>{" "}
              (un servidor MCP) que permite a herramientas como Claude o ChatGPT consultar la base.
              Por esa vía se comparte menos que en el sitio: de las personas físicas solo el nombre
              y las sociedades en las que figuran con su rol, nunca DNI, CUIT, fecha de nacimiento
              ni domicilio, y para buscar a una persona se necesita su nombre y apellido (no se
              puede buscar por documento). Los datos dados de baja a pedido del titular (ver más
              abajo) tampoco aparecen por esta vía.
            </p>
            <p className="mt-3">
              Tené en cuenta que lo que el asistente recibe queda en la conversación, bajo la
              política de privacidad de la empresa que lo provee (Anthropic, OpenAI u otra), que
              no depende de nosotros.
            </p>
            <p className="mt-3">
              De estas consultas anotamos solo qué herramienta se usó, cuántos resultados dio,
              cuánto tardó y el tipo de asistente, con la hora redondeada.{" "}
              <strong>No anotamos qué se buscó</strong> (por ejemplo, el nombre de una persona) ni
              la dirección IP. Se borran a los 12 meses.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-bold text-carbon">Sesión, cookies y Google Analytics</h2>
            <p>
              Usamos dos cookies técnicas para mantener tu sesión iniciada (un token de acceso
              corto y uno de renovación).
            </p>
            <p className="mt-3">
              Para medir las visitas en forma agregada (qué páginas se ven, de dónde llegan)
              usamos Google Analytics, que guarda sus propias cookies con un identificador
              aleatorio de tu navegador. No le mandamos tu nombre, tu mail ni tu usuario, y
              tenemos desactivadas las funciones de publicidad y remarketing. Esos datos los trata
              Google según su{" "}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noreferrer"
                className={enlace}
              >
                política de privacidad
              </a>
              . Podés bloquearlas desde la configuración de tu navegador sin que el sitio deje de
              funcionar.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-bold text-carbon">Tus derechos sobre tu cuenta</h2>
            <p>
              Desde{" "}
              <Link to="/cuenta" className={enlace}>
                Mi cuenta
              </Link>{" "}
              podés, en cualquier momento y sin escribirnos:
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>ver y corregir tu nombre;</li>
              <li>ver tu historial de búsquedas y descargas, y borrarlo;</li>
              <li>darte de alta o de baja de cada lista de mails;</li>
              <li>descargar en un archivo todo lo que guardamos asociado a tu cuenta;</li>
              <li>
                eliminar tu cuenta: se borran en el momento tu cuenta, tus alertas, tu historial y
                tus suscripciones a nuestros mails.
              </li>
            </ul>
            <p className="mt-3">
              Cada mail de una lista trae un link para darte de baja, aunque no tengas cuenta. De
              las cuentas eliminadas guardamos solo un registro anónimo para estadística (la fecha,
              cuántos días duró la cuenta, cuántas alertas tenía y el motivo, si lo elegiste), sin
              nombre, mail ni ningún dato que te identifique.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-bold text-carbon">
              Tus derechos sobre datos personales publicados
            </h2>
            <p>
              Conforme a la Ley 25.326 de Protección de Datos Personales, si tu nombre o el de tu
              sociedad aparece en el sitio, tenés derecho a acceder, rectificar, actualizar o pedir
              la supresión de esa información. Podés ejercerlo escribiendo a{" "}
              <a href={`mailto:${EMAIL_BAJA_DATOS}`} className="font-bold text-vino underline underline-offset-4">
                {EMAIL_BAJA_DATOS}
              </a>
              . Respondemos y damos de baja el dato de nuestra base en un plazo razonable — el dato
              original publicado por el Boletín Oficial no depende de nosotros y sigue existiendo
              en esa fuente.
            </p>
            <p className="mt-3 text-sm text-carbon/50">
              La Agencia de Acceso a la Información Pública (AAIP) es la autoridad de control en
              materia de protección de datos personales y el organismo ante el cual podés
              presentar una queja si considerás que no dimos curso a tu pedido.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-bold text-carbon">Cuánto tiempo guardamos los datos</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Los datos de tu cuenta, tus alertas y tu historial, mientras la cuenta exista o
                hasta que los borres desde Mi cuenta.
              </li>
              <li>Los mails de las listas, hasta que te des de baja.</li>
              <li>Las estadísticas anónimas y las de los asistentes de IA, 12 meses.</li>
              <li>
                Los datos de sociedades y personas se actualizan siguiendo al Boletín Oficial
                (altas, bajas y modificaciones societarias).
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-bold text-carbon">Contacto</h2>
            <p>
              Cualquier consulta sobre esta política:{" "}
              <a href={`mailto:${EMAIL_BAJA_DATOS}`} className="font-bold text-vino underline underline-offset-4">
                {EMAIL_BAJA_DATOS}
              </a>
              . Ver también{" "}
              <Link to="/terminos" className={enlace}>
                Términos de uso
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
