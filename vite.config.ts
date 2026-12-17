import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages pubblica il sito su https://alessiogiacometti.github.io/MirageProject/
// e lo prende dalla cartella docs/ del branch main.
const PAGES_BASE = '/MirageProject/'

export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  base: command === 'build' || isPreview ? PAGES_BASE : '/',
  build: {
    outDir: 'docs',
    emptyOutDir: true,
  },
}))
