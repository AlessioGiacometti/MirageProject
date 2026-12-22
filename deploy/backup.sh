#!/bin/bash
# Copia notturna del database di Mirage (cron, ore 4:15). Tiene 14 giorni.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
dest="$HOME/backup/mirage-sito"
name="sito-$(date +%F_%H%M).db"
mkdir -p "$dest"
trap 'docker compose exec -T api rm -f /dati/copia.db </dev/null' EXIT
docker compose exec -T api rm -f /dati/copia.db </dev/null
docker compose exec -T api node --disable-warning=ExperimentalWarning /app/index.mjs backup /dati/copia.db </dev/null
docker compose cp api:/dati/copia.db "$dest/$name.parte"
[ -s "$dest/$name.parte" ]
mv "$dest/$name.parte" "$dest/$name"
find "$dest" -name 'sito-*.db' -mtime +14 -delete
echo "$(date '+%F %T') $name"
