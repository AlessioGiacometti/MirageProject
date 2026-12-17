import { useEffect, useRef } from 'react'
import { driveImage } from '../data/events'
import DriveImg from './DriveImg'

type Props = {
  photos: string[]
  index: number | null
  onChange: (index: number | null) => void
  title: string
}

const FULL_W = 2000

/** Visualizzatore a schermo intero: frecce, swipe, Esc per chiudere. */
export default function Lightbox({ photos, index, onChange, title }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const touchX = useRef<number | null>(null)
  const open = index !== null
  const count = photos.length

  const go = (delta: number) => {
    if (index === null) return
    onChange((index + delta + count) % count)
  }

  useEffect(() => {
    const d = dialogRef.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // precarica la foto prima e dopo
  useEffect(() => {
    if (index === null) return
    for (const d of [1, -1]) {
      const img = new Image()
      img.referrerPolicy = 'no-referrer'
      img.src = driveImage(photos[(index + d + count) % count], FULL_W)
    }
  }, [index, photos, count])

  return (
    <dialog
      ref={dialogRef}
      className="lightbox"
      aria-label={`${title}, foto ${index !== null ? index + 1 : ''} di ${count}`}
      onClose={() => onChange(null)}
      onClick={(e) => {
        if (e.target === e.currentTarget) onChange(null)
      }}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return
        const dx = e.changedTouches[0].clientX - touchX.current
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
        touchX.current = null
      }}
    >
      {index !== null && (
        <>
          <figure className="lightbox__figure" onClick={(e) => e.target === e.currentTarget && onChange(null)}>
            <DriveImg key={photos[index]} id={photos[index]} width={FULL_W} loading="eager" alt={`${title}, foto ${index + 1}`} />
          </figure>
          <div className="lightbox__bar">
            <span className="lightbox__count">
              {index + 1} / {count}
            </span>
            <div className="lightbox__controls">
              <button type="button" onClick={() => go(-1)} aria-label="Foto precedente">
                Indietro
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Foto successiva">
                Avanti
              </button>
              <button type="button" onClick={() => onChange(null)} className="lightbox__close">
                Chiudi
              </button>
            </div>
          </div>
        </>
      )}
    </dialog>
  )
}
