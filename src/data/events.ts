/**
 * Strumenti comuni per date e foto. I dati delle serate stanno in `site.ts`.
 * Le foto restano su Google Drive: abbiamo solo gli ID dei file e Drive le
 * ridimensiona al volo.
 */
export const driveImage = (id: string, width: number) => `https://lh3.googleusercontent.com/d/${id}=w${width}`

/** Scarica subito l'originale, senza passare dalla pagina di Drive */
export const driveDownload = (id: string) => `https://drive.usercontent.google.com/download?id=${id}&export=download`

export const driveFolderUrl = (id: string) => `https://drive.google.com/drive/folders/${id}`

/** Dal link di una cartella Drive (o dall'ID nudo) all'ID; null se non lo riconosce */
export function parseDriveFolder(text: string): string | null {
  const t = text.trim()
  if (!t) return null
  const m = t.match(/folders\/([A-Za-z0-9_-]{10,})/) ?? t.match(/[?&]id=([A-Za-z0-9_-]{10,})/)
  if (m) return m[1]
  return /^[A-Za-z0-9_-]{10,}$/.test(t) ? t : null
}

const toDate = (iso: string) => new Date(iso + 'T12:00:00')
const pad = (n: number) => String(n).padStart(2, '0')

/** Oggi come "YYYY-MM-DD", ora locale */
export const todayIso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** "26.11.26" */
export const shortDate = (iso: string) => {
  const d = toDate(iso)
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`
}

const longFmt = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
/** "giovedì 26 novembre 2026" */
export const longDate = (iso: string) => longFmt.format(toDate(iso))

const dayMonthFmt = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long' })
/** "26 novembre" */
export const dayMonth = (iso: string) => dayMonthFmt.format(toDate(iso))

/** n foto distribuite lungo tutta la serata */
export const spread = (photos: string[], n: number) =>
  Array.from({ length: n }, (_, i) => photos[Math.floor(((i + 0.5) / n) * photos.length)]).filter(Boolean)

/** "Qubò Bubble!" → "qubo-bubble" */
export const slugify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
