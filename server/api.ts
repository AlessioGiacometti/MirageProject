import type { IncomingMessage, ServerResponse } from 'node:http'
import type { AdminRole } from '../src/data/admin.ts'
import { createSession, readSession, roleOf, SESSION_HOURS, type AuthConfig } from './auth.ts'
import { parseSite, publicSite } from './content.ts'
import { Conflict, type Db } from './db.ts'
import { DriveError, fetchDrivePhoto, listDriveFolder } from './drive.ts'
import { sendPhotos, type FetchPhoto } from './photos.ts'
import { BadInput, parseSignup, signupIsOpen } from './validate.ts'

export type ApiConfig = AuthConfig & {
  db: Db
  /** Dietro Caddy: cookie solo HTTPS e indirizzo del visitatore da X-Real-IP */
  production: boolean
  now?: () => number
  /** Foto di una cartella Drive (nelle prove si finge) */
  drive?: (folder: string) => Promise<string[]>
  /** Una foto da Drive (nelle prove si finge) */
  photo?: FetchPhoto
}

const COOKIE = 'mirage_sessione'
const MAX_BODY = 32 * 1024
/** Tutti i contenuti, con gli ID di migliaia di foto */
const MAX_SITE = 2 * 1024 * 1024
const MINUTE = 60_000
/** Zip preparati nello stesso momento: memoria e rete sono condivise con Kairos */
const MAX_ZIPS = 10

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Al massimo `max` colpi per indirizzo ogni `span` millisecondi. In memoria: si azzera al riavvio */
function limiter(max: number, span: number, now: () => number) {
  const hits = new Map<string, { n: number; until: number }>()
  return {
    take(key: string): boolean {
      const t = now()
      if (hits.size > 5000) for (const [k, h] of hits) if (h.until <= t) hits.delete(k)
      const h = hits.get(key)
      if (!h || h.until <= t) {
        hits.set(key, { n: 1, until: t + span })
        return true
      }
      return ++h.n <= max
    },
    clear: (key: string) => hits.delete(key),
  }
}

async function readJson(req: IncomingMessage, max = MAX_BODY): Promise<unknown> {
  // un form di un altro sito non può mandare questo tipo senza il permesso del browser
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new HttpError(415, 'Serve un corpo JSON.')
  const parts: Buffer[] = []
  let size = 0
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length
    if (size > max) throw new HttpError(413, 'Richiesta troppo grande.')
    parts.push(part)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'))
  } catch {
    throw new HttpError(400, 'Richiesta non valida.')
  }
}

