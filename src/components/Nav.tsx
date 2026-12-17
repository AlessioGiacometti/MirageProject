import { Link, NavLink } from 'react-router-dom'

const links = (
  <>
    <li>
      <NavLink to="/prossimo-evento">
        <span className="pulse-dot" aria-hidden="true" />
        Prossimo evento
      </NavLink>
    </li>
    <li>
      <NavLink to="/eventi">Eventi passati</NavLink>
    </li>
  </>
)

/** In alto il logo; su mobile i link stanno in una barra fissa in basso, a portata di pollice. */
export default function Nav() {
  return (
    <>
      <header className="nav">
        <Link to="/" className="nav__logo" aria-label="Mirage, torna alla home">
          Mirage
        </Link>
        <nav aria-label="Principale" className="nav__top">
          <ul className="nav__links">{links}</ul>
        </nav>
      </header>
      <nav aria-label="Principale" className="tabbar">
        <ul className="tabbar__links">{links}</ul>
      </nav>
    </>
  )
}
