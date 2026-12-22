import { capsule, circle, Loft, polygon, split, tessellate, type Net, type Patch, type V3 } from './loft.ts'

/** O'q markazlari fizikadagi mashina bilan bir xil (packages/content/src/cars.ts). */
export const FRONT_AXLE = 1.24
export const REAR_AXLE = -1.22
export const ARCH_RADIUS = 0.392

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Kesim: x, yarim kenglik, ostona, yelka va o'rta chiziq balandligi, dum/tumshuq egilishi (−1…1). */
type Station = [x: number, w: number, sill: number, shoulder: number, centre: number, end: number]
// Eshik qismidagi kenglik deyarli tekis: botiq eshik aksni bir nuqtaga yig'ib, butunlay yonib ketadi.
const BODY: Station[] = [
  [-1.94, 0, 0.02, 0.425, 0.491, -1],
  [-1.94, 0.42, 0.0, 0.43, 0.492, -1],
  [-1.9, 0.78, -0.04, 0.45, 0.499, -0.9],
  [-1.66, 0.905, -0.1, 0.49, 0.53, -0.35],
  [-1.22, 0.952, -0.125, 0.515, 0.55, 0],
  [-0.78, 0.943, -0.145, 0.475, 0.515, 0],
  [-0.3, 0.934, -0.15, 0.415, 0.47, 0],
  [0.2, 0.931, -0.15, 0.39, 0.452, 0],
  [0.7, 0.933, -0.145, 0.41, 0.462, 0],
  [1.22, 0.938, -0.125, 0.45, 0.492, 0],
  [1.6, 0.905, -0.12, 0.37, 0.436, 0.35],
  [1.9, 0.76, -0.115, 0.245, 0.394, 0.85],
  [2.03, 0.42, -0.115, 0.15, 0.36, 1],
  [2.05, 0, -0.115, 0.14, 0.349, 1],
]
// Qatorlar: ostona osti → yon → yelka → kapot o'rtasi.
const ACROSS = [0.8, 0.97, 1, 0.985, 0.95, 0.79, 0.44, 0]
const NOSE = [-0.12, -0.02, 0, -0.03, -0.1, -0.205, -0.32, -0.39]
const TAIL = [0.18, 0.1, 0.03, 0, -0.03, 0.05, 0.15, 0.2]

/** Yuqori qatorlar qavariq: kapotda chuqurlik bo'lsa, chiroq aksi halqa bo'lib o'raladi. */
function bodyNet(): Net {
  return ACROSS.map((across, r) =>
    BODY.map(([x, w, s, h, c, end]): V3 => {
      const y = [s, s + 0.02, mix(s, h, 0.3), mix(s, h, 0.65), h, mix(h, c, 0.43), mix(h, c, 0.8), c][r]
      return [x + (end > 0 ? NOSE[r] : -TAIL[r]) * end, y, w * across]
    }),
  )
}

/** Salon: har ustunda pastdan tomga qarab x, y va kenglik. */
const CABIN_X = [
  [-1.66, -1.58, -1.27, -1.0, -0.82, -0.7],
  [-1.62, -1.54, -1.24, -0.98, -0.8, -0.68],
  [-1.32, -1.26, -1.05, -0.86, -0.72, -0.62],
  [-0.92, -0.89, -0.78, -0.66, -0.56, -0.5],
  [-0.4, -0.4, -0.4, -0.38, -0.34, -0.32],
  [0.1, 0.08, 0.0, -0.08, -0.12, -0.14],
  [0.56, 0.52, 0.32, 0.1, 0.02, -0.02],
  [0.88, 0.82, 0.54, 0.26, 0.12, 0.05],
  [1.06, 0.98, 0.66, 0.35, 0.18, 0.08],
  [1.1, 1.02, 0.69, 0.37, 0.2, 0.09],
]
const CABIN_W = [0, 0.42, 0.74, 0.8, 0.8, 0.795, 0.79, 0.73, 0.42, 0]
const CABIN_ACROSS = [1, 0.965, 0.86, 0.69, 0.37, 0]
const CABIN_Y = [0.3, 0.41, 0.61, 0.79, 0.85, 0.865]

function cabinNet(): Net {
  return CABIN_ACROSS.map((across, r) =>
    CABIN_X.map((xs, c): V3 => {
      const rear = Math.max(0, 1 - c / 4)
      return [xs[r], CABIN_Y[r] - rear * [0, 0, 0.0, 0.03, 0.035, 0.03][r], CABIN_W[c] * across]
    }),
  )
}

export const bodyLoft = new Loft(bodyNet())
export const cabinLoft = new Loft(cabinNet())

export interface Opening { patch: Patch; loops: V3[][]; normals: V3[][] }
export interface CoupeSurface {
  body: Patch
  cabin: Patch
  arches: Opening[]
  windows: Opening[]
  intakes: Opening[]
}

export const line = (loft: Loft, v: number, from: number, to: number, n = 14): V3[] =>
  Array.from({ length: n + 1 }, (_, i) => loft.point(mix(from, to, i / n), v))

/** detail 1 — kompyuter, 0.7 — telefon. */
export function buildCoupe(detail: number): CoupeSurface {
  let body = tessellate(bodyLoft, Math.round(168 * detail), Math.round(52 * detail))
  let cabin = tessellate(cabinLoft, Math.round(120 * detail), Math.round(46 * detail))
  const open = (from: Patch, sdf: (p: V3) => number): [Patch, Opening] => {
    const s = split(from, sdf)
    return [s.outside, { patch: s.inside, loops: s.edges, normals: s.edgeNormals }]
  }
  const arches = [FRONT_AXLE, REAR_AXLE].map((x) => {
    const [rest, o] = open(body, circle(x, 0, ARCH_RADIUS, 0.45))
    body = rest
    return o
  })
  // O'rtadagi keng va ikki yondagi havo yo'li.
  const u = bodyLoft.uMax
  const intakes = [capsule(line(bodyLoft, 1.25, u - 0.95, u), 0.044), capsule(line(bodyLoft, 1.45, u - 2.35, u - 1.75), 0.05)].map((sdf) => {
    const [rest, o] = open(body, sdf)
    body = rest
    return o
  })
  const r = 0.022
  const windows = [
    polygon([[0.6, 0.5], [0.22, 0.715], [-0.2, 0.745], [-0.34, 0.5]], r, 0.3), // eshik oynasi
    polygon([[-0.46, 0.505], [-0.33, 0.742], [-0.48, 0.727], [-0.93, 0.52]], r, 0.3), // orqa burchak oynasi
    polygon([[0.78, 0.5], [0.385, 0.735], [1.6, 0.735], [1.6, 0.5]], r), // old oyna
    polygon([[-1.1, 0.585], [-0.74, 0.725], [-2.2, 0.725], [-2.2, 0.585]], 0.014), // orqa oyna
  ].map((sdf) => {
    const [rest, o] = open(cabin, sdf)
    cabin = rest
    return o
  })
  return { body, cabin, arches, windows, intakes }
}
