import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { PROTOCOL, type ServerMessage } from '@sr/net'
import { PHYSICS_VERSION } from '@sr/sim'
import { startServer } from '../src/server.ts'
import { judge } from './fake.ts'

let server: Awaited<ReturnType<typeof startServer>>
let port = 0

beforeAll(async () => {
  const site = mkdtempSync(join(tmpdir(), 'sr-site-'))
  mkdirSync(join(site, 'uz'))
  writeFileSync(join(site, 'index.html'), 'bosh')
  writeFileSync(join(site, 'uz', 'index.html'), 'uz')
  writeFileSync(join(site, '404.html'), 'yoq')
  writeFileSync(join(site, '_headers'), "/*\n  X-Sinov: ha\n")
  server = await startServer({ port: 0, site, data: mkdtempSync(join(tmpdir(), 'sr-data-')), judge, maxBots: 0, proxied: false, host: '127.0.0.1', place: 'Toshkent' })
  port = (server.http.address() as AddressInfo).port
})
afterAll(() => server.close())

/** Haqiqiy brauzer WebSocket'i bilan bir xil interfeys (Node ichida bor). */
async function enter(): Promise<{ ws: WebSocket; next(t: ServerMessage['t']): Promise<ServerMessage> }> {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`)
  const got: ServerMessage[] = []
  let wake = () => {}
  ws.onmessage = (e) => { got.push(JSON.parse(String(e.data)) as ServerMessage); wake() }
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no })
  ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, physics: PHYSICS_VERSION, name: [3, 3, 333] }))
  return {
    ws,
    async next(t) {
      for (;;) {
        const i = got.findIndex((m) => m.t === t)
        if (i >= 0) return got.splice(0, i + 1).at(-1)!
        await new Promise<void>((ok) => (wake = ok))
      }
    },
  }
}

test('haqiqiy ulanish: tanishish, soat, xona va chiqish', async () => {
  const [a, b] = [await enter(), await enter()]
  expect(await a.next('welcome')).toMatchObject({ place: 'Toshkent' })
  await b.next('welcome')
  a.ws.send(JSON.stringify({ t: 'ping', at: 5 }))
  expect(await a.next('pong')).toMatchObject({ at: 5, online: 2 })
  a.ws.send(JSON.stringify({ t: 'open' }))
  const room = await a.next('room')
  if (room.t !== 'room') throw new Error()
  b.ws.send(JSON.stringify({ t: 'join', code: room.room.code }))
  expect(await b.next('room')).toMatchObject({ room: { members: [{ host: true }, { host: false }] } })
  const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json()
  expect(health).toEqual({ ok: true, online: 2, rooms: 1, checking: 0, store: 'disk', since: expect.stringMatching(/^20\d\d-\d\d-\d\dT/) })
  a.ws.close()
  await waitAway(b)
  b.ws.close()
})
const waitAway = async (b: Awaited<ReturnType<typeof enter>>) => {
  for (;;) {
    const m = await b.next('room')
    if (m.t === 'room' && m.room.members.some((p) => p.away)) return
  }
}

test('sayt: sarlavhalar, yoʻnaltirish, 404 va papkadan tashqariga chiqib boʻlmaydi', async () => {
  const get = (path: string, method = 'GET') => new Promise<{ status: number; headers: Record<string, unknown>; body: string }>((ok, no) => {
    // fetch yo'lni o'zi tozalab yuboradi, shuning uchun xom so'rov.
    request({ port, path, method }, (res) => {
      let body = ''
      res.on('data', (d) => (body += d)).on('end', () => ok({ status: res.statusCode!, headers: res.headers, body }))
    }).on('error', no).end()
  })
  expect(await get('/')).toMatchObject({ status: 200, body: 'bosh', headers: { 'x-sinov': 'ha' } })
  expect(await get('/uz')).toMatchObject({ status: 308, headers: { location: '/uz/' } })
  expect(await get('/nima')).toMatchObject({ status: 404, body: 'yoq' })
  expect((await get('/_headers')).status).toBe(404)
  for (const path of ['/../../package.json', '/%2e%2e/%2e%2e/package.json', '/..%5c..%5cpackage.json', '/%00']) expect((await get(path)).body, path).not.toMatch(/summit|workspaces/)
  expect((await get('/', 'POST')).status).toBe(405)
})
