import { existsSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import { FRAME_HZ, MAX_MESSAGE } from '@sr/net'
import { WebSocketServer, type WebSocket } from 'ws'
import { Accounts } from './accounts.ts'
import { serveApi } from './api.ts'
import { Board } from './board.ts'
import { Friends } from './friends.ts'
import { Google } from './google.ts'
import { Hub } from './hub.ts'
import type { Judge } from './judge.ts'
import { serveSite } from './static.ts'
import { openMoved, type Neon, type Opened } from './move.ts'
import { Vault } from './vault.ts'

/** Bitta manzildan ulanishlar chegarasi. Mobil operatorda yuzlab telefon bitta umumiy manzil ortida turadi, shuning uchun keng. */
const PER_ADDRESS = 200
const MAX_CLIENTS = 2000
/** Shuncha yuborilmagan ma'lumot to'plansa, eski joylar tashlab yuboriladi: sekin tarmoq orqada qolib ketmaydi. */
const BACKLOG = 64 * 1024

export interface ServerOptions {
  port: number
  /** Faqat shu manzilda tinglanadi. Oldida proksi tursa 127.0.0.1: chetlab o'tib bo'lmaydi. */
  host?: string
  place?: string
  site: string
  data: string
  /** Postgres manzili: berilsa, `data` papkasi unda ham saqlanadi va bo'sh diskka o'sha yerdan tiklanadi. */
  database?: string
  /** Oldingi baza: `database` ga birinchi ulanganda hamma yozuv shundan ko'chadi (move.ts). */
  previous?: string
  /** NEON_URL holati: /health da ko'rinadi. */
  neon?: Neon
  /** O'yinning shu serverga ulanadigan boshqa manzillari, masalan https://nom.github.io. */
  also?: string[]
  /** Google Cloud'dagi ilova raqami (Client ID): berilsa, Google bilan kirish yoqiladi. `certs` — kalitlar manzili (sinovda almashtiriladi). */
  google?: { id: string; certs?: string }
  /** O'yin egasining logini: faqat shu akkaunt Premium kodlarini chiqaradi. */
  owner?: string
  judge: Judge
  maxBots: number
  length?: number
  /** Oldida proksi turibdi: haqiqiy manzil X-Forwarded-For dan olinadi. */
  proxied: boolean
}

const LOCAL = /^(::1|127\.|::ffff:127\.)/
/** Uy tarmog'idagi manzil: virtual tarmoqlar (WSL, VPN) o'tkazib yuboriladi. */
export function lanAddress(): string | null {
  const all = Object.entries(networkInterfaces()).filter(([name]) => !/vethernet|wsl|virtual|vmware|vbox|vpn|tun|tap|loopback|docker/i.test(name))
    .flatMap(([, list]) => list ?? []).filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => a.address)
  return all.find((a) => a.startsWith('192.168.')) ?? all.find((a) => a.startsWith('10.')) ?? all[0] ?? null
}

export async function startServer(o: ServerOptions): Promise<{ http: Server; hub: Hub; close(): Promise<void> }> {
  const now = () => performance.timeOrigin + performance.now()
  const { vault, base, stop }: Opened = o.database && o.previous ? await openMoved(o.database, o.previous, o.data)
    : { vault: o.database ? await Vault.open(o.database, o.data) : null, stop: async () => {} }
  const board = new Board(o.data, o.judge, now)
  const friends = new Friends(o.data, now)
  const accounts = new Accounts(o.data, now, vault ? () => vault.fresh() : undefined, o.google && new Google(o.google.id, now, o.google.certs), o.owner)
  const site = existsSync(join(o.site, 'index.html')) ? serveSite(o.site) : null
  const address = lanAddress()
  const hub = new Hub({ now, judge: o.judge, board, friends, loginOf: (ticket) => accounts.loginOf(ticket), maxBots: o.maxBots, length: o.length, place: o.place, ...(address && site ? { lan: `http://${address}:${o.port}/game/` } : {}) })

  const from = (req: IncomingMessage) => (o.proxied && String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim()) || req.socket.remoteAddress || ''
  const api = serveApi(accounts, from, o.also, (ip) => (address && site && !o.proxied && LOCAL.test(ip) ? `http://${address}:${o.port}/game/` : undefined))

  // Server qachon yonganini /health aytadi: sozlama undan keyin qoʻyilgan boʻlsa, hali oʻqilmagan
  const since = new Date().toISOString()
  const http = createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ ok: true, online: hub.online, rooms: hub.rooms.size, checking: o.judge.waiting, store: vault ? 'db' : 'disk', since, ...(base && { base }), ...(o.neon && { neon: o.neon }) }))
    } else if (req.url?.split('?')[0] === '/api') void api(req, res)
    else if (site) site(req, res)
    else res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Sayt yigʻilmagan: npm run site:build')
  })

  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE, perMessageDeflate: false })
  const perAddress = new Map<string, number>()
  http.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy())
    const ip = from(req)
    const path = (req.url ?? '').split('?')[0]
    if (path !== '/ws' || wss.clients.size >= MAX_CLIENTS || (perAddress.get(ip) ?? 0) >= PER_ADDRESS) {
      socket.end(`HTTP/1.1 ${path === '/ws' ? '503 Service Unavailable' : '404 Not Found'}\r\nConnection: close\r\n\r\n`)
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => enter(ws, ip))
  })

  const alive = new WeakSet<WebSocket>()
  const enter = (ws: WebSocket, ip: string) => {
    perAddress.set(ip, (perAddress.get(ip) ?? 0) + 1)
    alive.add(ws)
    const session = hub.connect({
      text: (s) => { if (ws.readyState === ws.OPEN) ws.send(s) },
      bytes: (b) => { if (ws.readyState === ws.OPEN && ws.bufferedAmount < BACKLOG) ws.send(b) },
      close: () => ws.close(1008),
    }, !o.proxied && LOCAL.test(ip))
    ws.on('message', (data, binary) => {
      if (binary) session.bytes(data as Buffer)
      else session.text(String(data))
    })
    ws.on('pong', () => alive.add(ws))
    ws.on('error', () => ws.terminate())
    ws.on('close', () => {
      const left = (perAddress.get(ip) ?? 1) - 1
      if (left > 0) perAddress.set(ip, left)
      else perAddress.delete(ip)
      session.closed()
    })
  }

  const timers = [
    setInterval(() => hub.tick(), 1000 / FRAME_HZ),
    setInterval(() => { board.flush(); friends.flush() }, 5000),
    setInterval(() => { board.sweep(); friends.sweep(); accounts.sweep() }, 3_600_000),
    // Jim qolgan ulanish (telefon tarmoqdan chiqib ketgan) uziladi, o'yinchi esa o'zi qayta ulanadi.
    setInterval(() => {
      for (const ws of wss.clients) {
        if (!alive.has(ws)) { ws.terminate(); continue }
        alive.delete(ws)
        ws.ping()
      }
    }, 15_000),
  ]
  await new Promise<void>((ok, no) => {
    http.once('error', no)
    http.listen(o.port, o.host, ok)
  })
  return {
    http, hub,
    async close() {
      timers.forEach(clearInterval)
      board.flush()
      friends.flush()
      for (const ws of wss.clients) ws.close(1001)
      wss.close()
      http.closeAllConnections()
      await new Promise((ok) => http.close(ok))
      await stop()
      await vault?.close()
    },
  }
}
