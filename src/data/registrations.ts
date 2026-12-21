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

/** Un'iscrizione salvata, come la restituirà GET /api/admin/registrations */
export type StoredRegistration = Registration & { id: string; createdAt: string }

const STORAGE_KEY = 'mirage:registrations'

// PROVVISORIO: tutto in localStorage, vedi submitRegistration
const readAll = (): StoredRegistration[] =>
  (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as StoredRegistration[]).map((r) => ({ ...r, id: r.id ?? crypto.randomUUID() }))
const writeAll = (all: StoredRegistration[]) => localStorage.setItem(STORAGE_KEY, JSON.stringify(all))

/** Tutte le iscrizioni, dalla più recente. Con il VPS: GET /api/admin/registrations (password lettura o admin) */
export async function getRegistrations(): Promise<StoredRegistration[]> {
  return readAll().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Elimina un'iscrizione. Con il VPS: DELETE /api/admin/registrations/:id (solo password admin) */
export async function deleteRegistration(id: string): Promise<void> {
  writeAll(readAll().filter((r) => r.id !== id))
}

/**
 * Salva un'iscrizione.
 *
 * PROVVISORIO: finché non c'è il database salva solo nel browser (localStorage),
 * quindi le iscrizioni non arrivano a nessuno. Con il VPS il corpo diventa:
 *
 *   const res = await fetch(`/api/events/${r.eventSlug}/signup`, {
 *     method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r),
 *   })
 *   return res.ok ? { ok: true } : { ok: false, error: (await res.json()).error }
 */
export async function submitRegistration(r: Registration): Promise<SignupResult> {
  await new Promise((done) => setTimeout(done, 600))

  const all = readAll()
  const email = r.email.trim().toLowerCase()
  // nel DB: UNIQUE (event_id, email)
  if (all.some((x) => x.eventSlug === r.eventSlug && x.email.trim().toLowerCase() === email)) {
    return { ok: false, error: 'Con questa email sei già iscritto a questa serata.' }
  }
  all.push({ ...r, id: crypto.randomUUID(), createdAt: new Date().toISOString() })
  writeAll(all)
  return { ok: true }
}
