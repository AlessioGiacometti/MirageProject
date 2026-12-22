import { adminCall } from './admin'
import { call, messageOf } from './api'

/** Una persona in lista oltre a chi si iscrive */
export type Guest = { firstName: string; lastName: string }

/**
 * Un'iscrizione dal form. Stessi campi delle tabelle `registrations` e
 * `registration_guests` in DATABASE.md
 */
export type Registration = {
  eventSlug: string
  firstName: string
  lastName: string
  email: string
} & (
  /** size: persone in lista quando i nomi degli accompagnatori non si chiedono */
  | { mode: 'lista'; guests: Guest[]; size?: number }
  | { mode: 'tavolo'; tableName: string; tableSize: number }
)

/** Persone totali, chi si iscrive compreso */
export const partySize = (r: Registration) => (r.mode === 'lista' ? (r.size ?? r.guests.length + 1) : r.tableSize)

export type SignupResult = { ok: true } | { ok: false; error: string }

/** Un'iscrizione salvata, come la restituisce GET /api/admin/registrations */
export type StoredRegistration = Registration & { id: string; createdAt: string }

/** Tutte le iscrizioni, dalla più recente (password lettura o admin) */
export const getRegistrations = async () =>
  (await adminCall<{ registrations: StoredRegistration[] }>('GET', '/api/admin/registrations')).registrations

/** Elimina un'iscrizione per sempre (solo password admin) */
export const deleteRegistration = (id: string) => adminCall('DELETE', `/api/admin/registrations/${id}`)

/** Manda un'iscrizione al server, che ricontrolla tutto (server/validate.ts) */
export async function submitRegistration(r: Registration): Promise<SignupResult> {
  try {
    await call('POST', `/api/events/${r.eventSlug}/signup`, r)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: messageOf(err) }
  }
}
