import { useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion, useAnimationControls } from 'framer-motion'

export type SendStatus = 'idle' | 'pending' | 'success' | 'error'

// schegge del colore del bottone che saltano dal bordo alto, quando l'invio riesce
const makeChips = () =>
  Array.from({ length: 18 }, (_, i) => {
    const left = 15 + Math.random() * 70
    return { left, x: (left < 50 ? -1 : 1) * Math.random() * 60, up: -22 - Math.random() * 34, turn: Math.random() * 360, wide: i % 3 === 0 }
  })

/**
 * Bottone d'invio, dal "Particle Button" di KokonutUI (MIT, @dorianbaffier):
 * rotella mentre invia, spunta e scintille se va, scossa se non va.
 */
export default function SendButton({ status, children }: { status: SendStatus; children: string }) {
  const shake = useAnimationControls()
  const [chips] = useState(makeChips)
  useEffect(() => {
    if (status === 'error') shake.start({ x: [0, -5, 5, -3, 3, 0] }, { duration: 0.32 })
  }, [status, shake])

  const text = { idle: children, pending: 'Invio', success: 'Fatto', error: 'Riprova' }[status]
  return (
    <MotionConfig reducedMotion="user">
      <motion.button type="submit" className="send" animate={shake} aria-busy={status === 'pending'} aria-disabled={status === 'pending' || status === 'success'}>
        {status === 'success' && chips.map((c, i) => (
          <motion.i key={i} aria-hidden="true" data-wide={c.wide} style={{ left: `${c.left}%` }} initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: c.x, y: [0, c.up, c.up + 40], rotate: c.turn, opacity: [1, 1, 0] }} transition={{ duration: 0.65, ease: 'easeOut' }} />
        ))}
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span key={status} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
            {status === 'pending' && <svg className="send__spin" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" opacity="0.25" /><path d="M14 8a6 6 0 0 0-6-6" /></svg>}
            {status === 'success' && <svg viewBox="0 0 16 16" aria-hidden="true"><motion.path d="M3.5 8.5 6.5 11.5 12.5 4.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.08 }} /></svg>}
            {text}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </MotionConfig>
  )
}
