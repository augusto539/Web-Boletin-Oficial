#!/bin/sh
# Backup diario de la base de producción (boletin_sociedades). Lo dispara
# backup-postgres.timer; ver deploy/README.md, sección "Backup de Postgres".
#
#   backup-postgres.sh           -> hace el backup
#   backup-postgres.sh --alerta  -> manda el mail de fallo (lo usa
#                                   backup-postgres-alerta.service vía OnFailure=)
#
# Qué guarda, en $DIR (por defecto /var/backups/postgres):
#   boletin_sociedades_<fecha>.dump  pg_dump -Fc (comprimido, se restaura con pg_restore)
#   globals_<fecha>.sql              roles y grants del cluster (pg_dumpall --globals-only)
# Retención: los últimos $DIAS_RETENCION días. Si $OFFSITE_PAR_URL está
# definida (Pre-Authenticated Request de un bucket de OCI Object Storage, con
# permiso de escritura), además sube los dos archivos ahí.
set -eu

CONTENEDOR="${CONTENEDOR:-app-postgres-1}"
DB="${DB:-boletin_sociedades}"
DIR="${DIR:-/var/backups/postgres}"
DIAS_RETENCION="${DIAS_RETENCION:-14}"
# Un dump más chico que esto es casi seguro un error (la base pesa ~118 MB y
# el dump comprimido ~15-25 MB): mejor fallar y avisar que rotar los buenos.
MIN_BYTES="${MIN_BYTES:-1000000}"

alerta() {
    if [ -z "${RESEND_API_KEY:-}" ] || [ -z "${ALERTA_EMAIL_TO:-}" ]; then
        echo "backup-postgres: RESEND_API_KEY/ALERTA_EMAIL_TO no configurados, no se manda mail." >&2
        exit 0
    fi
    FROM="${ALERTA_EMAIL_FROM:-Backup <onboarding@resend.dev>}"
    curl -fsS -X POST "https://api.resend.com/emails" \
        -H "Authorization: Bearer ${RESEND_API_KEY}" \
        -H "Content-Type: application/json" \
        -d @- <<JSON
{
  "from": "${FROM}",
  "to": ["${ALERTA_EMAIL_TO}"],
  "subject": "[Boletin Oficial] Fallo el backup diario de Postgres",
  "text": "backup-postgres.service termino en fallo. Ver: journalctl -u backup-postgres.service --since -1d"
}
JSON
    exit 0
}

[ "${1:-}" = "--alerta" ] && alerta

FECHA="$(date -u +%Y-%m-%d_%H%M)"
DUMP="$DIR/${DB}_${FECHA}.dump"
GLOBALS="$DIR/globals_${FECHA}.sql"

umask 077
mkdir -p "$DIR"

# Se escribe a .tmp y se renombra al final: un dump cortado a la mitad nunca
# queda con el nombre definitivo ni cuenta para la retención.
docker exec "$CONTENEDOR" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$1" -Fc -Z 6' _ "$DB" > "$DUMP.tmp"
docker exec "$CONTENEDOR" sh -c 'pg_dumpall -U "$POSTGRES_USER" --globals-only' > "$GLOBALS.tmp"

TAM=$(stat -c %s "$DUMP.tmp")
if [ "$TAM" -lt "$MIN_BYTES" ]; then
    echo "backup-postgres: el dump pesa $TAM bytes (< $MIN_BYTES), algo salió mal." >&2
    rm -f "$DUMP.tmp" "$GLOBALS.tmp"
    exit 1
fi
# Verifica que el archivo se pueda leer entero (índice del formato custom).
docker exec -i "$CONTENEDOR" pg_restore --list < "$DUMP.tmp" > /dev/null

mv "$DUMP.tmp" "$DUMP"
mv "$GLOBALS.tmp" "$GLOBALS"
echo "backup-postgres: OK $DUMP ($TAM bytes)"

if [ -n "${OFFSITE_PAR_URL:-}" ]; then
    for f in "$DUMP" "$GLOBALS"; do
        curl -fsS --retry 3 -T "$f" "${OFFSITE_PAR_URL%/}/$(basename "$f")"
    done
    echo "backup-postgres: subido a Object Storage"
fi

# Retención: borra solo archivos de backup completos más viejos que N días,
# y nunca deja la carpeta sin dumps (el de hoy ya existe a esta altura).
find "$DIR" -maxdepth 1 -type f \( -name "${DB}_*.dump" -o -name 'globals_*.sql' -o -name '*.tmp' \) \
    -mtime +"$DIAS_RETENCION" -print -delete
