# Database del sito: cosa ci va

**Fatto.** Iscrizioni, login con le due password, serate, foto, home e impostazioni
stanno in un file SQLite. Codice in `server/`:

- `db.ts` schema e salvataggi, `api.ts` rotte, `auth.ts` password e sessione,
  `validate.ts` e `content.ts` controlli, `drive.ts` foto da Drive
- prove con `npm test`; istruzioni per il VPS in `deploy/LEGGIMI.md`

Lo schema vero è in `server/db.ts` ed è più semplice della bozza al punto 5: gli
elenchi che si salvano sempre interi (line-up, foto di una serata, home,
impostazioni) sono in JSON invece che in tabelle a parte. Le tabelle sono `venues`,
`events`, `registrations`, `registration_guests` e `content`.

`src/data/defaults.ts` riempie il database solo la prima volta; poi comanda il
database e si cambia tutto da /admin/contenuti.

Quello che segue è il progetto di partenza, utile per il perché delle scelte.

Proposta: SQLite (un file solo sul VPS, backup = copia del file) + una piccola API
in Node davanti. Lo schema funziona anche su Postgres con poche modifiche.


## 1. Eventi

Oggi: una sola lista (`events` in `site.ts`): "passata" o "in arrivo" si ricava
dalla data, la prossima è la prima pubblicata in arrivo. Nel DB è la tabella events.

Per ogni evento:
- slug (es. 2026-11-26-qubo-bubble-lemonade), usato nell'URL
- nome della serata (es. "Mirage x Bubble x Lemonade")
- data (vuota = "Data in arrivo")
- orari: apertura porte, eventuale chiusura
- location (tabella a parte: nome, indirizzo, città, link Maps)
- line-up: artisti in ordine, con orario del set (artisti in tabella a parte)
- link prevendita / biglietti
- testo informativo
- link alla cartella Google Drive delle foto
- pubblicato sì/no (per preparare un evento senza mostrarlo)
- form di iscrizione aperto sì/no, e fino a quando (vedi punto 2)

Foto: tabella a parte, una riga per foto, con ID Drive, ordine, testo alternativo
e un flag "nascosta". La riempie lo script `scripts/fetch-photos.mjs`, che invece
di scrivere `gallery.json` scriverà nel DB.


## 2. Partecipanti (form per gli eventi futuri)

Nella pagina del prossimo evento un form di iscrizione
(`src/components/SignupForm.tsx`). Ogni iscrizione salva:
- evento
- nome e cognome
- email
- come partecipa: LISTA oppure TAVOLO
- se LISTA: quante persone in tutto, da 1 a 10 (chi si iscrive compreso);
  per ogni persona in più, nome e cognome (tabella registration_guests)
- se TAVOLO: nome del tavolo e quante persone saranno (da 2 a 20, modificabile
  in `SIGNUP` in `src/data/nextEvent.ts`)
- data e ora dell'iscrizione
- stato: iscritto / confermato / annullato / presente all'ingresso

Il form manda l'iscrizione al server (`submitRegistration` in
`src/data/registrations.ts`), che ricontrolla tutto prima di salvarla.

