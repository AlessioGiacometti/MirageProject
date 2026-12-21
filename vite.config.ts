import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Versione solo locale: nessuna pubblicazione configurata.
export default defineConfig({
  plugins: [react()],
  server: { port: 5183 },
})
