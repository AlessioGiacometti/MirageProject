import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { reducedMotion } from '../hooks'

/*
 * Movimento ripreso da "Momentum Rail" di Kokonut UI (@dorianbaffier, licenza MIT)
 * https://kokonutui.com/docs/cards/carousel-cards
 * Col dito scorre il browser. Col mouse si trascina: la velocità al rilascio decide
 * dove arriva, una molla lo ferma sulla scheda più vicina e ai bordi fa resistenza.
 * Le schede devono essere tutte larghe uguali.
 */
const STIFFNESS = 170
const DAMPING = 26
const DECELERATION = 0.997
const DRAG_THRESHOLD = 4

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const rubber = (over: number, size: number) => Math.sign(over) * (1 - 1 / ((Math.abs(over) * 0.55) / size + 1)) * size

export function useMomentumRail(
  railRef: RefObject<HTMLElement | null>,
  trackRef: RefObject<HTMLElement | null>,
  onIndex: (index: number) => void,
) {
  const s = useRef({
    mode: 'idle' as 'idle' | 'pressing' | 'dragging' | 'spring',
    pointerId: -1, startX: 0, startPos: 0, pos: 0, vel: 0, target: 0, raf: 0, last: 0,
    samples: [] as { t: number; x: number }[],
    skipClick: false,
    caught: false,
  }).current
  const cb = useRef(onIndex)
  useEffect(() => {
    cb.current = onIndex
  })

  /** Distanza tra una scheda e la successiva: la scheda i è al centro quando lo scroll vale i * passo */
  const pitch = useCallback(() => {
    const [a, b] = trackRef.current?.children ?? []
    return a && b ? (b as HTMLElement).offsetLeft - (a as HTMLElement).offsetLeft : 1
  }, [trackRef])
  const indexAt = useCallback(
    (pos: number) => clamp(Math.round(pos / pitch()), 0, Math.max(0, (trackRef.current?.children.length ?? 1) - 1)),
    [pitch, trackRef],
  )

  const apply = useCallback((pos: number) => {
    const rail = railRef.current
    const track = trackRef.current
    if (!rail || !track) return
    const inside = clamp(pos, 0, rail.scrollWidth - rail.clientWidth)
    rail.scrollLeft = inside
    const over = pos - inside
    track.style.transform = Math.abs(over) > 0.1 ? `translate3d(${-rubber(over, rail.clientWidth)}px,0,0)` : ''
  }, [railRef, trackRef])

  /** Mentre si muove da qui, l'aggancio del browser sta spento */
  const setFree = useCallback((free: boolean) => {
    if (railRef.current) railRef.current.dataset.free = String(free)
  }, [railRef])

  const springTo = useCallback((target: number, velocity: number) => {
    const rail = railRef.current
    if (!rail) return
    cancelAnimationFrame(s.raf)
    if (s.mode === 'idle') s.pos = rail.scrollLeft
    s.target = target
    s.vel = velocity
    const settle = () => {
      s.mode = 'idle'
      s.pos = target
      apply(target)
      setFree(false)
    }
    if (reducedMotion()) return settle()
    s.mode = 'spring'
    setFree(true)
    s.last = performance.now()
    const step = (now: number) => {
      const h = Math.min(Math.max(0, now - s.last) / 1000, 1 / 30) / 4
      s.last = now
      for (let i = 0; i < 4; i++) {
        s.vel += (-STIFFNESS * (s.pos - s.target) - DAMPING * s.vel) * h
        s.pos += s.vel * h
      }
      if (Math.abs(s.pos - s.target) < 0.5 && Math.abs(s.vel) < 8) return settle()
      apply(s.pos)
      s.raf = requestAnimationFrame(step)
    }
    s.raf = requestAnimationFrame(step)
  }, [apply, railRef, s, setFree])

  /** Porta al centro la scheda `index`; con `instant` senza animazione */
  const goTo = useCallback((index: number, instant = false) => {
    const last = (trackRef.current?.children.length ?? 1) - 1
    const target = clamp(index, 0, last) * pitch()
    if (!instant) return springTo(target, s.mode === 'spring' ? s.vel : 0)
    cancelAnimationFrame(s.raf)
    s.mode = 'idle'
    apply(target)
    setFree(false)
  }, [apply, pitch, s, setFree, springTo, trackRef])

  /** Avanti o indietro, contando da dove il carosello sta andando */
  const move = useCallback((delta: number) => {
    const rail = railRef.current
    if (rail) goTo(indexAt(s.mode === 'spring' ? s.target : rail.scrollLeft) + delta)
  }, [goTo, indexAt, railRef, s])

  useEffect(() => {
    const rail = railRef.current
    if (!rail) return
    let scrollRaf = 0
    const onScroll = () => {
      cancelAnimationFrame(scrollRaf)
      scrollRaf = requestAnimationFrame(() => cb.current(indexAt(rail.scrollLeft)))
    }
    const skipNextClick = () => {
      s.skipClick = true
      setTimeout(() => (s.skipClick = false), 0)
    }
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      cancelAnimationFrame(s.raf)
      s.caught = s.mode === 'spring'
      if (!s.caught) s.pos = rail.scrollLeft
      s.mode = 'pressing'
      s.pointerId = e.pointerId
      s.startX = e.clientX
      s.startPos = s.pos
      s.samples = [{ t: e.timeStamp, x: e.clientX }]
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== s.pointerId) return
      const dx = e.clientX - s.startX
      if (s.mode === 'pressing' && Math.abs(dx) > DRAG_THRESHOLD) {
        s.mode = 'dragging'
        rail.setPointerCapture(e.pointerId)
        rail.dataset.dragging = 'true'
        setFree(true)
      }
      if (s.mode !== 'dragging') return
      s.pos = s.startPos - dx
      apply(s.pos)
      s.samples.push({ t: e.timeStamp, x: e.clientX })
      while (s.samples.length > 2 && e.timeStamp - s.samples[0].t > 100) s.samples.shift()
    }
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== s.pointerId) return
      s.pointerId = -1
      if (s.mode !== 'dragging') {
        if (s.caught) {
          skipNextClick()
          return springTo(indexAt(s.pos) * pitch(), 0)
        }
        s.mode = 'idle'
        return
      }
      rail.dataset.dragging = 'false'
      skipNextClick()
      const a = s.samples[0]
      const b = s.samples[s.samples.length - 1]
      // px al millisecondo negli ultimi 100ms; se ci si è fermati prima di lasciare non è un lancio
      const v = b.t > a.t && e.timeStamp - b.t <= 60 ? -(b.x - a.x) / (b.t - a.t) : 0
      springTo(indexAt(s.pos + (v * DECELERATION) / (1 - DECELERATION)) * pitch(), v * 1000)
    }
    const onClick = (e: MouseEvent) => {
      if (!s.skipClick) return
      e.preventDefault()
      e.stopPropagation()
      s.skipClick = false
    }
    // rotella o dito: da qui in poi comanda il browser
    const onNative = () => {
      if (s.mode !== 'spring') return
      cancelAnimationFrame(s.raf)
      s.mode = 'idle'
      apply(clamp(s.pos, 0, rail.scrollWidth - rail.clientWidth))
      setFree(false)
    }
    const stop = new AbortController()
    const on = { signal: stop.signal }
    const quiet = { ...on, passive: true }
    rail.addEventListener('scroll', onScroll, quiet)
    rail.addEventListener('pointerdown', onDown, on)
    rail.addEventListener('pointermove', onMove, on)
    rail.addEventListener('pointerup', onUp, on)
    rail.addEventListener('pointercancel', onUp, on)
    rail.addEventListener('lostpointercapture', onUp, on)
    rail.addEventListener('click', onClick, { ...on, capture: true })
    rail.addEventListener('wheel', onNative, quiet)
    rail.addEventListener('touchstart', onNative, quiet)
    return () => {
      stop.abort()
      cancelAnimationFrame(scrollRaf)
      cancelAnimationFrame(s.raf)
      s.mode = 'idle'
    }
  }, [apply, indexAt, pitch, railRef, s, setFree, springTo])

  return { goTo, move }
}
