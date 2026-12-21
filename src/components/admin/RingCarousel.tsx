/**
 * Carosello B: "Carousel" di Bencho (bencho.dev/blocks/carousel), adattato alle serate Mirage.
 * Le card stanno su un anello che gira: si trascina o si lancia, non finisce mai.
 * A riposo ondeggiano piano; sotto il puntatore si inclinano come se le premessi.
 * La card davanti è la serata selezionata; cliccarne un'altra la porta davanti.
 * Rispetto all'originale: card = serate (con foto e testo), clic per scegliere,
 * e lo stage si rimpicciolisce per stare nello schermo del telefono.
 * Da tastiera: Tab sull'anello, poi frecce sinistra/destra.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { eventImage, type AdminEvent } from '../../data/adminEvents'
import { shortDate } from '../../data/events'
import './RingCarousel.css'

type Props = {
  events: AdminEvent[]
  index: number
  onIndex: (i: number) => void
  detail: (e: AdminEvent) => string
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const mod = (n: number, m: number) => ((n % m) + m) % m
const stillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/* una molla per ogni valore che si assesta; dt in sessantesimi di secondo */
function useSpring(target: number, instant = false) {
  const [at, setAt] = useState(target)
  const cur = useRef(target)
  const vel = useRef(0)
  useEffect(() => {
    if (instant) {
      cur.current = target
      vel.current = 0
      setAt(target)
      return
    }
    const k = 0.16
    const d = 0.72
    let prev = 0
    let raf = 0
    const tick = (t: number) => {
      const dt = prev ? clamp((t - prev) / 16.67, 0, 2.5) : 1
      prev = t
      vel.current += (target - cur.current) * k * dt
      vel.current *= Math.pow(d, dt)
      cur.current += vel.current * dt
      if (Math.abs(target - cur.current) < 0.02 && Math.abs(vel.current) < 0.02) {
        cur.current = target
        vel.current = 0
        setAt(target)
        return
      }
      setAt(cur.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, instant])
  return at
}

const CARD_W = 206
const CARD_H = 292
const STAGE_W = 476
const STAGE_H = 360
const ORBIT = 150
const DEPTH = 100 // quanto è più piccola la card dietro: 100 = metà
const LEAN = 38 // la card dietro sale: l'anello visto un po' dall'alto
const PULL = 140 // px di trascinamento per una posizione
const TOSS = 150 // ms di "proiezione" del lancio
const MOST = 2 // card saltabili con un lancio
const SETTLE_MS = 620
const FLOAT = 15
const SINK = 50
/* angoli e periodi diversi per ogni card: nessuno schema da riconoscere */
const ANGLE = [-4.2, 2.6, -1.4, 3.8, 1.7, -2.9, 0.8, -3.5, 2.1]
const PERIOD = [4.7, 5.9, 6.7, 5.3, 7.1, 6.1, 5.5, 6.3]

type Spot = { x: number; y: number; s: number; z: number }

/* dove sta una card dato dove sta l'anello. `turn` non va mai ridotto a modulo:
   altrimenti una card che passa la "cucitura" farebbe il giro lungo */
const spotOf = (i: number, turn: number, n: number): Spot => {
  const th = (i - turn) * ((Math.PI * 2) / n)
  const f = (Math.cos(th) + 1) / 2
  return { x: Math.sin(th) * ORBIT, y: -(1 - f) * LEAN, s: mix(1 - DEPTH / 200, 1, f), z: Math.round(f * 100) }
}

const write = (el: HTMLElement, sp: Spot, angle: number) => {
  el.style.transform = `translate(-50%, -50%) translate(${sp.x.toFixed(2)}px, ${sp.y.toFixed(2)}px) rotate(${angle}deg) scale(${sp.s.toFixed(4)})`
  el.style.zIndex = String(sp.z)
  el.dataset.front = String(sp.z >= 97)
}

const out = (t: number) => 1 - (1 - t) ** 4

export default function RingCarousel({ events, index, onIndex, detail }: Props) {
  const n = events.length
  const still = stillness()
  const frame = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const slots = useRef<(HTMLDivElement | null)[]>([])
  const turn = useRef(index)
  const raf = useRef(0)
  const drag = useRef<{ x0: number; t0: number; last: number; t: number; vx: number; moved: boolean } | null>(null)
  const [held, setHeld] = useState(false)
  const onIndexRef = useRef(onIndex)
  useEffect(() => {
    onIndexRef.current = onIndex
  })

  // lo stage è largo 476px: su schermi più stretti si rimpicciolisce tutto insieme
  useLayoutEffect(() => {
    const el = frame.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / STAGE_W)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const paint = useCallback(() => {
    slots.current.forEach((el, i) => el && write(el, spotOf(i, turn.current, n), ANGLE[i % ANGLE.length]))
  }, [n])

  useLayoutEffect(paint, [paint])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const settled = (to: number) => onIndexRef.current(mod(Math.round(to), n))

  // quart-out da dove si trova ora l'anello a una posizione intera
  const glide = (to: number) => {
    cancelAnimationFrame(raf.current)
    const from = turn.current
    if (still || from === to) {
      turn.current = to
      paint()
      settled(to)
      return
    }
    const t0 = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / SETTLE_MS)
      turn.current = mix(from, to, out(p))
      paint()
      if (p < 1) raf.current = requestAnimationFrame(tick)
      else settled(to)
    }
    raf.current = requestAnimationFrame(tick)
  }

  const go = (d: number) => glide(Math.round(turn.current) + d)
  // la posizione dell'anello più vicina in cui la card i sta davanti
  const bring = (i: number) => glide(i + n * Math.round((turn.current - i) / n))

  const down = (e: React.PointerEvent) => {
    cancelAnimationFrame(raf.current)
    drag.current = { x0: e.clientX, t0: turn.current, last: e.clientX, t: e.timeStamp, vx: 0, moved: false }
    setHeld(true)
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* puntatore non più attivo */
    }
  }

  const move = (e: React.PointerEvent) => {
    const g = drag.current
    if (!g) return
    const dx = (e.clientX - g.x0) / scale
    if (!g.moved && Math.abs(dx) > 3) g.moved = true
    const dt = Math.max(1, e.timeStamp - g.t)
    g.vx = (g.vx + (e.clientX - g.last) / scale / dt) / 2
    g.last = e.clientX
    g.t = e.timeStamp
    turn.current = g.t0 - dx / PULL
    paint()
  }

  const up = (e: React.PointerEvent) => {
    const g = drag.current
    if (!g) return
    drag.current = null
    setHeld(false)
    if (!g.moved) {
      // un tocco senza trascinare: porta davanti la card toccata
      const hit = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el instanceof HTMLElement && el.dataset.i !== undefined) as HTMLElement | undefined
      return hit ? bring(Number(hit.dataset.i)) : glide(Math.round(turn.current))
    }
    const carry = clamp((-g.vx * TOSS) / PULL, -MOST, MOST)
    glide(Math.round(turn.current + carry))
  }

  const key = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    go(d)
  }

  return (
    <section className="ring" aria-label="Serate" aria-roledescription="carousel">
      <div className="ring__frame" ref={frame} style={{ height: STAGE_H * scale }}>
        <div className="car" style={{ width: STAGE_W, height: STAGE_H, transform: `translateX(-50%) scale(${scale})` }}>
          <div
            className="car-track"
            data-held={held}
            role="group"
            aria-label="Serate, usa le frecce per girare"
            tabIndex={0}
            onKeyDown={key}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          >
            {events.map((ev, i) => (
              <div key={ev.slug} ref={(el) => { slots.current[i] = el }} className="car-slot" data-i={i} style={{ width: CARD_W, height: CARD_H }}>
                <div
                  className="car-float"
                  style={{
                    animationDuration: `${PERIOD[i % PERIOD.length]}s`,
                    ['--lift' as string]: `${((FLOAT / 100) * 16).toFixed(2)}px`,
                    ['--sway' as string]: `${((FLOAT / 100) * 1.4).toFixed(2)}deg`,
                  }}
                >
                  <Card event={ev} detail={detail(ev)} off={held || still} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* una card, e la pressione è sua: la punta sotto il puntatore va GIÙ e il lato opposto sale */
function Card({ event, detail, off }: { event: AdminEvent; detail: string; off: boolean }) {
  const skin = useRef<HTMLDivElement | null>(null)
  const [pt, setPt] = useState({ x: 0, y: 0 })
  const [on, setOn] = useState(false)
  const still = stillness()
  const live = on && !off
  const sx = useSpring(live ? pt.x : 0, still)
  const sy = useSpring(live ? pt.y : 0, still)
  const lit = useSpring(live ? 1 : 0, still)

  const deep = SINK / 100
  const max = deep * 13
  const px = ((sx + 1) / 2) * 100
  const py = ((sy + 1) / 2) * 100
  const dark = deep * 0.5 * lit
  const rim = deep * 0.16 * lit

  const track = (e: React.PointerEvent) => {
    const b = skin.current?.getBoundingClientRect()
    if (!b) return
    setPt({ x: clamp(((e.clientX - b.left) / b.width) * 2 - 1, -1, 1), y: clamp(((e.clientY - b.top) / b.height) * 2 - 1, -1, 1) })
    setOn(true)
  }

  return (
    <div
      ref={skin}
      className="car-card"
      onPointerMove={track}
      onPointerOut={(e) => {
        const to = e.relatedTarget as Node | null
        if (!skin.current || !to || !skin.current.contains(to)) setOn(false)
      }}
      onPointerCancel={() => setOn(false)}
      style={{
        backgroundImage: event.photoId ? `url(${eventImage(event, 500)})` : undefined,
        transform: `translateZ(${(-10 * deep * lit).toFixed(2)}px) rotateX(${(-sy * max).toFixed(2)}deg) rotateY(${(sx * max).toFixed(2)}deg)`,
      }}
    >
      <span
        className="car-sheen"
        aria-hidden="true"
        style={{
          backgroundImage: `radial-gradient(44% 36% at ${px.toFixed(1)}% ${py.toFixed(1)}%, rgba(9, 14, 28, ${dark.toFixed(3)}) 0%, rgba(9, 14, 28, 0) 100%), radial-gradient(54% 44% at ${(100 - px).toFixed(1)}% ${(100 - py).toFixed(1)}%, rgba(255, 255, 255, ${rim.toFixed(3)}) 0%, rgba(255, 255, 255, 0) 100%)`,
        }}
      />
      {event.upcoming && <span className="ring__badge">Prossima</span>}
      <span className="ring__label">
        <small>{event.date ? shortDate(event.date) : 'senza data'}</small>
        <b>{event.venue ?? event.name}</b>
        <small>{detail}</small>
      </span>
    </div>
  )
}
