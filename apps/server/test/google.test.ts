import { createHash, generateKeyPairSync, sign, type KeyObject } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { Accounts } from '../src/accounts.ts'
import { Google } from '../src/google.ts'

/** Google o'rnida o'z kalitimiz: imzo va hamma shartlar haqiqiysidek tekshiriladi. */
const ID = 'sinov-123.apps.googleusercontent.com'
const [ours, theirs] = [0, 1].map(() => generateKeyPairSync('rsa', { modulusLength: 2048 }))
let certs: Server
let url = ''
let asked = 0
let down = false
beforeAll(async () => {
  certs = createServer((_, res) => {
    asked++
    if (down) return void res.writeHead(500).end()
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=20000' }).end(JSON.stringify({ keys: [{ ...ours.publicKey.export({ format: 'jwk' }), kid: 'bir', alg: 'RS256', use: 'sig' }] }))
  })
  await new Promise<void>((ok) => certs.listen(0, '127.0.0.1', ok))
  url = `http://127.0.0.1:${(certs.address() as AddressInfo).port}/`
})
afterAll(() => void certs.close())

const NOW = 1.8e12
const NONCE = 'c'.repeat(64)
const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url')
function token(claims: object = {}, head: object = {}, key: KeyObject = ours.privateKey): string {
  const at = Math.floor(NOW / 1000)
  const text = `${b64({ alg: 'RS256', kid: 'bir', typ: 'JWT', ...head })}.${b64({ iss: 'https://accounts.google.com', aud: ID, sub: '1001', iat: at - 5, exp: at + 3595, nonce: createHash('sha256').update(NONCE).digest('hex'), ...claims })}`
  return `${text}.${sign('RSA-SHA256', Buffer.from(text), key).toString('base64url')}`
}
let clock = NOW
beforeEach(() => { clock = NOW; down = false })
const google = () => new Google(ID, () => clock, url)
const make = (g: Google | undefined = google(), dir = mkdtempSync(join(tmpdir(), 'sr-goo-'))) => ({ dir, a: new Accounts(dir, () => clock, undefined, g) })
const DEV = 'a'.repeat(64)
const DEV2 = 'b'.repeat(64)
const id = (n: number) => String(n).repeat(16).slice(0, 16)
const proof = (n: number) => String(n).repeat(64).slice(0, 64)
const save = (coins: number) => ({ save: JSON.stringify({ coins }) })
const ask = (more: object = {}, t = token()) => ({ do: 'google', token: t, nonce: NONCE, ...more })

test('haqiqiy belgi qabul qilinadi, kalitlar bir marta olinadi', async () => {
  const g = google()
  asked = 0
  const who = await g.check(token(), NONCE)
  expect(who).toMatch(/^[0-9a-f]{64}$/)
  expect(who).not.toContain('1001')
  expect(await g.check(token({ iss: 'accounts.google.com' }), NONCE)).toBe(who)
  expect(await g.check(token({ sub: '1002' }), NONCE)).not.toBe(who)
  expect(asked).toBe(1)
})

test('soxta, begona, eskirgan yoki buzilgan belgi rad etiladi', async () => {
  const g = google()
  const at = NOW / 1000
  const [head, body, mark] = token().split('.')
  const bad: Record<string, string> = {
    'boshqa kalit bilan imzolangan': token({}, {}, theirs.privateKey),
    'boshqa ilova uchun berilgan': token({ aud: 'begona.apps.googleusercontent.com' }),
    'boshqa joy bergan': token({ iss: 'https://yomon.example' }),
    'muddati tugagan': token({ iat: at - 4000, exp: at - 1 }),
    'kelajakda berilgan': token({ iat: at + 600, exp: at + 4000 }),
    'belgisi boshqa': token({ nonce: 'boshqa' }),
    'egasi yoʻq': token({ sub: '' }),
    'imzosiz': `${b64({ alg: 'none' })}.${body}.`,
    'HS256': token({}, { alg: 'HS256' }),
    'nomaʼlum kalit': token({}, { kid: 'ikki' }),
    'ichi almashtirilgan': `${head}.${b64({ ...JSON.parse(Buffer.from(body, 'base64url').toString()), sub: '7' })}.${mark}`,
    'matn emas': 'salom',
  }
  for (const [why, t] of Object.entries(bad)) expect(await g.check(t, NONCE), why).toBeNull()
  expect(await g.check(token(), 'd'.repeat(64))).toBeNull()
})

