import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ApiReply } from '@sr/net'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Accounts } from '../../server/src/accounts.ts'
import { accounts, change, changePassword, create, deviceCode, enter, enterByCode, erase, known, leave, settle } from '../src/account/accounts.ts'
import { Sync } from '../src/account/sync.ts'
import type { Save } from '../src/save.ts'
import { currentOwner, peek, store, useOwner } from '../src/store.ts'

/** Server hamma akkauntni unutgan (Render bepul tarifida uxlab turgandan keyin shunday bo'ladi). Bu yerda haqiqiy server kodi ishlaydi. */
class Memory {
  private readonly all = new Map<string, string>()
  get length(): number { return this.all.size }
  key(i: number): string | null { return [...this.all.keys()][i] ?? null }
  getItem(k: string): string | null { return this.all.get(k) ?? null }
  setItem(k: string, v: string): void { this.all.set(k, String(v)) }
  removeItem(k: string): void { this.all.delete(k) }
}
interface Device { local: Memory; session: Memory; cookie: string; owner: string }
const device = (): Device => ({ local: new Memory(), session: new Memory(), cookie: '', owner: '' })

let server: Accounts
let here: Device
let asked: string[] = []
/** Javobi yo'lda yo'qoladigan so'rov. */
let lose = ''
const forget = () => { server = new Accounts(mkdtempSync(join(tmpdir(), 'sr-forget-')), () => 1.8e12) }
function use(d: Device): void {
  if (here) here.owner = currentOwner()
  here = d
  useOwner(d.owner)
  vi.stubGlobal('localStorage', d.local)
  vi.stubGlobal('sessionStorage', d.session)
}
beforeEach(() => {
  forget()
  asked = []
  lose = ''
  const page = { addEventListener() {}, setTimeout: () => 0, clearTimeout() {} } as Record<string, unknown>
  page.top = page
  vi.stubGlobal('window', page)
  vi.stubGlobal('document', { addEventListener() {}, hidden: false })
  vi.stubGlobal('location', { protocol: 'http:', origin: 'http://localhost:4321', pathname: '/game/' })
  vi.stubGlobal('fetch', async (_: string, o: { body: string }) => {
    const body = JSON.parse(o.body) as { do: string }
    asked.push(body.do)
    const reply = (await server.handle(body, 'ip', here.cookie)) as ApiReply
    if (reply.device) here.cookie = reply.device
    if (lose === body.do) { lose = ''; throw new Error('uzildi') }
    return { json: async () => reply }
  })
  use(device())
})
afterEach(() => vi.unstubAllGlobals())

const text = (coins: number, cars: Record<string, number[]> = {}) => JSON.stringify({ v: 2, coins, cars })
const coins = () => (JSON.parse(peek(currentOwner(), 'save')!) as { coins: number }).coins
const id = () => currentOwner()
const sync = () => new Sync(id(), { adopt() {} } as unknown as Save, () => {})
/** Sahifa ochilgandagidek: hamma yutuq yuboriladi. */
async function settled(): Promise<Sync> { const s = sync(); await s.push(); return s }
async function signUp(login: string, n: number, password = 'parol-1'): Promise<void> {
  store.set('save', text(n))
  expect(await create(login, password)).toMatchObject({ ok: true })
}
async function signIn(login: string, password = 'parol-1'): Promise<void> { expect(await enter(login, password)).toEqual({ ok: true, login }) }

test('server unutsa, akkaunt oʻzi tiklanadi: parol soʻralmaydi, boshqa qurilmadan ham kiriladi', async () => {
  await signUp('ali', 500)
  forget()
  store.set('save', text(650))
  expect((await settled()).state).toBe('saved')
  expect(known(id())!.state).toBeUndefined()
  // Keyingi yutuq ham odatdagidek saqlanadi.
  store.set('save', text(700))
  expect((await settled()).state).toBe('saved')
  use(device())
  await signIn('ali')
  expect(coins()).toBe(700)
})

