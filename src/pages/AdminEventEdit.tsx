import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import DriveImg from '../components/DriveImg'
import ContentPage from '../components/admin/ContentPage'
import Editor, { type SaveError, type Section } from '../components/admin/Editor'
import HoldButton from '../components/admin/HoldButton'
import PhotoPicker from '../components/admin/PhotoPicker'
import { Toggle } from '../components/admin/Form'
import { messageOf } from '../data/api'
import { dayMonth, driveFolderUrl, parseDriveFolder, shortDate, slugify } from '../data/events'
import {
  blankEvent,
  fetchDrivePhotos,
  isPast,
  newSlug,
  saveSite,
  useSite,
  useView,
  type LineupItem,
  type SiteEvent,
  type Venue,
  same,
} from '../data/site'

const NEW_VENUE = '__nuova'

/** Crea (/serate/nuova) o modifica una serata */
export default function AdminEventEdit() {
  const { slug } = useParams()
  const site = useSite()
  const original = site.events.find((e) => e.slug === slug)
  if (slug !== 'nuova' && !original) {
    return (
      <ContentPage title="Serata non trovata">
        <p className="admin__empty">Questa serata non esiste, forse è stata eliminata.</p>
      </ContentPage>
    )
  }
  return <EventEditor key={slug} original={original ?? null} />
}

type Sync = { kind: 'idle' | 'busy' } | { kind: 'ok'; n: number } | { kind: 'error'; message: string }

