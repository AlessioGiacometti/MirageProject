import { Link } from 'react-router-dom'
import HazeWordmark from '../components/HazeWordmark'
import PhotoStrip from '../components/PhotoStrip'
import EventRows from '../components/EventRows'
import { pastEvents, shortDate } from '../data/events'
import { nextEvent } from '../data/nextEvent'

export default function Home() {
  const venues = new Set(pastEvents.map((e) => e.venue)).size
  const photos = pastEvents.reduce((n, e) => n + e.photos.length, 0)

  return (
    <>
      <section className="hero">
        <HazeWordmark />
        <div className="hero__foot">
          <p className="hero__claim">Bring the pulse back</p>
          <Link to="/prossimo-evento" className="hero__next">
            <span className="pulse-dot" aria-hidden="true" />
            <span>
              Prossima serata
              <strong>
                {nextEvent.date ? `${shortDate(nextEvent.date)}${nextEvent.venue ? `, ${nextEvent.venue}` : ''}` : 'Data in arrivo'}
              </strong>
            </span>
          </Link>
        </div>
      </section>

      <PhotoStrip events={pastEvents} />

      <section className="intro">
        <p>
          {pastEvents.length} serate, {venues} posti diversi, {photos} foto. Mirage cambia location ogni volta e si porta
          dietro la stessa idea: riportare il battito in pista.
        </p>
      </section>

      <section className="archive" aria-labelledby="archive-title">
        <div className="archive__head">
          <h2 id="archive-title">Le serate</h2>
          <Link to="/eventi">Tutte le foto</Link>
        </div>
        <EventRows events={pastEvents} />
      </section>
    </>
  )
}
