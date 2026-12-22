import { PRIVACY, privacyReady } from '../data/privacy'

const Fill = ({ value, missing }: { value: string; missing: string }) => (value ? <>{value}</> : <mark>[da completare: {missing}]</mark>)

/** Informativa per chi si iscrive alle serate. Se cambia cosa si raccoglie o per quanto, va aggiornata qui */
export default function Privacy() {
  return (
    <article className="privacy">
      <title>Informativa privacy - Mirage</title>
      <h1>Privacy</h1>
      {!privacyReady && <p className="privacy__draft">Bozza: mancano i dati evidenziati e il testo va fatto controllare.</p>}
      <p>Qui trovi quali dati raccogliamo quando ti iscrivi a una serata, perché, e cosa puoi chiederci di farne.</p>

      <h2>Chi li usa</h2>
      <p>
        Il titolare del trattamento è <Fill value={PRIVACY.titolare} missing="nome del titolare" />,{' '}
        <Fill value={PRIVACY.indirizzo} missing="indirizzo" />. Per qualsiasi richiesta scrivi a{' '}
        {PRIVACY.email ? <a href={`mailto:${PRIVACY.email}`}>{PRIVACY.email}</a> : <Fill value="" missing="email di contatto" />}.
      </p>

      <h2>Quali dati</h2>
      <ul>
        <li>nome, cognome ed email di chi si iscrive</li>
        <li>nome e cognome delle persone che vengono con te, se sei in lista</li>
        <li>nome del tavolo e numero di persone, se chiedi un tavolo</li>
        <li>la serata scelta, con data e ora dell'iscrizione</li>
      </ul>
      <p>Senza nome, cognome ed email non possiamo registrare l'iscrizione. Non scrivere altre informazioni personali nel nome del tavolo.</p>

      <h2>Perché</h2>
      <p>Per gestire la lista e i tavoli, scriverti per confermare e controllare gli ingressi. Lo facciamo per dare seguito alla tua richiesta (art. 6.1.b del GDPR).</p>
      <p>I dati di chi viene con te li usiamo per lo stesso motivo, in base al nostro interesse a organizzare gli ingressi (art. 6.1.f). Inserisci solo persone che lo sanno, e fai leggere loro questa pagina.</p>
      <p>Non mandiamo pubblicità, non vendiamo i dati e non prendiamo decisioni automatiche.</p>

      <h2>Chi li vede</h2>
      <p>
        Le persone che organizzano la serata e chi sta all'ingresso, con una password. I dati stanno su un server di{' '}
        <Fill value={PRIVACY.hosting} missing="fornitore del server e paese" />.
      </p>

      <h2>Per quanto tempo</h2>
      <p>Per 6 mesi dalla data della serata, poi le iscrizioni si cancellano da sole. Se ce lo chiedi le eliminiamo prima. Dopo la cancellazione possono restare nelle copie di sicurezza per circa due settimane.</p>

      <h2>I tuoi diritti</h2>
      <p>Puoi chiederci di vedere, correggere o cancellare i tuoi dati, di limitarne l'uso, di riceverne una copia o di opporti. Vale anche per chi è stato inserito da altri. Se pensi che qualcosa non vada puoi rivolgerti al <a href="https://www.garanteprivacy.it" target="_blank" rel="noreferrer">Garante per la protezione dei dati personali</a>.</p>

      <h2>Navigazione e cookie</h2>
      <p>Non usiamo cookie di profilazione né statistiche. Il browser ricorda da solo alcune cose tecniche, come il punto in cui eri nella pagina. Un cookie tecnico serve solo a chi entra nell'area riservata.</p>
      <p>Per limitare gli abusi il server tiene in memoria per pochi minuti l'indirizzo IP di chi invia il form, senza salvarlo.</p>
      <p>Le foto e i caratteri del sito arrivano da Google, che riceve quindi il tuo indirizzo IP, anche fuori dall'Unione Europea. Trovi i dettagli nelle <a href="https://policies.google.com/privacy?hl=it" target="_blank" rel="noreferrer">norme sulla privacy di Google</a>.</p>

      <p className="privacy__date">Ultimo aggiornamento: <Fill value={PRIVACY.aggiornata} missing="data" /></p>
    </article>
  )
}
