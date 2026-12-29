import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROUTES } from '@sr/content'
import { CODE_LETTERS, MAX_FRIENDS, type Friend, type Pals } from '@sr/net'
import { expect, test } from 'vitest'
import { FORGET_DAYS, Friends, MAX_ASKS } from '../src/friends.ts'
import { LEAD_MS } from '../src/room.ts'
import { Fake, run, START, world } from './fake.ts'

const key = (n: number) => n.toString(16).padStart(32, '0')
const DAY = 86_400_000
/** Do'stlar bo'limini yoqqan o'yinchi. */
async function player(w: ReturnType<typeof world>, n: number): Promise<Fake> {
  const f = new Fake(w.hub, [n % 20, n % 20, 100 + n])
  f.say({ t: 'me', key: key(n) })
  await w.pass(600)
  return f
}
const pals = (f: Fake): Pals => f.last('pals')!.pals!
const friend = (f: Fake, i = 0): Friend => pals(f).list[i]
async function pair(w: ReturnType<typeof world>): Promise<[Fake, Fake]> {
  const [a, b] = [await player(w, 1), await player(w, 2)]
  a.say({ t: 'ask', code: pals(b).code })
  b.say({ t: 'answer', code: pals(a).code, yes: true })
  await w.pass(600)
  return [a, b]
}

test('kod bilan taklif, qabul qilingach ikkalasi ham doʻst', async () => {
  const w = world()
  const [a, b] = [await player(w, 1), await player(w, 2)]
  expect(pals(a).code).toMatch(new RegExp(`^[${CODE_LETTERS}]{6}$`))
  expect(pals(a).code).not.toBe(pals(b).code)
  const [ca, cb] = [pals(a).code, pals(b).code]
  a.say({ t: 'ask', code: ` ${cb.slice(0, 3).toLowerCase()}-${cb.slice(3)}` }) // qo'lda yozilgandek
  await w.pass(600)
  expect(a.last('asked')).toMatchObject({ name: [2, 2, 102], friend: false })
  expect(pals(b).asks).toEqual([{ code: ca, name: [1, 1, 101] }])
  expect(pals(a).sent).toEqual([{ code: cb, name: [2, 2, 102] }])
  expect(pals(a).list).toEqual([])
  b.say({ t: 'answer', code: ca, yes: true })
  await w.pass(600)
  expect(friend(a)).toMatchObject({ code: cb, state: 'menu', ago: 0, score: [0, 0], free: false })
  expect(friend(b)).toMatchObject({ code: ca, state: 'menu' })
  expect([pals(a).sent, pals(b).asks]).toEqual([[], []])
})

test('ikkisi bir-birini taklif qilsa, javob kutilmaydi; oʻzini va yoʻq kodni qoʻshib boʻlmaydi', async () => {
  const w = world()
  const [a, b] = [await player(w, 1), await player(w, 2)]
  a.say({ t: 'ask', code: pals(b).code })
  b.say({ t: 'ask', code: pals(a).code })
  await w.pass(600)
  expect(b.last('asked')).toMatchObject({ friend: true })
  expect(friend(a).code).toBe(pals(b).code)
  a.say({ t: 'ask', code: pals(a).code })
  expect(a.last('no')).toEqual({ t: 'no', why: 'self' })
  a.say({ t: 'ask', code: 'ZZZZZZ' })
  expect(a.last('no')).toEqual({ t: 'no', why: 'no-pal' })
})

test('rad etilgan odam buni bilmaydi va qayta soʻrasa ham koʻrinmaydi', async () => {
  const w = world()
  const [a, b] = [await player(w, 1), await player(w, 2)]
  const [ca, cb] = [pals(a).code, pals(b).code]
  a.say({ t: 'ask', code: cb })
  b.say({ t: 'answer', code: ca, yes: false })
  await w.pass(600)
  expect(pals(b).asks).toEqual([])
  expect(pals(a).sent).toHaveLength(1)
  a.say({ t: 'unfriend', code: cb }) // so'rovni qaytarib olib, yana yuboradi
  a.say({ t: 'ask', code: cb })
  await w.pass(600)
  expect(pals(b).asks).toEqual([])
  // Rad etgan odam fikridan qaytsa, o'zi taklif qiladi.
  b.say({ t: 'ask', code: ca })
  a.say({ t: 'answer', code: cb, yes: true })
  await w.pass(600)
  expect(pals(b).list).toHaveLength(1)
})