test('akkauntdan chiqilgan, server esa unutgan: toʻgʻri parol bilan kiriladi, notoʻgʻrisi bilan yoʻq', async () => {
  await signUp('ali', 500)
  leave(id())
  forget()
  expect(await enter('ali', 'boshqa-1')).toEqual({ ok: false, why: 'wrong' })
  await signIn('ali')
  expect(coins()).toBe(500)
  use(device())
  await signIn('ali')
  expect(coins()).toBe(500)
})

test('eski yutuqli qurilma birinchi tiklasa ham, ikkinchisidagi yangi tanga va mashina yoʻqolmaydi', async () => {
  const [phone, laptop] = [here, device()]
  await signUp('ali', 100)
  use(laptop)
  await signIn('ali')
  store.set('save', text(9000, { nexia: [1, 0, 0, 0, 0] }))
  await settled()
  forget()
  use(phone) // telefon noutbukdagi yutuqni hali ko'rmagan
  await settled()
  use(laptop)
  expect((await settled()).state).toBe('stranger')
  await signIn('ali')
  expect(coins()).toBe(9000)
  expect(peek(id(), 'save')).toContain('nexia')
  await settled()
  use(phone)
  await settled()
  expect(coins()).toBe(9000)
})

test('parol boshqa qurilmada almashgan boʻlsa, eskisi oʻzicha tiklanmaydi va serverni qayta-qayta bezovta qilmaydi', async () => {
  const [phone, laptop] = [here, device()]
  await signUp('ali', 100)
  use(laptop)
  await signIn('ali')
  expect(await changePassword(id(), 'parol-1', 'parol-2')).toMatchObject({ ok: true })
  use(phone)
  asked = []
  const s = await settled()
  for (let i = 0; i < 3; i++) await s.push()
  expect(s.state).toBe('stranger')
  expect(asked.filter((x) => x === 'back')).toHaveLength(1)
  expect(await enter('ali', 'parol-1')).toEqual({ ok: false, why: 'wrong' })
  await signIn('ali', 'parol-2')
  expect((await settled()).state).toBe('saved')
})

test('server unutgan boʻlsa ham parol almashadi va akkaunt oʻchadi', async () => {
  await signUp('ali', 100)
  forget()
  expect(await changePassword(id(), 'parol-1', 'parol-2')).toMatchObject({ ok: true })
  forget()
  expect(await erase(id(), 'parol-1')).toEqual({ ok: false, why: 'wrong' })
  expect(await erase(id(), 'parol-2')).toMatchObject({ ok: true })
  expect(accounts()).toEqual([])
  expect(server.size).toBe(0)
})

test('server unutgan paytda loginni boshqa odam olgan: yutuq joyida, yangi login soʻraladi', async () => {
  await signUp('ali', 500)
  const mine = id()
  forget()
  const phone = here
  use(device())
  await signUp('ali', 1, 'begona-1')
  use(phone)
  expect((await settled()).state).toBe('taken')
  leave(mine)
  await signIn('ali')
  expect(id()).toBe(mine)
  expect(coins()).toBe(500)
  // Chiqib kirganda ham, hali sinxronlanmagan bo'lsa ham shunday.
  change(mine, { state: undefined })
  await signIn('ali')
  expect(known(mine)!.state).toBe('taken')
  expect(coins()).toBe(500)
})

test('tiklash javobi yoʻlda yoʻqolsa, tanga ikki marta qoʻshilmaydi, sarflangani ham qaytib kelmaydi', async () => {
  await signUp('ali', 100)
  store.set('save', text(120))
  await settled()
  forget()
  store.set('save', text(150))
  lose = 'back'
  expect((await settled()).state).toBe('waiting')
  store.set('save', text(20, { nexia: [0, 0, 0, 0, 0] }))
  expect((await settled()).state).toBe('saved')
  expect(coins()).toBe(20)
  use(device())
  await signIn('ali')
  expect(coins()).toBe(20)
  expect(peek(id(), 'save')).toContain('nexia')
})

test('avvalgi versiyada «parol almashgan» deb belgilangan akkaunt ham tiklanadi', async () => {
  await signUp('ali', 500)
  forget()
  change(id(), { state: 'stranger' })
  expect((await settled()).state).toBe('saved')
  expect(server.size).toBe(1)
})

