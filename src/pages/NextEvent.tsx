import { Link } from 'react-router-dom'
import { longDate, shortDate } from '../data/events'
import { nextEvent as ev, socials } from '../data/nextEvent'

export default function NextEventPage() {
  const announced = Boolean(ev.date)

  return (
    <div className="page next">
      <header className="next__head">
        <p className="next__label">
          <span className="pulse-dot" aria-hidden="true" />
          Prossimo evento
        </p>
        <h1 className="next__date">{announced ? shortDate(ev.date!) : 'Data in arrivo'}</h1>
      </header>

      {announced ? (
        <dl className="next__facts">
          <div>
            <dt>Quando</dt>
            <dd className="cap">
              {longDate(ev.date!)}
              {ev.doors && `, apertura ${ev.doors}`}
            </dd>
          </div>
          <div>
            <dt>Dove</dt>
            <dd>
              {ev.venue ?? 'Location in arrivo'}
              {ev.address && <span className="next__addr">{ev.address}</span>}
            </dd>
          </div>
          {ev.lineup.length > 0 && (
            <div>
              <dt>Line-up</dt>
              <dd>
                <ul className="next__lineup">
                  {ev.lineup.map((a) => <li key={a}>{a}</li>)}
                </ul>
              </dd>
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
          Stiamo chiudendo data e location della prossima serata.
          {socials.instagram ? (
            <> Seguici su <a href={socials.instagram} target="_blank" rel="noreferrer">Instagram</a> per saperlo per primo.</>
          ) : (
            ' Torna presto su questa pagina.'
          )}
        </p>
      )}

      <div className="next__actions">
        {ev.ticketUrl && (
          <a href={ev.ticketUrl} className="btn btn--hot" target="_blank" rel="noreferrer">
            Compra il biglietto
          </a>
        )}
        <Link to="/eventi" className="btn">Guarda le foto delle serate passate</Link>
      </div>
    </div>
  )
}
