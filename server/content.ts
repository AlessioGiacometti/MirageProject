import type { HomeContent, LineupItem, Settings, SiteContent, SiteEvent, TablePick, Venue } from '../src/data/site.ts'
import { BadInput } from './validate.ts'

/**
 * Controlla i contenuti salvati dall'admin e tiene solo i campi previsti.
 * Non corregge niente: ciò che non va si rifiuta, così la pagina e il database
 * restano uguali.
 */
type Obj = Record<string, unknown>
const bad = (what: string): never => {
  throw new BadInput(`Contenuto non valido: ${what}.`)
}
const obj = (v: unknown, what: string): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : bad(what))
const list = (v: unknown, what: string, max: number): unknown[] => (Array.isArray(v) && v.length <= max ? v : bad(what))
const str = (v: unknown, what: string, max = 200): string => (typeof v === 'string' && v.length <= max ? v : bad(what))
const match = (v: unknown, re: RegExp, what: string): string => (re.test(str(v, what, 1000)) ? (v as string) : bad(what))
const bool = (v: unknown, what: string): boolean => (typeof v === 'boolean' ? v : bad(what))
const num = (v: unknown, what: string, min: number, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : bad(what)
const int = (v: unknown, what: string, min: number, max: number): number => (Number.isInteger(v) ? num(v, what, min, max) : bad(what))
const unique = (ids: string[], what: string) => new Set(ids).size === ids.length || bad(`${what} ripetuta`)

const SLUG = /^[a-z0-9-]{1,120}$/
const TIME = /^(([01]\d|2[0-3]):[0-5]\d)?$/
const PHOTO = /^[A-Za-z0-9_-]{10,100}$/
const PHOTO_OR_NONE = /^([A-Za-z0-9_-]{10,100})?$/

/** Vuoto oppure un indirizzo web: mai "javascript:" e simili, finirebbe in un link del sito */
const link = (v: unknown, what: string): string => {
  const s = str(v, what, 1000)
  return !s || /^https?:$/.test(URL.parse(s)?.protocol ?? '') ? s : bad(`${what}, deve iniziare con https://`)
}
const day = (v: unknown, what: string): string => {
  const s = match(v, /^\d{4}-\d{2}-\d{2}$/, what)
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(+d) && d.toISOString().startsWith(s) ? s : bad(what)
}
const photos = (v: unknown, what: string) => list(v, what, 3000).map((p) => match(p, PHOTO, what))

const venue = (v: unknown): Venue => {
  const o = obj(v, 'location')
  const name = str(o.name, 'nome della location')
  if (!name.trim()) bad('una location è senza nome')
  return {
    id: match(o.id, SLUG, 'codice della location'),
    name,
    address: str(o.address, 'indirizzo'),
    city: str(o.city, 'città'),
    mapsUrl: link(o.mapsUrl, 'link a Google Maps'),
  }
}

const event = (v: unknown): SiteEvent => {
  const o = obj(v, 'serata')
  const slug = match(o.slug, SLUG, 'codice della serata')
  if (slug === 'nuova') bad('codice della serata')
  const until = str(o.signupUntil, 'chiusura iscrizioni', 16)
  if (until) {
    day(until.slice(0, 10), 'chiusura iscrizioni')
    match(until, /^.{10}T([01]\d|2[0-3]):[0-5]\d$/, 'chiusura iscrizioni')
  }
  return {
    slug,
    name: str(o.name, 'nome della serata'),
    date: o.date === null ? null : day(o.date, 'data'),
    doors: match(o.doors, TIME, 'orario di apertura'),
    ends: match(o.ends, TIME, 'orario di fine'),
    venueId: o.venueId === null ? null : match(o.venueId, SLUG, 'location della serata'),
    lineup: list(o.lineup, 'line-up', 60).map((a): LineupItem => {
      const l = obj(a, 'line-up')
      return { name: str(l.name, 'artista'), time: match(l.time, TIME, 'orario del set') }
    }),
    driveFolder: match(o.driveFolder, PHOTO_OR_NONE, 'cartella Drive'),
    photos: photos(o.photos, 'foto della serata'),
    coverId: match(o.coverId, PHOTO_OR_NONE, 'copertina'),
    ticketUrl: link(o.ticketUrl, 'link prevendita'),
    info: str(o.info, 'info della serata', 4000),
    published: bool(o.published, 'pubblicata'),
    signupOpen: bool(o.signupOpen, 'iscrizioni aperte'),
    signupUntil: until,
  }
}

const home = (v: unknown): HomeContent => {
  const o = obj(v, 'home')
  return {
    hero: match(o.hero, PHOTO_OR_NONE, 'foto di apertura'),
    nextPhoto: match(o.nextPhoto, PHOTO_OR_NONE, 'foto della prossima serata'),
    table: list(o.table, 'foto sul tavolo', 30).map((t): TablePick => {
      const p = obj(t, 'foto sul tavolo')
      return {
        photoId: match(p.photoId, PHOTO_OR_NONE, 'foto sul tavolo'),
        x: num(p.x, 'posizione', -100, 200),
        y: num(p.y, 'posizione', -100, 200),
        w: num(p.w, 'larghezza', 1, 100),
        r: num(p.r, 'rotazione', -360, 360),
      }
    }),
    timeline: Object.fromEntries(
      Object.entries(obj(o.timeline, 'linea del tempo')).map(([slug, ids]) => [match(slug, SLUG, 'linea del tempo'), photos(ids, 'linea del tempo')]),
    ),
  }
}

const settings = (v: unknown): Settings => {
  const o = obj(v, 'impostazioni')
  const s = obj(o.signup, 'regole del form')
  const tableMin = int(s.tableMin, 'persone minime al tavolo', 1, 50)
  return {
    instagram: link(o.instagram, 'Instagram'),
    tiktok: link(o.tiktok, 'TikTok'),
    email: match(o.email, /^([^\s@?&]+@[^\s@?&]+\.[^\s@?&]+)?$/, 'email di contatto'),
    signup: {
      lista: bool(s.lista, 'lista'),
      tavolo: bool(s.tavolo, 'tavolo'),
      listMax: int(s.listMax, 'persone in lista', 1, 50),
      guestNames: bool(s.guestNames, 'nomi degli accompagnatori'),
      tableMin,
      tableMax: int(s.tableMax, 'persone massime al tavolo', tableMin, 50),
    },
  }
}

export function parseSite(v: unknown): SiteContent {
  const o = obj(v, 'sito')
  const site: SiteContent = {
    venues: list(o.venues, 'location', 300).map(venue),
    events: list(o.events, 'serate', 1000).map(event),
    home: home(o.home),
    settings: settings(o.settings),
  }
  unique(site.venues.map((x) => x.id), 'location')
  unique(site.events.map((x) => x.slug), 'serata')
  const known = new Set(site.venues.map((x) => x.id))
  if (site.events.some((e) => e.venueId && !known.has(e.venueId))) bad('una serata ha una location che non esiste')
  return site
}

/** Quello che vede chiunque: niente bozze, né le tracce che lasciano altrove */
export function publicSite(site: SiteContent): SiteContent {
  const events = site.events.filter((e) => e.published)
  const slugs = new Set(events.map((e) => e.slug))
  const places = new Set(events.map((e) => e.venueId))
  return {
    ...site,
    events,
    venues: site.venues.filter((v) => places.has(v.id)),
    home: { ...site.home, timeline: Object.fromEntries(Object.entries(site.home.timeline).filter(([slug]) => slugs.has(slug))) },
  }
}
