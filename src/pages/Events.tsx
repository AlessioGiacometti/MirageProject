import { Link } from 'react-router-dom'
import DriveImg from '../components/DriveImg'
import { longDate, pastEvents, venues } from '../data/events'

export default function Events() {
  return (
    <div className="events">
      <header className="events__head">
        <h1>Ogni notte<br />un battito</h1>
        <p>{pastEvents.length} notti in {venues.length} posti diversi, e ognuna ha suonato a modo suo. Scegline una e torna in pista.</p>
      </header>
      <ol>
        {pastEvents.map((e) => (
          <li key={e.slug}>
            <Link to={`/eventi/${e.slug}`}>
              {e.coverId && <DriveImg id={e.coverId} width={900} />}
              <span className="events__name">{e.name}</span>
              <span className="events__date">{longDate(e.date)}<span>{e.venue}</span></span>
              <span className="events__photos">{e.photos.length} foto</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}
