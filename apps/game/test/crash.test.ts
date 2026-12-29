import { expect, test } from 'vitest'
import { CRASH, CrashWatch, wreckOf } from '../src/crash.ts'

const kmh = (v: number) => v / 3.6

test('avariya turi tezlikka qarab tanlanadi', () => {
  expect([10, 30].map((v) => wreckOf(kmh(v), false))).toEqual(['yengil', 'yengil'])
  expect([35, 60, 79].map((v) => wreckOf(kmh(v), false))).toEqual(['pachaq', 'pachaq', 'pachaq'])
  expect([81, 150, 400].map((v) => wreckOf(kmh(v), false))).toEqual(['bolak', 'bolak', 'bolak'])
})

test('turbo bosib turib agʻdarilgan mashina yonadi, sekin agʻdarilgani yonmaydi', () => {
  expect([50, 120, 400].map((v) => wreckOf(kmh(v), true))).toEqual(['yongin', 'yongin', 'yongin'])
  expect(wreckOf(kmh(20), true)).toBe('yengil')
})

test('zarbadan oldingi eng katta tezlik olinadi, eskisi esa unutiladi', () => {
  const w = new CrashWatch()
  const go = (v: number, seconds: number, boost = 0) => { for (let i = 0; i < seconds * 120; i++) w.watch(v, 0, boost, 1 / 120) }
  go(40, 2)
  go(12, 0.3)
  expect(w.crash(12, 0).kind).toBe('bolak')
  go(4, 4)
  expect(w.crash(4, 0).kind).toBe('yengil')
  // Turbo qo'yib yuborilgach ham bir necha soniya hisobda turadi.
  go(30, 1, 1)
  go(30, CRASH.boost - 0.5)
  expect(w.crash(30, 0).kind).toBe('yongin')
  go(30, 1)
  expect(w.crash(30, 0).kind).toBe('bolak')
  w.reset()
  expect(w.crash(0, 0).kind).toBe('yengil')
})