/** Tutte le rotte /api del sito. Elenco e ruoli in DATABASE.md */
export function createApi(config: ApiConfig) {
  const { db, production, now = Date.now, drive = listDriveFolder, photo = fetchDrivePhoto } = config
  const logins = limiter(5, 15 * MINUTE, now)
  // largo: sulla stessa rete mobile tante persone escono con lo stesso indirizzo
  const signups = limiter(30, 10 * MINUTE, now)
  const zips = limiter(20, 10 * MINUTE, now)
  let zipping = 0
  // una password alla volta: il controllo è pesante apposta e non deve riempire la memoria
  let queue: Promise<unknown> = Promise.resolve()

  const cookie = (value: string, seconds: number) =>
    `${COOKIE}=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${seconds}${production ? '; Secure' : ''}`

  const roleFrom = (req: IncomingMessage): AdminRole | null => {
    const token = (req.headers.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)
    return token ? readSession(token, config, now()) : null
  }

  const need = (req: IncomingMessage, ...roles: AdminRole[]) => {
    const role = roleFrom(req)
    if (!role) throw new HttpError(401, 'Accesso scaduto: inserisci di nuovo la password.')
    if (!roles.includes(role)) throw new HttpError(403, 'Serve la password admin.')
  }

  const sameSite = (req: IncomingMessage) => {
    const { origin, host } = req.headers
    if (origin && URL.parse(origin)?.host !== host) throw new HttpError(403, 'Richiesta da un altro sito.')
  }

  async function route(req: IncomingMessage, res: ServerResponse): Promise<object | null> {
    const { pathname: path, searchParams } = new URL(req.url ?? '', 'http://x')
    const at = `${req.method} ${path}`
    const ip = (production && String(req.headers['x-real-ip'] ?? '')) || req.socket.remoteAddress || '?'
    if (req.method !== 'GET') sameSite(req)

    if (at === 'GET /api/health') return { ok: true }
    if (at === 'GET /api/site') return { site: publicSite(db.site().site) }

    const signup = /^POST \/api\/events\/([a-z0-9-]{1,120})\/signup$/.exec(at)
    if (signup) {
      if (!signups.take(ip)) throw new HttpError(429, 'Troppe iscrizioni da questa connessione. Riprova tra qualche minuto.')
      const body = await readJson(req)
      if (!signupIsOpen(db.event(signup[1]), new Date(now()))) throw new HttpError(409, 'Le iscrizioni per questa serata sono chiuse.')
      const { registration, size } = parseSignup(signup[1], body, db.rules())
      if (!db.addRegistration(registration, size, new Date(now()).toISOString())) throw new HttpError(409, 'Con questa email sei già iscritto a questa serata.')
      res.statusCode = 201
      return { ok: true }
    }

    const all = /^GET \/api\/events\/([a-z0-9-]{1,120})\/foto\.zip$/.exec(at)
    if (all) {
      const event = publicSite(db.site().site).events.find((e) => e.slug === all[1])
      if (!event?.photos.length) throw new HttpError(404, 'Non trovato.')
      if (!zips.take(ip)) throw new HttpError(429, 'Troppi scaricamenti da questa connessione. Riprova tra qualche minuto.')
      if (zipping >= MAX_ZIPS) throw new HttpError(503, 'Troppe persone stanno scaricando adesso. Riprova tra qualche minuto.')
      zipping++
      try {
        await sendPhotos(event, res, photo)
      } finally {
        zipping--
      }
      return null
    }

    if (at === 'POST /api/admin/login') {
      const { password } = ((await readJson(req)) ?? {}) as { password?: unknown }
      if (typeof password !== 'string' || !password || password.length > 200) throw new HttpError(400, 'Scrivi la password.')
      if (!logins.take(ip)) throw new HttpError(429, 'Troppi tentativi. Riprova tra 15 minuti.')
      const check = queue.then(() => roleOf(password, config))
      queue = check.catch(() => {})
      const role = await check
      if (!role) throw new HttpError(401, 'Password sbagliata.')
      logins.clear(ip)
      res.setHeader('Set-Cookie', cookie(createSession(role, config, now()), SESSION_HOURS * 3600))
      return { role }
    }
    if (at === 'POST /api/admin/logout') {
      res.setHeader('Set-Cookie', cookie('', 0))
      return { ok: true }
    }
    if (at === 'GET /api/admin/me') return { role: roleFrom(req) }

    if (at === 'GET /api/admin/site') {
      need(req, 'admin')
      return db.site()
    }
    if (at === 'PUT /api/admin/site') {
      need(req, 'admin')
      const { site, revision } = ((await readJson(req, MAX_SITE)) ?? {}) as { site?: unknown; revision?: unknown }
      if (!Number.isInteger(revision)) throw new HttpError(400, 'Manca la versione dei contenuti.')
      return { revision: db.saveSite(parseSite(site), revision as number) }
    }
    if (at === 'GET /api/admin/drive-folder') {
      need(req, 'admin')
      const id = searchParams.get('id') ?? ''
      if (!/^[A-Za-z0-9_-]{10,100}$/.test(id)) throw new HttpError(400, 'ID della cartella non valido.')
      return { photos: await drive(id) }
    }

    if (at === 'GET /api/admin/registrations') {
      need(req, 'lettura', 'admin')
      return { registrations: db.registrations() }
    }
    const one = /^DELETE \/api\/admin\/registrations\/(\d{1,15})$/.exec(at)
    if (one) {
      need(req, 'admin')
      if (!db.deleteRegistration(Number(one[1]))) throw new HttpError(404, 'Iscrizione già eliminata.')
      return { ok: true }
    }
    throw new HttpError(404, 'Non trovato.')
  }

  return async (req: IncomingMessage, res: ServerResponse) => {
    let body: object | null
    try {
      body = await route(req, res)
      if (!body) return
    } catch (err) {
      // lo zip era già partito: si può solo interrompere, così il browser segnala lo scarico incompleto
      if (res.headersSent || res.destroyed) {
        res.destroy()
        return
      }
      const status = err instanceof HttpError ? err.status : err instanceof BadInput ? 400 : err instanceof Conflict ? 409 : err instanceof DriveError ? 502 : 500
      // nel registro solo l'errore: mai i dati di chi si iscrive
      if (status === 500) console.error(`${req.method} ${req.url?.split('?')[0]}`, err)
      res.statusCode = status
      body = { error: status === 500 ? 'Qualcosa non ha funzionato. Riprova tra poco.' : (err as Error).message }
      // il resto di un corpo rifiutato non si legge
      if (status === 413) res.setHeader('Connection', 'close')
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.end(JSON.stringify(body))
  }
}
