import { useEffect, useState } from 'react'
import DriveImg from './DriveImg'

type Props = {
  photos: string[]
  onOpen: (index: number) => void
  /** Colonne su telefono e da 900px in su */
  cols: [number, number]
}

/** Foto in colonne, in ordine di lettura riga per riga. Un tocco apre il visualizzatore. */
export default function Gallery({ photos, onOpen, cols }: Props) {
  const [wide, setWide] = useState(() => matchMedia('(min-width: 900px)').matches)
  useEffect(() => {
    const mq = matchMedia('(min-width: 900px)')
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const n = cols[wide ? 1 : 0]

  return (
    <div className="gallery" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
      {Array.from({ length: n }, (_, c) => (
        <div className="gallery__col" key={c}>
          {photos.map((id, i) =>
            i % n === c ? (
              <button key={id} type="button" className="gallery__item" onClick={() => onOpen(i)} aria-label={`Apri foto ${i + 1} di ${photos.length}`}>
                <DriveImg id={id} width={640} />
              </button>
            ) : null,
          )}
        </div>
      ))}
    </div>
  )
}
