import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { driveDownload } from '../data/events'
import DriveImg from './DriveImg'
import { useMomentumRail } from './useMomentumRail'

type Props = {
  photos: string[]
  /** Foto da cui partire; null = chiuso */
  start: number | null
  onClose: () => void
  title: string
}

/** Foto a tutto schermo in un carosello: si scorre col dito, si trascina col mouse, frecce ed Esc da tastiera. */
export default function Lightbox({ start, onClose, ...rest }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const open = start !== null

  useLayoutEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label={`Foto di ${rest.title}`}
      onClose={onClose}
      onClick={(e) => {
        // fuori dalla foto e dai comandi si chiude
        if (!(e.target as Element).closest('button, a, .lightbox__photo')) onClose()
      }}
    >
      {start !== null && <Viewer {...rest} start={start} onClose={onClose} />}
    </dialog>
  )
}

function Viewer({ photos, start, onClose, title }: Props & { start: number }) {
  const railRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLUListElement>(null)
  const [active, setActive] = useState(start)
  const activeRef = useRef(start)
  const { goTo, move } = useMomentumRail(railRef, trackRef, (i) => {
    activeRef.current = i
    setActive(i)
  })
  const count = photos.length

  // Si apre sulla foto toccata e ci resta anche se si gira il telefono
  useEffect(() => {
    const rail = railRef.current
    if (!rail) return
    rail.focus({ preventScroll: true })
    let width = 0
    const ro = new ResizeObserver(() => {
      if (rail.clientWidth === width) return
      width = rail.clientWidth
      goTo(activeRef.current, true)
    })
    ro.observe(rail)
    return () => ro.disconnect()
  }, [goTo])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') move(1)
      else if (e.key === 'ArrowLeft') move(-1)
      else if (e.key === 'Home') goTo(0, true)
      else if (e.key === 'End') goTo(count - 1, true)
      else return
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [move, goTo, count])

  return (
    <>
      <div className="lightbox__bar">
        <span className="lightbox__count" aria-live="polite">
          <span className="sr-only">Foto </span>
          {active + 1} / {count}
        </span>
        <button type="button" className="lightbox__btn" onClick={onClose}>Chiudi</button>
      </div>

      <div className="lightbox__rail" ref={railRef} tabIndex={0} role="group" aria-label="Foto, scorri con le frecce">
        <ul className="lightbox__track" ref={trackRef}>
          {photos.map((id, i) => (
            <li key={id} className="lightbox__slide" data-active={i === active}>
              {Math.abs(i - active) <= 3 && (
                <Photo
                  id={id}
                  sharp={Math.abs(i - active) <= 1}
                  alt={`${title}, foto ${i + 1}`}
                  onClick={() => i !== active && goTo(i)}
                />
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="lightbox__bar lightbox__bar--end">
        <button type="button" className="lightbox__btn lightbox__arrow" aria-label="Foto precedente" aria-disabled={active === 0} onClick={() => move(-1)}>←</button>
        <a className="lightbox__btn lightbox__save" href={driveDownload(photos[active])}>Scarica questa foto</a>
        <button type="button" className="lightbox__btn lightbox__arrow" aria-label="Foto successiva" aria-disabled={active === count - 1} onClick={() => move(1)}>→</button>
      </div>
    </>
  )
}

/** Foto intera, mai ritagliata: subito la miniatura già scaricata dalla galleria, poi quella nitida sopra */
function Photo({ id, sharp, alt, onClick }: { id: string; sharp: boolean; alt: string; onClick: () => void }) {
  const [ratio, setRatio] = useState(0.8)
  return (
    <div className="lightbox__photo" style={{ '--ratio': ratio } as CSSProperties} onClick={onClick}>
      <DriveImg
        id={id}
        width={640}
        loading="eager"
        alt={alt}
        draggable={false}
        onSize={(w, h) => setRatio(w / h)}
      />
      {sharp && <DriveImg id={id} width={2000} loading="eager" draggable={false} />}
    </div>
  )
}
