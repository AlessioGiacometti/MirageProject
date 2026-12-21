/**
 * Donut della serata: "Budget donut" di Bencho (bencho.dev/blocks/budget-donut),
 * adattato a Mirage. Un anello di spicchi morbidi, uno per tipo di presenza.
 * Tocchi uno spicchio: viene avanti, gli altri si spengono e il numero al centro
 * rotola al suo valore. Lo ritocchi (o tocchi il buco) e torna a posto.
 * Due viste dello stesso anello: "3D" è l'anello appoggiato sul tavolo, "Piatto"
 * lo stesso visto dall'alto; cambiare vista lo fa ribaltare.
 * Rispetto all'originale: dati passati da fuori, numeri al posto degli euro,
 * colori del sito, si restringe sul telefono, stato vuoto.
 */
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useId, useRef, useState } from 'react'
import './EventDonut.css'

export type Slice = { name: string; amount: number; hue: string }

const W = 360
const PLOT = 320
const VIEWS = ['3D', 'Piatto'] as const
type View = (typeof VIEWS)[number]
const H = 204
const CX = PLOT / 2
const CY = H / 2
/* ogni coppia è [Piatto, 3D] */
const BIG = [92, 130] as const
const TILT = [1, 0.6] as const
const ROUND = [8, 10] as const
const GAP = 5
const SWELL = 7
const LIFT_OUT = 16
const LIFT_UP = 12
const DROP = 46
const DEPTH = 24
const HOLE = 68
const mixP = (p: readonly [number, number], t: number) => p[0] + (p[1] - p[0]) * t
const rad = (a: number) => ((a - 90) * Math.PI) / 180
type Pt = [number, number]

/* uno spicchio visto dall'alto, in senso orario, con gli angoli arrotondati */
function outline(a0: number, a1: number, ri: number, ro: number, c: number): Pt[] {
  const off = GAP / 2 + c
  const out: Pt[] = []
  const bend = (x: number, y: number, rr: number, from: number, to: number, n: number) => {
    for (let k = 0; k <= n; k++) {
      const t = from + ((to - from) * k) / n
      out.push([x + rr * Math.cos(t), y + rr * Math.sin(t)])
    }
  }
  const A = rad(a0)
  const B = rad(a1)
  const Q = Math.PI / 2
  const go = Math.asin(Math.min(1, off / (ro - c)))
  const gi = Math.asin(Math.min(1, off / (ri + c)))
  const at = (t: number, rr: number): Pt => [rr * Math.cos(t), rr * Math.sin(t)]
  bend(...at(A + go, ro - c), c, A - Q, A + go, 6)
  bend(0, 0, ro, A + go, B - go, Math.max(1, Math.ceil((a1 - a0) / 3)))
  bend(...at(B - go, ro - c), c, B - go, B + Q, 6)
  bend(...at(B - gi, ri + c), c, B + Q, B - gi + Math.PI, 6)
  bend(0, 0, ri, B - gi, A + gi, Math.max(1, Math.ceil((a1 - a0) / 3)))
  bend(...at(A + gi, ri + c), c, A + gi - Math.PI, A - Q, 6)
  return out.filter((p, k) => {
    const q = out[(k + 1) % out.length]
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4
  })
}

/* i tratti del contorno rivolti verso di te: quelli che vanno da destra a sinistra */
function facing(pts: Pt[]): Pt[][] {
  const n = pts.length
  const runs: Pt[][] = []
  const near = pts.map((p, k) => pts[(k + 1) % n][0] < p[0] - 1e-6)
  const start = near.findIndex((v, k) => v && !near[(k + n - 1) % n])
  for (let k = 0; k < n && start >= 0; k++) {
    const j = (start + k) % n
    if (!near[j]) continue
    if (!near[(j + n - 1) % n]) runs.push([pts[j]])
    runs[runs.length - 1].push(pts[(j + 1) % n])
  }
  return runs
}
const line = (pts: Pt[]) => pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' L ')

type Spring = { x: number; v: number; to: number }
const settle = (s: Spring) => Math.abs(s.x - s.to) < 0.001 && Math.abs(s.v) < 0.001

