import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import DriveImg from './DriveImg'
import { shortDate, type PastEventWithPhotos } from '../data/events'

/** Elenco delle serate: passando sopra una riga compare la copertina accanto al cursore. */
export default function EventRows({ events }: { events: PastEventWithPhotos[] }) {
  const [hovered, setHovered] = useState<string | null>(null)
  const previewRef = useRef<HTMLDivElement>(null)

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !previewRef.current) return
    previewRef.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
  }

  const cover = events.find((e) => e.slug === hovered)?.coverId

  return (
    <div className="rows" onPointerMove={onMove} onPointerLeave={() => setHovered(null)}>
      <ol className="rows__list">
        {events.map((e) => (
          <li key={e.slug}>
            <Link
              to={`/eventi/${e.slug}`}
              className="row"
              onPointerEnter={(ev) => ev.pointerType === 'mouse' && setHovered(e.slug)}
            >
              <span className="row__thumb" aria-hidden="true">
                {e.coverId && <DriveImg id={e.coverId} width={320} />}
              </span>
              <span className="row__date">{shortDate(e.date)}</span>
              <span className="row__name">{e.name}</span>
              <span className="row__venue">{e.venue}</span>
              <span className="row__count">{e.photos.length} foto</span>
            </Link>
          </li>
        ))}
      </ol>
      <div className="rows__preview" ref={previewRef} aria-hidden="true" data-visible={Boolean(cover)}>
        {events.map((e) =>
          e.coverId ? (
            <DriveImg key={e.slug} id={e.coverId} width={640} data-active={e.slug === hovered} />
          ) : null,
        )}
      </div>
    </div>
  )
}
