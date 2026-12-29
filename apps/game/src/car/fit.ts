import { patchOf, type Part } from './decode.ts'
import { Projector, type P2, type Patch, type Spot, type View } from './loft.ts'

type P3 = [number, number, number]

/** Modelning o'lchamlari: Blender fayli yonida turadigan JSON (art/cars/kit.py → info). */
export interface Meta {
  /** Old va orqa o'q, g'ildirak uyasi radiusi va g'ildirak o'rtasi (z). */
  axles: P2
  arch: P2
  track: P2
  /** Dum, tumshuq, past, tepa, yarim kenglik. */
  box: [number, number, number, number, number]
  /** Quyidagi qatorlar x bo'ylab 5 sm qadam bilan shu oraliqda. */
  xs: P2
  deck: number[]
  foot: P2[]
  wide: number[]
  belt: number[]
  roof: { y: number; x: P2; half: number }
  /** Old oyna etagi: x va y. */
  screen: P2
  /** Salonning orqa cheti. */
  cabin: number
  gaps: P2[][]
  seams: P2[][]
  paint: { color: P3; metal: number; flake?: number; sharp?: number }
  paint2?: { color: P3; metal: number; flake?: number; sharp?: number }
  wheels: { rim: number; width: number; dark?: boolean; color?: P3 }
  caliper: number
  /** Aks chiziqlarining garajdagi tezligi. */
  strip: number
  seat: P2
  exhaust?: P3[]
  /** Turbo olovi chiqadigan joy, z va y: quvuri `exhaust` da yo'q yoki bir tomonda (manfiy z — faqat chapda) mashinalarda. */
  flame?: P2
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** Tuning qismlari, naqsh va ichki devorlar kuzovga shu orqali moslashadi. */
export class Fit {
  readonly axles: P2
  readonly arch: P2
  readonly tail: number
  readonly nose: number
  readonly wide: number
  readonly roof: Meta['roof']
  /** Tomi dumigacha cho'zilgan mashina: spoyler tom chetiga o'rnatiladi. */
  readonly boxy: boolean
  readonly skin: Patch
  private readonly views = new Map<View, Projector>()

  readonly meta: Meta

  constructor(meta: Meta, lod: Part[]) {
    this.meta = meta
    this.axles = meta.axles
    this.arch = meta.arch
    ;[this.tail, this.nose, , , this.wide] = meta.box
    this.roof = meta.roof
    this.boxy = meta.roof.x[0] < this.tail + 0.62
    this.skin = patchOf(lod)
  }

  private at<T>(list: T[], x: number, get: (v: T) => number): number {
    const [a, b] = this.meta.xs
    const k = clamp(((x - a) / (b - a)) * (list.length - 1), 0, list.length - 1)
    const i = Math.min(Math.floor(k), list.length - 2)
    return get(list[i]) + (get(list[i + 1]) - get(list[i])) * (k - i)
  }

  /** O'rta chiziq (kapot, tom, yukxona qopqog'i) balandligi. */
  deck(x: number): number { return this.at(this.meta.deck, x, (v) => v) }
  /** Yelka chizig'i balandligi. */
  belt(x: number): number { return this.at(this.meta.belt, x, (v) => v) }
  /** Yarim kenglik. */
  width(x: number): number { return this.at(this.meta.wide, x, (v) => v) }
  /** Kuzov tagining balandligi. */
  under(x: number): number { return this.at(this.meta.foot, x, (v) => v[1]) }

  /** Yuzaning shu ko'rinishdagi nuqtasi (z ≥ 0). */
  find(view: View, a: number, b: number): Spot | null {
    let p = this.views.get(view)
    if (!p) {
      const [front, rear] = this.axles
      p = new Projector(this.skin, view, {
        front: (q: number[], n: number[]) => q[0] > front - 0.1 && n[0] > 0.02, rear: (q: number[], n: number[]) => q[0] < rear + 0.1 && n[0] < -0.02,
        side: (_: number[], n: number[]) => n[2] > 0.05, top: (_: number[], n: number[]) => n[1] > 0.15,
      }[view])
      this.views.set(view, p)
    }
    return p.find(a, b)
  }

  /** Kuzov pastki chetining tepadan ko'rinishi, ozgina tashqariga surilgan. Tumshuq va dumda o'rtagacha boradi. */
  outline(from: number, to: number, out: number): P2[] {
    const { foot, xs } = this.meta
    const step = (xs[1] - xs[0]) / (foot.length - 1)
    const line = foot.map(([z], i): P2 => [xs[0] + i * step, z])
    const ends: P2[] = []
    // Uchlari: bamperning old va orqa yuzi bo'ylab o'rtagacha.
    const cap = (view: 'front' | 'rear', x: number) => {
      const y = this.under(x) + 0.05
      const list: P2[] = []
      for (let z = 0; z < this.wide; z += 0.06) { const p = this.find(view, z, y)?.p; if (p) list.push([p[0], z]) }
      return list
    }
    if (to >= this.nose - 0.02) ends.push(...cap('front', this.nose - 0.15).reverse())
    let all = [...line.filter(([x]) => x > from && x < to), ...ends]
    if (from <= this.tail + 0.02) all = [...cap('rear', this.tail + 0.15), ...all]
    const kept = all.filter(([x], i) => i === 0 || x > all[i - 1][0] - 0.2).filter(([x]) => x >= from - 0.01 && x <= to + 0.01)
    return kept.map(([x, z], i): P2 => {
      const [a, b] = [kept[Math.max(0, i - 1)], kept[Math.min(kept.length - 1, i + 1)]]
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
      const l = Math.hypot(dx, dz) || 1
      return [x - (dz / l) * out, Math.max(0, z + (dx / l) * out)]
    })
  }
}
