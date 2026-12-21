/**
 * Area riservata. Niente account: si entra con una di due password.
 *  - lettura: vede le iscrizioni di tutte le serate, passate e future
 *  - admin:   può gestire tutto (iscrizioni, eventi, contenuti del sito)
 * Come funzionerà sul VPS: vedi "Area riservata" in DATABASE.md.
 */
export type AdminRole = 'lettura' | 'admin'

/**
 * PROVVISORIO: nessuna password, la pagina è aperta e si è sempre admin.
 * Con il VPS il ruolo arriva dal server dopo il login (GET /api/admin/me).
 */
export const currentRole = (): AdminRole => 'admin'

export const canManage = (role: AdminRole) => role === 'admin'
