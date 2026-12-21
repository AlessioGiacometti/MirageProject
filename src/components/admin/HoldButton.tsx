import { useEffect, useRef, useState } from 'react'
import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls } from 'framer-motion'

/**
 * Pulsante da tenere premuto, dall'"Hold Button" di KokonutUI (MIT, @dorianbaffier).
 * Per le azioni che non si possono annullare: un tocco per sbaglio non fa niente.
 * Funziona anche da tastiera tenendo premuto Invio o Spazio.
 */
export default function HoldButton({ children, onHold, disabled }: { children: string; onHold: () => void; disabled?: boolean }) {
  const [holding, setHolding] = useState(false)
  const progress = useMotionValue(0)
  const clipPath = useTransform(progress, (p) => `inset(0 ${(1 - p) * 100}% 0 0)`)
  const run = useRef<AnimationPlaybackControls | null>(null)
  useEffect(() => () => run.current?.stop(), [])

  const start = () => {
    if (disabled || holding) return
    setHolding(true)
    run.current?.stop()
    run.current = animate(progress, 1, {
      duration: (1 - progress.get()) * 1.2,
      ease: 'linear',
      onComplete: () => {
        progress.set(0)
        setHolding(false)
        onHold()
      },
    })
  }
  const stop = () => {
    if (!holding) return
    setHolding(false)
    run.current?.stop()
    run.current = animate(progress, 0, { duration: progress.get() * 0.3 })
  }
  const isKey = (k: string) => k === 'Enter' || k === ' '

  return (
    <button
      type="button"
      className="hold"
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        // il dito che scivola fuori annulla: senza questo resterebbe "agganciato" al pulsante
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
        start()
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (!isKey(e.key)) return
        e.preventDefault()
        if (!e.repeat) start()
      }}
      onKeyUp={(e) => isKey(e.key) && stop()}
    >
      <span>{children}</span>
      <motion.span className="hold__fill" aria-hidden="true" style={{ clipPath }}>{children}</motion.span>
    </button>
  )
}
