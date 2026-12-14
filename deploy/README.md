# Deploy a Oracle Cloud

## Cómo funciona

`git push`/merge a `main` dispara [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml):

1. **checks** — `tsc` de backend y frontend. Si no compila, no sigue.
2. **build-and-push** — arma la imagen con el [`Dockerfile`](../Dockerfile) raíz y la sube a GitHub Container Registry como `:latest` y `:<sha del commit>`.
3. **deploy** — se conecta por SSH al servidor, hace `docker compose pull` + corre las migraciones + `docker compose up -d`, y espera a que el healthcheck del contenedor pase. Si algo falla, el workflow queda en rojo y el servidor sigue corriendo la versión anterior (no se toca nada hasta que `up -d` se ejecuta con éxito).

## Secrets que hay que cargar en GitHub

`Settings → Secrets and variables → Actions` del repo:

| Nombre | Qué es |
|---|---|
| `ORACLE_HOST` | IP pública de la instancia |
| `ORACLE_SSH_USER` | usuario SSH (ej. `ubuntu`) |
| `ORACLE_SSH_KEY` | clave privada del par que uses **solo** para deploys (no tu clave personal) |
| `ORACLE_SSH_PORT` | opcional, default `22` |

Variable (no secreta, `Variables` en esa misma sección): `VITE_GA_ID` si querés Google Analytics en prod.

`GITHUB_TOKEN` no hace falta cargarlo: lo provee GitHub automáticamente en cada run, con permiso de push/pull a ghcr.io ya habilitado por el `permissions:` del job.

## Setup único del servidor (antes del primer deploy)

```bash
# 1. Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# cerrar sesión y volver a entrar para que el grupo tome efecto

# 2. Directorio de la app
mkdir -p ~/app/deploy
cd ~/app
```

Copiar a `~/app/` (por `scp` o pegando el contenido):
- [`docker-compose.prod.yml`](../docker-compose.prod.yml) del repo, tal cual.
- [`deploy/Caddyfile`](Caddyfile), con el dominio real reemplazado.
- Un `.env` armado a partir de [`.env.production.example`](../.env.production.example), con contraseñas generadas (`openssl rand -base64 32`) — **este archivo nunca va al repo**.

```bash
# 3. Firewall — abrir 80/443 en dos capas (típico gotcha de OCI):
#    a) Security List / NSG de la VCN, desde la consola de Oracle Cloud.
#    b) iptables del propio SO:
sudo iptables -I INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save   # o el equivalente de tu imagen

# 4. Primer arranque manual (valida que todo esté bien antes de dejarlo en manos de CI)
cd ~/app
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml run --rm app npm run migrate --workspace db
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml ps
```

A partir de acá, cada merge a `main` redeploya solo.

## Reinicio semanal preventivo de la VM

[`deploy/reboot-semanal.service`](reboot-semanal.service) + [`deploy/reboot-semanal.timer`](reboot-semanal.timer): reinician la VM entera todos los sábados a las 5am hora Mendoza (08:00 UTC). Instalado el 12/08/2026 tras un incidente donde el servidor (Oracle Cloud E2.1.Micro, 956Mi RAM) quedó totalmente inalcanzable después de 22 días sin reiniciar — la sospecha es fragmentación de memoria acumulada, que hizo que un paso del job diario (repo `job-diario-boletin-oficial`) que venía terminando en 15s empezara a colgarse hasta tumbar todo el host, sin que cambiara el código ni el tamaño del archivo que procesaba. Es una mitigación de infra, no arregla la causa de fondo — complementa (no reemplaza) el fix de código ya aplicado en ese paso puntual.

Instalación (ya hecha en el servidor actual, dejar acá para reprovisioning):

```bash
scp deploy/reboot-semanal.service deploy/reboot-semanal.timer usuario@servidor:/tmp/
ssh usuario@servidor '
  sudo mv /tmp/reboot-semanal.service /tmp/reboot-semanal.timer /etc/systemd/system/
  sudo systemctl daemon-reload
  sudo systemctl enable --now reboot-semanal.timer
'
```

Verificar: `systemctl list-timers reboot-semanal.timer`.

## Backup de Postgres

[`deploy/backup-postgres.sh`](backup-postgres.sh) + [`.service`](backup-postgres.service) + [`.timer`](backup-postgres.timer) + [`backup-postgres-alerta.service`](backup-postgres-alerta.service). Instalado el 14/12/2026.

- **Cuándo:** todos los días a las 06:30 UTC (03:30 Mendoza). `Persistent=true`: si la VM estaba apagada, corre al volver.
- **Qué:** `pg_dump -Fc` de `boletin_sociedades` (~6,7 MB, tarda ~7 s) + `pg_dumpall --globals-only` (roles y grants), en `/var/backups/postgres/` (solo root). Verifica tamaño mínimo y que `pg_restore --list` lea el archivo antes de darlo por bueno.
- **Retención:** 14 días (`DIAS_RETENCION`).
- **Si falla:** `OnFailure=` manda un mail con las credenciales de Resend de `/opt/job-diario/.env`.
- **Fuera de la VM (opcional):** si `/etc/backup-postgres.env` define `OFFSITE_PAR_URL` (Pre-Authenticated Request con escritura sobre un bucket de OCI Object Storage, terminada en `/o/`), sube también los dos archivos ahí. Sin eso, los backups viven en el mismo disco que la base: sirven contra un borrado o una migración mala, no contra perder la VM.
  Configurado el 14/12/2026: bucket privado `backups-boletin` (región sa-santiago-1), PAR de solo escritura `subida-backups-servidor` (el servidor no puede listar, leer ni borrar), y lifecycle rule `borrar-backups-60-dias` que borra los objetos de más de 60 días. Para bajar un backup de ahí: consola de OCI → Object Storage → `backups-boletin` → Download.

Instalación (ya hecha en el servidor actual):

```bash
scp deploy/backup-postgres.sh deploy/backup-postgres*.service deploy/backup-postgres.timer usuario@servidor:/tmp/
ssh usuario@servidor '
  sudo install -m 755 /tmp/backup-postgres.sh /usr/local/bin/backup-postgres.sh
  sudo install -m 644 /tmp/backup-postgres*.service /tmp/backup-postgres.timer /etc/systemd/system/
  sudo systemctl daemon-reload
  sudo systemctl enable --now backup-postgres.timer
'
```

Correr uno a mano: `sudo systemctl start backup-postgres.service`. Ver resultado: `journalctl -u backup-postgres.service -n 20`.

Restaurar (primero en una base aparte para revisar):

```bash
sudo docker exec app-postgres-1 sh -c 'createdb -U "$POSTGRES_USER" restaurada'
sudo cat /var/backups/postgres/boletin_sociedades_<fecha>.dump \
  | sudo docker exec -i app-postgres-1 sh -c 'pg_restore -U "$POSTGRES_USER" -d restaurada --no-owner'
```

Para pisar la base real: frenar la app (`docker compose -f docker-compose.prod.yml stop app`), `pg_restore --clean --if-exists -d boletin_sociedades`, y volver a levantarla. Si se perdió el cluster entero, restaurar antes `globals_<fecha>.sql` con `psql` para recrear los roles.

## Rollback manual

Las imágenes quedan taggeadas por SHA en ghcr.io. Para volver a una versión anterior:

```bash
cd ~/app
export APP_IMAGE=ghcr.io/augusto539/web-boletin-oficial:<sha-anterior>
docker compose -f docker-compose.prod.yml up -d
```
