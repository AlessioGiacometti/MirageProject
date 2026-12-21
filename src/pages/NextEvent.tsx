import DotField from '../components/DotField'
import Pulse from '../components/Pulse'
import SignupForm from '../components/SignupForm'
import { dayMonth, longDate } from '../data/events'
import { lineupText, signupAvailable, useSite, useView } from '../data/site'

export default function NextEventPage() {
  const { settings } = useSite()
  const ev = useView().next
  const signup = signupAvailable(ev, settings.signup)
  const place = ev?.place
  const address = [place?.address, place?.city].filter(Boolean).join(', ')
  const lineup = ev ? lineupText(ev.lineup) : ''
  const hours = ev && [ev.doors && `Apertura ${ev.doors}`, ev.ends && `fine ${ev.ends}`].filter(Boolean).join(', ')

  return (
    <div className="night">
      <DotField />
      <header className="night__text">
        <p className="night__label">Prossima serata</p>
        {ev?.date ? (
          <>
            <h1>{dayMonth(ev.date)}<span>{ev.venue || 'Location in arrivo'}</span></h1>
            <p className="night__when">{longDate(ev.date)}{hours && <><br />{hours}</>}</p>
            {address && (
              <p>{place?.mapsUrl ? <a href={place.mapsUrl} target="_blank" rel="noreferrer">{address}</a> : address}</p>
            )}
            {lineup && <p className="night__lineup">{lineup}</p>}
            {ev.info && <p className="night__info">{ev.info}</p>}
            {ev.ticketUrl && <a className="night__ticket" href={ev.ticketUrl} target="_blank" rel="noreferrer">Compra il biglietto</a>}
          </>
        ) : (
          <>
            <h1>Data in arrivo</h1>
            <p className="night__info">
              Stiamo chiudendo data e location.{' '}
              {settings.instagram ? (
                <>Seguici su <a href={settings.instagram} target="_blank" rel="noreferrer">Instagram</a> per saperlo per primo.</>
              ) : (
                'Torna presto su questa pagina.'
              )}
            </p>
          </>
        )}
      </header>

      <Pulse className="night__pulse" />

      {signup && ev && (
        <section className="night__form" id="iscrizione" aria-labelledby="signup-title">
          <h2 id="signup-title">Mettiti in lista</h2>
          <SignupForm event={ev} />
        </section>
      )}
    </div>
  )
}
