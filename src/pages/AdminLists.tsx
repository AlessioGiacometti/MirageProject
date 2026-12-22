import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import HoldButton from '../components/admin/HoldButton'
import { useStack } from '../components/admin/useStack'
import ModeSwitch from '../components/signup/ModeSwitch'
import { canManage, useRole } from '../data/admin'
import { adminEvents, type AdminEvent } from '../data/adminEvents'
import { messageOf } from '../data/api'
import { longDate, shortDate } from '../data/events'
import {
  deleteRegistration,
  getRegistrations,
  partySize,
  submitRegistration,
  type Registration,
  type StoredRegistration,
} from '../data/registrations'
import { useView } from '../data/site'

const stampFmt = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

const people = (l: StoredRegistration[]) => l.reduce((n, r) => n + partySize(r), 0)
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const summary = (l: StoredRegistration[]) =>
  l.length ? `${count(l.length, 'iscrizione', 'iscrizioni')}, ${count(people(l), 'persona', 'persone')}` : 'Nessuna iscrizione'

/** Una riga per persona: si apre in Excel (separatore ; e BOM per gli accenti) */
function exportCsv(event: AdminEvent, list: StoredRegistration[]) {
  const head = ['Tipo', 'Tavolo', 'Persone', 'Nome', 'Cognome', 'Referente', 'Email', 'Iscritto il']
  const rows = list.flatMap((r) => {
    const ref = `${r.firstName} ${r.lastName}`
    // il totale sta solo sulla riga di chi si è iscritto: la colonna si può sommare
    const own = [r.mode, r.mode === 'tavolo' ? r.tableName : '', String(partySize(r)), r.firstName, r.lastName, '', r.email, r.createdAt]
    const guests = r.mode === 'lista' ? r.guests.map((g) => ['lista', '', '', g.firstName, g.lastName, ref, '', r.createdAt]) : []
    return [own, ...guests]
  })
  // i nomi li scrive chiunque: un apostrofo davanti a = + - @ evita che Excel li esegua come formule
  const cell = (v: string) => `"${v.replace(/^(?=[=+\-@\t\r])/, "'").replaceAll('"', '""')}"`
  const csv = '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = `iscrizioni-${event.slug}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

// eventSlug viene sostituito con la serata selezionata
const SAMPLE: Registration[] = [
  { eventSlug: '', firstName: 'Giulia', lastName: 'Rossi', email: 'giulia@example.com', mode: 'lista', guests: [{ firstName: 'Marta', lastName: 'Bianchi' }, { firstName: 'Luca', lastName: 'Verdi' }] },
  { eventSlug: '', firstName: 'Marco', lastName: 'Neri', email: 'marco@example.com', mode: 'tavolo', tableName: 'Compleanno di Marco', tableSize: 8 },
  { eventSlug: '', firstName: 'Sara', lastName: 'Gallo', email: 'sara@example.com', mode: 'lista', guests: [] },
]

/**
 * Liste eventi: iscrizioni di tutte le serate. Password LETTURA o ADMIN;
 * eliminare solo ADMIN. Stesso schema di Gestione contenuti: righe con le
 * serate, accanto (o al loro posto, sul telefono) la lista di quella scelta.
 */
export default function AdminLists() {
  const view = useView()
  const events = useMemo(() => adminEvents(view), [view])
  const [all, setAll] = useState<StoredRegistration[] | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(
    () =>
      getRegistrations().then(
        (list) => {
          setAll(list)
          setError('')
        },
        (err) => setError(messageOf(err)),
      ),
    [],
  )
  useEffect(() => {
    load()
  }, [load])

  const { root, opened, current, open, close } = useStack<HTMLDivElement>('serata', events.map((e) => e.slug))
  const event = events.find((e) => e.slug === current)
  const of = (slug: string) => (all ?? []).filter((r) => r.eventSlug === slug)

  const group = (label: string, list: AdminEvent[]) =>
    list.length > 0 && (
      <section>
        <h2 className="rows__label">{label}</h2>
        <ul className="rows">
          {list.map((e) => (
            <li key={e.slug}>
              <button type="button" data-row={e.slug} aria-current={e.slug === current} onClick={() => open(e.slug)}>
                <b>{e.venue ?? e.name} <span>{e.date ? shortDate(e.date) : 'data in arrivo'}</span></b>
                <small>{all ? summary(of(e.slug)) : error ? 'Non disponibile' : 'Carico…'}</small>
              </button>
            </li>
          ))}
        </ul>
      </section>
    )

  return (
    <div className="admin cms">
      <title>Liste eventi - Area riservata - Mirage</title>
      <meta name="robots" content="noindex, nofollow" />
      <Link to="/admin" className="cms__up"><span aria-hidden="true">←</span> Area riservata</Link>
      <div className="cms__title"><h1>Liste eventi</h1></div>
      {error && (
        <p className="sf__error regs__error" role="alert">
          {error} <button type="button" className="admin__out" onClick={load}>Riprova</button>
        </p>
      )}

      {event ? (
        <div className="editor" ref={root} data-open={!!opened}>
          <div className="editor__list">
            {group('In arrivo', events.filter((e) => e.upcoming))}
            {group('Passate', events.filter((e) => !e.upcoming))}
          </div>
          <div className="editor__panes">
            {/* key: cambiando serata ricerca e filtro ripartono da zero */}
            <EventList key={event.slug} event={event} regs={all && of(event.slug)} failed={!!error} onBack={close} onChange={load} onError={setError} />
          </div>
        </div>
      ) : (
        <p className="admin__empty">Ancora nessuna serata pubblicata.</p>
      )}
    </div>
  )
}

type Filter = 'tutti' | 'lista' | 'tavolo'

type ListProps = {
  event: AdminEvent
  regs: StoredRegistration[] | null
  failed: boolean
  onBack: () => void
  onChange: () => Promise<void>
  onError: (message: string) => void
}

function EventList({ event, regs, failed, onBack, onChange, onError }: ListProps) {
  const manage = canManage(useRole())
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('tutti')
  const [adding, setAdding] = useState(false)

  const list = regs ?? []
  const byMode = (m: Filter) => (m === 'tutti' ? list : list.filter((r) => r.mode === m))
  // ogni parola cercata deve esserci: "rossi giulia" trova Giulia Rossi
  const words = query.trim().toLowerCase().split(/\s+/)
  const found = (r: StoredRegistration) => {
    const text = [r.firstName, r.lastName, r.email, ...(r.mode === 'tavolo' ? [r.tableName] : r.guests.flatMap((g) => [g.firstName, g.lastName]))].join(' ').toLowerCase()
    return words.every((w) => text.includes(w))
  }
  const shown = byMode(filter).filter(found)

  async function addSamples() {
    setAdding(true)
    await Promise.all(SAMPLE.map((s) => submitRegistration({ ...s, eventSlug: event.slug })))
    await onChange()
    setAdding(false)
  }

  async function remove(id: string) {
    try {
      await deleteRegistration(id)
      await onChange()
    } catch (err) {
      await onChange()
      onError(messageOf(err))
    }
  }

  return (
    <section className="pane" data-pane={event.slug} aria-label={`Iscrizioni ${event.venue ?? event.name}`}>
      <header className="pane__head">
        <button type="button" className="pane__back" onClick={onBack} aria-label="Torna all'elenco delle serate">←</button>
        <div>
          <h2>{event.venue ?? event.name}</h2>
          <p className="ed__hint">{[event.venue && event.name, event.date ? longDate(event.date) : 'Data in arrivo'].filter(Boolean).join(', ')}</p>
        </div>
      </header>

      {!regs ? (
        <p className="admin__empty">{failed ? 'Iscrizioni non disponibili.' : 'Carico…'}</p>
      ) : !list.length ? (
        <div className="regs__none">
          <p>{event.upcoming ? 'Ancora nessuna iscrizione per questa serata.' : 'Per questa serata non ci sono iscrizioni.'}</p>
          {/* finirebbero nel database vero: solo sul PC */}
          {import.meta.env.DEV && manage && event.upcoming && (
            <button type="button" className="btn" disabled={adding} onClick={addSamples}>{adding ? 'Aggiungo…' : 'Aggiungi iscrizioni di prova'}</button>
          )}
        </div>
      ) : (
        <div className="regs">
          {/* il filtro fa anche da riepilogo: i numeri sono persone, non iscrizioni */}
          <ModeSwitch<Filter>
            label="Chi mostrare, con il numero di persone"
            name="filtro"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'tutti', label: `Tutti ${people(list)}` },
              { value: 'lista', label: `Lista ${people(byMode('lista'))}` },
              { value: 'tavolo', label: `Tavoli ${people(byMode('tavolo'))}` },
            ]}
          />
          <label className="field">
            <span>Cerca</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="nome, email o tavolo" />
          </label>
          <div className="regs__bar">
            <p role="status">{summary(shown)}</p>
            <button type="button" className="btn" onClick={() => exportCsv(event, list)}>Esporta per Excel</button>
          </div>

          {shown.length ? (
            <ul className="regs__list">
              {shown.map((r) => <li key={r.id}><Entry r={r} onDelete={manage ? () => remove(r.id) : undefined} /></li>)}
            </ul>
          ) : (
            <p className="admin__empty">{query.trim() ? `Nessun risultato per “${query.trim()}”.` : filter === 'lista' ? 'Nessuno in lista.' : 'Nessun tavolo.'}</p>
          )}
        </div>
      )}
    </section>
  )
}

/** Un'iscrizione: da chiusa dice chi viene e in quanti, aperta i contatti */
function Entry({ r, onDelete }: { r: StoredRegistration; onDelete?: () => void }) {
  const n = partySize(r)
  const unnamed = r.mode === 'lista' && !r.guests.length && n > 1
  return (
    <details className="fold reg">
      <summary>
        <b>{r.firstName} {r.lastName}</b>
        <small data-mode={r.mode}>
          {r.mode === 'tavolo' ? `Tavolo ${r.tableName}` : r.guests.length ? `con ${r.guests.map((g) => `${g.firstName} ${g.lastName}`).join(', ')}` : unnamed ? 'In lista, nomi non richiesti' : 'In lista'}
        </small>
        <span className="reg__n">{n}<span className="sr-only"> {n === 1 ? 'persona' : 'persone'}</span></span>
      </summary>
      <div className="reg__more">
        <a href={`mailto:${r.email}`}>{r.email}</a>
        <p className="ed__hint">Iscrizione del {stampFmt.format(new Date(r.createdAt))}</p>
        {onDelete && <HoldButton onHold={onDelete}>Tieni premuto per eliminare</HoldButton>}
      </div>
    </details>
  )
}
