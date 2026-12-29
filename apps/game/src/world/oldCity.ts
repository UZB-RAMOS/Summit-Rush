/** Qadimiy Samarqand ufqi: peshtoqlar, moviy gumbazlar, minoralar va loy uylar mahallasi. Faqat `npm run scenes` uchun. */
import * as THREE from 'three'
import { grow, Mesher, mix, random, range, smoothstep, spread, TAU, type Scene } from './diorama.ts'
import { hash } from './noise.ts'
import type { Woods } from './panorama.ts'

const SAND = '#c8a878'
const TEAL = '#1d93a2'
const SKY = '#4fb7c4'
const NAVY = '#1c437c'
const IVORY = '#efe4c8'
const GOLD = '#d8a43a'

type G = CanvasRenderingContext2D
function sheet(w: number, h: number, paint: (g: G) => void): HTMLCanvasElement {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [w, h]
  paint(c.getContext('2d')!)
  return c
}
/** Uchli ravoq yo'li; (x, y) — pastki o'rtasi. */
function arch(g: G, x: number, y: number, half: number, spring: number, top: number): void {
  g.beginPath()
  g.moveTo(x - half, y)
  g.lineTo(x - half, y - spring)
  g.bezierCurveTo(x - half, y - spring - (top - spring) * 0.62, x - half * 0.42, y - top + (top - spring) * 0.16, x, y - top)
  g.bezierCurveTo(x + half * 0.42, y - top + (top - spring) * 0.16, x + half, y - spring - (top - spring) * 0.62, x + half, y - spring)
  g.lineTo(x + half, y)
  g.closePath()
}
function star(g: G, x: number, y: number, r: number, n = 8, inner = 0.58, turn = 0): void {
  g.beginPath()
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU + turn; const k = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k) }
  g.closePath()
  g.fill()
}
/** Mayda g'isht va koshin to'ri. */
function girih(g: G, x: number, y: number, w: number, h: number, cell: number, base: string, a: string, b: string): void {
  g.save()
  g.beginPath(); g.rect(x, y, w, h); g.clip()
  g.fillStyle = base
  g.fillRect(x, y, w, h)
  for (let j = 0; j * cell < h + cell; j++)
    for (let i = 0; i * cell < w + cell; i++) {
      g.fillStyle = (i + j) % 2 ? a : b
      star(g, x + (i + 0.5) * cell, y + (j + 0.5) * cell, cell * 0.44, 4, 0.5, (i + j) % 2 ? 0.785 : 0)
    }
  g.restore()
}
/** Bezak tasma: yozuv emas, faqat naqsh. */
function band(g: G, x: number, y: number, w: number, h: number, base: string, ink: string): void {
  g.fillStyle = base
  g.fillRect(x, y, w, h)
  const tall = h > w
  const [long, thin] = tall ? [h, w] : [w, h]
  const n = Math.max(1, Math.round(long / (thin * 1.15)))
  for (let i = 0; i < n; i++) {
    const at = ((i + 0.5) * long) / n
    const [cx, cy] = tall ? [x + w / 2, y + at] : [x + at, y + h / 2]
    g.fillStyle = ink
    star(g, cx, cy, thin * 0.38, 8, 0.6)
    g.fillStyle = i % 2 ? GOLD : SKY
    star(g, cx, cy, thin * 0.17, 8, 0.6)
  }
}

