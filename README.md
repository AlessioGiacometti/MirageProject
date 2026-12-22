# Mirage

Stile ispirato a https://bam83.webflow.io/

```bash
npm install
npm run dev      # http://localhost:5183
npm run photos   # aggiorna l'elenco foto da Google Drive
npm test         # prove di iscrizioni e login
```

Contenuti: si cambiano da /admin/contenuti e stanno nel database. `src/data/defaults.ts` lo riempie solo la prima volta.
Iscrizioni e login: `server/` (password di prova in `.env.development`, database in `server/dati`).
Pubblicazione sul VPS: `deploy/LEGGIMI.md`.
Le foto restano su Google Drive: qui ci sono solo gli ID.
