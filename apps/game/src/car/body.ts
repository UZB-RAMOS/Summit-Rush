import type { Cap, Dent, Shape } from './frame.ts'
import { stations } from './frame.ts'
import { flat, Loft, region, samples, split, tessellate, trace, unit, type Net, type Patch, type Relief, type Sdf, type V3, type View } from './loft.ts'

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

/**
 * Kapot o'rtasi tumshuqda qaysi balandlikda tugashi. Kapot old yuzadan tikroq tushsa, ular uchrashgan
 * joyda zinaga o'xshash pachoq chiqadi, shuning uchun qiyaligi old yuznikidan oshirilmaydi.
 */
function lipHeight({ frame, nose, axles }: Shape): number {
  const [top, shoulder] = [frame.deck[5], frame.belt[6]]
  const face = nose[4] - nose[7]
  const hood = frame.x[1] + nose[7] - axles[0]
  const steep = 0.85 * (top - shoulder) / face
  return Math.max(frame.deck[6], top - steep / (1.5 / hood + 0.85 / face))
}

function bodyNet(s: Shape): Net {
  const across = s.across ?? ACROSS
  const rows = stations(s.frame, s.axles, lipHeight(s))
  const wide = Math.max(...s.frame.w)
  const [front, rear] = s.axles
  const [tail, nose] = s.frame.x
  const { tuck, crease, fender } = s.side
  // Har qator o'z uchigacha teng cho'ziladi: qatorlar tumshuqda bir joyga to'planib, burma hosil qilmaydi.
  const reach = (x: number, q: number) =>
    x > front ? front + (x - front) * (1 + pick(s.nose, q) / (nose - front)) : x < rear ? rear + (x - rear) * (1 - pick(s.tail, q) / (rear - tail)) : x
  return ROWS.map((q) =>
    rows.map(([x, w, sill, h, c]): V3 => {
      const y = pick([sill, sill + 0.02, mix(sill, h, 0.3), mix(sill, h, 0.65), h, mix(h, c, 0.43), mix(h, c, 0.8), c], q)
      const full = clamp((w / wide - 0.55) / 0.35)
      const between = ease(clamp((front - 0.18 - x) / 0.42)) * ease(clamp((x - rear - 0.18) / 0.42))
      const peak = fender[0] * Math.exp(-(((x - front) / 0.4) ** 2)) + fender[1] * Math.exp(-(((x - rear) / 0.46) ** 2))
      const z = w * pick(across, q) - tuck * between * Math.exp(-(((q - 1.95) / 0.62) ** 2)) + crease * full * (FOLD[q] ?? 0)
      return [reach(x, q), y + peak * (LIFT[q] ?? 0), w ? z : 0]
    }),
  )
}

