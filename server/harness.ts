import { createServer, request, type IncomingHttpHeaders } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, beforeEach } from 'node:test'
import type { SignupSettings, SiteContent, SiteEvent } from '../src/data/site.ts'
import { createApi } from './api.ts'
import { createSession, hashPassword } from './auth.ts'
import { openDb, type Db } from './db.ts'

/** Attrezzi comuni delle prove: un server vero, su una porta libera, con un database in memoria */
export const RULES: SignupSettings = { lista: true, tavolo: true, listMax: 4, guestNames: true, tableMin: 2, tableMax: 6 }
export const NOW = new Date('2027-01-10T12:00:00').getTime()
export const event = (slug: string, more: Partial<SiteEvent> = {}): SiteEvent => ({
  slug, name: 'Mirage', date: '2027-01-22', doors: '22:30', ends: '', venueId: null, lineup: [], driveFolder: '', photos: [], coverId: '',
  ticketUrl: '', info: '', published: true, signupOpen: true, signupUntil: '', ...more,
})
export const PHOTO = 'foto_di_prova-1'
export const siteWith = (events: SiteEvent[], signup = RULES): SiteContent => ({
  venues: [
    { id: 'qubo', name: 'Qubò', address: '', city: '', mapsUrl: '' },
    { id: 'segreta', name: 'Posto segreto', address: '', city: '', mapsUrl: '' },
  ],
  events,
  home: { hero: PHOTO, nextPhoto: '', table: [{ photoId: PHOTO, x: 1, y: 2.5, w: 20, r: -3 }], timeline: { aperta: [PHOTO], bozza: [PHOTO] } },
  settings: { instagram: '', tiktok: '', email: '', signup },
})
export const SITE = siteWith([
  event('aperta', { venueId: 'qubo', photos: [PHOTO] }),
  event('altra'),
  event('chiusa', { signupOpen: false }),
  event('bozza', { published: false, venueId: 'segreta', info: 'Sorpresa' }),
  event('scaduta', { signupUntil: '2027-01-09T10:00' }),
])
export const giulia = { firstName: 'Giulia', lastName: 'Rossi', email: 'Giulia@Example.com', mode: 'lista', guests: [{ firstName: 'Marta', lastName: 'Bianchi' }] }

type Reply = { status: number; body: any; headers: IncomingHttpHeaders }

export function harness() {
  const t = {
    db: undefined as unknown as Db,
    hashes: { lettura: '', admin: '' },
    clock: NOW,
    port: 0,
    drive: async (_id: string): Promise<string[]> => [PHOTO],
    photo: async (id: string, _signal: AbortSignal): Promise<Buffer> => Buffer.from(`foto ${id}`),
    /** Riparte con contenuti o modalità diverse e il database vuoto */
    async start(site = SITE, production = false) {
      stop()
      t.clock = NOW
      t.db = openDb(':memory:')
      t.db.seed(site)
      server = createServer(createApi({ db: t.db, production, hashes: t.hashes, secret: SECRET, now: () => t.clock, drive: (id) => t.drive(id), photo: (id, signal) => t.photo(id, signal) }))
      await new Promise<void>((ok) => server!.listen(0, '127.0.0.1', ok))
      t.port = (server.address() as AddressInfo).port
    },
    send: (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
      new Promise<Reply>((ok, no) => {
        const data = body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
        const req = request({ port: t.port, host: '127.0.0.1', method, path, agent: false, headers: { ...(data === undefined ? {} : { 'content-type': 'application/json' }), ...headers } }, async (res) => {
          let text = ''
          for await (const part of res) text += part
          ok({ status: res.statusCode!, body: JSON.parse(text), headers: res.headers })
        })
        req.on('error', no)
        req.end(data)
      }),
    signup: (body: unknown, slug = 'aperta', headers = {}) => t.send('POST', `/api/events/${slug}/signup`, body, headers),
    /** Un cookie valido senza passare dalla password (che è lenta apposta) */
    as: (role: 'lettura' | 'admin') => ({ cookie: `mirage_sessione=${createSession(role, { hashes: t.hashes, secret: SECRET }, t.clock)}` }),
  }
  let server: ReturnType<typeof createServer> | undefined
  const stop = () => {
    server?.close()
    t.db?.close()
  }
  before(async () => {
    const quick = { N: 1024, r: 8, p: 1 }
    t.hashes = { lettura: await hashPassword('password-lettura', quick), admin: await hashPassword('password-admin', quick) }
  })
  beforeEach(() => t.start())
  after(stop)
  return t
}
export const SECRET = 'x'.repeat(32)
