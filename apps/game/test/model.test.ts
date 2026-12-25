import { statSync } from 'node:fs'
import { CAR_KEYS, CARS } from '@sr/content'
import { describe, expect, it } from 'vitest'
import { Fit } from '../src/car/fit.ts'
import { metaOf, partsOf, silhouette } from '../../../tools/hulls.ts'

type P = [number, number]
/** Nuqta qavariq shakldan qancha tashqarida, metr. */
function outside(shape: P[], [x, y]: P): number {
  let [inside, far] = [true, Infinity]
  shape.forEach(([ax, ay], i) => {
    const [bx, by] = shape[(i + 1) % shape.length]
    const [dx, dy] = [bx - ax, by - ay]
    if (dx * (y - ay) - dy * (x - ax) < 0) inside = false
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    far = Math.min(far, Math.hypot(x - ax - t * dx, y - ay - t * dy))
  })
  return inside ? 0 : far
}

describe.each(CAR_KEYS)('%s: Blender modeli', (key) => {
  const car = CARS[key]
  const meta = metaOf(key)

  it('fayl butun: kuzov, oyna, chiroqlar va uzoqdagi nusxa bor, hamma son toʻgʻri', async () => {
    const parts = await partsOf(key)
    expect(statSync(new URL(`../src/assets/models/${key}.bin`, import.meta.url)).size).toBeLessThan(400_000)
    const has = (group: string, material: string) => parts.some((p) => p.group === group && p.material.split('.')[0] === material)
    for (const m of ['paint', 'glass', 'head', 'tail', 'matte']) expect(has('body', m), m).toBe(true)
    expect(has('lod', 'paint')).toBe(true)
    expect(parts.some((p) => p.group === 'wheel')).toBe(true)
    for (const { group, material, pos, nor, index } of parts) {
      const at = `${group}/${material}`
      expect(pos.every(Number.isFinite) && nor.every(Number.isFinite), at).toBe(true)
      expect(Math.max(...index.slice(0, 3000)), at).toBeLessThan(pos.length / 3)
      for (let i = 0; i < nor.length; i += 3 * 17) expect(Math.hypot(nor[i], nor[i + 1], nor[i + 2]), at).toBeCloseTo(1, 3)
      if (group === 'wheel') continue
      for (let i = 0; i < pos.length; i += 3) {
        // Yarim mashina: hammasi oʻrta chiziqning bir tomonida, yerga tegmaydi.
        if (pos[i + 2] < -0.08 || pos[i + 1] < 0.03 - car.wheel.radius) expect.fail(`${at}: (${pos[i].toFixed(2)}, ${pos[i + 1].toFixed(2)}, ${pos[i + 2].toFixed(2)})`)
      }
    }
  })

  it('oʻqlar fizikaga mos, gʻildirak uyasida joy bor va qanotlar gʻildirakni yopadi', async () => {
    expect(meta.axles).toEqual([car.axle.front, car.axle.rear])
    for (const a of meta.arch) expect(a - car.wheel.radius).toBeGreaterThan(0.025)
    const fit = new Fit(meta, (await partsOf(key)).filter((p) => p.group === 'lod'))
    meta.axles.forEach((x, i) => {
      const top = fit.find('top', x, meta.track[i] + 0.06)
      expect(top, `${i ? 'orqa' : 'old'} qanot gʻildirak ustida`).not.toBeNull()
      expect(top!.p[1]).toBeGreaterThan(car.wheel.radius)
    })
  })

  it('toʻqnashuv konturi koʻrinadigan kuzovga mos: uchlari 5 sm, qolgan joyi 9 sm gacha farq qiladi', async () => {
    const seen = await silhouette(key)
    const all = [...car.hull, ...car.cabin] as P[]
    const [tail, nose] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))]
    expect(Math.abs(tail - seen[0].x)).toBeLessThan(0.05)
    expect(Math.abs(nose - seen.at(-1)!.x)).toBeLessThan(0.05)
    for (const { x, high } of seen) expect(Math.min(outside(car.hull as P[], [x, high]), outside(car.cabin as P[], [x, high])), `x = ${x.toFixed(2)}`).toBeLessThan(0.09)
    expect(Math.max(...all.map((p) => p[1])) - Math.max(...seen.map((s) => s.high))).toBeLessThan(0.03)
  })
})
