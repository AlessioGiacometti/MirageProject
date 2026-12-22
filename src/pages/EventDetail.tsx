import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import BackLink from '../components/BackLink'
import DriveImg from '../components/DriveImg'
import Gallery from '../components/Gallery'
import Lightbox from '../components/Lightbox'
import NotFound from './NotFound'
import { longDate, shortDate } from '../data/events'
import { lineupText, photosZip, useView } from '../data/site'

export default function EventDetail() {
  const { slug } = useParams()
  const { past, findPast } = useView()
  const event = findPast(slug)
  const [open, setOpen] = useState<number | null>(null)
  if (!event) return <NotFound />

  const i = past.indexOf(event)
  const others = [
    { label: 'Serata precedente', event: past[i + 1] },
    { label: 'Serata successiva', event: past[i - 1] },
  ]
  const lineup = lineupText(event.lineup)
  const zip = photosZip(event.slug)

  return (
    <article className="detail" key={event.slug}>
      <header className="detail__head">
        <div className="detail__text">
          <BackLink to="/eventi">Tutte le serate</BackLink>
          <h1>{event.name}</h1>
          <p className="detail__date">{shortDate(event.date)}</p>
          <p className="detail__meta">
            {event.venue && `${event.venue}, `}{longDate(event.date)}. {event.photos.length} foto.
            {lineup && <><br />Line-up: {lineup}.</>}
          </p>
        </div>
        {event.cover && <DriveImg className="detail__cover" id={event.cover} width={1400} loading="eager" />}
      </header>

      <Gallery photos={event.photos} onOpen={setOpen} cols={[3, 6]} />

      {zip && event.photos.length > 0 && (
        <p className="detail__all">
          <a className="btn btn--main" href={zip} download>Scarica tutte le foto</a>
          <span>Un file zip con {event.photos.length} foto: può volerci qualche minuto, meglio col Wi-Fi. Per una foto sola, toccala e scaricala da lì.</span>
        </p>
      )}

      <nav className="pager" aria-label="Altre serate">
        {others.map(({ label, event: e }) =>
          e ? (
            <Link key={label} to={`/eventi/${e.slug}`} className="pager__link">
              {e.cover && <DriveImg id={e.cover} width={640} />}
              <span className="pager__text">
                <span>{label}</span>
                <strong>{e.name}</strong>
                <span>{e.venue}, {shortDate(e.date)}</span>
              </span>
            </Link>
          ) : null,
        )}
      </nav>

      <Lightbox photos={event.photos} start={open} onClose={() => setOpen(null)} title={`${event.name} a ${event.venue}`} />
    </article>
  )
}
