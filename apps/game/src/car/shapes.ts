import type { CarKey } from '@sr/content'

/** Kesim: x, yarim kenglik, ostona, yelka va o'rta chiziq balandligi, dum/tumshuq egilishi (−1…1). */
type Station = [x: number, w: number, sill: number, shoulder: number, centre: number, end: number]
type P2 = [number, number]

/** Salon to'ri: ustunlar dumdan tumshuqqa, qatorlar kamardan tomga. */
export interface Cap { x: number[][]; w: number[]; across: number[]; y: number[]; drop: number[] }
export interface Window { points: P2[]; round: number; /** Yon oyna: faqat |z| > 0,3 da kesiladi. */ side: boolean }
/** Yuzaga yopishgan chiroq tig'i: v qatori, tumshuqdan (yoki dumdan) u bo'ylab dan–gacha, yarim qalinligi. */
export type Blade = [v: number, from: number, to: number, half: number, open?: boolean]
export type Extra = 'wing' | 'lip' | 'bridge' | 'rack' | 'bar' | 'spare' | 'bed' | 'splitter' | 'fin'

export interface Shape {
  axles: P2
  arch: number
  body: Station[]
  nose: number[]
  tail: number[]
  /** Kesim kengligi qatorlar bo'yicha; berilmasa — yumaloq kuzov. */
  across?: number[]
  cabin: Cap
  windows: Window[]
  intakes: [v: number, from: number, to: number, r: number][]
  head: Blade[]
  rear: Blade[]
  /** Eshik tirqishlari, yon ko'rinishda. */
  gaps: P2[][]
  /** Shu balandlikdan pasti bo'yalmagan. */
  lower?: number
  paint: { color: P3; metal: number; sharp: number; flake: number }
  wheels: { rim: number; width: number; track: number; style: 'fork' | 'blade' | 'twin' | 'disc'; count: number; dark?: boolean }
  /** G'ildirak uyasi hoshiyasi: bo'yoq rangida yoki qora qalin. */
  flare?: number
  caliper: number
  /** Haydovchi va oynachalar joyi, kupega nisbatan siljish. */
  seat: P2
  mirror: P2
  extras: Extra[]
  /** Aks chiziqlarining tezligi (garajda). */
  strip: number
}
type P3 = [number, number, number]

const NOSE = [-0.12, -0.02, 0, -0.03, -0.1, -0.205, -0.32, -0.39]
const TAIL = [0.18, 0.1, 0.03, 0, -0.03, 0.05, 0.15, 0.2]
const SQUARE = [0.9, 0.985, 1, 0.997, 0.985, 0.88, 0.46, 0]
const scale = (list: number[], k: number) => list.map((v) => v * k)

interface CapSpec {
  /** Kamar balandligidagi orqa va old chekka, tomdagi orqa va old chekka. */
  base: P2
  roof: P2
  y: P2
  w: number
  /** Tom orqaga qarab qancha pasayadi. */
  fall?: number
  box?: boolean
}
const ROUND = {
  col: [0, 0.015, 0.12, 0.262, 0.46, 0.66, 0.82, 0.93, 0.986, 1], w: [0, 0.525, 0.925, 1, 1, 0.994, 0.988, 0.913, 0.525, 0],
  x: [0, 0.082, 0.406, 0.7, 0.88, 1], y: [0, 0.195, 0.549, 0.867, 0.973, 1], across: [1, 0.965, 0.86, 0.69, 0.37, 0],
}
const BOX = {
  col: [0, 0.004, 0.03, 0.17, 0.43, 0.68, 0.88, 0.97, 0.995, 1], w: [0, 0.8, 0.985, 1, 1, 1, 0.995, 0.975, 0.78, 0],
  x: [0, 0.08, 0.36, 0.46, 0.72, 1], y: [0, 0.3, 0.87, 0.985, 1, 1], across: [1, 0.985, 0.935, 0.89, 0.5, 0],
}

function cap(c: CapSpec): Cap {
  const k = c.box ? BOX : ROUND
  return {
    x: k.col.map((f) => k.x.map((t) => {
      const rear = c.base[0] + (c.roof[0] - c.base[0]) * t
      const front = c.base[1] + (c.roof[1] - c.base[1]) * t
      return rear + (front - rear) * f
    })),
    w: k.w.map((v) => v * c.w),
    across: k.across,
    y: k.y.map((t) => c.y[0] + (c.y[1] - c.y[0]) * t),
    drop: k.y.map((t) => (t > 0.5 ? (c.fall ?? 0.03) : 0)),
  }
}

