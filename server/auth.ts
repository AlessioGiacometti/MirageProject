import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import type { AdminRole } from '../src/data/admin.ts'

/**
 * Due password, nessun account. Sul server ci sono solo le impronte (scrypt,
 * già dentro Node). Il formato non ha "$", che docker compose interpreterebbe:
 * scrypt:N:r:p:sale:impronta
 */
const COST = { N: 32768, r: 8, p: 1 }
const BYTES = 32

const derive = (password: string, salt: Buffer, { N, r, p }: typeof COST) =>
  new Promise<Buffer>((ok, no) =>
    scrypt(password.normalize('NFC'), salt, BYTES, { N, r, p, maxmem: 256 * N * r }, (err, key) => (err ? no(err) : ok(key))),
  )

/** `cost` si abbassa solo nelle prove, per non aspettare */
export async function hashPassword(password: string, cost = COST): Promise<string> {
  const salt = randomBytes(16)
  const key = await derive(password, salt, cost)
  return ['scrypt', cost.N, cost.r, cost.p, salt.toString('base64url'), key.toString('base64url')].join(':')
}

const HASH = /^scrypt:(\d+):(\d+):(\d+):([\w-]+):([\w-]{43})$/
export const isHash = (text: string) => HASH.test(text)

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const m = HASH.exec(hash)
  if (!m) return false
  const key = await derive(password, Buffer.from(m[4], 'base64url'), { N: +m[1], r: +m[2], p: +m[3] })
  return timingSafeEqual(key, Buffer.from(m[5], 'base64url'))
}

export type AuthConfig = {
  /** Impronte delle due password */
  hashes: Record<AdminRole, string>
  /** Chiave con cui si firmano i cookie */
  secret: string
}

export const SESSION_HOURS = 12

/** Nella firma entra anche l'impronta della password: se la cambi, chi era dentro esce */
const sign = (payload: string, role: AdminRole, { secret, hashes }: AuthConfig) =>
  createHmac('sha256', secret).update(`${payload}.${hashes[role]}`).digest()

export function createSession(role: AdminRole, config: AuthConfig, now = Date.now()): string {
  const payload = `${role}.${now + SESSION_HOURS * 3600_000}`
  return `${payload}.${sign(payload, role, config).toString('base64url')}`
}

export function readSession(token: string, config: AuthConfig, now = Date.now()): AdminRole | null {
  const m = /^(lettura|admin)\.(\d{13})\.([\w-]{43})$/.exec(token)
  if (!m) return null
  const role = m[1] as AdminRole
  const good = timingSafeEqual(sign(`${role}.${m[2]}`, role, config), Buffer.from(m[3], 'base64url'))
  return good && now < Number(m[2]) ? role : null
}

/** Quale delle due password è? Le prova sempre entrambe, così il tempo di risposta non dice nulla */
export async function roleOf(password: string, { hashes }: AuthConfig): Promise<AdminRole | null> {
  const admin = await verifyPassword(password, hashes.admin)
  const read = await verifyPassword(password, hashes.lettura)
  return admin ? 'admin' : read ? 'lettura' : null
}
