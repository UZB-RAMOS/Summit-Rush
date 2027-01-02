/**
 * Sayt, o'yin va onlayn poyga bitta portda.
 * Ishga tushirish: npm run site  (http://localhost:4321)
 */
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WorkerJudge } from './judge.ts'
import { address } from './move.ts'
import { lanAddress, startServer } from './server.ts'

const here = dirname(fileURLToPath(import.meta.url))
const number = (name: string, or: number) => {
  const v = Number(process.env[name] ?? or)
  if (!Number.isFinite(v) || v < 0) throw new Error(`${name} notoʻgʻri: ${process.env[name]}`)
  return v
}
const port = number('PORT', 4321)
const judge = new WorkerJudge(join(here, 'judge-worker.js'))
// Doimiy baza (Neon) ulansa, akkauntlar Render'nikidan unga bir marta ko'chadi: docs/RENDER.md.
const neon = address(process.env.NEON_URL)
if (process.env.NEON_URL && !neon) console.error('NEON_URL notoʻgʻri: postgresql:// bilan boshlanadigan qator kerak')
const server = await startServer({
  port, judge,
  host: process.env.HOST || undefined,
  place: process.env.PLACE?.slice(0, 40) || undefined,
  site: resolve(process.env.SITE_DIR ?? join(here, '../../site/dist')),
  data: resolve(process.env.DATA_DIR ?? join(here, '../data')),
  also: (process.env.ALSO ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  owner: process.env.OWNER_LOGIN?.trim() || undefined,
  google: process.env.GOOGLE_CLIENT_ID ? { id: process.env.GOOGLE_CLIENT_ID.trim(), certs: process.env.GOOGLE_CERTS || undefined } : undefined,
  database: neon ?? (process.env.DATABASE_URL || undefined),
  previous: neon && process.env.DATABASE_URL ? process.env.DATABASE_URL : undefined,
  maxBots: number('MAX_BOTS', 12),
  length: process.env.RACE_M ? number('RACE_M', 2500) : undefined,
  proxied: process.env.TRUST_PROXY === '1',
})
console.log(`sayt va oʻyin: http://localhost:${port}`)
const lan = lanAddress()
if (lan && !process.env.HOST) console.log(`shu Wi-Fi dagi telefonlar uchun: http://${lan}:${port}/game/`)

let closing = false
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => {
  if (closing) return
  closing = true
  void server.close().then(() => judge.close()).then(() => process.exit(0))
})
