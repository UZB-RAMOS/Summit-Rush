import type { MapId } from '@sr/content'
import { generateTrack } from '@sr/sim'
import * as THREE from 'three'
import { expect, test } from 'vitest'
import { Range } from '../src/world/range.ts'
import { THEMES } from '../src/world/theme.ts'

const lands = (r: Range) => r.group.children.flatMap((g) => g.children).filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh))

test.each(Object.keys(THEMES) as MapId[])('%s: yon manzara yoʻlga chiqmaydi, boʻlaklari choksiz ulanadi va orqada qolgani oʻchadi', (map) => {
  const track = generateTrack(7, 3000, 0, map)
  const range = new Range(track, (x) => track.heightAt(x), [1, -1])
  range.update(500)
  const count = range.group.children.length
  const edges = new Map<string, number>()
  for (const land of lands(range)) {
    const p = land.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      expect(Number.isFinite(y)).toBe(true)
      expect(Math.abs(z)).toBeGreaterThan(70)
      if (Math.abs(x % 160) > 0.01) continue
      const key = `${Math.round(x)} ${z.toFixed(2)}`
      if (edges.has(key)) expect(Math.abs(edges.get(key)! - y)).toBeLessThan(0.02)
      edges.set(key, y)
    }
  }
  range.update(2600)
  expect(range.group.children.length).toBe(count)
  range.dispose()
  expect(range.group.children.length).toBe(0)
})
