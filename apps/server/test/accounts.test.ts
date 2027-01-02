import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ApiReply } from '@sr/net'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { Accounts, KEEP_DAYS } from '../src/accounts.ts'
import { sealOf } from '../src/seal.ts'
import { startServer } from '../src/server.ts'
import { judge } from './fake.ts'

const DAY = 86_400_000
const proof = (n: number) => String(n).repeat(64).slice(0, 64)
const id = (n: number) => String(n).repeat(16).slice(0, 16)
const DEV = 'a'.repeat(64)
let clock = 1.8e12
const make = (dir = mkdtempSync(join(tmpdir(), 'sr-acc-'))) => ({ dir, a: new Accounts(dir, () => clock) })
const save = (coins: number) => ({ save: JSON.stringify({ coins }) })

test('akkaunt ochiladi, boshqa qurilmadan parol bilan kiriladi, server qayta ishga tushsa ham turadi', async () => {
  const { dir, a } = make()
  expect(await a.handle({ do: 'join', id: id(1), login: 'Ali_01', proof: proof(1), data: save(5) }, 'ip', DEV)).toMatchObject({ ok: true, rev: 1 })
  const b = new Accounts(dir, () => clock)
  const got = await b.handle({ do: 'enter', login: 'ALI_01', proof: proof(1) }, 'ip2', '')
  expect(got).toMatchObject({ ok: true, account: { id: id(1), login: 'Ali_01', rev: 1, data: save(5) } })
  expect(got.device).toMatch(/^[0-9a-f]{64}$/)
  expect((await b.handle({ do: 'device' }, 'ip2', got.device!)).accounts).toHaveLength(1)
  // Faylda na iz, na qurilma kaliti ochiq turadi.
  const text = readdirSync(join(dir, 'accounts')).map((f) => readFileSync(join(dir, 'accounts', f), 'utf8')).join()
  for (const secret of [proof(1), DEV, got.device!]) expect(text).not.toContain(secret)
})

test('band login, notoʻgʻri parol va terib koʻrish', async () => {
  const { a } = make()
  await a.handle({ do: 'join', id: id(1), login: 'vali', proof: proof(1), data: {} }, 'ip', DEV)
  expect(await a.handle({ do: 'join', id: id(2), login: 'VALI', proof: proof(2), data: {} }, 'ip', '')).toMatchObject({ why: 'taken' })
  // Bunday login yo'qligi ochiq aytiladi: band-bo'shligini baribir akkaunt ochayotganda bilsa bo'ladi.
  expect(await a.handle({ do: 'enter', login: 'yoq_odam', proof: proof(2) }, 'ip', '')).toMatchObject({ why: 'nobody' })
  for (let i = 0; i < 24; i++) expect(await a.handle({ do: 'enter', login: 'vali', proof: proof(2) }, `ip${i}`, '')).toMatchObject({ why: 'wrong' })
  expect(await a.handle({ do: 'enter', login: 'vali', proof: proof(1) }, 'ipx', '')).toMatchObject({ why: 'busy' })
  expect(await a.handle({ do: 'enter', login: 'vali', proof: proof(1) }, 'ip', DEV)).toMatchObject({ ok: true })
  clock += 16 * 60_000
  expect(await a.handle({ do: 'enter', login: 'vali', proof: proof(1) }, 'ipx', '')).toMatchObject({ ok: true })
})

