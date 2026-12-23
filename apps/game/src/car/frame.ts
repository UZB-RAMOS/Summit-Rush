import type { P2, View } from './loft.ts'

type P3 = [number, number, number]
type P5 = [number, number, number, number, number]
type P7 = [number, number, number, number, number, number, number]

/**
 * Kuzov skeleti, metrda. (0, 0) — o'qlar o'rtasi, o'q balandligi.
 * belt va deck: dum, orqa o'q, son, eshik, kapot boshi, old o'q, tumshuq.
 */
export interface Frame {
  x: P2
  /** Yarim kenglik: dum, orqa qanot, bel, old qanot, tumshuq. */
  w: P5
  /** Pastki chegara: dum, o'rta, tumshuq. */
  under: P3
  /** Yelka chizig'i balandligi. */
  belt: P7
  /** O'rta chiziq (kapot, orqa kapot) balandligi. */
  deck: P7
  /** Dum va tumshuq burchagining yumaloqligi. */
  round?: P2
}

/** Salon to'ri: ustunlar dumdan tumshuqqa, qatorlar kamardan tomga. */
export interface Cap { x: number[][]; w: number[]; across: number[]; y: number[]; drop: number[] }

/** Ochiq joy: panjara yoki havo teshigi. Nuqtalar shu ko'rinishda chizilgan. */
export interface Cut { view: View; points: P2[]; round?: number; fill: 'hex' | 'slat' | 'bar' | 'dark'; rim?: 'black' | 'chrome' | 'paint'; depth?: number }
/** Chiroq bloki: qora uya, ichida yonadigan chiziqlar va linzalar, ustida oyna. */
export interface Lamp { view: 'front' | 'rear' | 'side'; points: P2[]; round?: number; lines: [path: P2[], width: number][]; eyes?: P3[] }
/** Yuzaga yopishgan ingichka tasma. */
export interface Trim { view: View; path: P2[]; width: number; look: 'chrome' | 'black' | 'paint' | 'head' | 'tail' }
/** Ariqcha (depth < 0) yoki qirra (depth > 0). closed — ichi to'liq botiq soha; ramp — birinchi o'q bo'ylab asta chuqurlashadi. */
export interface Dent { view: View; path: P2[]; r: number; depth: number; closed?: boolean; ramp?: P2 }

export type Extra = 'wing' | 'swan' | 'lip' | 'duck' | 'bridge' | 'rack' | 'rails' | 'bar' | 'spare' | 'bed' | 'splitter' | 'skirts' | 'diffuser' | 'fin' | 'twinFin' | 'scoop' | 'roofLip' | 'roofDuck' | 'roofWing' | 'roofSwan'

