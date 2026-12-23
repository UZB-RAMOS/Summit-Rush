import type { Cap, Dent, Shape } from './frame.ts'
import { stations } from './frame.ts'
import { distance, flat, Loft, region, samples, split, tessellate, type Net, type Patch, type Relief, type Sdf, type V3, type View } from './loft.ts'

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (t: number) => t * t * (3 - 2 * t)
/** Ikkinchi hosilasi ham uzluksiz: chiroq aksi sinmaydi. */
const smooth = (t: number) => t * t * t * (10 - 15 * t + 6 * t * t)

// Asosiy sakkiz qator: ostona osti → ostona → yon → yelka → kapot o'rtasi.
const ACROSS = [0.8, 0.97, 1, 0.985, 0.95, 0.79, 0.44, 0]
/** To'r qatorlari shu asosiy qatorlar orasida: 3,15 va 3,35 yaqin turadi — yon qirra shundan keskin chiqadi. */
const ROWS = [0, 0.9, 1.2, 1.75, 2.35, 2.95, 3.15, 3.35, 3.9, 4.3, 4.8, 5.5, 6.25, 7]
const LIFT: Record<number, number> = { 3.9: 0.3, 4.3: 1, 4.8: 0.95, 5.5: 0.15 }
const FOLD: Record<number, number> = { 2.95: 0.45, 3.15: 1, 3.35: 0.35, 3.9: -0.35 }

function pick(list: number[], q: number): number {
  const i = Math.min(Math.floor(q), list.length - 2)
  return mix(list[i], list[i + 1], q - i)
}

function bodyNet(s: Shape): Net {
  const across = s.across ?? ACROSS
  const rows = stations(s.frame, s.axles)
  const wide = Math.max(...s.frame.w)
  const [front, rear] = s.axles
  const { tuck, crease, fender } = s.side
  return ROWS.map((q) =>
    rows.map(([x, w, sill, h, c, end]): V3 => {
      const y = pick([sill, sill + 0.02, mix(sill, h, 0.3), mix(sill, h, 0.65), h, mix(h, c, 0.43), mix(h, c, 0.8), c], q)
      const full = clamp((w / wide - 0.55) / 0.35)
      const between = ease(clamp((front - 0.18 - x) / 0.42)) * ease(clamp((x - rear - 0.18) / 0.42))
      const peak = fender[0] * Math.exp(-(((x - front) / 0.4) ** 2)) + fender[1] * Math.exp(-(((x - rear) / 0.46) ** 2))
      const z = w * pick(across, q) - tuck * between * Math.exp(-(((q - 1.95) / 0.62) ** 2)) + crease * full * (FOLD[q] ?? 0)
      return [x + (end > 0 ? pick(s.nose, q) : -pick(s.tail, q)) * end, y + peak * (LIFT[q] ?? 0), w ? z : 0]
    }),
  )
}

/** Yuza shu ko'rinishga qanchalik qaragan: chetda siljish asta so'nadi. */
function facing(view: View, n: V3): number {
  const k = view === 'side' ? n[2] : view === 'top' ? n[1] : view === 'front' ? n[0] : -n[0]
  return ease(clamp((k - 0.15) / 0.35))
}

function relief(s: Shape): Relief {
  const dents = s.dents.map((d) => ({ ...d, box: bounds(d) }))
  return (p, n) => {
    let f = 0
    for (let i = 0; i < 2; i++) {
      const t = (Math.hypot(p[0] - s.axles[i], p[1]) - s.arch) / 0.26
      if (t < 1) f += s.side.flare[i] * (1 - smooth(clamp(t))) * facing('side', n)
    }
    for (const d of dents) {
      const [a, b] = flat(d.view, p)
      if (a < d.box[0] || a > d.box[1] || b < d.box[2] || b > d.box[3]) continue
      const face = facing(d.view, n)
      if (!face) continue
      const far = distance(d.path, a, b, d.closed)
      const inside = d.closed && region(d.path, 0)(a, b) < 0
      const t = inside ? 1 : clamp(1 - Math.sqrt(far * far + 5e-5) / d.r)
      const ramp = d.ramp ? ease(clamp((a - d.ramp[0]) / (d.ramp[1] - d.ramp[0]))) : 1
      f += d.depth * (d.closed ? ease(t) : t * t) * face * ramp
    }
    return f
  }
}

function bounds(d: Dent): [number, number, number, number] {
  const [a, b] = [d.path.map((p) => p[0]), d.path.map((p) => p[1])]
  return [Math.min(...a) - d.r, Math.max(...a) + d.r, Math.min(...b) - d.r, Math.max(...b) + d.r]
}

