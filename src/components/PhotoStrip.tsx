import { Link } from 'react-router-dom'
import DriveImg from './DriveImg'
import type { PastEventWithPhotos } from '../data/events'

type Item = { id: string; slug: string }

/** Una striscia di foto che scorre: qualche scatto da ogni serata. */
export default function PhotoStrip({ events, perEvent = 3 }: { events: PastEventWithPhotos[]; perEvent?: number }) {
  const items: Item[] = []
  for (let i = 0; i < perEvent; i++) {
    for (const e of events) {
      // pesca foto distribuite lungo la serata, non solo le prime
      const idx = Math.floor(((i + 0.5) / perEvent) * e.photos.length)
      if (e.photos[idx]) items.push({ id: e.photos[idx], slug: e.slug })
    }
  }

  const row = (copy: number) =>
    items.map((it) => (
      <li key={`${copy}-${it.id}`} aria-hidden={copy > 0 || undefined}>
        <Link to={`/eventi/${it.slug}`} tabIndex={copy > 0 ? -1 : undefined}>
          <DriveImg id={it.id} width={640} alt="" />
        </Link>
      </li>
    ))

  return (
    <section className="strip" aria-label="Foto dalle serate">
      <ul className="strip__track">
        {row(0)}
        {row(1)}
      </ul>
    </section>
  )
}
