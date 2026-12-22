/**
 * Elenco delle foto di una cartella Drive pubblica (stesso metodo di
 * scripts/fetch-photos.mjs). Il browser non può chiederlo direttamente a Drive.
 */
export class DriveError extends Error {}

export async function listDriveFolder(id: string): Promise<string[]> {
  let html: string
  try {
    const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${id}`, { signal: AbortSignal.timeout(12_000) })
    if (!res.ok) throw new DriveError(`Drive ha risposto ${res.status}: la cartella è condivisa con chiunque abbia il link?`)
    html = await res.text()
  } catch (err) {
    throw err instanceof DriveError ? err : new DriveError('Drive non risponde. Riprova tra poco.')
  }
  const ids = [...html.matchAll(/id="entry-([A-Za-z0-9_-]+)"/g)].map((m) => m[1])
  const names = [...html.matchAll(/flip-entry-title">([^<]*)/g)].map((m) => m[1])
  const photos = ids
    .map((fid, i) => ({ id: fid, name: names[i] ?? '' }))
    .filter((f) => /\.(jpe?g|png|webp|heic)$/i.test(f.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map((f) => f.id)
  if (!photos.length) throw new DriveError('Nessuna foto trovata: la cartella è vuota o non è condivisa con chiunque abbia il link.')
  return photos
}

const MAX_PHOTO = 40 * 1024 * 1024

/** L'originale di una foto. Se Drive ne limita lo scarico si usa la stessa immagine dal servizio di anteprime, a piena grandezza */
export async function fetchDrivePhoto(id: string, signal: AbortSignal): Promise<Buffer> {
  const urls = [`https://drive.usercontent.google.com/download?id=${id}&export=download`, `https://lh3.googleusercontent.com/d/${id}=s0`]
  for (const url of [...urls, ...urls]) {
    try {
      const res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) })
      const ok = res.ok && /^image\//.test(res.headers.get('content-type') ?? '') && Number(res.headers.get('content-length') ?? 0) <= MAX_PHOTO
      if (ok) return Buffer.from(await res.arrayBuffer())
      await res.body?.cancel()
    } catch {
      signal.throwIfAborted()
    }
  }
  throw new DriveError('Drive non risponde. Riprova tra poco.')
}