test('qurilma parol izini bilmasa (xotira tozalangan), server unutgach parol bir marta soʻraladi', async () => {
  await signUp('ali', 500)
  const mine = id()
  change(mine, { lock: 'server' })
  forget()
  expect((await settled()).state).toBe('stranger')
  expect(asked).not.toContain('back')
  await signIn('ali')
  settle(mine)
  expect((await settled()).state).toBe('saved')
  use(device())
  await signIn('ali')
  expect(coins()).toBe(500)
})

test('bitta login va parol — bitta akkaunt: telefonda qolgan eski nusxa serverdagisiga qoʻshiladi', async () => {
  const [phone, laptop] = [here, device()]
  await signUp('ali', 500)
  const old = id()
  forget()
  use(laptop) // server unutgach, o'sha odam kompyuterda xuddi shu login va parol bilan qaytadan ochgan
  await signUp('ali', 1300)
  store.set('save', text(1300, { gentra: [0, 0, 0, 0, 0] }))
  await settled()
  const mine = id()
  use(phone)
  expect((await settled()).state).toBe('taken')
  await signIn('ali')
  expect(id()).toBe(mine)
  expect(coins()).toBe(1300)
  expect(accounts().map((a) => a.id)).toEqual([mine])
  expect(peek(old, 'save')).toBeNull()
  expect((await settled()).state).toBe('saved')
  // Teskarisi: eski nusxada ko'proq bo'lsa, u ham yo'qolmaydi.
  use(laptop)
  await settled()
  expect(peek(id(), 'save')).toContain('gentra')
})

test('yangi qurilmada «Yangi akkaunt»ga bor login va parol yozilsa, oʻsha akkaunt ochiladi', async () => {
  await signUp('ali', 900)
  use(device())
  store.set('save', text(50, { nexia: [0, 0, 0, 0, 0] })) // akkauntsiz yig'ilgani ham qo'shiladi
  expect(await create('ali', 'parol-1')).toEqual({ ok: true, login: 'ali' })
  expect(coins()).toBe(900)
  expect(peek(id(), 'save')).toContain('nexia')
  expect(server.size).toBe(1)
  use(device())
  store.set('save', text(50))
  expect(await create('ali', 'boshqa-1')).toEqual({ ok: false, why: 'taken' })
  expect(peek('', 'save')).toBe(text(50))
})

test('xato aniq aytiladi: bunday login yoʻq yoki parol notoʻgʻri', async () => {
  await signUp('ali', 1)
  use(device())
  expect(await enter('vali', 'parol-1')).toEqual({ ok: false, why: 'nobody' })
  expect(await enter('ali', 'parol-2')).toEqual({ ok: false, why: 'wrong' })
  expect(await enter('a li', 'parol-1')).toEqual({ ok: false, why: 'login' })
})

test('telefon klaviaturasi birinchi harfni kattalashtirsa yoki boʻshliq qoʻshsa ham kiriladi', async () => {
  await signUp('ali', 1)
  use(device())
  await signIn('ali', 'Parol-1 ')
  use(device())
  await signUp('vali', 1, 'Katta-1')
  use(device())
  await signIn('vali', 'katta-1')
})

test('kompyuterdagi kod telefonda parolsiz ochadi, telefondagi eski nusxa ham shunga qoʻshiladi', async () => {
  const [phone, laptop] = [here, device()]
  await signUp('ali', 2000)
  forget()
  use(laptop)
  await signUp('ali', 1300)
  const mine = id()
  const link = await deviceCode(mine)
  use(phone)
  expect(await enterByCode('ZZZZZZ')).toEqual({ ok: false, why: 'code' })
  expect(await enterByCode(link!.code)).toEqual({ ok: true, login: 'ali' })
  expect(id()).toBe(mine)
  expect(coins()).toBe(2000)
  expect((await settled()).state).toBe('saved')
  use(laptop)
  await settled()
  expect(coins()).toBe(2000)
  // Shu telefonda keyin parol bilan ham kiriladi.
  use(phone)
  leave(mine)
  await signIn('ali')
})
