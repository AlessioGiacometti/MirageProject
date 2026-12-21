import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Pulse from './Pulse'
import { longDate } from '../data/events'
import type { ShownEvent } from '../data/site'

type Props = {
  ev: ShownEvent & { date: string }
  /** "07" */
  edition: string
  signup: boolean
  tonight: boolean
}

/*
 * Lo strappo viene dal "Tear Button" di KokonutUI (MIT, @dorianbaffier),
 * girato in orizzontale: il talloncino sta sotto la perforazione, ruota
 * attorno al suo angolo in alto a destra e lo strappo corre da sinistra a destra.
 */

/** Gradi di rotazione a cui l'ultima fibra cede */
const TEAR_ANGLE = 15
// la perforazione cede foro per foro: ogni foro tiene un attimo, poi molla
const HOLES = 9
const HOLD = 0.55
const HOLD_SHARE = 0.3
const SWING_STIFFNESS = 900
const SWING_DAMPING = 42
const RETURN_STIFFNESS = 520
const RETURN_DAMPING = 22
const GRAVITY = 2600
const FALL_DISTANCE = 260
const STEP = 1 / 120
/** Bordo sfilacciato dello strappo, in px */
const FIBRES = [1.6, 0.4, 2.2, 0.9, 1.8, 0.2, 2.4, 1.1, 0.5, 2, 1.4, 0.3, 2.3, 0.8, 1.7, 0.1, 2.1, 1.2, 0.6, 1.9]
const FIBRE_GAP = 12

type Phase = 'idle' | 'tearing' | 'flying' | 'torn'

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max)
const haptic = (ms: number) => navigator.vibrate?.(ms)

/** Quanto si tira (0..1) a quanto è corso lo strappo, fermandosi a ogni foro */
function stickSlip(pull: number) {
  const scaled = clamp(pull, 0, 1) * HOLES
  const hole = Math.min(Math.floor(scaled), HOLES - 1)
  const f = scaled - hole
  const given = f < HOLD ? (f / HOLD) * HOLD_SHARE : HOLD_SHARE + ((f - HOLD) / (1 - HOLD)) * (1 - HOLD_SHARE)
  return (hole + given) / HOLES
}

