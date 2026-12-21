import { Link } from 'react-router-dom'

/**
 * Link "torna su" verso la pagina superiore (es. dalla serata a tutte le serate).
 * È un pulsante vero, alto almeno 44px, così sul telefono si prende al primo colpo.
 * Il gesto "indietro" del telefono funziona comunque: questo serve a chi non lo usa.
 */
export default function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="back">
      <span aria-hidden="true">←</span>
      {children}
    </Link>
  )
}
