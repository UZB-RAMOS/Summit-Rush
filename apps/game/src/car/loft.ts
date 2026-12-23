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

/** Yuzadagi nuqta va normal. */
export interface Spot { p: V3; n: V3 }
/** Yuzaga qo'shimcha bo'rtma: nuqta va normaldan siljish (metr, tashqariga musbat). */
export type Relief = (p: V3, n: V3) => number

/**
 * Yarim kuzov (z ≥ 0). Birinchi va oxirgi ustun hamda oxirgi qator z = 0 da yotadi: chetga
 * oynadagi aks nuqta qo'shiladi, shunda ikki yarim o'rtada choksiz tutashadi.
 * relief berilsa, yuza normal bo'ylab siljiydi: g'ildirak hoshiyasi, ariqcha va qirralar shundan chiqadi.
 */
export class Loft {
  readonly uMax: number
  readonly vMax: number
  private readonly net: Float64Array
  private readonly stride: number
  private readonly relief?: Relief

  constructor(half: Net, relief?: Relief) {
    this.relief = relief
    const cols = half.map((row) => [mirror(row[1]), ...row, mirror(row[row.length - 2])])
    const below = cols[0].map((p, i) => add([p[0] * 2, p[1] * 2, p[2] * 2], cols[1][i], -1))
    const net = [below, ...cols, cols[cols.length - 2].map(mirror)]
    this.stride = net[0].length
    this.net = Float64Array.from(net.flat(2))
    this.uMax = half[0].length - 1
    this.vMax = half.length - 1
  }

  private sum(u: number, v: number, bu: (t: number) => number[], bv: (t: number) => number[]): V3 {
    const i = Math.min(Math.floor(u), this.uMax - 1)
    const j = Math.min(Math.floor(v), this.vMax - 1)
    const a = bu(u - i)
    const b = bv(v - j)
    let [x, y, z] = [0, 0, 0]
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        const k = b[r] * a[c]
        const at = ((j + r) * this.stride + i + c) * 3
        x += this.net[at] * k
        y += this.net[at + 1] * k
        z += this.net[at + 2] * k
      }
    return [x, y, z]
  }

  spot(u: number, v: number): Spot {
    const p = this.sum(u, v, basis, basis)
    // Burchak nuqtada ikkala hosila nolga tushadi, shu sababli chetdan ozgina ichkarida olinadi.
    const e = 0.004
    const uu = Math.min(Math.max(u, e), this.uMax - e)
    const vv = Math.min(v, this.vMax - e)
    let n = unit(cross(this.sum(uu, vv, slope, basis), this.sum(uu, vv, basis, slope)))
    const seam = u <= 0 || u >= this.uMax || v >= this.vMax
    if (seam) { n[2] = 0; n = unit(n) }
    const { relief } = this
    if (!relief) return { p, n }
    const f = relief(p, n)
    const h = 0.002
    const g: V3 = [
      (relief([p[0] + h, p[1], p[2]], n) - relief([p[0] - h, p[1], p[2]], n)) / (2 * h),
      (relief([p[0], p[1] + h, p[2]], n) - relief([p[0], p[1] - h, p[2]], n)) / (2 * h),
      seam ? 0 : (relief([p[0], p[1], p[2] + h], n) - relief([p[0], p[1], p[2] - h], n)) / (2 * h),
    ]
    const along = g[0] * n[0] + g[1] * n[1] + g[2] * n[2]
    return { p: add(p, n, f), n: unit(add(n, add(g, n, -along), -1)) }
  }

  point(u: number, v: number): V3 {
    return this.relief ? this.spot(u, v).p : this.sum(u, v, basis, basis)
  }

  normal(u: number, v: number): V3 {
    return this.spot(u, v).n
  }
}

export interface Patch { p: V3[]; n: V3[]; tri: number[] }

/** us, vs — namuna olinadigan joylar: mayda detalli tumshuq va dumda zichroq. */
export function tessellate(loft: Loft, us: number[], vs: number[]): Patch {
  const out: Patch = { p: [], n: [], tri: [] }
  for (const v of vs)
    for (const u of us) {
      const s = loft.spot(u, v)
      out.p.push(s.p)
      out.n.push(s.n)
    }
  const w = us.length
  for (let j = 0; j < vs.length - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      const a = j * w + i
      out.tri.push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
    }
  return out
}

