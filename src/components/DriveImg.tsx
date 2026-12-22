import { useState, type ImgHTMLAttributes } from 'react'
import { driveImage } from '../data/events'

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  id: string
  /** Larghezza richiesta a Drive in pixel */
  width: number
  /** Dimensioni dell'immagine appena caricata */
  onSize?: (width: number, height: number) => void
}

/** Immagine servita direttamente da Google Drive, con sfondo segnaposto mentre carica. */
export default function DriveImg({ id, width, className, alt = '', onSize, ...rest }: Props) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  return (
    <img
      {...rest}
      src={driveImage(id, width)}
      alt={alt}
      loading={rest.loading ?? 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      data-state={state}
      className={['drive-img', className].filter(Boolean).join(' ')}
      onLoad={(e) => {
        setState('ready')
        onSize?.(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)
      }}
      onError={() => setState('error')}
    />
  )
}
