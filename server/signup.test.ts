import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { giulia, harness, RULES, SITE, siteWith } from './harness.ts'

const t = harness()

describe('iscrizioni', () => {
  test('lista e tavolo finiscono nel database', async () => {
    assert.equal((await t.signup(giulia)).status, 201)
    assert.equal((await t.signup({ firstName: 'Marco', lastName: 'Neri', email: 'm@example.com', mode: 'tavolo', tableName: 'Compleanno', tableSize: 5 })).status, 201)
    const [marco, g] = t.db.registrations()
    assert.deepEqual({ ...marco, id: '', createdAt: '' }, { id: '', createdAt: '', eventSlug: 'aperta', firstName: 'Marco', lastName: 'Neri', email: 'm@example.com', mode: 'tavolo', tableName: 'Compleanno', tableSize: 5 })
    assert.equal(g.email, 'giulia@example.com')
    assert.ok(g.mode === 'lista' && g.size === 2)
    assert.deepEqual(g.mode === 'lista' && g.guests, giulia.guests)
  })
  test('la stessa email vale una volta per serata', async () => {
    await t.signup(giulia)
    const again = await t.signup({ ...giulia, email: ' giulia@example.COM ' })
    assert.equal(again.status, 409)
    assert.match(again.body.error, /già iscritto/)
    assert.equal((await t.signup(giulia, 'altra')).status, 201)
    assert.equal(t.db.registrations().length, 2)
  })
  test('serate chiuse, in bozza, scadute o inesistenti', async () => {
    for (const slug of ['chiusa', 'bozza', 'scaduta', 'inventata']) assert.equal((await t.signup(giulia, slug)).status, 409, slug)
    t.clock = new Date('2027-01-22T22:29:00').getTime()
    assert.equal((await t.signup(giulia)).status, 201)
    t.clock = new Date('2027-01-22T22:30:00').getTime()
    assert.equal((await t.signup({ ...giulia, email: 'b@example.com' })).status, 409)
    assert.equal(t.db.registrations().length, 1)
  })
  test('dati sbagliati: rifiutati con il motivo', async () => {
    const g = giulia.guests[0]
    const bad: Record<string, unknown> = {
      'senza nome': { ...giulia, firstName: '   ' },
      'nome non testo': { ...giulia, firstName: { a: 1 } },
      'nome lunghissimo': { ...giulia, firstName: 'a'.repeat(81) },
      'email rotta': { ...giulia, email: 'giulia@' },
      'email con a capo': { ...giulia, email: 'a@b.it\nBcc: c@d.it' },
      'troppi in lista': { ...giulia, guests: [g, g, g, g] },
      'accompagnatore senza cognome': { ...giulia, guests: [{ firstName: 'Marta' }] },
      'accompagnatore nullo': { ...giulia, guests: [null] },
      'tavolo troppo piccolo': { ...giulia, mode: 'tavolo', tableName: 'x', tableSize: 1 },
      'tavolo con mezza persona': { ...giulia, mode: 'tavolo', tableName: 'x', tableSize: 2.5 },
      'tavolo senza nome': { ...giulia, mode: 'tavolo', tableSize: 4 },
      'modo inventato': { ...giulia, mode: 'vip' },
      'corpo nullo': 'null',
    }
    for (const [why, body] of Object.entries(bad)) {
      const r = await t.signup(body)
      assert.equal(r.status, 400, why)
      assert.ok(r.body.error, why)
    }
    assert.equal((await t.signup('{rotto')).status, 400)
    assert.equal((await t.signup('x'.repeat(40_000))).status, 413)
    assert.equal((await t.signup(giulia, 'aperta', { 'content-type': 'text/plain' })).status, 415)
    assert.equal(t.db.registrations().length, 0)
  })
  test('regole: solo quanti siete, tavolo spento', async () => {
    await t.start(siteWith(SITE.events, { ...RULES, guestNames: false, tavolo: false }))
    assert.equal((await t.signup({ ...giulia, guests: [], size: 3 })).status, 201)
    assert.equal((await t.signup({ ...giulia, email: 'c@example.com', size: 5 })).status, 400)
    assert.equal((await t.signup({ ...giulia, email: 'd@example.com', mode: 'tavolo', tableName: 'x', tableSize: 4 })).status, 400)
    const [r] = t.db.registrations()
    assert.ok(r.mode === 'lista' && r.size === 3)
  })
  test('testo ostile resta testo', async () => {
    const firstName = `'); DROP TABLE registrations;--`
    assert.equal((await t.signup({ ...giulia, firstName })).status, 201)
    assert.equal(t.db.registrations()[0].firstName, firstName)
  })
  test('troppe dalla stessa connessione', async () => {
    const all = []
    for (let i = 0; i < 31; i++) all.push((await t.signup({ ...giulia, email: `p${i}@example.com` })).status)
    assert.deepEqual([all[29], all[30]], [201, 429])
    t.clock += 11 * 60_000
    assert.equal((await t.signup({ ...giulia, email: 'dopo@example.com' })).status, 201)
  })
})