/** Old (yoki orqa) oynaning o'rta chizig'i shu balandlikda qaysi x da turadi. */
function edgeX(c: CapSpec, side: 0 | 1, y: number): number {
  const k = c.box ? BOX : ROUND
  const t = (y - c.y[0]) / (c.y[1] - c.y[0])
  let i = 1
  while (i < k.y.length - 1 && k.y[i] < t) i++
  const f = Math.min(1, Math.max(0, (t - k.y[i - 1]) / (k.y[i] - k.y[i - 1])))
  return c.base[side] + (c.roof[side] - c.base[side]) * (k.x[i - 1] + (k.x[i] - k.x[i - 1]) * f)
}

interface GlassSpec {
  y: P2
  /** Old ustun qalinligi: oynaning o'rta chizig'idan old oyna va eshik oynasigacha. */
  front: P2
  /** Eshik ustunlari: [pastki x, yuqori x]. */
  posts: P2[]
  /** Oxirgi yon oynaning orqa chekkasi. */
  back: P2
  /** Orqa oyna: pastki va yuqori chegara, chetdan masofa. */
  rear?: { y: P2; inset: P2 }
}

function glass(c: CapSpec, g: GlassSpec): Window[] {
  const [lo, hi] = g.y
  const at = (y: number, m: number) => edgeX(c, 1, y) - m
  const edges: [P2, P2][] = [] // har oynaning old va orqa chekkasi
  let front: P2 = [at(lo, g.front[1]), at(hi, g.front[1])]
  for (const [bottom, top] of g.posts) {
    edges.push([front, [bottom + 0.045, top + 0.045]])
    front = [bottom - 0.045, top - 0.045]
  }
  edges.push([front, g.back])
  const out: Window[] = edges.map(([a, b]) => ({ points: [[a[0], lo], [a[1], hi], [b[1], hi], [b[0], lo]], round: 0.022, side: true }))
  out.push({ points: [[at(lo, g.front[0]), lo], [at(hi, g.front[0]), hi + 0.015], [4, hi + 0.015], [4, lo]], round: 0.022, side: false })
  if (g.rear) {
    const { y, inset } = g.rear
    out.push({ points: [[edgeX(c, 0, y[0]) + inset[0], y[0]], [edgeX(c, 0, y[1]) + inset[1], y[1]], [-4, y[1]], [-4, y[0]]], round: 0.014, side: false })
  }
  return out
}

/** Eshik chizig'i: old va orqa chekka, yuqori va pastki balandlik. */
const door = (front: number, rear: number, top: number, bottom: number): P2[] =>
  [[front, top], [front + 0.07, (top + bottom) / 2 + 0.03], [front, bottom], [rear + 0.1, bottom], [rear, (top + bottom) / 2 - 0.05], [rear + 0.08, top]]

const sedanCap: CapSpec = { base: [-1.92, 1.22], roof: [-0.95, 0.12], y: [0.38, 1.075], w: 0.78, fall: 0.03 }
const pickupCap: CapSpec = { base: [-0.98, 1.2], roof: [-0.72, 0.42], y: [0.56, 1.42], w: 0.86, fall: 0.01, box: true }
const driftCap: CapSpec = { base: [-1.98, 1.24], roof: [-0.88, 0.06], y: [0.36, 0.975], w: 0.82, fall: 0.03 }
const solenneCap: CapSpec = { base: [-2.28, 1.3], roof: [-0.9, 0.2], y: [0.38, 1.075], w: 0.83, fall: 0.05 }
const regentCap: CapSpec = { base: [-2.02, 1.3], roof: [-1.3, 0.3], y: [0.42, 1.17], w: 0.84, fall: 0.03 }
const hyperCap: CapSpec = { base: [-1.95, 1.5], roof: [-0.55, 0.12], y: [0.26, 0.8], w: 0.78, fall: 0.03 }
const fiammaCap: CapSpec = { base: [-1.7, 1.22], roof: [-0.55, 0.1], y: [0.26, 0.85], w: 0.75, fall: 0.03 }
const monolitCap: CapSpec = { base: [-2.3, 1.12], roof: [-2.02, 0.42], y: [0.6, 1.53], w: 0.93, fall: 0.01, box: true }
const piumaCap: CapSpec = { base: [-1.72, 1.3], roof: [-0.5, 0.22], y: [0.22, 0.81], w: 0.74, fall: 0.03 }
const tovronCap: CapSpec = { base: [-2.05, 1.32], roof: [-0.75, 0.16], y: [0.24, 0.845], w: 0.8, fall: 0.035 }

