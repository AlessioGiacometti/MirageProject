import type { ReactNode } from 'react'

/** Interruttore sì/no con titolo e spiegazione */
export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle__track" aria-hidden="true" />
      <span className="toggle__text">
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
    </label>
  )
}
