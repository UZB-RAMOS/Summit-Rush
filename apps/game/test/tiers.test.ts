import type { BufferGeometry } from 'three'
import { expect, test } from 'vitest'
import { PLAIN } from '../src/world/plain.ts'
import { PROPS } from '../src/world/props.ts'
import type { Prop } from '../src/world/theme.ts'
import { QUALITY } from '../src/view.ts'

const triangles = (g: BufferGeometry) => g.attributes.position.count / 3

test('«Yengil» daraxtlari yengil: bittasi 400 uchburchakdan oshmaydi, «Qiyin»niki oʻrtachadan quyuq', () => {
  for (const [prop, make] of Object.entries(PLAIN)) expect(triangles(make()), prop).toBeLessThan(400)
  for (const prop of ['broadleaf', 'poplar', 'bush'] as Prop[]) {
    const [mid, rich] = [PROPS[prop]().solid, PROPS[prop](true).solid]
    expect(triangles(rich) / triangles(mid), prop).toBeGreaterThan(1.6)
    expect(triangles(mid) / triangles(PLAIN[prop]!()), prop).toBeGreaterThan(1.2)
  }
})

test('sodda daraxt asl daraxtning oʻrnida va boʻyida turadi', () => {
  for (const [prop, make] of Object.entries(PLAIN)) {
    const [a, b] = [make(), PROPS[prop as Prop]().solid]
    a.computeBoundingBox()
    b.computeBoundingBox()
    expect(a.boundingBox!.max.y / b.boundingBox!.max.y, prop).toBeGreaterThan(0.7)
    expect(a.boundingBox!.max.y / b.boundingBox!.max.y, prop).toBeLessThan(1.35)
  }
})

test('daraja koʻtarilgan sari hamma byudjet oʻsadi', () => {
  const { low, medium, high } = QUALITY
  for (const k of ['pixelRatio', 'phoneRatio', 'shadow', 'reach', 'reflection', 'weather'] as const) {
    expect(low[k], k).toBeLessThan(medium[k])
    expect(medium[k], k).toBeLessThan(high[k])
  }
})
