import type { IncomingMessage, ServerResponse } from 'node:http'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** Le stesse rotte /api del VPS, dentro il server di test (server/dev.ts) */
const api = (): Plugin => ({
  name: 'mirage-api',
  configureServer(server) {
    type Dev = { devApi: (env: Record<string, string>) => Promise<(req: IncomingMessage, res: ServerResponse) => Promise<void>> }
    const handler = server
      .ssrLoadModule('/server/dev.ts')
      .then((m) => (m as Dev).devApi(loadEnv('development', server.config.root, 'MIRAGE_')))
    // l'errore si vede alla prima richiesta, senza fermare il resto del sito
    handler.catch(() => {})
    server.middlewares.use((req, res, next) => {
      if (!req.url?.startsWith('/api/')) return next()
      handler.then((handle) => handle(req, res)).catch(next)
    })
  },
})

export default defineConfig({
  // su GitHub Pages il sito sta in una sottocartella: la passa .github/workflows/pages.yml
  base: process.env.BASE_PATH || '/',
  plugins: [react(), api()],
  server: { port: 5183 },
})
