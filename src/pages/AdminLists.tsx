import { useCallback, useEffect, useMemo, useState } from 'react'
import AdminShell from '../components/AdminShell'
import EventDonut, { type Slice } from '../components/admin/EventDonut'
import RingCarousel from '../components/admin/RingCarousel'
import { canManage, currentRole } from '../data/admin'
import { ADMIN_EVENTS as EVENTS, type AdminEvent } from '../data/adminEvents'
import { shortDate } from '../data/events'
import {
  deleteRegistration,
  getRegistrations,
  partySize,
  submitRegistration,
  type Registration,
  type StoredRegistration,
} from '../data/registrations'

const stampFmt = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const stamp = (iso: string) => stampFmt.format(new Date(iso))

const totals = (list: StoredRegistration[]) => {
  const lists = list.filter((r) => r.mode === 'lista')
  const tables = list.filter((r) => r.mode === 'tavolo')
  const people = (l: StoredRegistration[]) => l.reduce((n, r) => n + partySize(r), 0)
  return { count: list.length, listPeople: people(lists), tables: tables.length, tablePeople: people(tables), all: people(list) }
}

/** Gli spicchi del donut: chi si è iscritto in lista, chi ha portato, chi sta ai tavoli */
const slicesOf = (list: StoredRegistration[]): Slice[] => {
  let refs = 0
  let guests = 0
  let tables = 0
  for (const r of list) {
    if (r.mode === 'lista') {
      refs += 1
      guests += r.guests.length
    } else tables += r.tableSize
  }
  return [
    { name: 'In lista', amount: refs, hue: '#ff5a1f' },
    { name: 'Accompagnatori', amount: guests, hue: '#ffb08a' },
    { name: 'Ai tavoli', amount: tables, hue: '#f0ebe1' },
  ]
}

