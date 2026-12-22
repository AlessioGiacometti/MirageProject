import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { stdin, stderr } from 'node:process'
import { DEFAULT_SITE } from '../src/data/defaults'
import { todayIso } from '../src/data/events'
import { createApi } from './api.ts'
import { hashPassword, isHash } from './auth.ts'
import { openDb } from './db.ts'

/**
 * Il server vero (sul PC le stesse rotte girano dentro `npm run dev`).
 *   node index.js                  avvia l'API
 *   node index.js password <file>  chiede le due password e scrive il file .env
 *   node index.js backup <file>    copia il database
 */
const [command, file] = process.argv.slice(2)
const DB_FILE = process.env.MIRAGE_DB ?? '/dati/mirage.db'

/** Le password non si vedono mentre si scrivono e non finiscono nella cronologia */
async function askPasswords(): Promise<string[]> {
  if (!stdin.isTTY) throw new Error('Serve un terminale (docker compose run con -it).')
  stdin.setRawMode(true)
  stdin.setEncoding('utf8')
  const keys = (async function* () {
    for await (const chunk of stdin) yield* chunk as unknown as string
  })()
  const ask = async (label: string) => {
    stderr.write(`${label}: `)
    let typed = ''
    for (;;) {
      const { value: k, done } = await keys.next()
      if (done || k === '\u0003') throw new Error('Annullato.')
      if (k === '\r' || k === '\n') break
      if (k === '\u007f' || k === '\b') typed = typed.slice(0, -1)
      else if (k >= ' ') typed += k
    }
    stderr.write('\n')
    return typed
  }
  try {
    const out: string[] = []
    for (const name of ['LETTURA', 'ADMIN']) {
      for (;;) {
        const first = await ask(`Password ${name} (almeno 12 caratteri)`)
        if (first.length < 12) stderr.write('Troppo corta.\n')
        else if (out.includes(first)) stderr.write('Deve essere diversa dall\'altra.\n')
        else if (first !== (await ask('Ripetila'))) stderr.write('Non coincidono.\n')
        else {
          out.push(first)
          break
        }
      }
    }
    return out
  } finally {
    stdin.setRawMode(false)
  }
}

if (command === 'password') {
  if (!file) throw new Error('Manca il file da scrivere.')
  const [read, admin] = await askPasswords()
  writeFileSync(
    file,
    [
      `ADMIN_READ_PASSWORD_HASH=${await hashPassword(read)}`,
      `ADMIN_FULL_PASSWORD_HASH=${await hashPassword(admin)}`,
      `SESSION_SECRET=${randomBytes(32).toString('hex')}`,
      '',
    ].join('\n'),
    { mode: 0o600 },
  )
  stderr.write('Fatto.\n')
  process.exit(0)
} else if (command === 'backup') {
  if (!file) throw new Error('Manca il file di destinazione.')
  const db = openDb(DB_FILE)
  db.backupTo(file)
  db.close()
} else if (command) {
  throw new Error(`Comando sconosciuto: ${command}`)
} else {
  const { ADMIN_READ_PASSWORD_HASH: lettura = '', ADMIN_FULL_PASSWORD_HASH: admin = '', SESSION_SECRET: secret = '' } = process.env
  if (!isHash(lettura) || !isHash(admin) || lettura === admin || secret.length < 32)
    throw new Error('Mancano le password o SESSION_SECRET in .env: vedi deploy/LEGGIMI.md')

  const db = openDb(DB_FILE)
  db.seed(DEFAULT_SITE)
  // all'avvio e poi quattro volte al giorno
  const clean = () => {
    try {
      const n = db.deleteExpired(todayIso())
      if (n) console.log(`Iscrizioni scadute cancellate: ${n}`)
    } catch (err) {
      console.error('Cancellazione delle iscrizioni scadute non riuscita', err)
    }
  }
  clean()
  setInterval(clean, 6 * 3600_000).unref()
  const api = createApi({ db, hashes: { lettura, admin }, secret, production: true })
  const server = createServer(api)
  server.requestTimeout = 15_000
  server.listen(Number(process.env.PORT ?? 3001), () => console.log('API di Mirage avviata'))

  for (const signal of ['SIGTERM', 'SIGINT'] as const)
    process.on(signal, () => {
      server.close(() => {
        db.close()
        process.exit(0)
      })
      server.closeIdleConnections()
    })
}
