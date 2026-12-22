/**
 * Kuzov yuzasi: bikubik B-splayn. Ikkinchi hosilasi uzluksiz (C2), shuning uchun yuzadagi
 * chiroq aksi silliq joylarda sinmaydi. Faqat matematika: three.js ga bog'liq emas.
 */
export type V3 = [number, number, number]
export type Net = V3[][] // [ko'ndalang qator][bo'ylama ustun]

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a: V3): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2])
export const unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const mirror = (a: V3): V3 => [a[0], a[1], -a[2]]

const basis = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6]
const slope = (t: number) => [-((1 - t) ** 2) / 2, (3 * t * t - 4 * t) / 2, (-3 * t * t + 2 * t + 1) / 2, (t * t) / 2]

/**
 * Yarim kuzov (z ≥ 0). Birinchi va oxirgi ustun hamda oxirgi qator z = 0 da yotadi: chetga
 * oynadagi aks nuqta qo'shiladi, shunda ikki yarim o'rtada choksiz tutashadi.
 */
export class Loft {
  readonly uMax: number
  readonly vMax: number
  private readonly net: Net

  constructor(half: Net) {
    const cols = half.map((row) => [mirror(row[1]), ...row, mirror(row[row.length - 2])])
    const below = cols[0].map((p, i) => add([p[0] * 2, p[1] * 2, p[2] * 2], cols[1][i], -1))
    this.net = [below, ...cols, cols[cols.length - 2].map(mirror)]
    this.uMax = half[0].length - 1
    this.vMax = half.length - 1
  }

  private sum(u: number, v: number, bu: (t: number) => number[], bv: (t: number) => number[]): V3 {
    const i = Math.min(Math.floor(u), this.uMax - 1)
    const j = Math.min(Math.floor(v), this.vMax - 1)
    const a = bu(u - i)
    const b = bv(v - j)
    let p: V3 = [0, 0, 0]
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) p = add(p, this.net[j + r][i + c], b[r] * a[c])
    return p
  }

  point(u: number, v: number): V3 {
    return this.sum(u, v, basis, basis)
  }

  normal(u: number, v: number): V3 {
    // Burchak nuqtada ikkala hosila nolga tushadi, shu sababli chetdan ozgina ichkarida olinadi.
    const e = 0.004
    const uu = Math.min(Math.max(u, e), this.uMax - e)
    const vv = Math.min(v, this.vMax - e)
    const n = unit(cross(this.sum(uu, vv, slope, basis), this.sum(uu, vv, basis, slope)))
    if (u <= 0 || u >= this.uMax || v >= this.vMax) n[2] = 0
    return unit(n)
  }
}

export interface Patch { p: V3[]; n: V3[]; tri: number[] }

export function tessellate(loft: Loft, nu: number, nv: number): Patch {
  const out: Patch = { p: [], n: [], tri: [] }
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = (loft.uMax * i) / nu
      const v = (loft.vMax * j) / nv
      out.p.push(loft.point(u, v))
      out.n.push(loft.normal(u, v))
    }
  const w = nu + 1
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * w + i
      out.tri.push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
    }
  return out
}

export type Sdf = (p: V3) => number

