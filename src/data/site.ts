import { useSyncExternalStore } from 'react'
import { adminCall } from './admin'
import { call } from './api'
import { DEFAULT_SITE } from './defaults'
import { driveFolderUrl, slugify, spread, todayIso } from './events'

/**
 * Tutti i contenuti del sito che si gestiscono da /admin/contenuti.
 * Stanno nel database (server/db.ts) e arrivano dall'API.
 */

export type Venue = {
  id: string
  name: string
  address: string
  city: string
  mapsUrl: string
}

export type LineupItem = { name: string; time: string }

export type SiteEvent = {
  /** Usato nell'URL e per collegare le iscrizioni: non cambia dopo la creazione */
  slug: string
  name: string
  /** YYYY-MM-DD, null = data in arrivo */
  date: string | null
  /** "22:30", vuoto se non deciso */
  doors: string
  ends: string
  venueId: string | null
  lineup: LineupItem[]
  /** ID della cartella Google Drive con le foto */
  driveFolder: string
  /** ID delle foto, nell'ordine della cartella. Li riempie "Carica le foto" */
  photos: string[]
  /** Foto di copertina; vuoto = la prima */
  coverId: string
  ticketUrl: string
  info: string
  /** Bozza (false) o visibile sul sito */
  published: boolean
  signupOpen: boolean
  /** Chiusura iscrizioni "YYYY-MM-DDTHH:mm"; vuoto = all'apertura delle porte */
  signupUntil: string
}

/** Una foto sul tavolo della home: posizione e larghezza in % del tavolo, rotazione in gradi */
export type TablePick = { photoId: string; x: number; y: number; w: number; r: number }

export type HomeContent = {
  /** Foto grande in apertura */
  hero: string
  /** Foto della pagina Prossima serata */
  nextPhoto: string
  /** Foto sul tavolo, dalla più in basso alla più in alto (sul telefono: in quest'ordine) */
  table: TablePick[]
  /** Foto della linea del tempo per ogni serata; se una serata manca, le sceglie il sito */
  timeline: Record<string, string[]>
}

export type SignupSettings = {
  lista: boolean
  tavolo: boolean
  /** Persone in lista, chi si iscrive compreso */
  listMax: number
  /** Chiedere nome e cognome di ogni accompagnatore */
  guestNames: boolean
  tableMin: number
  tableMax: number
}

export type Settings = {
  instagram: string
  tiktok: string
  email: string
  signup: SignupSettings
}

export type SiteContent = {
  venues: Venue[]
  events: SiteEvent[]
  home: HomeContent
  settings: Settings
}

/* ---------- archivio ---------- */

/** VITE_SIGNUP=off: sito senza server (GitHub Pages). Valgono i contenuti di partenza e il form è chiuso */
const NO_SERVER = import.meta.env.VITE_SIGNUP === 'off'

