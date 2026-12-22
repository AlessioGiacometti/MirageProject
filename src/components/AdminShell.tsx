import type { ReactNode } from 'react'
import BackLink from './BackLink'
import { logout, useRole } from '../data/admin'

type Props = {
  title: string
  /** Link per tornare su: di default all'ingresso dell'area riservata; false = nessuno */
  back?: false | { to: string; label: string }
  children: ReactNode
}

/** Cornice comune delle pagine dell'area riservata */
export default function AdminShell({ title, back = { to: '/admin', label: 'Area riservata' }, children }: Props) {
  const role = useRole()
  return (
    <div className="admin">
      <title>{`${title} - Area riservata - Mirage`}</title>
      <meta name="robots" content="noindex, nofollow" />

      <header className="admin__head">
        {back ? <BackLink to={back.to}>{back.label}</BackLink> : <p className="admin__label">Area riservata</p>}
        <h1>{title}</h1>
        <p className="admin__role">
          Accesso: <b>{role}</b>
          <button type="button" className="admin__out" onClick={() => logout().catch(() => alert('Non sono riuscito a farti uscire: il server non risponde. Riprova.'))}>Esci</button>
        </p>
      </header>

      {children}
    </div>
  )
}
