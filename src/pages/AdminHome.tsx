import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminShell from '../components/AdminShell'
import { canManage, currentRole } from '../data/admin'
import { nextEvent } from '../data/nextEvent'
import { getRegistrations, partySize } from '../data/registrations'

/** Ingresso dell'area riservata: si sceglie tra liste e gestione contenuti */
export default function AdminHome() {
  const manage = canManage(currentRole())
  const [next, setNext] = useState<{ count: number; people: number } | null>(null)

  useEffect(() => {
    getRegistrations().then((all) => {
      const mine = all.filter((r) => r.eventSlug === nextEvent.slug)
      setNext({ count: mine.length, people: mine.reduce((n, r) => n + partySize(r), 0) })
    })
  }, [])

  return (
    <AdminShell title="Cosa vuoi fare?" back={false}>
      <div className="admin__choices">
        <Link to="/admin/liste" className="admin__choice">
          <span className="admin__choice-n">01</span>
          <b>Liste eventi</b>
          <p>Chi si è iscritto alle serate, passate e future: liste, tavoli, contatti. Si può cercare ed esportare per Excel.</p>
          {nextEvent.date && next && (
            <small>Prossima serata: {next.count} iscrizioni, {next.people} persone</small>
          )}
        </Link>

        {manage ? (
          <Link to="/admin/contenuti" className="admin__choice">
            <span className="admin__choice-n">02</span>
            <b>Gestione contenuti</b>
            <p>Serate, location, line-up, foto, home e impostazioni del sito.</p>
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
