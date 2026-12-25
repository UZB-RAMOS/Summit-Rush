import { createServer, connect, type AddressInfo, type Server, type Socket } from 'node:net'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import type { ApiReply } from '@sr/net'
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest'
import { startServer } from '../src/server.ts'
import { judge } from './fake.ts'

/** Haqiqiy Postgres (WASM) va haqiqiy ulanish. Oradagi eshik bazani "o'chirib-yoqadi". */
let db: PGlite
let socket: PGLiteSocketServer
let door: Server
let url = ''
let shut = false
const open = new Set<Socket>()
const DB = 54_991

beforeAll(async () => {
  db = await PGlite.create()
  socket = new PGLiteSocketServer({ db, port: DB, host: '127.0.0.1', maxConnections: 8 })
  await socket.start()
  door = createServer((from) => {
    if (shut) return void from.destroy()
    const to = connect(DB, '127.0.0.1')
    for (const s of [from, to]) { open.add(s); s.on('error', () => {}); s.on('close', () => { open.delete(s); from.destroy(); to.destroy() }) }
    from.pipe(to).pipe(from)
  })
  await new Promise<void>((ok) => door.listen(0, '127.0.0.1', ok))
  url = `postgres://postgres:postgres@127.0.0.1:${(door.address() as AddressInfo).port}/postgres`
})
afterAll(async () => { door.close(); await socket.stop(); await db.close() })
const cut = (on: boolean) => { shut = on; if (on) for (const s of open) s.destroy() }

type Running = Awaited<ReturnType<typeof startServer>>
const running = new Set<Running>()
const folder = () => mkdtempSync(join(tmpdir(), 'sr-vault-'))
async function start(data = folder(), database: string | undefined = url) {
  const server = await startServer({ port: 0, site: 'yoʻq', data, judge, maxBots: 0, proxied: false, host: '127.0.0.1', database })
  running.add(server)
  const at = `http://127.0.0.1:${(server.http.address() as AddressInfo).port}`
  let cookie = ''
  const ask = async (body: object, own = true): Promise<ApiReply> => {
    const res = await fetch(`${at}/api`, { method: 'POST', headers: { 'content-type': 'application/json', ...(own && cookie ? { cookie } : {}) }, body: JSON.stringify(body) })
    if (own) cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie
    return (await res.json()) as ApiReply
  }
  return { server, data, ask, health: async () => (await (await fetch(`${at}/health`)).json()) as { store: string }, as: (c: string) => { cookie = c }, cookie: () => cookie, stop: () => { running.delete(server); return server.close() } }
}
beforeEach(async () => { cut(false); await db.exec('drop table if exists files') })
afterEach(async () => { cut(false); for (const s of running) await s.close(); running.clear() })

const proof = (n: number) => String(n).repeat(64).slice(0, 64)
const id = (n: number) => String(n).repeat(16).slice(0, 16)
const save = (coins: number) => ({ save: JSON.stringify({ coins }) })
const join1 = { do: 'join', id: id(1), login: 'Ali_01', proof: proof(1), data: save(5) }
const enter1 = { do: 'enter', login: 'ali_01', proof: proof(1) }

test('server hamma faylini yoʻqotsa ham akkauntga boshqa qurilmadan parol bilan kiriladi', async () => {
  const a = await start()
  expect(await a.health()).toMatchObject({ store: 'db' })
  expect(await a.ask(join1)).toMatchObject({ ok: true })
  expect(await a.ask({ do: 'save', id: id(1), rev: 1, data: save(77), mark: id(9) })).toMatchObject({ ok: true, rev: 2 })
  await a.stop()
  const b = await start() // yangi, bo'sh papka: Render uxlab turgandan keyin shunday bo'ladi
  expect(await b.ask(enter1)).toMatchObject({ ok: true, account: { id: id(1), rev: 2, data: save(77) } })
  // Eski qurilmaning cookie'si ham ishlaydi: parol qayta so'ralmaydi.
  b.as(a.cookie())
  expect((await b.ask({ do: 'device' })).accounts).toHaveLength(1)
})

