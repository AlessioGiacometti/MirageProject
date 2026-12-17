// Adattato da ImageGallery (21st.dev): colonne affiancate, angoli arrotondati,
// e ogni foto appare in dissolvenza quando entra nello schermo ed è caricata.
// Foto da Google Drive; un tocco apre il visualizzatore a schermo intero.
import { useEffect, useRef, useState } from 'react'
import { driveImage } from '../data/events'

/** 2 colonne su telefono, 3 da desktop (come sm:grid-cols-2 lg:grid-cols-3). */
function useColumns() {
  const query = '(min-width: 1024px)'
  const [wide, setWide] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const mq = matchMedia(query)
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide ? 3 : 2
}

type Props = {
  photos: string[]
  onOpen: (index: number) => void
}

export default function ImageGallery({ photos, onOpen }: Props) {
  const cols = useColumns()
  // distribuisce le foto per colonne mantenendo l'ordine di lettura riga per riga
  const columns = Array.from({ length: cols }, (_, c) =>
    photos.map((id, i) => ({ id, i })).filter(({ i }) => i % cols === c),
  )

  return (
    <div className="ig" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {columns.map((col, c) => (
        <div key={c} className="ig__col">
          {col.map(({ id, i }) => (
            <AnimatedImage
              key={id}
              id={id}
              alt={`Foto ${i + 1} di ${photos.length}`}
              onClick={() => onOpen(i)}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

function AnimatedImage({ id, alt, onClick }: { id: string; alt: string; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [isInView, setInView] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -40px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const shown = isInView && !isLoading

  return (
    <button
      ref={ref}
      type="button"
      className="ig__item"
      data-loading={isLoading || undefined}
      onClick={onClick}
      aria-label={`Apri ${alt.toLowerCase()}`}
    >
      {failed ? (
        <span className="ig__fallback">Foto non disponibile</span>
      ) : (
        <img
          alt={alt}
          src={driveImage(id, 640)}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="ig__img"
          data-shown={shown}
          onLoad={() => setIsLoading(false)}
          onError={() => {
            setFailed(true)
            setIsLoading(false)
          }}
        />
      )}
    </button>
  )
}
