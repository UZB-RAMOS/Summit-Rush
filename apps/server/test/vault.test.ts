import { createServer, connect, type AddressInfo, type Server, type Socket } from 'node:net'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import type { ApiReply } from '@sr/net'
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest'
import { address, bases } from '../src/move.ts'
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
async function start(data = folder(), database: string | undefined = url, previous?: string) {
  const server = await startServer({ port: 0, site: 'yoʻq', data, judge, maxBots: 0, proxied: false, host: '127.0.0.1', database, previous })
  running.add(server)
  const at = `http://127.0.0.1:${(server.http.address() as AddressInfo).port}`
  let cookie = ''
  const ask = async (body: object, own = true): Promise<ApiReply> => {
    const res = await fetch(`${at}/api`, { method: 'POST', headers: { 'content-type': 'application/json', ...(own && cookie ? { cookie } : {}) }, body: JSON.stringify(body) })
    if (own) cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie
    return (await res.json()) as ApiReply
  }
  return { server, data, ask, health: async () => (await (await fetch(`${at}/health`)).json()) as { store: string; base?: string }, as: (c: string) => { cookie = c }, cookie: () => cookie, stop: () => { running.delete(server); return server.close() } }
}
beforeEach(async () => { cut(false); await db.exec('drop table if exists files; drop table if exists moved') })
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

/** Ikkinchi, yangi baza: akkauntlar bir xizmatdan boshqasiga ko'chganda. */
async function second() {
  const other = await PGlite.create()
  const plug = new PGLiteSocketServer({ db: other, port: DB + 1, host: '127.0.0.1', maxConnections: 8 })
  await plug.start()
  return {
    db: other, url: `postgres://postgres:postgres@127.0.0.1:${DB + 1}/postgres`,
    names: async () => (await other.query<{ name: string }>('select name from files where body is not null order by name')).rows.map((r) => r.name),
    async [Symbol.asyncDispose]() { for (const s of running) await s.close(); running.clear(); await plug.stop(); await other.close() },
  }
}
const nowhere = 'postgres://x:x@127.0.0.1:9/yoq'

test('yangi baza ulansa, akkauntlar eskisidan oʻzi koʻchadi', async () => {
  await using to = await second()
  const a = await start()
  await a.ask(join1)
  await a.ask({ do: 'save', id: id(1), rev: 1, data: save(77), mark: id(9) })
  await a.stop()
  const b = await start(folder(), to.url, url)
  expect(await b.health()).toMatchObject({ store: 'db', base: 'new' })
  expect(await b.ask(enter1)).toMatchObject({ ok: true, account: { rev: 2, data: save(77) } })
  await b.stop()
  cut(true) // eski baza butunlay o'chdi
  const c = await start(folder(), to.url, url)
  expect(await c.ask(enter1)).toMatchObject({ ok: true, account: { rev: 2, data: save(77) } })
})

test('koʻchish paytida eski nusxada yozilgani ham yangi bazaga yetadi, yangisida yozilgani ustidan tushmaydi', async () => {
  await using to = await second()
  const old = await start()
  await old.ask(join1)
  await old.ask({ do: 'join', id: id(2), login: 'vali', proof: proof(2), data: save(1) })
  const fresh = await start(folder(), to.url, url) // eskisi hali ishlab turibdi
  expect(await fresh.ask({ do: 'save', id: id(2), rev: 1, data: save(300), mark: id(8) }, false)).toMatchObject({ ok: false })
  await fresh.ask({ do: 'enter', login: 'vali', proof: proof(2) })
  expect(await fresh.ask({ do: 'save', id: id(2), rev: 1, data: save(300), mark: id(8) })).toMatchObject({ rev: 2 })
  await old.ask({ do: 'enter', login: 'ali_01', proof: proof(1) })
  expect(await old.ask({ do: 'save', id: id(1), rev: 1, data: save(900), mark: id(9) })).toMatchObject({ rev: 2 })
  await old.ask({ do: 'enter', login: 'vali', proof: proof(2) })
  await old.ask({ do: 'save', id: id(2), rev: 1, data: save(4), mark: id(7) })
  await expect.poll(async () => (await fresh.ask(enter1, false)).account?.rev, { timeout: 10_000, interval: 300 }).toBe(2)
  expect(await fresh.ask({ do: 'enter', login: 'vali', proof: proof(2) }, false)).toMatchObject({ account: { rev: 2, data: save(300) } })
})

