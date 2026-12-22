import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { canManage, useRole } from '../data/admin'
import { messageOf } from '../data/api'
import { loadAdminSite } from '../data/site'

const BASE = '/admin/contenuti'
const TABS = [
  { to: 'serate', label: 'Serate' },
  { to: 'home', label: 'Home' },
  { to: 'impostazioni', label: 'Impostazioni' },
]

/**
 * Cornice di Gestione contenuti (solo password ADMIN): le schede restano in
 * alto e sotto cambia la pagina. La pillola è quella delle "Swipe Tabs" di
 * KokonutUI (MIT, @dorianbaffier), la stessa del form di iscrizione.
 */
export default function AdminContent() {
  const { pathname } = useLocation()
  const manage = canManage(useRole())
  // le pagine copiano i contenuti quando si aprono: prima devono esserci quelli completi, bozze comprese
  const [state, setState] = useState<'loading' | 'ready' | { error: string }>('loading')
  const load = useCallback(() => loadAdminSite().then(() => setState('ready'), (err) => setState({ error: messageOf(err) })), [])
  useEffect(() => {
    if (manage) load()
  }, [manage, load])

  const at = Math.max(0, TABS.findIndex((t) => pathname.startsWith(`${BASE}/${t.to}`)))
  const n = TABS.length
  // un solo "indietro": dalla serata all'elenco, dalle schede all'area riservata
  const up = pathname.startsWith(`${BASE}/serate/`) ? { to: `${BASE}/serate`, label: 'Tutte le serate' } : { to: '/admin', label: 'Area riservata' }
  const clip = `inset(4px calc(${((n - 1 - at) / n) * 100}% + 4px) 4px calc(${(at / n) * 100}% + 4px) round 99px)`

  return (
    <div className="admin cms">
      <meta name="robots" content="noindex, nofollow" />
      {manage ? (
        <>
          <div className="cms__bar">
            <Link to={up.to} className="cms__up"><span aria-hidden="true">←</span> {up.label}</Link>
            <nav className="switch cms__tabs" aria-label="Gestione contenuti" style={{ '--n': n } as React.CSSProperties}>
              {TABS.map((t, i) => (
                <Link key={t.to} to={`${BASE}/${t.to}`} aria-current={i === at ? 'page' : undefined}>{t.label}</Link>
              ))}
              <div className="switch__on" aria-hidden="true" style={{ clipPath: clip }}>
                {TABS.map((t) => <span key={t.to}>{t.label}</span>)}
              </div>
            </nav>
          </div>
          {state === 'ready' ? (
            <Outlet />
          ) : state === 'loading' ? (
            <p className="admin__empty">Carico…</p>
          ) : (
            <p className="sf__error cms__error" role="alert">
              {state.error} <button type="button" className="admin__out" onClick={load}>Riprova</button>
            </p>
          )}
        </>
      ) : (
        <p className="admin__empty">Per questa pagina serve la password admin.</p>
      )}
    </div>
  )
}
