import { expect, test } from 'vitest'
import { nameText } from '@sr/net'
import { generateTrack, placeRockets } from '@sr/sim'
import { GATHER_MS, GRACE_MS, LEAD_MS, rank } from '../src/room.ts'
import { Fake, ride, run, world } from './fake.ts'

const RACE = 700

test('tez poyga: ikki kishi yigʻilgach boshlanadi, yoʻl bir xil, har kim oʻzi tanlagan mashinada', async () => {
  const { hub, pass, clock } = world(RACE)
  const a = new Fake(hub, [0, 0, 111])
  expect(a.last('welcome')).toMatchObject({ online: 1, lan: 'http://192.168.1.5:4321/game/' })
  a.say({ t: 'quick' })
  await pass(20_000)
  expect(a.last('room')!.room).toMatchObject({ open: true, startsIn: null, racing: false })
  expect(a.last('go')).toBeUndefined() // yolg'iz odam uchun poyga o'zi boshlanmaydi
  const b = new Fake(hub, [1, 1, 222])
  b.say({ t: 'ride', ride: { ...ride, car: 'supra', levels: [2, 0, 0, 0, 0] } })
  b.say({ t: 'quick' })
  expect(b.last('room')!.room.members.map((m) => nameText(m.name))).toEqual(['Chaqqon Burgut 111', 'Botir Qoplon 222'])
  expect(b.last('room')!.room.startsIn).toBe(GATHER_MS)
  await pass(GATHER_MS + 100)
  const go = a.last('go')!
  expect(b.last('go')).toEqual(go)
  expect(go.at - clock.now).toBeGreaterThan(LEAD_MS - 300)
  expect(go.cars).toHaveLength(2)
  expect(go.cars.map((c) => [c.car, c.levels[0]])).toEqual([['cityCoupe', 0], ['supra', 2]])
  expect(go.cars[0].slot).not.toBe(go.cars[1].slot)
  expect(hub.rooms.size).toBe(1)
})

test('poyga: joylar uzatiladi, oʻrin yurish vaqti boʻyicha, yozuv tekshiriladi', async () => {
  const { hub, pass, clock } = world(RACE)
  const [a, b] = [new Fake(hub), new Fake(hub)]
  for (const p of [a, b]) p.say({ t: 'quick' })
  await pass(GATHER_MS + 100)
  const { at, course, cars } = a.last('go')!
  await pass(at - clock.now + 1000)
  a.move({ tick: 100, metres: 12, v: [12, 1, 0, 13, 0, 11, 0, 1.75, 0] })
  a.move({ tick: 90, metres: 11 }) // eskirgan holat
  b.move({ tick: 100_000, metres: 600 }) // kelajakdan kelgan holat
  await pass(50)
  expect(b.frames).toHaveLength(1)
  expect(b.frames[0]).toMatchObject({ slot: cars[0].slot, frame: { tick: 100, metres: 12 } })

  const fast = run(course, cars[0])
  const slow = run(course, cars[1], 0.7)
  expect(fast.status).toBe('finished')
  await pass(at + slow.ms - clock.now + 200)
  // Sekinrog'i oldin yuborsa ham, tezroq yurgani birinchi.
  b.say({ t: 'done', code: slow.code })
  a.say({ t: 'done', code: fast.code })
  await pass(100)
  const table = a.last('table')!
  expect(table.final).toBe(true)
  const [first, second] = table.rows
  expect(slow.status).toBe('finished')
  expect(first).toMatchObject({ id: cars[0].id, result: 'finished', metres: RACE })
  expect(second).toMatchObject({ id: cars[1].id, result: 'finished' })
  // Vaqtini server soati ham ushlab turadi: juda kech kelgan natijadan 4 soniyadan ortiq kechirilmaydi.
  expect(first.ms).toBeCloseTo(Math.max(fast.ms, slow.ms + 200 - 4000), -3)
  expect(a.last('room')!.room.racing).toBe(false)
  expect(a.last('room')!.room.startsIn).toBeGreaterThan(5000) // keyingi poyga
})

