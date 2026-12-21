import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import BackLink from '../components/BackLink'
import DriveImg from '../components/DriveImg'
import Gallery from '../components/Gallery'
import Lightbox from '../components/Lightbox'
import NotFound from './NotFound'
import { findEvent, longDate, pastEvents, shortDate } from '../data/events'

export default function EventDetail() {
  const { slug } = useParams()
  const event = findEvent(slug)
  const [open, setOpen] = useState<number | null>(null)
  if (!event) return <NotFound />

  const i = pastEvents.indexOf(event)
  const others = [
    { label: 'Serata precedente', event: pastEvents[i + 1] },
    { label: 'Serata successiva', event: pastEvents[i - 1] },
  ]

  return (
    <article className="detail" key={event.slug}>
      <header className="detail__head">
        <div className="detail__text">
          <BackLink to="/eventi">Tutte le serate</BackLink>
          <h1>{event.name}</h1>
          <p className="detail__date">{shortDate(event.date)}</p>
          <p className="detail__meta">
            {event.venue}, {longDate(event.date)}. {event.photos.length} foto.
          </p>
          {event.driveUrl && (
            <a className="btn" href={event.driveUrl} target="_blank" rel="noreferrer">Scarica da Google Drive</a>
          )}
        </div>
        {event.coverId && <DriveImg className="detail__cover" id={event.coverId} width={1400} loading="eager" />}
      </header>

      <Gallery photos={event.photos} onOpen={setOpen} cols={[3, 6]} />

      <nav className="pager" aria-label="Altre serate">
        {others.map(({ label, event: e }) =>
          e ? (
            <Link key={label} to={`/eventi/${e.slug}`} className="pager__link">
              {e.coverId && <DriveImg id={e.coverId} width={640} />}
              <span className="pager__text">
                <span>{label}</span>
                <strong>{e.name}</strong>
                <span>{e.venue}, {shortDate(e.date)}</span>
              </span>
            </Link>
          ) : null,
        )}
      </nav>

      <Lightbox photos={event.photos} index={open} onChange={setOpen} title={`${event.name} a ${event.venue}`} />
    </article>
  )
}
