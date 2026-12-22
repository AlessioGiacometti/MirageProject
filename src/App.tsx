import { useEffect, useLayoutEffect, useRef } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import AdminGate from './components/admin/AdminGate'
import Nav from './components/Nav'
import Footer from './components/Footer'
import Home from './pages/Home'
import Events from './pages/Events'
import EventDetail from './pages/EventDetail'
import NextEventPage from './pages/NextEvent'
import NotFound from './pages/NotFound'
import Privacy from './pages/Privacy'
import AdminHome from './pages/AdminHome'
import AdminLists from './pages/AdminLists'
import AdminContent from './pages/AdminContent'
import AdminEvents from './pages/AdminEvents'
import AdminEventEdit from './pages/AdminEventEdit'
import AdminHomeEdit from './pages/AdminHomeEdit'
import AdminSettings from './pages/AdminSettings'

const SCROLL_KEY = 'mirage:scroll'
/** Dove eri arrivato su ogni passo della cronologia (chiave = location.key) */
const positions = new Map<string, number>(JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? '[]'))

/**
 * Posizione della pagina quando si naviga:
 * - pagina nuova (link): si riparte dall'alto, subito, senza "scivolare";
 *   se il link punta a una sezione (/pagina#sezione) ci si arriva scorrendo
 * - indietro / avanti (gesto del telefono, tasto del browser): si torna
 *   esattamente dov'eri
 * - #sezione nella stessa pagina: lo fa il CSS (scroll-behavior in base.css)
 */
function ScrollManager() {
  const { key, pathname, hash } = useLocation()
  const type = useNavigationType()
  const current = useRef(key)
  const lastPath = useRef<string | null>(null)

  useEffect(() => {
    history.scrollRestoration = 'manual'
    let raf = 0
    const save = () => {
      raf ||= requestAnimationFrame(() => {
        raf = 0
        positions.set(current.current, scrollY)
        sessionStorage.setItem(SCROLL_KEY, JSON.stringify([...positions].slice(-50)))
      })
    }
    addEventListener('scroll', save, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', save)
    }
  }, [])

  // layout effect: gira prima che il browser disegni la pagina nuova
  useLayoutEffect(() => {
    current.current = key
    const samePage = lastPath.current === pathname
    lastPath.current = pathname
    if (samePage) return

    const saved = positions.get(key)
    if (type === 'POP' && saved !== undefined) {
      // la pagina può non essere ancora alta abbastanza (immagini): riprova per mezzo secondo
      let tries = 0
      let raf = 0
      const go = () => {
        scrollTo({ top: saved, behavior: 'instant' })
        if (Math.abs(scrollY - saved) > 2 && ++tries < 30) raf = requestAnimationFrame(go)
      }
      go()
      return () => cancelAnimationFrame(raf)
    }

    scrollTo({ top: 0, behavior: 'instant' })
    if (!hash) return
    const t = setTimeout(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView(), 50)
    return () => clearTimeout(t)
  }, [key, pathname, hash, type])

  return null
}

export default function App() {
  const { pathname } = useLocation()
  return (
    <>
      <ScrollManager />
      <a className="skip" href="#main">Vai al contenuto</a>
      <Nav />
      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/eventi" element={<Events />} />
          <Route path="/eventi/:slug" element={<EventDetail />} />
          <Route path="/prossimo-evento" element={<NextEventPage />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route element={<AdminGate />}>
            <Route path="/admin" element={<AdminHome />} />
            <Route path="/admin/liste" element={<AdminLists />} />
            <Route path="/admin/contenuti" element={<AdminContent />}>
              <Route index element={<Navigate to="serate" replace />} />
              <Route path="serate" element={<AdminEvents />} />
              <Route path="serate/:slug" element={<AdminEventEdit />} />
              <Route path="home" element={<AdminHomeEdit />} />
              <Route path="impostazioni" element={<AdminSettings />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {/* dove si lavora il piè di pagina è solo ingombro */}
      {!pathname.startsWith('/admin/') && <Footer />}
    </>
  )
}
