import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import type { SiteContent } from '../src/data/site.ts'
import { openDb } from './db.ts'
import { DriveError } from './drive.ts'
import { event, giulia, harness, PHOTO, SITE, siteWith } from './harness.ts'

const t = harness()
const open = async () => (await t.send('GET', '/api/admin/site', undefined, t.as('admin'))).body as { site: SiteContent; revision: number }
const save = (site: unknown, revision: unknown) => t.send('PUT', '/api/admin/site', { site, revision }, t.as('admin'))
/** I contenuti con una serata cambiata */
const change = (site: SiteContent, slug: string, patch: object) => ({ ...site, events: site.events.map((e) => (e.slug === slug ? { ...e, ...patch } : e)) })

describe('contenuti', () => {
  test('il pubblico non vede bozze, né nomi né luoghi', async () => {
    const r = await t.send('GET', '/api/site')
    assert.equal(r.status, 200)
    assert.deepEqual(r.body.site.events.map((e: { slug: string }) => e.slug), ['aperta', 'altra', 'chiusa', 'scaduta'])
    assert.doesNotMatch(JSON.stringify(r.body), /bozza|segret|Sorpresa/i)
  })
  test("l'admin riceve esattamente ciò che è stato salvato", async () => {
    const { site, revision } = await open()
    assert.equal(revision, 1)
    assert.equal(JSON.stringify(site), JSON.stringify(SITE))
  })
  test('solo ADMIN legge le bozze, salva e chiede a Drive', async () => {
    for (const [who, status] of [[{}, 401], [t.as('lettura'), 403]] as const) {
      assert.equal((await t.send('GET', '/api/admin/site', undefined, who)).status, status)
      assert.equal((await t.send('PUT', '/api/admin/site', { site: SITE, revision: 1 }, who)).status, status)
      assert.equal((await t.send('GET', '/api/admin/drive-folder?id=cartella_12345', undefined, who)).status, status)
    }
    assert.equal(t.db.site().revision, 1)
  })
  test('una modifica vale subito per tutti', async () => {
    const { site, revision } = await open()
    const next = change(site, 'bozza', { published: true, name: 'Capodanno', lineup: [{ name: 'DJ', time: '23:00' }] })
    assert.deepEqual((await save(next, revision)).body, { revision: 2 })
    assert.equal(JSON.stringify((await open()).site), JSON.stringify(next))
    assert.match(JSON.stringify((await t.send('GET', '/api/site')).body), /Capodanno.*Posto segreto|Posto segreto.*Capodanno/)
  })
  test('due admin insieme: il secondo non cancella il lavoro del primo', async () => {
    const { site, revision } = await open()
    assert.equal((await save(change(site, 'altra', { name: 'Primo' }), revision)).status, 200)
    const late = await save(change(site, 'altra', { name: 'Secondo' }), revision)
    assert.equal(late.status, 409)
    assert.match(late.body.error, /Qualcun altro/)
    assert.equal(t.db.event('altra')!.name, 'Primo')
  })
  test('aprire e chiudere le iscrizioni e cambiare le regole ha effetto sul form', async () => {
    let { site, revision } = await open()
    assert.equal((await t.signup(giulia, 'chiusa')).status, 409)
    site = { ...change(site, 'chiusa', { signupOpen: true }), settings: { ...site.settings, signup: { ...site.settings.signup, listMax: 1 } } }
    await save(site, revision)
    assert.equal((await t.signup(giulia, 'chiusa')).status, 400)
    assert.equal((await t.signup({ ...giulia, guests: [] }, 'chiusa')).status, 201)
  })
  test('una serata con iscrizioni non si elimina, e il resto non cambia', async () => {
    await t.signup(giulia)
    const { site, revision } = await open()
    const without = { ...change(site, 'altra', { name: 'Cambiata' }), events: site.events.filter((e) => e.slug !== 'aperta') }
    const r = await save(without, revision)
    assert.equal(r.status, 409)
    assert.match(r.body.error, /1 iscrizione/)
    assert.equal(JSON.stringify((await open()).site), JSON.stringify(site))
    assert.equal(t.db.registrations().length, 1)
    t.db.deleteRegistration(Number(t.db.registrations()[0].id))
    assert.equal((await save(without, revision)).status, 200)
    assert.equal(t.db.event('aperta'), null)
  })
  test('contenuti sbagliati o pericolosi: rifiutati, niente cambia', async () => {
    const s = SITE.settings
    const bad: Record<string, unknown> = {
      niente: null,
      elenco: [],
      'link javascript': { ...SITE, settings: { ...s, instagram: 'javascript:alert(1)' } },
      'link senza https': { ...SITE, settings: { ...s, tiktok: 'tiktok.com/@x' } },
      'prevendita javascript': change(SITE, 'altra', { ticketUrl: ' javascript:alert(1)' }),
      'email con parametri': { ...SITE, settings: { ...s, email: 'a@b.it?bcc=c@d.it' } },
      'data inesistente': change(SITE, 'altra', { date: '2027-02-30' }),
      'orario inesistente': change(SITE, 'altra', { doors: '25:00' }),
      'chiusura rotta': change(SITE, 'altra', { signupUntil: '2027-01-20T9:00' }),
      'location inventata': change(SITE, 'altra', { venueId: 'boh' }),
      'foto con caratteri strani': change(SITE, 'altra', { photos: ['../../etc/passwd'] }),
      'serata doppia': siteWith([event('a'), event('a')]),
      'codice riservato': siteWith([event('nuova')]),
      'codice con spazi': siteWith([event('a b')]),
      'minimo sopra il massimo': { ...SITE, settings: { ...s, signup: { ...s.signup, tableMin: 9, tableMax: 3 } } },
      'larghezza infinita': { ...SITE, home: { ...SITE.home, table: [{ photoId: PHOTO, x: 0, y: 0, w: 1e9, r: 0 }] } },
    }
    for (const [why, site] of Object.entries(bad)) assert.equal((await save(site, 1)).status, 400, why)
    assert.equal((await save(SITE, 'x')).status, 400)
    assert.equal((await t.send('PUT', '/api/admin/site', 'null', t.as('admin'))).status, 400)
    assert.equal(t.db.site().revision, 1)
    assert.equal(JSON.stringify(t.db.site().site), JSON.stringify(SITE))
  })
  test('foto da Drive', async () => {
    const ask = (id: string) => t.send('GET', `/api/admin/drive-folder?id=${id}`, undefined, t.as('admin'))
    assert.deepEqual((await ask('cartella_12345')).body, { photos: [PHOTO] })
    assert.equal((await ask('../x')).status, 400)
    t.drive = async () => { throw new DriveError('Nessuna foto trovata') }
    const r = await ask('cartella_12345')
    assert.deepEqual([r.status, r.body.error], [502, 'Nessuna foto trovata'])
  })
})

