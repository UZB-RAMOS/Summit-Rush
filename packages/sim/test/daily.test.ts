import { CAR_KEYS, CARS, DAILY, dailyCourse, dailyLeft, dayOf, dayStart, upgraded } from '@sr/content'
import { expect, test } from 'vitest'
import { drive } from './bot.ts'

const DAY = 86_400_000

test('bir kunda hamma joyda bir xil, Toshkentda yarim tunda almashadi', () => {
  const at = (time: string) => Date.parse(`${time}+05:00`)
  const noon = at('2026-12-23T12:00:00')
  expect(dailyCourse(noon)).toEqual(dailyCourse(at('2026-12-23T00:00:00')))
  expect(dailyCourse(noon)).toEqual(dailyCourse(at('2026-12-23T23:59:59')))
  expect(dayOf(at('2026-12-24T00:00:00'))).toBe(dayOf(noon) + 1)
  expect(dayStart(dayOf(noon))).toBe(at('2026-12-23T00:00:00'))
  expect(dailyCourse(noon).seed).not.toBe(dailyCourse(noon + DAY).seed)
  expect(dailyLeft(noon)).toBe(DAY / 2)
})

test('ro\'yxat: ketma-ket ikki kun bir xil xarita yoki mashina kelmaydi, hamma mashina bor', () => {
  DAILY.forEach(([map, , car], i) => {
    const next = DAILY[(i + 1) % DAILY.length]
    expect(next[0], `${i}`).not.toBe(map)
    expect(next[2], `${i}`).not.toBe(car)
  })
  expect(new Set(DAILY.map((d) => d[2])).size).toBe(CAR_KEYS.length)
})

const days = process.env.DAILY ? DAILY.map((_, i) => i) : [0, 1, 2, 3, 4, 5]
test.each(days)('%s-kun trassasini oʻtsa boʻladi', (day) => {
  const c = dailyCourse(dayStart(day))
  expect(drive(upgraded(CARS[c.car], c.levels), c.seed, c.length, c.hard, c.map)).toMatchObject({ status: 'finished' })
})
