import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminShell from '../components/AdminShell'
import { canManage, useRole } from '../data/admin'
import { getRegistrations, partySize } from '../data/registrations'
import { useView } from '../data/site'

/** Ingresso dell'area riservata: si sceglie tra liste e gestione contenuti */
export default function AdminHome() {
  const manage = canManage(useRole())
  const nextEvent = useView().next
  const [all, setAll] = useState<Awaited<ReturnType<typeof getRegistrations>> | null>(null)

  useEffect(() => {
    // se non arrivano manca solo il riepilogo: l'errore si vede in Liste eventi
    getRegistrations().then(setAll, () => {})
  }, [])

  const mine = all?.filter((r) => r.eventSlug === nextEvent?.slug) ?? []
  const people = mine.reduce((n, r) => n + partySize(r), 0)

  return (
    <AdminShell title="Cosa vuoi fare?" back={false}>
      <div className="admin__choices">
        <Link to="/admin/liste" className="admin__choice">
          <span className="admin__choice-n">01</span>
          <b>Liste eventi</b>
          <p>Chi si è iscritto alle serate, passate e future: liste, tavoli, contatti. Si può cercare ed esportare per Excel.</p>
          {nextEvent?.date && all && (
            <small>Prossima serata: {mine.length} iscrizioni, {people} persone</small>
          )}
        </Link>

        {manage ? (
          <Link to="/admin/contenuti" className="admin__choice">
            <span className="admin__choice-n">02</span>
            <b>Gestione contenuti</b>
            <p>Serate con location, line-up e foto. Home e impostazioni del sito.</p>
            <small>Solo password admin</small>
          </Link>
        ) : (
          <div className="admin__choice" aria-disabled="true">
            <span className="admin__choice-n">02</span>
            <b>Gestione contenuti</b>
            <p>Serve la password admin.</p>
          </div>
        )}
      </div>
    </AdminShell>
  )
}