/** Peshtoq: chuqur ravoq, ichida muqarnas va eshik, atrofida koshin. */
const portal = (seed: number) => sheet(512, 640, (g) => {
  g.fillStyle = SAND
  g.fillRect(0, 0, 512, 640)
  girih(g, 0, 0, 512, 640, 19, '#bf9f6f', '#2a7f97', '#d9c49a')
  band(g, 0, 0, 44, 640, NAVY, IVORY); band(g, 468, 0, 44, 640, NAVY, IVORY); band(g, 0, 0, 512, 48, NAVY, IVORY)
  g.fillStyle = GOLD
  for (const [x, y, w, h] of [[44, 48, 5, 592], [463, 48, 5, 592], [44, 48, 424, 5]] as const) g.fillRect(x, y, w, h)
  band(g, 52, 56, 24, 584, TEAL, IVORY); band(g, 436, 56, 24, 584, TEAL, IVORY)
  g.fillStyle = [TEAL, '#246aa0', '#1f8794'][seed % 3]
  g.fillRect(80, 60, 352, 300)
  // Ravoq qanotlaridagi quyosh naqshi.
  for (const x of [128, 384]) { g.fillStyle = GOLD; star(g, x, 122, 38, 16, 0.76); g.fillStyle = NAVY; star(g, x, 122, 27, 12, 0.7); g.fillStyle = IVORY; star(g, x, 122, 14, 8, 0.6) }
  for (const i of range(46)) { g.fillStyle = i % 3 ? SKY : IVORY; star(g, 90 + hash(i, seed) * 332, 68 + hash(i, seed + 1) * 180, 5 + hash(i, seed + 2) * 5, 5, 0.45, hash(i, 3) * 3) }
  arch(g, 256, 640, 158, 330, 520); g.fillStyle = IVORY; g.fill()
  arch(g, 256, 640, 150, 326, 508); g.fillStyle = NAVY; g.fill()
  arch(g, 256, 640, 142, 322, 496)
  const deep = g.createLinearGradient(0, 140, 0, 640)
  deep.addColorStop(0, '#5f8f9c'); deep.addColorStop(0.35, '#7a6a4e'); deep.addColorStop(1, '#4d3b28')
  g.fillStyle = deep
  g.fill()
  g.save()
  arch(g, 256, 640, 142, 322, 496)
  g.clip()
  // Muqarnas: qavat-qavat osilgan kichik ravoqchalar.
  for (const row of range(7)) {
    const y = 172 + row * 26
    const n = 3 + row * 2
    for (const i of range(n)) {
      const w = 290 / (n + 1)
      const x = 256 + (i - (n - 1) / 2) * w
      arch(g, x, y + 28, w * 0.46, 10, 27)
      g.fillStyle = [SKY, IVORY, '#2f7f9a', '#cdb98d'][(i + row) % 4]; g.fill()
      arch(g, x, y + 28, w * 0.27, 7, 19); g.fillStyle = 'rgba(28,45,60,.75)'; g.fill()
    }
  }
  girih(g, 114, 356, 284, 90, 22, '#9c8157', '#2c7389', '#c9b182')
  g.fillStyle = 'rgba(20,16,12,.34)'
  g.fillRect(114, 356, 60, 284)
  g.restore()
  arch(g, 256, 640, 66, 112, 176); g.fillStyle = IVORY; g.fill()
  arch(g, 256, 640, 58, 108, 166); g.fillStyle = NAVY; g.fill()
  arch(g, 256, 640, 50, 104, 156); g.fillStyle = '#20160e'; g.fill()
  g.fillStyle = '#5b3a20'
  g.fillRect(212, 552, 42, 88); g.fillRect(258, 552, 42, 88)
})
/** Madrasa qanoti: ikki qavat ravoqli hujralar. */
const wing = (cols: number) => sheet(cols * 90, 256, (g) => {
  const w = cols * 90
  girih(g, 0, 0, w, 256, 17, '#c3a374', '#3a8397', '#dcc9a1')
  band(g, 0, 0, w, 22, NAVY, IVORY)
  for (const i of range(cols))
    for (const j of range(2)) {
      const [x, y] = [i * 90 + 45, 252 - j * 116]
      g.fillStyle = TEAL
      g.fillRect(x - 38, y - 108, 76, 108)
      g.fillStyle = IVORY
      for (const k of [-1, 1]) star(g, x + k * 26, y - 95, 8, 8, 0.6)
      arch(g, x, y, 31, 56, 98); g.fillStyle = IVORY; g.fill()
      arch(g, x, y, 27, 54, 92)
      const deep = g.createLinearGradient(0, y - 92, 0, y)
      deep.addColorStop(0, '#6d5637'); deep.addColorStop(1, '#33251a')
      g.fillStyle = deep; g.fill()
      g.fillStyle = '#6b4628'; g.fillRect(x - 14, y - 44, 28, 44)
    }
})
/** Minora sirti: qiya to'r naqsh va belbog'lar. */
const shaft = () => sheet(256, 1024, (g) => {
  g.fillStyle = '#c9ab7c'
  g.fillRect(0, 0, 256, 1024)
  for (const [c, off, k] of [[NAVY, 0, 1], [TEAL, 32, 1], [NAVY, 0, -1], [TEAL, 32, -1]] as const) {
    g.strokeStyle = c; g.lineWidth = 9
    for (let i = -20; i < 24; i++) { g.beginPath(); g.moveTo(i * 64 + off, 0); g.lineTo(i * 64 + off + k * 512, 1024); g.stroke() }
  }
  for (const y of [40, 300, 560, 820]) band(g, 0, y, 256, 44, y === 300 ? NAVY : TEAL, IVORY)
})