test('chaqiruv: xona oʻzi ochiladi, doʻst bitta bosishda kiradi', async () => {
  const w = world()
  const [a, b] = await pair(w)
  a.say({ t: 'invite', code: pals(b).code })
  const { room } = a.last('room')!
  expect(room.open).toBe(false)
  expect(b.last('invited')).toEqual({ t: 'invited', code: pals(a).code, name: [1, 1, 101], room: room.code })
  expect(a.last('invitation')).toEqual({ t: 'invitation', code: pals(b).code })
  a.say({ t: 'invite', code: pals(b).code }) // ketma-ket bosib bezovta qilib bo'lmaydi
  expect(b.got.filter((m) => m.t === 'invited')).toHaveLength(1)
  await w.pass(600)
  expect(friend(b)).toMatchObject({ state: 'room', free: true })
  b.say({ t: 'follow', code: pals(a).code })
  await w.pass(600)
  expect(a.last('room')!.room.members.map((m) => [m.id, m.pal])).toEqual([[friend(b).id, true], [friend(a).id, true]])
})

test('begona chaqira olmaydi, xonasiga ham kira olmaydi', async () => {
  const w = world()
  const [a, b] = [await player(w, 1), await player(w, 2)]
  a.say({ t: 'open' })
  b.say({ t: 'follow', code: pals(a).code })
  expect(b.last('no')).toEqual({ t: 'no', why: 'no-room' })
  b.say({ t: 'invite', code: pals(a).code })
  expect(b.last('no')).toEqual({ t: 'no', why: 'away' })
  expect(a.last('invited')).toBeUndefined()
})

test('holat: yakka yurish, uzilish va qaytish doʻstga koʻrinadi', async () => {
  const w = world()
  const [a, b] = await pair(w)
  a.say({ t: 'about', car: 'sedan', best: ROUTES.map((_, i) => i * 100), solo: true })
  await w.pass(600)
  expect(friend(b)).toMatchObject({ state: 'solo', car: 'sedan', best: ROUTES.map((_, i) => i * 100) })
  a.session.closed()
  await w.pass(600)
  expect(friend(b)).toMatchObject({ state: 'off', id: 0, ago: 0 })
  w.clock.now += 3 * DAY
  b.say({ t: 'name', name: [5, 5, 555] })
  b.say({ t: 'gift', code: friend(b).code })
  await w.pass(600)
  expect(friend(b).ago).toBe(3)
})

test('xonadagi odamni shu yerdan doʻstlikka taklif qilish, birga poyga hisobi', async () => {
  const w = world(700)
  const [a, b] = [await player(w, 1), await player(w, 2)]
  a.say({ t: 'open' })
  a.say({ t: 'setup', map: 'vodiy', bots: false })
  b.say({ t: 'join', code: a.last('room')!.room.code })
  const [ma, mb] = a.last('room')!.room.members
  a.say({ t: 'ask', id: mb.id })
  b.say({ t: 'ask', id: ma.id })
  a.say({ t: 'start' })
  await w.pass(600)
  expect(friend(a)).toMatchObject({ state: 'race', free: true })
  const { at, course, cars } = a.last('go')!
  const [fast, slow] = [run(course, cars[0]), run(course, cars[1], 0.7)]
  await w.pass(at + slow.ms - w.clock.now + 200)
  b.say({ t: 'done', code: slow.code })
  a.say({ t: 'done', code: fast.code })
  await w.pass(800)
  expect(a.last('table')!.final).toBe(true)
  expect(at - START).toBeGreaterThan(LEAD_MS)
  expect(friend(a).score).toEqual([1, 0])
  expect(friend(b).score).toEqual([0, 1])
})

test('doʻst akkaunt logini bilan koʻrinadi; bitta login ham, tayyor ism ham ikki kishida boʻlmaydi', async () => {
  const w = world()
  w.logins['a'.repeat(32)] = 'Ali_07'
  const [a, b] = await pair(w)
  a.say({ t: 'sign', ticket: 'a'.repeat(32) })
  await w.pass(600)
  expect(friend(b).name).toBe('Ali_07')
  // Shu login bilan boshqa daftar kirsa, eskisidan olinadi.
  const c = await player(w, 3)
  c.say({ t: 'sign', ticket: 'a'.repeat(32) })
  await w.pass(600)
  expect(friend(b).name).toEqual([1, 1, 101])
  // Tayyor ism band bo'lsa, server boshqasini beradi.
  c.say({ t: 'name', name: [1, 1, 101] })
  expect(c.last('named')!.name).not.toEqual([1, 1, 101])
  c.say({ t: 'name', name: [9, 9, 909] })
  expect(c.got.filter((m) => m.t === 'named')).toHaveLength(1)
})

