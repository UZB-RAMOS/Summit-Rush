import { capsule, circle, Loft, polygon, split, tessellate, type Net, type Patch, type V3 } from './loft.ts'
import type { Cap, Shape } from './shapes.ts'

const mix = (a: number, b: number, t: number) => a + (b - a) * t

// Qatorlar: ostona osti → yon → yelka → kapot o'rtasi.
const ACROSS = [0.8, 0.97, 1, 0.985, 0.95, 0.79, 0.44, 0]

/** Yuqori qatorlar qavariq: kapotda chuqurlik bo'lsa, chiroq aksi halqa bo'lib o'raladi. */
function bodyNet(s: Shape): Net {
  return (s.across ?? ACROSS).map((across, r) =>
    s.body.map(([x, w, sill, h, c, end]): V3 => {
      const y = [sill, sill + 0.02, mix(sill, h, 0.3), mix(sill, h, 0.65), h, mix(h, c, 0.43), mix(h, c, 0.8), c][r]
      return [x + (end > 0 ? s.nose[r] : -s.tail[r]) * end, y, w * across]
    }),
  )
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
  body: Patch
  /** Kuzovning bo'yalmagan pastki qismi (bo'lsa). */
  lower: Patch | null
  cabin: Patch
  arches: Opening[]
  windows: Opening[]
  intakes: Opening[]
}

export const line = (loft: Loft, v: number, from: number, to: number, n = 14): V3[] =>
  Array.from({ length: n + 1 }, (_, i) => loft.point(mix(from, to, i / n), v))

export interface Lofts { body: Loft; cabin: Loft }
export const lofts = (shape: Shape): Lofts => ({ body: new Loft(bodyNet(shape)), cabin: new Loft(cabinNet(shape.cabin)) })

/** detail 1 — kompyuter, 0.7 — telefon. */
export function buildBody(shape: Shape, loft: Lofts, detail: number): CarSurface {
  let body = tessellate(loft.body, Math.round(168 * detail), Math.round(52 * detail))
  let cabin = tessellate(loft.cabin, Math.round(120 * detail), Math.round(46 * detail))
  const open = (from: Patch, sdf: (p: V3) => number): [Patch, Opening] => {
    const s = split(from, sdf)
    return [s.outside, { patch: s.inside, loops: s.edges, normals: s.edgeNormals }]
  }
  const arches = shape.axles.map((x) => {
    const [rest, o] = open(body, circle(x, 0, shape.arch, 0.45))
    body = rest
    return o
  })
  // Old havo yo'llari: u tumshuqdan orqaga hisoblanadi.
  const u = loft.body.uMax
  const intakes = shape.intakes.map(([v, from, to, r]) => {
    const [rest, o] = open(body, capsule(line(loft.body, v, u - from, u - to), r))
    body = rest
    return o
  })
  let lower: Patch | null = null
  if (shape.lower !== undefined) {
    const at = shape.lower
    const s = split(body, (p) => p[1] - at)
    body = s.outside
    lower = s.inside
  }
  const windows = shape.windows.map((w) => {
    const [rest, o] = open(cabin, polygon(w.points, w.round, w.side ? 0.3 : -1))
    cabin = rest
    return o
  })
  return { body, lower, cabin, arches, windows, intakes }
}