Attenzione:
- sono dati personali: serve un'informativa privacy e va deciso per quanto
  tempo tenerli (es. cancellarli X mesi dopo l'evento)
- evitare iscrizioni doppie (stessa email sullo stesso evento)
- protezione anti-spam sul form (campo nascosto / limite di richieste)
- serve una pagina riservata (con password) per vedere ed esportare la lista


## 3. Impostazioni generali

Oggi: `settings` in `site.ts`, si cambiano da Admin > Impostazioni (anche le
regole del form: lista/tavolo sì/no, persone min/max, nomi degli accompagnatori).
Nel DB: tabella chiave → valore.
- link Instagram, TikTok, eventuali altri social
- email di contatto
- testi fissi che si vuole cambiare senza toccare il codice


## 4. Scelte editoriali

Oggi: `home` in `site.ts`, si cambiano da Admin > Home. Le foto sono già
indicate per ID Drive (non per numero), come andranno nel DB.

- foto dell'hero in home (oggi in `src/pages/Home.tsx`)
- le 6 foto "sul tavolo" in home, ciascuna con posizione x/y, larghezza e
  rotazione (oggi la lista `TABLE` in `src/pages/Home.tsx`)
- copertina di ogni evento (oggi `cover` in `src/data/events.ts`)
- foto della pagina prossimo evento (oggi in `src/pages/NextEvent.tsx`)


## 5. Schema SQL (bozza iniziale: quello vero è in server/db.ts)

```sql
CREATE TABLE venues (
  id        INTEGER PRIMARY KEY,
  slug      TEXT UNIQUE NOT NULL,
  name      TEXT NOT NULL,
  address   TEXT,
  city      TEXT,
  maps_url  TEXT
);

CREATE TABLE events (
  id              INTEGER PRIMARY KEY,
  slug            TEXT UNIQUE NOT NULL,
  name            TEXT NOT NULL,
  date            TEXT,                  -- YYYY-MM-DD, NULL = data in arrivo
  doors           TEXT,                  -- '22:30'
  ends            TEXT,
  venue_id        INTEGER REFERENCES venues(id),
  published       INTEGER NOT NULL DEFAULT 0,
  ticket_url      TEXT,
  info            TEXT,
  drive_folder_id TEXT,
  cover_photo_id  INTEGER REFERENCES photos(id),
  signup_open     INTEGER NOT NULL DEFAULT 0,
  signup_until    TEXT                   -- data/ora di chiusura del form
);

CREATE TABLE photos (
  id        INTEGER PRIMARY KEY,
  event_id  INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  drive_id  TEXT UNIQUE NOT NULL,
  position  INTEGER NOT NULL,
  alt       TEXT,
  hidden    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE artists (
  id        INTEGER PRIMARY KEY,
  name      TEXT NOT NULL,
  instagram TEXT
);

CREATE TABLE event_lineup (
  event_id  INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  artist_id INTEGER NOT NULL REFERENCES artists(id),
  position  INTEGER NOT NULL,
  set_time  TEXT,
  PRIMARY KEY (event_id, artist_id)
);

CREATE TABLE registrations (
  id             INTEGER PRIMARY KEY,
  event_id       INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  first_name     TEXT NOT NULL,
  last_name      TEXT NOT NULL,
  email          TEXT NOT NULL,
  mode           TEXT NOT NULL CHECK (mode IN ('lista', 'tavolo')),
  party_size     INTEGER NOT NULL,       -- persone totali, chi si iscrive compreso
  table_name     TEXT,                   -- solo per 'tavolo'
  status         TEXT NOT NULL DEFAULT 'iscritto',  -- iscritto | confermato | annullato | presente
  created_at     TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (event_id, email)
);

-- le altre persone in lista (solo per 'lista')
CREATE TABLE registration_guests (
  id              INTEGER PRIMARY KEY,
  registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  position        INTEGER NOT NULL,
  first_name      TEXT NOT NULL,
  last_name       TEXT NOT NULL
);

CREATE TABLE home_picks (
  id        INTEGER PRIMARY KEY,
  slot      TEXT NOT NULL,               -- 'hero' | 'table' | 'next'
  photo_id  INTEGER NOT NULL REFERENCES photos(id),
  position  INTEGER NOT NULL,
  x REAL, y REAL, w REAL, r REAL         -- solo per 'table'
);

CREATE TABLE settings (
  key   TEXT PRIMARY KEY,                -- 'instagram', 'tiktok', 'email'...
  value TEXT
);
```


## 6. Area riservata (/admin)

Niente account, niente email: si entra solo con una password. Le password sono due:

| Password | Cosa può fare |
|---|---|
| LETTURA | vedere le iscrizioni di tutte le serate, passate e future; cercare; esportare per Excel |
| ADMIN   | tutto quello che fa LETTURA, più gestire tutto il sito (vedi sotto) |

Con la password ADMIN si gestisce:
- serate: crea, modifica, pubblica/nascondi, apri e chiudi le iscrizioni
- location e line-up (artisti)
- foto: sincronizza da Drive, nascondi una foto, scegli la copertina
- scelte editoriali della home: foto dell'hero, foto sul tavolo con posizione e rotazione
- iscrizioni: cambia stato (confermato / annullato / presente), elimina,
  aggiungi a mano ospiti e staff
- impostazioni: social, email di contatto, testi fissi

Le pagine:
- /admin            scelta tra le due sezioni
- /admin/liste      LISTE EVENTI: iscrizioni per serata con totali, ricerca,
                    esportazione per Excel (LETTURA e ADMIN), eliminazione (solo ADMIN)
- /admin/contenuti  GESTIONE CONTENUTI (solo ADMIN): schede, si apre su Serate
    /admin/contenuti/serate        elenco, nuova serata, modifica (data, orari,
                                   location, line-up, cartella Drive, copertina,
                                   iscrizioni, bozza/pubblicata)
    /admin/contenuti/home          foto di apertura, foto sul tavolo,
                                   linea del tempo
    /admin/contenuti/impostazioni  social, email, regole del form, copia JSON

Foto da Drive: il browser non può leggere una cartella Drive, lo fa il server
(GET /api/admin/drive-folder?id=..., solo ADMIN).

Si raggiunge dal link "Area riservata" nel footer. Le prime tre voci delle API
riservate e l'eliminazione ci sono già; lo stato delle iscrizioni è nel database
ma non si cambia ancora dalla pagina.

### Come funziona

- Le due password NON stanno nel codice né nel database: sul server ci sono solo
  le loro impronte (scrypt, già dentro Node) in due variabili d'ambiente,
  ADMIN_READ_PASSWORD_HASH e ADMIN_FULL_PASSWORD_HASH.
- Login: la pagina /admin chiede la password e la manda a POST /api/admin/login.
  Il server la confronta con le due impronte e capisce il ruolo.
- Se la password è giusta, il server mette un cookie di sessione
  (HttpOnly, Secure, SameSite=Strict) che contiene il ruolo ed è firmato con
  una chiave segreta (SESSION_SECRET). Il cookie scade dopo 12 ore.
- La protezione vera è sul server: ogni /api/admin/* controlla il cookie e il
  ruolo. Che il link alla pagina sia nel footer non è un problema, perché senza
  password la pagina non riceve nessun dato.
- Limite ai tentativi di login: es. 5 errori ogni 15 minuti per indirizzo IP.
- Cambiare una password = cambiare la variabile d'ambiente e riavviare il
  server. Così tutti quelli che erano dentro con la vecchia password vengono
  buttati fuori (nella firma del cookie va inclusa anche la versione della password).
- Logout: POST /api/admin/logout cancella il cookie.
- Il sito deve stare in HTTPS, altrimenti la password viaggia in chiaro.
- Facoltativo: un registro delle modifiche (chi = quale password, cosa, quando).


## 7. API

Pubbliche:
- GET    /api/site                       contenuti del sito, senza bozze
- POST   /api/events/:slug/signup        iscrizione dal form
- GET    /api/events/:slug/foto.zip      tutte le foto della serata, prese da Drive al momento
- GET    /api/health                     il server è vivo?

Area riservata (servono il login e il cookie):
- POST   /api/admin/login                { password } → imposta il cookie con il ruolo
- POST   /api/admin/logout
- GET    /api/admin/me                   ruolo attuale (lettura | admin | null)
- GET    /api/admin/registrations        iscrizioni (LETTURA e ADMIN)
- DELETE /api/admin/registrations/:id    elimina (solo ADMIN)
- GET    /api/admin/site                 tutti i contenuti, con la versione (solo ADMIN)
- PUT    /api/admin/site                 { site, revision } salva tutto (solo ADMIN). Se nel
                                         frattempo ha salvato un altro risponde 409
- GET    /api/admin/drive-folder?id=     foto di una cartella Drive (solo ADMIN)

Da fare: cambiare lo stato di un'iscrizione (la colonna c'è già).


## 8. Da decidere

- numero massimo di persone per un tavolo (ora 20)
- se per il tavolo servono anche i nomi delle persone
- informativa privacy: c'è la bozza in /privacy, da completare in `src/data/privacy.ts`
- durata dei dati dei partecipanti: deciso, 6 mesi dalla serata, poi si cancellano da soli
- email di conferma automatica all'iscritto sì/no
- chi avrà la password LETTURA (es. chi sta all'ingresso) e chi quella ADMIN
- durata della sessione dopo il login (ora ipotizzate 12 ore)
