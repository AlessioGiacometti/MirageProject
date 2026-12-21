import { Link } from 'react-router-dom'
import { socials } from '../data/nextEvent'

const YEAR = new Date().getFullYear()

export default function Footer() {
  return (
    <footer className="footer">
      <p className="footer__sign" aria-hidden="true">Mirage</p>
      <p className="footer__claim">Bring the pulse back.</p>
      <ul>
        <li><Link to="/prossimo-evento">Prossima serata</Link></li>
        <li><Link to="/eventi">Serate passate</Link></li>
        {socials.instagram && <li><a href={socials.instagram} target="_blank" rel="noreferrer">Instagram</a></li>}
        {socials.tiktok && <li><a href={socials.tiktok} target="_blank" rel="noreferrer">TikTok</a></li>}
        <li>© {YEAR} Mirage</li>
        <li><Link to="/admin" className="footer__admin">Area riservata</Link></li>
      </ul>
    </footer>
  )
}
