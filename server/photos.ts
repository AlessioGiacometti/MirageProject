import type { ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { SiteEvent } from '../src/data/site.ts'
import { zip, type ZipFile } from './zip.ts'

export type FetchPhoto = (id: string, signal: AbortSignal) => Promise<Buffer>

/** Foto chieste a Drive in anticipo, mentre il visitatore scarica le precedenti */
const AHEAD = 5
/** Qualche foto può mancare; se sono di più è Drive che non va e lo scarico si interrompe */
const MAX_MISSING = 5
/** Chi non riceve più niente per questo tempo se n'è andato */
const IDLE = 90_000

const extension = (b: Buffer) => (b.subarray(0, 4).toString('latin1') === '\x89PNG' ? 'png' : b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'webp' : 'jpg')

/**
 * Spedisce uno zip con tutte le foto della serata, prendendole da Drive man mano.
 * Sul server non resta nulla. Se nemmeno la prima foto arriva lancia l'errore prima di rispondere.
 */
export async function sendPhotos(event: SiteEvent, res: ServerResponse, fetchPhoto: FetchPhoto) {
  const stop = new AbortController()
  const { photos, slug } = event
  const waiting: Promise<Buffer>[] = []
  const ask = (i: number) => {
    if (i >= photos.length) return
    const p = fetchPhoto(photos[i], stop.signal)
    p.catch(() => {}) // l'errore si guarda quando tocca a lei
    waiting[i] = p
  }

  async function* files(): AsyncGenerator<ZipFile> {
    const missing: number[] = []
    for (let i = 0; i < photos.length; i++) {
      try {
        const data = await waiting[i]
        yield { name: `mirage-${slug}/${String(i + 1).padStart(3, '0')}.${extension(data)}`, data }
      } catch (err) {
        if (stop.signal.aborted || missing.push(i + 1) > MAX_MISSING) throw err
      }
      delete waiting[i]
      ask(i + AHEAD)
    }
    if (missing.length) {
      console.error(`Zip ${slug}: foto non arrivate da Drive: ${missing.join(', ')}`)
      yield { name: `mirage-${slug}/foto-mancanti.txt`, data: Buffer.from(`Queste foto non sono arrivate da Google Drive: ${missing.join(', ')}.\r\nPuoi scaricarle una per una dal sito.\r\n`) }
    }
  }

  const gone = () => stop.abort()
  res.once('close', gone)
  try {
    for (let i = 0; i < AHEAD; i++) ask(i)
    await waiting[0]
    res.writeHead(200, {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="mirage-${slug}.zip"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    res.setTimeout(IDLE, () => res.destroy())
    const [y, m, d] = (event.date ?? '2026-01-01').split('-').map(Number)
    await pipeline(Readable.from(zip(files(), new Date(y, m - 1, d, 12))), res)
  } finally {
    res.off('close', gone)
    stop.abort()
  }
}
