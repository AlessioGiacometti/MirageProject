import { useEffect, useState } from 'react'
import EventPass from './EventPass'
import { signupAvailable, useSite, useView } from '../data/site'

const DAY = 86_400_000
const pad = (n: number) => String(n).padStart(2, '0')

/** Sezione della home sulla prossima serata: conto alla rovescia che pulsa e biglietto */
export default function NextBeat() {
  const { settings } = useSite()
  const view = useView()
  const ev = view.next
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const target = ev?.date ? new Date(`${ev.date}T${ev.doors || '22:30'}`).getTime() : null
  const left = target === null ? null : Math.max(0, target - now)
  const tonight = left === 0
  const count = left === null ? null : [
    [Math.floor(left / DAY), 'giorni'],
    [Math.floor(left / 3_600_000) % 24, 'ore'],
    [Math.floor(left / 60_000) % 60, 'minuti'],
    [Math.floor(left / 1000) % 60, 'secondi'],
  ] as const

  const signup = signupAvailable(ev, settings.signup)
  const edition = pad(view.past.length + 1)

  return (
    <section id="prossima" className="beat" data-state={left === null ? 'pausa' : tonight ? 'stanotte' : 'attesa'} aria-labelledby="beat-title">
      <p className="beat__kicker">Prossima serata<span>N. {edition}</span></p>

      <h2 id="beat-title" className="beat__title">
        {left === null ? 'Il battito è in pausa' : tonight ? 'Il battito è ripartito' : 'Il battito riparte tra'}
      </h2>

      {count && !tonight && (
        <p className="beat__count" aria-label={`Mancano ${count[0][0]} giorni, ${count[1][0]} ore e ${count[2][0]} minuti`}>
          {count.map(([n, label]) => (
            <span key={label} aria-hidden="true">
              <b>{pad(n)}</b>
              <small>{label}</small>
            </span>
          ))}
        </p>
      )}

      {left === null && <p className="beat__note">Stiamo chiudendo data e location. Appena è deciso, qui riprende a battere.</p>}
      {tonight && <p className="beat__note">Stanotte si balla. Ci vediamo dentro.</p>}

      {ev?.date ? (
        <div className="beat__pass">
          <EventPass ev={{ ...ev, date: ev.date }} edition={edition} signup={signup} tonight={tonight} />
        </div>
      ) : (
        settings.instagram && (
          <a className="beat__cta beat__follow" href={settings.instagram} target="_blank" rel="noreferrer">Seguici su Instagram</a>
        )
      )}
    </section>
  )
}