test('yangi nusxa ishga tushayotganda eskisida oʻynalgan yutuq yoʻqolmaydi', async () => {
  const old = await start()
  await old.ask(join1)
  const fresh = await start() // eskisi hali ishlab turibdi
  expect(await old.ask({ do: 'save', id: id(1), rev: 1, data: save(900), mark: id(9) })).toMatchObject({ rev: 2 })
  await expect.poll(async () => (await fresh.ask(enter1, false)).account?.rev).toBe(2)
  await old.ask({ do: 'join', id: id(2), login: 'vali', proof: proof(2), data: save(1) })
  await expect.poll(async () => (await fresh.ask({ do: 'enter', login: 'vali', proof: proof(2) }, false)).ok).toBe(true)
  await old.stop()
  await fresh.stop()
  expect(await (await start()).ask(enter1)).toMatchObject({ account: { rev: 2, data: save(900) } })
})

test('oʻchirilgan akkaunt bazada ham qolmaydi va qayta tirilmaydi', async () => {
  const a = await start()
  await a.ask(join1)
  const other = await start()
  expect(await a.ask({ do: 'erase', id: id(1), proof: proof(1) })).toEqual({ ok: true })
  await expect.poll(async () => (await other.ask(enter1, false)).ok).toBe(false)
  expect(existsSync(join(other.data, 'accounts', `${id(1)}.json`))).toBe(false)
  await a.stop()
  expect((await db.query<{ body: string | null }>('select body from files where name like $1', [`accounts/${id(1)}%`])).rows).toEqual([{ body: null }])
  const b = await start()
  expect(await b.ask({ do: 'back', id: id(1), login: 'Ali_01', salt: id(3), lock: proof(4), data: save(5), mark: '' })).toMatchObject({ why: 'stranger' })
})

test('baza uzilib qolsa oʻyin toʻxtamaydi, qaytgach yozilmagani yetib boradi', async () => {
  const a = await start()
  await a.ask(join1)
  await expect.poll(async () => (await db.query('select 1 from files where name like \'accounts/%\'')).rows.length).toBe(1)
  cut(true)
  expect(await a.ask({ do: 'save', id: id(1), rev: 1, data: save(500), mark: id(9) })).toMatchObject({ ok: true, rev: 2 })
  cut(false)
  await expect.poll(async () => (await db.query<{ body: string }>('select body from files where name like \'accounts/%\'')).rows[0]?.body, { timeout: 15_000, interval: 300 }).toContain('500')
})

test('baza umuman ochilmasa, server fayllar bilan ishlaydi', async () => {
  const a = await start(folder(), 'postgres://x:x@127.0.0.1:9/yoq')
  expect(await a.health()).toMatchObject({ store: 'disk' })
  expect(await a.ask(join1)).toMatchObject({ ok: true })
})

test('papkada bor akkauntlar baza birinchi marta ulanganda unga koʻchadi', async () => {
  const disk = await start(folder(), undefined)
  await disk.ask(join1)
  writeFileSync(join(disk.data, 'friends-A.json'), '[]')
  await disk.stop()
  const a = await start(disk.data)
  await a.stop()
  expect(await (await start()).ask(enter1)).toMatchObject({ ok: true })
  expect((await db.query('select name from files order by name')).rows).toEqual([{ name: `accounts/${id(1)}.json` }, { name: 'friends-A.json' }])
})

test('bazadagi begona nom faylga aylanmaydi', async () => {
  await (await start()).stop()
  for (const name of ['../tashqari.json', 'accounts/../../x.json', 'boshqa.txt', 'accounts/qwe.json']) await db.query('insert into files (name, body, seq, who) values ($1, $2, nextval(\'files_seq\'), $3)', [name, 'x', 'begona'])
  const a = await start()
  expect(readdirSync(a.data).sort()).toEqual(['accounts'])
  expect(readdirSync(join(a.data, 'accounts'))).toEqual([])
  expect(existsSync(join(a.data, '..', 'tashqari.json'))).toBe(false)
})

test('faylda buzuq yozuv boʻlsa, bazadagi nusxa oʻqiladi', async () => {
  const a = await start()
  await a.ask(join1)
  await a.stop()
  writeFileSync(join(a.data, 'accounts', `${id(1)}.json`), '{buzuq')
  const b = await start(a.data)
  expect(await b.ask(enter1)).toMatchObject({ ok: true })
  expect(readFileSync(join(a.data, 'accounts', `${id(1)}.json`), 'utf8')).toContain('Ali_01')
})