test('yangi baza manzili xato boʻlsa, hali koʻchmagan server eskisida ishlayveradi', async () => {
  const a = await start()
  await a.ask(join1)
  await a.stop()
  const b = await start(folder(), nowhere, url)
  expect(await b.health()).toMatchObject({ store: 'db', base: 'old' })
  expect(await b.ask(enter1)).toMatchObject({ ok: true })
}, 20_000)

test('koʻchib boʻlgandan keyin eskirgan bazaga qaytilmaydi', async () => {
  await using to = await second()
  const a = await start()
  await a.ask(join1)
  await a.stop()
  await (await start(folder(), to.url, url)).stop()
  const c = await start(folder(), nowhere, url)
  expect(await c.health()).toMatchObject({ store: 'disk' })
}, 20_000)

test('yangi bazada oʻchirilgan akkaunt eskisidan qayta kelmaydi', async () => {
  await using to = await second()
  const a = await start()
  await a.ask(join1)
  await a.stop()
  const b = await start(folder(), to.url, url)
  await b.ask(enter1)
  expect(await b.ask({ do: 'erase', id: id(1), proof: proof(1) })).toEqual({ ok: true })
  await b.stop()
  await to.db.query('delete from files where body is null') // 3 kundan keyin o'rni ham tozalanadi
  const c = await start(folder(), to.url, url)
  expect(await c.ask(enter1)).toMatchObject({ ok: false })
  expect(await to.names()).not.toContain(`accounts/${id(1)}.json`)
})

test('Neon sahifasidan har xil nusxalangan manzil tushuniladi', () => {
  const plain = 'postgresql://ega:sir@ep-x-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require'
  for (const text of [plain, ` ${plain}\n`, `psql '${plain}'`, `"${plain}"`, `DATABASE_URL=${plain}`]) expect(address(text)).toBe(plain)
  expect(address('ep-x.neon.tech')).toBeUndefined()
  expect(address(undefined)).toBeUndefined()
})

test('boshqa nusxa saqlagan yangiroq yutuq ustidan eskisi yozilmaydi', async () => {
  const a = await start()
  await a.ask(join1)
  const name = `accounts/${id(1)}.json`
  const rev = async () => (await db.query<{ rev: number }>('select (body::json->>\'rev\')::int as rev from files where name = $1', [name])).rows[0]?.rev
  await expect.poll(rev).toBe(1)
  // Boshqa nusxa hozirgina yozdi, bu server hali bilmaydi (seq = 0: yangilik bo'lib ko'rinmaydi).
  await db.query('update files set body = replace(body, \'"rev":1,\', \'"rev":9,\'), who = \'boshqa\', seq = 0 where name = $1', [name])
  expect(await rev()).toBe(9)
  await a.ask(enter1, false) // yangi qurilma: akkaunt fayli qayta yoziladi
  await a.stop()
  expect(await rev()).toBe(9)
})

test('server NEON_URL holatini maxfiy qatorsiz aytadi', async () => {
  const neon = 'postgresql://ega:sir@ep-x.neon.tech/neondb', render = 'postgresql://ega:sir@dpg-x/baza'
  expect(bases({ DATABASE_URL: render })).toEqual({ database: render, neon: 'missing' })
  expect(bases({ DATABASE_URL: render, NEON_URL: '****' })).toEqual({ database: render, neon: 'bad' })
  expect(bases({ DATABASE_URL: render, 'neon_url ': neon })).toEqual({ database: neon, previous: render, neon: 'set' })
  // Nomi butunlay boshqacha yozilgan bo'lsa ham Neon qatori qiymatidan taniladi; qiymati chala bo'lsa, nomidan
  for (const name of ['NEON', 'Neon URL', 'DATABASE_URL_2']) expect(bases({ DATABASE_URL: render, [name]: neon })).toEqual({ database: neon, previous: render, neon: 'set' })
  expect(bases({ DATABASE_URL: render, NEON_DB: '****' })).toEqual({ database: render, neon: 'bad' })
  expect(bases({ DATABASE_URL: neon })).toEqual({ database: neon, neon: 'direct' })
  expect(bases({})).toEqual({})
  const server = await startServer({ port: 0, site: 'yoʻq', data: folder(), judge, maxBots: 0, proxied: false, host: '127.0.0.1', neon: 'missing' })
  running.add(server)
  expect(await (await fetch(`http://127.0.0.1:${(server.http.address() as AddressInfo).port}/health`)).json()).toMatchObject({ neon: 'missing' })
})
