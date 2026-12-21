import { useEffect, useRef, useState } from 'react'
import { lengthOf, toPath, type Point } from '../ecg'
import { reducedMotion } from '../hooks'

const SEEN = 'mirage-battito'
// il tracciato, dal centro dello schermo; il quinto punto è il picco da cui parte la scintilla
const SPIKE: Point[] = [[-70, 0], [-48, 0], [-34, -26], [-18, 36], [0, -56], [18, 54], [34, 0], [56, 0], [68, -14], [80, 12], [92, 0]]
const DRAW = 900

const wanted = () => !reducedMotion() && (!sessionStorage.getItem(SEEN) || new URLSearchParams(location.search).has('intro'))

/** Braci che salgono, più lo scoppio di scintille sul picco. */
function embers(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const dpr = Math.min(devicePixelRatio, 2)
  const W = (canvas.width = innerWidth * dpr)
  const H = (canvas.height = innerHeight * dpr)
  const rnd = (min: number, max: number) => min + Math.random() * (max - min)
  const ember = (y: number) => ({
    x: rnd(0, W), y, r: rnd(0.6, 2.4) * dpr, vy: rnd(0.25, 0.75) * dpr, sway: rnd(0, 6.28), life: rnd(0.4, 1), hue: rnd(12, 28),
  })
  const rising = Array.from({ length: innerWidth < 700 ? 38 : 70 }, () => ember(rnd(0, H)))
  const sparks = Array.from({ length: 90 }, () => {
    const a = rnd(0, 6.28)
    const v = rnd(1.5, 5.5) * dpr
    return { x: W / 2, y: H / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(1, 3) * dpr, a: 1, hue: rnd(14, 30) }
  })
  let alpha = 0
  let raf = 0
  let before = performance.now()
  const frame = (now: number) => {
    const f = Math.min(3, (now - before) / 16.7) // stessa velocità anche sugli schermi a 120 Hz
    before = now
    alpha = Math.min(1, alpha + 0.02 * f)
    ctx.clearRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'lighter'
    for (const p of rising) {
      p.y -= p.vy * f
      p.sway += 0.02 * f
      p.x += Math.sin(p.sway) * 0.35 * dpr * f
      if (p.y < -20) Object.assign(p, ember(H + 20 * dpr))
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4)
      glow.addColorStop(0, `hsla(${p.hue},100%,62%,${Math.min(1, p.y / H + 0.15) * p.life * alpha})`)
      glow.addColorStop(1, `hsla(${p.hue},100%,50%,0)`)
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r * 4, 0, 6.3)
      ctx.fill()
    }
    for (const s of sparks) {
      if (s.a < 0.02) continue
      s.x += s.vx * f
      s.y += s.vy * f
      s.vx *= 0.95 ** f
      s.vy = s.vy * 0.95 ** f + 0.05 * dpr * f
      s.a *= 0.94 ** f
      ctx.fillStyle = `hsla(${s.hue},100%,68%,${s.a})`
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.r, 0, 6.3)
      ctx.fill()
    }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => cancelAnimationFrame(raf)
}

/**
 * Apertura, dal primo sito Mirage: un punto che pulsa, il tracciato, la scintilla sul picco,
 * "Mirage" scritto a mano e l'iride che si apre sulla pagina. Una volta per visita, un tocco la salta.
 * Per rivederla: ?intro nell'indirizzo.
 */
export default function Loader() {
  const [show, setShow] = useState(wanted)
  return show ? <Intro onEnd={() => setShow(false)} /> : null
}

const OPEN = 7

function Intro({ onEnd }: { onEnd: () => void }) {
  // 1 punto, 2 battiti, 3 tracciato, 4 scintilla, 5 scritta, 6 slogan, 7 l'iride si apre
  const [step, setStep] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const end = useRef(onEnd)
  const [line] = useState<Point[]>(() => {
    const c = innerWidth / 2
    return [[0, 60], ...SPIKE.map(([x, y]): Point => [c + x, 60 + y]), [innerWidth, 60]]
  })

  useEffect(() => {
    const timers: number[] = []
    const peak = 1400 + (DRAW * lengthOf(line.slice(0, 6))) / lengthOf(line)
    let live = true
    const start = () => {
      if (!live) return
      ;[120, 520, 1400, peak, 2660, 3300, 4450].forEach((ms, i) => timers.push(setTimeout(() => setStep((s) => Math.max(s, i + 1)), ms)))
    }
    // aspetta il corsivo, al massimo 1,2 secondi, così la scritta parte già giusta
    Promise.race([document.fonts.load('170px "Great Vibes"'), new Promise((r) => setTimeout(r, 1200))]).then(start, start)
    document.documentElement.style.overflow = 'hidden'
    return () => {
      live = false
      timers.forEach(clearTimeout)
      document.documentElement.style.overflow = ''
    }
  }, [line])

  const lit = step >= 4
  useEffect(() => {
    if (lit) return embers(canvas.current!)
  }, [lit])

  const opening = step === OPEN
  useEffect(() => {
    if (!opening) return
    sessionStorage.setItem(SEEN, '1')
    document.documentElement.style.overflow = ''
    const t = setTimeout(() => end.current(), 950)
    return () => clearTimeout(t)
  }, [opening])

  const reached = Array.from({ length: step }, (_, i) => `s${i + 1}`).join(' ')
  return (
    <div className={`intro ${reached}`} aria-hidden="true" onClick={() => setStep(OPEN)}>
      <div className="intro__iris" />
      <div className="intro__stage">
        <div className="intro__flash" />
        <div className="intro__dot" />
        <svg className="intro__ecg"><path d={toPath(line)} pathLength={1} /></svg>
        <div className="intro__brand">
          <svg viewBox="0 0 600 230"><text x="300" y="160" textAnchor="middle">Mirage</text></svg>
          <p>Bring the <em>pulse</em> back</p>
        </div>
        <canvas ref={canvas} />
      </div>
    </div>
  )
}
