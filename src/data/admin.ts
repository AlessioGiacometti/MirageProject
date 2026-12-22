import { useSyncExternalStore } from 'react'
import { call, ApiError } from './api'

/**
 * Area riservata. Niente account: si entra con una di due password.
 *  - lettura: vede le iscrizioni di tutte le serate, passate e future
 *  - admin:   può gestire tutto (iscrizioni, eventi, contenuti del sito)
 * La sessione è un cookie che il browser non può leggere: qui c'è solo il ruolo,
 * per decidere cosa mostrare. I controlli veri li fa il server (server/api.ts).
 */
export type AdminRole = 'lettura' | 'admin'

/** undefined = non ancora chiesto al server, null = fuori */
let current: AdminRole | null | undefined
const listeners = new Set<() => void>()
const setRole = (role: AdminRole | null) => {
  current = role
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useRole = () => useSyncExternalStore(subscribe, () => current)

export const canManage = (role: AdminRole | null | undefined) => role === 'admin'

/** Chiede al server chi siamo */
export const checkRole = async () => setRole((await call<{ role: AdminRole | null }>('GET', '/api/admin/me')).role)

export const login = async (password: string) => setRole((await call<{ role: AdminRole }>('POST', '/api/admin/login', { password })).role)

export async function logout() {
  await call('POST', '/api/admin/logout')
  setRole(null)
}

/** Chiamata riservata: se nel frattempo la sessione è scaduta si torna alla password */
export async function adminCall<T>(method: string, path: string, body?: unknown): Promise<T> {
  try {
    return await call<T>(method, path, body)
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) setRole(null)
    throw err
  }
}
