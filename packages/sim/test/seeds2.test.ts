import { CARS } from '@sr/content'
import { expect, test } from 'vitest'
import { drive } from './bot.ts'

test.each([6, 7, 8, 9, 10])('boshlangʻich mashina %s-trassadan oʻtadi', (seed) => {
  expect(drive(CARS.cityCoupe, seed, 3000)).toMatchObject({ status: 'finished' })
})
