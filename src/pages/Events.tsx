import PerspectiveGallery from '../components/PerspectiveGallery'
import { pastEvents, shortDate } from '../data/events'

export default function Events() {
  // da sinistra a destra in ordine cronologico: si parte dalla serata più recente
  const items = [...pastEvents].reverse().map((e) => ({
    key: e.slug,
    title: e.name,
    subtitle: `${e.venue}, ${shortDate(e.date)}`,
    imageId: e.coverId,
    href: `/eventi/${e.slug}`,
  }))

  return (
    <div className="page page--ink page--flush">
      <PerspectiveGallery
        title="Eventi passati"
        description="Scorri le serate e tocca la copertina per vedere tutte le foto."
        items={items}
        initial={items.length - 1}
      />
    </div>
  )
}