function Figure({ v, up }: { v: string; up: boolean }) {
  return (
    <span className="bdg-roll" aria-hidden="true">
      {v.split('').map((c, i) => (
        <span key={`${v.length - i}`} className="bdg-wheel">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={c}
              className="bdg-digit"
              initial={{ y: up ? '0.3em' : '-0.3em', opacity: 0, filter: 'blur(3px)' }}
              animate={{ y: '0em', opacity: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, filter: 'blur(3px)', transition: { duration: 0.14 } }}
              transition={{ duration: 0.45, ease: [0.34, 1.45, 0.64, 1], delay: i * 0.03 }}
            >
              {c}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  )
}

export default function EventDonut({ title, slices, unit = 'persone' }: { title: string; slices: Slice[]; unit?: string }) {
  // gli spicchi a zero non si disegnano: resterebbero solo due tagli vuoti
  const cats = slices.filter((s) => s.amount > 0)
  const total = cats.reduce((n, c) => n + c.amount, 0)
  const spans = (() => {
    let a = 0
    return cats.map((c) => {
      const s = a
      a += (c.amount / total) * 360
      return [s, a] as const
    })
  })()
  const pct = (n: number) => Math.round((n / total) * 100)

  const root = useRef<HTMLDivElement>(null)
  const [sel, setSel] = useState<number | null>(null)
  const [hot, setHot] = useState<number | null>(null)
  const [, setFrame] = useState(0)
  const top = useRef<number | null>(null)
  const size = cats.length
  const make = (x: number) => Array.from({ length: 8 }, () => ({ x, v: 0, to: x }))
  const lift = useRef<Spring[]>(make(0))
  const hov = useRef<Spring[]>(make(0))
  const drop = useRef<Spring[]>(make(1))
  const uid = useId()
  const [view, setView] = useState<View>('3D')
  const solid = view === '3D'
  const tip = useRef<Spring>({ x: 1, v: 0, to: 1 })
  const rise = useRef<Spring[]>(make(1))
  const raf = useRef(0)
  const seen = useRef(false)
  const prevSel = useRef<number | null>(null)

  const kick = () => {
    if (raf.current) return
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(1 / 30, (now - last) / 1000)
      last = now
      let moving = false
      const run = (s: Spring, k: number, c: number) => {
        for (let n = 0; n < 2; n++) {
          const a = -k * (s.x - s.to) - c * s.v
          s.v += a * (dt / 2)
          s.x += s.v * (dt / 2)
        }
        if (settle(s)) {
          s.x = s.to
          s.v = 0
        } else moving = true
      }
      lift.current.forEach((s) => run(s, 320, 22)) // un filo oltre il segno, poi si assesta
      hov.current.forEach((s) => run(s, 500, 40))
      drop.current.forEach((s) => run(s, 260, 20))
      run(tip.current, 40, 12.6) // smorzamento critico: un anello che si ribalta troppo sembrerebbe rotto
      rise.current.forEach((s) => run(s, 190, 17))
      setFrame((f) => f + 1)
      raf.current = moving ? requestAnimationFrame(step) : 0
    }
    raf.current = requestAnimationFrame(step)
  }

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  // la prima volta che si vede: gli spicchi cadono nell'anello uno dopo l'altro
  useEffect(() => {
    const el = root.current
    if (!el) return
    const timers: number[] = []
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting) || seen.current) return
      seen.current = true
      drop.current.forEach((s, i) => {
        if (reduce) {
          s.x = s.to = 0
          return
        }
        timers.push(window.setTimeout(() => {
          s.to = 0
          kick()
        }, 120 + i * 90))
      })
      kick()
    })
    io.observe(el)
    return () => {
      io.disconnect()
      timers.forEach(clearTimeout)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // cambio di vista: l'anello si ribalta e gli spicchi salgono (o prima scendono)
  const was = useRef(solid)
  useEffect(() => {
    if (was.current === solid) return
    was.current = solid
    const to = solid ? 1 : 0
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ;[tip.current, ...rise.current].forEach((s) => {
        s.x = s.to = to
        s.v = 0
      })
      kick()
      return
    }
    const timers = rise.current.map((s, i) => window.setTimeout(() => {
      s.to = to
      kick()
    }, solid ? 340 + i * 80 : i * 30))
    timers.push(window.setTimeout(() => {
      tip.current.to = to
      kick()
    }, solid ? 0 : 120))
    return () => timers.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solid])

  const pick = (i: number | null) => {
    const next = i === sel ? null : i
    lift.current.forEach((s, k) => (s.to = k === next ? 1 : 0))
    if (next !== null) top.current = next
    prevSel.current = sel
    setSel(next)
    kick()
  }

  const point = (i: number | null) => {
    if (i === hot) return
    hov.current.forEach((s, k) => (s.to = k === i ? 1 : 0))
    setHot(i)
    kick()
  }

  const t = tip.current.x
  const tilt = mixP(TILT, t)
  const big = mixP(BIG, t)
  const table = CY + (DEPTH / 2) * t

  const slice = (i: number) => {
    const [s0, s1] = spans[i]
    const turn = 360 * t
    const m = rad((s0 + s1) / 2 + turn)
    const L = lift.current[i].x
    const up = hov.current[i].x * (1 - Math.min(1, Math.max(0, L)))
    const d = drop.current[i].x
    const ro = big + (L * SWELL + up * 2 - d * 14) * (1 - t)
    // con un solo spicchio niente tagli: un anello intero
    const pts = size === 1 ? ring((big * HOLE) / 100 - d * 14 * (1 - t), ro) : outline(s0 + turn, s1 + turn, (big * HOLE) / 100 - d * 14 * (1 - t), ro, mixP(ROUND, t))
    const tall = Math.max(0, DEPTH * rise.current[i].x)
    const ox = CX + Math.cos(m) * L * LIFT_OUT * t
    const oy = table + Math.sin(m) * L * LIFT_OUT * t * tilt - (L * LIFT_UP * (1 - Math.max(0, Math.sin(m))) + up * 3 + d * DROP) * t
    const at = (z: number) => ([x, y]: Pt): Pt => [ox + x, oy + y * tilt - z]
    return {
      top: size === 1 ? ringPath(pts, at(tall)) : `M ${line(pts.map(at(tall)))} Z`,
      walls: tall < 0.3 || size === 1 ? [] : facing(pts).map((run) => ({
        d: `M ${line(run.map(at(tall + 0.5)))} L ${line([...run].reverse().map(at(0)))} Z`,
        y: run.reduce((sum, p) => sum + p[1], 0) / run.length,
      })),
    }
  }

  const all = cats.map((_, i) => slice(i))
  const last = top.current !== null && top.current < size && lift.current[top.current].x > 0.08 ? top.current : null
  const rest = cats.map((_, i) => i).filter((i) => i !== last)
  const walls = rest.flatMap((i) => all[i].walls.map((w, k) => ({ ...w, i, k }))).sort((a, b) => a.y - b.y)
  const props = (i: number) => ({
    style: { ['--c' as string]: cats[i].hue, opacity: Math.min(1, Math.max(0, 1 - drop.current[i].x) ** 2) },
    'data-dim': (sel !== null && sel !== i) || undefined,
    onPointerEnter: () => point(i),
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation()
      pick(i)
    },
  })

  const shown = sel === null ? total : cats[sel].amount
  const up = sel === null ? prevSel.current !== null : true

  return (
    <div className="bdg" ref={root} style={{ maxWidth: W }}>
      <div className="bdg-head">
        <h3 className="bdg-title">{title}</h3>
        <div className="bdg-seg" role="radiogroup" aria-label="Vista">
          {VIEWS.map((x) => (
            <button key={x} type="button" role="radio" aria-checked={view === x} className="bdg-seg-opt" onClick={() => setView(x)} disabled={!total}>
              {view === x && <motion.span layoutId={`${uid}-thumb`} className="bdg-seg-thumb" transition={{ type: 'spring', stiffness: 380, damping: 39 }} />}
              <span className="bdg-seg-text">{x}</span>
            </button>
          ))}
        </div>
      </div>

      {total === 0 ? (
        <div className="bdg-empty">
          <span>0</span>
          <p>ancora nessuno</p>
        </div>
      ) : (
        <>
          <div className="bdg-plot" onPointerLeave={() => point(null)} onClick={() => sel !== null && pick(null)}>
            <svg viewBox={`0 0 ${PLOT} ${H}`} aria-hidden="true">
              {walls.map(({ i, k, d }) => <path key={`w${i}${k}`} className="bdg-wall" d={d} {...props(i)} />)}
              {rest.map((i) => <path key={`t${i}`} className="bdg-top" d={all[i].top} fillRule="evenodd" {...props(i)} />)}
              {last !== null && (
                <g>
                  {all[last].walls.map((w, k) => <path key={k} className="bdg-wall" d={w.d} {...props(last)} />)}
                  <path className="bdg-top" d={all[last].top} fillRule="evenodd" {...props(last)} />
                </g>
              )}
            </svg>

            <div className="bdg-mid" style={{ top: `${(CY / H) * 100}%` }}>
              <span className="bdg-fig" role="img" aria-label={sel === null ? `In tutto ${shown} ${unit}` : `${cats[sel].name}: ${shown}`}>
                <Figure v={String(shown)} up={up} />
              </span>
              <span className="bdg-cap">{sel === null ? unit : cats[sel].name}</span>
            </div>
          </div>

          <div className="bdg-keys" role="radiogroup" aria-label="Tipo">
            {cats.map((c, i) => (
              <button
                key={c.name}
                type="button"
                role="radio"
                aria-checked={sel === i}
                className="bdg-key"
                data-dim={(sel !== null && sel !== i) || undefined}
                style={{ ['--c' as string]: c.hue }}
                onClick={() => pick(i)}
                onPointerEnter={() => point(i)}
                onPointerLeave={() => point(null)}
              >
                <span className="bdg-dot" />
                <span className="bdg-key-name">{c.name}</span>
                <span className="bdg-key-pct">{c.amount} - {pct(c.amount)}%</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/* un anello intero (quando c'è un solo tipo): cerchio esterno + buco */
function ring(ri: number, ro: number): Pt[] {
  const pts: Pt[] = []
  for (let k = 0; k <= 96; k++) pts.push([ro * Math.cos((k / 96) * Math.PI * 2), ro * Math.sin((k / 96) * Math.PI * 2)])
  for (let k = 96; k >= 0; k--) pts.push([ri * Math.cos((k / 96) * Math.PI * 2), ri * Math.sin((k / 96) * Math.PI * 2)])
  return pts
}
const ringPath = (pts: Pt[], at: (p: Pt) => Pt) => {
  const half = pts.length / 2
  return `M ${line(pts.slice(0, half).map(at))} Z M ${line(pts.slice(half).map(at))} Z`
}