export interface Shape {
  axles: P2
  arch: number
  frame: Frame
  /** Tumshuq va dum egilishi: sakkiz qatorning har biri uchidan qancha orqada. */
  nose: number[]
  tail: number[]
  /** Kesim kengligi qatorlar bo'yicha; berilmasa — yumaloq kuzov. */
  across?: number[]
  /** Eshik botig'i, yon qirra kuchi, old va orqa qanot do'ngligi, old va orqa hoshiya bo'rtig'i. */
  side: { tuck: number; crease: number; fender: P2; flare: P2 }
  dents: Dent[]
  cabin: Cap
  windows: { points: P2[]; round: number; /** Yon oyna: faqat |z| > 0,3 da kesiladi. */ side: boolean }[]
  /** Berilsa, salon ustunlari qora, faqat shu sohalar (yon ko'rinish) bo'yaladi. */
  roof?: P2[][]
  /** Tomning alohida rangi. */
  roofColor?: P3
  cuts: Cut[]
  lamps: Lamp[]
  trims: Trim[]
  /** Eshik va qopqoq tirqishlari: yon va tepa ko'rinishda. */
  gaps: P2[][]
  seams: P2[][]
  /** Eshik tutqichlari, yon ko'rinishda. */
  handles: P2[]
  /** Bo'yalmagan pastki qismning yuqori chegarasi, yon ko'rinishda (x o'sish tartibida). */
  lower?: P2[]
  /** Egzoz: soni, z, y, radius. */
  exhaust: [z: number, y: number, r: number][]
  paint: { color: P3; metal: number; sharp: number; flake: number }
  wheels: { rim: number; width: number; style: 'fork' | 'blade' | 'twin' | 'disc' | 'star' | 'mesh' | 'turbine'; count: number; dark?: boolean }
  /** G'ildirak uyasi hoshiyasi: qora qalin plastmassa. */
  cladding?: number
  caliper: number
  /** Haydovchi va oynachalar joyi, kupega nisbatan siljish. */
  seat: P2
  mirror: P2
  extras: Extra[]
  /** Aks chiziqlarining tezligi (garajda). */
  strip: number
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Kesimlar soni: dum 5, orqa o'q, bel 4, old o'q, tumshuq 5. */
export type Station = [x: number, w: number, sill: number, shoulder: number, centre: number]
/** Tumshuq balandligi avval sekin, keyin tez pasayadi: kapot hech qayerda botiq bo'lmaydi. */
const fall = (s: number) => s * Math.sqrt(s)

/** lip — kapot o'rtasi tumshuqda tugaydigan balandlik (bodyNet hisoblaydi). */
export function stations(f: Frame, axles: P2, lip = f.deck[6]): Station[] {
  const [tail, nose] = f.x
  const [front, rear] = axles
  const [tw, rw, bw, fw, nw] = f.w
  const [ut, um, un] = f.under
  const [rt, rn] = f.round ?? [0.12, 0.16]
  const b = f.belt
  const d = [...f.deck.slice(0, 6), lip]
  const span = front - rear
  const back = rear - tail
  const ahead = nose - front
  const h = (i: number, j: number, t: number): P2 => [mix(b[i], b[j], t), mix(d[i], d[j], t)]
  const down = (x: number) => h(5, 6, fall((x - front) / ahead))
  const near = [front + ahead * 0.34, front + ahead * 0.64, nose - rn * 0.7, nose - 0.012]
  return [
    [tail, 0, ut, ...h(0, 1, 0)],
    [tail + 0.012, tw * 0.62, ut, ...h(0, 1, 0)],
    [tail + rt * 0.7, tw * 0.93, ut, ...h(0, 1, 0.04)],
    [tail + Math.max(rt * 1.5, back * 0.38), mix(tw, rw, 0.5), mix(ut, um, 0.1), ...h(0, 1, 0.42)],
    [tail + back * 0.68, mix(tw, rw, 0.88), mix(ut, um, 0.5), ...h(0, 1, 0.82)],
    [rear, rw, um, ...h(1, 2, 0)],
    [rear + span * 0.2, mix(rw, bw, 0.62), um, ...h(1, 2, 0.85)],
    [rear + span * 0.4, bw, um, ...h(2, 3, 0.55)],
    [rear + span * 0.61, bw, um, ...h(3, 4, 0.3)],
    [rear + span * 0.81, mix(bw, fw, 0.55), um, ...h(4, 5, 0.15)],
    [front, fw, um, ...h(5, 6, 0)],
    [near[0], mix(fw, nw, 0.12), mix(um, un, 0.5), ...down(near[0])],
    [near[1], mix(fw, nw, 0.52), un, ...down(near[1])],
    [near[2], nw * 0.93, un, ...down(near[2])],
    [near[3], nw * 0.6, un, ...down(near[3])],
    [nose, 0, un, ...h(5, 6, 1)],
  ]
}

export const scale = (list: number[], k: number) => list.map((v) => v * k)
/** Uchning yon ko'rinishi, qatorlar: ostona osti, ostona, past, yon, yelka, kapot chekkasi, kapot, o'rta. */
export const ENDS = {
  round: [-0.12, -0.02, 0, -0.03, -0.1, -0.205, -0.32, -0.39],
  /** Pona: eng oldinda past lab, kapot uzoq orqaga yotadi. */
  wedge: [-0.05, 0, -0.03, -0.09, -0.17, -0.29, -0.4, -0.46],
  /** Baland va tik panjara. */
  upright: [-0.09, -0.02, 0, -0.005, -0.02, -0.06, -0.12, -0.16],
  /** Kapot labi osilib turadi, bamper ichkarida. */
  shark: [-0.12, -0.05, -0.05, -0.015, 0, -0.1, -0.21, -0.27],
  tail: [0.18, 0.1, 0.03, 0, -0.03, 0.05, 0.15, 0.2],
  /** Kesik dum: yuqori lab chiqib turadi, pasti diffuzor uchun ichkarida. */
  cut: [0.3, 0.19, 0.08, 0.02, -0.03, -0.015, 0.0, 0.01],
}
export const SQUARE = [0.9, 0.985, 1, 0.997, 0.985, 0.88, 0.46, 0]
export const FIRM = [0.86, 0.98, 1, 0.995, 0.972, 0.845, 0.46, 0]

export interface CapSpec {
  /** Kamar balandligidagi orqa va old chekka, tomdagi orqa va old chekka. */
  base: P2
  roof: P2
  y: P2
  w: number
  /** Tom orqaga qarab qancha pasayadi. */
  fall?: number
  /** Old oyna tepadan qaraganda tomchidek torayadi. */
  taper?: number
  box?: boolean
}
const ROUND = {
  col: [0, 0.015, 0.12, 0.262, 0.46, 0.66, 0.82, 0.93, 0.986, 1], w: [0, 0.525, 0.925, 1, 1, 0.994, 0.988, 0.913, 0.525, 0],
  x: [0, 0.082, 0.406, 0.7, 0.88, 1], y: [0, 0.195, 0.549, 0.867, 0.973, 1], across: [1, 0.965, 0.86, 0.72, 0.4, 0],
}
const BOX = {
  col: [0, 0.004, 0.03, 0.17, 0.43, 0.68, 0.88, 0.97, 0.995, 1], w: [0, 0.8, 0.985, 1, 1, 1, 0.995, 0.975, 0.78, 0],
  x: [0, 0.08, 0.36, 0.46, 0.72, 1], y: [0, 0.3, 0.87, 0.985, 1, 1], across: [1, 0.985, 0.935, 0.89, 0.5, 0],
}

export function cap(c: CapSpec): Cap {
  const k = c.box ? BOX : ROUND
  return {
    x: k.col.map((f) => k.x.map((t) => {
      const rear = c.base[0] + (c.roof[0] - c.base[0]) * t
      const front = c.base[1] + (c.roof[1] - c.base[1]) * t
      return rear + (front - rear) * f
    })),
    w: k.w.map((v, i) => v * c.w * (1 - (c.taper ?? 0) * Math.max(0, (k.col[i] - 0.5) / 0.5) ** 1.4)),
    across: k.across,
    y: k.y.map((t) => c.y[0] + (c.y[1] - c.y[0]) * t),
    drop: k.y.map((t) => (t > 0.5 ? (c.fall ?? 0.03) : 0)),
  }
}

/** Old (yoki orqa) oynaning o'rta chizig'i shu balandlikda qaysi x da turadi. */
export function edgeX(c: CapSpec, side: 0 | 1, y: number): number {
  const k = c.box ? BOX : ROUND
  const t = (y - c.y[0]) / (c.y[1] - c.y[0])
  let i = 1
  while (i < k.y.length - 1 && k.y[i] < t) i++
  const f = Math.min(1, Math.max(0, (t - k.y[i - 1]) / (k.y[i] - k.y[i - 1])))
  return c.base[side] + (c.roof[side] - c.base[side]) * (k.x[i - 1] + (k.x[i] - k.x[i - 1]) * f)
}

export interface GlassSpec {
  y: P2
  /** Old ustun: oynaning o'rta chizig'idan old oyna va eshik oynasigacha. */
  front: P2
  /** Eshik ustunlari: [pastki x, yuqori x]. */
  posts: P2[]
  /** Oxirgi yon oynaning orqa chekkasi: pastda va yuqorida. */
  back: P2
  /** Yon oyna pastki chizig'i orqaga qarab shuncha ko'tariladi. */
  rise?: number
  /** Orqa oyna: pastki va yuqori chegara, chetdan masofa. */
  rear?: { y: P2; inset: P2 }
}

export function glass(c: CapSpec, g: GlassSpec): Shape['windows'] {
  const [lo, hi] = g.y
  const at = (y: number, m: number) => edgeX(c, 1, y) - m
  const edges: [P2, P2][] = [] // har oynaning old va orqa chekkasi
  const first = at(lo, g.front[1])
  let front: P2 = [first, at(hi, g.front[1])]
  for (const [bottom, top] of g.posts) {
    edges.push([front, [bottom + 0.035, top + 0.035]])
    front = [bottom - 0.035, top - 0.035]
  }
  edges.push([front, g.back])
  const foot = (x: number) => lo + ((g.rise ?? 0) * (first - x)) / (first - g.back[0])
  const out: Shape['windows'] = edges.map(([a, b]) => ({ points: [[a[0], foot(a[0])], [a[1], hi], [b[1], hi], [b[0], foot(b[0])]], round: 0.016, side: true }))
  out.push({ points: [[at(lo, g.front[0]), lo - 0.03], [at(hi, g.front[0]), hi + 0.02], [4, hi + 0.02], [4, lo - 0.03]], round: 0.018, side: false })
  if (g.rear) {
    const { y, inset } = g.rear
    out.push({ points: [[edgeX(c, 0, y[0]) + inset[0], y[0]], [edgeX(c, 0, y[1]) + inset[1], y[1]], [-4, y[1]], [-4, y[0]]], round: 0.014, side: false })
  }
  return out
}

/** Eshik chizig'i: old va orqa chekka, yuqori va pastki balandlik. */
export const door = (front: number, rear: number, top: number, bottom: number): P2[] =>
  [[front, top], [front + 0.07, (top + bottom) / 2 + 0.03], [front, bottom], [rear + 0.1, bottom], [rear, (top + bottom) / 2 - 0.05], [rear + 0.08, top]]
