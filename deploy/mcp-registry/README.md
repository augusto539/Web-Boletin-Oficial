# Publicar el servidor MCP (registro oficial y directorios)

Todo esto se hace **después** de que `https://ingcome.com.ar/mcp` esté en
producción y probado desde Claude y ChatGPT reales. Ver también
`docs/plan_servidor_mcp.md` §7.

## 1. Registro oficial de MCP (registry.modelcontextprotocol.io)

El registro es un catálogo abierto que leen otros directorios y clientes.
`server.json` (en esta carpeta) ya está armado y validado contra el esquema
`2025-12-11`. El nombre `ar.com.ingcome/sociedades-mendoza` es el dominio al
revés, así que hay que probar que el dominio es nuestro, por HTTP: el
registro lee `https://ingcome.com.ar/.well-known/mcp-registry-auth`, que sirve
la variable de entorno `MCP_REGISTRY_AUTH` (ver `backend/src/mcp.ts`).

### 1.1 Generar el par de claves (una sola vez, en tu Mac)

El `openssl` que trae macOS (LibreSSL) no genera Ed25519; hace falta el de
Homebrew:

```bash
brew install openssl@3 mcp-publisher
OPENSSL=/opt/homebrew/opt/openssl@3/bin/openssl
mkdir -p ~/.mcp-registry && cd ~/.mcp-registry
$OPENSSL genpkey -algorithm Ed25519 -out key.pem
chmod 600 key.pem
PUBLIC_KEY="$($OPENSSL pkey -in key.pem -pubout -outform DER | tail -c 32 | base64)"
echo "v=MCPv1; k=ed25519; p=${PUBLIC_KEY}"
```

`key.pem` es la clave **privada**: queda en tu Mac (`~/.mcp-registry`),
nunca en el repo ni en el servidor. La línea que imprime el último comando
es la pública.

### 1.2 Publicar la clave pública en el sitio

Ojo: el deploy de GitHub Actions **no copia** `docker-compose.prod.yml` al
servidor (solo baja la imagen nueva). Si la copia del servidor no tiene la
línea `MCP_REGISTRY_AUTH: ${MCP_REGISTRY_AUTH:-}` en `environment:` del
servicio `app`, hay que agregarla a mano (o copiar el archivo del repo, que ya
la tiene); si no, la variable del `.env` nunca llega al contenedor.

En el `.env` de producción (`/home/ubuntu/app/.env`, el que lee
`docker-compose.prod.yml`), agregar la línea impresa, entre comillas:

```
MCP_REGISTRY_AUTH="v=MCPv1; k=ed25519; p=<la clave pública>"
```

Recrear el contenedor con la misma imagen que está corriendo (el servidor no
tiene `:latest` local ni sesión en ghcr.io fuera del deploy, así que un `up`
a secas falla):

```bash
APP_IMAGE=$(docker inspect -f '{{.Config.Image}}' app-app-1) \
  docker compose -f docker-compose.prod.yml up -d --pull never --wait app
```

y comprobar (tiene que dar 200 y la línea):

```bash
curl -sS -w '\n%{http_code}\n' -A 'mcp-registry/1.0' https://ingcome.com.ar/.well-known/mcp-registry-auth
```

### 1.3 Login y publicación

```bash
cd ~/.mcp-registry
PRIVATE_KEY="$($OPENSSL pkey -in key.pem -noout -text | grep -A3 "priv:" | tail -n +2 | tr -d ' :\n')"
mcp-publisher login http --domain ingcome.com.ar --private-key "${PRIVATE_KEY}"
cd "<repo>/deploy/mcp-registry"
mcp-publisher validate
mcp-publisher publish
```

Para cada versión nueva (cambian las herramientas): subir `version` en
`server.json` y en `crearServidor()` de `mcp.ts`, y volver a `publish`.

## 2. Directorio de conectores de Anthropic (Claude)

Se postula desde https://claude.ai/directory/manage → *Submit new* → *MCP
connector* (hace falta un plan pago de Claude). No pide verificación de
dominio. Requisitos que ya cumple el servidor: HTTPS remoto, cada
herramienta con `title` y `readOnlyHint`, sin autenticación porque son datos
públicos, errores con mensaje claro. Antes de postular: probar cada
herramienta como conector personalizado en Claude.

Textos para el formulario:

- **Nombre** (máx. 100): INGcome — Sociedades de Mendoza
- **Una línea** (máx. 200): Buscá sociedades comerciales de Mendoza
  (Argentina) publicadas en el Boletín Oficial: socios, autoridades, actos,
  vínculos y estadísticas, con link a cada ficha.
- **Descripción** (máx. 2.000): INGcome estructura los edictos societarios
  del Boletín Oficial de la provincia de Mendoza desde 2017. Con este
  conector, Claude puede buscar sociedades por nombre o CUIT, ver su ficha
  (tipo, capital, domicilio legal, objeto, socios y autoridades, últimos
  actos), encontrar sociedades con el mismo domicilio o vinculadas por socios
  en común, listar las constituciones recientes y consultar estadísticas por
  año, departamento, tipo y actividad. También responde en qué sociedades
  figura una persona a partir de su nombre y apellido, sin exponer datos
  personales (ni DNI, ni CUIT, ni domicilio). Es de solo lectura, gratuito y
  no requiere cuenta. Cada respuesta incluye el link a la ficha en
  ingcome.com.ar, con el historial completo y el edicto original.
- **Categorías**: datos e investigación / negocios / legal (las que ofrezca
  el formulario que más se parezcan).
- **Documentación**: https://ingcome.com.ar/ia
- **Política de privacidad**: https://ingcome.com.ar/privacidad
- **Contacto de soporte**: privacidad@ingcome.com.ar (o el que corresponda)
- **Ícono**: https://ingcome.com.ar/favicon.svg (puede pedir PNG: exportar
  el imagotipo de `frontend/public/brand`)
- **Slug** (permanente): `ingcome`
- **Casos de uso**: due diligence rápida de una empresa antes de contratar;
  ver quiénes son los socios y autoridades de una sociedad; detectar
  sociedades que comparten domicilio o socios; seguimiento de nuevas
  sociedades por rubro o departamento; estadísticas para notas periodísticas
  o informes sectoriales.
- **Manejo de datos**: no guardamos lo que se consulta ni la IP; solo
  herramienta, cantidad de resultados, duración y tipo de cliente, 12 meses.

## 3. ChatGPT

Por ahora los usuarios lo agregan a mano como servidor MCP personalizado
(instrucciones en `/ia`). OpenAI tiene un directorio de apps con su propio
proceso de envío y requisitos; revisarlos al momento de difundir, no están
evaluados acá.