export const SHAPES: Record<CarKey, Shape> = {
  /** Past tumshuq, ikki ko'tarilgan qanot, torayuvchi dum. */
  cityCoupe: {
    axles: [1.24, -1.22], arch: 0.392,
    // Eshik qismidagi kenglik deyarli tekis: botiq eshik aksni bir nuqtaga yig'ib, butunlay yonib ketadi.
    body: [
      [-1.94, 0, 0.02, 0.425, 0.491, -1], [-1.94, 0.42, 0.0, 0.43, 0.492, -1], [-1.9, 0.78, -0.04, 0.45, 0.499, -0.9],
      [-1.66, 0.905, -0.1, 0.49, 0.53, -0.35], [-1.22, 0.952, -0.125, 0.515, 0.55, 0], [-0.78, 0.943, -0.145, 0.475, 0.515, 0],
      [-0.3, 0.934, -0.15, 0.415, 0.47, 0], [0.2, 0.931, -0.15, 0.39, 0.452, 0], [0.7, 0.933, -0.145, 0.41, 0.462, 0],
      [1.22, 0.938, -0.125, 0.45, 0.492, 0], [1.6, 0.905, -0.12, 0.37, 0.436, 0.35], [1.9, 0.76, -0.115, 0.245, 0.394, 0.85],
      [2.03, 0.42, -0.115, 0.15, 0.36, 1], [2.05, 0, -0.115, 0.14, 0.349, 1],
    ],
    nose: NOSE, tail: TAIL,
    cabin: {
      x: [
        [-1.66, -1.58, -1.27, -1.0, -0.82, -0.7], [-1.62, -1.54, -1.24, -0.98, -0.8, -0.68], [-1.32, -1.26, -1.05, -0.86, -0.72, -0.62],
        [-0.92, -0.89, -0.78, -0.66, -0.56, -0.5], [-0.4, -0.4, -0.4, -0.38, -0.34, -0.32], [0.1, 0.08, 0.0, -0.08, -0.12, -0.14],
        [0.56, 0.52, 0.32, 0.1, 0.02, -0.02], [0.88, 0.82, 0.54, 0.26, 0.12, 0.05], [1.06, 0.98, 0.66, 0.35, 0.18, 0.08], [1.1, 1.02, 0.69, 0.37, 0.2, 0.09],
      ],
      w: [0, 0.42, 0.74, 0.8, 0.8, 0.795, 0.79, 0.73, 0.42, 0],
      across: [1, 0.965, 0.86, 0.69, 0.37, 0], y: [0.3, 0.41, 0.61, 0.79, 0.85, 0.865], drop: [0, 0, 0, 0.03, 0.035, 0.03],
    },
    windows: [
      { points: [[0.6, 0.5], [0.22, 0.715], [-0.2, 0.745], [-0.34, 0.5]], round: 0.022, side: true }, // eshik oynasi
      { points: [[-0.46, 0.505], [-0.33, 0.742], [-0.48, 0.727], [-0.93, 0.52]], round: 0.022, side: true }, // orqa burchak oynasi
      { points: [[0.78, 0.5], [0.385, 0.735], [1.6, 0.735], [1.6, 0.5]], round: 0.022, side: false }, // old oyna
      { points: [[-1.1, 0.585], [-0.74, 0.725], [-2.2, 0.725], [-2.2, 0.585]], round: 0.014, side: false }, // orqa oyna
    ],
    // O'rtadagi keng va ikki yondagi havo yo'li.
    intakes: [[1.25, 0.95, 0, 0.044], [1.45, 2.35, 1.75, 0.05]],
    head: [[4.05, 1.35, 2.75, 0.1], [3.35, 1.5, 2.05, 0.07]],
    rear: [[3.45, 0, 2.1, 0.085, true]],
    gaps: [[[0.66, 0.5], [0.74, 0.18], [0.66, -0.085], [-0.42, -0.085], [-0.53, 0.12], [-0.43, 0.5]]],
    paint: { color: [0.2623, 0.0018, 0.0052], metal: 0.45, sharp: 0.012, flake: 0.55 },
    wheels: { rim: 0.236, width: 0.238, track: 0.725, style: 'fork', count: 5 },
    caliper: 0xd8a514, seat: [0, 0], mirror: [0.52, 0.53], extras: [], strip: 1.2,
  },
  /** Oddiy, tik va tushunarli: uch hajmli kuzov, to'rt eshik. */
  sedan: {
    axles: [1.36, -1.34], arch: 0.395,
    body: [
      [-2.3, 0, 0.0, 0.5, 0.57, -1], [-2.3, 0.46, -0.02, 0.505, 0.575, -1], [-2.25, 0.78, -0.05, 0.525, 0.585, -0.9],
      [-1.95, 0.878, -0.1, 0.55, 0.605, -0.35], [-1.36, 0.905, -0.13, 0.555, 0.61, 0], [-0.8, 0.902, -0.15, 0.54, 0.58, 0],
      [-0.25, 0.9, -0.155, 0.525, 0.56, 0], [0.3, 0.899, -0.155, 0.515, 0.55, 0], [0.85, 0.899, -0.15, 0.505, 0.55, 0],
      [1.36, 0.9, -0.135, 0.49, 0.545, 0], [1.78, 0.872, -0.13, 0.425, 0.505, 0.3], [2.1, 0.76, -0.125, 0.33, 0.46, 0.8],
      [2.23, 0.46, -0.125, 0.25, 0.42, 1], [2.25, 0, -0.125, 0.24, 0.41, 1],
    ],
    nose: scale(NOSE, 0.72), tail: scale(TAIL, 0.6),
    cabin: cap(sedanCap),
    windows: glass(sedanCap, { y: [0.6, 0.915], front: [0.09, 0.28], posts: [[-0.12, -0.14]], back: [-1.06, -0.86], rear: { y: [0.68, 0.9], inset: [0.2, 0.3] } }),
    intakes: [[1.3, 1.1, 0, 0.05], [3.0, 1.0, 0, 0.028]],
    head: [[3.55, 1.35, 2.45, 0.16]],
    rear: [[3.6, 1.0, 2.35, 0.17]],
    gaps: [door(0.8, -0.13, 0.54, -0.1), [[-0.13, 0.54], [-0.13, -0.1], [-0.78, -0.1], [-1.0, 0.12], [-0.95, 0.54]]],
    paint: { color: [0.3, 0.36, 0.41], metal: 0.6, sharp: 0.02, flake: 0.6 },
    wheels: { rim: 0.226, width: 0.22, track: 0.7, style: 'blade', count: 10 },
    caliper: 0x55585c, seat: [0.08, 0.17], mirror: [0.76, 0.62], extras: [], strip: 1,
  },
  /** Baland pikap: qisqa kabina, uzun yukxona, qora g'ildirak hoshiyalari. */
  offroad: {
    axles: [1.5, -1.5], arch: 0.5,
    body: [
      [-2.52, 0, 0.0, 0.66, 0.7, -1], [-2.52, 0.7, -0.01, 0.665, 0.702, -1], [-2.49, 0.9, -0.02, 0.672, 0.705, -0.8],
      [-2.1, 0.945, -0.05, 0.68, 0.71, -0.2], [-1.5, 0.95, -0.06, 0.68, 0.71, 0], [-0.9, 0.945, -0.08, 0.68, 0.71, 0],
      [-0.3, 0.94, -0.085, 0.68, 0.71, 0], [0.35, 0.94, -0.085, 0.68, 0.71, 0], [1.0, 0.94, -0.08, 0.68, 0.725, 0],
      [1.5, 0.945, -0.05, 0.67, 0.74, 0], [1.98, 0.94, -0.03, 0.635, 0.72, 0.2], [2.31, 0.895, -0.01, 0.565, 0.68, 0.7],
      [2.39, 0.68, -0.01, 0.53, 0.66, 1], [2.4, 0, -0.01, 0.525, 0.655, 1],
    ],
    nose: scale(NOSE, 0.42), tail: scale(TAIL, 0.2), across: SQUARE,
    cabin: cap(pickupCap),
    windows: glass(pickupCap, { y: [0.79, 1.22], front: [0.07, 0.21], posts: [[-0.02, -0.03]], back: [-0.74, -0.7], rear: { y: [0.84, 1.18], inset: [0.1, 0.12] } }),
    intakes: [[1.5, 1.2, 0, 0.06], [3.1, 1.15, 0, 0.055]],
    head: [[3.45, 1.45, 2.05, 0.3]],
    rear: [[3.0, 1.2, 1.7, 0.55]],
    gaps: [door(0.9, 0.0, 0.69, -0.04), [[-0.02, 0.69], [-0.02, -0.04], [-0.72, -0.04], [-0.86, 0.2], [-0.84, 0.69]]],
    lower: 0.09,
    paint: { color: [0.5, 0.23, 0.03], metal: 0.2, sharp: 0.03, flake: 0.25 },
    wheels: { rim: 0.225, width: 0.28, track: 0.76, style: 'disc', count: 8, dark: true },
    flare: 0.034, caliper: 0x55585c, seat: [0.14, 0.5], mirror: [0.8, 0.86], extras: ['bar', 'bed'], strip: 0.9,
  },
  /** Keng yelkali kupe: uzun kapot, orqa qanotlar kengroq, dumida lab. */
  drift: {
    axles: [1.42, -1.41], arch: 0.425,
    body: [
      [-2.36, 0, -0.02, 0.5, 0.585, -1], [-2.36, 0.46, -0.04, 0.505, 0.588, -1], [-2.3, 0.83, -0.08, 0.525, 0.595, -0.9],
      [-1.98, 0.962, -0.14, 0.565, 0.625, -0.35], [-1.42, 1.0, -0.17, 0.585, 0.645, 0], [-0.88, 0.972, -0.2, 0.52, 0.585, 0],
      [-0.32, 0.952, -0.21, 0.462, 0.53, 0], [0.26, 0.946, -0.21, 0.44, 0.51, 0], [0.84, 0.95, -0.205, 0.455, 0.52, 0],
      [1.42, 0.962, -0.18, 0.49, 0.55, 0], [1.84, 0.93, -0.17, 0.415, 0.49, 0.35], [2.18, 0.79, -0.165, 0.3, 0.44, 0.85],
      [2.33, 0.46, -0.165, 0.2, 0.4, 1], [2.35, 0, -0.165, 0.19, 0.385, 1],
    ],
    nose: scale(NOSE, 1.05), tail: TAIL,
    cabin: cap(driftCap),
    windows: glass(driftCap, { y: [0.585, 0.835], front: [0.09, 0.28], posts: [[-0.42, -0.36]], back: [-1.08, -0.72], rear: { y: [0.7, 0.83], inset: [0.24, 0.34] } }),
    intakes: [[1.3, 1.25, 0, 0.055], [1.7, 2.45, 1.8, 0.06]],
    head: [[3.95, 1.45, 2.2, 0.06], [3.62, 1.4, 2.45, 0.06], [3.29, 1.35, 1.95, 0.06]],
    rear: [[3.7, 0.9, 2.5, 0.07], [3.25, 0.9, 2.1, 0.07]],
    gaps: [door(0.82, -0.5, 0.52, -0.13)],
    paint: { color: [0.48, 0.03, 0.04], metal: 0.45, sharp: 0.012, flake: 0.5 },
    wheels: { rim: 0.268, width: 0.28, track: 0.765, style: 'twin', count: 6 },
    caliper: 0x2b6bd0, seat: [-0.04, 0.09], mirror: [0.66, 0.6], extras: ['lip', 'splitter'], strip: 1.35,
  },
  /** To'rt eshikli uzun yoy: tom chizig'i dumgacha uzluksiz tushadi. */
  solenne: {
    axles: [1.48, -1.47], arch: 0.425,
    body: [
      [-2.46, 0, 0.0, 0.47, 0.55, -1], [-2.46, 0.44, -0.02, 0.475, 0.555, -1], [-2.4, 0.8, -0.07, 0.5, 0.57, -0.9],
      [-2.06, 0.93, -0.16, 0.545, 0.615, -0.35], [-1.48, 0.985, -0.19, 0.575, 0.65, 0], [-0.92, 0.97, -0.215, 0.545, 0.61, 0],
      [-0.33, 0.962, -0.225, 0.52, 0.575, 0], [0.28, 0.96, -0.225, 0.505, 0.56, 0], [0.88, 0.96, -0.22, 0.495, 0.555, 0],
      [1.48, 0.962, -0.2, 0.49, 0.56, 0], [1.92, 0.93, -0.19, 0.41, 0.5, 0.35], [2.27, 0.8, -0.185, 0.3, 0.44, 0.85],
      [2.43, 0.46, -0.185, 0.21, 0.4, 1], [2.45, 0, -0.185, 0.2, 0.385, 1],
    ],
    nose: scale(NOSE, 0.95), tail: scale(TAIL, 1.15),
    cabin: cap(solenneCap),
    windows: glass(solenneCap, { y: [0.615, 0.92], front: [0.09, 0.29], posts: [[-0.08, -0.1]], back: [-1.42, -0.86], rear: { y: [0.72, 0.9], inset: [0.26, 0.4] } }),
    intakes: [[1.2, 1.3, 0, 0.04], [2.4, 0.95, 0, 0.03]],
    head: [[3.85, 0, 2.5, 0.05, true]],
    rear: [[3.9, 0, 2.5, 0.05, true]],
    gaps: [door(0.9, -0.08, 0.54, -0.16), [[-0.08, 0.54], [-0.08, -0.16], [-0.9, -0.16], [-1.1, 0.1], [-1.02, 0.56]]],
    paint: { color: [0.38, 0.02, 0.06], metal: 0.5, sharp: 0.011, flake: 0.55 },
    wheels: { rim: 0.272, width: 0.27, track: 0.75, style: 'blade', count: 14 },
    caliper: 0xc9ced2, seat: [0.08, 0.18], mirror: [0.8, 0.64], extras: [], strip: 1.3,
  },
  /** Uch hajmli uzun limuzin: tik tumshuq, uzun kapot, orqa o'rindiq ustida qalin ustun. */
  regent: {
    axles: [1.62, -1.6], arch: 0.445,
    body: [
      [-2.7, 0, 0.0, 0.53, 0.6, -1], [-2.7, 0.5, -0.02, 0.535, 0.605, -1], [-2.65, 0.82, -0.06, 0.555, 0.615, -0.9],
      [-2.3, 0.93, -0.13, 0.58, 0.64, -0.3], [-1.6, 0.965, -0.17, 0.6, 0.655, 0], [-0.98, 0.962, -0.195, 0.6, 0.645, 0],
      [-0.33, 0.96, -0.2, 0.6, 0.64, 0], [0.33, 0.96, -0.2, 0.6, 0.645, 0], [1.0, 0.96, -0.195, 0.6, 0.655, 0],
      [1.62, 0.96, -0.17, 0.595, 0.67, 0], [2.1, 0.935, -0.16, 0.565, 0.655, 0.2], [2.45, 0.86, -0.15, 0.5, 0.625, 0.7],
      [2.56, 0.6, -0.15, 0.455, 0.6, 1], [2.58, 0, -0.15, 0.445, 0.59, 1],
    ],
    nose: scale(NOSE, 0.45), tail: scale(TAIL, 0.5), across: [0.86, 0.98, 1, 0.995, 0.975, 0.85, 0.46, 0],
    cabin: cap(regentCap),
    windows: glass(regentCap, { y: [0.705, 1.0], front: [0.09, 0.28], posts: [[0.1, 0.08]], back: [-1.12, -1.0], rear: { y: [0.78, 0.98], inset: [0.16, 0.22] } }),
    intakes: [[1.35, 1.0, 0, 0.045], [2.55, 0.62, 0, 0.032], [3.05, 0.62, 0, 0.032]],
    head: [[3.6, 1.35, 2.1, 0.13], [3.15, 1.35, 1.9, 0.05]],
    rear: [[3.1, 1.2, 1.6, 0.42]],
    gaps: [door(1.02, 0.09, 0.62, -0.14), [[0.09, 0.62], [0.09, -0.14], [-0.98, -0.14], [-1.2, 0.14], [-1.14, 0.62]]],
    paint: { color: [0.012, 0.085, 0.06], metal: 0.55, sharp: 0.01, flake: 0.5 },
    wheels: { rim: 0.285, width: 0.26, track: 0.755, style: 'disc', count: 12 },
    caliper: 0x8d9196, seat: [0.24, 0.24], mirror: [0.92, 0.73], extras: [], strip: 0.95,
  },
  /** Bitta toshdan kesilgandek yo'ltanlamas: tik oynalar, tekis tom, qalin qora belbog'. */
  monolit: {
    axles: [1.45, -1.44], arch: 0.475,
    body: [
      [-2.32, 0, -0.05, 0.7, 0.76, -1], [-2.32, 0.72, -0.06, 0.705, 0.762, -1], [-2.29, 0.93, -0.08, 0.712, 0.765, -0.8],
      [-1.95, 0.985, -0.12, 0.72, 0.77, -0.2], [-1.45, 0.995, -0.13, 0.725, 0.77, 0], [-0.88, 0.99, -0.15, 0.73, 0.77, 0],
      [-0.3, 0.985, -0.155, 0.73, 0.77, 0], [0.3, 0.985, -0.155, 0.73, 0.77, 0], [0.9, 0.985, -0.15, 0.725, 0.775, 0],
      [1.45, 0.99, -0.13, 0.715, 0.785, 0], [1.92, 0.985, -0.12, 0.7, 0.775, 0.15], [2.24, 0.95, -0.11, 0.66, 0.755, 0.7],
      [2.3, 0.76, -0.11, 0.635, 0.745, 1], [2.31, 0, -0.11, 0.63, 0.74, 1],
    ],
    nose: scale(NOSE, 0.3), tail: scale(TAIL, 0.12), across: SQUARE,
    cabin: cap(monolitCap),
    windows: glass(monolitCap, { y: [0.84, 1.33], front: [0.07, 0.22], posts: [[0.0, -0.01], [-0.98, -0.98]], back: [-1.98, -1.94], rear: { y: [0.88, 1.28], inset: [0.08, 0.1] } }),
    intakes: [[1.4, 1.35, 0, 0.05], [2.3, 1.2, 0, 0.04], [3.0, 1.2, 0, 0.04]],
    head: [[3.75, 1.35, 2.3, 0.1], [3.3, 1.35, 1.75, 0.1]],
    rear: [[2.85, 1.25, 1.55, 0.75]],
    gaps: [door(0.85, 0.02, 0.74, -0.09), [[0.0, 0.74], [0.0, -0.09], [-0.82, -0.09], [-1.02, 0.2], [-0.98, 0.74]]],
    lower: 0.05,
    paint: { color: [0.07, 0.084, 0.098], metal: 0.5, sharp: 0.018, flake: 0.4 },
    wheels: { rim: 0.29, width: 0.29, track: 0.8, style: 'twin', count: 5, dark: true },
    flare: 0.028, caliper: 0xb01218, seat: [0.18, 0.55], mirror: [0.86, 0.92], extras: ['rack', 'spare'], strip: 1.15,
  },
  /** Pona: tumshuqdan tomga bitta to'g'ri chiziq, kesik dum, qirrali yelka. */
  hyper: {
    axles: [1.36, -1.34], arch: 0.414,
    body: [
      [-2.14, 0, 0.02, 0.55, 0.62, -1], [-2.14, 0.62, 0.0, 0.555, 0.622, -1], [-2.1, 0.92, -0.05, 0.565, 0.628, -0.85],
      [-1.82, 1.01, -0.17, 0.575, 0.632, -0.25], [-1.34, 1.035, -0.21, 0.565, 0.625, 0], [-0.84, 1.01, -0.235, 0.5, 0.575, 0],
      [-0.3, 0.98, -0.245, 0.435, 0.51, 0], [0.25, 0.968, -0.245, 0.405, 0.465, 0], [0.8, 0.972, -0.24, 0.425, 0.455, 0],
      [1.36, 0.985, -0.22, 0.475, 0.475, 0], [1.78, 0.955, -0.215, 0.345, 0.385, 0.3], [2.14, 0.85, -0.21, 0.17, 0.275, 0.8],
      [2.32, 0.6, -0.21, 0.06, 0.2, 1], [2.34, 0, -0.21, 0.05, 0.185, 1],
    ],
    nose: scale(NOSE, 1.25), tail: scale(TAIL, 0.35), across: [0.86, 0.975, 1, 0.995, 0.97, 0.84, 0.46, 0],
    cabin: cap(hyperCap),
    windows: glass(hyperCap, { y: [0.5, 0.69], front: [0.08, 0.26], posts: [], back: [-0.72, -0.36], rear: { y: [0.66, 0.7], inset: [0.3, 0.36] } }),
    intakes: [[1.3, 1.4, 0, 0.05], [2.75, 7.4, 7.95, 0.07], [2.0, 7.5, 7.95, 0.05]],
    head: [[4.2, 1.35, 2.45, 0.05], [3.5, 1.3, 1.8, 0.05]],
    rear: [[3.6, 0, 2.2, 0.06, true], [2.9, 1.1, 1.9, 0.06]],
    gaps: [door(0.76, -0.46, 0.45, -0.17)],
    paint: { color: [0.008, 0.2, 0.21], metal: 0.55, sharp: 0.009, flake: 0.6 },
    wheels: { rim: 0.275, width: 0.3, track: 0.775, style: 'twin', count: 5, dark: true },
    caliper: 0xf0a020, seat: [0.1, -0.03], mirror: [0.68, 0.5], extras: ['lip', 'splitter'], strip: 1.5,
  },
  /** Oquvchan yengil kupe: baland old qanotlar, qisqa dum, orqa yelkada bitta uzun to'lqin. */
  fiamma: {
    axles: [1.3, -1.29], arch: 0.404,
    body: [
      [-1.98, 0, 0.0, 0.43, 0.52, -1], [-1.98, 0.42, -0.02, 0.435, 0.525, -1], [-1.93, 0.8, -0.07, 0.465, 0.54, -0.9],
      [-1.7, 0.955, -0.16, 0.52, 0.585, -0.35], [-1.29, 1.0, -0.19, 0.55, 0.615, 0], [-0.82, 0.965, -0.215, 0.475, 0.55, 0],
      [-0.3, 0.925, -0.225, 0.395, 0.465, 0], [0.22, 0.912, -0.225, 0.37, 0.425, 0], [0.75, 0.925, -0.22, 0.44, 0.475, 0],
      [1.3, 0.95, -0.2, 0.515, 0.53, 0], [1.66, 0.905, -0.19, 0.41, 0.46, 0.35], [1.95, 0.76, -0.185, 0.25, 0.375, 0.85],
      [2.1, 0.42, -0.185, 0.13, 0.32, 1], [2.12, 0, -0.185, 0.12, 0.305, 1],
    ],
    nose: scale(NOSE, 1.1), tail: scale(TAIL, 1.1),
    cabin: cap(fiammaCap),
    windows: glass(fiammaCap, { y: [0.505, 0.735], front: [0.08, 0.25], posts: [], back: [-0.7, -0.4], rear: { y: [0.63, 0.73], inset: [0.26, 0.36] } }),
    intakes: [[1.3, 1.6, 0.7, 0.05], [2.7, 7.4, 7.8, 0.06]],
    head: [[4.3, 1.5, 2.6, 0.085]],
    rear: [[3.6, 1.3, 1.62, 0.2], [3.6, 1.95, 2.2, 0.17]],
    gaps: [door(0.72, -0.42, 0.44, -0.14)],
    paint: { color: [0.72, 0.075, 0.006], metal: 0.4, sharp: 0.011, flake: 0.5 },
    wheels: { rim: 0.262, width: 0.27, track: 0.745, style: 'fork', count: 6 },
    caliper: 0xe8d23a, seat: [0.06, -0.02], mirror: [0.58, 0.51], extras: ['lip'], strip: 1.6,
  },
  /** Tomchi shaklidagi shisha kabina, keng orqa yelkalar, ochiq karbon pastki qism. */
  piuma: {
    axles: [1.4, -1.39], arch: 0.412,
    body: [
      [-2.24, 0, -0.02, 0.42, 0.51, -1], [-2.24, 0.46, -0.04, 0.425, 0.515, -1], [-2.18, 0.84, -0.09, 0.455, 0.53, -0.9],
      [-1.88, 1.01, -0.19, 0.51, 0.575, -0.35], [-1.39, 1.065, -0.22, 0.535, 0.6, 0], [-0.87, 1.02, -0.245, 0.45, 0.53, 0],
      [-0.32, 0.965, -0.255, 0.355, 0.44, 0], [0.25, 0.95, -0.255, 0.33, 0.4, 0], [0.82, 0.97, -0.25, 0.43, 0.475, 0],
      [1.4, 1.0, -0.23, 0.53, 0.55, 0], [1.8, 0.95, -0.22, 0.4, 0.465, 0.35], [2.1, 0.79, -0.215, 0.21, 0.36, 0.85],
      [2.24, 0.44, -0.215, 0.09, 0.29, 1], [2.26, 0, -0.215, 0.08, 0.275, 1],
    ],
    nose: scale(NOSE, 1.15), tail: scale(TAIL, 1.2),
    cabin: cap(piumaCap),
    windows: glass(piumaCap, { y: [0.485, 0.7], front: [0.08, 0.24], posts: [], back: [-0.5, -0.24], rear: { y: [0.6, 0.7], inset: [0.3, 0.42] } }),
    intakes: [[1.3, 1.3, 0, 0.045], [2.6, 7.35, 7.75, 0.075]],
    head: [[4.35, 1.7, 2.35, 0.075], [3.95, 1.6, 2.1, 0.075]],
    rear: [[3.75, 1.25, 1.75, 0.13], [3.35, 1.25, 1.6, 0.13]],
    gaps: [door(0.78, -0.42, 0.44, -0.16)],
    lower: -0.05,
    paint: { color: [0.58, 0.52, 0.44], metal: 0.55, sharp: 0.01, flake: 0.65 },
    wheels: { rim: 0.272, width: 0.29, track: 0.785, style: 'fork', count: 7 },
    caliper: 0x1f7a5a, seat: [0.1, -0.05], mirror: [0.62, 0.5], extras: ['wing', 'splitter', 'fin'], strip: 1.45,
  },
  /** Uzun dumli yaxlit giperkar: pichoqdek tumshuq, dumida ko'prikli qanot. */
  tovron: {
    axles: [1.36, -1.35], arch: 0.424,
    body: [
      [-2.52, 0, 0.03, 0.4, 0.47, -1], [-2.52, 0.5, 0.01, 0.405, 0.475, -1], [-2.46, 0.86, -0.05, 0.43, 0.49, -0.9],
      [-2.05, 1.03, -0.19, 0.5, 0.56, -0.35], [-1.37, 1.095, -0.23, 0.55, 0.62, 0], [-0.85, 1.07, -0.255, 0.485, 0.57, 0],
      [-0.3, 1.035, -0.265, 0.405, 0.49, 0], [0.26, 1.02, -0.265, 0.375, 0.445, 0], [0.82, 1.025, -0.26, 0.45, 0.495, 0],
      [1.36, 1.035, -0.24, 0.54, 0.565, 0], [1.78, 0.98, -0.235, 0.4, 0.475, 0.35], [2.13, 0.83, -0.23, 0.22, 0.38, 0.85],
      [2.29, 0.5, -0.23, 0.1, 0.32, 1], [2.31, 0, -0.23, 0.09, 0.305, 1],
    ],
    nose: scale(NOSE, 1.1), tail: scale(TAIL, 1.3),
    cabin: cap(tovronCap),
    windows: glass(tovronCap, { y: [0.525, 0.735], front: [0.09, 0.28], posts: [], back: [-0.72, -0.4], rear: { y: [0.64, 0.73], inset: [0.36, 0.5] } }),
    intakes: [[1.25, 1.5, 0, 0.05], [2.7, 7.35, 7.8, 0.085]],
    head: [[4.1, 1.45, 2.3, 0.045], [3.85, 1.42, 2.2, 0.045], [3.6, 1.39, 2.1, 0.045], [3.35, 1.36, 2.0, 0.045]],
    rear: [[3.7, 0, 2.6, 0.045, true], [3.35, 0, 2.3, 0.045, true]],
    gaps: [door(0.78, -0.5, 0.48, -0.18)],
    paint: { color: [0.04, 0.1, 0.26], metal: 0.6, sharp: 0.008, flake: 0.7 },
    wheels: { rim: 0.28, width: 0.31, track: 0.8, style: 'blade', count: 9, dark: true },
    caliper: 0x35b4e8, seat: [0.06, -0.02], mirror: [0.68, 0.53], extras: ['bridge', 'splitter'], strip: 1.55,
  },
}
