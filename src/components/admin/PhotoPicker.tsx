import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import DriveImg from '../DriveImg'

export type PhotoSource = { slug: string; title: string; photos: string[] }

type Props = {
  title: string
  /** Serate tra cui scegliere; con una sola non c'è il selettore */
  sources: PhotoSource[]
  /** Foto scelte ora, in ordine */
  value: string[]
  /** Se ne possono scegliere più d'una: si conferma con Fatto. Altrimenti basta un tocco */
  multi?: boolean
  onPick: (ids: string[]) => void
  onClose: () => void
}

/** Il giro di matita: un'ellisse un po' storta che non si chiude, diversa per ogni foto */
function loop(seed: number) {
  const start = -2.2 + ((seed * 37) % 60) / 100
  return Array.from({ length: 49 }, (_, i) => {
    const a = start + ((Math.PI * 2 + 0.45) * i) / 48
    const r = (1 + i / 800) * (1 + Math.sin(a * 3 + seed) * 0.018)
    return `${i ? 'L' : 'M'}${(50 + Math.cos(a) * 45 * r).toFixed(1)} ${(50 + Math.sin(a) * 46 * r).toFixed(1)}`
  }).join(' ')
}

/**
 * Finestra per scegliere le foto, dal "Contact Sheet" di KokonutUI
 * (MIT, @dorianbaffier): si cerchiano a matita come sui provini di un rullino.
 * È l'unico modo di scegliere foto in Gestione contenuti. Si monta per aprirla.
 */
export default function PhotoPicker({ title, sources, value, multi = false, onPick, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  // si apre sulla serata della foto attuale
  const [slug, setSlug] = useState(() => (sources.find((s) => s.photos.includes(value[0])) ?? sources[0])?.slug)
  const [picks, setPicks] = useState(value)
  const source = sources.find((s) => s.slug === slug)

  useEffect(() => {
    const d = dialog.current!
    if (!d.open) d.showModal()
    d.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }, [])

  const tap = (id: string) => {
    if (!multi) return onPick([id])
    setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }

  return (
    <dialog ref={dialog} className="picker" onClose={onClose} aria-label={title}>
      <header className="picker__head">
        <div>
          <h2>{title}</h2>
          <p>{multi ? "Tocca le foto nell'ordine in cui vuoi vederle. Un altro tocco le toglie." : 'Tocca la foto che vuoi usare.'}</p>
        </div>
        <button type="button" className="btn" onClick={onClose}>{multi ? 'Annulla' : 'Chiudi'}</button>
        {multi && <button type="button" className="btn btn--main" onClick={() => onPick(picks)}>Fatto ({picks.length})</button>}
      </header>
      {sources.length > 1 && (
        <label className="field picker__from">
          <span>Serata</span>
          <select value={slug} onChange={(e) => setSlug(e.target.value)}>
            {sources.map((s) => (
              <option key={s.slug} value={s.slug}>{s.title} ({s.photos.length} foto)</option>
            ))}
          </select>
        </label>
      )}
      {source ? (
        <ul className="picker__grid" key={source.slug}>
          {source.photos.map((id, i) => {
            const at = picks.indexOf(id)
            return (
              <li key={id}>
                <button type="button" aria-pressed={at >= 0} aria-label={`Foto ${i + 1}`} onClick={() => tap(id)}>
                  <DriveImg id={id} width={360} />
                  <span>{i + 1}</span>
                </button>
                {at >= 0 && (
                  <>
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      <motion.path d={loop(i)} fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} />
                    </svg>
                    {multi && <em aria-hidden="true">{at + 1}</em>}
                  </>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="admin__empty">Nessuna serata con foto.</p>
      )}
    </dialog>
  )
}