test('soxta yozuv: boshqa yoʻl, vaqtidan oldin yoki oʻzgartirilgan boʻlsa, natija hisobga olinmaydi', async () => {
  const { hub, pass, clock } = world(RACE)
  const all = [new Fake(hub), new Fake(hub), new Fake(hub)]
  for (const p of all) p.say({ t: 'quick' })
  await pass(GATHER_MS + 100)
  const { at, course, cars } = all[0].last('go')!
  const good = run(course, cars[0])
  await pass(at - clock.now + 3000)
  all[0].say({ t: 'done', code: good.code }) // 3 soniyada marraga yetib bo'lmaydi
  await pass(good.ms)
  all[1].say({ t: 'done', code: run({ ...course, seed: course.seed + 1 }, cars[0]).code })
  all[2].say({ t: 'done', code: good.code })
  await pass(100)
  const { rows, final } = all[0].last('table')!
  expect(final).toBe(true)
  expect(rows.map((r) => [r.id, r.result])).toEqual([[cars[2].id, 'finished'], [cars[0].id, 'out'], [cars[1].id, 'out']])
})

test('xona: kod bilan kiriladi, egasi sozlaydi va boshlaydi, egasi ketsa keyingisiga oʻtadi', async () => {
  const { hub, pass } = world(RACE)
  const [host, guest] = [new Fake(hub), new Fake(hub)]
  host.say({ t: 'open' })
  const { code } = host.last('room')!.room
  expect(code).toMatch(/^[2-9B-Z]{4}$/)
  guest.say({ t: 'join', code: 'ZZZZ' })
  expect(guest.last('no')!.why).toBe('no-room')
  guest.say({ t: 'join', code: code.toLowerCase() })
  expect(guest.last('room')!.room.members).toHaveLength(2)
  guest.say({ t: 'setup', map: 'qor', bots: false })
  expect(guest.last('room')!.room.map).toBe('any') // mehmon sozlay olmaydi
  guest.say({ t: 'start' })
  expect(guest.last('go')).toBeUndefined()
  guest.say({ t: 'ride', ride: { ...ride, car: 'monolit', levels: [3, 0, 0, 0, 0] } })
  host.say({ t: 'setup', map: 'qor', bots: false })
  host.say({ t: 'start' })
  const go = guest.last('go')!
  expect(go.course).toMatchObject({ map: 'qor', length: RACE })
  expect(go.cars.map((c) => c.car)).toEqual(['cityCoupe', 'monolit'])
  host.say({ t: 'leave' })
  expect(host.last('left')).toBeDefined()
  expect(guest.last('room')!.room.members).toMatchObject([{ host: true }])
  expect(guest.last('table')!.rows.find((r) => r.id === go.cars[0].id)!.result).toBe('left')
  guest.say({ t: 'leave' })
  await pass(100)
  expect(hub.rooms.size).toBe(0)
})

test('birga poygada hammaniki birdek pasaytirilgan: toʻliq kuchdagi yurish hisobga olinmaydi', async () => {
  const { hub, pass, clock } = world(RACE)
  const [a, b] = [new Fake(hub), new Fake(hub)]
  for (const p of [a, b]) p.say({ t: 'quick' })
  await pass(GATHER_MS + 100)
  const { at, course, cars } = a.last('go')!
  const [fair, full] = [run(course, cars[0]), run(course, cars[1], 1, false)]
  await pass(at + Math.max(fair.ms, full.ms) - clock.now + 200)
  a.say({ t: 'done', code: fair.code })
  b.say({ t: 'done', code: full.code })
  await pass(100)
  expect(a.last('table')!.rows.map((r) => [r.id, r.result])).toEqual([[cars[0].id, 'finished'], [cars[1].id, 'out']])
})

test('xonada akkaunt logini koʻrinadi, notanishlar poygasida esa faqat tayyor ism', () => {
  const { hub, logins } = world(RACE)
  logins['a'.repeat(32)] = 'Ali_07'
  const [a, b] = [new Fake(hub, [0, 0, 111]), new Fake(hub, [1, 1, 222])]
  a.say({ t: 'sign', ticket: 'a'.repeat(32) })
  b.say({ t: 'sign', ticket: 'b'.repeat(32) }) // bunday belgi berilmagan
  a.say({ t: 'open' })
  b.say({ t: 'join', code: a.last('room')!.room.code })
  expect(b.last('room')!.room.members.map((m) => m.name)).toEqual(['Ali_07', [1, 1, 222]])
  for (const p of [a, b]) p.say({ t: 'quick' })
  expect(b.last('room')!.room.members.map((m) => m.name)).toEqual([[0, 0, 111], [1, 1, 222]])
})

