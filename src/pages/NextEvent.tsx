import { Link } from 'react-router-dom'
import DriveImg from '../components/DriveImg'
import { longDate, pick, shortDate } from '../data/events'
import { nextEvent as ev, socials } from '../data/nextEvent'

export default function NextEventPage() {
  return (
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
          {ev.ticketUrl && <a className="btn btn--main" href={ev.ticketUrl} target="_blank" rel="noreferrer">Compra il biglietto</a>}
          <Link className="btn" to="/eventi">Guarda le serate passate</Link>
        </div>
      </div>
    </div>
  )
}
