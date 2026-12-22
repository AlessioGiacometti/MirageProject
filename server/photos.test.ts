import assert from 'node:assert/strict'
import { request, type IncomingMessage } from 'node:http'
import { describe, test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { crc32 } from 'node:zlib'
import { DriveError } from './drive.ts'
import { event, harness, siteWith } from './harness.ts'

const t = harness()
const ids = (n: number) => Array.from({ length: n }, (_, i) => `foto_numero_${i + 1}`)
const site = (n: number) => siteWith([event('festa', { photos: ids(n) }), event('vuota'), event('bozza', { published: false, photos: ids(1) })])
const URL_ZIP = '/api/events/festa/foto.zip'

const get = (path = URL_ZIP) =>
  new Promise<IncomingMessage>((ok, no) => request({ port: t.port, host: '127.0.0.1', path, agent: false }, ok).on('error', no).end())
async function bytes(res: IncomingMessage) {
  const parts: Buffer[] = []
  for await (const p of res) parts.push(p)
  return Buffer.concat(parts)
}
/** Legge lo zip dall'indice in fondo, come fanno i programmi veri */
function unzip(b: Buffer) {
  const end = b.length - 22
  assert.equal(b.toString('latin1', end, end + 4), 'PK\x05\x06')
  const out: Record<string, string> = {}
  let at = b.readUInt32LE(end + 16)
  for (let n = b.readUInt16LE(end + 10); n; n--) {
    const [crc, size, , len] = [b.readUInt32LE(at + 16), b.readUInt32LE(at + 20), 0, b.readUInt16LE(at + 28)]
    const name = b.toString('utf8', at + 46, at + 46 + len)
    const local = b.readUInt32LE(at + 42)
    assert.equal(b.toString('latin1', local, local + 4), 'PK\x03\x04')
    const data = b.subarray(local + 30 + len, local + 30 + len + size)
    assert.equal(crc32(data), crc)
    out[name] = data.toString()
    at += 46 + len
  }
  assert.equal(at, end)
  return out
}

describe('zip delle foto', () => {
  test('contiene tutte le foto, in ordine', async () => {
    await t.start(site(12))
    const res = await get()
    assert.equal(res.statusCode, 200)
    assert.equal(res.headers['content-type'], 'application/zip')
    assert.match(res.headers['content-disposition']!, /attachment; filename="mirage-festa\.zip"/)
    const files = unzip(await bytes(res))
    assert.deepEqual(Object.values(files), ids(12).map((id) => `foto ${id}`))
    assert.equal(Object.keys(files)[0], 'mirage-festa/001.jpg')
  })
  test('bozze, serate senza foto e serate inesistenti: 404', async () => {
    await t.start(site(1))
    for (const slug of ['bozza', 'vuota', 'boh']) assert.equal((await t.send('GET', `/api/events/${slug}/foto.zip`)).status, 404)
  })
  test('se Drive non risponde si riceve un errore, non uno zip rotto', async () => {
    await t.start(site(3))
    const before = t.photo
    t.photo = async () => { throw new DriveError('Drive non risponde.') }
    const r = await t.send('GET', URL_ZIP)
    t.photo = before
    assert.equal(r.status, 502)
  })
  test('una foto mancante si salta e viene detto; se sono troppe lo scarico si interrompe', async () => {
    const before = t.photo
    await t.start(site(20))
    t.photo = async (id, s) => { if (id === 'foto_numero_7') throw new DriveError('no'); return before(id, s) }
    const files = unzip(await bytes(await get()))
    assert.equal(Object.keys(files).length, 20)
    assert.equal(files['mirage-festa/007.jpg'], undefined)
    assert.match(files['mirage-festa/foto-mancanti.txt'], /: 7\./)
    t.photo = async (id, s) => { if (id !== 'foto_numero_1') throw new DriveError('no'); return before(id, s) }
    await assert.rejects(async () => bytes(await get()))
    t.photo = before
  })
  test('chi se ne va ferma le richieste a Drive e libera il posto', async () => {
    const before = t.photo
    await t.start(site(200))
    let asked = 0
    t.photo = async () => { asked++; return Buffer.alloc(1_000_000) }
    // 10 insieme, che non leggono: l'undicesimo deve aspettare
    const all = await Promise.all(Array.from({ length: 10 }, () => get()))
    assert.equal((await t.send('GET', URL_ZIP)).status, 503)
    await wait(300)
    // chi non legge non fa scaricare tutto in memoria
    assert.ok(asked < 10 * 40, `chieste ${asked}`)
    for (const r of all) r.on('error', () => {}).destroy()
    await wait(300)
    const stopped = asked
    await wait(200)
    assert.equal(asked, stopped)
    const again = await get()
    assert.equal(again.statusCode, 200)
    again.on('error', () => {}).destroy()
    t.photo = before
  })
})
