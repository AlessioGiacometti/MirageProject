import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import DriveImg from './DriveImg'
import { dayMonth, pastEvents, totalPhotos } from '../data/events'
import { reducedMotion, useScrollProgress } from '../hooks'

const R0 = 30
const R1 = 99

/** Un punto per foto, in archi concentrici dal centro verso fuori: cresce come gli anelli di un albero. */
function layout(n: number) {
  const step = Math.sqrt(((Math.PI / 2) * (R1 * R1 - R0 * R0)) / n)
  const rings = Math.round((R1 - R0) / step)
  const radii = Array.from({ length: rings }, (_, i) => R0 + ((i + 0.5) * (R1 - R0)) / rings)
  const sum = radii.reduce((a, b) => a + b, 0)
  const pts: { x: number; y: number }[] = []
  radii.forEach((r, i) => {
    const count = i === rings - 1 ? n - pts.length : Math.round((r / sum) * n)
    for (let k = 0; k < count; k++) {
      const a = Math.PI * (1 - (k + 0.5) / count)
      pts.push({ x: 100 + r * Math.cos(a), y: 100 - r * Math.sin(a) })
    }
  })
  return pts
}

// in ordine cronologico, come i quarti di una partita
const nights = [...pastEvents].reverse().map((e, i, all) => {
  const before = all.slice(0, i).reduce((n, x) => n + x.photos.length, 0)
  return { ...e, before, after: before + e.photos.length }
})
const dots = nights.flatMap((e, night) => e.photos.map((id) => ({ id, night })))

const TEXT: Record<string, string> = {
  '2026-05-15-chiosco-in-contri': 'La prima. Si comincia con la luce e si finisce al buio, sotto il tendone del chiosco.',
  '2026-05-29-chiosco-in-contri': 'Due settimane dopo, stesso posto. La console è ancora lì, e anche noi.',
  '2026-06-19-chiosco-in-contri': 'La terza di fila al chiosco, e l’ultima prima della pausa estiva.',
  '2026-10-22-qubo-bubble': 'Si torna in autunno e si entra al Qubò. Sulla parete, due scritte al neon: Bubble e Mirage.',
  '2026-11-06-corten': 'Una sera da Corten, con l’insegna accesa sopra la testa di tutti.',
  '2026-11-26-qubo-bubble-lemonade': 'Di nuovo al Qubò, questa volta in tre: Mirage, Bubble e Lemonade.',
}

export default function Season() {
  const wrap = useRef<HTMLElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  const points = useMemo(() => layout(totalPhotos), [])

  useScrollProgress(wrap, (p) => {
    const pos = p * (nights.length - 1)
    const i = Math.round(pos)
    if (i !== active) {
      setActive(i)
      setHover(null)
    }
    if (bar.current) bar.current.style.transform = `scaleX(${p})`
    if (track.current) {
      // ogni serata si ferma un attimo al centro prima di lasciare il posto
      const f = pos - Math.floor(pos)
      const eased = Math.floor(pos) + (f < 0.5 ? 8 * f ** 4 : 1 - 8 * (1 - f) ** 4)
      track.current.style.transform = `translateX(${-(reducedMotion() ? i : eased) * 100}%)`
    }
  })

  const jump = (i: number) => {
    const el = wrap.current!
    const top = el.getBoundingClientRect().top + scrollY
    scrollTo({
      top: top + ((el.offsetHeight - innerHeight) * i) / (nights.length - 1),
      behavior: reducedMotion() ? 'auto' : 'smooth',
    })
  }

  const find = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 200
    const y = ((e.clientY - r.top) / r.height) * 102
    let best = -1
    let min = 36
    for (let i = 0; i < nights[active].after; i++) {
      const d = (points[i].x - x) ** 2 + (points[i].y - y) ** 2
      if (d < min) {
        min = d
        best = i
      }
    }
    setHover(best < 0 ? null : best)
  }

  const shown = hover ?? nights[active].before
  const night = nights[dots[shown].night]

  return (
    <section className="season" ref={wrap} style={{ height: `${nights.length * 100}svh` }} aria-label="Le serate, una per una">
      <div className="season__pin">
        <div className="season__bar" ref={bar} />

        <figure className="court">
          <svg
            ref={svg}
            viewBox="0 0 200 102"
            role="img"
            aria-label={`${totalPhotos} punti, uno per foto, accesi serata dopo serata`}
            onPointerMove={find}
            onPointerDown={find}
          >
            <rect width="200" height="102" fill="transparent" />
            {points.map((p, i) => {
              const n = dots[i].night
              return (
                <circle
                  key={dots[i].id}
                  cx={p.x}
                  cy={p.y}
                  r={i === hover ? 3.2 : 1.35}
                  data-s={n === active ? 'now' : n < active ? 'past' : 'next'}
                />
              )
            })}
          </svg>
          <Link to={`/eventi/${night.slug}`} className="court__photo" aria-label={`Apri le foto di ${night.name}, ${night.venue}`}>
            <DriveImg key={dots[shown].id} id={dots[shown].id} width={400} loading="eager" />
          </Link>
          <figcaption>Ogni punto è una foto: toccane uno.</figcaption>
        </figure>

        <div className="season__window">
          <div className="season__track" ref={track}>
            {nights.map((e, i) => (
              <article className="night" key={e.slug} inert={i !== active}>
                <span className="night__ghost" aria-hidden="true">{i + 1}</span>
                <p className="night__when">{dayMonth(e.date)}</p>
                <p className="night__num">{e.after}</p>
                <p className="night__unit">{i === 0 ? 'foto alla prima serata' : `foto dopo ${i + 1} serate`}</p>
                <p className="night__text">{TEXT[e.slug] ?? e.name}</p>
                <dl>
                  <div><dd>{e.photos.length}</dd><dt>foto</dt></div>
                  <div><dd>{e.venue}</dd><dt>dove</dt></div>
                </dl>
                <Link to={`/eventi/${e.slug}`} className="night__link">Guarda la serata</Link>
              </article>
            ))}
          </div>
        </div>

        <div className="season__tabs">
          {nights.map((e, i) => (
            <button key={e.slug} type="button" aria-current={i === active} onClick={() => jump(i)} aria-label={`${e.name}, ${dayMonth(e.date)}`}>
              {e.date.slice(8)}.{e.date.slice(5, 7)}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
