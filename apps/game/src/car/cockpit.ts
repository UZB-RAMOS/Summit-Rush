import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { CarKey } from '@sr/content'
import { hash } from '../world/noise.ts'
import { drawMark } from './badge.ts'
import type { Fit } from './fit.ts'
import { SALONS, type Salon, type Trim } from './salon.ts'
import { REST, SWEEP, type Wipers } from './wipers.ts'

type V3 = [number, number, number]
const { clamp, lerp, smoothstep } = THREE.MathUtils
const css = (c: number, k = 1) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`

/** Asboblarda ko'rinadigan raqamlar. */
export interface Gauges { speed: number; top: number; rpm: number; redline: number; gear: number; fuel: number; nitro: number; hour: number; km: number; boost: number }

const textures = new Map<string, THREE.Texture>()
/** Yuza rasmlari: bir marta chiziladi, hamma salonda ishlatiladi. */
function surface(kind: 'grain' | 'carbon' | 'wood' | 'cloth' | 'mesh'): THREE.Texture {
  const has = textures.get(kind)
  if (has) return has
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#808080'
  g.fillRect(0, 0, 256, 256)
  const dot = (i: number, k: number) => hash(i, k) * 256
  if (kind === 'grain') for (let i = 0; i < 2600; i++) { g.fillStyle = hash(i, 3) > 0.5 ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.24)'; g.beginPath(); g.ellipse(dot(i, 1), dot(i, 2), 1.4 + hash(i, 4) * 3, 1 + hash(i, 5) * 2, hash(i, 6) * 3, 0, 7); g.fill() }
  else if (kind === 'carbon') for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const s = g.createLinearGradient(x * 16, y * 16, x * 16 + 16, y * 16 + 16)
    const up = (x + y) % 4 < 2
    s.addColorStop(0, up ? '#d8d8d8' : '#4a4a4a'); s.addColorStop(1, up ? '#8c8c8c' : '#2c2c2c')
    g.fillStyle = s; g.fillRect(x * 16, y * 16, 16, 16)
  }
  else if (kind === 'wood') for (let i = 0; i < 90; i++) {
    g.strokeStyle = hash(i, 7) > 0.5 ? `rgba(255,240,220,${0.08 + hash(i, 8) * 0.25})` : `rgba(0,0,0,${0.1 + hash(i, 8) * 0.35})`
    g.lineWidth = 0.7 + hash(i, 9) * 3
    g.beginPath()
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, (i / 90) * 256 + Math.sin((x / 256) * 6.283 + i * 0.05) * 7 + Math.sin((x / 128) * 6.283 + 1) * 3)
    g.stroke()
  }
  else if (kind === 'cloth') for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { g.fillStyle = `rgb(${[90, 125, 165][(x + (y % 2) * 2) % 3]},${[90, 125, 165][(x + (y % 2) * 2) % 3]},${[90, 125, 165][(x + (y % 2) * 2) % 3]})`; g.fillRect(x * 4, y * 4, 4, 3) }
  else { g.fillStyle = '#303030'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#000'; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.beginPath(); g.arc(x * 16 + 8 + (y % 2) * 8, y * 16 + 8, 5, 0, 7); g.fill() } }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  t.colorSpace = kind === 'grain' ? THREE.NoColorSpace : THREE.SRGBColorSpace
  textures.set(kind, t)
  return t
}

/** Kesim nuqtalaridan silliq yuza: har z uchun kesim, orasi to'ldiriladi. */
function loft(rows: V3[][]): THREE.BufferGeometry {
  const n = rows[0].length
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3))
  const index: number[] = []
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) }
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
const tube = (points: V3[], r: number, closed = false, seg = 24, round = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), seg, r, round, closed)
const slab = (w: number, h: number, d: number, r = 0.008) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01))

type Skin = 'top' | 'low' | 'band' | 'stitch' | 'dark' | 'chrome' | 'glow' | 'mesh' | 'roof' | 'red' | 'glove' | 'belt'

/**
 * Haydovchi ko'zidan ko'rinadigan salon. Kuzov o'lchamlaridan quriladi: oyna, tom va eshiklar har mashinada o'z joyida.
 * Kuzovning o'ng tomoni +z, rul chapda.
 */
export class Cockpit {
  readonly group = new THREE.Group()
  /** Haydovchining ko'zi, kuzov koordinatasida. */
  readonly eye: THREE.Vector3
  private readonly wheel = new THREE.Group()
  private readonly owned: { dispose(): void }[] = []
  /** Orqa ko'zgudagi manzara: view.ts har bir necha kadrda chizadi. */
  readonly behind = new THREE.WebGLRenderTarget(384, 96, { type: THREE.HalfFloatType, samples: 2 })
  private readonly dials: { g: CanvasRenderingContext2D; map: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial }
  private readonly media: { g: CanvasRenderingContext2D; map: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial } | null = null
  private readonly strip: THREE.MeshBasicMaterial
  private readonly rain
  private readonly salon: Salon
  private readonly soft: THREE.MeshStandardMaterial[] = []
  private at = 0
  private wait = 0
  private slow = 0
  private turn = 0

  constructor(private readonly key: CarKey, fit: Fit, paint: THREE.Color) {
    const s = (this.salon = SALONS[key])
    const [x0, y0] = fit.meta.screen
    const roof = fit.roof
    const seatZ = -clamp(roof.half * 0.6, 0.27, 0.39)
    const eye = (this.eye = new THREE.Vector3(Math.min(fit.meta.seat[0] - 0.2, x0 - 0.76), Math.min(y0 + (roof.y - y0) * 0.68, roof.y - 0.115), seatZ))
    // Past sport mashinada tom labi ko'zga juda yaqin: yo'l ko'rinib tursin uchun u sal orqada tugaydi.
    const rx = Math.min(roof.x[1], x0 - 0.25, eye.x + 0.3)
    const wideAt = (x: number) => fit.width(x) - 0.09
    const zb = clamp(Math.min(roof.half + 0.24, wideAt(x0 - 0.25)), 0.55, 0.86)
    const yt = Math.min(y0 + 0.012, eye.y - 0.2)
    const xf0 = Math.min(eye.x + 0.7, x0 - 0.12)
    const parts = new Map<Skin, THREE.BufferGeometry[]>()
    const put = (skin: Skin, g: THREE.BufferGeometry, x = 0, y = 0, z = 0) => { if (x || y || z) g.translate(x, y, z); const l = parts.get(skin); if (l) l.push(g); else parts.set(skin, [g]) }

    // ——— Panel: kesim z bo'ylab o'zgaradi.
    const u = (z: number) => z / zb
    const near = (z: number, at: number, w: number) => Math.exp(-(((z - at) / w) ** 2))
    const face = (z: number) => xf0 - s.wrap * u(z) ** 2 * 1.2 - s.tilt * near(z, 0.05, 0.22) + s.peak * 0.4 * near(z, 0.45, 0.25)
    const ridge = (z: number) => yt - 0.028 * u(z) ** 2 + s.peak * near(z, 0, 0.24) * 0.5
    const bandY = (z: number) => ridge(z) - 0.075 + s.wave * Math.cos(u(z) * Math.PI) - Math.abs(s.wave) * 0.5
    const zs = Array.from({ length: 49 }, (_, i) => -zb + (i / 48) * zb * 2)
    const section = (list: (z: number) => [number, number][]) => loft(zs.map((z) => {
      const c = new THREE.SplineCurve(list(z).map(([x, y]) => new THREE.Vector2(x, y)))
      return c.getPoints(14).map((p): V3 => [p.x, p.y, z])
    }))
    put('top', section((z) => [[x0 + 0.05, y0 - 0.05 - 0.03 * u(z) ** 2], [lerp(x0, face(z), 0.35), ridge(z) + 0.004], [face(z) + 0.05, ridge(z)], [face(z) + 0.008, ridge(z) - 0.012], [face(z), ridge(z) - 0.034], [face(z) + 0.02, bandY(z) + 0.004]]))
    const thick = s.tall
    const bandAt = (z: number, k: number): [number, number] => [face(z) + 0.016 + 0.012 * Math.sin(k * Math.PI) * -1, bandY(z) - thick * k]
    put('band', section((z) => [[face(z) + 0.05, bandY(z) + 0.01], bandAt(z, 0), bandAt(z, 0.5), bandAt(z, 1), [face(z) + 0.05, bandY(z) - thick - 0.01]]))
    put('low', section((z) => [[face(z) + 0.05, bandY(z) - thick + 0.006], [face(z) + 0.004, bandY(z) - thick - 0.012], [face(z) + 0.002, bandY(z) - thick - 0.07], [face(z) + 0.05, bandY(z) - thick - 0.17], [face(z) + 0.2, bandY(z) - thick - 0.3]]))
    const line = (f: (z: number) => V3, skin: Skin, r: number, a = -zb, b = zb) => put(skin, tube(Array.from({ length: 25 }, (_, i) => f(a + ((b - a) * i) / 24)), r, false, 72, 6))
    line((z) => [face(z) + 0.012, bandY(z) + 0.004, z], 'chrome', 0.0028)
    line((z) => [face(z) + 0.012, bandY(z) - thick - 0.004, z], 'glow', 0.0026)
    // Tikuv: uzuq-uzuq ip.
    for (let i = 0; i < 64; i++) { const z = -zb + 0.03 + (i / 63) * (zb * 2 - 0.06); put('stitch', new THREE.CylinderGeometry(0.0014, 0.0014, 0.015, 5).rotateX(Math.PI / 2), face(z) + 0.034, ridge(z) + 0.0035, z) }

    // ——— Shamol yo'llari.
    const vent = (z: number, y: number, w: number, h: number) => {
      const x = face(z) + 0.006
      if (s.vent === 'round') {
        const r = Math.min(h * 0.62, 0.043)
        put('dark', new THREE.CylinderGeometry(r, r, 0.03, 28).rotateZ(Math.PI / 2), x, y, z)
        put('chrome', new THREE.TorusGeometry(r, 0.005, 8, 32).rotateY(Math.PI / 2), x - 0.015, y, z)
        for (let i = 0; i < 5; i++) put('band', slab(0.004, 0.006, r * 1.9, 0.002).rotateX((i / 5) * Math.PI), x - 0.016, y, z)
        put('chrome', new THREE.SphereGeometry(0.009, 12, 8), x - 0.018, y, z)
      } else {
        const [W, H] = s.vent === 'tall' ? [w * 0.62, h * 1.25] : s.vent === 'slim' ? [w * 1.35, h * 0.42] : [w, h]
        put('dark', slab(0.03, H, W, 0.008), x, y, z)
        for (const [dy, dz, a, b] of [[H / 2, 0, 0.005, W + 0.008], [-H / 2, 0, 0.005, W + 0.008], [0, W / 2, H, 0.005], [0, -W / 2, H, 0.005]]) put('chrome', slab(0.012, a, b, 0.002), x - 0.013, y + dy, z + dz)
        const bars = s.vent === 'slim' ? 1 : 4
        for (let i = 1; i <= bars; i++) put('band', slab(0.018, 0.0035, W - 0.01, 0.0015).rotateZ(0.35), x - 0.009, y - H / 2 + (H * i) / (bars + 1), z)
        put('chrome', slab(0.012, 0.011, 0.008, 0.002), x - 0.018, y, z)
      }
    }
    const mid = (z: number) => bandY(z) - thick * 0.45
    vent(-zb + 0.11, mid(-zb + 0.11), 0.13, Math.min(0.075, thick))
    vent(zb - 0.11, mid(zb - 0.11), 0.13, Math.min(0.075, thick))
    const centre = 0.02
    const inset = s.screen === 'inset' || s.screen === 'radio' || s.screen === 'tall'
    const ventY = inset ? ridge(0) - 0.052 : mid(0)
    if (s.vent === 'round') for (const k of s.screen === 'none' ? [-1, 0, 1] : [-1, 1]) vent(centre + k * 0.098, ventY - (inset ? 0.006 : 0), 0.1, inset ? 0.06 : 0.07)
    else for (const k of [-1, 1]) vent(centre + k * 0.085, ventY, 0.15, inset ? 0.05 : 0.062)

    // ——— Asboblar.
    const wideDial = s.bezel === 'wide'
    const [dw, dh] = wideDial ? [0.33, 0.115] : s.bezel === 'race' ? [0.24, 0.12] : s.bezel === 'single' ? [0.26, 0.135] : [0.31, 0.13]
    const dx = face(seatZ) + (wideDial ? 0.02 : -0.024)
    const dy = ridge(seatZ) - 0.028
    if (!wideDial) {
      // Soyabon: yarim ellips, haydovchi tomonga chiqib turadi.
      const arch = (out: number, x: number): V3[] => Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * Math.PI; const e = s.bezel === 'race' ? 0.35 : s.bezel === 'tft' ? 0.5 : 0.8; return [x, dy - 0.04 + (dh / 2 + 0.036 + out) * Math.abs(Math.sin(a)) ** e, seatZ - Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * (dw / 2 + 0.018 + out)] })
      put('top', loft([arch(0, dx + 0.02), arch(0, dx - 0.036), arch(0.004, dx - 0.045), arch(0.014, dx - 0.041), arch(0.02, dx - 0.03), arch(0.004, dx + 0.14)]))
      put('dark', slab(0.03, dh + 0.012, dw + 0.02), dx + 0.026, dy - 0.012, seatZ)
    } else put('dark', slab(0.016, dh + 0.022, dw + 0.34, 0.012), dx - 0.012, dy + 0.004, seatZ + 0.17)
    const canvas = (w: number, h: number) => {
      const c = document.createElement('canvas')
      ;[c.width, c.height] = [w, h]
      const map = new THREE.CanvasTexture(c)
      map.colorSpace = THREE.SRGBColorSpace
      map.anisotropy = 4
      const mat = new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false })
      this.owned.push(map, mat)
      return { g: c.getContext('2d')!, map, mat }
    }
    const show = (mat: THREE.Material, w: number, h: number, x: number, y: number, z: number, lean = 0.12) => {
      const g = new THREE.PlaneGeometry(w, h).rotateY(-Math.PI / 2).rotateZ(-lean)
      this.owned.push(g)
      const m = new THREE.Mesh(g, mat)
      m.position.set(x, y, z)
      this.group.add(m)
    }
    this.dials = canvas(768, Math.round((768 * dh) / dw))
    show(this.dials.mat, dw, dh, dx + (wideDial ? -0.022 : 0.004), dy + (wideDial ? 0.004 : -0.008), seatZ, wideDial ? 0.05 : 0.14)

    // ——— Markaziy ekran.
    const under = bandY(centre) - thick
    if (s.screen !== 'none') {
      const box: Record<string, [w: number, h: number, x: number, y: number, z: number, lean: number]> = {
        radio: [0.17, 0.05, face(centre) - 0.012, ventY - 0.075, centre, 0.05],
        inset: [0.2, 0.108, face(centre) - 0.012, ventY - 0.093, centre, 0.08],
        float: [0.245, 0.135, face(centre) - 0.035, ridge(centre) + 0.022, centre, 0.1],
        tall: [0.185, 0.225, face(centre) - 0.03, ventY - 0.155, centre, 0.22],
        wide: [0.3, 0.115, dx - 0.022, dy + 0.004, seatZ + 0.34, 0.05],
      }
      const [w, h, x, y, z, lean] = box[s.screen]
      this.media = canvas(Math.round((w / Math.max(w, h)) * 640), Math.round((h / Math.max(w, h)) * 640))
      if (s.screen !== 'wide') {
        put('dark', slab(0.016, h + 0.016, w + 0.016, 0.008).rotateZ(-lean), x + 0.01, y, z)
        if (s.screen === 'float') put('chrome', slab(0.004, h + 0.02, w + 0.02, 0.002).rotateZ(-lean), x + 0.018, y, z)
      }
      show(this.media.mat, w, h, x, y, z, lean)
    }
    // Iqlim tugmalari va dastaklari.
    const cy = s.screen === 'tall' ? under - 0.16 : s.screen === 'inset' ? Math.min(under - 0.045, ventY - 0.182) : under - 0.045
    const cx = face(centre) - 0.004
    if (s.shift !== 'buttons' || s.screen === 'none') for (const k of [-1, 0, 1]) {
      put('dark', new THREE.CylinderGeometry(0.02, 0.022, 0.024, 24).rotateZ(Math.PI / 2), cx - 0.004, cy, centre + k * 0.066)
      put('chrome', new THREE.TorusGeometry(0.0205, 0.0022, 6, 28).rotateY(Math.PI / 2), cx - 0.016, cy, centre + k * 0.066)
      put('glow', slab(0.003, 0.011, 0.002, 0.0008).rotateX(k * 0.6), cx - 0.017, cy + 0.008, centre + k * 0.066 + k * 0.004)
    }
    else for (let i = 0; i < 7; i++) put(i === 3 ? 'red' : 'chrome', slab(0.018, 0.02, 0.018, 0.004), cx - 0.004, cy, centre - 0.081 + i * 0.027)

    // ——— Tunnel va uzatma dastagi.
    const floor = Math.min(under - (s.screen === 'tall' ? 0.36 : 0.24), fit.meta.seat[1] + 0.27)
    const back = eye.x - 0.35
    const long = face(0) + 0.06 - back
    const slope = 0.1
    put('low', loft([-0.125, -0.115, -0.09, 0.09 + centre * 2, 0.115 + centre * 2, 0.125 + centre * 2].map((z, i): V3[] => { const h = i === 0 || i === 5 ? -0.25 : i === 1 || i === 4 ? -0.012 : 0; return [[back, floor + h, z], [back + long * 0.5, floor + h + slope * 0.3, z], [back + long, floor + h + slope + (h ? 0 : 0.05), z]] })))
    put('band', slab(long * 0.8, 0.006, 0.15, 0.003).rotateZ(slope / long * 0.7), back + long * 0.55, floor + slope * 0.42, centre)
    for (const z of [-0.076, 0.076]) put('chrome', slab(long * 0.8, 0.008, 0.004, 0.002).rotateZ(slope / long * 0.7), back + long * 0.55, floor + slope * 0.42 + 0.002, centre + z)
    const [lx, ly] = [eye.x + 0.34, floor + slope * 0.45]
    if (s.shift === 'stick' || s.shift === 'auto' || s.shift === 'lever') {
      put('low', new THREE.ConeGeometry(0.045, 0.07, 20, 4, true), lx, ly + 0.035, centre)
      put('chrome', new THREE.CylinderGeometry(0.0055, 0.0065, 0.1, 10), lx, ly + 0.09, centre)
      if (s.shift === 'stick') { put('band', new THREE.SphereGeometry(0.024, 20, 14).scale(1, 1.1, 1), lx, ly + 0.15, centre); put('chrome', new THREE.CylinderGeometry(0.014, 0.014, 0.003, 18), lx, ly + 0.176, centre) }
      else if (s.shift === 'auto') { put('low', slab(0.04, 0.075, 0.05, 0.018), lx, ly + 0.145, centre); put('chrome', slab(0.012, 0.03, 0.03, 0.004), lx - 0.018, ly + 0.155, centre) }
      else { put('low', slab(0.05, 0.034, 0.1, 0.015), lx, ly + 0.145, centre); put('low', new THREE.SphereGeometry(0.019, 16, 12), lx + 0.02, ly + 0.09, centre + 0.09); put('chrome', new THREE.CylinderGeometry(0.004, 0.004, 0.08, 8), lx + 0.02, ly + 0.05, centre + 0.09) }
    } else if (s.shift === 'knob') { put('dark', new THREE.CylinderGeometry(0.034, 0.036, 0.024, 32), lx, ly + 0.018, centre); put('chrome', new THREE.TorusGeometry(0.034, 0.003, 8, 32).rotateX(Math.PI / 2), lx, ly + 0.03, centre) }
    else { put('red', slab(0.045, 0.02, 0.045, 0.008), lx, ly + 0.022, centre); put('chrome', new THREE.TorusGeometry(0.034, 0.0035, 8, 28).rotateX(Math.PI / 2), lx, ly + 0.02, centre); for (let i = 0; i < 3; i++) put('dark', slab(0.028, 0.014, 0.032, 0.005), lx + 0.07 + i * 0.035, ly + 0.026 + i * 0.006, centre) }

    // Oyoq osti: pol va old devor, tirqishdan yo'l ko'rinmaydi.
    const deep = floor - 0.24
    put('belt', slab(long + 0.9, 0.02, zb * 2 + 0.2, 0.004), back + long * 0.5, deep, 0)
    put('belt', slab(0.02, 0.5, zb * 2 + 0.2, 0.004), face(0) + 0.19, deep + 0.2, 0)

    // ——— Eshiklar: tepasi oyna etagi, tirsak suyanadigan joy, tutqich, karnay.
    for (const side of [-1, 1]) {
      const xs = Array.from({ length: 13 }, (_, i) => lerp(back - 0.35, face(side * zb) + 0.1, i / 12))
      const belt = (x: number) => Math.min(fit.belt(x) + 0.01, lerp(yt + 0.035, yt - 0.005, smoothstep(x, 0, xf0)))
      const zd = (x: number) => side * Math.min(wideAt(x), zb + 0.05)
      const wall = (list: (x: number) => [y: number, inward: number][]) => loft(xs.map((x) => new THREE.SplineCurve(list(x).map(([y, z]) => new THREE.Vector2(y, z))).getPoints(12).map((p): V3 => [x, p.x, zd(x) - side * p.y])))
      put('top', wall((x) => [[belt(x) - 0.01, -0.09], [belt(x), -0.02], [belt(x) - 0.002, 0.012], [belt(x) - 0.02, 0.03], [belt(x) - 0.08, 0.022]]))
      put('band', wall((x) => [[belt(x) - 0.075, 0.026], [belt(x) - 0.1, 0.034], [belt(x) - 0.13, 0.026]]))
      put('low', wall((x) => [[belt(x) - 0.126, 0.024], [belt(x) - 0.2, 0.026], [belt(x) - 0.235, 0.085], [belt(x) - 0.27, 0.08], [belt(x) - 0.3, 0.03], [belt(x) - 0.62, 0.02]]))
      const h = eye.x + 0.3
      put('chrome', tube([[h - 0.06, belt(h) - 0.1, zd(h) - side * 0.036], [h - 0.045, belt(h) - 0.1, zd(h) - side * 0.056], [h + 0.045, belt(h) - 0.096, zd(h) - side * 0.056], [h + 0.06, belt(h) - 0.096, zd(h) - side * 0.036]], 0.0055))
      for (let i = 0; i < 4; i++) put('dark', slab(0.024, 0.009, 0.017, 0.003), h - 0.03 + i * 0.03, belt(h) - 0.228, zd(h) - side * 0.066)
      line2(put, xs, (x) => [x, belt(x) - 0.13, zd(x) - side * 0.029])
      put('mesh', new THREE.CylinderGeometry(0.075, 0.075, 0.012, 32).rotateX(Math.PI / 2), h + 0.1, belt(h) - 0.42, zd(h) - side * 0.03)
      // Oyna ustuni: etagidan tomgacha torayib boradi.
      const foot: V3 = [x0 - 0.1, y0 - 0.03, side * (zb + 0.03)]
      const head: V3 = [rx + 0.02, roof.y - 0.035, side * (roof.half + 0.005)]
      const pillar = (k: number, a: number, b: number): V3 => [lerp(foot[0], head[0], k) + a, lerp(foot[1], head[1], k) + Math.sin(k * Math.PI) * (roof.y - y0) * 0.09, lerp(foot[2], head[2], k) + side * b + side * Math.sin(k * Math.PI) * 0.018]
      const ks = Array.from({ length: 13 }, (_, i) => i / 12)
      put('roof', loft(ks.map((k): V3[] => { const w = lerp(0.036, 0.026, k); return [pillar(k, w * 1.5, 0.03), pillar(k, w * 1.1, -0.006), pillar(k, 0, -w * 0.72), pillar(k, -w * 1.1, -w * 0.5), pillar(k, -w * 1.5, 0.03)] })))
      // Tom qirrasi va orqa ustun.
      put('roof', loft(Array.from({ length: 8 }, (_, i): V3[] => { const x = lerp(rx + 0.05, back - 0.5, i / 7); return [[x, roof.y - 0.055, side * (roof.half + 0.05)], [x, roof.y - 0.062, side * (roof.half + 0.005)], [x, roof.y - 0.05, side * (roof.half - 0.05)], [x, roof.y - 0.04, side * (roof.half - 0.1)]] })))
      const bx = eye.x - 0.18
      put('roof', loft([0, 0.5, 1].map((k): V3[] => { const z = lerp(Math.abs(zd(bx)), roof.half + 0.02, k); const y = lerp(belt(bx) - 0.03, roof.y - 0.05, k); return [[bx + 0.07, y, side * (z + 0.03)], [bx + 0.06, y, side * (z - 0.02)], [bx - 0.06, y, side * (z - 0.02)], [bx - 0.07, y, side * (z + 0.03)]] })))
      put('belt', slab(0.004, 0.42, 0.045, 0.002).rotateX(side * 0.12), bx + 0.065, lerp(belt(bx), roof.y, 0.45), side * (roof.half + 0.03))
      // Quyosh soyaboni.
      put('roof', slab(0.15, 0.014, Math.min(0.3, roof.half * 0.62), 0.006).rotateZ(-0.12), rx - 0.075, roof.y - 0.062, side * roof.half * 0.54)
    }
    put('roof', loft([-1, -0.5, 0, 0.5, 1].map((k): V3[] => { const z = k * (roof.half - 0.06); const y = roof.y - 0.034 - 0.012 * k * k; return [[rx + 0.085, y - 0.014, z], [rx + 0.05, y - 0.022, z], [rx + 0.01, y - 0.018, z], [rx - 0.2, y + 0.002, z], [back - 0.5, y, z]] })))
    // Orqa ko'rinish ko'zgusi.
    const [mx, my] = [Math.min(rx + 0.03, eye.x + 0.5), roof.y - 0.105]
    put('dark', slab(0.022, 0.062, 0.215, 0.012).rotateY(-0.22), mx, my, 0)
    put('dark', new THREE.CylinderGeometry(0.007, 0.01, 0.07, 10).rotateZ(-0.5), mx + 0.02, my + 0.045, 0)
    const mirror = new THREE.PlaneGeometry(0.2, 0.05).rotateY(-Math.PI / 2 - 0.22)
    // Ko'zguda chap bilan o'ng almashadi.
    const flip = mirror.attributes.uv
    for (let i = 0; i < flip.count; i++) flip.setX(i, 1 - flip.getX(i))
    this.behind.texture.colorSpace = THREE.LinearSRGBColorSpace
    const glassy = new THREE.MeshBasicMaterial({ map: this.behind.texture, color: 0xd8dde2, fog: false })
    this.owned.push(this.behind)
    this.owned.push(mirror, glassy)
    const m = new THREE.Mesh(mirror, glassy)
    m.position.set(mx - 0.0125, my, -0.003)
    this.group.add(m)

    // ——— Materiallar.
    const look = (t: Trim): THREE.MeshStandardMaterialParameters => t === 'carbon' ? { map: surface('carbon'), roughness: 0.28, metalness: 0.3, color: 0x55595d } : t === 'wood' ? { map: surface('wood'), roughness: 0.32, color: new THREE.Color(s.band).multiplyScalar(2) }
      : t === 'metal' ? { color: s.band, metalness: 0.9, roughness: 0.34 } : t === 'cloth' ? { map: surface('cloth'), roughness: 1, color: new THREE.Color(s.band).multiplyScalar(1.8) } : t === 'paint' ? { color: paint, roughness: 0.3 } : { color: s.band, roughness: 0.16 }
    const grain = { bumpMap: surface('grain'), bumpScale: 0.3 }
    const make: Record<Exclude<Skin, 'glow'>, THREE.MeshStandardMaterialParameters> = {
      top: { color: s.top, roughness: 0.82, ...grain }, low: { color: s.low, roughness: 0.68, ...grain }, band: look(s.trim), stitch: { color: s.stitch, roughness: 0.9 }, dark: { color: 0x0b0c0d, roughness: 0.38 },
      chrome: { color: 0xc3c8cc, metalness: 0.95, roughness: 0.24 }, mesh: { map: surface('mesh'), roughness: 0.8 }, roof: { color: s.low > 0x808080 ? 0xa79c8b : 0x3a3b3d, roughness: 0.95, map: surface('cloth') }, red: { color: 0xb3161a, roughness: 0.4 },
      glove: { color: 0x141518, roughness: 0.7, ...grain }, belt: { color: 0x17181a, roughness: 0.95, map: surface('cloth') },
    }
    this.strip = new THREE.MeshBasicMaterial({ color: s.glow, fog: false })
    this.owned.push(this.strip)
    const mats = new Map<Skin, THREE.Material>([['glow', this.strip]])
    const bake = (list: Map<Skin, THREE.BufferGeometry[]>, into: THREE.Object3D, shade: boolean) => {
      for (const [skin, all] of list) {
        let mat = mats.get(skin)
        if (!mat) { mats.set(skin, (mat = this.lamp(skin, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, envMapIntensity: skin === 'chrome' || skin === 'band' ? 0.6 : 0.4, ...make[skin as 'top'] })))); this.owned.push(mat) }
        const g = mergeGeometries(all.map((a) => {
          const b = a.index ? a.toNonIndexed() : a
          const p = b.attributes.position, n = b.attributes.normal
          const uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 3)
          const k = skin === 'top' || skin === 'low' || skin === 'glove' ? 5 : skin === 'wood' as Skin ? 3 : skin === 'mesh' ? 7 : 8
          for (let i = 0; i < p.count; i++) {
            const [nx, ny, nz] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))]
            uv.set(ny > nx && ny > nz ? [p.getZ(i) * k, p.getX(i) * k] : nz > nx ? [p.getX(i) * k, p.getY(i) * k] : [p.getZ(i) * k, p.getY(i) * k], i * 2)
            // Pastga yorug'lik kam tushadi.
            col.fill(shade ? lerp(0.22, 1, smoothstep(p.getY(i), yt - 0.5, yt - 0.02)) : 0.85, i * 3, i * 3 + 3)
          }
          b.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
          b.setAttribute('color', new THREE.BufferAttribute(col, 3))
          for (const name of Object.keys(b.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) b.deleteAttribute(name)
          return b
        }))
        for (const a of all) a.dispose()
        this.owned.push(g)
        into.add(new THREE.Mesh(g, mat))
      }
    }
    bake(parts, this.group, true)

    // ——— Rul: aylanma, kegay, belgi, qo'llar. O'z tekisligi: x — o'ngga (z), y — tepaga.
    parts.clear()
    this.steering(put, s)
    const spin = new Map([...parts].map(([k, l]) => [k, l.map((g) => g.rotateY(-Math.PI / 2))] as const))
    bake(spin, this.wheel, false)
    const badge = canvas(128, 128)
    badge.g.translate(64, 64)
    badge.g.fillStyle = css(s.low, 0.5); badge.g.fillRect(-64, -64, 128, 128)
    badge.g.fillStyle = '#d9dee2'
    drawMark(badge.g, key, 46)
    const disc = new THREE.CircleGeometry(0.026, 32).rotateY(-Math.PI / 2)
    const plate = new THREE.MeshStandardMaterial({ map: badge.map, roughness: 0.35, metalness: 0.4 })
    this.owned.push(disc, plate)
    const b = new THREE.Mesh(disc, plate)
    b.position.x = -0.031
    this.wheel.add(b)
    const column = new THREE.Group()
    column.position.set(Math.min(eye.x + 0.46, dx - 0.14), Math.min(eye.y - 0.37, dy - 0.158), seatZ)
    column.rotation.z = -0.4
    column.add(this.wheel)
    this.group.add(column)

    // ——— Old oyna: ichkaridan ko'rinadigan tomchilar, supurgi yo'li tozalanadi.
    const pane: V3[][] = Array.from({ length: 9 }, (_, i) => { const k = i / 8; return Array.from({ length: 13 }, (_, j): V3 => { const w = (j / 12) * 2 - 1; return [lerp(x0 - 0.02, rx + 0.03, k) - 0.05 * w * w, lerp(y0 - 0.02, roof.y - 0.03, k) + Math.sin(k * Math.PI) * (roof.y - y0) * 0.08, w * lerp(zb + 0.04, roof.half, k)] }) })
    this.rain = {
      wet: { value: 0 }, power: { value: 0 }, hits: { value: new THREE.Vector3() }, slide: { value: 0 }, time: { value: 0 }, phase: { value: 0 }, light: { value: new THREE.Color(1, 1, 1) }, pivot: { value: new THREE.Vector4() }, base: { value: new THREE.Vector4(x0, y0, rx - x0, roof.y - y0) }, reach: { value: 0.5 },
    }
    const water = new THREE.ShaderMaterial({
      uniforms: this.rain, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 at; void main(){ at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 at; uniform float wet, power, time, slide, phase, reach; uniform vec4 pivot, base; uniform vec3 light, hits;
        vec3 h3(vec2 p){ return fract(sin(vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)))) * 43758.5453); }
        float since(vec2 q, float p0){
          vec2 d = q - vec2(p0, .03); float r = length(d);
          if (r > reach * 1.02 || r < .03) return 1.;
          float a = atan(d.y, d.x), k = clamp((a - ${REST.toFixed(2)}) / ${(SWEEP - REST).toFixed(2)}, 0., 1.);
          if (a > ${(SWEEP + 0.03).toFixed(2)}) return 1.;
          float p = acos(1. - 2. * k) / 6.2832, f = fract(phase);
          return min(fract(f - p), fract(f - 1. + p));
        }
        vec4 bead(vec2 q, float size, float need){
          vec2 g = q * size, c = floor(g), f = fract(g) - .5; vec3 h = h3(c);
          vec2 d = f - (h.xy - .5) * .5; float r = mix(.08, .26, h.z * h.z);
          float on = step(1. - need * .8, fract(h.x * 9.1 + h.y));
          float k = (1. - smoothstep(r * .6, r, length(d * vec2(1., .82)))) * on;
          return vec4(d / r, k, h.z);
        }
        // Oynaga hozir urilgan tomchi: yorilib, atrofga sachraydi va so'nadi. x — sachratqi, y — o'rtasidagi dog'.
        vec2 hit(vec2 q, float size, float quick, float need){
          vec2 g = q * size, c = floor(g), f = fract(g) - .5;
          float own = h3(c).z, t = time * quick + own * 17., n = floor(t), s = t - n;
          vec3 h = h3(c + n * vec2(.73, 1.19));
          if (h.z > need) return vec2(0.);
          vec2 d = f - (h.xy - .5) * .4; float dot_ = smoothstep(.13, .05, length(d * vec2(1., .8)) + s * .07), spray = 0.;
          // To'rtta mayda bo'lak har tomonga, ko'proq tepaga sachraydi.
          for (int i = 0; i < 4; i++) {
            float w = h.x * 6.3 + float(i) * 1.7 + h.y * float(i);
            vec2 e = d - vec2(cos(w), sin(w) + .25) * (.05 + .27 * sqrt(s) * fract(h.y * 7.3 + float(i) * .37));
            spray = max(spray, smoothstep(.05 - .025 * s, .012, length(e)));
          }
          return vec2(spray * (1. - s), dot_ * (1. - s));
        }
        void main(){
          vec2 q = vec2(at.z, dot(at.xy - base.xy, normalize(base.zw)));
          float age = phase > 0. ? min(since(q, pivot.x), since(q, pivot.y)) : 1.;
          float fresh = smoothstep(.02, .55, age) * wet;
          vec4 a = bead(q, 34., fresh), b = bead(q + 3.7, 68., fresh);
          // Yirik tomchi og'irlashib pastga sirg'aladi.
          vec2 s = vec2(q.x * 13., q.y * 2.2 + slide); vec4 c = bead(s, 1., fresh * .55); c.z *= power;
          vec4 d = a.z > .1 ? a : b.z > .1 ? b : c;
          float film = wet * smoothstep(.0, .02, age) * .035 + (age < .05 ? .06 * power : 0.);
          float k = max(d.z, 0.);
          float shine = clamp(.35 - d.y * .75, 0., 1.);
          vec3 col = light * mix(.1, .62, shine) + pow(max(0., 1. - length(d.xy - vec2(-.3, .42)) * 2.4), 2.) * light * .5;
          float al = max(k * mix(.34, .6, shine), film);
          vec3 tone = mix(light * .7, col, step(.01, k));
          if (hits.x + hits.y + hits.z > .01) {
            // Yomg'ir tomchisi yoriladi, do'l donasi chars etib sakraydi, qor uchquni yopishib eriydi.
            vec2 w = max(hit(q, 15., 6., hits.x * .34), hit(q + 5.3, 27., 8., hits.x * .45));
            vec2 e = hit(q + 2.1, 13., 7., hits.y * .34), s = hit(q + 8.7, 17., 1.3, hits.z * .45);
            float drop = max(w.x * .62, w.y * .5), ice = max(e.y, e.x * .5), flake = s.y * .6;
            float now = max(drop, max(ice, flake));
            tone = mix(tone, light * (drop > max(ice, flake) ? .85 : 1.1), step(al * .8, now)); al = max(al, now);
          }
          if (al < .004) discard; gl_FragColor = vec4(tone, al);
          #include <colorspace_fragment>
        }`,
    })
    const sheet = loft(pane)
    this.owned.push(water, sheet)
    const drops = new THREE.Mesh(sheet, water)
    drops.renderOrder = 6
    this.group.add(drops)
    this.group.traverse((o) => { o.frustumCulled = false })
  }

  /** Tunda salonning o'zi ham sal yoritiladi: tugma va panel qop-qora bo'lib qolmaydi. */
  private lamp(skin: Skin, mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    if (skin === 'mesh' || skin === 'dark') return mat
    mat.emissive.copy(mat.color).lerp(new THREE.Color(this.salon.glow), 0.04)
    mat.emissiveMap = mat.map
    this.soft.push(mat)
    return mat
  }

  private steering(put: (skin: Skin, g: THREE.BufferGeometry, x?: number, y?: number, z?: number) => void, s: Salon): void {
    const R = 0.182
    const flat = s.wheel === 'flat' ? 0.7 : s.wheel === 'three' ? 0.86 : 1
    const ring = (a: number): V3 => {
      const [c, n] = [Math.cos(a), Math.sin(a)]
      if (s.wheel === 'yoke') { const k = (Math.abs(c) ** 4 + Math.abs(n / 0.72) ** 4) ** -0.25; return [c * R * k, n * R * k, 0] }
      return [c * R, Math.max(n * R, -R * flat + 0.02 * (c * c)), 0]
    }
    const arc = (a: number, b: number, r: number, skin: Skin) => put(skin, tube(Array.from({ length: 40 }, (_, i) => ring(a + ((b - a) * i) / 39)), r, false, 90, 14))
    const T = Math.PI
    if (s.wheel === 'yoke') { arc(-0.8, 1.0, 0.0165, 'low'); arc(T - 1.0, T + 0.8, 0.0165, 'low'); arc(-T + 0.8, -0.8, 0.013, 'band') }
    else {
      const two = s.wheel === 'four' || s.wheel === 'two'
      arc(-0.35, two ? 0.75 : 0.65, 0.0165, 'low'); arc(T - (two ? 0.75 : 0.65), T + 0.35, 0.0165, 'low')
      arc(two ? 0.75 : 0.65, T - (two ? 0.75 : 0.65), 0.0155, two && s.trim === 'wood' ? 'band' : 'top'); arc(T + 0.35, 2 * T - 0.35, 0.0155, s.wheel === 'flat' && s.trim === 'carbon' ? 'band' : 'top')
      if (s.wheel === 'flat') put('red', slab(0.022, 0.034, 0.034, 0.004), 0, R, 0)
    }
    // Tikuv: ichki chet bo'ylab.
    for (let i = 0; i < 56; i++) { const a = (i / 56) * T * 2; if (s.wheel === 'yoke' && Math.sin(a) > 0.75) continue; const [x, y] = ring(a); put('stitch', new THREE.CylinderGeometry(0.0012, 0.0012, 0.009, 4).rotateZ(a), x * 0.912, y * 0.912, 0.004) }
    // Markaz va kegaylar.
    const hub = s.wheel === 'classic' ? slab(0.15, 0.085, 0.05, 0.02) : s.wheel === 'two' ? slab(0.13, 0.075, 0.046, 0.034) : new THREE.CylinderGeometry(s.wheel === 'four' ? 0.062 : 0.052, 0.06, 0.05, 40).rotateX(T / 2)
    put('low', hub, 0, 0, 0.004)
    put('chrome', new THREE.TorusGeometry(0.0275, 0.002, 8, 36), 0, 0, 0.0305)
    const spoke = (a: number, w: number, skin: Skin, from = 0.045) => {
      const [x, y] = ring(a)
      const l = Math.hypot(x, y)
      const g = slab(l - from + 0.006, w, 0.014, 0.006).translate((l + from) / 2, 0, 0).rotateZ(Math.atan2(y, x))
      put(skin, g, 0, 0, 0.004)
    }
    if (s.wheel === 'two') { spoke(0, 0.036, 'chrome'); spoke(T, 0.036, 'chrome') }
    else if (s.wheel === 'four') for (const a of [0.12, T - 0.12, -0.75, T + 0.75]) spoke(a, 0.03, a < 0 || a > T ? 'low' : 'chrome')
    else if (s.wheel === 'classic') { spoke(-0.1, 0.05, 'low'); spoke(T + 0.1, 0.05, 'low'); spoke(-T / 2, 0.06, 'low') }
    else { spoke(0, 0.042, 'dark'); spoke(T, 0.042, 'dark'); if (s.wheel !== 'yoke') for (const k of [-1, 1]) { const g = slab(0.013, R * flat - 0.035, 0.012, 0.005).rotateZ(k * 0.16); put(s.trim === 'metal' || s.trim === 'paint' ? 'band' : 'chrome', g, k * 0.024, -(R * flat + 0.035) / 2, 0.006) } }
    // Kegaydagi tugmalar.
    if (s.wheel !== 'classic') for (const k of [-1, 1]) {
      put('chrome', new THREE.TorusGeometry(0.013, 0.0018, 6, 24), k * 0.098, 0.002, 0.013)
      put('dark', new THREE.CylinderGeometry(0.0115, 0.0115, 0.006, 20).rotateX(T / 2), k * 0.098, 0.002, 0.013)
      put('chrome', slab(0.011, 0.007, 0.004, 0.0015), k * 0.127, 0.008, 0.013)
      put('chrome', slab(0.011, 0.007, 0.004, 0.0015), k * 0.127, -0.006, 0.013)
    }
    if (s.shift === 'buttons' || s.shift === 'auto') for (const k of [-1, 1]) put(s.trim === 'carbon' ? 'band' : 'chrome', slab(0.034, 0.105, 0.004, 0.002).rotateZ(k * -0.22), k * 0.125, 0.045, -0.026)
    // Qo'llar: kaft, to'rt barmoq rulni o'raydi, bosh barmoq ustida, yengi pastga ketadi.
    for (const k of [-1, 1]) {
      const at = k > 0 ? 0.16 : T - 0.16
      const [x, y] = ring(at)
      const w = (dx: number, dy: number, dz: number): V3 => [x + k * dx, y + dy, dz]
      put('glove', new THREE.SphereGeometry(1, 20, 14).scale(0.03, 0.043, 0.021).rotateZ(-k * 0.18), x + k * 0.03, y - 0.004, 0.012)
      for (let i = 0; i < 4; i++) { const dy = 0.03 - i * 0.021; put('glove', tube([w(0.034, dy, 0.004), w(0.03, dy, -0.022), w(0.004, dy + 0.002, -0.029), w(-0.021, dy + 0.003, -0.016), w(-0.024, dy + 0.003, 0.002)], 0.0098 - i * 0.0005, false, 16, 10)); put('glove', new THREE.SphereGeometry(0.0098 - i * 0.0005, 10, 8), ...w(-0.024, dy + 0.003, 0.002)) }
      put('glove', tube([w(0.024, 0.018, 0.024), w(0.008, 0.036, 0.024), w(-0.004, 0.056, 0.02)], 0.0112, false, 12, 10))
      put('glove', new THREE.SphereGeometry(0.0112, 10, 8), ...w(-0.004, 0.056, 0.02))
      put('glove', tube([w(0.032, -0.02, 0.014), w(0.044, -0.06, 0.03), w(0.054, -0.09, 0.045)], 0.026, false, 12, 14))
      put('red', tube([w(0.051, -0.082, 0.041), w(0.0545, -0.092, 0.046)], 0.0285, false, 4, 16))
      put('dark', tube([w(0.054, -0.09, 0.045), w(0.07, -0.17, 0.1), w(0.09, -0.3, 0.2)], 0.037, false, 14, 14))
    }
  }

  /** Asboblarni chizadi. Uslub har salonda boshqa. */
  private paint(d: Gauges, night: number): void {
    const { g, map, mat } = this.dials
    const s = this.salon
    const [W, H] = [g.canvas.width, g.canvas.height]
    const ink = css(s.dial)
    const digital = s.bezel === 'tft' || s.bezel === 'wide' || s.bezel === 'race'
    g.fillStyle = digital ? '#05070a' : '#0b0c0e'
    g.fillRect(0, 0, W, H)
    const kmh = Math.abs(d.speed) * 3.6
    const full = Math.ceil((d.top * 3.6 * 1.08) / 20) * 20
    const text = (t: string, x: number, y: number, size: number, color = ink, weight = 600, align: CanvasTextAlign = 'center') => { g.fillStyle = color; g.font = `${weight} ${size}px Bahnschrift, "Roboto Condensed", sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y) }
    const dial = (x: number, y: number, r: number, v: number, max: number, step: number, unit: string, red = 9e9, big = '', from = 2.36, sweep = 4.71) => {
      if (!digital) { const f = g.createRadialGradient(x, y, r * 0.2, x, y, r); f.addColorStop(0, '#1a1c20'); f.addColorStop(1, '#08090b'); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#8b9197'; g.lineWidth = 5; g.stroke() }
      else { g.strokeStyle = css(s.glow, 0.35); g.lineWidth = r * 0.1; g.beginPath(); g.arc(x, y, r * 0.93, from, from + sweep); g.stroke(); g.strokeStyle = css(s.glow); g.beginPath(); g.arc(x, y, r * 0.93, from, from + sweep * clamp(v / max, 0, 1)); g.stroke() }
      const half = step / 2
      for (let k = 0; k <= max + 1e-6; k += half) {
        const a = from + (k / max) * sweep
        const main = Math.abs(k / step - Math.round(k / step)) < 1e-6
        g.strokeStyle = k >= red ? '#ff3b30' : ink
        g.lineWidth = main ? 4 : 2
        g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88); g.lineTo(x + Math.cos(a) * r * (main ? 0.76 : 0.82), y + Math.sin(a) * r * (main ? 0.76 : 0.82)); g.stroke()
        if (main) text(String(Math.round(k)), x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.16, k >= red ? '#ff5a4d' : ink)
      }
      if (big) text(big, x, digital ? y : y - r * 0.34, r * (digital ? 0.46 : 0.26), '#fff', 700)
      text(unit, x, y + r * (digital ? 0.36 : 0.66), r * 0.13, css(s.dial, 0.7))
      if (!digital) {
        const a = from + clamp(v / max, 0, 1.02) * sweep
        g.strokeStyle = '#ff4a2e'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - Math.cos(a) * r * 0.16, y - Math.sin(a) * r * 0.16); g.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82); g.stroke()
        g.fillStyle = '#15171a'; g.beginPath(); g.arc(x, y, r * 0.11, 0, 7); g.fill()
      }
    }
    const every = full > 300 ? 50 : full > 200 ? 40 : 20
    const krpm = Math.ceil((d.redline * 1.06) / 1000)
    const gear = d.gear === -1 ? 'R' : String(d.gear)
    const bar = (x: number, y: number, w: number, h: number, v: number, color: string) => { g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x, y, w, h); g.fillStyle = color; g.fillRect(x, y, w * clamp(v, 0, 1), h) }
    const tank = d.fuel < 0.25 ? '#ff4a3a' : ink
    if (s.bezel === 'round2' || s.bezel === 'round3') {
      const r = H * (s.bezel === 'round3' ? 0.44 : 0.47)
      dial(W * 0.235, H * 0.5, r * (s.bezel === 'round3' ? 0.86 : 1), d.rpm / 1000, krpm, 1, '×1000', d.redline / 1000)
      dial(W * 0.765, H * 0.5, r * (s.bezel === 'round3' ? 0.86 : 1), kmh, Math.ceil(full / every) * every, every, 'km/h', 9e9, s.bezel === 'round2' ? String(Math.round(kmh)) : '')
      if (s.bezel === 'round3') dial(W * 0.5, H * 0.52, H * 0.35, d.fuel * 100, 100, 50, 'BAK', 9e9)
      text(gear, W * 0.5, H * (s.bezel === 'round3' ? 0.93 : 0.3), H * (s.bezel === 'round3' ? 0.13 : 0.24), '#fff', 700)
      if (s.bezel === 'round2') { bar(W * 0.44, H * 0.56, W * 0.12, H * 0.05, d.fuel, tank); bar(W * 0.44, H * 0.7, W * 0.12, H * 0.05, d.nitro, '#5cd6ff'); text('F', W * 0.42, H * 0.585, H * 0.08); text('N', W * 0.42, H * 0.725, H * 0.08) }
    } else if (s.bezel === 'single') {
      dial(W * 0.5, H * 0.52, H * 0.48, d.rpm / 1000, krpm, 1, 'km/h', d.redline / 1000, '')
      text(String(Math.round(kmh)), W * 0.5, H * 0.36, H * 0.17, '#fff', 700)
      text(gear, W * 0.14, H * 0.32, H * 0.3, '#fff', 700)
      bar(W * 0.05, H * 0.62, W * 0.17, H * 0.06, d.fuel, tank); bar(W * 0.78, H * 0.62, W * 0.17, H * 0.06, d.nitro, '#5cd6ff')
      text('BAK', W * 0.135, H * 0.76, H * 0.09); text('NITRO', W * 0.865, H * 0.76, H * 0.09)
    } else if (s.bezel === 'race') {
      const n = 24
      for (let i = 0; i < n; i++) { const on = i / n < d.rpm / d.redline; g.fillStyle = on ? (i > 20 ? '#ff2f2f' : i > 15 ? '#ffc62e' : css(s.glow)) : 'rgba(255,255,255,.1)'; g.fillRect(W * 0.04 + (i * W * 0.92) / n, H * 0.06, (W * 0.92) / n - 5, H * 0.13) }
      text(gear, W * 0.5, H * 0.58, H * 0.62, '#fff', 700)
      text(String(Math.round(kmh)), W * 0.2, H * 0.48, H * 0.32, ink, 700); text('km/h', W * 0.2, H * 0.72, H * 0.11)
      text(`${Math.round(d.fuel * 100)}%`, W * 0.8, H * 0.38, H * 0.18, tank, 700); text('NITRO', W * 0.8, H * 0.58, H * 0.1); bar(W * 0.69, H * 0.68, W * 0.22, H * 0.07, d.nitro, '#5cd6ff')
      bar(W * 0.04, H * 0.92, W * 0.92, H * 0.03, d.fuel, tank)
    } else {
      dial(W * 0.2, H * 0.53, H * 0.42, kmh, Math.ceil(full / every) * every, every, 'km/h', 9e9, String(Math.round(kmh)))
      dial(W * 0.8, H * 0.53, H * 0.42, d.rpm / 1000, krpm, 1, '×1000', d.redline / 1000, gear)
      // O'rtada yo'l chizmasi.
      const wide = s.bezel === 'wide' ? 1.2 : 1
      g.strokeStyle = css(s.glow, 0.8); g.lineWidth = 4
      for (const k of [-1, 1]) { g.beginPath(); g.moveTo(W * 0.5 + k * 18 * wide, H * 0.3); g.lineTo(W * 0.5 + k * 80 * wide, H * 0.74); g.stroke() }
      g.setLineDash([16, 14]); g.lineDashOffset = -((d.km * 40000) % 30); g.beginPath(); g.moveTo(W * 0.5, H * 0.3); g.lineTo(W * 0.5, H * 0.74); g.stroke(); g.setLineDash([])
      bar(W * 0.39, H * 0.83, W * 0.22, H * 0.035, d.fuel, tank); bar(W * 0.39, H * 0.91, W * 0.22, H * 0.035, d.nitro, '#5cd6ff')
      text(this.clock(d.hour), W * 0.5, H * 0.14, H * 0.13)
    }
    // Kunduz soyabon ostida ham o'qiladi, tunda ko'zni qamashtirmaydi.
    mat.color.setScalar(lerp(0.95, 0.7, night))
    map.needsUpdate = true
  }

  private clock(h: number): string { const m = Math.floor((h * 60) / 10) * 10; return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}` }

  /** Markaziy ekran: xarita, soat, musiqa. */
  private screen(d: Gauges, night: number): void {
    if (!this.media) return
    const { g, map, mat } = this.media
    const s = this.salon
    const [W, H] = [g.canvas.width, g.canvas.height]
    const u = Math.min(W, H)
    const f = (px: number, w = 600) => { g.font = `${w} ${px}px Bahnschrift, "Roboto Condensed", sans-serif` }
    g.textBaseline = 'middle'
    if (s.screen === 'radio') {
      g.fillStyle = '#04120c'; g.fillRect(0, 0, W, H)
      g.fillStyle = css(s.dial); f(H * 0.52, 700); g.textAlign = 'left'; g.fillText(this.clock(d.hour), W * 0.05, H * 0.5)
      f(H * 0.3); g.textAlign = 'right'; g.fillText('RADIO  2', W * 0.95, H * 0.32)
      for (let i = 0; i < 12; i++) g.fillRect(W * 0.6 + i * W * 0.03, H * 0.85 - hash(i, Math.floor(d.km * 700)) * H * 0.35, W * 0.02, hash(i, Math.floor(d.km * 700)) * H * 0.35)
    } else {
      const bg = g.createLinearGradient(0, 0, W, H)
      bg.addColorStop(0, '#0c1118'); bg.addColorStop(1, css(s.glow, 0.12))
      g.fillStyle = bg; g.fillRect(0, 0, W, H)
      const tall = H > W
      const [mw, mh] = tall ? [W, H * 0.6] : [W * 0.6, H]
      g.save(); g.beginPath(); g.rect(0, 0, mw, mh); g.clip()
      g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 7
      const off = (d.km * 1000) % 120
      for (let i = -2; i < 8; i++) { g.beginPath(); g.moveTo(0, i * 120 + off); g.lineTo(mw, i * 120 + off - 60); g.stroke(); g.beginPath(); g.moveTo(i * 110, 0); g.lineTo(i * 110 + 50, mh); g.stroke() }
      g.strokeStyle = css(s.glow); g.lineWidth = 14; g.lineCap = 'round'; g.beginPath()
      for (let y = 0; y <= mh; y += 12) g.lineTo(mw * 0.5 + Math.sin((y - off * 1) * 0.012 - d.km * 8) * mw * 0.12 * (1 - y / mh), y)
      g.stroke()
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(mw * 0.5, mh * 0.72); g.lineTo(mw * 0.5 + 18, mh * 0.86); g.lineTo(mw * 0.5, mh * 0.82); g.lineTo(mw * 0.5 - 18, mh * 0.86); g.fill()
      g.restore()
      g.fillStyle = 'rgba(6,8,11,.9)'
      if (tall) g.fillRect(0, mh, W, H - mh); else g.fillRect(mw, 0, W - mw, H)
      const [px, py] = tall ? [W * 0.08, mh] : [mw + W * 0.03, 0]
      g.textAlign = 'left'; g.fillStyle = '#fff'; f(u * 0.17, 700); g.fillText(this.clock(d.hour), px, py + u * 0.17)
      g.fillStyle = css(s.dial, 0.85); f(u * 0.085); g.fillText(`${d.km.toFixed(1).replace('.', ',')} km`, px, py + u * 0.34)
      for (let i = 0; i < 14; i++) { const h = u * (0.04 + 0.16 * hash(i, Math.floor(d.km * 700))); g.fillStyle = css(s.glow); g.fillRect(px + i * u * 0.036, py + u * 0.68 - h, u * 0.024, h) }
      g.save(); g.translate(px + u * 0.08, py + u * 0.84); g.fillStyle = '#cfd6dc'; drawMark(g, this.key, u * 0.075); g.restore()
    }
    mat.color.setScalar(lerp(0.9, 0.62, night))
    map.needsUpdate = true
  }

  /** Har kadrda. sway — yo'l notekisligidan rulning kichik burilishi. */
  update(d: Gauges, dt: number, o: { day: number; wet: number; rain: number; hail: number; snow: number; sway: number; light: THREE.Color; wipers: Wipers }): void {
    this.at += dt
    this.wait -= dt
    this.slow -= dt
    if (this.wait <= 0) { this.wait = 0.05; this.paint(d, 1 - o.day) }
    if (this.slow <= 0) { this.slow = 0.25; this.screen(d, 1 - o.day) }
    this.turn += (o.sway + Math.sin(this.at * 0.9) * 0.012 * Math.min(1, d.speed / 12) - this.turn) * Math.min(1, dt * 6)
    this.wheel.rotation.x = this.turn
    for (const m of this.soft) m.emissiveIntensity = lerp(0.16, 0.03, o.day)
    this.strip.color.set(this.salon.glow).multiplyScalar(lerp(1.5, 0.45, o.day))
    const u = this.rain
    u.wet.value = o.wet
    u.power.value = Math.min(1, o.rain)
    u.hits.value.set(Math.min(1.3, o.rain) * lerp(0.8, 1.5, Math.min(1, Math.abs(d.speed) / 35)), o.hail, Math.min(1.4, o.snow))
    u.time.value = this.at % 1000
    // Tez yurganda shamol tomchilarni oynadan tepaga haydaydi.
    u.slide.value += dt * (0.22 - 0.0125 * Math.max(0, d.speed))
    u.phase.value = o.wipers.stage
    u.pivot.value.set(o.wipers.pivots[0], o.wipers.pivots[1], 0, 0)
    u.reach.value = o.wipers.reach
    u.light.value.copy(o.light)
  }

  dispose(): void { for (const o of this.owned) o.dispose() }
}

function line2(put: (skin: Skin, g: THREE.BufferGeometry) => void, xs: number[], f: (x: number) => V3): void { put('glow', tube(xs.map(f), 0.0022, false, 48, 6)) }