function EventEditor({ original }: { original: SiteEvent | null }) {
  const site = useSite()
  const view = useView()
  const navigate = useNavigate()
  const [blank] = useState(blankEvent)
  const start = original ?? blank

  const [ev, setEv] = useState(start)
  const [venues, setVenues] = useState(site.venues)
  const [driveText, setDriveText] = useState(start.driveFolder ? driveFolderUrl(start.driveFolder) : '')
  const [sync, setSync] = useState<Sync>({ kind: 'idle' })
  const [picking, setPicking] = useState(false)

  const set = (patch: Partial<SiteEvent>) => setEv((e) => ({ ...e, ...patch }))

  const folder = parseDriveFolder(driveText) ?? (driveText.trim() ? driveText : '')
  const dirty = !same({ ...ev, driveFolder: folder }, start) || !same(venues, site.venues)
  const past = isPast(ev)

  /* location */
  const venue = venues.find((v) => v.id === ev.venueId)
  const known = (id: string) => site.venues.some((v) => v.id === id)
  const sharedWith = venue ? site.events.filter((e) => e.venueId === venue.id && e.slug !== ev.slug).length : 0
  const setVenue = (patch: Partial<Venue>) => setVenues((all) => all.map((v) => (v.id === ev.venueId ? { ...v, ...patch } : v)))
  const chooseVenue = (id: string) => {
    if (id !== NEW_VENUE) return set({ venueId: id || null })
    const fresh: Venue = { id: `tmp-${Date.now().toString(36)}`, name: '', address: '', city: '', mapsUrl: '' }
    setVenues((all) => [...all.filter((v) => known(v.id)), fresh])
    set({ venueId: fresh.id })
  }

  /* line-up */
  const setLineup = (lineup: LineupItem[]) => set({ lineup })
  const moveArtist = (i: number, d: number) => {
    const l = [...ev.lineup]
    ;[l[i], l[i + d]] = [l[i + d], l[i]]
    setLineup(l)
  }

  /* foto */
  const cover = ev.photos.includes(ev.coverId) ? ev.coverId : ev.photos[0]
  async function loadPhotos() {
    const id = parseDriveFolder(driveText)
    if (!id) return setSync({ kind: 'error', message: 'Incolla prima il link della cartella Drive.' })
    setSync({ kind: 'busy' })
    try {
      const photos = await fetchDrivePhotos(id)
      set({ photos, coverId: photos.includes(ev.coverId) ? ev.coverId : '' })
      setSync({ kind: 'ok', n: photos.length })
    } catch (err) {
      setSync({ kind: 'error', message: messageOf(err) })
    }
  }

  async function onSave(): Promise<SaveError | void> {
    const driveId = parseDriveFolder(driveText)
    if (driveText.trim() && !driveId) return { section: 'foto', message: 'Il link alla cartella Drive non sembra valido: copialo dalla barra degli indirizzi della cartella.' }
    if (venue && !venue.name.trim()) return { section: 'location', message: 'Dai un nome alla location.' }

    // le location nuove prendono un id leggibile; quelle lasciate vuote spariscono
    const ids = new Set(site.venues.map((v) => v.id))
    let venueId = ev.venueId
    const nextVenues = venues
      .filter((v) => known(v.id) || v.name.trim())
      .map((v) => {
        if (known(v.id)) return v
        let id = slugify(v.name) || 'location'
        for (let n = 2; ids.has(id); n++) id = `${slugify(v.name)}-${n}`
        ids.add(id)
        if (v.id === venueId) venueId = id
        return { ...v, id, name: v.name.trim() }
      })
    if (venueId && !nextVenues.some((v) => v.id === venueId)) venueId = null

    const venueName = nextVenues.find((v) => v.id === venueId)?.name ?? ''
    const slug = original?.slug ?? newSlug(site, ev, venueName)
    const next: SiteEvent = {
      ...ev,
      slug,
      venueId,
      name: ev.name.trim(),
      driveFolder: driveId ?? '',
      lineup: ev.lineup.map((a) => ({ name: a.name.trim(), time: a.time })).filter((a) => a.name),
    }
    const events = original ? site.events.map((x) => (x.slug === original.slug ? next : x)) : [next, ...site.events]
    await saveSite({ ...site, venues: nextVenues, events })

    if (!original) return void navigate(`/admin/contenuti/serate/${slug}`, { replace: true, state: { created: true } })
    setEv(next)
    setVenues(nextVenues)
  }

  const [stuck, setStuck] = useState('')
  async function remove() {
    if (!original) return
    try {
      await saveSite({ ...site, events: site.events.filter((e) => e.slug !== original.slug) })
    } catch (err) {
      return setStuck(messageOf(err))
    }
    navigate('/admin/contenuti/serate', { replace: true })
  }

  const publicUrl = !original?.published ? null : past ? `/eventi/${original.slug}` : view.next?.slug === original.slug ? '/prossimo-evento' : null

  const undo = () => {
    setEv(start)
    setVenues(site.venues)
    setDriveText(start.driveFolder ? driveFolderUrl(start.driveFolder) : '')
    setSync({ kind: 'idle' })
  }

  const artists = ev.lineup.map((a) => a.name.trim()).filter(Boolean)
  const place = venue && [venue.address, venue.city].filter(Boolean).join(', ')
  const formOff = !site.settings.signup.lista && !site.settings.signup.tavolo
  const signupState = !ev.signupOpen ? 'Iscrizioni chiuse' : formOff ? 'Form spento in Impostazioni' : !ev.date ? 'Si aprono quando metti la data' : 'Iscrizioni aperte'

  const sections: Section[] = [
    {
      id: 'serata',
      title: 'Nome, data e orari',
      detail: ev.date ? `${dayMonth(ev.date)} ${ev.date.slice(0, 4)}${ev.doors ? `, dalle ${ev.doors}` : ''}` : 'Data da decidere',
      todo: !ev.date,
      body: (
        <>
          <label className="field">
            <span>Nome</span>
            <input value={ev.name} onChange={(e) => set({ name: e.target.value })} required placeholder="es. Mirage x Bubble" />
          </label>
          <label className="field">
            <span>Data</span>
            <input type="date" value={ev.date ?? ''} onChange={(e) => set({ date: e.target.value || null })} />
          </label>
          <div className="ed__pair">
            <label className="field">
              <span>Apertura</span>
              <input type="time" value={ev.doors} onChange={(e) => set({ doors: e.target.value })} />
            </label>
            <label className="field">
              <span>Fine</span>
              <input type="time" value={ev.ends} onChange={(e) => set({ ends: e.target.value })} />
            </label>
          </div>
          {!ev.date && <p className="ed__hint">Senza data il sito scrive "Data in arrivo".</p>}
        </>
      ),
    },
    {
      id: 'location',
      title: 'Location',
      detail: venue ? venue.name || 'Nuova location' : 'Da decidere',
      todo: !venue,
      body: (
        <>
          <label className="field">
            <span>Dove</span>
            <select value={ev.venueId ?? ''} onChange={(e) => chooseVenue(e.target.value)}>
              <option value="">Da decidere</option>
              {venues.map((v) => (
                <option key={v.id} value={v.id}>{v.name || 'Nuova location'}</option>
              ))}
              <option value={NEW_VENUE}>+ Nuova location…</option>
            </select>
          </label>
          {venue && (
            <details className="fold" key={venue.id} open={!known(venue.id)}>
              <summary>
                <b>Indirizzo e mappa</b>
                <small>{place || 'Ancora da scrivere'}</small>
              </summary>
              <div className="ed__body">
                <label className="field">
                  <span>Nome della location</span>
                  <input value={venue.name} onChange={(e) => setVenue({ name: e.target.value })} required placeholder="es. Qubò" />
                </label>
                <label className="field">
                  <span>Indirizzo</span>
                  <input value={venue.address} onChange={(e) => setVenue({ address: e.target.value })} placeholder="Via, numero" />
                </label>
                <label className="field">
                  <span>Città</span>
                  <input value={venue.city} onChange={(e) => setVenue({ city: e.target.value })} />
                </label>
                <label className="field">
                  <span>Link a Google Maps</span>
                  <input type="url" value={venue.mapsUrl} onChange={(e) => setVenue({ mapsUrl: e.target.value })} placeholder="https://maps.app.goo.gl/…" />
                </label>
                {sharedWith > 0 && (
                  <p className="ed__hint">
                    {sharedWith === 1 ? "Questi dati valgono anche per l'altra serata in questa location." : `Questi dati valgono anche per le altre ${sharedWith} serate in questa location.`}
                  </p>
                )}
              </div>
            </details>
          )}
        </>
      ),
    },
    {
      id: 'lineup',
      title: 'Line-up',
      detail: artists.length ? artists.join(', ') : 'Nessun artista',
      todo: !past && !artists.length,
      intro: "In ordine di uscita. L'orario del set è facoltativo.",
      body: (
        <>
          {ev.lineup.length > 0 && (
            <ol className="lineup">
              {ev.lineup.map((a, i) => (
                <li key={i}>
                  <span className="lineup__n">{String(i + 1).padStart(2, '0')}</span>
                  <label className="field">
                    <span>Artista</span>
                    <input value={a.name} onChange={(e) => setLineup(ev.lineup.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                  </label>
                  <label className="field lineup__time">
                    <span>Set</span>
                    <input type="time" value={a.time} onChange={(e) => setLineup(ev.lineup.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} />
                  </label>
                  <div className="lineup__tools">
                    <button type="button" onClick={() => moveArtist(i, -1)} disabled={i === 0} aria-label={`Sposta ${a.name || 'artista'} su`}>↑</button>
                    <button type="button" onClick={() => moveArtist(i, 1)} disabled={i === ev.lineup.length - 1} aria-label={`Sposta ${a.name || 'artista'} giù`}>↓</button>
                    <button type="button" onClick={() => setLineup(ev.lineup.filter((_, j) => j !== i))} aria-label={`Togli ${a.name || 'artista'}`}>×</button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <button type="button" className="btn ed__add" onClick={() => setLineup([...ev.lineup, { name: '', time: '' }])}>+ Aggiungi artista</button>
        </>
      ),
    },
    {
      id: 'foto',
      title: 'Foto',
      detail: ev.photos.length ? `${ev.photos.length} foto` : past ? 'Da caricare' : 'Si aggiungono dopo la serata',
      todo: past && !ev.photos.length,
      intro: 'Incolla il link della cartella Google Drive, condivisa con chiunque abbia il link, e carica le foto.',
      body: (
        <>
          <div className="ed__drive">
            <label className="field">
              <span>Cartella Drive</span>
              <input value={driveText} onChange={(e) => setDriveText(e.target.value)} placeholder="https://drive.google.com/drive/folders/…" />
            </label>
            <button type="button" className="btn" onClick={loadPhotos} disabled={sync.kind === 'busy' || !driveText.trim()}>
              {sync.kind === 'busy' ? 'Carico…' : ev.photos.length ? 'Ricarica le foto' : 'Carica le foto'}
            </button>
          </div>
          {sync.kind === 'error' && <p className="ed__error" role="alert">{sync.message}</p>}
          {sync.kind === 'ok' && <p className="ed__hint" role="status">Trovate {sync.n} foto. Ricordati di salvare.</p>}
          {cover && (
            <figure className="ed__pick">
              <DriveImg key={cover} id={cover} width={700} />
              <figcaption>
                <span>Copertina</span>
                <button type="button" className="btn" onClick={() => setPicking(true)}>Cambia copertina</button>
              </figcaption>
            </figure>
          )}
        </>
      ),
    },
  ]
  if (!past) {
    sections.push({
      id: 'iscrizioni',
      title: 'Iscrizioni e biglietti',
      detail: signupState,
      body: (
        <>
          <Toggle
            label="Form di iscrizione aperto"
            checked={ev.signupOpen}
            onChange={(signupOpen) => set({ signupOpen })}
            hint={
              formOff
                ? 'Attenzione: in Impostazioni sono spente sia Lista sia Tavolo, quindi il form non compare.'
                : 'Il form compare nella pagina Prossima serata. Campi e limiti si cambiano in Impostazioni.'
            }
          />
          {ev.signupOpen && (
            <label className="field">
              <span>Iscrizioni chiuse dal</span>
              <input type="datetime-local" value={ev.signupUntil} onChange={(e) => set({ signupUntil: e.target.value })} />
            </label>
          )}
          {ev.signupOpen && !ev.signupUntil && <p className="ed__hint">Senza data di chiusura il form si chiude all'apertura delle porte.</p>}
          <label className="field">
            <span>Link prevendita</span>
            <input type="url" value={ev.ticketUrl} onChange={(e) => set({ ticketUrl: e.target.value })} placeholder="https://…" />
          </label>
          <label className="field">
            <span>Info per chi viene</span>
            <textarea rows={3} value={ev.info} onChange={(e) => set({ info: e.target.value })} placeholder="Dress code, età minima, parcheggio…" />
          </label>
        </>
      ),
    })
  }

  // il nome da solo non basta: quasi tutte le serate si chiamano "Mirage"
  const title = original ? [original.name || 'Serata', original.date && shortDate(original.date)].filter(Boolean).join(', ') : 'Nuova serata'

  return (
    <ContentPage title={title} aside={publicUrl && <Link to={publicUrl} className="cms__see">Vedi sul sito</Link>}>
      <Editor
        sections={sections}
        dirty={dirty}
        createLabel={original ? undefined : 'Crea serata'}
        onUndo={undo}
        onSave={onSave}
        top={
          <Toggle
            label="Pubblicata"
            checked={ev.published}
            onChange={(published) => set({ published })}
            hint={
              ev.published
                ? past ? 'Si vede in Serate passate.' : 'Si vede sul sito come prossima serata, se è la prima in arrivo.'
                : 'Bozza: la vedi solo qui.'
            }
          />
        }
        bottom={
          original && (
            <div className="editor__danger">
              <HoldButton onHold={remove}>Tieni premuto per eliminare</HoldButton>
              {stuck ? <p className="ed__error" role="alert">{stuck}</p> : <p className="ed__hint">Se la serata ha iscrizioni vanno prima eliminate da Liste eventi.</p>}
            </div>
          )
        }
      />
      {picking && (
        <PhotoPicker
          title="Copertina"
          sources={[{ slug: ev.slug, title: ev.name, photos: ev.photos }]}
          value={cover ? [cover] : []}
          onPick={([coverId]) => { set({ coverId }); setPicking(false) }}
          onClose={() => setPicking(false)}
        />
      )}
    </ContentPage>
  )
}
