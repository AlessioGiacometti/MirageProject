import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import SaveBar from './SaveBar'
import { useStack } from './useStack'
import { messageOf } from '../../data/api'

export type Section = {
  id: string
  title: string
  /** Com'è adesso, in breve: si legge nella riga senza aprirla */
  detail: ReactNode
  /** Manca ancora qualcosa: la riga ha un pallino arancio */
  todo?: boolean
  intro?: ReactNode
  body: ReactNode
}

/** Errore di salvataggio, con la sezione in cui sistemarlo */
export type SaveError = { section: string; message: string }

type Props = {
  sections: Section[]
  dirty: boolean
  /** Contenuto nuovo: la barra Salva c'è sempre, con questo testo */
  createLabel?: string
  onUndo: () => void
  onSave: () => Promise<SaveError | void>
  /** Sopra e sotto l'elenco delle sezioni */
  top?: ReactNode
  bottom?: ReactNode
}

/**
 * Modulo a sezioni, dallo "Stack Panel" di KokonutUI (MIT, @dorianbaffier):
 * un elenco di righe col valore attuale, ognuna apre la sua pagina.
 * Sul telefono la sezione prende il posto dell'elenco (e il gesto "indietro"
 * ci torna, perché la sezione aperta sta nell'indirizzo: ?s=foto); su schermo
 * largo elenco e sezione stanno affiancati.
 * Le sezioni restano tutte montate: si salvano insieme, con un Salva solo.
 */
export default function Editor({ sections, dirty, createLabel, onUndo, onSave, top, bottom }: Props) {
  const { root, opened, current, open, close } = useStack<HTMLFormElement>('s', sections.map((s) => s.id))
  const created = !!(useLocation().state as { created?: boolean } | null)?.created
  const [error, setError] = useState<SaveError | null>(null)
  /** Non si è salvato, ma non per colpa di un campo: server spento, qualcun altro ha salvato… */
  const [failed, setFailed] = useState('')
  const saving = useRef(false)
  const [saved, setSaved] = useState(created)

  useEffect(() => {
    if (!saved) return
    const t = setTimeout(() => setSaved(false), 2600)
    return () => clearTimeout(t)
  }, [saved])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (saving.current) return
    setError(null)
    setFailed('')
    // un campo sbagliato può stare in una sezione chiusa: prima la si apre, poi il browser spiega cosa non va
    const bad = root.current!.querySelector<HTMLInputElement>('input:invalid, select:invalid, textarea:invalid')
    if (bad) {
      const fold = bad.closest('details')
      if (fold) fold.open = true
      open(bad.closest<HTMLElement>('[data-pane]')!.dataset.pane!)
      setTimeout(() => bad.reportValidity(), 80)
      return
    }
    saving.current = true
    try {
      const problem = await onSave()
      if (problem) {
        setError(problem)
        open(problem.section)
      } else setSaved(true)
    } catch (err) {
      setFailed(messageOf(err))
    } finally {
      saving.current = false
    }
  }

  return (
    <form ref={root} className="editor" data-open={!!opened} noValidate onSubmit={onSubmit}>
      <div className="editor__list">
        {top}
        <ul className="rows">
          {sections.map((s) => (
            <li key={s.id}>
              <button type="button" data-row={s.id} data-todo={s.todo} aria-current={s.id === current} onClick={() => open(s.id)}>
                <b>{s.title}</b>
                <small>{s.detail}</small>
              </button>
            </li>
          ))}
        </ul>
        {bottom}
      </div>

      <div className="editor__panes">
        {sections.map((s, i) => (
          <section key={s.id} className="pane" data-pane={s.id} hidden={s.id !== current} aria-label={s.title}>
            <header className="pane__head">
              <button type="button" className="pane__back" onClick={close} aria-label="Torna all'elenco delle sezioni">←</button>
              <h2>{s.title}</h2>
            </header>
            {s.intro && <p className="ed__intro">{s.intro}</p>}
            {error?.section === s.id && <p className="ed__error" role="alert">{error.message}</p>}
            <div className="ed__body">{s.body}</div>
            {sections[i + 1] && (
              <button type="button" className="pane__next" onClick={() => open(sections[i + 1].id)}>
                Avanti: {sections[i + 1].title} <span aria-hidden="true">→</span>
              </button>
            )}
          </section>
        ))}
      </div>

      <SaveBar dirty={dirty} saved={saved} failed={failed} createLabel={createLabel} onUndo={() => { setError(null); setFailed(''); onUndo() }} />
    </form>
  )
}
