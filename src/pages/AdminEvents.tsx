import { Link } from 'react-router-dom'
import DriveImg from '../components/DriveImg'
import ContentPage from '../components/admin/ContentPage'
import { isPast, signupAvailable, useSite, useView, type ShownEvent } from '../data/site'

const monthFmt = new Intl.DateTimeFormat('it-IT', { month: 'short', year: 'numeric' })

/** Cosa manca ancora a una serata, per non doverla aprire per scoprirlo */
const missing = (e: ShownEvent) =>
  (isPast(e)
    ? [!e.photos.length && 'foto']
    : [!e.date && 'data', !e.venue && 'location', !e.lineup.length && 'line-up']
  ).filter(Boolean).join(', ')

/** Elenco delle serate: in arrivo (bozze comprese) e passate */
export default function AdminEvents() {
  const { settings } = useSite()
  const view = useView()
  const coming = view.all
    .filter((e) => !isPast(e))
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))
  const gone = view.all.filter((e) => isPast(e)).sort((a, b) => b.date!.localeCompare(a.date!))

  // quasi tutte si chiamano "Mirage": a distinguerle sono la data e il posto, quindi vengono prima
  const row = (e: ShownEvent) => {
    const badges = [
      !e.published && 'Bozza',
      e.slug === view.next?.slug && 'Prossima',
      signupAvailable(e, settings.signup) && 'Iscrizioni aperte',
    ].filter(Boolean) as string[]
    const todo = missing(e)
    return (
      <li key={e.slug}>
        <Link to={`/admin/contenuti/serate/${e.slug}`} className="evrow" data-draft={!e.published}>
          <span className="evrow__date">
            <b>{e.date ? Number(e.date.slice(8)) : '?'}</b>
            {e.date ? monthFmt.format(new Date(`${e.date}T12:00`)) : 'da decidere'}
          </span>
          <span className="evrow__main">
            <b>{e.venue || 'Location da decidere'}</b>
            <span>{e.name || 'Senza nome'}{e.photos.length > 0 && `, ${e.photos.length} foto`}</span>
            {(badges.length > 0 || todo) && (
              <span className="evrow__badges">
                {badges.map((b) => <em key={b} data-badge={b}>{b}</em>)}
                {todo && <small>Manca: {todo}</small>}
              </span>
            )}
          </span>
          {e.cover && <span className="evrow__img"><DriveImg id={e.cover} width={200} /></span>}
        </Link>
      </li>
    )
  }

  return (
    <ContentPage title="Serate" aside={<Link to="/admin/contenuti/serate/nuova" className="btn btn--main">+ Nuova serata</Link>}>
      <section className="evlist">
        <h2>In arrivo</h2>
        {coming.length ? <ul>{coming.map(row)}</ul> : <p className="admin__empty">Nessuna serata in arrivo. Creane una nuova.</p>}
      </section>

      <section className="evlist">
        <h2>Passate</h2>
        {gone.length ? <ul>{gone.map(row)}</ul> : <p className="admin__empty">Ancora nessuna.</p>}
      </section>
    </ContentPage>
  )
}