describe('database', () => {
  test('riaprendo il file comanda il database, non il codice; la copia è completa', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mirage-'))
    try {
      const file = join(dir, 'a.db')
      let d = openDb(file)
      assert.equal(d.seed(SITE), true)
      const edited = change(SITE, 'altra', { name: 'Modificata' }) as SiteContent
      d.saveSite(edited, 1)
      d.addRegistration({ eventSlug: 'aperta', firstName: 'A', lastName: 'B', email: 'a@b.it', mode: 'lista', guests: [{ firstName: 'C', lastName: 'D' }] }, 2)
      d.close()
      d = openDb(file)
      assert.equal(d.seed(SITE), false)
      assert.deepEqual(d.site(), { site: edited, revision: 2 })
      d.backupTo(join(dir, 'copia.db'))
      const copy = openDb(join(dir, 'copia.db'))
      assert.equal(copy.registrations().length, 1)
      assert.deepEqual(copy.registrations(), d.registrations())
      assert.deepEqual(copy.site(), d.site())
      copy.close()
      d.close()
    } finally {
      rmSync(dir, { recursive: true })
    }
  })
  test('dopo 6 mesi dalla serata le iscrizioni si cancellano da sole', () => {
    const d = openDb(':memory:')
    d.seed(siteWith([event('a'), event('b', { date: '2027-03-10' }), event('sbagliata', { date: '2017-01-22' }), event('senza-data', { date: null })]))
    for (const eventSlug of ['a', 'b', 'sbagliata', 'senza-data'])
      d.addRegistration({ eventSlug, firstName: 'A', lastName: 'B', email: 'a@b.it', mode: 'lista', guests: [{ firstName: 'C', lastName: 'D' }] }, 2, '2027-01-10T12:00:00.000Z')
    const left = () => d.registrations().map((r) => r.eventSlug).sort()
    // data scritta male o tolta: valgono 6 mesi dall'iscrizione, non si svuota subito
    assert.equal(d.deleteExpired('2027-07-09'), 0)
    assert.equal(d.deleteExpired('2027-07-10'), 2)
    assert.deepEqual(left(), ['a', 'b'])
    assert.equal(d.deleteExpired('2027-07-21'), 0)
    assert.equal(d.deleteExpired('2027-07-22'), 1)
    assert.deepEqual(left(), ['b'])
    assert.equal(d.deleteExpired('2027-09-10'), 1)
    assert.equal(d.deleteExpired('2027-09-10'), 0)
    assert.equal(d.site().site.events.length, 4)
    d.close()
  })
  test('una rotta che non esiste', async () => {
    assert.equal((await t.send('GET', '/api/boh')).status, 404)
    assert.equal((await t.send('GET', '/api/health')).status, 200)
  })
})
