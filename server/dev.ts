import { mkdirSync } from 'node:fs'
import { DEFAULT_SITE } from '../src/data/defaults'
import { createApi } from './api.ts'
import { hashPassword } from './auth.ts'
import { openDb } from './db.ts'

/** L'API dentro `npm run dev`: password di prova da .env.development, database in server/dati */
export async function devApi(env: Record<string, string>) {
  mkdirSync('server/dati', { recursive: true })
  const db = openDb('server/dati/prova.db')
  db.seed(DEFAULT_SITE)
  const [lettura, admin] = await Promise.all([hashPassword(env.MIRAGE_PROVA_LETTURA), hashPassword(env.MIRAGE_PROVA_ADMIN)])
  return createApi({ db, hashes: { lettura, admin }, secret: 'solo-per-le-prove-sul-pc-non-e-un-segreto', production: false })
}