/** Bordo strappato fino a `tip` px da sinistra: in fondo al biglietto (side 1) o in cima al talloncino (side -1) */
function tornEdge(tip: number, w: number, h: number, side: 1 | -1) {
  const n = Math.ceil(w / FIBRE_GAP)
  const rows = Math.ceil((tip / w) * n)
  const ragged: string[] = []
  for (let k = 0; k <= rows; k++) {
    const x = Math.min((k / n) * w, tip)
    const y = side === 1 ? h - FIBRES[k % FIBRES.length] : FIBRES[k % FIBRES.length]
    ragged.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`)
  }
  const pts =
    side === 1
      ? ['0px 0px', `${w}px 0px`, `${w}px ${h}px`, `${tip.toFixed(1)}px ${h}px`, ...ragged.reverse()]
      : [...ragged, `${tip.toFixed(1)}px 0px`, `${w}px 0px`, `${w}px ${h}px`, `0px ${h}px`]
  return `polygon(${pts.join(',')})`
}

const weekday = new Intl.DateTimeFormat('it-IT', { weekday: 'long' })

/** Biglietto della prossima serata: si strappa il talloncino per iscriversi */
export default function EventPass({ ev, edition, signup, tonight }: Props) {
  const navigate = useNavigate()
  const goTo = signup ? '/prossimo-evento#iscrizione' : '/prossimo-evento'
  const action = signup ? 'Strappa per segnarti in lista' : 'Strappa per tutti i dettagli'

  const [phase, setPhase] = useState<Phase>('idle')
  const bodyRef = useRef<HTMLDivElement>(null)
  const stubRef = useRef<HTMLButtonElement>(null)
  const sim = useRef({
    angle: 0, speed: 0, target: 0, held: false, grab: 0, hole: 0, raf: 0, last: 0, carry: 0,
    x: 0, y: 0, vx: 0, vy: 0, spin: 0,
    px: 0, py: 0, pt: 0, pvx: 0, pvy: 0, downX: 0, downY: 0, downT: 0,
    auto: false, flying: false, reduce: false,
  })
  const go = useRef(() => navigate(goTo))
  useEffect(() => {
    go.current = () => navigate(goTo)
  })

  /** Il perno: angolo in alto a destra del talloncino */
  const hinge = () => {
    const r = stubRef.current!.getBoundingClientRect()
    return { x: r.right, y: r.top }
  }
  const pointerAngle = (x: number, y: number) => {
    const h = hinge()
    return (Math.atan2(y - h.y, x - h.x) * 180) / Math.PI
  }

  const drawTear = useCallback(() => {
    const s = sim.current
    const body = bodyRef.current
    const stub = stubRef.current
    if (!body || !stub) return
    const w = stub.offsetWidth
    const tip = clamp(s.angle / TEAR_ANGLE, 0, 1) * w
    body.style.clipPath = tip > 0.5 ? tornEdge(tip, w, body.offsetHeight, 1) : ''
    stub.style.clipPath = tip > 0.5 ? tornEdge(tip, w, stub.offsetHeight, -1) : ''
    stub.style.transform = `rotate(${(-s.angle).toFixed(2)}deg)`
  }, [])

  const drawFlight = useCallback(() => {
    const s = sim.current
    const stub = stubRef.current
    if (!stub) return
    stub.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) rotate(${(-s.angle).toFixed(1)}deg)`
    stub.style.opacity = clamp(1 - (s.y - FALL_DISTANCE * 0.4) / (FALL_DISTANCE * 0.6), 0, 1).toFixed(3)
  }, [])

  const detach = useCallback(() => {
    const s = sim.current
    s.held = false
    haptic(14)
    // il talloncino parte con lo slancio che aveva, più quello della mano
    s.x = 0
    s.y = 0
    s.vx = clamp(s.pvx, -900, 900) * 0.5 - 60
    s.vy = clamp(s.pvy, -900, 900) * 0.5 + ((s.speed * Math.PI) / 180) * 120 + 80
    s.spin = s.speed * 0.4 + 50
    s.flying = true
    setPhase('flying')
  }, [])

  const stepSwing = useCallback(() => {
    const s = sim.current
    const k = s.held || s.auto ? SWING_STIFFNESS : RETURN_STIFFNESS
    const c = s.held || s.auto ? SWING_DAMPING : RETURN_DAMPING
    s.speed += ((s.target - s.angle) * k - s.speed * c) * STEP
    s.angle += s.speed * STEP
    const hole = Math.floor(clamp(s.angle / TEAR_ANGLE, 0, 1) * HOLES)
    if (hole > s.hole) haptic(3)
    s.hole = hole
    return s.angle >= TEAR_ANGLE * 0.995
  }, [])

  const stepFlight = useCallback(() => {
    const s = sim.current
    s.vy += GRAVITY * STEP
    s.x += s.vx * STEP
    s.y += s.vy * STEP
    s.angle += s.spin * STEP
    return s.y > FALL_DISTANCE
  }, [])

  const tick = useCallback(
    (now: number) => {
      const s = sim.current
      s.raf = 0
      const elapsed = s.last ? Math.min((now - s.last) / 1000, 0.05) : STEP
      s.last = now
      const flying = s.flying
      s.carry += elapsed
      let finished = false
      while (s.carry >= STEP && !finished) {
        s.carry -= STEP
        if (flying) finished = stepFlight()
        else if (s.auto) {
          s.target = Math.min(s.target + STEP * 30, TEAR_ANGLE * 1.05)
          finished = stepSwing()
        } else finished = stepSwing() && s.held
      }

      if (flying) {
        drawFlight()
        if (finished) {
          setPhase('torn')
          go.current()
          return
        }
        s.raf = requestAnimationFrame(tick)
        return
      }
      drawTear()
      if (finished) {
        s.auto = false
        detach()
        s.raf = requestAnimationFrame(tick)
        return
      }
      const resting = !(s.held || s.auto) && Math.abs(s.angle) < 0.02 && Math.abs(s.speed) < 0.05
      if (!resting) {
        s.raf = requestAnimationFrame(tick)
        return
      }
      s.angle = 0
      s.speed = 0
      s.last = 0
      drawTear()
      setPhase('idle')
    },
    [detach, drawFlight, drawTear, stepFlight, stepSwing],
  )

  const wake = () => {
    const s = sim.current
    if (!s.raf) s.raf = requestAnimationFrame(tick)
  }

  useEffect(() => {
    const s = sim.current
    s.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    return () => cancelAnimationFrame(s.raf)
  }, [])

  /** Strappo da solo, foro per foro (tocco, Invio, spazio) */
  const autoTear = () => {
    const s = sim.current
    if (s.reduce) {
      // movimento ridotto: niente caduta, il talloncino sparisce e si va
      const stub = stubRef.current
      if (stub) {
        stub.style.transition = 'opacity 180ms ease-out'
        stub.style.opacity = '0'
      }
      setPhase('torn')
      setTimeout(() => go.current(), 200)
      return
    }
    s.auto = true
    s.target = s.angle
    setPhase('tearing')
    wake()
  }

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    const s = sim.current
    if (phase === 'flying' || phase === 'torn' || s.auto) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    s.grab = pointerAngle(e.clientX, e.clientY) + s.angle
    s.held = true
    s.px = s.downX = e.clientX
    s.py = s.downY = e.clientY
    s.pt = s.downT = e.timeStamp
    s.pvx = 0
    s.pvy = 0
    setPhase('tearing')
    wake()
  }

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const s = sim.current
    if (!s.held) return
    const dt = e.timeStamp - s.pt
    if (dt > 0) {
      s.pvx = s.pvx * 0.5 + ((e.clientX - s.px) / dt) * 500
      s.pvy = s.pvy * 0.5 + ((e.clientY - s.py) / dt) * 500
    }
    s.px = e.clientX
    s.py = e.clientY
    s.pt = e.timeStamp
    // tirando giù a sinistra del perno l'angolo del puntatore scende: è lo strappo
    const raw = ((s.grab - pointerAngle(e.clientX, e.clientY) + 540) % 360) - 180
    const pull = raw < 0 ? raw * 0.15 : raw
    s.target = pull >= TEAR_ANGLE ? TEAR_ANGLE * 1.05 : stickSlip(Math.max(pull, 0) / TEAR_ANGLE) * TEAR_ANGLE + Math.min(pull, 0)
    wake()
  }

  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const s = sim.current
    if (!s.held) return
    s.held = false
    // un tocco senza trascinare: si strappa da solo
    const tap = Math.hypot(e.clientX - s.downX, e.clientY - s.downY) < 6 && e.timeStamp - s.downT < 450
    if (tap && e.type === 'pointerup') return autoTear()
    // non strappato del tutto: il talloncino torna su e la perforazione tiene
    s.target = 0
    wake()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    if (phase === 'idle' && !e.repeat) autoTear()
  }

  const status = tonight ? { text: 'Stanotte', tone: 'live' } : signup ? { text: 'Iscrizioni aperte', tone: 'open' } : { text: 'In arrivo', tone: 'soon' }
  const [, m, d] = ev.date.split('-')

  return (
    <article className="pass" data-phase={phase} aria-label={`Biglietto: ${ev.name}, ${longDate(ev.date)}${ev.venue ? `, ${ev.venue}` : ''}`}>
      <div className="pass__top" ref={bodyRef}>
        <header className="pass__head">
          <span className="pass__brand">{ev.name}</span>
          <span className="pass__status" data-tone={status.tone}>{status.text}</span>
        </header>

        <div className="pass__route">
          <div>
            <b>{d}.{m}</b>
            <small>{weekday.format(new Date(ev.date + 'T12:00:00'))}</small>
          </div>
          <Pulse className="pass__pulse" />
          <div className="pass__to">
            <b>{ev.venue || 'Da decidere'}</b>
            {ev.place?.city && <small>{ev.place.city}</small>}
          </div>
        </div>

        <dl className="pass__grid">
          {[
            ['Apertura', ev.doors || '--'],
            ['Fine', ev.ends || '--'],
            ['Ingresso', ev.ticketUrl ? 'Prevendita' : signup ? 'In lista' : '--'],
            ['Serata', `N. ${edition}`],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {phase !== 'torn' && (
        <button
          ref={stubRef}
          type="button"
          className="pass__stub"
          aria-label={action}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onLostPointerCapture={onPointerUp}
          onKeyDown={onKeyDown}
        >
          <span className="pass__perf" aria-hidden="true" />
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6c0 6 3 12 11 12M14 14l4 4-4 4" /></svg>
          <span>{action}</span>
        </button>
      )}
      <span className="sr-only" aria-live="polite">{phase === 'flying' || phase === 'torn' ? 'Strappato' : ''}</span>
    </article>
  )
}