/** Yuzani chegara bo'ylab aniq kesadi: ichkari qism, tashqari qism va chegara chizig'i. */
export function split(m: Patch, sdf: Sdf): { inside: Patch; outside: Patch; edges: V3[][]; edgeNormals: V3[][] } {
  const p = [...m.p]
  const n = [...m.n]
  const d = p.map(sdf)
  const cut = new Map<string, number>()
  const crossing = (a: number, b: number): number => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`
    let i = cut.get(key)
    if (i === undefined) {
      const t = d[a] / (d[a] - d[b])
      i = p.length
      p.push(add(p[a], add(p[b], p[a], -1), t))
      n.push(unit(add(n[a], add(n[b], n[a], -1), t)))
      cut.set(key, i)
    }
    return i
  }
  const inTri: number[] = []
  const outTri: number[] = []
  const segments: [number, number][] = []
  for (let k = 0; k < m.tri.length; k += 3) {
    const t = [m.tri[k], m.tri[k + 1], m.tri[k + 2]]
    const count = t.filter((i) => d[i] < 0).length
    if (count === 0) { outTri.push(...t); continue }
    if (count === 3) { inTri.push(...t); continue }
    const lone = count === 1
    while (d[t[0]] < 0 !== lone) t.push(t.shift()!)
    const [a, b, c] = t
    const ab = crossing(a, b)
    const ac = crossing(a, c)
    ;(lone ? inTri : outTri).push(a, ab, ac)
    ;(lone ? outTri : inTri).push(ab, b, c, ab, c, ac)
    segments.push(lone ? [ab, ac] : [ac, ab])
  }
  const loops = chain(segments)
  return {
    inside: compact(p, n, inTri), outside: compact(p, n, outTri),
    edges: loops.map((l) => l.map((i) => p[i])), edgeNormals: loops.map((l) => l.map((i) => n[i])),
  }
}

function chain(segments: [number, number][]): number[][] {
  const next = new Map(segments)
  const ends = new Set(segments.map((s) => s[1]))
  const starts = segments.map((s) => s[0]).filter((s) => !ends.has(s))
  const loops: number[][] = []
  const walk = (from: number) => {
    const line = [from]
    let at = from
    while (next.has(at)) {
      const to = next.get(at)!
      next.delete(at)
      line.push(to)
      at = to
      if (to === from) break
    }
    if (line.length > 3) loops.push(line)
  }
  starts.forEach(walk)
  while (next.size) walk(next.keys().next().value!)
  return loops
}

/** Chiziqni teng oraliqda qayta nuqtalaydi va tekislaydi: kesimdagi mayda siniqlar yo'qoladi. */
export function resample(points: V3[], normals: V3[], step: number): { p: V3[]; n: V3[]; closed: boolean } {
  const closed = len(add(points[0], points[points.length - 1], -1)) < 1e-6
  const at = [0]
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + len(add(points[i], points[i - 1], -1)))
  const total = at[at.length - 1]
  const count = Math.max(6, Math.round(total / step))
  let p: V3[] = []
  let n: V3[] = []
  for (let i = 0, k = 1; i < count + (closed ? 0 : 1); i++) {
    const s = (total * i) / count
    while (k < at.length - 1 && at[k] < s) k++
    const t = Math.min(1, (s - at[k - 1]) / (at[k] - at[k - 1] || 1))
    p.push(add(points[k - 1], add(points[k], points[k - 1], -1), t))
    n.push(unit(add(normals[k - 1], add(normals[k], normals[k - 1], -1), t)))
  }
  const soften = (list: V3[]) => list.map((c, i): V3 => {
    if (!closed && (i === 0 || i === list.length - 1)) return c
    const a = list[(i + list.length - 1) % list.length]
    const b = list[(i + 1) % list.length]
    return [0, 1, 2].map((q) => c[q] * 0.5 + (a[q] + b[q]) * 0.25) as V3
  })
  for (let pass = 0; pass < 2; pass++) { p = soften(p); n = soften(n) }
  return { p, n: n.map(unit), closed }
}

function compact(p: V3[], n: V3[], tri: number[]): Patch {
  const map = new Map<number, number>()
  const out: Patch = { p: [], n: [], tri: [] }
  for (const i of tri) {
    let k = map.get(i)
    if (k === undefined) {
      k = out.p.length
      map.set(i, k)
      out.p.push(p[i])
      out.n.push(n[i])
    }
    out.tri.push(k)
  }
  return out
}

/** Yon ko'rinishdagi (x, y) ko'pburchak, burchaklari yumaloqlangan. */
export function polygon(points: [number, number][], round: number, minZ = -1): Sdf {
  return ([x, y, z]) => {
    if (z < minZ) return 1
    let dist = Infinity
    let inside = false
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, ay] = points[j]
      const [bx, by] = points[i]
      const ex = bx - ax
      const ey = by - ay
      const t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)))
      dist = Math.min(dist, Math.hypot(x - ax - ex * t, y - ay - ey * t))
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
    }
    return (inside ? -dist : dist) - round
  }
}

export const circle = (cx: number, cy: number, r: number, minZ: number): Sdf => ([x, y, z]) => (z < minZ ? 1 : Math.hypot(x - cx, y - cy) - r)

/** Yuzadagi chiziq atrofidagi kapsula shaklidagi teshik. */
export function capsule(path: V3[], r: number): Sdf {
  return (p) => {
    let best = Infinity
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]
      const e = add(path[i], a, -1)
      const q = add(p, a, -1)
      const t = Math.min(1, Math.max(0, (q[0] * e[0] + q[1] * e[1] + q[2] * e[2]) / (e[0] ** 2 + e[1] ** 2 + e[2] ** 2)))
      best = Math.min(best, len(add(q, e, -t)))
    }
    return best - r
  }
}
