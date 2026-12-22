import { DatabaseSync } from 'node:sqlite'
import type { Registration, StoredRegistration } from '../src/data/registrations.ts'
import type { HomeContent, Settings, SiteContent, SiteEvent, Venue } from '../src/data/site.ts'

/** Quello che serve sapere di una serata per accettare un'iscrizione */
export type DbEvent = Pick<SiteEvent, 'slug' | 'name' | 'date' | 'doors' | 'published' | 'signupOpen' | 'signupUntil'>

/**
 * Un passo per ogni versione dello schema: mai cambiare un passo già pubblicato,
 * si aggiunge il successivo. Lo schema completo previsto è in DATABASE.md.
 */
const MIGRATIONS = [
  `
  CREATE TABLE events (
    id           INTEGER PRIMARY KEY,
    slug         TEXT UNIQUE NOT NULL,
    name         TEXT NOT NULL,
    date         TEXT,
    doors        TEXT NOT NULL DEFAULT '',
    published    INTEGER NOT NULL DEFAULT 0,
    signup_open  INTEGER NOT NULL DEFAULT 0,
    signup_until TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE registrations (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id   INTEGER NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
    first_name TEXT NOT NULL,
    last_name  TEXT NOT NULL,
    email      TEXT NOT NULL,
    mode       TEXT NOT NULL CHECK (mode IN ('lista', 'tavolo')),
    party_size INTEGER NOT NULL CHECK (party_size > 0),
    table_name TEXT,
    status     TEXT NOT NULL DEFAULT 'iscritto' CHECK (status IN ('iscritto', 'confermato', 'annullato', 'presente')),
    created_at TEXT NOT NULL,
    UNIQUE (event_id, email)
  );
  CREATE TABLE registration_guests (
    id              INTEGER PRIMARY KEY,
    registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
    position        INTEGER NOT NULL,
    first_name      TEXT NOT NULL,
    last_name       TEXT NOT NULL
  );
  CREATE INDEX registration_guests_of ON registration_guests (registration_id);
  `,
  // contenuti del sito: elenchi corti che si leggono e si salvano sempre interi stanno in JSON
  `
  CREATE TABLE venues (
    id       TEXT PRIMARY KEY,
    position INTEGER NOT NULL,
    name     TEXT NOT NULL,
    address  TEXT NOT NULL,
    city     TEXT NOT NULL,
    maps_url TEXT NOT NULL
  );
  ALTER TABLE events ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE events ADD COLUMN ends TEXT NOT NULL DEFAULT '';
  ALTER TABLE events ADD COLUMN venue_id TEXT REFERENCES venues(id);
  ALTER TABLE events ADD COLUMN lineup TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE events ADD COLUMN drive_folder TEXT NOT NULL DEFAULT '';
  ALTER TABLE events ADD COLUMN photos TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE events ADD COLUMN cover_id TEXT NOT NULL DEFAULT '';
  ALTER TABLE events ADD COLUMN ticket_url TEXT NOT NULL DEFAULT '';
  ALTER TABLE events ADD COLUMN info TEXT NOT NULL DEFAULT '';
  CREATE TABLE content (
    key   TEXT PRIMARY KEY CHECK (key IN ('home', 'settings', 'revision')),
    value TEXT NOT NULL
  );
  `,
]

type EventRow = {
  id: number; slug: string; name: string; date: string | null; doors: string; published: number; signup_open: number; signup_until: string
  ends: string; venue_id: string | null; lineup: string; drive_folder: string; photos: string; cover_id: string; ticket_url: string; info: string
}
type VenueRow = { id: string; name: string; address: string; city: string; maps_url: string }
type RegRow = { id: number; slug: string; first_name: string; last_name: string; email: string; mode: 'lista' | 'tavolo'; party_size: number; table_name: string | null; created_at: string }
type GuestRow = { registration_id: number; first_name: string; last_name: string }

/** Mesi dopo la serata in cui le iscrizioni si cancellano. Se cambia, cambiare anche src/pages/Privacy.tsx */
export const KEEP_MONTHS = 6

export type Db = ReturnType<typeof openDb>

/** Il salvataggio non si può fare; il messaggio arriva all'admin */
export class Conflict extends Error {}