// finché il server non risponde (o se non risponde) si vedono i contenuti di partenza
let current = DEFAULT_SITE
/** Versione dei contenuti aperti in Gestione contenuti; null = quelli pubblici, senza bozze: non si salvano */
let revision: number | null = null
const listeners = new Set<() => void>()
const show = (site: SiteContent) => {
  current = site
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** I contenuti attuali; il componente si aggiorna quando cambiano */
export const useSite = () => useSyncExternalStore(subscribe, () => current)

/** I contenuti che vede chiunque */
export async function loadSite(): Promise<void> {
  if (NO_SERVER) return
  const { site } = await call<{ site: SiteContent }>('GET', '/api/site')
  // nel frattempo l'admin può aver aperto quelli completi
  if (revision === null) show(site)
}

/** Zip con tutte le foto della serata, preparato dal server; null dove il server non c'è */
export const photosZip = (slug: string) => (NO_SERVER ? null : `/api/events/${slug}/foto.zip`)

/** Tutti i contenuti, bozze comprese (password admin) */
export async function loadAdminSite(): Promise<void> {
  const all = await adminCall<{ site: SiteContent; revision: number }>('GET', '/api/admin/site')
  revision = all.revision
  show(all.site)
}

/** Salva tutti i contenuti: da subito valgono per tutti. Se non riesce lancia ApiError */
export async function saveSite(next: SiteContent): Promise<void> {
  if (revision === null) throw new Error('Contenuti completi non ancora caricati')
  revision = (await adminCall<{ revision: number }>('PUT', '/api/admin/site', { site: next, revision })).revision
  show(next)
}

/** Elenco delle foto di una cartella Drive: lo chiede il server, Drive non risponde direttamente al browser */
export const fetchDrivePhotos = async (folderId: string) =>
  (await adminCall<{ photos: string[] }>('GET', `/api/admin/drive-folder?id=${encodeURIComponent(folderId)}`)).photos

/** Slug nuovo e libero: "2027-01-22-qubo" */
export function newSlug(site: SiteContent, ev: Pick<SiteEvent, 'date' | 'name'>, venueName: string) {
  const base = [ev.date ?? 'senza-data', slugify(venueName || ev.name || 'serata')].join('-')
  const taken = new Set(site.events.map((e) => e.slug))
  let slug = base
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`
  return slug
}

export const blankEvent = (): SiteEvent => ({
  slug: '',
  name: 'Mirage',
  date: null,
  doors: '22:30',
  ends: '',
  venueId: null,
  lineup: [],
  driveFolder: '',
  photos: [],
  coverId: '',
  ticketUrl: '',
  info: '',
  published: false,
  signupOpen: false,
  signupUntil: '',
})

/* ---------- come le vede il sito ---------- */

export type ShownEvent = SiteEvent & {
  venue: string
  place: Venue | null
  cover: string | undefined
  driveUrl: string | undefined
}
export type PastEvent = ShownEvent & { date: string }

export type SiteView = {
  /** Tutte, bozze comprese (per l'admin) */
  all: ShownEvent[]
  /** Pubblicate e già passate, dalla più recente */
  past: PastEvent[]
  /** Pubblicate e ancora da fare: prima quelle con la data, poi quelle "in arrivo" */
  upcoming: ShownEvent[]
  next: ShownEvent | null
  /** Location delle serate passate, in ordine di ultima serata */
  venues: { name: string; events: PastEvent[] }[]
  totalPhotos: number
  findPast: (slug: string | undefined) => PastEvent | undefined
  /** La serata passata a cui appartiene una foto */
  eventOfPhoto: (id: string) => PastEvent | undefined
}

export const isPast = (e: Pick<SiteEvent, 'date'>, today = todayIso()) => !!e.date && e.date < today

const views = new WeakMap<SiteContent, SiteView>()

export function viewOf(site: SiteContent): SiteView {
  const cached = views.get(site)
  if (cached) return cached

  const today = todayIso()
  const all: ShownEvent[] = site.events.map((e) => {
    const place = site.venues.find((v) => v.id === e.venueId) ?? null
    return {
      ...e,
      venue: place?.name ?? '',
      place,
      cover: e.photos.includes(e.coverId) ? e.coverId : e.photos[0],
      driveUrl: e.driveFolder ? driveFolderUrl(e.driveFolder) : undefined,
    }
  })
  const past = all
    .filter((e): e is PastEvent => e.published && isPast(e, today))
    .sort((a, b) => b.date.localeCompare(a.date))
  const upcoming = all
    .filter((e) => e.published && !isPast(e, today))
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))
  const byPhoto = new Map(past.flatMap((e) => e.photos.map((p) => [p, e] as const)))

  const view: SiteView = {
    all,
    past,
    upcoming,
    next: upcoming[0] ?? null,
    venues: [...new Set(past.map((e) => e.venue))].map((name) => ({ name, events: past.filter((e) => e.venue === name) })),
    totalPhotos: past.reduce((n, e) => n + e.photos.length, 0),
    findPast: (slug) => past.find((e) => e.slug === slug),
    eventOfPhoto: (id) => byPhoto.get(id),
  }
  views.set(site, view)
  return view
}

export const useView = () => viewOf(useSite())

/** Foto di una serata sulla linea del tempo: quelle scelte, o 3 sparse lungo la serata */
export const timelinePhotos = (e: Pick<SiteEvent, 'slug' | 'photos'>, home: HomeContent) => {
  const chosen = home.timeline[e.slug]
  return chosen ? chosen.filter((id) => e.photos.includes(id)) : spread(e.photos, 3)
}

/** Il form è aperto? */
export const signupAvailable = (ev: ShownEvent | null, s: SignupSettings, now = new Date()) => {
  if (NO_SERVER || !ev?.signupOpen || !ev.date || (!s.lista && !s.tavolo)) return false
  const until = new Date(ev.signupUntil || `${ev.date}T${ev.doors || '23:59'}`)
  return now < until
}

/** "26.11.26, Qubò" oppure "Data in arrivo" */
export const nextLabel = (ev: ShownEvent | null) => {
  if (!ev?.date) return 'Data in arrivo'
  const [y, m, d] = ev.date.split('-')
  return `${d}.${m}.${y.slice(2)}${ev.venue ? `, ${ev.venue}` : ''}`
}

/** "DJ di prova (23:00), Ospite" */
export const lineupText = (l: LineupItem[]) =>
  l.filter((a) => a.name.trim()).map((a) => (a.time ? `${a.name} (${a.time})` : a.name)).join(', ')

/** Uguali nel contenuto? (per sapere se ci sono modifiche da salvare) */
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
