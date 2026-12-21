import Pulse from './Pulse'
import { longDate } from '../data/events'
import type { ShownEvent } from '../data/site'

type Props = { event: ShownEvent; name: string; mode: 'lista' | 'tavolo'; size: number }

/**
 * Conferma dell'iscrizione: esce dalla fessura una riga alla volta.
 * Dal "Receipt Printer" di KokonutUI (MIT, @dorianbaffier), senza lo strappo:
 * qui la ricevuta deve restare leggibile.
 */
export default function SignupReceipt({ event, name, mode, size }: Props) {
  const rows = [
    ['Quando', event.date ? longDate(event.date) : 'Data in arrivo'],
    ['Apertura', event.doors],
    ['Dove', event.venue],
    [mode === 'lista' ? 'Lista' : 'Tavolo', `${size} ${size === 1 ? 'persona' : 'persone'}`],
  ].filter(([, v]) => v)

  return (
    <div className="receipt" role="status">
      <div className="receipt__slot" aria-hidden="true" />
      <div className="receipt__window">
        <div className="receipt__paper">
          <p className="receipt__brand" aria-hidden="true">Mirage</p>
          <p className="receipt__big">Ci sei{name && `, ${name}`}.</p>
          <dl>
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <Pulse className="receipt__pulse" />
          <p className="receipt__note">
            {mode === 'lista' ? (size === 1 ? 'Sei in lista.' : 'Siete in lista.') : 'Richiesta tavolo ricevuta.'} Ti scriveremo per confermare.
          </p>
        </div>
      </div>
    </div>
  )
}
