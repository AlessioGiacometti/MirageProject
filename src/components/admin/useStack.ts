import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

const onPhone = () => matchMedia('(max-width: 899px)').matches

/**
 * Elenco + pagina aperta, dallo "Stack Panel" di KokonutUI (MIT, @dorianbaffier).
 * Quale pagina è aperta sta nell'indirizzo (?chiave=id), così sul telefono il
 * gesto "indietro" torna all'elenco. Su schermo largo i due stanno affiancati.
 * Nel contenitore (root): le righe hanno data-row={id}, le pagine data-pane={id}.
 */
export function useStack<T extends HTMLElement>(key: string, ids: string[]) {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const fromList = !!(location.state as { list?: boolean } | null)?.list
  const opened = ids.find((id) => id === params.get(key))

  const root = useRef<T>(null)
  const listY = useRef(0)

  const open = (id: string) => {
    if (id === opened) return
    const push = !opened && onPhone()
    if (push) listY.current = scrollY
    setParams({ [key]: id }, { replace: !push, state: { list: push || fromList } })
  }
  // se la pagina è stata aperta dall'elenco si torna indietro davvero, senza allungare la cronologia
  const close = () => (fromList ? navigate(-1) : setParams({}, { replace: true }))

  const last = useRef(opened)
  useLayoutEffect(() => {
    const before = last.current
    if (before === opened) return
    last.current = opened
    if (!onPhone()) return
    const el = root.current!
    if (opened) {
      scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY - 76), behavior: 'instant' })
      el.querySelector<HTMLElement>(`[data-pane="${opened}"] .pane__back`)?.focus({ preventScroll: true })
    } else {
      scrollTo({ top: listY.current, behavior: 'instant' })
      el.querySelector<HTMLElement>(`[data-row="${before}"]`)?.focus({ preventScroll: true })
    }
  }, [opened])

  return { root, opened, current: opened ?? ids[0], open, close }
}