test('saqlash: raqam mos kelmasa ustidan yozilmaydi, begona qurilma tegolmaydi', async () => {
  const { a } = make()
  await a.handle({ do: 'join', id: id(1), login: 'gani', proof: proof(1), data: save(1) }, 'ip', DEV)
  expect(await a.handle({ do: 'save', id: id(1), rev: 1, data: save(2) }, 'ip', DEV)).toEqual({ ok: true, rev: 2, perks: {} })
  expect(await a.handle({ do: 'save', id: id(1), rev: 1, data: save(3) }, 'ip', DEV)).toMatchObject({ why: 'conflict', account: { rev: 2, data: save(2) } })
  expect(await a.handle({ do: 'save', id: id(1), rev: 2, data: {} }, 'ip', DEV)).toEqual({ ok: true, rev: 2, perks: {} })
  // Javobi yetib bormagan yuborish: belgisi bor, qayta ochish ham xato bermaydi.
  await a.handle({ do: 'save', id: id(1), rev: 2, data: save(4), mark: id(7) }, 'ip', DEV)
  expect(await a.handle({ do: 'save', id: id(1), rev: 2, data: save(5) }, 'ip', DEV)).toMatchObject({ why: 'conflict', account: { rev: 3, marks: [id(7)] } })
  expect(await a.handle({ do: 'join', id: id(1), login: 'gani', proof: proof(1), data: {} }, 'ip', DEV)).toMatchObject({ ok: true, rev: 3 })
  expect(await a.handle({ do: 'save', id: id(1), rev: 3, data: save(9) }, 'ip', 'b'.repeat(64))).toMatchObject({ why: 'stranger' })
  for (const data of [{ yomon: 'x' }, { save: '{' }, { save: 'x'.repeat(70_000) }, { 'ghost:seed:5': 'x' }, []]) expect(await a.handle({ do: 'save', id: id(1), rev: 3, data }, 'ip', DEV)).toMatchObject({ why: 'bad' })
})

test('parol almashsa boshqa qurilma chiqadi; oʻchirilsa fayl qolmaydi; ikki yil kirilmagani tozalanadi', async () => {
  const { dir, a } = make()
  await a.handle({ do: 'join', id: id(1), login: 'soli', proof: proof(1), data: {} }, 'ip', DEV)
  const other = (await a.handle({ do: 'enter', login: 'soli', proof: proof(1) }, 'ip', '')).device!
  expect(await a.handle({ do: 'pass', id: id(1), old: proof(3), proof: proof(2) }, 'ip', DEV)).toMatchObject({ why: 'wrong' })
  expect(await a.handle({ do: 'pass', id: id(1), old: proof(1), proof: proof(2) }, 'ip', DEV)).toEqual({ ok: true })
  expect((await a.handle({ do: 'device' }, 'ip', other)).accounts).toEqual([])
  expect(await a.handle({ do: 'enter', login: 'soli', proof: proof(1) }, 'ip', '')).toMatchObject({ why: 'wrong' })
  expect(await a.handle({ do: 'erase', id: id(1), proof: proof(2) }, 'ip', DEV)).toEqual({ ok: true })
  expect(readdirSync(join(dir, 'accounts'))).toEqual([])
  await a.handle({ do: 'join', id: id(2), login: 'eski', proof: proof(1), data: {} }, 'ip', DEV)
  clock += (KEEP_DAYS + 2) * DAY
  a.sweep()
  expect(a.size).toBe(0)
})

test('kompyuterdagi kod bilan telefonda parolsiz ochiladi: kod bir martalik, muddatli va faqat egasiga beriladi', async () => {
  const { a } = make()
  await a.handle({ do: 'join', id: id(1), login: 'ali', proof: proof(1), data: save(7) }, 'ip', DEV)
  expect(await a.handle({ do: 'link', id: id(1) }, 'ip', 'b'.repeat(64))).toMatchObject({ why: 'stranger' })
  const { code } = await a.handle({ do: 'link', id: id(1) }, 'ip', DEV)
  expect(code).toMatch(/^[2-9B-Z]{6}$/)
  expect(await a.handle({ do: 'code', code: 'AAAAAA' }, 'ip2', '')).toEqual({ ok: false, why: 'code' })
  const got = await a.handle({ do: 'code', code: code!.toLowerCase() }, 'ip2', '')
  expect(got).toMatchObject({ ok: true, account: { login: 'ali', data: save(7) } })
  expect(await a.handle({ do: 'save', id: id(1), rev: 1, data: save(8) }, 'ip2', got.device!)).toEqual({ ok: true, rev: 2, perks: {} })
  expect(await a.handle({ do: 'code', code }, 'ip3', '')).toMatchObject({ why: 'code' })
  // Yangi kod olinsa eskisi kuyadi, muddati o'tgani ham ishlamaydi.
  const [one, two] = [await a.handle({ do: 'link', id: id(1) }, 'ip', DEV), await a.handle({ do: 'link', id: id(1) }, 'ip', DEV)]
  expect(await a.handle({ do: 'code', code: one.code }, 'ip4', '')).toMatchObject({ why: 'code' })
  clock += 11 * 60_000
  expect(await a.handle({ do: 'code', code: two.code }, 'ip4', '')).toMatchObject({ why: 'code' })
  const last = await a.handle({ do: 'link', id: id(1) }, 'ip', DEV)
  await a.handle({ do: 'pass', id: id(1), old: proof(1), proof: proof(2) }, 'ip', DEV)
  expect(await a.handle({ do: 'code', code: last.code }, 'ip4', '')).toMatchObject({ why: 'code' })
})

