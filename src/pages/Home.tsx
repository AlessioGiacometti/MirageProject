import { Link } from 'react-router-dom'
import DriveImg from '../components/DriveImg'
import Pulse from '../components/Pulse'
import Timeline from '../components/Timeline'
import { findEvent, pastEvents, pick, shortDate, venues } from '../data/events'
import { nextLabel } from '../data/nextEvent'

const [last, previous] = pastEvents

// foto sparse sul tavolo: posizione, larghezza e rotazione pensate a mano
const TABLE = [
  { slug: '2026-11-26-qubo-bubble-lemonade', i: 41, x: 4, y: 2, w: 23, r: -4 },
  { slug: '2026-11-06-corten', i: 94, x: 36, y: 8, w: 19, r: 3 },
  { slug: '2026-10-22-qubo-bubble', i: 64, x: 66, y: 0, w: 25, r: -2 },
  { slug: '2026-06-19-chiosco-in-contri', i: 48, x: 13, y: 52, w: 20, r: 5 },
  { slug: '2026-05-29-chiosco-in-contri', i: 62, x: 41, y: 46, w: 24, r: -3 },
  { slug: '2026-05-15-chiosco-in-contri', i: 14, x: 73, y: 53, w: 19, r: 4 },
]

export default function Home() {
  return (
    <>
      <section className="hero">
        <span className="hero__ghost" aria-hidden="true">Mirage</span>
        <DriveImg className="hero__photo" id={pick('2026-10-22-qubo-bubble', 0)} width={1400} loading="eager" />
        <a href="#inizio" className="hero__scroll" aria-label="Scorri all'inizio della storia">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <path id="giro" d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1-76 0" fill="none" />
            <text><textPath href="#giro" textLength="234">scorri per entrare nella notte </textPath></text>
          </svg>
          <span aria-hidden="true">↓</span>
        </a>

        <h1 className="hero__title">
          Bring<br />the pulse<br />back
        </h1>

        <div className="score">
          <Link to="/prossimo-evento" className="score__next">
            <span>Prossima serata</span>
            <strong>{nextLabel()}</strong>
          </Link>
          <p>Le ultime due</p>
          {[last, previous].map((e) => (
            <Link key={e.slug} to={`/eventi/${e.slug}`}>
              <span>{shortDate(e.date)}</span>
              <strong>{e.venue}</strong>
            </Link>
          ))}
        </div>
      </section>

      <Pulse />

      <Timeline />

      <section className="table">
        <h2>Chi c'era<br />se lo ricorda così.</h2>
        <ul>
          {TABLE.map((t) => {
            const e = findEvent(t.slug)!
            return (
              <li key={t.slug} style={{ '--x': `${t.x}%`, '--y': `${t.y}%`, '--w': `${t.w}%`, '--r': `${t.r}deg` } as React.CSSProperties}>
                <Link to={`/eventi/${t.slug}`}>
                  <DriveImg id={pick(t.slug, t.i)} width={700} />
                  <span>{e.venue}<small>{shortDate(e.date)}</small></span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="finale">
        <p>{venues.map((v) => v.name).join('. ')}.</p>
        <h2>La prossima<br />si accende qui</h2>
        <Link to="/prossimo-evento">{nextLabel()}</Link>
      </section>
    </>
  )
}
