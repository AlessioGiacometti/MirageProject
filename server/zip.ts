import { crc32 } from 'node:zlib'

export type ZipFile = { name: string; data: Buffer }

/** Oltre servirebbe il formato zip64 */
const MAX_BYTES = 0xf000_0000

/**
 * Uno zip prodotto un file alla volta: in memoria sta solo quello che si sta spedendo.
 * Senza compressione, perché le foto JPEG sono già compresse.
 */
export async function* zip(files: AsyncIterable<ZipFile>, date: Date): AsyncGenerator<Buffer> {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1)
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  const index: Buffer[] = []
  let offset = 0

  for await (const { name, data } of files) {
    const path = Buffer.from(name)
    // campi in comune tra l'intestazione del file e la sua voce nell'indice
    const meta = Buffer.alloc(26)
    meta.writeUInt16LE(20, 0) // versione minima per aprirlo
    meta.writeUInt16LE(0x0800, 2) // nomi in UTF-8
    meta.writeUInt16LE(time, 6)
    meta.writeUInt16LE(day, 8)
    meta.writeUInt32LE(crc32(data), 10)
    meta.writeUInt32LE(data.length, 14)
    meta.writeUInt32LE(data.length, 18)
    meta.writeUInt16LE(path.length, 22)

    const entry = Buffer.alloc(46)
    entry.write('PK\x01\x02', 'latin1')
    entry.writeUInt16LE(20, 4)
    meta.copy(entry, 6)
    entry.writeUInt32LE(offset, 42)
    index.push(entry, path)

    offset += 30 + path.length + data.length
    if (offset > MAX_BYTES) throw new Error('Zip troppo grande')
    yield Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), meta, path])
    yield data
  }

  const list = Buffer.concat(index)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 'latin1')
  end.writeUInt16LE(index.length / 2, 8)
  end.writeUInt16LE(index.length / 2, 10)
  end.writeUInt32LE(list.length, 12)
  end.writeUInt32LE(offset, 16)
  yield Buffer.concat([list, end])
}
