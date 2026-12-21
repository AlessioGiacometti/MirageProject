import { useState, type FormEvent } from 'react'
import { SIGNUP, type NextEvent } from '../data/nextEvent'
import { partySize, submitRegistration, type Guest, type Registration } from '../data/registrations'

type Mode = Registration['mode']
type Status = { kind: 'idle' | 'sending' } | { kind: 'done'; name: string; mode: Mode; size: number } | { kind: 'error'; message: string }

const pad = (n: number) => String(n).padStart(2, '0')

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Una persona in meno">−</button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Una persona in più">+</button>
    </div>
  )
}

export default function SignupForm({ event }: { event: NextEvent }) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [mode, setMode] = useState<Mode>('lista')
  const [listSize, setListSize] = useState(SIGNUP.list.min)
  const [tableSize, setTableSize] = useState(4)
  // tenuti tutti, così se riduci e poi riaumenti i nomi già scritti restano
  const [guests, setGuests] = useState<Guest[]>(() => Array.from({ length: SIGNUP.list.max - 1 }, () => ({ firstName: '', lastName: '' })))

  const setGuest = (i: number, field: keyof Guest, value: string) =>
    setGuests((g) => g.map((x, j) => (j === i ? { ...x, [field]: value } : x)))

  const size = mode === 'lista' ? listSize : tableSize

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const text = (k: string) => String(f.get(k) ?? '').trim()

    // campo nascosto anti-spam: se è compilato è un bot, fingiamo che sia andata bene
    if (text('website')) return setStatus({ kind: 'done', name: '', mode, size })

    const base = { eventSlug: event.slug, firstName: text('firstName'), lastName: text('lastName'), phone: text('phone'), email: text('email') }
    const registration: Registration =
      mode === 'lista'
        ? { ...base, mode, guests: guests.slice(0, listSize - 1).map((g) => ({ firstName: g.firstName.trim(), lastName: g.lastName.trim() })) }
        : { ...base, mode, tableName: text('tableName'), tableSize }

    setStatus({ kind: 'sending' })
    const result = await submitRegistration(registration)
    setStatus(result.ok ? { kind: 'done', name: base.firstName, mode, size: partySize(registration) } : { kind: 'error', message: result.error })
  }

  if (status.kind === 'done') {
    return (
      <div className="signup__done" role="status">
        <p className="signup__big">Ci sei{status.name && `, ${status.name}`}.</p>
        <p>
          {status.mode === 'lista'
            ? status.size === 1 ? 'Sei in lista.' : `Siete in lista in ${status.size}.`
            : `Richiesta tavolo per ${status.size} persone ricevuta.`}{' '}
          Ti scriveremo per confermare.
        </p>
      </div>
    )
  }

  const sending = status.kind === 'sending'

  return (
    <form className="signup__form" onSubmit={onSubmit}>
      <fieldset className="signup__step">
        <legend><span>01</span>Chi sei</legend>
        <div className="signup__grid">
          <label className="field">
            <span>Nome</span>
            <input name="firstName" required autoComplete="given-name" />
          </label>
          <label className="field">
            <span>Cognome</span>
            <input name="lastName" required autoComplete="family-name" />
          </label>
          <label className="field">
            <span>Cellulare</span>
            <input name="phone" type="tel" required autoComplete="tel" inputMode="tel" pattern="[0-9 +().\-]{6,}" title="Un numero di cellulare valido" />
          </label>
          <label className="field">
            <span>Email</span>
            <input name="email" type="email" required autoComplete="email" />
          </label>
        </div>
      </fieldset>

      <fieldset className="signup__step">
        <legend><span>02</span>Come vieni</legend>
        <div className="choice">
          <label>
            <input type="radio" name="mode" value="lista" checked={mode === 'lista'} onChange={() => setMode('lista')} />
            <b>Lista</b>
            <small>Nome in lista all'ingresso, da 1 a {SIGNUP.list.max} persone</small>
          </label>
          <label>
            <input type="radio" name="mode" value="tavolo" checked={mode === 'tavolo'} onChange={() => setMode('tavolo')} />
            <b>Tavolo</b>
            <small>Un tavolo riservato per il tuo gruppo</small>
          </label>
        </div>
      </fieldset>

      {mode === 'lista' ? (
        <fieldset className="signup__step">
          <legend><span>03</span>Quanti siete in lista</legend>
          <div className="signup__count">
            <Stepper label="Persone in lista" value={listSize} min={SIGNUP.list.min} max={SIGNUP.list.max} onChange={setListSize} />
            <p>{listSize === 1 ? 'Solo tu' : `Tu e altre ${listSize - 1} ${listSize === 2 ? 'persona' : 'persone'}`}</p>
          </div>
          {listSize > 1 && (
            <ol className="guests">
              {guests.slice(0, listSize - 1).map((g, i) => (
                <li key={i}>
                  <span className="guests__n" aria-hidden="true">{pad(i + 2)}</span>
                  <label className="field">
                    <span>Nome</span>
                    <input value={g.firstName} onChange={(e) => setGuest(i, 'firstName', e.target.value)} required aria-label={`Nome della persona ${i + 2}`} />
                  </label>
                  <label className="field">
                    <span>Cognome</span>
                    <input value={g.lastName} onChange={(e) => setGuest(i, 'lastName', e.target.value)} required aria-label={`Cognome della persona ${i + 2}`} />
                  </label>
                </li>
              ))}
            </ol>
          )}
        </fieldset>
      ) : (
        <fieldset className="signup__step">
          <legend><span>03</span>Il tuo tavolo</legend>
          <div className="signup__grid">
            <label className="field">
              <span>Nome del tavolo</span>
              <input name="tableName" required maxLength={40} placeholder="es. Compleanno di Giulia" />
            </label>
            <div className="field">
              <span>Quanti sarete</span>
              <div className="signup__count">
                <Stepper label="Persone al tavolo" value={tableSize} min={SIGNUP.table.min} max={SIGNUP.table.max} onChange={setTableSize} />
                <p>persone, te compreso</p>
              </div>
            </div>
          </div>
        </fieldset>
      )}

      {/* anti-spam: invisibile alle persone, i bot lo compilano */}
      <input className="signup__trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      {status.kind === 'error' && <p className="signup__error" role="alert">{status.message}</p>}

      <div className="signup__submit">
        <button className="btn btn--main" type="submit" disabled={sending}>
          {sending ? 'Invio…' : mode === 'lista' ? 'Mettimi in lista' : 'Richiedi il tavolo'}
        </button>
        <p>{size} {size === 1 ? 'persona' : 'persone'} - Inviando accetti l'informativa privacy.</p>
      </div>
    </form>
  )
}
