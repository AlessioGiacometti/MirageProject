import { useEffect, useRef, type RefObject } from 'react'

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Avanzamento dello scroll dentro un elemento alto più dello schermo:
 * 0 quando il bordo alto tocca la cima, 1 quando il fondo tocca il fondo.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, onProgress: (p: number) => void) {
  const cb = useRef(onProgress)
  useEffect(() => {
    cb.current = onProgress
  })
  useEffect(() => {
    let raf = 0
    const measure = () => {
      raf = 0
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const span = Math.max(1, r.height - innerHeight)
      cb.current(Math.max(0, Math.min(1, -r.top / span)))
    }
    const ask = () => {
      raf ||= requestAnimationFrame(measure)
    }
    measure()
    addEventListener('scroll', ask, { passive: true })
    addEventListener('resize', ask)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', ask)
      removeEventListener('resize', ask)
    }
  }, [ref])
}
