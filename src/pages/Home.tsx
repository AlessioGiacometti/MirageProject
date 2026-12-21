import { Link } from 'react-router-dom'
import DriveImg from '../components/DriveImg'
import NextBeat from '../components/NextBeat'
import Pulse from '../components/Pulse'
import Timeline from '../components/Timeline'
import { shortDate } from '../data/events'
import { nextLabel, useSite, useView } from '../data/site'

/** Foto e loro posizione si scelgono in Admin > Gestione contenuti > Home */
export default function Home() {
  const { home } = useSite()
  const view = useView()
  const lastTwo = view.past.slice(0, 2)

  return (
    <>
      <section className="hero">
        <span className="hero__ghost" aria-hidden="true">Mirage</span>
        {home.hero && <DriveImg className="hero__photo" id={home.hero} width={1400} loading="eager" />}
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
            <strong>{nextLabel(view.next)}</strong>
          </Link>
          {lastTwo.length > 0 && <p>{lastTwo.length === 1 ? "L'ultima" : 'Le ultime due'}</p>}
          {lastTwo.map((e) => (
            <Link key={e.slug} to={`/eventi/${e.slug}`}>
              <span>{shortDate(e.date)}</span>
              <strong>{e.venue}</strong>
            </Link>
          ))}
        </div>
      </section>

      <Pulse />

      <Timeline />

      {home.table.length > 0 && (
        <section className="table">
          <h2>Chi c'era<br />se lo ricorda così.</h2>
          <ul>
            {home.table.map((t) => {
              const e = view.eventOfPhoto(t.photoId)
              const photo = <DriveImg id={t.photoId} width={700} />
              return (
                <li key={t.photoId} style={{ '--x': `${t.x}%`, '--y': `${t.y}%`, '--w': `${t.w}%`, '--r': `${t.r}deg` } as React.CSSProperties}>
                  {e ? (
                    <Link to={`/eventi/${e.slug}`}>
                      {photo}
                      <span>{e.venue}<small>{shortDate(e.date)}</small></span>
                    </Link>
                  ) : (
                    <a>{photo}</a>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <NextBeat />
    </>
  )
}
