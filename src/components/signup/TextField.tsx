import { useId, useState, type ComponentProps } from 'react'
import { motion, useAnimationControls } from 'framer-motion'
import { reducedMotion } from '../../hooks'

type Props = Omit<ComponentProps<'input'>, 'id' | 'className'> & { label: string; hint: string }

/**
 * Campo di testo, dal "Card Field" di KokonutUI (MIT, @dorianbaffier):
 * etichetta sopra, riquadro basso, e se qualcosa non va una scossa e il motivo sotto.
 * `hint` è cosa scrivere quando il valore non va bene.
 */
export default function TextField({ label, hint, onChange, ...input }: Props) {
  const id = useId()
  const shake = useAnimationControls()
  const [bad, setBad] = useState(false)

  return (
    <div className="tf" data-bad={bad}>
      <label htmlFor={id}>{label}</label>
      <motion.div animate={shake}>
        <input
          {...input}
          id={id}
          aria-invalid={bad}
          aria-describedby={bad ? `${id}-hint` : undefined}
          onInvalid={() => {
            setBad(true)
            if (!reducedMotion()) shake.start({ x: [0, -8, 7, -4, 2, 0] }, { duration: 0.36, ease: 'easeOut' })
          }}
          onChange={(e) => {
            if (bad && e.target.validity.valid) setBad(false)
            onChange?.(e)
          }}
        />
      </motion.div>
      {bad && <p id={`${id}-hint`}>{hint}</p>}
    </div>
  )
}
