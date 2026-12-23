/** Kuzov yuzasining silliqligini o'lchaydi: pachoq va do'mboqlar metrda. */
import { Projector, type Patch } from '../src/car/loft.ts'
import type { Shape } from '../src/car/frame.ts'

/** Nuqtalar ustidan tortilgan ip (yuqori qavariq qobiq) bilan chiziq orasidagi eng katta tirqish. */
export function dip(line: [number, number][]): { depth: number; at: number } {
  const top: [number, number][] = []
  for (const p of line) {
    while (top.length > 1) {
      const [a, b] = [top[top.length - 2], top[top.length - 1]]
      if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) < 0) break
      top.pop()
    }
    top.push(p)
  }
  let best = { depth: 0, at: 0 }
  let k = 1
  for (const [x, y] of line) {
    while (k < top.length - 1 && top[k][0] < x) k++
    const [a, b] = [top[k - 1], top[k]]
    const gap = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) - y
    if (gap > best.depth) best = { depth: gap, at: x }
  }
  return best
}

/** Kapot: old o'q ustidan labgacha bo'ylama kesimlar botiq bo'lmasligi kerak. */
export function hoodDip(s: Shape, whole: Patch): { depth: number; z: number; x: number } {
  const on = new Projector(whole, 'top', (_, n) => n[1] > 0.05)
  let best = { depth: 0, z: 0, x: 0 }
  for (let z = 0.01; z < 0.5; z += 0.06) {
    const line: [number, number][] = []
    for (let x = s.axles[0] - 0.1; x < s.frame.x[1]; x += 0.01) {
      const p = on.find(x, z)
      if (p && p.n[1] > 0.3) line.push([x, p.p[1]])
    }
    const d = dip(line)
    if (d.depth > best.depth) best = { depth: d.depth, z, x: d.at }
  }
  return best
}

/** Eshik: g'ildiraklar orasidagi bo'ylama chiziq bitta silliq bel bo'lishi kerak. Ortiqcha to'lqinlar yig'indisi. */
export function doorWaves(s: Shape, whole: Patch): number {
  const on = new Projector(whole, 'side', (_, n) => n[2] > 0.2)
  const [front, rear] = s.axles
  let worst = 0
  for (let y = s.frame.under[1] + 0.08; y < Math.min(...s.frame.belt.slice(1, 5)) - 0.06; y += 0.04) {
    const line: number[] = []
    for (let x = rear + s.arch + 0.03; x < front - s.arch - 0.03; x += 0.02) { const p = on.find(x, y); if (p) line.push(p.p[2]) }
    const min = Math.min(...line)
    const path = line.slice(1).reduce((sum, z, i) => sum + Math.abs(z - line[i]), 0)
    worst = Math.max(worst, path - (line[0] - min) - (line[line.length - 1] - min))
  }
  return worst
}

/** Tom: bo'ylama kesimlarda chuqurcha bo'lmasligi kerak. */
export function roofDip(s: Shape, cabin: Patch): number {
  const on = new Projector(cabin, 'top', (_, n) => n[1] > 0.05)
  let worst = 0
  const { x } = s.cabin
  const last = x[0].length - 1
  for (let z = 0.004; z < 0.3; z += 0.02) {
    const line: [number, number][] = []
    for (let a = x[0][last] - 0.25; a < x[x.length - 1][last] + 0.2; a += 0.01) { const p = on.find(a, z); if (p) line.push([a, p.p[1]]) }
    worst = Math.max(worst, dip(line).depth)
  }
  return worst
}
