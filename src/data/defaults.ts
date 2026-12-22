import gallery from './gallery.json'
import { spread } from './events'
import type { SiteContent, SiteEvent, TablePick } from './site'

/**
 * Contenuti di partenza: quelli scritti a mano prima dell'area riservata.
 * Riempiono il database la prima volta che parte; poi comanda il database e
 * cambiarli qui non cambia il sito. Si vedono anche dove il server non c'è.
 * Le foto (gallery.json) le aggiorna `npm run photos`.
 */
const photos = gallery as Record<string, { folder: string; photos: string[] }>

const past = (slug: string, name: string, venueId: string, date: string, cover = 0): SiteEvent => ({
  slug,
  name,
  date,
  doors: '',
  ends: '',
  venueId,
  lineup: [],
  driveFolder: photos[slug]?.folder ?? '',
  photos: photos[slug]?.photos ?? [],
  coverId: photos[slug]?.photos[cover] ?? '',
  ticketUrl: '',
  info: '',
  published: true,
  signupOpen: false,
  signupUntil: '',
})

const EVENTS: SiteEvent[] = [
  // ⚠ EVENTO FITTIZIO, solo per provare la pagina e il form. Sostituire con quello vero.
  {
    slug: '2027-01-22-qubo',
    name: 'Mirage',
    date: '2027-01-22',
    doors: '22:30',
    ends: '',
    venueId: 'qubo',
    lineup: [{ name: 'DJ di prova', time: '' }, { name: 'Ospite da annunciare', time: '' }],
    driveFolder: '',
    photos: [],
    coverId: '',
    ticketUrl: '',
    info: 'Evento di prova: dati non reali.',
    published: true,
    // chiuse: un database nuovo non deve raccogliere iscrizioni a una serata finta
    signupOpen: false,
    signupUntil: '',
  },
  past('2026-11-26-qubo-bubble-lemonade', 'Mirage x Bubble x Lemonade', 'qubo', '2026-11-26', 82),
  past('2026-11-06-corten', 'Mirage', 'corten', '2026-11-06', 34),
  past('2026-10-22-qubo-bubble', 'Mirage x Bubble', 'qubo', '2026-10-22'),
  past('2026-06-19-chiosco-in-contri', 'Mirage', 'chiosco-in-contri', '2026-06-19'),
  past('2026-05-29-chiosco-in-contri', 'Mirage', 'chiosco-in-contri', '2026-05-29', 62),
  past('2026-05-15-chiosco-in-contri', 'Mirage', 'chiosco-in-contri', '2026-05-15'),
]

/** Una foto precisa di una serata, per numero */
const pick = (slug: string, i: number) => photos[slug]?.photos[i] ?? ''

// foto sparse sul tavolo: posizione, larghezza e rotazione pensate a mano
const TABLE: TablePick[] = [
  { photoId: pick('2026-11-26-qubo-bubble-lemonade', 41), x: 4, y: 2, w: 23, r: -4 },
  { photoId: pick('2026-11-06-corten', 94), x: 36, y: 8, w: 19, r: 3 },
  { photoId: pick('2026-10-22-qubo-bubble', 64), x: 66, y: 0, w: 25, r: -2 },
  { photoId: pick('2026-06-19-chiosco-in-contri', 48), x: 13, y: 52, w: 20, r: 5 },
  { photoId: pick('2026-05-29-chiosco-in-contri', 62), x: 41, y: 46, w: 24, r: -3 },
  { photoId: pick('2026-05-15-chiosco-in-contri', 14), x: 73, y: 53, w: 19, r: 4 },
]

// linea del tempo: 3 foto per serata, sparse lungo la serata, senza quelle coricate
const SIDEWAYS = new Set(['1Y2MhZZjvjsxAN9Ua_DxUF-CixlaHZu56'])
const TIMELINE = Object.fromEntries(
  EVENTS.filter((e) => e.photos.length).map((e) => [e.slug, spread(e.photos.filter((id) => !SIDEWAYS.has(id)), 3)]),
)

export const DEFAULT_SITE: SiteContent = {
  venues: [
    { id: 'qubo', name: 'Qubò', address: '', city: '', mapsUrl: '' },
    { id: 'corten', name: 'Corten', address: '', city: '', mapsUrl: '' },
    { id: 'chiosco-in-contri', name: 'Chiosco In Contri', address: '', city: '', mapsUrl: '' },
  ],
  events: EVENTS,
  home: {
    hero: pick('2026-10-22-qubo-bubble', 0),
    nextPhoto: pick('2026-11-26-qubo-bubble-lemonade', 82),
    table: TABLE,
    timeline: TIMELINE,
  },
  settings: {
    instagram: '',
    tiktok: '',
    email: '',
    signup: { lista: true, tavolo: true, listMax: 10, guestNames: true, tableMin: 2, tableMax: 20 },
  },
}
