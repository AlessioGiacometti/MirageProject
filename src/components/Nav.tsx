import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import Loader from './Loader'

export default function Nav() {
  const { pathname } = useLocation()
  const [bar, setBar] = useState({ hidden: false, solid: false })

  // scorrendo in giù la barra si toglie di mezzo, tornando su ricompare
  useEffect(() => {
    let last = scrollY
    const on = () => {
      if (Math.abs(scrollY - last) < 6) return
      setBar({ hidden: scrollY > last && scrollY > 80, solid: scrollY > 80 })
      last = scrollY
    }
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])

  return (
    <>
      {pathname === '/' && <Loader />}
      <header className="nav" data-hidden={bar.hidden} data-solid={bar.solid}>
        <Link to="/" className="nav__logo" aria-label="Mirage, torna alla home">Mirage</Link>
        <nav aria-label="Principale">
          <NavLink to="/eventi">Serate</NavLink>
          <NavLink to="/prossimo-evento">Prossima</NavLink>
        </nav>
      </header>
    </>
  )
}
