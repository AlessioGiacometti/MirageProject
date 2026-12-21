import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import DriveImg from './DriveImg'
import { dayMonth, pastEvents, shortDate, spread, venues } from '../data/events'
import { reducedMotion } from '../hooks'

const PER_EVENT = 3
const nights = [...pastEvents].reverse()
// foto coricate su Drive: qui non si leggono, al loro posto entra quella vicina
const SIDEWAYS = new Set(['1Y2MhZZjvjsxAN9Ua_DxUF-CixlaHZu56'])
const upright = (e: (typeof nights)[number]) => ({ ...e, photos: e.photos.filter((id) => !SIDEWAYS.has(id)) })
const items = nights.flatMap((e, night) => spread(upright(e), PER_EVENT).map((id, i) => ({ id, e, night, first: i === 0 })))

/**
 * Linea temporale: le foto delle serate sul righello, in ordine di data.
 * Si scorre trascinando o con i pulsanti; la serata in lettura si accende.
 */
export default function Timeline() {
  const track = useRef<HTMLUListElement>(null)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const el = track.current!
    const on = () => {
      const max = Math.max(1, el.scrollWidth - el.clientWidth)
      // il punto di lettura va da sinistra a destra insieme allo scorrimento, così anche gli estremi si attivano
      const probe = el.scrollLeft + el.clientWidth * (el.scrollLeft / max)
      const i = Math.min(items.length - 1, Math.floor((probe / el.scrollWidth) * items.length))
      setActive(items[Math.max(0, i)].night)
    }
    el.addEventListener('scroll', on, { passive: true })
    return () => el.removeEventListener('scroll', on)
  }, [])

  const goTo = (night: number) => {
    const el = track.current!
    const max = Math.max(1, el.scrollWidth - el.clientWidth)
    const center = ((night + 0.5) / nights.length) * el.scrollWidth
    const left = night === 0 ? 0 : night === nights.length - 1 ? max : center / (1 + el.clientWidth / max)
    el.scrollTo({ left, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }

  return (
    <section className="timeline" id="inizio" aria-labelledby="timeline-title">
      <header className="timeline__head">
        <h2 id="timeline-title">Un anno fuori posto</h2>
        <p>{nights.length} serate, {venues.length} location. Scorri le foto per ripercorrerle.</p>
      </header>

      <ul
        ref={track}
        className="ruler"
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') drag.current = { x: e.clientX, left: track.current!.scrollLeft, moved: false }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          if (Math.abs(e.clientX - d.x) > 5) d.moved = true
          track.current!.scrollLeft = d.left - (e.clientX - d.x)
        }}
        onPointerLeave={() => (drag.current = null)}
        onClickCapture={(e) => {
          if (drag.current?.moved) e.preventDefault()
          drag.current = null
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        {items.map(({ id, e, night, first }) => (
          <li key={id} className="ruler__item" data-active={night === active}>
            <Link
              to={`/eventi/${e.slug}`}
              aria-label={`${e.name}, ${e.venue}, ${dayMonth(e.date)}`}
              tabIndex={first ? undefined : -1}
              draggable={false}
            >
              <DriveImg id={id} width={640} />
            </Link>
            <p className="ruler__label">{first && <>{shortDate(e.date)}<span>{e.name}</span></>}</p>
          </li>
        ))}
      </ul>

      <div className="timeline__controls">
        <p className="timeline__now">{dayMonth(nights[active].date)}<span>{nights[active].name}, {nights[active].venue}</span></p>
        <button type="button" className="btn" onClick={() => goTo(active - 1)} disabled={active === 0}>Serata prima</button>
        <button type="button" className="btn" onClick={() => goTo(active + 1)} disabled={active === nights.length - 1}>Serata dopo</button>
      </div>
    </section>
  )
}