test('birinchi kirishda nom soʻraladi, keyin istalgan qurilmadan ochiladi', async () => {
  const { a, dir } = make()
  expect(await a.handle({ do: 'hello' }, 'ip', '')).toEqual({ ok: true, google: ID })
  expect(await a.handle(ask(), 'ip', DEV)).toEqual({ ok: false, why: 'fresh' })
  expect(await a.handle(ask({ make: { id: id(1), login: 'x', data: {} } }), 'ip', DEV)).toMatchObject({ why: 'bad' })
  expect(await a.handle(ask({ make: { id: id(1), login: 'Ali_01', data: save(50) } }), 'ip', DEV)).toMatchObject({ ok: true, rev: 1 })
  // O'sha belgi ikkinchi marta ishlamaydi: birov ushlab qolgan bo'lsa ham foydasi yo'q.
  expect(await a.handle(ask(), 'ip2', DEV2)).toEqual({ ok: false, why: 'google' })
  const nonce = 'e'.repeat(64)
  const again = token({ nonce: createHash('sha256').update(nonce).digest('hex') })
  expect(await a.handle({ do: 'google', token: again, nonce }, 'ip2', DEV2)).toMatchObject({ ok: true, account: { id: id(1), login: 'Ali_01', google: true, bare: true, data: save(50) } })
  const text = readdirSync(join(dir, 'accounts')).map((f) => readFileSync(join(dir, 'accounts', f), 'utf8')).join()
  expect(text).not.toContain('1001')
  // Server qayta ishga tushsa ham taniydi.
  const n2 = 'f'.repeat(64)
  const b = make(google(), dir).a
  expect(await b.handle({ do: 'google', token: token({ nonce: createHash('sha256').update(n2).digest('hex') }), nonce: n2 }, 'ip', DEV2)).toMatchObject({ ok: true, account: { login: 'Ali_01' } })
})

test('band nom olinmaydi, parolli akkauntga Google ulanadi', async () => {
  const { a } = make()
  await a.handle({ do: 'join', id: id(1), login: 'vali', proof: proof(1), data: save(9) }, 'ip', DEV)
  expect(await a.handle(ask({ make: { id: id(2), login: 'VALI', data: {} } }), 'ip', DEV2)).toEqual({ ok: false, why: 'taken' })
  // Begona qurilma birovning akkauntiga o'z Google'ini ulay olmaydi.
  expect(await a.handle(ask({ to: id(1) }), 'ip', DEV2)).toEqual({ ok: false, why: 'fresh' })
  expect(await a.handle(ask({ to: id(1) }), 'ip', DEV)).toMatchObject({ ok: true, account: { id: id(1), google: true, data: save(9) } })
  const nonce = 'e'.repeat(64)
  const reply = await a.handle({ do: 'google', token: token({ nonce: createHash('sha256').update(nonce).digest('hex') }), nonce }, 'ip', DEV2)
  expect(reply).toMatchObject({ ok: true, account: { id: id(1) } })
  expect(reply.account?.bare).toBeUndefined()
  // Parol ham avvalgidek ishlaydi.
  expect(await a.handle({ do: 'enter', login: 'vali', proof: proof(1) }, 'ip', '')).toMatchObject({ ok: true })
})

test('parolsiz akkaunt: parol terib kirib boʻlmaydi, parol qoʻyiladi, oʻchiriladi', async () => {
  const { a } = make()
  await a.handle(ask({ make: { id: id(1), login: 'gulnora', data: {} } }), 'ip', DEV)
  for (const p of [proof(1), '0'.repeat(64)]) expect(await a.handle({ do: 'enter', login: 'gulnora', proof: p }, 'ip', '')).toMatchObject({ why: 'wrong' })
  expect(await a.handle({ do: 'pass', id: id(1), old: '', proof: proof(3) }, 'ip', DEV2)).toMatchObject({ why: 'stranger' })
  expect(await a.handle({ do: 'pass', id: id(1), old: '', proof: proof(3) }, 'ip', DEV)).toMatchObject({ ok: true })
  expect(await a.handle({ do: 'enter', login: 'gulnora', proof: proof(3) }, 'ip', '')).toMatchObject({ ok: true, account: { google: true } })
  // Parol qo'yilgach, usiz na almashadi, na o'chadi.
  expect(await a.handle({ do: 'erase', id: id(1), proof: '' }, 'ip', DEV)).toMatchObject({ why: 'bad' })
  const other = make().a
  await other.handle(ask({ make: { id: id(1), login: 'gulnora', data: {} } }), 'ip', DEV)
  expect(await other.handle({ do: 'erase', id: id(1), proof: '' }, 'ip', DEV)).toEqual({ ok: true })
  const nonce = 'e'.repeat(64)
  expect(await other.handle({ do: 'google', token: token({ nonce: createHash('sha256').update(nonce).digest('hex') }), nonce }, 'ip', DEV)).toEqual({ ok: false, why: 'fresh' })
})

test('Google sozlanmagan yoki javob bermayotgan server', async () => {
  const none = new Accounts(mkdtempSync(join(tmpdir(), 'sr-goo-')), () => clock)
  expect(await none.handle({ do: 'hello' }, 'ip', '')).toEqual({ ok: true })
  expect(await none.handle(ask(), 'ip', '')).toMatchObject({ why: 'google' })
  down = true
  const { a } = make()
  expect(await a.handle(ask(), 'ip', '')).toMatchObject({ why: 'google' })
  down = false
  expect(await a.handle(ask(), 'ip', '')).toMatchObject({ why: 'fresh' }) // keyingi urinish ishlaydi
})