test('sovgʻa: har doʻstga kuniga bitta, olingach ikkinchi marta berilmaydi', async () => {
  const w = world()
  const [a, b] = await pair(w)
  for (let i = 0; i < 3; i++) a.say({ t: 'gift', code: pals(b).code })
  await w.pass(600)
  expect(friend(a).gave).toBe(true)
  expect(pals(b).gifts).toBe(1)
  b.say({ t: 'gifts' })
  b.say({ t: 'gifts' })
  expect(b.got.filter((m) => m.t === 'got')).toEqual([{ t: 'got', count: 1 }])
  w.clock.now += DAY
  a.say({ t: 'gift', code: pals(b).code })
  await w.pass(600)
  expect(pals(b).gifts).toBe(1)
})

test('saqlash: fayl qayta oʻqilganda hammasi joyida, kalitning oʻzi yozilmaydi, oʻchirilgani qolmaydi', async () => {
  const w = world()
  const [a, b] = await pair(w)
  w.friends.flush()
  const text = () => readdirSync(w.dir).filter((f) => f.startsWith('friends-')).map((f) => readFileSync(join(w.dir, f), 'utf8')).join()
  expect(text()).not.toContain(key(1))
  const again = new Friends(w.dir, () => w.clock.now)
  expect(again.size).toBe(2)
  expect(again.enter(key(1), [1, 1, 101]).code).toBe(pals(a).code)
  expect(Object.keys(again.get(pals(a).code)!.friends)).toEqual([pals(b).code])
  const gone = pals(a).code
  a.say({ t: 'forget' })
  await w.pass(600)
  expect(a.last('pals')).toEqual({ t: 'pals', pals: null })
  expect(pals(b).list).toEqual([])
  w.friends.flush()
  expect(text()).not.toContain(gone)
})

test('buzilgan fayl va uzoq kirmaganlar: qolganlar saqlanadi', () => {
  const w = world()
  const book = new Friends(w.dir, () => w.clock.now)
  const p = book.enter(key(9), [3, 3, 333])
  book.flush()
  const [x, y] = [...CODE_LETTERS].filter((l) => l !== p.code[0])
  writeFileSync(join(w.dir, `friends-${x}.json`), '{buzuq')
  writeFileSync(join(w.dir, `friends-${y}.json`), JSON.stringify([null, 5, { code: 'x' }, { ...p, code: '333333', who: 'zz' }]))
  expect(new Friends(w.dir, () => w.clock.now).size).toBe(1)
  expect(readFileSync(join(w.dir, `friends-${x}.json.bad`), 'utf8')).toBe('{buzuq')
  expect(new Friends(w.dir, () => w.clock.now + (FORGET_DAYS + 1) * DAY).size).toBe(0)
})

test('chegaralar: soʻrovlar va doʻstlar soni cheklangan', () => {
  const w = world()
  const { friends } = w
  const all = Array.from({ length: MAX_FRIENDS + 5 }, (_, i) => friends.enter(key(i + 1), [1, 1, 100 + i]))
  const [star, ...rest] = all
  expect(rest.map((p) => friends.ask(p, star.code)).every((r) => r === 'asked')).toBe(true)
  expect(star.asks).toHaveLength(MAX_ASKS)
  expect(rest.slice(1).map((p) => friends.ask(rest[0], p.code)).filter((r) => r === 'many').length).toBeGreaterThan(0)
  for (const p of rest) { star.asks = [p.code]; friends.answer(star, p.code, true) }
  expect(Object.keys(star.friends)).toHaveLength(MAX_FRIENDS)
})

test('kodlarni taxmin qilib chiqish cheklangan', async () => {
  const w = world()
  const a = await player(w, 1)
  for (let i = 0; i < 20; i++) a.say({ t: 'ask', code: `22222${CODE_LETTERS[i]}` })
  expect(a.got.filter((m) => m.t === 'no' && m.why === 'no-pal')).toHaveLength(12)
  expect(a.last('no')).toEqual({ t: 'no', why: 'busy' })
})
