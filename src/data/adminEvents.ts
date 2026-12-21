import { driveImage } from './events'
import type { SiteView } from './site'

/** Una serata come la vede la pagina Liste eventi */
export type AdminEvent = {
  slug: string
  name: string
  venue: string | null
  date: string | null
  upcoming: boolean
  /** ID Drive della foto da mostrare nella card */
  photoId: string
}

/** Prima le serate in arrivo (la prossima in testa), poi le passate. Le bozze non ci sono */
export const adminEvents = (view: SiteView): AdminEvent[] => [
  ...view.upcoming.map((e) => ({
    slug: e.slug,
    name: e.name,
    venue: e.venue || null,
    date: e.date,
    upcoming: true,
    // le serate in arrivo non hanno ancora foto loro: card vuota
    photoId: '',
  })),
  ...view.past.map((e) => ({
    slug: e.slug,
    name: e.name,
    venue: e.venue || null,
    date: e.date,
    upcoming: false,
    // la stessa copertina della pagina /eventi
    photoId: e.cover ?? '',
  })),
]

export const eventImage = (e: AdminEvent, width: number) => (e.photoId ? driveImage(e.photoId, width) : '')