/** Una riga per persona: si apre in Excel (separatore ; e BOM per gli accenti) */
function exportCsv(event: AdminEvent, list: StoredRegistration[]) {
  const head = ['Tipo', 'Tavolo', 'Nome', 'Cognome', 'Referente', 'Cellulare', 'Email', 'Iscritto il']
  const rows = list.flatMap((r) => {
    const ref = `${r.firstName} ${r.lastName}`
    const own = [r.mode, r.mode === 'tavolo' ? `${r.tableName} (${r.tableSize})` : '', r.firstName, r.lastName, '', r.phone, r.email, r.createdAt]
    const guests = r.mode === 'lista' ? r.guests.map((g) => ['lista', '', g.firstName, g.lastName, ref, '', '', r.createdAt]) : []
    return [own, ...guests]
  })
  const cell = (v: string) => `"${v.replaceAll('"', '""')}"`
  const csv = '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = `iscrizioni-${event.slug}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

// eventSlug viene sostituito con la serata selezionata
const SAMPLE: Registration[] = [
  { eventSlug: '', firstName: 'Giulia', lastName: 'Rossi', phone: '333 111 2233', email: 'giulia@example.com', mode: 'lista', guests: [{ firstName: 'Marta', lastName: 'Bianchi' }, { firstName: 'Luca', lastName: 'Verdi' }] },
  { eventSlug: '', firstName: 'Marco', lastName: 'Neri', phone: '347 555 6677', email: 'marco@example.com', mode: 'tavolo', tableName: 'Compleanno di Marco', tableSize: 8 },
  { eventSlug: '', firstName: 'Sara', lastName: 'Gallo', phone: '320 999 0011', email: 'sara@example.com', mode: 'lista', guests: [] },
]

/** Liste eventi: iscrizioni di tutte le serate. Password LETTURA o ADMIN; eliminare solo ADMIN */
export default function AdminLists() {
  const manage = canManage(currentRole())
  const [all, setAll] = useState<StoredRegistration[] | null>(null)
  const [index, setIndex] = useState(0)
  const [query, setQuery] = useState('')

  const load = useCallback(() => getRegistrations().then(setAll), [])
  useEffect(() => {
    load()
  }, [load])

  const bySlug = useMemo(() => {
    const m = new Map<string, StoredRegistration[]>()
    for (const r of all ?? []) m.set(r.eventSlug, [...(m.get(r.eventSlug) ?? []), r])
    return m
  }, [all])

  const event = EVENTS[index]
  const selected = event?.slug ?? ''
  const regs = bySlug.get(selected) ?? []
  const detail = (e: AdminEvent) => {
    const n = totals(bySlug.get(e.slug) ?? [])
    return n.count ? `${n.count} iscrizioni - ${n.all} persone` : 'nessuna iscrizione'
  }
  const q = query.trim().toLowerCase()
  const shown = q
    ? regs.filter((r) =>
        [r.firstName, r.lastName, r.email, r.phone, r.mode === 'tavolo' ? r.tableName : '', ...(r.mode === 'lista' ? r.guests.flatMap((g) => [g.firstName, g.lastName]) : [])]
          .join(' ')
          .toLowerCase()
          .includes(q),
      )
    : regs
  const t = totals(regs)

  async function remove(r: StoredRegistration) {
    if (!confirm(`Eliminare l'iscrizione di ${r.firstName} ${r.lastName}?`)) return
    await deleteRegistration(r.id)
    load()
  }

  async function addSamples() {
    await Promise.all(SAMPLE.map((s) => submitRegistration({ ...s, eventSlug: selected })))
    load()
  }

  return (
    <AdminShell title="Liste eventi">

      <div className="admin__carousel">
        <RingCarousel events={EVENTS} index={index} onIndex={setIndex} detail={detail} />
      </div>

        <section className="admin__panel">
          {event && (
            <>
              <div className="admin__title">
                <h2>{event.venue ?? event.name}</h2>
                <p>{[event.name, event.date && shortDate(event.date), `${t.count} iscrizioni`].filter(Boolean).join(' - ')}</p>
              </div>

              <div className="admin__body">
                {/* key: cambiando serata il donut riparte e gli spicchi ricadono nell'anello */}
                <EventDonut key={`${selected}:${regs.length}`} title="Persone" slices={slicesOf(regs)} />
                <div className="admin__main">

              <div className="admin__tools">
                <label className="field admin__search">
                  <span>Cerca</span>
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="nome, email, tavolo…" />
                </label>
                <button type="button" className="btn" disabled={!regs.length} onClick={() => exportCsv(event, regs)}>Esporta per Excel</button>
                {manage && !regs.length && event.upcoming && (
                  <button type="button" className="btn" onClick={addSamples}>Aggiungi iscrizioni di prova</button>
                )}
              </div>

              {all === null ? (
                <p className="admin__empty">Carico…</p>
              ) : !regs.length ? (
                <p className="admin__empty">
                  {event.upcoming ? 'Ancora nessuna iscrizione per questa serata.' : 'Per questa serata il form non esisteva: nessuna iscrizione.'}
                </p>
              ) : !shown.length ? (
                <p className="admin__empty">Nessun risultato per “{query}”.</p>
              ) : (
                <ul className="admin__list">
                  {shown.map((r) => (
                    <li key={r.id}>
                      <div className="admin__who">
                        <span className="admin__mode" data-mode={r.mode}>{r.mode === 'lista' ? 'Lista' : 'Tavolo'}</span>
                        <b>{r.firstName} {r.lastName}</b>
                        <span className="admin__size">{partySize(r)} {partySize(r) === 1 ? 'persona' : 'persone'}</span>
                      </div>
                      <p className="admin__contacts">
                        <a href={`tel:${r.phone.replace(/\s/g, '')}`}>{r.phone}</a>
                        <a href={`mailto:${r.email}`}>{r.email}</a>
                        <span>{stamp(r.createdAt)}</span>
                      </p>
                      {r.mode === 'tavolo' && <p className="admin__extra">Tavolo “{r.tableName}”</p>}
                      {r.mode === 'lista' && r.guests.length > 0 && (
                        <ol className="admin__extra">
                          {r.guests.map((g, i) => <li key={i}>{g.firstName} {g.lastName}</li>)}
                        </ol>
                      )}
                      {manage && (
                        <button type="button" className="admin__delete" onClick={() => remove(r)} aria-label={`Elimina l'iscrizione di ${r.firstName} ${r.lastName}`}>
                          Elimina
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
                </div>
              </div>
            </>
          )}
        </section>
    </AdminShell>
  )
}
