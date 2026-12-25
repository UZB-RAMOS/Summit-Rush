/** Uch o'lchamli yuza bilan ishlash: vektorlar va chizilgan nuqtani kuzovga tushirish. */
export type V3 = [number, number, number]
export type P2 = [number, number]
export const unit = (a: V3): V3 => { const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

export interface Spot { p: V3; n: V3 }
export interface Patch { p: V3[]; n: V3[]; tri: number[] }

/** Qaysi tomondan qarab chizilgani. Har birida ikki o'q: old va orqa — (z, y), yon — (x, y), tepa — (x, z). */
export type View = 'front' | 'rear' | 'side' | 'top'
const flat = (view: View, p: V3): P2 => (view === 'side' ? [p[0], p[1]] : view === 'top' ? [p[0], p[2]] : [p[2], p[1]])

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
