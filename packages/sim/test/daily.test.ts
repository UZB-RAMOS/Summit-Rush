import { CAR_KEYS, CARS, DAILY, dailyCourse, dailyLeft, upgraded } from '@sr/content'
import { expect, test } from 'vitest'
import { drive } from './bot.ts'

const DAY = 86_400_000

test('bir kunda hamma joyda bir xil, UTC yarim tunda almashadi', () => {
  const noon = Date.UTC(2026, 11, 23, 12)
  expect(dailyCourse(noon)).toEqual(dailyCourse(Date.UTC(2026, 11, 23)))
  expect(dailyCourse(noon)).toEqual(dailyCourse(Date.UTC(2026, 11, 23, 23, 59, 59)))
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
  const c = dailyCourse(day * DAY)
  expect(drive(upgraded(CARS[c.car], c.levels), c.seed, c.length, c.hard, c.map)).toMatchObject({ status: 'finished' })
})
