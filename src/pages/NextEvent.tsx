import { Link } from 'react-router-dom'
import DriveImg from '../components/DriveImg'
import { longDate, pick, shortDate } from '../data/events'
import SignupForm from '../components/SignupForm'
import { nextEvent as ev, signupAvailable, socials } from '../data/nextEvent'

export default function NextEventPage() {
  const signup = signupAvailable(ev)
  return (
    <>
      <div className="next">
        <DriveImg className="next__photo" id={pick('2026-11-26-qubo-bubble-lemonade', 82)} width={1600} loading="eager" />
        <div className="next__body">
          <p className="next__label">Prossima serata</p>
          <h1>{ev.date ? shortDate(ev.date) : 'Data in arrivo'}</h1>

          {ev.date ? (
            <dl className="next__facts">
              <div>
                <dt>Quando</dt>
                <dd>{longDate(ev.date)}{ev.doors && `, apertura ${ev.doors}`}</dd>
              </div>
              <div>
                <dt>Dove</dt>
                <dd>{ev.venue ?? 'Location in arrivo'}{ev.address && <small>{ev.address}</small>}</dd>
              </div>
              {ev.lineup.length > 0 && (
                <div>
                  <dt>Line-up</dt>
                  <dd>{ev.lineup.join(', ')}</dd>
                </div>
              )}
              {ev.info && (
                <div>
                  <dt>Info</dt>
                  <dd>{ev.info}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="next__wait">
              Stiamo chiudendo data e location della prossima serata.{' '}
              {socials.instagram ? (
                <>Seguici su <a href={socials.instagram} target="_blank" rel="noreferrer">Instagram</a> per saperlo per primo.</>
              ) : (
                'Torna presto su questa pagina.'
              )}
            </p>
          )}

          <div className="next__actions">
            {signup && <a className="btn btn--main" href="#iscrizione">Iscriviti</a>}
            {ev.ticketUrl && <a className="btn btn--main" href={ev.ticketUrl} target="_blank" rel="noreferrer">Compra il biglietto</a>}
            <Link className="btn" to="/eventi">Guarda le serate passate</Link>
          </div>
        </div>
      </div>

      {signup && (
        <section className="signup" id="iscrizione" aria-labelledby="signup-title">
          <div className="signup__intro">
            <h2 id="signup-title">Mettiti<br />in lista</h2>
            <p>Lasciaci i tuoi dati e dicci come vieni. Ti scriviamo noi con i dettagli della serata.</p>
          </div>
          <SignupForm event={ev} />
        </section>
      )}
    </>
  )
}
