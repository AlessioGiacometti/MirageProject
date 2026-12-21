/**
 * Prossimo evento. Compila i campi quando la serata è confermata:
 * finché `date` è null il sito mostra "Data in arrivo".
 */
export type NextEvent = {
  /** Usato per collegare le iscrizioni all'evento (in futuro: POST /api/events/:slug/signup) */
  slug: string
  name: string
  /** YYYY-MM-DD */
  date: string | null
  /** es. "22:30" */
  doors: string | null
  venue: string | null
  address: string | null
  lineup: string[]
  ticketUrl: string | null
  info: string | null
  /** Il form di iscrizione è visibile solo se true e la data di chiusura non è passata */
  signupOpen: boolean
  /** Chiusura iscrizioni, ISO "YYYY-MM-DDTHH:mm". null = fino all'inizio della serata */
  signupUntil: string | null
}

// ⚠ EVENTO FITTIZIO, solo per provare la pagina e il form. Sostituire con quello vero.
export const nextEvent: NextEvent = {
  slug: '2027-01-22-qubo',
  name: 'Mirage',
  date: '2027-01-22',
  doors: '22:30',
  venue: 'Qubò',
  address: 'Indirizzo di prova, 1',
  lineup: ['DJ di prova', 'Ospite da annunciare'],
  ticketUrl: null,
  info: 'Evento di prova: dati non reali.',
  signupOpen: true,
  signupUntil: null,
}

/** Regole del form di iscrizione */
export const SIGNUP = {
  /** Lista: persone totali, te compreso */
  list: { min: 1, max: 10 },
  /** Tavolo: persone al tavolo, te compreso */
  table: { min: 2, max: 20 },
}

/** Il form è aperto? */
export const signupAvailable = (ev: NextEvent, now = new Date()) => {
  if (!ev.signupOpen || !ev.date) return false
  const until = new Date(ev.signupUntil ?? `${ev.date}T${ev.doors ?? '23:59'}`)
  return now < until
}

/** Link social mostrati nel footer. Lascia null per nasconderli. */
export const socials = {
  instagram: null as string | null,
  tiktok: null as string | null,
}

/** "26.11.26, Qubò" oppure "Data in arrivo" */
export const nextLabel = () => {
  if (!nextEvent.date) return 'Data in arrivo'
  const [y, m, d] = nextEvent.date.split('-')
  return `${d}.${m}.${y.slice(2)}${nextEvent.venue ? `, ${nextEvent.venue}` : ''}`
}
