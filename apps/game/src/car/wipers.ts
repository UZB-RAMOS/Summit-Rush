import * as THREE from 'three'
import type { Part } from './decode.ts'
import type { Fit } from './fit.ts'

export const REST = 0.06
export const SWEEP = 1.62
/** Supurgi yo'lining oldindan o'lchangan holatlari va tig' bo'ylab nuqtalar soni. */
const FRAMES = 20
const POINTS = 9
/** Tig' ko'ndalang kesimi: eni va qalinligi, metr. */
const WIDE = 0.02
const THICK = 0.016

/** Modelda qotirib yasalgan supurgini topib, qora qismdan ajratadi: o'rnini harakatlanadigani oladi. Chizig'i oyna etagini ko'rsatadi. */
export function takeWipers(parts: Part[], fit: Fit): { parts: Part[]; line: [z: number, x: number][] } {
  const [sx, sy] = fit.meta.screen
  const line: [number, number][] = []
  const out = parts.map((p) => {
    if (p.group !== 'body' || p.material !== 'black') return p
    // Bir joydagi nuqtalar bitta: bog'langan bo'laklar shunda topiladi.
    const names = new Map<string, number>()
    const id = Array.from({ length: p.pos.length / 3 }, (_, i) => {
      const k = `${p.pos[i * 3]} ${p.pos[i * 3 + 1]} ${p.pos[i * 3 + 2]}`
      if (!names.has(k)) names.set(k, i)
      return names.get(k)!
    })
    const boss = id.map((_, i) => i)
    const find = (i: number) => { while (boss[i] !== i) i = boss[i] = boss[boss[i]]; return i }
    for (let i = 0; i < p.index.length; i += 3) for (const k of [1, 2]) boss[find(id[p.index[i + k]])] = find(id[p.index[i]])
    const sets = new Map<number, number[]>()
    for (const i of names.values()) { const b = find(i); const l = sets.get(b); if (l) l.push(i); else sets.set(b, [i]) }
    for (const [b, list] of sets) {
      const span = (c: number) => { let [lo, hi] = [1e9, -1e9]; for (const i of list) { lo = Math.min(lo, p.pos[i * 3 + c]); hi = Math.max(hi, p.pos[i * 3 + c]) } return [lo, hi] }
      const [[x0, x1], [y0, y1], [z0, z1]] = [span(0), span(1), span(2)]
      if (list.length < 100 || x0 < sx - 0.45 || x1 > sx + 0.1 || y0 < sy - 0.05 || y1 > sy + 0.12 || z0 < 0.01 || z0 > 0.2 || z1 - z0 < 0.25 || z1 > 0.75) continue
      for (const i of list) line.push([p.pos[i * 3 + 2], p.pos[i * 3]])
      const keep: number[] = []
      for (let i = 0; i < p.index.length; i += 3) if (find(id[p.index[i]]) !== b) keep.push(p.index[i], p.index[i + 1], p.index[i + 2])
      return { ...p, index: new Uint32Array(keep) }
    }
    return p
  })
  return { parts: out, line: line.sort((a, b) => a[0] - b[0]) }
}

/**
 * Old oyna supurgisi (tozalagich). Oyna egri, shuning uchun tig'ning har nuqtasi oldindan oynaga proyeksiya qilinadi:
 * aylanganda oynaga kirib ham, undan uzilib ham ketmaydi.
 */
export class Wipers {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>
  /** Supurish bosqichi: 0 — joyida yotibdi, butun songa yetganda yana joyida. */
  private phase = 0
  get stage(): number { return this.phase }
  readonly pivots: number[]
  readonly reach: number
  private shown = -1
  private readonly path: Float32Array
  private readonly count: number

