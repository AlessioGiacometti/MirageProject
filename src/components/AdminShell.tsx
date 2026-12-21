import type { ReactNode } from 'react'
import BackLink from './BackLink'
import { currentRole } from '../data/admin'

/** Cornice comune delle pagine dell'area riservata */
export default function AdminShell({ title, back = true, children }: { title: string; back?: boolean; children: ReactNode }) {
  const role = currentRole()
  return (
    <div className="admin">
      <title>{`${title} - Area riservata - Mirage`}</title>
      <meta name="robots" content="noindex, nofollow" />

      <header className="admin__head">
        {back ? (
          <BackLink to="/admin">Area riservata</BackLink>
        ) : (
          <p className="admin__label">Area riservata</p>
        )}
        <h1>{title}</h1>
        <p className="admin__role">
          Accesso: <b>{role}</b> - provvisorio, ancora senza password
        </p>
      </header>

      {children}
    </div>
  )
}
