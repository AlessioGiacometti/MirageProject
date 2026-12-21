type Option<T extends string> = { value: T; label: string }

/**
 * Selettore a pillola, dalle "Swipe Tabs" di KokonutUI (MIT, @dorianbaffier):
 * sopra le etichette c'è una copia nel colore acceso, ritagliata sulla scelta,
 * così ogni lettera cambia colore esattamente dove passa la pillola.
 * Sotto sono radio veri: frecce, lettore di schermo e tasto Tab funzionano da soli.
 */
export default function ModeSwitch<T extends string>({ label, name, value, options, onChange }: { label: string; name: string; value: T; options: Option<T>[]; onChange: (v: T) => void }) {
  const n = options.length
  const at = options.findIndex((o) => o.value === value)
  const clip = `inset(4px calc(${((n - 1 - at) / n) * 100}% + 4px) 4px calc(${(at / n) * 100}% + 4px) round 99px)`
  return (
    <div className="switch" role="radiogroup" aria-label={label} style={{ '--n': n } as React.CSSProperties}>
      {options.map((o) => (
        <label key={o.value}>
          <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
      <div className="switch__on" aria-hidden="true" style={{ clipPath: clip }}>
        {options.map((o) => <span key={o.value}>{o.label}</span>)}
      </div>
    </div>
  )
}
