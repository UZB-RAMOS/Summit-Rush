import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ApiReply } from '@sr/net'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Accounts } from '../../server/src/accounts.ts'
import type { Google } from '../../server/src/google.ts'
import { accounts, change, changePassword, create, enter, erase, google, known, leave } from '../src/account/accounts.ts'
import { googleId, googleUrl, returned, suggest } from '../src/account/google.ts'
import { currentOwner, peek, store, useOwner } from '../src/store.ts'

/** Haqiqiy server kodi; Google belgisining o'zi google.test.ts (server) da tekshirilgan, bu yerda belgi — odamning nomi. */
class Memory {
  private readonly all = new Map<string, string>()
  get length(): number { return this.all.size }
  key(i: number): string | null { return [...this.all.keys()][i] ?? null }
  getItem(k: string): string | null { return this.all.get(k) ?? null }
  setItem(k: string, v: string): void { this.all.set(k, String(v)) }
  removeItem(k: string): void { this.all.delete(k) }
}
const checker = { id: 'raqam', check: async (t: string) => (t.startsWith('odam') ? t : null), spend() {} } as unknown as Google
interface Device { local: Memory; session: Memory; cookie: string; owner: string }
const device = (): Device => ({ local: new Memory(), session: new Memory(), cookie: '', owner: '' })
let server: Accounts
let here: Device
let page: { protocol: string; origin: string; pathname: string; search: string; hash: string }
const fresh = () => { server = new Accounts(mkdtempSync(join(tmpdir(), 'sr-gg-')), () => 1.8e12, undefined, checker) }
function use(d: Device): void {
  if (here) here.owner = currentOwner()
  here = d
  useOwner(d.owner)
  vi.stubGlobal('localStorage', d.local)
  vi.stubGlobal('sessionStorage', d.session)
}
beforeEach(() => {
  fresh()
  page = { protocol: 'https:', origin: 'https://oyin.uz', pathname: '/game/', search: '', hash: '' }
  const top = { addEventListener() {}, setTimeout: () => 0, clearTimeout() {} } as Record<string, unknown>
  top.top = top
  vi.stubGlobal('window', top)
  vi.stubGlobal('location', page)
  vi.stubGlobal('history', { replaceState: (_: unknown, __: string, to: string) => { page.hash = to.includes('#') ? to.slice(to.indexOf('#')) : '' } })
  vi.stubGlobal('fetch', async (_: string, o: { body: string }) => {
    const reply = (await server.handle(JSON.parse(o.body), 'ip', here.cookie)) as ApiReply
    if (reply.device) here.cookie = reply.device
    return { json: async () => reply }
  })
  use(device())
})
afterEach(() => vi.unstubAllGlobals())
const back = (who = 'odam-1', to = '') => ({ token: who, nonce: 'a'.repeat(64), to })
const text = (coins: number) => JSON.stringify({ v: 2, coins, cars: {} })
const coins = () => (JSON.parse(peek(currentOwner(), 'save')!) as { coins: number }).coins

test('Google manzili: faqat openid soʻraladi, qaytish joyi oʻyinning oʻzi', async () => {
  expect(await googleId()).toBe('raqam')
  const url = new URL(googleUrl('raqam'))
  expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ client_id: 'raqam', response_type: 'id_token', scope: 'openid', redirect_uri: 'https://oyin.uz/game/', prompt: 'select_account' })
  expect(url.searchParams.get('nonce')).toMatch(/^[0-9a-f]{64}$/)
})

test('qaytgan havola: faqat shu qurilma boshlagan kirish qabul qilinadi va manzildan oʻchadi', () => {
  page.hash = '#dost=ABCDEF'
  const state = new URL(googleUrl('raqam', 'ffffffffffffffff')).searchParams.get('state')!
  page.hash = `#state=begona&id_token=odam-1`
  expect(returned()).toBe('failed')
  page.hash = `#state=${state}&id_token=odam-1&authuser=0`
  expect(returned()).toBe('failed') // bir marta xato bo'lsa, boshlangan kirish bekor bo'ladi
  page.hash = '#dost=ABCDEF'
  const next = new URL(googleUrl('raqam', 'ffffffffffffffff')).searchParams.get('state')!
  page.hash = `#state=${next}&id_token=odam-1`
  expect(returned()).toMatchObject({ token: 'odam-1', to: 'ffffffffffffffff', nonce: expect.stringMatching(/^[0-9a-f]{64}$/) })
  expect(page.hash).toBe('#dost=ABCDEF') // do'st havolasi yo'qolmaydi
  expect(returned()).toBeNull()
  page.hash = `#state=${new URL(googleUrl('raqam')).searchParams.get('state')}&error=access_denied`
  expect(returned()).toBe('failed')
})

