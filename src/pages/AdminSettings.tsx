import { useState } from 'react'
import Stepper from '../components/Stepper'
import ContentPage from '../components/admin/ContentPage'
import Editor, { type SaveError, type Section } from '../components/admin/Editor'
import HoldButton from '../components/admin/HoldButton'
import { Toggle } from '../components/admin/Form'
import { hasLocalChanges, resetSite, saveSite, useSite, type Settings, type SignupSettings, same } from '../data/site'

const NONE = 'Accendi almeno uno tra Lista e Tavolo, altrimenti il form non compare. Per chiudere le iscrizioni di una serata usa la pagina della serata.'

/** Social, contatti e regole del form di iscrizione */
export default function AdminSettings() {
  const site = useSite()
  const [s, setS] = useState(site.settings)

  const set = (patch: Partial<Settings>) => setS((x) => ({ ...x, ...patch }))
  const form = s.signup
  const setForm = (patch: Partial<SignupSettings>) => set({ signup: { ...form, ...patch } })

  async function onSave(): Promise<SaveError | void> {
    if (!form.lista && !form.tavolo) return { section: 'lista', message: NONE }
    const clean = { ...s, instagram: s.instagram.trim(), tiktok: s.tiktok.trim(), email: s.email.trim() }
    await saveSite({ ...site, settings: clean })
    setS(clean)
  }

  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(site, null, 1)], { type: 'application/json' }))
    a.download = `mirage-contenuti-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function reset() {
    await resetSite()
    location.reload()
  }

  const contacts = [s.instagram && 'Instagram', s.tiktok && 'TikTok', s.email && 'email'].filter(Boolean).join(', ')

  const sections: Section[] = [
    {
      id: 'contatti',
      title: 'Social e contatti',
      detail: contacts || 'Nessuno impostato',
      todo: !contacts,
      intro: 'Compaiono in fondo a ogni pagina. Lascia vuoto per nasconderli.',
      body: (
        <>
          <label className="field">
            <span>Instagram</span>
            <input type="url" value={s.instagram} onChange={(e) => set({ instagram: e.target.value })} placeholder="https://instagram.com/…" />
          </label>
          <label className="field">
            <span>TikTok</span>
            <input type="url" value={s.tiktok} onChange={(e) => set({ tiktok: e.target.value })} placeholder="https://tiktok.com/@…" />
          </label>
          <label className="field">
            <span>Email di contatto</span>
            <input type="email" value={s.email} onChange={(e) => set({ email: e.target.value })} placeholder="info@…" />
          </label>
        </>
      ),
    },
    {
      id: 'lista',
      title: 'Iscrizione in lista',
      detail: !form.lista ? 'Spenta' : form.listMax === 1 ? 'Accesa, una persona' : `Accesa, fino a ${form.listMax} persone`,
      intro: 'Vale per tutte le serate. Per aprire o chiudere le iscrizioni di una sola serata vai nella sua pagina.',
      body: (
        <>
          <Toggle label="Lista" checked={form.lista} onChange={(lista) => setForm({ lista })} hint="Nome in lista all'ingresso." />
          {form.lista && (
            <>
              <div className="ed__count">
                <Stepper label="Persone massime in lista" value={form.listMax} min={1} max={30} onChange={(listMax) => setForm({ listMax })} />
                <p>{form.listMax === 1 ? 'solo chi si iscrive' : 'persone al massimo, chi si iscrive compreso'}</p>
              </div>
              {form.listMax > 1 && (
                <Toggle
                  label="Nome e cognome di ogni persona"
                  checked={form.guestNames}
                  onChange={(guestNames) => setForm({ guestNames })}
                  hint={form.guestNames ? 'Per ogni persona in più il form chiede nome e cognome.' : 'Il form chiede solo quante persone sono.'}
                />
              )}
            </>
          )}
          <p className="ed__hint">Nome, cognome ed email di chi si iscrive sono sempre obbligatori.</p>
        </>
      ),
    },
    {
      id: 'tavolo',
      title: 'Prenotazione tavolo',
      detail: form.tavolo ? `Accesa, da ${form.tableMin} a ${form.tableMax} persone` : 'Spenta',
      intro: 'Vale per tutte le serate.',
      body: (
        <>
          <Toggle label="Tavolo" checked={form.tavolo} onChange={(tavolo) => setForm({ tavolo })} hint="Nome del tavolo e quante persone." />
          {form.tavolo && (
            <>
              <div className="ed__count">
                <Stepper label="Persone minime al tavolo" value={form.tableMin} min={1} max={form.tableMax} onChange={(tableMin) => setForm({ tableMin })} />
                <p>persone minimo</p>
              </div>
              <div className="ed__count">
                <Stepper label="Persone massime al tavolo" value={form.tableMax} min={form.tableMin} max={50} onChange={(tableMax) => setForm({ tableMax })} />
                <p>persone massimo</p>
              </div>
            </>
          )}
        </>
      ),
    },
    {
      id: 'dati',
      title: 'Dati del sito',
      detail: hasLocalChanges() ? 'Modifiche solo in questo browser' : 'Contenuti di partenza',
      intro: "Finché non c'è il database, tutto quello che salvi resta in questo browser: chi apre il sito da un altro dispositivo vede ancora i contenuti di partenza.",
      body: (
        <>
          <button type="button" className="btn ed__add" onClick={download}>Scarica una copia (JSON)</button>
          <HoldButton onHold={reset} disabled={!hasLocalChanges()}>Tieni premuto per azzerare le modifiche</HoldButton>
          <p className="ed__hint">Azzerando si torna ai contenuti di partenza e si perde tutto quello che hai cambiato qui. Le iscrizioni restano.</p>
        </>
      ),
    },
  ]

  return (
    <ContentPage title="Impostazioni">
      <Editor sections={sections} dirty={!same(s, site.settings)} onUndo={() => setS(site.settings)} onSave={onSave} />
    </ContentPage>
  )
}
