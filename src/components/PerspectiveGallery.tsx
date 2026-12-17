// Adattato da PerspectiveGallery (21st.dev): stesse trasformazioni 3D,
// ma con le copertine delle serate al posto dei gradienti, swipe su mobile
// e stili nel CSS del progetto invece di Tailwind.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { driveImage } from '../data/events'

export type PerspectiveItem = {
  key: string
  title: string
  subtitle: string
  imageId?: string
  href: string
}

type Props = {
  title: string
  description: string
  items: PerspectiveItem[]
  /** Card attiva all'apertura (default: quella centrale) */
  initial?: number
}

export default function PerspectiveGallery({ title, description, items, initial }: Props) {
  const navigate = useNavigate()
  const [active, setActive] = useState(initial ?? Math.floor(items.length / 2))
  const stage = useRef<HTMLDivElement>(null)
  const pos = useRef(active)
  const target = useRef(active)
  const cards = useRef<(HTMLDivElement | null)[]>([])
  const touchX = useRef<number | null>(null)

  useEffect(() => {
    target.current = active
  }, [active])

  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    const loop = () => {
      pos.current += (target.current - pos.current) * (reduce ? 1 : 0.1)
      const w = Math.min(280, (stage.current?.clientWidth ?? 800) * 0.46)
      cards.current.forEach((el, i) => {
        if (!el) return
        const d = i - pos.current
        const a = Math.min(Math.abs(d), 3)
        el.style.transform = `translate3d(${d * w * 0.74}px,0,${-a * 110}px) rotateY(${Math.max(-1, Math.min(1, -d)) * Math.min(a, 1.4) * 38}deg) scale(${1 - a * 0.04})`
        el.style.opacity = String(1 - Math.min(a / 3.4, 0.85))
        el.style.zIndex = String(100 - Math.round(a * 10))
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [items.length])

  const clamp = (n: number) => Math.max(0, Math.min(items.length - 1, n))
  const current = items[active]

  return (
    <section
      className="pg"
      aria-roledescription="carousel"
      aria-label={title}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') setActive((a) => clamp(a + 1))
        if (e.key === 'ArrowLeft') setActive((a) => clamp(a - 1))
        if (e.key === 'Enter' && e.target === e.currentTarget) navigate(current.href)
      }}
    >
      <h1 className="pg__title">{title}</h1>
      <p className="pg__desc">{description}</p>

      <div
        ref={stage}
        className="pg__stage"
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse') return
          const r = e.currentTarget.getBoundingClientRect()
          setActive(clamp(Math.round(((e.clientX - r.left) / r.width) * (items.length - 1))))
        }}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return
          const dx = e.changedTouches[0].clientX - touchX.current
          if (Math.abs(dx) > 40) setActive((a) => clamp(a + (dx < 0 ? 1 : -1)))
          touchX.current = null
        }}
      >
        {items.map((it, i) => (
          <div
            key={it.key}
            ref={(el) => {
              cards.current[i] = el
            }}
            className="pg__slot"
          >
            <button
              type="button"
              className="pg__card"
              aria-label={i === active ? `Apri le foto: ${it.title}, ${it.subtitle}` : `${it.title}, ${it.subtitle}`}
              aria-current={i === active}
              onClick={() => (i === active ? navigate(it.href) : setActive(i))}
            >
              {it.imageId && (
                <img
                  className="pg__img"
                  src={driveImage(it.imageId, 640)}
                  alt=""
                  referrerPolicy="no-referrer"
                  draggable={false}
                />
              )}
              <span aria-hidden="true" className="pg__sheen" />
              <span className="pg__caption">
                <span className="pg__card-title">{it.title}</span>
                <span className="pg__card-sub">{it.subtitle}</span>
              </span>
            </button>
          </div>
        ))}
      </div>

      <div className="pg__controls">
        <button
          type="button"
          aria-label="Serata precedente"
          onClick={() => setActive((a) => clamp(a - 1))}
          disabled={active === 0}
          className="pg__arrow"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
        <p className="pg__count" aria-live="polite">
          {active + 1} / {items.length}
        </p>
        <button
          type="button"
          aria-label="Serata successiva"
          onClick={() => setActive((a) => clamp(a + 1))}
          disabled={active === items.length - 1}
          className="pg__arrow"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </button>
      </div>

      <button type="button" className="btn btn--hot pg__open" onClick={() => navigate(current.href)}>
        Apri le foto
      </button>
    </section>
  )
}