const bark = 0x5a4631
const mulberry = { low: 0x33522a, high: 0x8ba04c, accent: 0xb3b75c, trunk: bark }
const plane = { low: 0x2d4a28, high: 0x74934a, accent: 0xa9ac58, trunk: 0x7a6a55 }
const slim = { low: 0x2c4a28, high: 0x728c44, accent: 0x93a052, trunk: 0x8a7d68 }

class Old {
  readonly m = new Mesher()
  private readonly tower = shaft()
  constructor(private readonly s: Scene) {}

  /** Qobirg'ali moviy gumbaz va uning bezakli bo'yni. ribs = 0 — silliq. */
  dome(x: number, y: number, z: number, r: number, ribs: number, tone = 0x2aa3b4): this {
    const [u, v] = [ribs ? ribs * 6 : 72, 30]
    const pos: number[] = []
    const index: number[] = []
    const neck = r * 0.95
    for (let j = 0; j <= v; j++) {
      const t = j / v
      // Piyozga o'xshash, pasti biroz torayadigan shakl; uchi cho'zilgan.
      const a = t * Math.PI * 0.5
      const w = r * (Math.cos(a) ** 0.86) * (1 + 0.1 * Math.sin(Math.min(1, t * 2.4) * Math.PI))
      const h = r * 1.18 * (Math.sin(a) ** 1.04 + 0.13 * smoothstep(t, 0.86, 1))
      for (let i = 0; i <= u; i++) {
        const b = (i / u) * TAU
        const k = ribs ? 1 + 0.055 * Math.abs(Math.cos((b * ribs) / 2)) * (1 - t ** 5) - 0.02 : 1
        pos.push(x + Math.cos(b) * w * k, y + neck + h, z + Math.sin(b) * w * k)
        if (i < u && j < v) { const n = j * (u + 1) + i; index.push(n, n + u + 1, n + 1, n + 1, n + u + 1, n + u + 2) }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    const deep = new THREE.Color(tone).multiplyScalar(0.62)
    this.m.add(g, (px, py, pz) => {
      const b = Math.atan2(pz - z, px - x)
      const rib = ribs ? Math.abs(Math.cos((b * ribs) / 2)) : 0.75 + 0.25 * hash(Math.round(b * 14), Math.round(py * 2))
      const c = deep.clone().lerp(new THREE.Color(tone), 0.25 + 0.75 * rib)
      const up = (py - y - neck) / (r * 1.2)
      if (up > 0.03 && up < 0.1) c.lerp(new THREE.Color(0xf0e6cc), 0.55)
      return c
    })
    // Bo'yin: ikki belbog' orasida naqsh.
    this.m.tube(neck, neck, neck * 1.02, x, y, z, 0xc9ab7c, 48).tube(neck * 1.05, neck * 1.05, r * 0.12, x, y + neck * 0.9, z, 0x1c437c, 48).tube(neck * 1.03, neck * 1.03, r * 0.1, x, y + neck * 0.08, z, 0x1d93a2, 48)
    for (const i of range(24)) {
      const b = (i / 24) * TAU
      if (Math.sin(b) < -0.2) continue
      this.m.box(r * 0.13, neck * 0.55, r * 0.05, x + Math.cos(b) * neck * 1.0, y + neck * 0.24, z + Math.sin(b) * neck * 1.0, i % 2 ? 0x246aa0 : 0x3fb0bd, -b + Math.PI / 2)
    }
    this.m.rod([x, y + neck + r * 1.3, z], [x, y + neck + r * 1.62, z], r * 0.022, 0xd8a43a, r * 0.006)
    return this
  }

  minaret(x: number, y: number, z: number, h: number, r: number): this {
    const g = new THREE.CylinderGeometry(r * 0.74, r, h, 32, 1, true)
    this.s.sheet(g.translate(x, y + h / 2, z), this.tower)
    this.m.tube(r * 0.78, r * 1.18, h * 0.035, x, y + h, z, 0xe6d9ba, 32).tube(r * 1.2, r * 1.2, h * 0.018, x, y + h * 1.035, z, 0x1c437c, 32)
    for (const i of range(8)) this.m.tube(r * 0.08, r * 0.08, h * 0.06, x + Math.cos(i * 0.785) * r * 0.85, y + h * 1.05, z + Math.sin(i * 0.785) * r * 0.85, 0xc9ab7c, 6)
    this.m.add(new THREE.SphereGeometry(r * 0.95, 24, 12, 0, TAU, 0, 1.6).scale(1, 1.15, 1).translate(x, y + h * 1.105, z), 0x2aa3b4)
    return this
  }

  /** Peshtoqli bino: rasmli old devor, qanotlar, gumbazlar va burchak minoralari. */
  madrasa(x: number, y: number, z: number, k: number, seed: number, plan: { wings: number; domes: number; ribs: number; towers: boolean; big?: number }): this {
    const [w, h] = [24 * k, 30 * k]
    const side = plan.wings * 5.4 * k
    this.m.box(w, h, 7 * k, x, y, z - 3.6 * k, 0xb99867)
    this.s.sheet(new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, z), portal(seed))
    for (const i of range(Math.round(w / (1.5 * k)))) this.m.box(0.9 * k, 1.2 * k, 1.2 * k, x - w / 2 + 0.75 * k + i * 1.5 * k, y + h, z - 0.7 * k, 0xd8c193)
    if (plan.wings) {
      const picture = wing(plan.wings)
      for (const e of [-1, 1]) {
        const cx = x + e * (w / 2 + side / 2)
        this.m.box(side, 14.5 * k, 9 * k, cx, y, z - 5.6 * k, 0xb99867)
        this.s.sheet(new THREE.PlaneGeometry(side, 14.5 * k).translate(cx, y + 7.25 * k, z - 1 * k), picture)
        if (plan.domes > 1) this.dome(x + e * (w / 2 + side * 0.52), y + 14 * k, z - 9 * k, 5.6 * k, plan.ribs)
        if (plan.towers) this.minaret(x + e * (w / 2 + side + 1.4 * k), y, z - 1.5 * k, 33 * k, 2.1 * k)
      }
    }
    if (plan.big) this.dome(x, y + 17 * k, z - 24 * k, plan.big * k, plan.ribs)
    return this
  }

  /** Loy uy: yassi tom, chiqib turgan xari uchlari, o'yma eshik; ba'zisida ayvon. */
  house(x: number, y: number, z: number, w: number, h: number, seed: number): this {
    const { m } = this
    const r = random(seed * 17 + 5)
    const clay = [0xc4a070, 0xb8925f, 0xd0b083, 0xad8655, 0xc9a679][Math.floor(r() * 5)]
    const d = 5
    m.box(w, h, d, x, y, z, clay).box(w + 0.3, 0.22, d + 0.3, x, y + h, z, 0x9b7a4e).box(w, 0.45, 0.25, x, y + h + 0.2, z + d / 2, clay)
    for (const i of range(Math.floor(w / 0.9))) m.add(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 7).rotateX(Math.PI / 2).translate(x - w / 2 + 0.5 + i * 0.9, y + h - 0.3, z + d / 2 + 0.2), 0x6d4a2c)
    const face = z + d / 2
    const door = x + (r() - 0.5) * w * 0.5
    m.box(1.3, 2.3, 0.12, door, y, face, 0x5b3a20).box(1.56, 0.18, 0.2, door, y + 2.3, face, 0x7a5533).box(0.06, 2.2, 0.16, door, y, face + 0.02, 0x3a2412)
    for (const k of [-1, 1]) for (const j of range(3)) m.box(0.4, 0.5, 0.05, door + k * 0.32, y + 0.25 + j * 0.68, face + 0.07, 0x7f5a35)
    const rows = h > 5 ? 2 : 1
    for (const j of range(rows)) for (const i of range(Math.floor(w / 2.6))) {
      const wx = x - w / 2 + 1.4 + i * 2.6
      if (!j && Math.abs(wx - door) < 1.5) continue
      const wy = y + (j ? h - 2.1 : 1.1)
      m.box(1, 1.25, 0.08, wx, wy, face, 0x2e241b)
      for (const k of range(4)) m.box(0.05, 1.25, 0.06, wx - 0.42 + k * 0.28, wy, face + 0.05, 0x8a6238)
      for (const k of range(3)) m.box(1, 0.05, 0.06, wx, wy + 0.2 + k * 0.4, face + 0.05, 0x8a6238)
      m.box(1.24, 0.12, 0.16, wx, wy + 1.25, face, 0x7a5533)
    }
    if (rows === 2 && r() < 0.65) {
      // Yog'och ayvoncha.
      m.box(w * 0.55, 0.14, 1.5, x + w * 0.1, y + h - 2.7, face + 0.7, 0x6d4a2c)
      for (const i of range(4)) m.tube(0.07, 0.05, 2.4, x + w * 0.1 - w * 0.26 + i * w * 0.173, y + h - 2.6, face + 1.36, 0x7a5533, 8)
      for (const i of range(14)) m.box(0.05, 0.7, 0.05, x + w * 0.1 - w * 0.26 + i * w * 0.04, y + h - 2.6, face + 1.4, 0x8a6238)
      m.box(w * 0.58, 0.12, 1.7, x + w * 0.1, y + h - 0.2, face + 0.75, 0x9b7a4e)
    }
    if (r() < 0.4) m.box(0.7, 1, 0.7, x + (r() - 0.5) * w * 0.6, y + h + 0.2, z, 0xa9845a) // mo'ri
    if (r() < 0.5) for (const i of range(3)) m.add(new THREE.SphereGeometry(0.28, 8, 6).scale(1, 0.4, 1).translate(x - w * 0.3 + i * 0.7, y + h + 0.62, z + d * 0.3), [0xd98a2b, 0xc0392b, 0xe0b23a][i]) // tomda quritilayotgan mevalar
    return this
  }
}

