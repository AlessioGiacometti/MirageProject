import AdminShell from '../components/AdminShell'
import { canManage, currentRole } from '../data/admin'

/** Cosa si potrà gestire. Ogni voce diventerà una pagina quando ci sarà il database */
const SECTIONS = [
  { title: 'Serate', text: 'Crea e modifica le serate: nome, data, orari, location, prevendita, link alle foto. Pubblica o nascondi, apri e chiudi le iscrizioni.' },
  { title: 'Location', text: 'Nome, indirizzo, città e link alla mappa dei posti dove si fanno le serate.' },
  { title: 'Line-up', text: 'Artisti e ordine dei set di ogni serata.' },
  { title: 'Foto', text: 'Sincronizza le foto da Drive, nascondi quelle da non mostrare, scegli la copertina di ogni serata.' },
  { title: 'Home', text: "Foto dell'apertura e le sei foto sul tavolo, con posizione e rotazione." },
  { title: 'Impostazioni', text: 'Link social, email di contatto e testi fissi del sito.' },
]

/** Gestione contenuti: solo password ADMIN */
export default function AdminContent() {
  if (!canManage(currentRole())) {
    return (
      <AdminShell title="Gestione contenuti">
        <p className="admin__empty">Per gestire i contenuti serve la password admin.</p>
      </AdminShell>
    )
  }

  return (
    <AdminShell title="Gestione contenuti">
      <p className="admin__note">Queste sezioni arrivano insieme al database. Per ora i contenuti si cambiano nei file in <code>src/data/</code>.</p>
      <ul className="admin__sections">
        {SECTIONS.map((s) => (
          <li key={s.title}>
            <b>{s.title}</b>
            <p>{s.text}</p>
            <small>In arrivo</small>
          </li>
        ))}
      </ul>
    </AdminShell>
  )
}
