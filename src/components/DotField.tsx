import { useEffect, useRef } from 'react'
import { reducedMotion } from '../hooks'

/*
 * Sfondo a puntini, dal "Dot Field" di KokonutUI (MIT, @dorianbaffier), senza
 * le reazioni a mouse e dito: i punti crescono e calano piano, da soli.
 * La tela è alta quanto lo schermo e resta ferma mentre il contenuto scorre,
 * così costa uguale anche su una pagina lunga. Colore e leggerezza: .dots nel CSS.
 */

/** Distanza tra i punti, in px */
const SPACING = 16
/** Larghezza di una macchia chiara o scura, in px */
const NOISE_SCALE = 240
const NOISE_SPEED = 0.07
/** Il movimento è lento: bastano 30 disegni al secondo */
const FRAME_MS = 33
const SIZES = 10

/** Rumore di Perlin 3D, sempre uguale a ogni visita */
function createNoise(seed: number) {
  const p = Array.from({ length: 256 }, (_, i) => i)
  let state = seed
  for (let i = 255; i > 0; i--) {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0
    const j = Math.floor((state / 4_294_967_296) * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  const perm = Uint8Array.from({ length: 512 }, (_, i) => p[i & 255])
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const grad = (hash: number, x: number, y: number, z: number) => {
    const h = hash & 15
    const u = h < 8 ? x : y
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z
    return (h & 1 ? -u : u) + (h & 2 ? -v : v)
  }
  return (x: number, y: number, z: number) => {
    const [X, Y, Z] = [Math.floor(x), Math.floor(y), Math.floor(z)]
    const [fx, fy, fz] = [x - X, y - Y, z - Z]
    const [u, v, w] = [fade(fx), fade(fy), fade(fz)]
    const A = perm[X & 255] + (Y & 255)
    const B = perm[(X & 255) + 1] + (Y & 255)
    const plane = (k: number) => {
      const c = (Z & 255) + k
      return lerp(
        lerp(grad(perm[perm[A] + c], fx, fy, fz - k), grad(perm[perm[B] + c], fx - 1, fy, fz - k), u),
        lerp(grad(perm[perm[A + 1] + c], fx, fy - 1, fz - k), grad(perm[perm[B + 1] + c], fx - 1, fy - 1, fz - k), u),
        v,
      )
    }
    return lerp(plane(0), plane(1), w)
  }
}

const noise = createNoise(7)

/** I punti di pari grandezza stanno in un solo tracciato: poche riempiture invece di migliaia */
function draw(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
  const cols = Math.ceil(w / SPACING) + 1
  const rows = Math.ceil(h / SPACING) + 1
  const x0 = (w - (cols - 1) * SPACING) / 2
  const y0 = (h - (rows - 1) * SPACING) / 2
  const z = time * NOISE_SPEED
  const paths = Array.from({ length: SIZES }, () => new Path2D())
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = x0 + i * SPACING
      const y = y0 + j * SPACING
      const nx = x / NOISE_SCALE
      const ny = y / NOISE_SCALE
      const n = noise(nx, ny, z) * 0.75 + noise(nx * 2.1 + 9.3, ny * 2.1 + 3.7, z * 1.3) * 0.25
      const tone = Math.min(1, Math.max(0, 0.5 + n * 1.1))
      const size = Math.round((0.12 + 0.6 * tone) * (SIZES - 1))
      const radius = (SPACING * 0.3 * size) / (SIZES - 1)
      paths[size].moveTo(x + radius, y)
      paths[size].arc(x, y, radius, 0, Math.PI * 2)
    }
  }
  ctx.clearRect(0, 0, w, h)
  paths.forEach((path, size) => {
    ctx.globalAlpha = 0.2 + (0.32 * size) / (SIZES - 1)
    ctx.fill(path)
  })
}

/** Va messo come primo figlio di un elemento `position: relative; isolation: isolate` */
export default function DotField() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const still = reducedMotion()
    let w = 0, h = 0, time = 0, last = 0, raf = 0
    let onScreen = true

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (last && now - last < FRAME_MS) return
      time += last ? Math.min((now - last) / 1000, 0.1) : 0
      last = now
      draw(ctx, w, h, time)
    }
    // fuori vista o con la scheda in secondo piano non disegna niente
    const run = () => {
      cancelAnimationFrame(raf)
      last = 0
      if (onScreen && !document.hidden && !still) raf = requestAnimationFrame(frame)
    }
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = getComputedStyle(canvas).color
      draw(ctx, w, h, time)
    }

    resize()
    const sizes = new ResizeObserver(resize)
    sizes.observe(canvas)
    const seen = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting
      run()
    })
    seen.observe(canvas)
    document.addEventListener('visibilitychange', run)
    return () => {
      cancelAnimationFrame(raf)
      sizes.disconnect()
      seen.disconnect()
      document.removeEventListener('visibilitychange', run)
    }
  }, [])

  return <div className="dots" aria-hidden="true"><canvas ref={ref} /></div>
}