export function openDb(path: string) {
  const db = new DatabaseSync(path)
  // secure_delete: chi viene eliminato sparisce davvero dal file, non resta nelle pagine libere
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON; PRAGMA busy_timeout = 5000')

  const transaction = <T>(work: () => T): T => {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      db.exec('COMMIT')
      return result
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
  }

  const { user_version: version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
  if (version > MIGRATIONS.length) throw new Error(`Database alla versione ${version}, più nuova di questo programma`)
  MIGRATIONS.slice(version).forEach((sql, i) =>
    transaction(() => {
      db.exec(sql)
      db.exec(`PRAGMA user_version = ${version + i + 1}`)
    }),
  )

  const upsertEvent = db.prepare(`
    INSERT INTO events (slug, position, name, date, doors, ends, venue_id, lineup, drive_folder, photos, cover_id, ticket_url, info, published, signup_open, signup_until)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (slug) DO UPDATE SET position = excluded.position, name = excluded.name, date = excluded.date, doors = excluded.doors,
      ends = excluded.ends, venue_id = excluded.venue_id, lineup = excluded.lineup, drive_folder = excluded.drive_folder,
      photos = excluded.photos, cover_id = excluded.cover_id, ticket_url = excluded.ticket_url, info = excluded.info,
      published = excluded.published, signup_open = excluded.signup_open, signup_until = excluded.signup_until`)
  const upsertVenue = db.prepare(`
    INSERT INTO venues (id, position, name, address, city, maps_url) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET position = excluded.position, name = excluded.name, address = excluded.address,
      city = excluded.city, maps_url = excluded.maps_url`)
  const allEvents = db.prepare('SELECT * FROM events ORDER BY position, id')
  const allVenues = db.prepare('SELECT * FROM venues ORDER BY position')
  const countRegs = db.prepare('SELECT count(*) AS n FROM registrations r JOIN events e ON e.id = r.event_id WHERE e.slug = ?')
  const removeEvent = db.prepare('DELETE FROM events WHERE slug = ?')
  const removeVenue = db.prepare('DELETE FROM venues WHERE id = ?')
  const getContent = db.prepare('SELECT value FROM content WHERE key = ?')
  const setContent = db.prepare('INSERT INTO content (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value')

  const content = <T>(key: 'home' | 'settings' | 'revision'): T | null => {
    const row = getContent.get(key) as { value: string } | undefined
    return row ? (JSON.parse(row.value) as T) : null
  }

  /** Riscrive tutti i contenuti; va chiamata dentro una transazione */
  const write = (site: SiteContent, revision: number) => {
    const slugs = new Set(site.events.map((e) => e.slug))
    for (const { slug, name, date } of allEvents.all() as EventRow[]) {
      if (slugs.has(slug)) continue
      const { n } = countRegs.get(slug) as { n: number }
      if (n) throw new Conflict(`${name}${date ? ` (${date})` : ''} ha ${n} ${n === 1 ? 'iscrizione' : 'iscrizioni'}: eliminale prima da Liste eventi, oppure lascia la serata.`)
      removeEvent.run(slug)
    }
    site.venues.forEach((v, i) => upsertVenue.run(v.id, i, v.name, v.address, v.city, v.mapsUrl))
    site.events.forEach((e, i) =>
      upsertEvent.run(
        e.slug, i, e.name, e.date, e.doors, e.ends, e.venueId, JSON.stringify(e.lineup), e.driveFolder, JSON.stringify(e.photos),
        e.coverId, e.ticketUrl, e.info, Number(e.published), Number(e.signupOpen), e.signupUntil,
      ),
    )
    const places = new Set(site.venues.map((v) => v.id))
    for (const { id } of allVenues.all() as VenueRow[]) if (!places.has(id)) removeVenue.run(id)
    setContent.run('home', JSON.stringify(site.home))
    setContent.run('settings', JSON.stringify(site.settings))
    setContent.run('revision', String(revision))
  }
  const oneEvent = db.prepare('SELECT * FROM events WHERE slug = ?')
  const addReg = db.prepare(`
    INSERT INTO registrations (event_id, first_name, last_name, email, mode, party_size, table_name, created_at)
    SELECT id, ?, ?, ?, ?, ?, ?, ? FROM events WHERE slug = ?
    ON CONFLICT (event_id, email) DO NOTHING`)
  const addGuest = db.prepare('INSERT INTO registration_guests (registration_id, position, first_name, last_name) VALUES (?, ?, ?, ?)')
  const allRegs = db.prepare(`
    SELECT r.*, e.slug FROM registrations r JOIN events e ON e.id = r.event_id ORDER BY r.created_at DESC, r.id DESC`)
  const allGuests = db.prepare('SELECT * FROM registration_guests ORDER BY registration_id, position')
  const removeReg = db.prepare('DELETE FROM registrations WHERE id = ?')
  // si conta dalla serata, ma mai da prima dell'iscrizione: una data scritta male non deve svuotare la lista
  const removeOld = db.prepare(`
    DELETE FROM registrations WHERE id IN (
      SELECT r.id FROM registrations r JOIN events e ON e.id = r.event_id
      WHERE date(max(coalesce(e.date, ''), substr(r.created_at, 1, 10)), '+${KEEP_MONTHS} months') <= ?
    )`)

  return {
    /** La prima volta riempie il database con i contenuti scritti nel codice; poi comanda il database */
    seed: (site: SiteContent): boolean =>
      transaction(() => {
        if (content('revision') !== null) return false
        write(site, 1)
        return true
      }),

    site(): { site: SiteContent; revision: number } {
      const venues = (allVenues.all() as VenueRow[]).map((v): Venue => ({ id: v.id, name: v.name, address: v.address, city: v.city, mapsUrl: v.maps_url }))
      const events = (allEvents.all() as EventRow[]).map((e): SiteEvent => ({
        slug: e.slug, name: e.name, date: e.date, doors: e.doors, ends: e.ends, venueId: e.venue_id, lineup: JSON.parse(e.lineup),
        driveFolder: e.drive_folder, photos: JSON.parse(e.photos), coverId: e.cover_id, ticketUrl: e.ticket_url, info: e.info,
        published: !!e.published, signupOpen: !!e.signup_open, signupUntil: e.signup_until,
      }))
      return { site: { venues, events, home: content<HomeContent>('home')!, settings: content<Settings>('settings')! }, revision: content<number>('revision')! }
    },

    rules: () => content<Settings>('settings')!.signup,

    /** Salva solo se nessuno ha salvato dopo che la pagina era stata aperta. Restituisce la nuova versione */
    saveSite: (site: SiteContent, revision: number): number =>
      transaction(() => {
        const now = content<number>('revision')!
        if (revision !== now) throw new Conflict("Qualcun altro ha salvato nel frattempo. Ricarica la pagina e rifai le modifiche: così non cancelli le sue.")
        write(site, now + 1)
        return now + 1
      }),

    event(slug: string): DbEvent | null {
      const e = oneEvent.get(slug) as EventRow | undefined
      return e ? { slug: e.slug, name: e.name, date: e.date, doors: e.doors, published: !!e.published, signupOpen: !!e.signup_open, signupUntil: e.signup_until } : null
    },

    /** false = questa email è già iscritta alla serata */
    addRegistration: (r: Registration, size: number, createdAt = new Date().toISOString()): boolean =>
      transaction(() => {
        const table = r.mode === 'tavolo' ? r.tableName : null
        const done = addReg.run(r.firstName, r.lastName, r.email, r.mode, size, table, createdAt, r.eventSlug)
        if (!done.changes) return false
        if (r.mode === 'lista') r.guests.forEach((g, i) => addGuest.run(done.lastInsertRowid, i + 1, g.firstName, g.lastName))
        return true
      }),

    registrations(): StoredRegistration[] {
      const guests = Map.groupBy(allGuests.all() as GuestRow[], (g) => g.registration_id)
      return (allRegs.all() as RegRow[]).map((r) => {
        const base = { id: String(r.id), createdAt: r.created_at, eventSlug: r.slug, firstName: r.first_name, lastName: r.last_name, email: r.email }
        return r.mode === 'tavolo'
          ? { ...base, mode: r.mode, tableName: r.table_name ?? '', tableSize: r.party_size }
          : { ...base, mode: r.mode, size: r.party_size, guests: (guests.get(r.id) ?? []).map((g) => ({ firstName: g.first_name, lastName: g.last_name })) }
      })
    },

    deleteRegistration: (id: number): boolean => removeReg.run(id).changes > 0,

    /** Cancella le iscrizioni scadute (accompagnatori compresi) e dice quante erano. `today` è "YYYY-MM-DD" */
    deleteExpired(today: string): number {
      const n = Number(removeOld.run(today).changes)
      // via anche dal file di lavoro accanto al database
      if (n) db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
      return n
    },

    /** Copia completa e coerente, anche mentre il sito lavora */
    backupTo: (file: string) => db.prepare('VACUUM INTO ?').run(file),
    close: () => db.close(),
  }
}