function cabinNet(c: Cap): Net {
  return c.across.map((across, r) =>
    c.x.map((xs, k): V3 => {
      const rear = Math.max(0, 1 - k / 4)
      return [xs[r], c.y[r] - rear * c.drop[r], c.w[k] * across]
    }),
  )
}

export interface Opening { patch: Patch; loops: V3[][]; normals: V3[][] }
export interface CarSurface {
  /** Kesilmagan kuzov: chiroq va bezaklar shunga tushiriladi. */
  whole: Patch
  body: Patch
  /** Kuzovning bo'yalmagan pastki qismi (bo'lsa). */
  lower: Patch | null
  cabin: Patch
  /** Salonning bo'yalgan qismi: ustunlar qora bo'lsa, faqat tom. */
  roof: Patch | null
  arches: Opening[]
  windows: Opening[]
  cuts: Opening[]
  lamps: Opening[]
}

const join = (a: Patch, b: Patch): Patch => ({ p: [...a.p, ...b.p], n: [...a.n, ...b.n], tri: [...a.tri, ...b.tri.map((i) => i + a.p.length)] })

export interface Lofts { body: Loft; cabin: Loft }
export const lofts = (shape: Shape): Lofts => ({ body: new Loft(bodyNet(shape), relief(shape)), cabin: new Loft(cabinNet(shape.cabin)) })

/** Chizilgan soha faqat o'sha tomonga qaragan yuzani kesadi. */
function facet(shape: Shape, view: View, points: [number, number][], round: number): Sdf {
  const inside = region(points, round)
  const [front, rear] = shape.axles
  return (p) => {
    // Chegaradan uzoqda musbat va uzluksiz: kesim qirrasi tishli chiqmaydi.
    const out = view === 'front' ? front + 0.1 - p[0] : view === 'rear' ? p[0] - rear + 0.1 : view === 'side' ? 0.3 - p[2] : -p[1]
    return out > 0 ? out + 0.01 : inside(...flat(view, p))
  }
}

/** detail 1 — kompyuter, 0.7 — telefon. */
export function buildBody(shape: Shape, loft: Lofts, detail: number): CarSurface {
  const last = loft.body.uMax
  const whole = tessellate(loft.body, samples(last, (u) => (u < 3 || u >= last - 3 ? 19 : u >= last - 5 ? 12 : 9) * detail), samples(loft.body.vMax, (v) => (v < 1 ? 2 : v > 10 ? 4 : 6) * detail))
  let body = whole
  let cabin = tessellate(loft.cabin, samples(loft.cabin.uMax, () => 12 * detail), samples(loft.cabin.vMax, () => 8 * detail))
  const open = (from: Patch, sdf: Sdf): [Patch, Opening] => {
    const s = split(from, sdf)
    return [s.outside, { patch: s.inside, loops: s.edges, normals: s.edgeNormals }]
  }
  const carve = (sdf: Sdf): Opening => {
    const [rest, o] = open(body, sdf)
    body = rest
    return o
  }
  const arches = shape.axles.map((x, i) => {
    const w = shape.frame.w[i ? 1 : 3]
    // Yuqorida faqat qanotning tashqi yuzasi kesiladi: past kapot teshilib qolmasin.
    return carve((p) => (p[2] < w * (p[1] > 0.1 ? 0.84 : 0.55) ? 1 : Math.hypot(p[0] - x, p[1]) - shape.arch))
  })
  const cuts = shape.cuts.map((c) => carve(facet(shape, c.view, c.points, c.round ?? 0.015)))
  const lamps = shape.lamps.map((c) => carve(facet(shape, c.view, c.points, c.round ?? 0.012)))
  let lower: Patch | null = null
  if (shape.lower) {
    const line = shape.lower
    const height = (x: number) => {
      let i = 1
      while (i < line.length - 1 && line[i][0] < x) i++
      return mix(line[i - 1][1], line[i][1], clamp((x - line[i - 1][0]) / (line[i][0] - line[i - 1][0])))
    }
    const s = split(body, (p) => p[1] - height(p[0]))
    body = s.outside
    lower = s.inside
  }
  const windows = shape.windows.map((w) => {
    const inside = region(w.points, w.round)
    const [rest, o] = open(cabin, (p) => (w.side && p[2] < 0.3 ? 1 : inside(p[0], p[1])))
    cabin = rest
    return o
  })
  let roof: Patch | null = null
  for (const points of shape.roof ?? []) {
    const inside = region(points, 0.02)
    const s = split(cabin, (p) => inside(p[0], p[1]))
    cabin = s.outside
    roof = roof ? join(roof, s.inside) : s.inside
  }
  return { whole, body, lower, cabin, roof, arches, windows, cuts, lamps }
}
