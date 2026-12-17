import { useEffect, useId, useRef } from 'react'

/**
 * Il wordmark "MIRAGE" deformato come aria calda sull'asfalto.
 * La distorsione è lieve a riposo e cresce quando il puntatore si avvicina.
 */
export default function HazeWordmark({ text = 'Mirage' }: { text?: string }) {
  const filterId = useId().replace(/:/g, '')
  const wrapRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<SVGFEDisplacementMapElement>(null)

  useEffect(() => {
    const wrap = wrapRef.current
    const map = mapRef.current
    if (!wrap || !map) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      map.setAttribute('scale', '0')
      return
    }

    const REST = 5
    const MAX = 26
    let target = REST
    let current = REST
    let raf = 0

    const onMove = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect()
      const cy = r.top + r.height / 2
      const dy = Math.abs(e.clientY - cy) / (r.height * 1.4)
      const inside = e.clientX >= r.left && e.clientX <= r.right
      target = inside ? REST + (MAX - REST) * Math.max(0, 1 - dy) : REST
    }
    const onLeave = () => {
      target = REST
    }

    const tick = () => {
      current += (target - current) * 0.06
      map.setAttribute('scale', current.toFixed(2))
      raf = requestAnimationFrame(tick)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <div className="haze" ref={wrapRef}>
      <svg className="haze__defs" aria-hidden="true" focusable="false">
        <filter id={filterId} x="-8%" y="-15%" width="116%" height="130%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.004 0.03" numOctaves="1" seed="7" result="noise">
            <animate
              attributeName="baseFrequency"
              dur="9s"
              values="0.004 0.03; 0.005 0.045; 0.004 0.03"
              repeatCount="indefinite"
            />
          </feTurbulence>
          <feDisplacementMap ref={mapRef} in="SourceGraphic" in2="noise" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <h1 className="haze__word" style={{ filter: `url(#${filterId})` }}>
        {text}
      </h1>
    </div>
  )
}