  constructor(fit: Fit, material: THREE.Material, line: [z: number, x: number][]) {
    const [x0, y0] = fit.meta.screen
    const [x1, y1] = [fit.roof.x[1], fit.roof.y]
    const long = Math.hypot(x1 - x0, y1 - y0)
    const [ux, uy] = [(x1 - x0) / long, (y1 - y0) / long]
    const half = Math.min(fit.roof.half + 0.08, fit.wide * 0.8)
    const reach = Math.min(long * 0.86, half * 0.98)
    // Ikkita supurgi bir tomonga yuradi: biri chetdan, biri o'rtadan.
    const edge = Math.min(half * 0.86, line.length ? line[line.length - 1][0] : 1)
    const pivots = [-edge, half * 0.04]
    // Oyna etagi chetga tomon orqaga ketadi.
    const base = (z: number) => {
      if (!line.length) return x0 - 0.02 - 0.2 * (z / half) ** 2
      const at = line.findIndex((p) => p[0] >= Math.abs(z))
      return (at < 0 ? line[line.length - 1] : line[at])[1]
    }
    this.count = pivots.length
    this.pivots = pivots
    this.reach = reach
    const glass = (x: number, z: number, y: number): [number, number] => {
      const p = fit.find('top', x, Math.abs(z))?.p
      return p && Math.abs(p[1] - y) < 0.16 ? [p[1], 1] : [y, 0]
    }
    // Har nuqta: joyi (3) — tig' o'qi.
    this.path = new Float32Array(FRAMES * this.count * POINTS * 3)
    for (let f = 0; f < FRAMES; f++) for (let w = 0; w < this.count; w++) {
      const a = REST + (f / (FRAMES - 1)) * (SWEEP - REST)
      for (let i = 0; i < POINTS; i++) {
        const r = reach * (0.02 + 0.98 * (i / (POINTS - 1)))
        const up = 0.03 + r * Math.sin(a)
        const z = pivots[w] + r * Math.cos(a)
        const x = Math.min(base(z), base(pivots[w]) + (base(pivots[w] + r) - base(pivots[w])) * (r ? (z - pivots[w]) / r : 0)) + ux * up
        const [y] = glass(x, z, y0 + uy * up - 0.05 * (z / half) ** 2)
        this.path.set([x + uy * 0.014, y + Math.abs(ux) * 0.014, z], ((f * this.count + w) * POINTS + i) * 3)
      }
    }
    const g = new THREE.BufferGeometry()
    const verts = this.count * POINTS * 4
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(verts * 3), 3))
    const index: number[] = []
    for (let w = 0; w < this.count; w++) {
      const at = (i: number, k: number) => (w * POINTS + i) * 4 + (k % 4)
      for (let i = 0; i < POINTS - 1; i++) for (let k = 0; k < 4; k++) index.push(at(i, k), at(i + 1, k), at(i, k + 1), at(i, k + 1), at(i + 1, k), at(i + 1, k + 1))
      index.push(at(0, 0), at(0, 1), at(0, 2), at(0, 0), at(0, 2), at(0, 3), at(POINTS - 1, 0), at(POINTS - 1, 2), at(POINTS - 1, 1), at(POINTS - 1, 0), at(POINTS - 1, 3), at(POINTS - 1, 2))
    }
    g.setIndex(index)
    this.mesh = new THREE.Mesh(g, material)
    this.up.set(uy, Math.abs(ux), 0).normalize()
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
    this.draw(0)
  }

  private readonly up = new THREE.Vector3()

  /** 0 — pastda, 1 — tepada. */
  private draw(k: number): void {
    if (Math.abs(k - this.shown) < 1e-4) return
    this.shown = k
    const at = k * (FRAMES - 1)
    const f = Math.min(Math.floor(at), FRAMES - 2)
    const t = at - f
    const { path, up } = this
    const row = this.count * POINTS * 3
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute
    const nor = this.mesh.geometry.attributes.normal as THREE.BufferAttribute
    const p = (w: number, i: number, c: number) => { const n = (w * POINTS + i) * 3 + c; return path[f * row + n] * (1 - t) + path[(f + 1) * row + n] * t }
    const [dir, side] = [new THREE.Vector3(), new THREE.Vector3()]
    for (let w = 0; w < this.count; w++) {
      dir.set(p(w, POINTS - 1, 0) - p(w, 0, 0), p(w, POINTS - 1, 1) - p(w, 0, 1), p(w, POINTS - 1, 2) - p(w, 0, 2)).normalize()
      side.crossVectors(up, dir).normalize()
      for (let i = 0; i < POINTS; i++) for (let k = 0; k < 4; k++) {
        const s = (k === 0 || k === 3 ? -0.5 : 0.5) * WIDE
        const h = k < 2 ? 0 : THICK
        const n = (w * POINTS + i) * 4 + k
        pos.setXYZ(n, p(w, i, 0) + side.x * s + up.x * h, p(w, i, 1) + side.y * s + up.y * h, p(w, i, 2) + side.z * s + up.z * h)
        const lean = k === 0 || k === 3 ? -0.7 : 0.7
        nor.setXYZ(n, up.x * 0.7 + side.x * lean, up.y * 0.7 + side.y * lean, up.z * 0.7 + side.z * lean)
      }
    }
    pos.needsUpdate = nor.needsUpdate = true
  }

  /** need — yog'in kuchi: yog'sa o'zi yonadi, tinsa oxirgi supurishni tugatib o'zi o'chadi. */
  update(need: number, dt: number): void {
    if (need > 0.12) this.phase += dt * (0.55 + 0.75 * Math.min(1.3, need))
    else if (this.phase > 0) { const end = Math.ceil(this.phase - 1e-6); this.phase = Math.min(end, this.phase + dt * 0.7); if (this.phase >= end) this.phase = 0 }
    this.draw(0.5 - 0.5 * Math.cos((this.phase % 1) * Math.PI * 2))
  }

  dispose(): void { this.mesh.geometry.dispose() }
}
