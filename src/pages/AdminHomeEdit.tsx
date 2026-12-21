import { useState } from 'react'
import { Link } from 'react-router-dom'
import DriveImg from '../components/DriveImg'
import ContentPage from '../components/admin/ContentPage'
import Editor, { type Section } from '../components/admin/Editor'
import PhotoPicker, { type PhotoSource } from '../components/admin/PhotoPicker'
import { shortDate } from '../data/events'
import { saveSite, timelinePhotos, useSite, useView, type HomeContent, same } from '../data/site'

type Picking = { title: string; sources: PhotoSource[]; value: string[]; multi?: boolean; onPick: (ids: string[]) => void }

const label = (e: { date: string; venue: string; name: string }) => `${shortDate(e.date)} ${e.venue} - ${e.name}`

/** Scelte editoriali della home */
export default function AdminHomeEdit() {
  const site = useSite()
  const view = useView()
  const [home, setHome] = useState(site.home)
  const [picking, setPicking] = useState<Picking | null>(null)

  const update = (patch: Partial<HomeContent>) => setHome((h) => ({ ...h, ...patch }))

  const sources: PhotoSource[] = view.past.filter((e) => e.photos.length).map((e) => ({ slug: e.slug, title: label(e), photos: e.photos }))
  const whose = (id: string) => {
    const e = view.eventOfPhoto(id)
    return e ? label(e) : 'Foto non trovata tra le serate passate'
  }
  const pickOne = (title: string, value: string, onPick: (id: string) => void) =>
    setPicking({ title, sources, value: [value], onPick: ([id]) => onPick(id) })

  /* tavolo: posizioni fisse, si sceglie solo quale foto va in ogni posto */
  const setTablePhoto = (i: number, photoId: string) => update({ table: home.table.map((t, j) => (j === i ? { ...t, photoId } : t)) })

  /* linea del tempo */
  const nights = view.past
  const byHand = nights.filter((e) => home.timeline[e.slug]).length
  const setNight = (slug: string, ids: string[] | null) => {
    const timeline = { ...home.timeline }
    if (ids) timeline[slug] = ids
    else delete timeline[slug]
    update({ timeline })
  }

  const sections: Section[] = [
    {
      id: 'apertura',
      title: 'Foto di apertura',
      detail: home.hero ? whose(home.hero) : 'Nessuna foto',
      todo: !home.hero,
      intro: 'La foto grande dietro a Bring the pulse back.',
      body: (
        <figure className="ed__pick ed__pick--wide">
          {home.hero ? <DriveImg id={home.hero} width={900} /> : <span className="ed__none">Nessuna foto</span>}
          <figcaption>
            <span>{home.hero ? whose(home.hero) : ''}</span>
            <button type="button" className="btn" onClick={() => pickOne('Foto di apertura', home.hero, (hero) => update({ hero }))}>Cambia foto</button>
          </figcaption>
        </figure>
      ),
    },
    {
      id: 'tavolo',
      title: 'Foto sul tavolo',
      detail: `${home.table.length} foto`,
      intro: 'Le foto sparse sul tavolo. Tocca una foto per cambiarla.',
      body: (
        <ul className="ed__slots">
          {home.table.map((t, i) => (
            <li key={i}>
              <button type="button" onClick={() => pickOne(`Foto sul tavolo, posto ${i + 1}`, t.photoId, (id) => setTablePhoto(i, id))}>
                <DriveImg id={t.photoId} width={400} />
                <em>Cambia</em>
              </button>
              <span>{whose(t.photoId)}</span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: 'tempo',
      title: 'Linea del tempo',
      detail: byHand === 0 ? 'Le foto le sceglie il sito' : byHand === nights.length ? 'Foto scelte a mano' : `${byHand} serate su ${nights.length} scelte a mano`,
      intro: 'Le foto di ogni serata che scorrono sul righello. Tocca una serata per scegliere quali e in che ordine.',
      body: (
        <ul className="tl">
          {nights.map((e) => {
            const ids = timelinePhotos(e, home)
            return (
              <li key={e.slug}>
                <div className="tl__head">
                  <b>{e.venue || e.name}</b>
                  <span>{shortDate(e.date)}</span>
                  {home.timeline[e.slug]
                    ? <button type="button" className="tl__auto" onClick={() => setNight(e.slug, null)}>Lascia scegliere al sito</button>
                    : <em>Scelte dal sito</em>}
                </div>
                {e.photos.length ? (
                  <button
                    type="button"
                    className="tl__strip"
                    aria-label={`Scegli le foto di ${label(e)}`}
                    onClick={() => setPicking({ title: `${shortDate(e.date)} ${e.venue}`, sources: [{ slug: e.slug, title: label(e), photos: e.photos }], value: ids, multi: true, onPick: (l) => setNight(e.slug, l) })}
                  >
                    {ids.map((id) => <DriveImg key={id} id={id} width={240} />)}
                    <span>{ids.length ? 'Cambia' : 'Scegli le foto'}</span>
                  </button>
                ) : (
                  <p className="ed__hint">
                    Nessuna foto: caricale dalla <Link to={`/admin/contenuti/serate/${e.slug}?s=foto`}>pagina della serata</Link>.
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      ),
    },
  ]

  return (
    <ContentPage title="Home" aside={<Link to="/" className="cms__see">Vedi sul sito</Link>}>
      <Editor sections={sections} dirty={!same(home, site.home)} onUndo={() => setHome(site.home)} onSave={() => saveSite({ ...site, home })} />
      {picking && (
        <PhotoPicker
          {...picking}
          onPick={(ids) => { picking.onPick(ids); setPicking(null) }}
          onClose={() => setPicking(null)}
        />
      )}
    </ContentPage>
  )
}
