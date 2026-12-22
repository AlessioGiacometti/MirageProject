/**
 * Dati dell'informativa privacy (/privacy). Finché un campo è vuoto la pagina
 * si dichiara bozza e mostra cosa manca: completarli prima di aprire le iscrizioni.
 */
export const PRIVACY = {
  /** Chi decide come si usano i dati: persona o associazione, nome completo */
  titolare: '',
  indirizzo: '',
  /** Dove scrivere per vedere, correggere o cancellare i propri dati */
  email: '',
  /** Società che fornisce il server, e paese in cui si trova */
  hosting: '',
  /** Es. "10 gennaio 2027" */
  aggiornata: '',
}

export const privacyReady = Object.values(PRIVACY).every(Boolean)
