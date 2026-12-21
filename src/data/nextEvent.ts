/**
 * Prossimo evento. Compila i campi quando la serata è confermata:
 * finché `date` è null il sito mostra "Data in arrivo".
 */
export type NextEvent = {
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
}

export const nextEvent: NextEvent = {
  name: 'Mirage',
  date: null,
  doors: null,
  venue: null,
  address: null,
  lineup: [],
  ticketUrl: null,
  info: null,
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
