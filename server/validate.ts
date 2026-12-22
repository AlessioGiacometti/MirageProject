import type { Guest, Registration } from '../src/data/registrations.ts'
import type { SignupSettings } from '../src/data/site.ts'
import type { DbEvent } from './db.ts'

/** Il messaggio arriva a chi compila il form */
export class BadInput extends Error {}

const text = (v: unknown, what: string, max = 80): string => {
  // via i caratteri di controllo e gli spazi doppi
  const s = typeof v === 'string' ? v.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim() : ''
  if (!s) throw new BadInput(`Manca ${what}.`)
  if (s.length > max) throw new BadInput(`Troppo lungo: ${what}.`)
  return s
}

const count = (v: unknown, min: number, max: number): number => {
  if (!Number.isInteger(v) || (v as number) < min || (v as number) > max) throw new BadInput(`Il numero di persone deve essere tra ${min} e ${max}.`)
  return v as number
}

/** Non ci si fida del browser: si ricontrolla tutto e si tengono solo i campi previsti */
export function parseSignup(slug: string, body: unknown, rules: SignupSettings): { registration: Registration; size: number } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const email = text(b.email, "l'email", 254).toLowerCase()
  if (!/^[^\s@<>"(),:;]+@[^\s@<>"(),:;]+\.[^\s@<>"(),:;]{2,}$/.test(email)) throw new BadInput('Email non valida.')
  const base = { eventSlug: slug, firstName: text(b.firstName, 'il nome'), lastName: text(b.lastName, 'il cognome'), email }

  if (b.mode === 'tavolo' && rules.tavolo) {
    const tableSize = count(b.tableSize, rules.tableMin, rules.tableMax)
    return { registration: { ...base, mode: 'tavolo', tableName: text(b.tableName, 'il nome del tavolo', 40), tableSize }, size: tableSize }
  }
  if (b.mode === 'lista' && rules.lista) {
    if (!rules.guestNames) {
      const size = count(b.size, 1, rules.listMax)
      return { registration: { ...base, mode: 'lista', guests: [], size }, size }
    }
    const list = Array.isArray(b.guests) ? (b.guests as Partial<Guest>[]) : []
    const size = count(list.length + 1, 1, rules.listMax)
    const guests = list.map((g) => ({ firstName: text(g?.firstName, 'il nome di un accompagnatore'), lastName: text(g?.lastName, 'il cognome di un accompagnatore') }))
    return { registration: { ...base, mode: 'lista', guests }, size }
  }
  throw new BadInput('Scegli come vieni.')
}

/** Stessa regola di `signupAvailable` in src/data/site.ts (gli orari sono italiani: TZ=Europe/Rome) */
export function signupIsOpen(e: DbEvent | null, now = new Date()): e is DbEvent {
  if (!e?.published || !e.signupOpen || !e.date) return false
  return now < new Date(e.signupUntil || `${e.date}T${e.doors || '23:59'}`)
}