export function samarqandFar(s: Scene, { broadleaf }: Woods): void {
  const f = (x: number, z: number) => 1.5 + s.fbm(x, z, 80, 7, 3) * 5 + smoothstep(-z, 90, 150) * 5 + smoothstep(-z, 140, 235) * (3 + s.ridge(x, z, 150, 21, 7) * 58)
  s.field(f, (x, y, z, n) => {
    const grain = s.fbm(x, z, 14, 60, 3)
    const c = mix(0xb39866, 0x8e8b52, s.fbm(x, z, 24, 40, 3) * 1.8 - 0.4)
    c.lerp(mix(0x77766e, 0xa09a8c, grain), smoothstep(y + (grain - 0.5) * 12, 17, 26))
    return c.lerp(new THREE.Color(0xf4f6f8), smoothstep(y + (grain - 0.5) * 22 + (n.y - 0.55) * 30, 34, 42))
  }, 6, -250, 1500, 280)
  const o = new Old(s)
  const at = (x: number, z: number) => f(x, z) - 0.6
  // Bosh maydon: uchta madrasa yonma-yon.
  o.madrasa(300, at(300, -44), -40, 0.86, 1, { wings: 4, domes: 0, ribs: 0, towers: true })
  o.madrasa(382, at(382, -60), -58, 1.02, 2, { wings: 4, domes: 2, ribs: 40, towers: false, big: 0 })
  o.madrasa(464, at(464, -44), -40, 0.88, 3, { wings: 4, domes: 2, ribs: 36, towers: true })
  // Ulkan jome masjidi.
  o.madrasa(96, at(96, -52), -50, 1.2, 4, { wings: 3, domes: 2, ribs: 0, towers: true, big: 11.5 })
  // Maqbara: baland bo'yinli, chuqur qobirg'ali gumbaz.
  o.madrasa(604, at(604, -46), -40, 0.66, 5, { wings: 2, domes: 0, ribs: 32, towers: true, big: 11 })
  for (const [x, z, r, ribs] of [[178, -30, 4.2, 28], [196, -42, 5.4, 0], [214, -28, 3.6, 24], [232, -46, 4.6, 32], [532, -30, 4, 26], [690, -34, 5, 30], [30, -26, 3.6, 24]] as const) {
    o.m.box(r * 2.3, r * 1.5, r * 2.2, x, at(x, z), z, 0xbd9a68)
    o.dome(x, at(x, z) + r * 1.45, z, r, ribs, [0x2aa3b4, 0x3a9fae, 0x2787a8][Math.floor(hash(x, 1) * 3)])
  }
  // Mahalla: yuzlab yassi tomli uy.
  for (const i of range(420)) {
    const [x, z] = [hash(i, 1) * s.P, -2 - hash(i, 2) ** 1.3 * 92]
    const [w, h] = [5 + hash(i, 3) * 6, 2.6 + hash(i, 4) * 3.4]
    const y = at(x, z)
    const tone = [0xc4a070, 0xb8925f, 0xd0b083, 0xad8655][i % 4]
    if ([300, 382, 464, 96, 604].some((c) => Math.abs(x - c) < 34 && z < -14)) continue
    o.m.box(w, h, 5, x, y, z, tone).box(w + 0.3, 0.25, 5.3, x, y + h, z, 0x997a50)
    for (const k of range(Math.floor(w / 2))) o.m.box(0.7, 1, 0.1, x - w / 2 + 1 + k * 2, y + h * 0.45, z + 2.52, 0x3a2c1e)
  }
  s.put(o.m)
  const trees = [broadleaf(201, 1, 0.9, mulberry), broadleaf(202, 1, 1, plane), broadleaf(203, 1, 0.34, slim), broadleaf(204, 1, 0.3, slim)]
  const free = (x: number, z: number) => ![300, 382, 464, 96, 604].some((c) => Math.abs(x - c) < 15 && z < -12)
  grow(s, trees, spread(s, 1300, 5, [2, -120], [5, 10.5], f, (x, z, r) => free(x, z) && r < 0.35 + 0.65 * smoothstep(s.fbm(x, z, 40, 11, 2), 0.4, 0.6)))
}

