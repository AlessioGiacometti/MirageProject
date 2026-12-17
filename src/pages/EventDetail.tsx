import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ImageGallery from '../components/ImageGallery'
import Lightbox from '../components/Lightbox'
import NotFound from './NotFound'
import { findEvent, longDate, pastEvents, shortDate } from '../data/events'

export default function EventDetail() {
  const { slug } = useParams()
  const event = findEvent(slug)
  const [open, setOpen] = useState<number | null>(null)

  if (!event) return <NotFound />

  const i = pastEvents.indexOf(event)
  const newer = pastEvents[i - 1]
  const older = pastEvents[i + 1]
  const title = `${event.name} a ${event.venue}`

  return (
    <div className="page page--ink">
      <header className="event-head">
        <Link to="/eventi" className="back">Tutti gli eventi</Link>
        <p className="event-head__date">{shortDate(event.date)}</p>
        <h1>{event.name}</h1>
        <p className="event-head__meta">
          {event.venue}, <span className="cap">{longDate(event.date)}</span>. {event.photos.length} foto.
          {event.driveUrl && (
            <>
              {' '}
              <a href={event.driveUrl} target="_blank" rel="noreferrer">Scarica da Google Drive</a>
            </>
          )}
        </p>
      </header>

      <ImageGallery key={event.slug} photos={event.photos} onOpen={setOpen} />

      <nav className="event-pager" aria-label="Altre serate">
        {older ? (
          <Link to={`/eventi/${older.slug}`} className="event-pager__prev">
            <span>Serata precedente</span>
            {older.name}, {older.venue}
          </Link>
        ) : <span />}
        {newer && (
          <Link to={`/eventi/${newer.slug}`} className="event-pager__next">
            <span>Serata successiva</span>
            {newer.name}, {newer.venue}
          </Link>
        )}
      </nav>

      <Lightbox photos={event.photos} index={open} onChange={setOpen} title={title} />
    </div>
  )
}
