// Legge le cartelle Google Drive pubbliche degli eventi e salva in
// src/data/gallery.json l'elenco degli ID delle foto (nessun download).
// Le immagini vengono poi mostrate direttamente da Drive.
// Uso: npm run photos  (rilancialo quando aggiungi foto o cartelle)
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const FOLDERS = {
  '2026-05-15-chiosco-in-contri': '1VEc3pJ__DyOT8EHTt5NhFPUjYUBegB9z',
  '2026-05-29-chiosco-in-contri': '1gjD1UzLBk5G1bZgSNa71RCNYUA4N3oSD',
  '2026-06-19-chiosco-in-contri': '1Achuinldpc1E5gIapqIgcxNYvyI7gfyP',
  '2026-10-22-qubo-bubble': '1IGZAjJJaR2UVprPV-UAcPMpegA-VQG-5',
  '2026-11-06-corten': '1bzwn3HOCy8ecJzOJltYc5x0pL1uqtsRn',
  '2026-11-26-qubo-bubble-lemonade': '1LXBcCNPjrabLQzTJHZVXurAlPzVTvbLz',
}

const ROOT = path.resolve(import.meta.dirname, '..')

async function listFolder(id) {
  const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${id}`)
  if (!res.ok) throw new Error(`Cartella ${id}: HTTP ${res.status} (è condivisa pubblicamente?)`)
  const html = await res.text()
  const ids = [...html.matchAll(/id="entry-([A-Za-z0-9_-]+)"/g)].map((m) => m[1])
  const names = [...html.matchAll(/flip-entry-title">([^<]*)/g)].map((m) => m[1])
  return ids
    .map((fid, i) => ({ id: fid, name: names[i] ?? '' }))
    .filter((f) => /\.(jpe?g|png|webp|heic)$/i.test(f.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map((f) => f.id)
}

const gallery = {}
for (const [slug, folder] of Object.entries(FOLDERS)) {
  gallery[slug] = { folder, photos: await listFolder(folder) }
  console.log(`${slug}: ${gallery[slug].photos.length} foto`)
}

await mkdir(path.join(ROOT, 'src', 'data'), { recursive: true })
await writeFile(path.join(ROOT, 'src', 'data', 'gallery.json'), JSON.stringify(gallery, null, 1) + '\n')
console.log('Scritto src/data/gallery.json')