/** Har birlik oralig'ini berilgan sonda bo'ladi. */
export function samples(max: number, per: (unit: number) => number): number[] {
  const out: number[] = []
  for (let k = 0; k < max; k++) for (let i = 0, n = Math.max(2, Math.round(per(k))); i < n; i++) out.push(k + i / n)
  return [...out, max]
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

export type P2 = [number, number]

/** Nuqtadan siniq chiziqqacha masofa va eng yaqin joy chiziqning qaysi qismida ekani (0–1). */
export function trace(path: P2[], a: number, b: number, closed = false): { far: number; at: number } {
  let far = Infinity
  let at = 0
  let long = 0
  for (let i = closed ? 0 : 1; i < path.length; i++) {
    const [ax, ay] = path[(i + path.length - 1) % path.length]
    const ex = path[i][0] - ax
    const ey = path[i][1] - ay
    const size = Math.hypot(ex, ey)
    const t = Math.min(1, Math.max(0, ((a - ax) * ex + (b - ay) * ey) / (size * size || 1)))
    const d = Math.hypot(a - ax - ex * t, b - ay - ey * t)
    if (d < far) { far = d; at = long + size * t }
    long += size
  }
  return { far, at: at / (long || 1) }
}
export const distance = (path: P2[], a: number, b: number, closed = false): number => trace(path, a, b, closed).far

/** Burchaklari yumaloqlangan ko'pburchak: ichkarida manfiy. */
export function region(points: P2[], round: number): (a: number, b: number) => number {
  return (a, b) => {
    let inside = false
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, ay] = points[j]
      const [bx, by] = points[i]
      if (ay > b !== by > b && a < ((bx - ax) * (b - ay)) / (by - ay) + ax) inside = !inside
    }
    return (inside ? -1 : 1) * distance(points, a, b, true) - round
  }
}

/** Qaysi tomondan qarab chizilgani. Har birida ikki o'q: old va orqa — (z, y), yon — (x, y), tepa — (x, z). */
export type View = 'front' | 'rear' | 'side' | 'top'
export const flat = (view: View, p: V3): P2 => (view === 'side' ? [p[0], p[1]] : view === 'top' ? [p[0], p[2]] : [p[2], p[1]])

const BIN = 0.05

/** Ko'rinishda chizilgan nuqtani yuzaga tushiradi. Uchburchaklar tor ustunlarga ajratilgan: qidiruv tez. */
export class Projector {
  private readonly bins = new Map<number, [number, number, number][]>()
  private readonly m: Patch
  private readonly view: View

  constructor(m: Patch, view: View, keep: (p: V3, n: V3) => boolean) {
    this.m = m
    this.view = view
    for (let i = 0; i < m.tri.length; i += 3) {
      const t: [number, number, number] = [m.tri[i], m.tri[i + 1], m.tri[i + 2]]
      if (!t.every((k) => keep(m.p[k], m.n[k]))) continue
      const a = t.map((k) => flat(view, m.p[k])[0])
      for (let b = Math.floor((Math.min(...a) - 1e-6) / BIN); b <= Math.floor((Math.max(...a) + 1e-6) / BIN); b++) {
        const list = this.bins.get(b)
        if (list) list.push(t)
        else this.bins.set(b, [t])
      }
    }
  }

  private depth(p: V3): number {
    return this.view === 'front' ? p[0] : this.view === 'rear' ? -p[0] : this.view === 'side' ? p[2] : p[1]
  }

  find(a: number, b: number): Spot | null {
    let best: Spot | null = null
    const { p, n } = this.m
    for (const [i, j, k] of this.bins.get(Math.floor(a / BIN)) ?? []) {
      const [A, B, C] = [flat(this.view, p[i]), flat(this.view, p[j]), flat(this.view, p[k])]
      const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
      if (Math.abs(d) < 1e-12) continue
      const s = ((B[1] - C[1]) * (a - C[0]) + (C[0] - B[0]) * (b - C[1])) / d
      const t = ((C[1] - A[1]) * (a - C[0]) + (A[0] - C[0]) * (b - C[1])) / d
      const r = 1 - s - t
      if (s < -1e-6 || t < -1e-6 || r < -1e-6) continue
      const mixed = (q: V3[]): V3 => [0, 1, 2].map((c) => q[i][c] * s + q[j][c] * t + q[k][c] * r) as V3
      const at = mixed(p)
      if (!best || this.depth(at) > this.depth(best.p)) best = { p: at, n: unit(mixed(n)) }
    }
    return best
  }
}
