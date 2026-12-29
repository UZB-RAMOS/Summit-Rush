import type { IncomingMessage, ServerResponse } from 'node:http'
import type { ApiReply } from '@sr/net'
import type { Accounts } from './accounts.ts'

const MAX_BODY = 320 * 1024
const COOKIE = 'sr_device'
const YEAR = 365 * 24 * 3600
/** Android va iOS ilovasida sahifa telefonning o'zida turadi: ularga cookie emas, kalitning o'zi beriladi. O'yinning boshqa manzildagi nusxalari ham shunday (`also`). */
const APPS = ['https://localhost', 'http://localhost', 'capacitor://localhost']
const STATUS: Record<string, number> = { taken: 409, conflict: 409, wrong: 403, stranger: 403, busy: 429, bad: 400, fresh: 404, nobody: 404, code: 403, google: 403 }

async function body(req: IncomingMessage): Promise<unknown> {
  const parts: Buffer[] = []
  let size = 0
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length
    if (size > MAX_BODY) throw new Error('katta')
    parts.push(part)
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'))
}

/** POST /api. Boshqa saytlardan kelgan so'rov rad etiladi: qurilma cookie'si ularga ishlamaydi. */
export function serveApi(accounts: Accounts, from: (req: IncomingMessage) => string, also: string[] = [], lan: (ip: string) => string | undefined = () => undefined) {
  const apart = new Set([...APPS, ...also])
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const { origin, host } = req.headers
    const app = !!origin && apart.has(origin) && new URL(origin).host !== host
    const head: Record<string, string> = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
    if (app) Object.assign(head, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin' })
    const send = (status: number, reply: ApiReply) => void res.writeHead(status, head).end(JSON.stringify(reply))
    if (req.method === 'OPTIONS' && app) return void res.writeHead(204, head).end()
    if (req.method !== 'POST' || !/^application\/json\b/.test(req.headers['content-type'] ?? '')) return send(405, { ok: false, why: 'bad' })
    if (origin && !app && !sameHost(origin, host)) return send(403, { ok: false, why: 'bad' })
    let asked: unknown
    try { asked = await body(req) } catch { return send(400, { ok: false, why: 'bad' }) }
    try {
      const cookie = new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})`).exec(req.headers.cookie ?? '')?.[1]
      const given = app ? (asked as { device?: unknown } | null)?.device : cookie
      const reply = await accounts.handle(asked, from(req), typeof given === 'string' ? given : '')
      const near = reply.code && lan(from(req))
      if (near) reply.lan = near
      if (!app) {
        const key = reply.device ?? (reply.ok ? cookie : undefined)
        // Har javobda muddati yangilanadi: o'ynab turgan odam qaytadan kirmaydi.
        if (key) head['Set-Cookie'] = `${COOKIE}=${key}; Path=/api; Max-Age=${YEAR * 2}; HttpOnly; SameSite=Lax${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`
        delete reply.device
      }
      send(reply.ok ? 200 : STATUS[reply.why ?? 'bad'], reply)
    } catch (e) {
      console.error('akkaunt soʻrovi:', e)
      send(500, { ok: false, why: 'busy' })
    }
  }
}

function sameHost(origin: string, host: string | undefined): boolean {
  try { return new URL(origin).host === host } catch { return false }
}
