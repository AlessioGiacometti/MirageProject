import { driveImage, pastEvents } from './events'
import { nextEvent } from './nextEvent'

/** Una serata come la vede l'area riservata: prossima in testa, poi le passate */
export type AdminEvent = {
  slug: string
  name: string
  venue: string | null
  date: string | null
  upcoming: boolean
  /** ID Drive della foto da mostrare nella card */
  photoId: string
}

export const ADMIN_EVENTS: AdminEvent[] = [
  ...(nextEvent.date
    ? [{
        slug: nextEvent.slug,
        name: nextEvent.name,
        venue: nextEvent.venue,
        date: nextEvent.date,
        upcoming: true,
        // la prossima non ha ancora foto sue: card vuota
        photoId: '',
      }]
    : []),
  ...pastEvents.map((e) => ({
    slug: e.slug,
    name: e.name,
    venue: e.venue,
    date: e.date,
    upcoming: false,
    // la stessa copertina della pagina /eventi
    photoId: e.coverId ?? '',
  })),
]

export const eventImage = (e: AdminEvent, width: number) => (e.photoId ? driveImage(e.photoId, width) : '')
