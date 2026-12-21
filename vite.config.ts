import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Elenco delle foto di una cartella Drive pubblica (stesso metodo di
 * scripts/fetch-photos.mjs). Il browser non può chiederlo direttamente a Drive,
 * quindi lo fa il server. Sul VPS lo farà l'API.
 */
async function listDriveFolder(id: string): Promise<string[]> {
  const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${id}`)
  if (!res.ok) throw new Error(`Drive ha risposto ${res.status}: la cartella è condivisa con chiunque abbia il link?`)
  const html = await res.text()
  const ids = [...html.matchAll(/id="entry-([A-Za-z0-9_-]+)"/g)].map((m) => m[1])
  const names = [...html.matchAll(/flip-entry-title">([^<]*)/g)].map((m) => m[1])
  return ids
    .map((fid, i) => ({ id: fid, name: names[i] ?? '' }))
    .filter((f) => /\.(jpe?g|png|webp|heic)$/i.test(f.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map((f) => f.id)
}

/** Solo sul server di test: GET /api/drive-folder?id=ID_CARTELLA */
const driveFolder = (): Plugin => ({
  name: 'mirage-drive-folder',
  configureServer(server) {
    server.middlewares.use('/api/drive-folder', async (req, res) => {
      const id = new URL(req.url ?? '', 'http://x').searchParams.get('id') ?? ''
      const send = (status: number, body: object) => {
        res.statusCode = status
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(body))
      }
      if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) return send(400, { error: 'ID della cartella non valido.' })
      try {
        const photos = await listDriveFolder(id)
        if (!photos.length) return send(422, { error: 'Nessuna foto trovata: la cartella è vuota o non è condivisa con chiunque abbia il link.' })
        send(200, { photos })
      } catch (err) {
        send(502, { error: (err as Error).message })
      }
    })
  },
})

export default defineConfig({
  // su GitHub Pages il sito sta in una sottocartella: la passa .github/workflows/pages.yml
  base: process.env.BASE_PATH || '/',
  plugins: [react(), driveFolder()],
  server: { port: 5183 },
})
