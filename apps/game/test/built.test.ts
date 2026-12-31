import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { built, unpack, type Built } from '../src/world/blender.ts'

const SIZE: Record<Built, [w: number, h: number]> = { peshtoq: [17.9, 24], rasta: [4.4, 2.7], erkak: [1.3, 2.17], ayol: [1.3, 2.17], konteyner: [6, 2.5], dvigatel: [1.2, 1.1], ventil: [1.5, 1] }

test('Blender buyumlari: hammasi ochiladi, oʻlchami toʻgʻri, uchlari va normallari butun', async () => {
  expect(built('rasta')).toBeNull() // fayl kelmaguncha eski sodda shakl ishlaydi
  const file = readFileSync(new URL('../src/assets/props/props.bin', import.meta.url))
  expect(file.length).toBeLessThan(520_000)
  await unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer)
  for (const [name, [w, h]] of Object.entries(SIZE) as [Built, [number, number]][]) {
    const g = built(name)!
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    expect(Math.abs(max.x - min.x - w), `${name} eni ${max.x - min.x}`).toBeLessThan(w * 0.15)
    expect(Math.abs(max.y - min.y - h), `${name} boʻyi ${max.y - min.y}`).toBeLessThan(h * 0.15)
    const n = g.attributes.position.count
    expect(Math.max(...g.index!.array)).toBe(n - 1)
    const nor = g.attributes.normal
    for (let i = 0; i < n; i += 7) expect(Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i))).toBeGreaterThan(0.9)
  }
  const [grey, blue] = [built('konteyner')!, built('konteyner', 'mat', 0x3f7391)!]
  expect(blue.attributes.color.getX(0)).toBeLessThan(grey.attributes.color.getX(0))
})
