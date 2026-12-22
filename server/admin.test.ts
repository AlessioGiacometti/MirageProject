import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { createSession, hashPassword, readSession, verifyPassword } from './auth.ts'
import { giulia, harness, NOW, SECRET, SITE } from './harness.ts'

const t = harness()
const enter = async (password: string) => ({ cookie: (await t.send('POST', '/api/admin/login', { password })).headers['set-cookie']![0].split(';')[0] })

describe('area riservata', () => {
  test('senza password non esce nessun dato', async () => {
    await t.signup(giulia)
    assert.deepEqual((await t.send('GET', '/api/admin/me')).body, { role: null })
    for (const headers of [{}, { cookie: 'mirage_sessione=admin.9999999999999.' + 'A'.repeat(43) }, { cookie: 'mirage_sessione=' }]) {
      const r = await t.send('GET', '/api/admin/registrations', undefined, headers as Record<string, string>)
      assert.equal(r.status, 401)
      assert.doesNotMatch(JSON.stringify(r.body), /Giulia/i)
      assert.equal((await t.send('DELETE', '/api/admin/registrations/1', undefined, headers as Record<string, string>)).status, 401)
    }
    assert.equal(t.db.registrations().length, 1)
  })
  test('LETTURA vede ma non elimina', async () => {
    await t.signup(giulia)
    const read = await enter('password-lettura')
    assert.deepEqual((await t.send('GET', '/api/admin/me', undefined, read)).body, { role: 'lettura' })
    const { registrations } = (await t.send('GET', '/api/admin/registrations', undefined, read)).body
    assert.equal(registrations[0].firstName, 'Giulia')
    assert.equal((await t.send('DELETE', `/api/admin/registrations/${registrations[0].id}`, undefined, read)).status, 403)
    assert.equal(t.db.registrations().length, 1)
  })
  test('ADMIN vede ed elimina, accompagnatori compresi', async () => {
    await t.signup(giulia)
    const admin = await enter('password-admin')
    const [r] = (await t.send('GET', '/api/admin/registrations', undefined, admin)).body.registrations
    assert.equal((await t.send('DELETE', `/api/admin/registrations/${r.id}`, undefined, admin)).status, 200)
    assert.equal((await t.send('DELETE', `/api/admin/registrations/${r.id}`, undefined, admin)).status, 404)
    assert.equal(t.db.registrations().length, 0)
  })
  test('cinque errori e ci si ferma, anche con la password giusta', async () => {
    for (let i = 0; i < 5; i++) assert.equal((await t.send('POST', '/api/admin/login', { password: `no${i}` })).status, 401)
    assert.equal((await t.send('POST', '/api/admin/login', { password: 'password-admin' })).status, 429)
    t.clock += 16 * 60_000
    assert.equal((await t.send('POST', '/api/admin/login', { password: 'password-admin' })).status, 200)
  })
  test('tentativi tutti insieme: il limite tiene', async () => {
    const all = await Promise.all(Array.from({ length: 12 }, () => t.send('POST', '/api/admin/login', { password: 'no' })))
    assert.equal(all.filter((r) => r.status === 401).length, 5)
    assert.equal(all.filter((r) => r.status === 429).length, 7)
  })
  test('sul VPS ogni visitatore ha il suo limite e il cookie è solo HTTPS', async () => {
    await t.start(SITE, true)
    const from = (ip: string, password: string) => t.send('POST', '/api/admin/login', { password }, { 'x-real-ip': ip })
    for (let i = 0; i < 6; i++) await from('1.1.1.1', 'no')
    assert.equal((await from('1.1.1.1', 'password-admin')).status, 429)
    const ok = await from('2.2.2.2', 'password-admin')
    assert.equal(ok.status, 200)
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Max-Age=43200']) assert.ok(ok.headers['set-cookie']![0].includes(flag), flag)
  })
  test('sul PC X-Real-IP non si ascolta', async () => {
    for (let i = 0; i < 5; i++) await t.send('POST', '/api/admin/login', { password: 'no' }, { 'x-real-ip': `9.9.9.${i}` })
    assert.equal((await t.send('POST', '/api/admin/login', { password: 'no' }, { 'x-real-ip': '8.8.8.8' })).status, 429)
  })
  test('la sessione scade, e muore se cambia la password', async () => {
    const auth = { hashes: t.hashes, secret: SECRET }
    const token = createSession('lettura', auth, NOW)
    assert.equal(readSession(token, auth, NOW + 11 * 3600_000), 'lettura')
    assert.equal(readSession(token, auth, NOW + 13 * 3600_000), null)
    assert.equal(readSession(token.replace('lettura', 'admin'), auth, NOW), null)
    assert.equal(readSession(token, { ...auth, hashes: { ...t.hashes, lettura: 'altra' } }, NOW), null)
    assert.equal(readSession(token, { ...auth, secret: 'y'.repeat(32) }, NOW), null)
  })
  test('uscire cancella il cookie', async () => {
    const r = await t.send('POST', '/api/admin/logout')
    assert.match(r.headers['set-cookie']![0], /^mirage_sessione=;.*Max-Age=0/)
  })
  test('richieste da un altro sito rifiutate', async () => {
    const admin = await enter('password-admin')
    for (const origin of ['https://cattivo.example', 'null'])
      assert.equal((await t.send('DELETE', '/api/admin/registrations/1', undefined, { ...admin, origin })).status, 403)
    assert.equal((await t.send('DELETE', '/api/admin/registrations/1', undefined, { ...admin, origin: `http://127.0.0.1:${t.port}` })).status, 404)
  })
  test('impronte diverse a parità di password', async () => {
    const again = await hashPassword('password-admin')
    assert.notEqual(again, t.hashes.admin)
    assert.ok(await verifyPassword('password-admin', again))
    assert.ok(!(await verifyPassword('password-admin', 'scrypt:rotta')))
    assert.doesNotMatch(again, /\$/)
  })
})