test('onlayn uchun belgi: faqat oʻz qurilmasiga beriladi, login shundan topiladi, muddati bor', async () => {
  const { a } = make()
  await a.handle({ do: 'join', id: id(1), login: 'Ali_07', proof: proof(1), data: {} }, 'ip', DEV)
  expect(await a.handle({ do: 'ticket', id: id(1) }, 'ip', 'b'.repeat(64))).toMatchObject({ why: 'stranger' })
  const { ticket } = await a.handle({ do: 'ticket', id: id(1) }, 'ip', DEV)
  expect(ticket).toMatch(/^[0-9a-f]{32}$/)
  expect(a.loginOf(ticket!)).toBe('Ali_07')
  expect(a.loginOf('0'.repeat(32))).toBeNull()
  clock += 3 * 60_000
  expect(a.loginOf(ticket!)).toBeNull()
})

/** Qurilmada turadigan iz: parolniki emas, undan hisoblangani. */
const SALT = 'c'.repeat(16)
const lock = (p: string) => createHash('sha256').update(p + SALT).digest('hex')
const back = (n: number, login: string, p: string, data: unknown = {}) => ({ do: 'back', id: id(n), login, salt: SALT, lock: lock(p), data, mark: id(8) })

test('server unutgan akkaunt qurilmadagi nusxadan parolsiz tiklanadi, keyin parol bilan boshqa qurilmadan ham kiriladi', async () => {
  const { dir, a } = make()
  expect(await a.handle(back(1, 'Ali_01', proof(1), save(70)), 'ip', DEV)).toMatchObject({ ok: true, rev: 1 })
  expect(await a.handle({ do: 'save', id: id(1), rev: 1, data: save(80) }, 'ip', DEV)).toEqual({ ok: true, rev: 2, perks: {} })
  const b = new Accounts(dir, () => clock)
  expect(await b.handle({ do: 'enter', login: 'ali_01', proof: proof(2) }, 'ip', '')).toMatchObject({ why: 'wrong' })
  expect(await b.handle({ do: 'enter', login: 'ali_01', proof: proof(1) }, 'ip', '')).toMatchObject({ ok: true, account: { login: 'Ali_01', data: save(80), marks: [id(8)] } })
  // Qurilmadagi iz ham faylda ochiq turmaydi va parol o'rniga o'tmaydi.
  expect(readFileSync(join(dir, 'accounts', `${id(1)}.json`), 'utf8')).not.toContain(lock(proof(1)))
  expect(await b.handle({ do: 'enter', login: 'ali_01', proof: lock(proof(1)) }, 'ip', '')).toMatchObject({ why: 'wrong' })
  // Tiklangan akkauntning paroli almashadi.
  expect(await b.handle({ do: 'pass', id: id(1), old: proof(1), proof: proof(3) }, 'ip', DEV)).toEqual({ ok: true })
  expect(await b.handle({ do: 'enter', login: 'ali_01', proof: proof(3) }, 'ip', '')).toMatchObject({ ok: true })
  expect(await b.handle({ do: 'enter', login: 'ali_01', proof: proof(1) }, 'ip', '')).toMatchObject({ why: 'wrong' })
})

