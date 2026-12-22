import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

type Props = { dirty: boolean; saved: boolean; failed: string; createLabel?: string; onUndo: () => void }

const EASE = [0.23, 1, 0.32, 1] as const

/**
 * Pillola in fondo allo schermo, dal "Save Status" di KokonutUI (MIT): compare
 * solo se c'è qualcosa da salvare, poi dice "Salvato" e se ne va.
 * Va dentro un <form>: Salva lo invia.
 */
export default function SaveBar({ dirty, saved, failed, createLabel, onUndo }: Props) {
  // con modifiche non salvate si chiede conferma, sia chiudendo la scheda sia seguendo un link del sito
  useEffect(() => {
    if (!dirty) return
    const stop = (e: BeforeUnloadEvent) => e.preventDefault()
    const ask = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href]')
      if (!a || a.getAttribute('target') === '_blank' || a.getAttribute('href')!.startsWith('#') || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (confirm('Hai modifiche non salvate. Uscire senza salvarle?')) return
      e.preventDefault()
      e.stopPropagation()
    }
    addEventListener('beforeunload', stop)
    document.addEventListener('click', ask, true)
    return () => {
      removeEventListener('beforeunload', stop)
      document.removeEventListener('click', ask, true)
    }
  }, [dirty])

  const pending = dirty || !!createLabel
  return (
    <AnimatePresence>
      {(pending || saved) && (
        <motion.div
          className="savebar"
          data-saved={!pending}
          role="status"
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 90, opacity: 0 }}
          transition={{ duration: 0.32, ease: EASE }}
        >
          {pending ? (
            <>
              {failed ? <p className="savebar__bad" role="alert">Non salvato. {failed}</p> : <p>{createLabel ? 'Non ancora creata' : 'Da salvare'}</p>}
              {!createLabel && <button type="button" onClick={onUndo}>Annulla</button>}
              <button type="submit" className="savebar__go">{createLabel ?? 'Salva'}</button>
            </>
          ) : (
            <p>
              <svg viewBox="0 0 14 14" width="16" height="16" fill="none" aria-hidden="true">
                <motion.path d="M2.5 7.5 5.5 10.5 11.5 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, delay: 0.1, ease: EASE }} />
              </svg>
              Salvato
            </p>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
