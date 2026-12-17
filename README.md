# Mirage — Bring the pulse back

Sito di Mirage: home, eventi passati con le foto, prossimo evento.
React + Vite + React Router, pubblicato con GitHub Pages dalla cartella `docs/`.

## Comandi

```bash
npm install
npm run dev      # sviluppo su http://localhost:5173
npm run build    # build di produzione in docs/ (quella che va online)
npm run photos   # rilegge le cartelle Google Drive e aggiorna l'elenco foto
```

## Aggiornare i contenuti

- **Prossimo evento e social:** `src/data/nextEvent.ts`. Finché `date` è `null` il sito mostra "Data in arrivo".
- **Eventi passati:** `src/data/events.ts` (nome, location, data, foto di copertina).
- **Foto:** restano su Google Drive. Per una nuova serata aggiungi la cartella (condivisa con "chiunque abbia il link")
  in `scripts/fetch-photos.mjs`, lancia `npm run photos` e aggiungi l'evento in `src/data/events.ts`.

## Pubblicare

1. `npm run build`
2. commit e push su `main`, compresa la cartella `docs/`

GitHub Pages è impostato su *Deploy from a branch*, `main`, `/docs`.
