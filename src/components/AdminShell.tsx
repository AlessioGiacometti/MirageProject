import type { ReactNode } from 'react'
import BackLink from './BackLink'
import { currentRole } from '../data/admin'

type Props = {
  title: string
  /** Link per tornare su: di default all'ingresso dell'area riservata; false = nessuno */
  back?: false | { to: string; label: string }
  children: ReactNode
}

/** Cornice comune delle pagine dell'area riservata */
export default function AdminShell({ title, back = { to: '/admin', label: 'Area riservata' }, children }: Props) {
  return (
    <div className="admin">
      <title>{`${title} - Area riservata - Mirage`}</title>
      <meta name="robots" content="noindex, nofollow" />

      <header className="admin__head">
        {back ? <BackLink to={back.to}>{back.label}</BackLink> : <p className="admin__label">Area riservata</p>}
        <h1>{title}</h1>
        <p className="admin__role">
          Accesso: <b>{currentRole()}</b> - provvisorio, ancora senza password
        </p>
      </header>

      {children}
    </div>
  )
}