test('bitta xonada ikki kishining nomi bir xil boʻlmaydi', () => {
  const { hub } = world(RACE)
  const [a, b] = [new Fake(hub, [3, 3, 333]), new Fake(hub, [3, 3, 333])]
  for (const p of [a, b]) p.say({ t: 'quick' })
  const [first, second] = a.last('room')!.room.members.map((m) => m.name)
  expect(first).toEqual([3, 3, 333])
  expect(second).not.toEqual(first)
  expect(b.last('named')!.name).toEqual(second)
  expect(a.last('named')).toBeUndefined()
})

test('kompyuter raqiblar: yolgʻiz odam ham poyga qiladi, ular belgilangan va turli tezlikda', async () => {
  const { hub, pass, clock } = world(RACE)
  const a = new Fake(hub)
  a.say({ t: 'quick' })
  a.say({ t: 'start' })
  const { at, cars, course } = a.last('go')!
  expect(cars.map((c) => c.bot)).toEqual([false, true, true, true])
  await pass(at - clock.now + 20_000)
  const seen = [1, 2, 3].map((i) => a.frames.findLast((f) => f.slot === cars[i].slot)!.frame)
  expect(new Set(seen.map((f) => Math.round(f.metres))).size).toBe(3)
  for (const f of seen) expect(f.metres).toBeGreaterThan(100)
  const mine = run(course, cars[0])
  await pass(at + mine.ms - clock.now + 100)
  a.say({ t: 'done', code: mine.code })
  await pass(100)
  // Odam yetib bo'lgach, kompyuterlar kutilmaydi.
  expect(a.last('table')).toMatchObject({ final: true })
  expect(a.last('table')!.rows[0]).toMatchObject({ id: cars[0].id, result: 'finished' })
}, 60_000)

test('aloqa uzilsa joyi saqlanadi va davom etadi, qaytmasa chiqariladi', async () => {
  const { hub, pass, clock } = world(RACE)
  const [a, b] = [new Fake(hub), new Fake(hub)]
  for (const p of [a, b]) p.say({ t: 'quick' })
  await pass(GATHER_MS + 100)
  const { at, course, cars } = a.last('go')!
  await pass(at - clock.now + 2000)
  const { key, id } = a.last('welcome')!
  a.session.closed()
  expect(b.last('room')!.room.members[0].away).toBe(true)
  await pass(5000)
  const again = new Fake(hub, [1, 1, 100], key)
  expect(again.last('welcome')!.id).toBe(id)
  expect(again.last('room')!.room.racing).toBe(true)
  const mine = run(course, cars[0])
  await pass(at + mine.ms - clock.now + 9000)
  again.say({ t: 'done', code: mine.code })
  expect(again.last('table')!.rows[0]).toMatchObject({ id, result: 'finished', ms: Math.round(mine.ms) }) // uzilgan odam jarima olmaydi
  b.session.closed()
  await pass(GRACE_MS + 200)
  expect(again.last('room')!.room.members).toHaveLength(1)
  expect(again.last('table')!.final).toBe(true)
  expect(hub.online).toBe(1)
})

test('alohida kutayotgan ikki odam bitta poygaga yigʻiladi, toʻla xonaga kirilmaydi', async () => {
  const { hub, pass } = world(RACE)
  const all = Array.from({ length: 7 }, () => new Fake(hub))
  all[0].say({ t: 'open' })
  const { code } = all[0].last('room')!.room
  for (const p of all.slice(1)) p.say({ t: 'join', code })
  expect(all[6].last('no')!.why).toBe('full')
  // Poygadagi xonaga tushmaydi: yangi xona ochiladi, poyga tugagach qo'shiladi.
  for (const p of all.slice(0, 2)) p.say({ t: 'quick' })
  await pass(GATHER_MS + 100)
  all[2].say({ t: 'quick' })
  expect(all[2].last('room')!.room.members).toHaveLength(1)
  for (const p of all.slice(0, 2)) p.say({ t: 'leave' })
  all[3].say({ t: 'quick' })
  expect(all[3].last('room')!.room.members).toHaveLength(2)
})

