import { CAR_KEYS, CARS } from '@sr/content'
import { describe, expect, it } from 'vitest'
import { buildBody, lofts } from '../src/car/body.ts'
import { distance, type P2, type V3 } from '../src/car/loft.ts'
import { SHAPES } from '../src/car/shapes.ts'
import { hullOf } from '../../../tools/hulls.ts'
import { doorWaves, hoodDip, roofDip } from './fair.ts'

const { body: bodyLoft, cabin: cabinLoft } = lofts(SHAPES.cityCoupe)

const angle = (a: V3, b: V3) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))

/**
 * O'yindagi pastki yon kamera va yelka chirog'i uchun: berilgan u da chiziq qaysi v da ko'rinadi.
 * 0 qaytarsa, shu joyda chiziq uzilgan.
 */
function stripAt(u: number): number {
  const eye: V3 = [0, 0.1, 6.3]
  const lamp = [5.87, 7.5] // y, z
  const miss = (v: number) => {
    const p = bodyLoft.point(u, v)
    const n = bodyLoft.normal(u, v)
    const d: V3 = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]
    const k = 2 * (d[0] * n[0] + d[1] * n[1] + d[2] * n[2])
    const r = [d[1] - k * n[1], d[2] - k * n[2]]
    const want = [lamp[0] - p[1], lamp[1] - p[2]]
    return Math.atan2(r[0], r[1]) - Math.atan2(want[0], want[1])
  }
  let last = miss(5)
  for (let v = 5.02; v < 9; v += 0.02) {
    const now = miss(v)
    if (last < 0 !== now < 0 && Math.abs(now - last) < 1) return v - 0.02 * (now / (now - last))
    last = now
  }
  return 0
}

