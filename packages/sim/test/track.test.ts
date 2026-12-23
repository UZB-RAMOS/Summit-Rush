import { SURFACES, type SurfaceId } from '@sr/content'
import { expect, test } from 'vitest'
import { dcos, dsin } from '../src/dmath.ts'
import { BANK, generateTrack } from '../src/track.ts'

test('dsin va dcos aniqligi', () => {
  let worst = 0
  for (let x = -20; x <= 20; x += 0.001)
    worst = Math.max(worst, Math.abs(dsin(x) - Math.sin(x)), Math.abs(dcos(x) - Math.cos(x)))
  expect(worst).toBeLessThan(1e-6)
})

test('bir urugʻ — bir xil trassa, boshqa urugʻ — boshqa trassa', () => {
  expect(generateTrack(7, 3000).ys).toEqual(generateTrack(7, 3000).ys)
  expect(generateTrack(7, 3000).ys).not.toEqual(generateTrack(8, 3000).ys)
})

test('200 ta trassada ruxsat etilgan tiklikdan oshgan koʻtarilish yoʻq', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const t = generateTrack(seed, 3000)
    for (let i = 0; i < t.xs.length - 1; i++) {
      const slope = (t.ys[i + 1] - t.ys[i]) / (t.xs[i + 1] - t.xs[i])
      const id = t.surface[i] as SurfaceId
      const max = SURFACES[id].maxSlope
      if (slope > max + 0.005 || slope < -max * (id === BANK ? 1.8 : 1.25) || !Number.isFinite(slope))
        throw new Error(`urugʻ ${seed}, x=${t.xs[i]}: tiklik ${slope}`)
    }
  }
})

test('start va marra tekis', () => {
  const t = generateTrack(3, 3000)
  expect(Math.abs(t.heightAt(-10))).toBeLessThan(0.01)
  expect(Math.abs(t.slopeAt(3120))).toBeLessThan(0.05)
})