test('tiklash bor akkauntga tegmaydi: begona qurilma parolsiz kira olmaydi, band login berilmaydi', async () => {
  const { a } = make()
  await a.handle({ do: 'join', id: id(1), login: 'vali', proof: proof(1), data: save(5) }, 'ip', DEV)
  const other = 'b'.repeat(64)
  expect(await a.handle(back(1, 'vali', proof(1), save(9)), 'ip', other)).toEqual({ ok: false, why: 'stranger' })
  expect(await a.handle(back(2, 'VALI', proof(1), save(9)), 'ip', other)).toEqual({ ok: false, why: 'taken' })
  expect((await a.handle({ do: 'device' }, 'ip', DEV)).accounts).toMatchObject([{ rev: 1, data: save(5) }])
  for (const m of [{ salt: 'x' }, { lock: 'server' }, { login: 'a b' }, { id: '1' }, { data: { yomon: 'x' } }]) expect(await a.handle({ ...back(3, 'gani', proof(1)), ...m }, 'ip', other)).toMatchObject({ why: 'bad' })
})

test('oʻchirilgan akkauntni boshqa qurilma tiriltirib yubormaydi, server qayta yonsa ham', async () => {
  const { dir, a } = make()
  await a.handle({ do: 'join', id: id(1), login: 'soli', proof: proof(1), data: {} }, 'ip', DEV)
  await a.handle({ do: 'erase', id: id(1), proof: proof(1) }, 'ip', DEV)
  for (const s of [a, new Accounts(dir, () => clock)]) expect(await s.handle(back(1, 'soli', proof(1)), 'ip', DEV)).toEqual({ ok: false, why: 'stranger' })
  // Login esa bo'shaydi: yangi akkauntga olsa bo'ladi.
  expect(await a.handle({ do: 'join', id: id(2), login: 'soli', proof: proof(1), data: {} }, 'ip', DEV)).toMatchObject({ ok: true })
})

test('har ochilgan akkauntning oʻz belgisi bor: qurilma serverdagi nusxa oʻshami yoki qayta ochilganmi, shundan biladi', async () => {
  const [one, two] = [make().a, make().a]
  const first = await one.handle({ do: 'join', id: id(1), login: 'ali', proof: proof(1), data: {} }, 'ip', DEV)
  const again = await two.handle(back(1, 'ali', proof(1)), 'ip', DEV)
  expect(first.line).toMatch(/^[0-9a-f]{16}$/)
  expect(again.line).toMatch(/^[0-9a-f]{16}$/)
  expect(again.line).not.toBe(first.line)
  expect((await two.handle({ do: 'enter', login: 'ali', proof: proof(1) }, 'ip', '')).account!.line).toBe(again.line)
})

test('buzuq fayl chetga olinadi, qolgan akkauntlar ishlaydi', async () => {
  const { dir, a } = make()
  await a.handle({ do: 'join', id: id(1), login: 'butun', proof: proof(1), data: {} }, 'ip', DEV)
  writeFileSync(join(dir, 'accounts', `${id(2)}.json`), '{"id"')
  expect(new Accounts(dir, () => clock).size).toBe(1)
  expect(readdirSync(join(dir, 'accounts')).sort()).toEqual([`${id(1)}.json`, `${id(2)}.json.bad`])
})

let server: Awaited<ReturnType<typeof startServer>>
let place = ''
beforeAll(async () => {
  server = await startServer({ port: 0, site: 'yoq', data: mkdtempSync(join(tmpdir(), 'sr-data-')), judge, maxBots: 0, proxied: false, host: '127.0.0.1', also: ['https://nusxa.example'] })
  place = `http://127.0.0.1:${(server.http.address() as AddressInfo).port}`
})
afterAll(() => server.close())
const ask = async (body: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(`${place}/api`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })
  return { status: res.status, cookie: res.headers.get('set-cookie') ?? '', cors: res.headers.get('access-control-allow-origin'), reply: (await res.json()) as ApiReply }
}

