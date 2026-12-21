import { Link } from 'react-router-dom'
import DriveImg from '../components/DriveImg'
import { dayMonth, pastEvents, totalPhotos } from '../data/events'

export default function Events() {
  return (
    <div className="events">
      <header className="events__head">
        <h1>Le serate</h1>
        <p>{pastEvents.length} notti, {totalPhotos} foto. Il numero grande è quante ne ha lasciate ognuna.</p>
      </header>
      <ol>
        {pastEvents.map((e) => (
          <li key={e.slug}>
            <Link to={`/eventi/${e.slug}`}>
              {e.coverId && <DriveImg id={e.coverId} width={900} />}
              <span className="events__num">{e.photos.length}</span>
              <span className="events__name">{e.name}</span>
              <span className="events__meta">{e.venue}, {dayMonth(e.date)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}