/** G'ildirak hoshiyasi shu masofada asta qanotga singadi. */
const FLARE = 0.34
/** Baland hoshiya ustida aks chizig'i ikki yonga "oqib" tushadi, pachoqqa o'xshaydi. */
const SWELL = 0.35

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
      const t = (Math.hypot(p[0] - s.axles[i], p[1]) - s.arch) / FLARE
      if (t < 1) f += s.side.flare[i] * SWELL * (1 - smooth(clamp(t))) * facing('side', n)
    }
    for (const d of dents) {
      const [a, b] = flat(d.view, p)
      if (a < d.box[0] || a > d.box[1] || b < d.box[2] || b > d.box[3]) continue
      const face = facing(d.view, n)
      if (!face) continue
      const { far, at } = trace(d.path, a, b, d.closed)
      const inside = d.closed && region(d.path, 0)(a, b) < 0
      const t = inside ? 1 : clamp(1 - Math.sqrt(far * far + 5e-5) / d.r)
      const ramp = d.ramp ? smooth(clamp((a - d.ramp[0]) / (d.ramp[1] - d.ramp[0]))) : 1
      // Qirra ikki uchida asta yo'qoladi, aks holda oxirida do'mboq qoladi.
      const ends = d.closed ? 1 : smooth(clamp(at / 0.3)) * smooth(clamp((1 - at) / 0.5))
      f += d.depth * smooth(t) * face * ramp * ends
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

/**
 * Salon to'rining uchi tomning o'rtasiga tushadi: u yerda ustunlar bir nuqtada tutashib, barmoq izidek
 * chuqurcha qoldiradi. Atrofidagi silliq halqaga egri yuza moslanadi va chuqurcha o'rnini egallaydi.
 */
function heal(m: Patch, [cx, cy]: [number, number], r: number): void {
  const terms = (x: number, z: number) => [1, x, x * x, x * x * x, z * z, x * z * z, z * z * z * z]
  const near = m.p.map((p) => (Math.abs(p[1] - cy) < 0.2 ? Math.hypot(p[0] - cx, p[2]) / r : 9))
  const n = 7
  const eq = Array.from({ length: n }, () => new Array<number>(n + 1).fill(0))
  m.p.forEach((p, i) => {
    if (near[i] < 0.75 || near[i] > 1.7) return
    const t = terms((p[0] - cx) / r, p[2] / r)
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) eq[a][b] += t[a] * t[b]
      eq[a][n] += t[a] * p[1]
    }
  })
  for (let a = 0; a < n; a++) {
    let best = a
    for (let b = a + 1; b < n; b++) if (Math.abs(eq[b][a]) > Math.abs(eq[best][a])) best = b
    ;[eq[a], eq[best]] = [eq[best], eq[a]]
    if (Math.abs(eq[a][a]) < 1e-9) return
    for (let b = 0; b < n; b++) if (b !== a) { const k = eq[b][a] / eq[a][a]; for (let c = a; c <= n; c++) eq[b][c] -= k * eq[a][c] }
  }
  const w = eq.map((row, a) => row[n] / row[a])
  const fits = (i: number) => terms((m.p[i][0] - cx) / r, m.p[i][2] / r).reduce((sum, t, a) => sum + t * w[a], 0)
  // Tik burchakli kabinada halqa egri yuzaga to'g'ri kelmaydi: unda chuqurcha ham sezilmaydi.
  if (near.some((d, i) => d >= 0.75 && d <= 1.7 && Math.abs(fits(i) - m.p[i][1]) > 0.006)) return
  m.p.forEach((p, i) => {
    if (near[i] >= 1) return
    const k = 1 - smooth(clamp((near[i] - 0.45) / 0.55))
    const [x, z] = [(p[0] - cx) / r, p[2] / r]
    p[1] += (fits(i) - p[1]) * k
    const fit = unit([-(w[1] + 2 * w[2] * x + 3 * w[3] * x * x + w[5] * z * z) / r, 1, -(2 * w[4] * z + 2 * w[5] * x * z + 4 * w[6] * z * z * z) / r])
    m.n[i] = unit([0, 1, 2].map((c) => m.n[i][c] * (1 - k) + fit[c] * k) as V3)
  })
}

export interface Opening { patch: Patch; loops: V3[][]; normals: V3[][] }
export interface CarSurface {
  /** Kesilmagan kuzov: chiroq va bezaklar shunga tushiriladi. */
  whole: Patch
  /** Oynalari kesilmagan salon. */
  shell: Patch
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
  const whole = tessellate(loft.body, samples(last, (u) => (u < 3 || u >= last - 3 ? 19 : u >= last - 5 ? 12 : 9) * detail), samples(loft.body.vMax, (v) => (v < 1 ? 2 : v > 9 ? 7 : 6) * detail))
  let body = whole
  let cabin = tessellate(loft.cabin, samples(loft.cabin.uMax, () => 12 * detail), samples(loft.cabin.vMax, () => 8 * detail))
  const shell = cabin
  const { x: along, y: up, drop } = shape.cabin
  const top = up.length - 1
  heal(shell, [along[0][top], up[top] - drop[top]], 0.2)
  heal(shell, [along[along.length - 1][top], up[top]], 0.2)
  // Salon etagi kuzov ichida turadi, lekin g'ildirak uyasiga osilib tushmasin.
  for (const x of shape.axles) cabin = split(cabin, (p) => Math.hypot(p[0] - x, p[1]) - shape.arch - 0.03).outside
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
  return { whole, shell, body, lower, cabin, roof, arches, windows, cuts, lamps }
}