test('HTTP: qurilma cookie bilan taniladi, begona sayt va buzuq soʻrov rad etiladi', async () => {
  const joined = await ask({ do: 'join', id: id(4), login: 'http_1', proof: proof(1), data: save(3) }, { origin: place })
  expect(joined).toMatchObject({ status: 200, reply: { ok: true, rev: 1 } })
  expect(joined.reply.device).toBeUndefined()
  expect(joined.cookie).toMatch(/HttpOnly; SameSite=Lax/)
  const cookie = joined.cookie.split(';')[0]
  expect((await ask({ do: 'device' }, { cookie })).reply.accounts).toMatchObject([{ login: 'http_1', data: save(3) }])
  expect((await ask({ do: 'device' })).reply.accounts).toEqual([])
  expect((await ask({ do: 'device' }, { cookie, origin: 'https://yomon.example' })).status).toBe(403)
  expect((await ask('{')).status).toBe(400)
  expect((await ask('x'.repeat(400_000))).status).toBe(400)
  expect((await ask({ do: 'enter', login: 'http_1', proof: proof(9) })).status).toBe(403)
  expect((await fetch(`${place}/api`)).status).toBe(405)
})

test('oʻyinning boshqa manzildagi nusxasi ham shu akkaunt bilan ishlaydi, faqat roʻyxatdagisi', async () => {
  const origin = 'https://nusxa.example'
  const joined = await ask({ do: 'join', id: id(6), login: 'nusxa_1', proof: proof(1), data: save(7) }, { origin })
  expect(joined).toMatchObject({ status: 200, cookie: '', cors: origin })
  expect((await ask({ do: 'device', device: joined.reply.device }, { origin })).reply.accounts).toMatchObject([{ login: 'nusxa_1', data: save(7) }])
  expect((await ask({ do: 'enter', login: 'nusxa_1', proof: proof(1) }, { origin: place })).reply.account).toMatchObject({ data: save(7) })
  expect((await ask({ do: 'device' }, { origin: 'https://nusxa.example.yomon.uz' })).status).toBe(403)
})

test('ilova: cookie oʻrniga kalit javobda keladi', async () => {
  const origin = 'https://localhost'
  const joined = await ask({ do: 'join', id: id(5), login: 'ilova_1', proof: proof(1), data: {} }, { origin })
  expect(joined).toMatchObject({ status: 200, cookie: '', cors: origin })
  expect((await ask({ do: 'device', device: joined.reply.device }, { origin })).reply.accounts).toHaveLength(1)
})

