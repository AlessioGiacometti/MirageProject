import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import SignupReceipt from './SignupReceipt'
import ModeSwitch from './signup/ModeSwitch'
import PeoplePicker from './signup/PeoplePicker'
import SendButton, { type SendStatus } from './signup/SendButton'
import TextField from './signup/TextField'
import { useSite, type ShownEvent } from '../data/site'
import { partySize, submitRegistration, type Guest, type Registration } from '../data/registrations'

type Mode = Registration['mode']
type Done = { name: string; mode: Mode; size: number }

/** Il tempo di vedere la spunta prima che il form lasci il posto alla ricevuta */
const CHEER = 800

/** Regole del form (Lista/Tavolo, quante persone, nomi sì/no): Admin > Impostazioni */
export default function SignupForm({ event }: { event: ShownEvent }) {
  const rules = useSite().settings.signup
  const both = rules.lista && rules.tavolo
  const [status, setStatus] = useState<SendStatus>('idle')
  const [error, setError] = useState('')
  const [done, setDone] = useState<Done | null>(null)
  const [chosen, setMode] = useState<Mode>('lista')
  const mode: Mode = both ? chosen : rules.lista ? 'lista' : 'tavolo'
  const [listSize, setListSize] = useState(1)
  const [tableSize, setTableSize] = useState(Math.max(rules.tableMin, Math.min(4, rules.tableMax)))
  const [me, setMe] = useState({ firstName: '', lastName: '' })
  // tenuti tutti, così se riduci e poi riaumenti i nomi già scritti restano
  const [guests, setGuests] = useState<Guest[]>(() => Array.from({ length: 49 }, () => ({ firstName: '', lastName: '' })))

  // il form sparisce e la pagina si accorcia: si torna alla conferma, che altrimenti finisce fuori vista
  useEffect(() => {
    if (done) document.getElementById('iscrizione')?.scrollIntoView()
  }, [done])

  const setGuest = (i: number, field: keyof Guest, value: string) =>
    setGuests((g) => g.map((x, j) => (j === i ? { ...x, [field]: value } : x)))

  const list = Math.min(listSize, rules.listMax)
  const table = Math.min(Math.max(tableSize, rules.tableMin), rules.tableMax)
  const size = mode === 'lista' ? list : table
  const askNames = mode === 'lista' && rules.guestNames && list > 1

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (status === 'pending' || status === 'success') return
    const form = e.currentTarget
    // ogni campo sbagliato mostra il suo motivo; si va sul primo
    if (!form.checkValidity()) return form.querySelector<HTMLInputElement>('input:invalid')?.focus()

    const f = new FormData(form)
    const text = (k: string) => String(f.get(k) ?? '').trim()

    // campo nascosto anti-spam: se è compilato è un bot, fingiamo che sia andata bene
    if (text('website')) return setDone({ name: '', mode, size })

    const base = { eventSlug: event.slug, firstName: me.firstName.trim(), lastName: me.lastName.trim(), email: text('email') }
    const registration: Registration =
      mode === 'lista'
        ? rules.guestNames
          ? { ...base, mode, guests: guests.slice(0, list - 1).map((g) => ({ firstName: g.firstName.trim(), lastName: g.lastName.trim() })) }
          : { ...base, mode, guests: [], size: list }
        : { ...base, mode, tableName: text('tableName'), tableSize: table }

    setStatus('pending')
    setError('')
    const result = await submitRegistration(registration)
    if (!result.ok) {
      setStatus('error')
      return setError(result.error)
    }
    setStatus('success')
    setTimeout(() => setDone({ name: base.firstName, mode, size: partySize(registration) }), CHEER)
  }

  if (done) return <SignupReceipt event={event} {...done} />

  return (
    <form className="sf" onSubmit={onSubmit} noValidate>
      {both && (
        <ModeSwitch
          label="Come vieni"
          name="mode"
          value={mode}
          options={[{ value: 'lista', label: 'Lista' }, { value: 'tavolo', label: 'Tavolo' }]}
          onChange={setMode}
        />
      )}

      {mode === 'lista'
        ? rules.listMax > 1 && <PeoplePicker key="lista" label="Quanti siete" value={list} min={1} max={rules.listMax} onChange={setListSize} />
        : <PeoplePicker key="tavolo" label="Quanti sarete" value={table} min={rules.tableMin} max={rules.tableMax} onChange={setTableSize} />}

      <div className="sf__grid">
        <TextField label="Nome" hint="Scrivi il tuo nome" name="firstName" required autoComplete="given-name" value={me.firstName} onChange={(e) => setMe({ ...me, firstName: e.target.value })} />
        <TextField label="Cognome" hint="Scrivi il cognome" name="lastName" required autoComplete="family-name" value={me.lastName} onChange={(e) => setMe({ ...me, lastName: e.target.value })} />
        <TextField label="Email" hint="Email non valida" name="email" type="email" required autoComplete="email" />
      </div>

      {mode === 'tavolo' && <TextField label="Nome del tavolo" hint="Dai un nome al tavolo" name="tableName" required maxLength={40} placeholder="es. Compleanno di Giulia" />}

      {askNames && (
        <fieldset className="sf__guests">
          <legend>Chi viene con te</legend>
          {guests.slice(0, list - 1).map((g, i) => (
            <div key={i} className="sf__grid">
              <TextField label={`Nome ${i + 2}`} hint="Manca il nome" autoComplete="off" value={g.firstName} onChange={(e) => setGuest(i, 'firstName', e.target.value)} required />
              <TextField label={`Cognome ${i + 2}`} hint="Manca il cognome" autoComplete="off" value={g.lastName} onChange={(e) => setGuest(i, 'lastName', e.target.value)} required />
            </div>
          ))}
        </fieldset>
      )}

      {/* anti-spam: invisibile alle persone, i bot lo compilano */}
      <input className="sf__trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      {error && <p className="sf__error" role="alert">{error}</p>}
      <SendButton status={status}>{mode === 'lista' ? 'Mettimi in lista' : 'Richiedi il tavolo'}</SendButton>
      <p className="sf__privacy">Inviando confermi di aver letto l'<Link to="/privacy" target="_blank">informativa privacy</Link>.</p>
    </form>
  )
}
