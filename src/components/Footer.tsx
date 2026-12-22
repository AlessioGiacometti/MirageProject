import { Link } from 'react-router-dom'
import { useSite } from '../data/site'

const YEAR = new Date().getFullYear()

/** Social ed email: Admin > Gestione contenuti > Impostazioni (vuoti = nascosti) */
export default function Footer() {
  const { instagram, tiktok, email } = useSite().settings
  return (
    <footer className="footer">
      <p className="footer__sign" aria-hidden="true">Mirage</p>
      <p className="footer__claim">Bring the pulse back.</p>
      <ul>
        <li><Link to="/prossimo-evento">Prossima serata</Link></li>
        <li><Link to="/eventi">Serate passate</Link></li>
        {instagram && <li><a href={instagram} target="_blank" rel="noreferrer">Instagram</a></li>}
        {tiktok && <li><a href={tiktok} target="_blank" rel="noreferrer">TikTok</a></li>}
        {email && <li><a href={`mailto:${email}`}>{email}</a></li>}
        <li><Link to="/privacy">Privacy</Link></li>
        <li>© {YEAR} Mirage</li>
        <li><Link to="/admin" className="footer__admin">Area riservata</Link></li>
      </ul>
    </footer>
  )
}