test('Premium: kodni faqat ega chiqaradi, kod bir marta va faqat shu mavsumga ishlaydi, qurilma uni oʻziga yozib ololmaydi', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sr-prem-'))
  let now = Date.UTC(2027, 0, 10)
  const open = () => new Accounts(dir, () => now, undefined, undefined, 'Ega')
  let a = open()
  const [one, two, boss] = ['1', '2', '3'].map((x) => x.repeat(64))
  await a.handle({ do: 'join', id: id(1), login: 'Bir', proof: proof(1), data: { save: JSON.stringify({ pass: [1], owner: true }) } }, 'a', one)
  await a.handle({ do: 'join', id: id(2), login: 'Ikki', proof: proof(2), data: {} }, 'b', two)
  await a.handle({ do: 'join', id: id(3), login: 'ega', proof: proof(3), data: {} }, 'c', boss)
  expect(await a.handle({ do: 'mint', id: id(1), count: 1 }, 'a', one)).toMatchObject({ ok: false, why: 'stranger' })
  expect(await a.handle({ do: 'mint', id: id(3), count: 1 }, 'a', one)).toMatchObject({ ok: false, why: 'stranger' })
  expect((await a.handle({ do: 'save', id: id(1), rev: 1, data: {}, mark: '' }, 'a', one)).perks).toEqual({})
  const made = await a.handle({ do: 'mint', id: id(3), count: 3 }, 'c', boss)
  expect(made).toMatchObject({ ok: true, made: 3, used: 0 })
  expect(made.codes![0]).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){2}$/)
  expect(readFileSync(join(dir, 'premium.json'), 'utf8')).not.toContain(made.codes![0].replaceAll('-', ''))
  a = open()
  const season = 2027 * 12
  expect(await a.handle({ do: 'redeem', id: id(1), code: made.codes![0].toLowerCase().replaceAll('-', ' ') }, 'a', one)).toMatchObject({ ok: true, perks: { pass: [season] } })
  expect(await a.handle({ do: 'redeem', id: id(2), code: made.codes![0] }, 'b', two)).toMatchObject({ ok: false, why: 'code' })
  // Oyi olingan bo'lsa ikkinchi kod kuyib ketmaydi.
  expect(await a.handle({ do: 'redeem', id: id(1), code: made.codes![1] }, 'a', one)).toMatchObject({ ok: false, why: 'taken' })
  now = Date.UTC(2027, 0, 28)
  expect(await a.handle({ do: 'redeem', id: id(1), code: made.codes![1] }, 'a', one)).toMatchObject({ ok: true, perks: { pass: [season, season + 1] } })
  expect((await a.handle({ do: 'enter', login: 'bir', proof: proof(1) }, 'z', '9'.repeat(64))).account).toMatchObject({ pass: [season, season + 1] })
  expect(await a.handle({ do: 'mint', id: id(3), count: 0 }, 'c', boss)).toMatchObject({ made: 3, used: 2, codes: [] })
  // Mashina kodi faqat o'sha mashinani ochadi, bori ustiga ikkinchisi kuyib ketmaydi.
  expect(await a.handle({ do: 'mint', id: id(3), count: 1, car: 'nexia' }, 'c', boss)).toMatchObject({ ok: false, why: 'bad' })
  expect(await a.handle({ do: 'mint', id: id(1), count: 1, car: 'tovron' }, 'a', one)).toMatchObject({ ok: false, why: 'stranger' })
  const cars = (await a.handle({ do: 'mint', id: id(3), count: 2, car: 'tovron' }, 'c', boss)).codes!
  a = open()
  expect(await a.handle({ do: 'redeem', id: id(1), code: cars[0] }, 'a', one)).toMatchObject({ ok: true, car: 'tovron', perks: { pass: [season, season + 1], cars: ['tovron'] } })
  expect(await a.handle({ do: 'redeem', id: id(1), code: cars[1] }, 'a', one)).toMatchObject({ ok: false, why: 'taken' })
  expect(await a.handle({ do: 'redeem', id: id(2), code: cars[0] }, 'b', two)).toMatchObject({ ok: false, why: 'code' })
  expect((await a.handle({ do: 'redeem', id: id(2), code: cars[1] }, 'b', two)).perks).toEqual({ cars: ['tovron'] })
  expect((await a.handle({ do: 'enter', login: 'bir', proof: proof(1) }, 'z', '8'.repeat(64))).account).toMatchObject({ cars: ['tovron'] })
  // Terib ko'rish to'xtatiladi.
  let last
  for (let i = 0; i < 12; i++) last = await a.handle({ do: 'redeem', id: id(2), code: 'AAAABBBBCCCC' }, 'q', two)
  expect(last).toMatchObject({ why: 'busy' })
})

test('Doimiy parol: har akkauntga va keyingi oyda ham Premium ochadi, notoʻgʻrisi yoʻq, faylda ochiq turmaydi', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sr-parol-'))
  let now = Date.UTC(2027, 0, 10)
  const a = new Accounts(dir, () => now, undefined, undefined, '', { salt: 'ab', lock: await sealOf('SinovUchunUzunParol77', 'ab') })
  const [one, two] = ['1', '2'].map((x) => x.repeat(64))
  await a.handle({ do: 'join', id: id(1), login: 'Bir', proof: proof(1), data: {} }, 'a', one)
  await a.handle({ do: 'join', id: id(2), login: 'Ikki', proof: proof(2), data: {} }, 'b', two)
  const season = 2027 * 12
  const say = (n: number, code: string) => a.handle({ do: 'redeem', id: id(n), code }, `ip${n}`, n === 1 ? one : two)
  expect(await say(1, 'SinovUchunUzunParol78')).toMatchObject({ ok: false, why: 'code' })
  expect(await say(1, 'SinovUchunUzunParol77')).toMatchObject({ ok: true, perks: { pass: [season] } })
  expect(await say(1, 'SinovUchunUzunParol77')).toMatchObject({ ok: false, why: 'taken' })
  expect(await say(2, 'sinovuchunuzunparol77')).toMatchObject({ ok: true, perks: { pass: [season] } })
  now = Date.UTC(2027, 1, 10)
  expect(await say(1, 'SinovUchunUzunParol77')).toMatchObject({ ok: true, perks: { pass: [season, season + 1] } })
  expect(readdirSync(dir)).not.toContain('premium.json')
})
