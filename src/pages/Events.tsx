import { Link } from 'react-router-dom'
import DriveImg from '../components/DriveImg'
import { longDate } from '../data/events'
import { useView } from '../data/site'

export default function Events() {
  const { past, venues } = useView()
  return (
    <div className="events">
      <header className="events__head">
        <h1>Ogni notte<br />un battito</h1>
        <p>{past.length} notti in {venues.length} posti diversi, e ognuna ha suonato a modo suo. Scegline una e torna in pista.</p>
      </header>
      <ol>
        {past.map((e) => (
          <li key={e.slug}>
            <Link to={`/eventi/${e.slug}`}>
              {e.cover && <DriveImg id={e.cover} width={900} />}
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
