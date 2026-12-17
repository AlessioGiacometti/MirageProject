import { Link } from 'react-router-dom'
import { socials } from '../data/nextEvent'

const YEAR = new Date().getFullYear()

export default function Footer() {
  const links = [
    socials.instagram && { href: socials.instagram, label: 'Instagram' },
    socials.tiktok && { href: socials.tiktok, label: 'TikTok' },
  ].filter(Boolean) as { href: string; label: string }[]

  return (
    <footer className="footer">
      <p className="footer__sign" aria-hidden="true">Mirage</p>
      <p className="footer__claim">Bring the pulse back</p>
      <ul className="footer__links">
        <li><Link to="/prossimo-evento">Prossimo evento</Link></li>
        <li><Link to="/eventi">Eventi passati</Link></li>
        {links.map((l) => (
          <li key={l.label}>
            <a href={l.href} target="_blank" rel="noreferrer">{l.label}</a>
          </li>
        ))}
      </ul>
      <p className="footer__copy">© {YEAR} Mirage</p>
    </footer>
  )
}