test('kompyuterda ochilgan akkaunt telefonda Google bilan ochiladi', async () => {
  const pc = here
  store.set('save', text(700))
  expect(await google(back())).toEqual({ ok: false, why: 'fresh' })
  expect(await google(back(), 'Ali_01')).toEqual({ ok: true, login: 'Ali_01' })
  expect(coins()).toBe(700)
  expect(peek('', 'save')).toBeNull() // akkauntsiz yutuq akkauntga o'tdi
  expect(known(currentOwner())).toMatchObject({ google: true, bare: true })
  use(device())
  expect(await google(back())).toEqual({ ok: true, login: 'Ali_01' })
  expect(coins()).toBe(700)
  use(pc)
  expect(accounts()).toHaveLength(1)
})

test('parolli akkauntga ulanadi, parol ham ishlayveradi', async () => {
  store.set('save', text(40))
  await create('vali', 'parol-1')
  const id = currentOwner()
  expect(await google(back('odam-2', id))).toEqual({ ok: true, login: 'vali' })
  expect(known(id)).toMatchObject({ google: true })
  expect(known(id)!.bare).toBeUndefined()
  expect(known(id)!.lock).toMatch(/^[0-9a-f]{64}$/) // internet yo'qda ham parol bilan kiriladi
  use(device())
  expect(await google(back('odam-2'))).toEqual({ ok: true, login: 'vali' })
  use(device())
  expect(await enter('vali', 'parol-1')).toMatchObject({ ok: true })
})

test('band nom, notoʻgʻri nom va oʻtmagan belgi', async () => {
  await create('vali', 'parol-1')
  use(device())
  expect(await google(back('odam-3'), 'vali')).toEqual({ ok: false, why: 'taken' })
  expect(await google(back('odam-3'), 'a')).toEqual({ ok: false, why: 'login' })
  expect(await google(back('soxta'), 'yangi')).toEqual({ ok: false, why: 'google' })
  expect(accounts()).toHaveLength(0)
})

test('parolsiz akkaunt: parol qoʻyiladi, chiqib Google bilan qaytiladi, oʻchiriladi', async () => {
  await google(back(), 'gulnora')
  const id = currentOwner()
  expect(await changePassword(id, '', 'yangi-1')).toMatchObject({ ok: true })
  expect(known(id)!.bare).toBeUndefined()
  leave(id)
  expect(await google(back())).toMatchObject({ ok: true, login: 'gulnora' })
  use(device())
  expect(await enter('gulnora', 'yangi-1')).toMatchObject({ ok: true })
  use(device())
  await google(back('odam-9'), 'boshqa')
  expect(await erase(currentOwner(), '')).toMatchObject({ ok: true })
  expect(accounts()).toHaveLength(0)
})

test('server unutgan akkaunt Google bilan oʻz nomi va yutugʻi bilan qaytadi', async () => {
  store.set('save', text(900))
  await google(back(), 'Ali_01')
  const id = currentOwner()
  fresh()
  change(id, { state: 'stranger' })
  expect(await google(back('odam-1', id))).toEqual({ ok: true, login: 'Ali_01' })
  expect(currentOwner()).toBe(id)
  expect(coins()).toBe(900)
  expect(known(id)!.state).toBeUndefined()
  use(device())
  expect(await google(back())).toMatchObject({ ok: true, login: 'Ali_01' })
  expect(coins()).toBe(900)
})

test('taklif qilingan nom qoidaga mos', () => {
  for (let i = 0; i < 50; i++) expect(suggest()).toMatch(/^[A-Za-z0-9_]{3,16}$/)
})
