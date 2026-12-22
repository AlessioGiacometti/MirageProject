# Mirage sul VPS

Due container: `web` (Caddy, i file del sito) e `api` (Node, iscrizioni e login).
Il database è un file SQLite nel volume `mirage_dati`. Kairos non c'entra.

In `~/mirage` sul server stanno:

| Cosa | Da dove |
|---|---|
| `dist/` | `npm run build` |
| `api/index.js` | `npm run build:server` (cartella `dist-server/`) |
| `Dockerfile`, `docker-compose.yml`, `Caddyfile`, `backup.sh` | questa cartella |
| `.env` | si crea sul server, mai su GitHub |

## Password

Si scelgono sul server; nel file `.env` finiscono solo le impronte:

```bash
cd ~/mirage && docker build -t mirage-api .
docker run --rm -it -u "$(id -u):$(id -g)" -v "$PWD:/out" mirage-api node /app/index.mjs password /out/.env
docker compose up -d
```

Rifarlo cambia entrambe le password e fa uscire chi era dentro.

## Backup

Una riga in `crontab -e`:

    15 4 * * * /bin/bash $HOME/mirage/backup.sh >> $HOME/backup/mirage-sito.log 2>&1

Le copie stanno in `~/backup/mirage-sito` per 14 giorni: chi viene eliminato dalle liste
sparisce anche da lì dopo quel tempo. Per ripristinare:

```bash
cd ~/mirage && docker compose stop api
docker compose run --rm -T --entrypoint sh api -c 'rm -f /dati/mirage.db*; cat > /dati/mirage.db' < ~/backup/mirage-sito/NOME.db
docker compose start api
```

## Prima di aprire le iscrizioni al pubblico

- completare `src/data/privacy.ts` (titolare, indirizzo, email, hosting, data): finché manca
  qualcosa la pagina /privacy si dichiara bozza. Far controllare il testo
- durata dei dati: 6 mesi dalla serata, poi l'API li cancella da sola (`KEEP_MONTHS` in `server/db.ts`).
  Gli Excel scaricati vanno cancellati a mano
- serata vera al posto di quella di prova. Il primo avvio copia nel database `src/data/defaults.ts`
  (serata di prova, iscrizioni chiuse): poi si cambia solo da /admin/contenuti

## Zip delle foto

`/api/events/<serata>/foto.zip` prende gli originali da Drive e li spedisce man mano: sul server non resta nulla.
Al massimo 10 scaricamenti insieme (`MAX_ZIPS` in `server/api.ts`): ogni zip pesa 130-310 MB.
