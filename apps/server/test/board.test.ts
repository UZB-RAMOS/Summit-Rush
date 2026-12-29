import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { dailyCourse, dayOf, dayStart } from '@sr/content'
import { decodeReplay, encodeReplay, PHYSICS_VERSION } from '@sr/sim'
import { expect, test } from 'vitest'
import { Board, KEEP_DAYS } from '../src/board.ts'
import { Fake, judge, run, START, world } from './fake.ts'

const day = dayOf(START)
const course = dailyCourse(START)
const ride = { car: course.car, levels: course.levels }
// Kunlik trassada mashina to'liq kuchda: poygadagi pasaytirish yo'q.
const fast = run(course, ride, 1, false)
const slow = run(course, ride, 0.85, false)
const [ali, vali] = ['a'.repeat(32), 'b'.repeat(32)]

test('kunlik reyting: tekshiriladi, tartiblanadi, yomonroq natija eskisini bosmaydi', async () => {
  const { board, dir, clock } = world()
  expect(await board.submit(day, ali, [0, 0, 10], slow.code)).toBeNull()
  expect(await board.submit(day, vali, [1, 1, 20], fast.code)).toBeNull()
  expect(board.top(day, ali)).toMatchObject({ total: 2, rows: [{ place: 1, name: [1, 1, 20] }, { place: 2, name: [0, 0, 10] }], mine: { place: 2 } })
  expect(await board.submit(day, vali, [1, 1, 20], slow.code)).toBeNull()
  expect(board.top(day, vali).mine).toMatchObject({ place: 1, ms: Math.round(fast.ms) })
  expect(board.ghost(day, 1)).toEqual({ name: [1, 1, 20], code: fast.code })
  expect(board.ghost(day, 9)).toBeNull()

  // Diskda o'yinchining kaliti yo'q, server qayta yoqilganda reyting joyida.
  board.flush()
  const text = readFileSync(join(dir, `board-${day}.json`), 'utf8')
  expect(text).not.toContain(ali)
  const again = new Board(dir, judge, () => clock.now)
  expect(again.top(day, ali)).toEqual(board.top(day, ali))
})

test('kunlik reyting: begona yoʻl, buzilgan kod va oʻtgan kun qabul qilinmaydi', async () => {
  const { board, clock } = world()
  expect(await board.submit(day, ali, [0, 0, 10], run({ ...course, length: 700 }, ride, 1, false).code)).toBe('bad-run')
  expect(await board.submit(day, ali, [0, 0, 10], fast.code.slice(0, -6) + 'AAAAAA')).toBe('bad-run')
  expect(await board.submit(day, ali, [0, 0, 10], run(course, ride).code)).toBe('bad-run') // poyga uchun pasaytirilgan mashina
  expect(await board.submit(day - 1, ali, [0, 0, 10], fast.code)).toBe('late')
  clock.now = dayStart(day + 1) + 5 * 60_000 // yarim tundan 5 daqiqa o'tdi: kecha boshlangan yurish
  expect(await board.submit(day, ali, [0, 0, 10], fast.code)).toBeNull()
  clock.now += 20 * 60_000
  expect(await board.submit(day, vali, [0, 0, 10], fast.code)).toBe('late')
  expect(board.top(day).total).toBe(1)
})

test('eski kunlar oʻchadi, buzilgan fayl serverni toʻxtatmaydi', () => {
  const { dir, clock } = world()
  writeFileSync(join(dir, `board-${day - KEEP_DAYS}.json`), '[]')
  writeFileSync(join(dir, `board-${day}.json`), '{buzilgan')
  writeFileSync(join(dir, 'boshqa.txt'), 'tegilmaydi')
  const board = new Board(dir, judge, () => clock.now)
  expect(readdirSync(dir).sort()).toEqual([`board-${day}.json`, 'boshqa.txt'].sort())
  expect(board.top(day)).toEqual({ total: 0, rows: [], mine: null })
})

test('fizika yangilangach eski yozuvlar reytingdan tushadi: arvohini hech kim ocholmaydi', () => {
  const { dir, clock } = world()
  const { replay, metres } = decodeReplay(slow.code)!
  const old = encodeReplay({ ...replay, version: PHYSICS_VERSION - 1 }, metres)
  const row = (who: string, code: string, ticks: number) => ({ who, name: [0, 0, 10], metres, ticks, code })
  writeFileSync(join(dir, `board-${day}.json`), JSON.stringify([row('eski', old, 1), row('yangi', slow.code, replay.ticks)]))
  const board = new Board(dir, judge, () => clock.now)
  expect(board.top(day).total).toBe(1)
  expect(board.ghost(day, 1)?.code).toBe(slow.code)
})

test('hub orqali: natija yuboriladi va arvohi olinadi', async () => {
  const { hub, pass } = world()
  const a = new Fake(hub, [2, 3, 456])
  a.say({ t: 'submit', day, who: ali, code: fast.code })
  await pass(100)
  expect(a.last('board')).toMatchObject({ total: 1, mine: { place: 1, name: [2, 3, 456] } })
  a.say({ t: 'ghost', day, place: 1 })
  expect(a.last('ghost')).toMatchObject({ name: [2, 3, 456], code: fast.code })
  a.say({ t: 'ghost', day, place: 5 })
  expect(a.last('no')!.why).toBe('no-ghost')
})
