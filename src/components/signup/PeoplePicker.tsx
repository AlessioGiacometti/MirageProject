import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { AnimatePresence, MotionConfig, animate, motion, useAnimationControls, useMotionValue } from 'framer-motion'

type Props = {
  label: string
  value: number
  min: number
  max: number
  onChange: (n: number) => void
}

/** Pixel di trascinamento per ogni persona in più o in meno */
const SCRUB = 24
const EASE = [0.23, 1, 0.32, 1] as const

/**
 * Quante persone, dal "Team Selector" di KokonutUI (MIT, @dorianbaffier):
 * si tocca − e + oppure si trascina il numero di lato. A fine corsa si scuote.
 * Senza gli avatar dell'originale.
 */
export default function PeoplePicker({ label, value, min, max, onChange }: Props) {
  const [dir, setDir] = useState(1)
  const scrub = useRef<{ id: number; x: number; from: number } | null>(null)
  const pull = useMotionValue(0)
  const shake = useAnimationControls()

  const set = (n: number) => {
    const next = Math.min(max, Math.max(min, n))
    if (next === value) return
    setDir(next > value ? 1 : -1)
    onChange(next)
  }
  const step = (d: number) => {
    if (value + d < min || value + d > max) return void shake.start({ x: [0, -3, 3, -2, 2, 0] }, { duration: 0.28, ease: EASE })
    set(value + d)
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || scrub.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    scrub.current = { id: e.pointerId, x: e.clientX, from: value }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = scrub.current
    if (s?.id !== e.pointerId) return
    const raw = s.from + (e.clientX - s.x) / SCRUB
    set(Math.round(raw))
    // oltre il limite il numero segue ancora il dito, ma sempre meno
    const over = (raw < min ? raw - min : raw > max ? raw - max : 0) * SCRUB
    pull.set(Math.sign(over) * 14 * (1 - Math.exp(-Math.abs(over) / 56)))
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    if (scrub.current?.id !== e.pointerId) return
    scrub.current = null
    animate(pull, 0, { type: 'spring', stiffness: 600, damping: 32 })
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const move: Record<string, () => void> = {
      ArrowUp: () => step(1), ArrowRight: () => step(1), ArrowDown: () => step(-1), ArrowLeft: () => step(-1),
      Home: () => set(min), End: () => set(max),
    }
    if (!move[e.key]) return
    e.preventDefault()
    move[e.key]()
  }

  const unit = value === 1 ? 'persona' : 'persone'

  return (
    <MotionConfig reducedMotion="user">
      <div className="people">
        <p>{label}</p>
        <motion.div className="people__count" animate={shake}>
          <button type="button" aria-disabled={value <= min} aria-label="Una persona in meno" onClick={() => step(-1)}>−</button>
          <motion.div
            className="people__n"
            role="spinbutton"
            tabIndex={0}
            aria-label={label}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value}
            aria-valuetext={`${value} ${unit}`}
            style={{ x: pull }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onKeyDown={onKey}
          >
            <AnimatePresence initial={false} mode="popLayout" custom={dir}>
              <motion.b
                key={value}
                custom={dir}
                variants={{ enter: (d: number) => ({ opacity: 0, y: d * 10 }), on: { opacity: 1, y: 0 }, exit: (d: number) => ({ opacity: 0, y: d * -10 }) }}
                initial="enter"
                animate="on"
                exit="exit"
                transition={{ duration: 0.18, ease: EASE }}
              >
                {value}
              </motion.b>
            </AnimatePresence>
            <small>{unit}</small>
          </motion.div>
          <button type="button" aria-disabled={value >= max} aria-label="Una persona in più" onClick={() => step(1)}>+</button>
        </motion.div>
      </div>
    </MotionConfig>
  )
}