export function samarqandNear(s: Scene, { broadleaf }: Woods): void {
  const f = (x: number, z: number) => -3.6 + -z * 0.045 + (s.fbm(x, z, 40, 3, 3) - 0.5) * 2.4 * smoothstep(-z, 4, 40)
  s.field(f, (x, _y, z) => mix(0xb08d5c, 0xcfb283, s.fbm(x, z, 7, 20, 4) * 1.5 - 0.25), 12, -86, 700, 90)
  const o = new Old(s)
  const at = (x: number, z: number) => f(x, z) - 0.4
  // Guzar masjidi va kichik peshtoqlar.
  o.madrasa(62, at(62, -26), -24, 0.44, 6, { wings: 2, domes: 0, ribs: 28, towers: true, big: 12 })
  o.madrasa(176, at(176, -30), -28, 0.5, 7, { wings: 3, domes: 2, ribs: 26, towers: false })
  // Bozor gumbazlari: g'isht toqi.
  for (const [i, x] of [112, 119, 126, 133].entries()) {
    const [z, r] = [-14 - (i % 2) * 3, 3 - (i % 3) * 0.3]
    const y = at(x, z)
    o.m.box(6.6, 3.6, 6, x, y, z, 0xb8925f).box(6.9, 0.3, 6.3, x, y + 3.6, z, 0x9b7a4e)
    o.m.add(new THREE.SphereGeometry(r, 36, 14, 0, TAU, 0, Math.PI / 2).scale(1, 0.92, 1).translate(x, y + 3.8, z), (px, py, pz) => mix(0xb18a58, 0xd3b487, hash(Math.round(Math.atan2(pz - z, px - x) * 16), Math.round(py * 5))))
    o.m.tube(0.5, 0.4, 0.6, x, y + 3.7 + r * 0.92, z, 0xa07d50, 12)
    const s2 = new THREE.Shape([[-1.5, 0], [-1.5, 1.7], [-1.1, 2.4], [0, 3.1], [1.1, 2.4], [1.5, 1.7], [1.5, 0]].map(([a, b]) => new THREE.Vector2(a, b)))
    o.m.add(new THREE.ShapeGeometry(s2).translate(x, y, z + 3.05), 0x2e2117)
    for (const k of range(5)) o.m.box(0.32, 0.9 + hash(k, i) * 0.7, 0.3, x - 1.2 + k * 0.6, y, z + 3.3, [0xa93226, 0x1f6f79, 0xd9a441, 0x7c2d4a, 0x2f6b3a][k])
  }
  // Uch qator uylar.
  for (const row of range(3)) for (let x = hash(row, 9) * 6; x < s.P - 6;) {
    const k = Math.floor(x * 3) + row * 991
    const w = 6 + hash(k, 1) * 5
    const h = hash(k, 2) < 0.42 ? 5.8 + hash(k, 3) * 1.2 : 3.2 + hash(k, 3) * 0.9
    const z = -7 - row * 15 - hash(k, 4) * 3
    const mid = x + w / 2
    const taken = (Math.abs(mid - 62) < 17 && row > 0) || (Math.abs(mid - 176) < 22 && row > 0) || (mid > 105 && mid < 140 && row < 2)
    if (!taken) o.house(mid, at(mid, z), z, w, h, k)
    x += w + 0.4 + hash(k, 5) * (row ? 3 : 7)
  }
  // Bozor soyabonlari.
  for (const i of range(16)) {
    const [x, z] = [[100, 146, 88, 154][i % 4] + (hash(i, 7) - 0.5) * 12, -4 - hash(i, 8) * 5]
    const y = at(x, z)
    for (const k of range(8)) o.m.add(new THREE.BoxGeometry(0.4, 0.06, 2.2).rotateX(0.24).translate(x - 1.4 + k * 0.4, y + 2.3, z), k % 2 ? 0xf1e6cf : [0xc33b2e, 0x1f7f8c, 0xd9902f, 0x2f6b9a][i % 4])
    for (const k of [-1.4, 1.4]) o.m.tube(0.05, 0.05, 2.2, x + k, y, z + 0.8, 0x6d4a2c, 6)
    o.m.box(2.8, 0.7, 1, x, y, z + 0.2, 0x7a5533)
    for (const k of range(9)) o.m.add(new THREE.SphereGeometry(0.17, 8, 6).translate(x - 1.2 + k * 0.3, y + 0.82, z + 0.3), [0xd8b13c, 0xc0392b, 0x3f7a35, 0xe07b2a][k % 4])
  }
  s.put(o.m)
  const trees = [broadleaf(211, 1, 0.86, mulberry), broadleaf(212, 1, 1, plane), broadleaf(213, 1, 0.74, mulberry)]
  const tall = [broadleaf(214, 1, 0.52, slim), broadleaf(215, 1, 0.6, plane)]
  grow(s, trees, spread(s, 230, 5, [-2, -70], [4, 8], f, (x, z, r) => r < 0.8 && !(Math.abs(x - 62) < 8 && z > -26) && !(Math.abs(x - 176) < 9 && z > -30)))
  grow(s, tall, spread(s, 70, 6, [-14, -78], [8, 12.5], f, (x, z) => !(Math.abs(x - 62) < 9 && z > -26) && !(Math.abs(x - 176) < 10 && z > -30)))
  grow(s, trees, spread(s, 160, 7, [5, -6], [0.8, 1.8], f)) // butalar
}