test('eski sahifa, koʻp xabar va buzilgan matn', () => {
  const { hub } = world()
  const old = new Fake(hub)
  const got: string[] = []
  let shut = false
  const s = hub.connect({ text: (t) => got.push(t), bytes: () => {}, close: () => (shut = true) })
  s.text(JSON.stringify({ t: 'quick' })) // tanishmasdan
  expect(got).toEqual([])
  s.text(JSON.stringify({ t: 'hello', v: 0, physics: 1, name: [0, 0, 10] }))
  expect(JSON.parse(got[0])).toEqual({ t: 'no', why: 'old' })
  for (let i = 0; i < 300; i++) s.text('{{{')
  expect(shut).toBe(true)
  old.say({ t: 'open' })
  for (let i = 0; i < 100; i++) old.say({ t: 'say', n: 0 })
  expect(old.got.filter((m) => m.t === 'said').length).toBeLessThan(31)
})

test('jadval tartibi', () => {
  const row = (id: number, result: 'finished' | 'crashed' | 'out' | 'racing', metres: number, ms: number) => ({ id, slot: id, name: [0, 0, 10] as [number, number, number], bot: false, result, metres, ms })
  expect(rank([row(1, 'crashed', 900, 40), row(2, 'finished', 1000, 80), row(3, 'out', 0, 10), row(4, 'finished', 1000, 70), row(5, 'racing', 950, 60)]).map((r) => r.id)).toEqual([4, 2, 5, 1, 3])
})

test('toʻr raketasi: faqat yoʻlda olgan odam otadi, nishon himoyalanadi, hammaga aytiladi, bot ham oʻraladi', async () => {
  const { hub, pass, clock } = world(3000)
  const [a, b] = [new Fake(hub), new Fake(hub)]
  for (const p of [a, b]) p.say({ t: 'quick' })
  await pass(GATHER_MS + 100)
  const { at, course, cars } = a.last('go')!
  const webs = () => b.got.filter((m) => m.t === 'web')
  const first = placeRockets(generateTrack(course.seed, course.length, course.hard, course.map))[0].x
  a.say({ t: 'fire', to: cars[1].id }) // poyga hali boshlanmagan
  await pass(at - clock.now + 30_000)
  a.move({ tick: 2400, metres: 20 })
  a.say({ t: 'fire', to: cars[1].id }) // hali raketaga yetib bormagan
  expect(webs()).toEqual([])
  a.move({ tick: 3000, metres: first + 1 })
  a.say({ t: 'fire', to: cars[0].id }) // o'ziga otib bo'lmaydi
  a.say({ t: 'fire', to: 9999 })
  expect(webs()).toEqual([])
  a.say({ t: 'fire', to: cars[1].id })
  expect(webs()).toEqual([{ t: 'web', from: cars[0].id, to: cars[1].id, tick: expect.any(Number) }])
  expect(a.last('web')).toEqual(webs()[0])
  a.say({ t: 'fire', to: cars[1].id }) // bitta raketa bitta otiladi
  b.move({ tick: 3000, metres: first + 1 })
  await pass(3000)
  b.say({ t: 'fire', to: cars[0].id })
  expect(webs()).toHaveLength(2)
})

test('oʻzini toʻrga oʻralgan qilib koʻrsatgan yozuv qabul qilinmaydi', async () => {
  const { hub, pass, clock } = world(RACE)
  const [a, b] = [new Fake(hub), new Fake(hub)]
  for (const p of [a, b]) p.say({ t: 'quick' })
  await pass(GATHER_MS + 100)
  const { at, course, cars } = a.last('go')!
  const fake = run(course, cars[0], 1, true, 600)
  expect(fake.status).toBe('finished')
  await pass(at + fake.ms - clock.now + 300)
  a.say({ t: 'done', code: fake.code })
  b.say({ t: 'done', code: run(course, cars[1]).code })
  await pass(100)
  expect(a.last('table')!.rows.find((r) => r.id === cars[0].id)!.result).toBe('out')
})
