/** Errore con un messaggio da mostrare; status 0 = il server non risponde */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Una chiamata all'API del sito (server/api.ts) */
export async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  let data: unknown
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    data = await res.json()
  } catch {
    // niente rete, oppure ha risposto qualcosa che non è l'API
    throw new ApiError(0, 'Il server non risponde. Riprova tra poco.')
  }
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? 'Qualcosa non ha funzionato.')
  return data as T
}

export const messageOf = (err: unknown) => (err instanceof ApiError ? err.message : 'Qualcosa non ha funzionato.')