describe('kuzov yuzasi', () => {
  it('chiroq chizigʻi old qanotdan dumgacha bor, eshikda uzilmaydi va sinmaydi', () => {
    for (let u = 2.6; u <= 12; u += 0.05) expect(stripAt(u), `u = ${u}`).toBeGreaterThan(5)
    // Uzilish bo'lsa, qadam maydalangani bilan siljish kichraymaydi; sinish bo'lsa, burilish kichraymaydi.
    const trace = (h: number) => {
      const line: number[] = []
      for (let i = 0; 6.4 + i * h <= 8.4; i++) line.push(stripAt(6.4 + i * h))
      let jump = 0
      let kink = 0
      for (let i = 2; i < line.length; i++) {
        jump = Math.max(jump, Math.abs(line[i] - line[i - 1]))
        kink = Math.max(kink, Math.abs(line[i] - 2 * line[i - 1] + line[i - 2]))
      }
      return { jump, kink }
    }
    const coarse = trace(0.05)
    const fine = trace(0.025)
    expect(fine.jump / coarse.jump).toBeLessThan(0.56)
    expect(fine.kink / coarse.kink).toBeLessThan(0.4)
    expect(coarse.jump, 'eshikda chiziq deyarli toʻgʻri').toBeLessThan(0.03)
  })

  it('eshikdan orqa qanotga oʻtishda normal sakramaydi: qadam ikki marta kichraysa, burilish ham kichrayadi', () => {
    for (const loft of [bodyLoft, cabinLoft])
      for (const v of [2, 3.5, 5.4, 7.2, 8.3]) {
        const worst = (h: number) => {
          let m = 0
          for (let u = 1; u < loft.uMax - 1; u += h) m = Math.max(m, angle(loft.normal(u, Math.min(v, loft.vMax - 0.5)), loft.normal(u + h, Math.min(v, loft.vMax - 0.5))))
          return m
        }
        expect(worst(0.01) / worst(0.02)).toBeLessThan(0.56)
      }
  })

  it('normallar tashqariga qaragan va teng 1', () => {
    for (let u = 0.2; u < bodyLoft.uMax; u += 0.37)
      for (let v = 1; v < bodyLoft.vMax; v += 0.23) {
        const p = bodyLoft.point(u, v)
        const n = bodyLoft.normal(u, v)
        expect(Math.hypot(...n)).toBeCloseTo(1, 6)
        expect((p[0] - Math.max(-1.2, Math.min(1.2, p[0]))) * n[0] + (p[1] - 0.15) * n[1] + p[2] * n[2]).toBeGreaterThan(-0.02)
      }
  })

  it.each(CAR_KEYS.flatMap((k) => [[k, 1], [k, 0.7]] as const))('%s: teshiklar toza kesiladi (sifat %s)', (key, detail) => {
    const shape = SHAPES[key]
    const s = buildBody(shape, lofts(shape), detail)
    expect(s.arches.map((a) => a.loops.length)).toEqual([1, 1])
    expect(s.windows.map((w) => w.loops.length)).toEqual(shape.windows.map(() => 1))
    expect(s.cuts.map((w) => w.loops.length), 'panjaralar').toEqual(shape.cuts.map(() => 1))
    expect(s.lamps.map((w) => w.loops.length), 'chiroqlar').toEqual(shape.lamps.map(() => 1))
    s.arches.forEach((a, i) => {
      for (const p of a.loops[0]) expect(Math.abs(Math.hypot(p[0] - shape.axles[i], p[1]) - shape.arch)).toBeLessThan(0.004)
    })
    for (const m of [s.body, s.cabin]) for (const p of m.p) for (const c of p) expect(Number.isFinite(c)).toBe(true)
  })

  it.each(CAR_KEYS)('%s: kapot, eshik va tomda pachoq yoʻq', (key) => {
    const shape = SHAPES[key]
    const s = buildBody(shape, lofts(shape), 1)
    expect(hoodDip(shape, s.whole).depth, 'kapot, metr').toBeLessThan(0.003)
    expect(doorWaves(shape, s.whole), 'eshik toʻlqini, metr').toBeLessThan(0.0005)
    expect(roofDip(shape, s.shell), 'tom, metr').toBeLessThan(0.0015)
    // Salon etagi g'ildirak uyasida ko'rinmasin.
    for (const p of s.cabin.p) for (const x of shape.axles) expect(Math.hypot(p[0] - x, p[1])).toBeGreaterThan(shape.arch)
  })

  it.each(CAR_KEYS)('%s: oʻqlar fizikaga mos, profil koʻrinadigan kuzovdan 6 sm dan ortiq chiqmaydi', (key) => {
    const car = CARS[key]
    const shape = SHAPES[key]
    expect([car.axle.front, car.axle.rear]).toEqual(shape.axles)
    expect(shape.arch - car.wheel.radius).toBeGreaterThan(0.05)
    const s = buildBody(shape, lofts(shape), 0.7)
    const all = [...s.body.p, ...(s.lower?.p ?? []), ...s.cabin.p, ...s.windows.flatMap((w) => w.patch.p)]
    const box = (list: number[][]) => [Math.min(...list.map((p) => p[0])), Math.max(...list.map((p) => p[0])), Math.max(...list.map((p) => p[1]))]
    const seen = box(all)
    box([...car.hull, ...car.cabin]).forEach((v, i) => expect(Math.abs(v - seen[i])).toBeLessThan(0.08))
    for (const [x, y] of car.hull.filter((p) => p[1] > 0.3)) {
      const top = Math.max(...all.filter((p) => Math.abs(p[0] - x) < 0.05).map((p) => p[1]))
      expect(y - top).toBeLessThan(0.06)
    }
  })

  // Kontur atayin aynan tenglashtirilmaydi: u o'zgarsa fizika ham o'zgarib, saqlangan rekord va arvohlar eskiradi.
  it.each(CAR_KEYS.filter((k) => k !== 'cityCoupe'))('%s: toʻqnashuv konturi kuzovdan 6 sm dan ortiq farq qilmaydi', (key) => {
    const { hull, cabin } = hullOf(key)
    const car = CARS[key]
    for (const [a, b] of [[car.hull, hull], [hull, car.hull], [car.cabin, cabin], [cabin, car.cabin]] as unknown as P2[][][])
      for (const [x, y] of a) expect(distance(b, x, y, true)).toBeLessThan(0.06)
  })
})
