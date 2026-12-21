import gallery from './gallery.json'

/**
 * Le foto restano su Google Drive: qui abbiamo solo gli ID dei file
 * (generati da `npm run photos`). Drive le ridimensiona al volo.
 */
export const driveImage = (id: string, width: number) => `https://lh3.googleusercontent.com/d/${id}=w${width}`

export type PastEvent = {
  slug: string
  /** Nome della serata, es. "Mirage x Bubble" */
  name: string
  venue: string
  /** Data in formato YYYY-MM-DD */
  date: string
  /** Indice (da 0) della foto usata come copertina */
  cover?: number
}

/** Eventi passati, dal più recente. Lo slug deve corrispondere a una chiave di FOLDERS in scripts/fetch-photos.mjs */
const EVENTS: PastEvent[] = [
  { slug: '2026-11-26-qubo-bubble-lemonade', name: 'Mirage x Bubble x Lemonade', venue: 'Qubò', date: '2026-11-26', cover: 82 },
  { slug: '2026-11-06-corten', name: 'Mirage', venue: 'Corten', date: '2026-11-06', cover: 34 },
  { slug: '2026-10-22-qubo-bubble', name: 'Mirage x Bubble', venue: 'Qubò', date: '2026-10-22' },
  { slug: '2026-06-19-chiosco-in-contri', name: 'Mirage', venue: 'Chiosco In Contri', date: '2026-06-19' },
  { slug: '2026-05-29-chiosco-in-contri', name: 'Mirage', venue: 'Chiosco In Contri', date: '2026-05-29', cover: 62 },
  { slug: '2026-05-15-chiosco-in-contri', name: 'Mirage', venue: 'Chiosco In Contri', date: '2026-05-15' },
]

const galleryBySlug = gallery as Record<string, { folder: string; photos: string[] }>

export const pastEvents = EVENTS.map((e) => {
  const entry = galleryBySlug[e.slug]
  const photos = entry?.photos ?? []
  return {
    ...e,
    photos,
    coverId: photos[e.cover ?? 0] as string | undefined,
    driveUrl: entry ? `https://drive.google.com/drive/folders/${entry.folder}` : undefined,
  }
})

export type PastEventWithPhotos = (typeof pastEvents)[number]

export const findEvent = (slug: string | undefined) => pastEvents.find((e) => e.slug === slug)

const toDate = (iso: string) => new Date(iso + 'T12:00:00')
const pad = (n: number) => String(n).padStart(2, '0')

/** "26.11.26" */
export const shortDate = (iso: string) => {
  const d = toDate(iso)
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`
}

const longFmt = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
/** "giovedì 26 novembre 2026" */
export const longDate = (iso: string) => longFmt.format(toDate(iso))

/** Una foto precisa di una serata; se l'indice non esiste ripiega sulla copertina. */
export const pick = (slug: string, index: number): string => {
  const photos = findEvent(slug)?.photos ?? []
  return photos[index] ?? photos[0] ?? ''
}

/** n foto distribuite lungo tutta la serata */
export const spread = (event: PastEventWithPhotos, n: number) =>
  Array.from({ length: n }, (_, i) => event.photos[Math.floor(((i + 0.5) / n) * event.photos.length)]).filter(Boolean)

export const totalPhotos = pastEvents.reduce((n, e) => n + e.photos.length, 0)

/** Location in ordine di ultima serata, ognuna con le sue date */
export const venues = [...new Set(pastEvents.map((e) => e.venue))].map((name) => ({
  name,
  events: pastEvents.filter((e) => e.venue === name),
}))

const dayMonthFmt = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long' })
/** "26 novembre" */
export const dayMonth = (iso: string) => dayMonthFmt.format(toDate(iso))
