import type { CarKey } from '@sr/content'
import * as THREE from 'three'
import type { Fit } from './fit.ts'
import type { P2 } from './loft.ts'

/** Mashinalarning o'z nishoni: xrom olti burchak, sirlangan rang va nomiga mos belgi. Hayotdagi hech bir zavod belgisi olinmagan. */

const R = (n: number) => Math.round(n * 10) / 10
const poly = (...p: P2[]) => `M${p.map(([x, y]) => `${R(x)} ${R(y)}`).join('L')}Z`
const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
const turn = ([x, y]: P2, a: number, cx = 50, cy = 50): P2 => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]
/** Markazdan taraladigan ponalar: nur, tikan, yulduz. */
const rays = (n: number, r1: number, r2: number, w: number, from = 0, to = Math.PI * 2, cx = 50, cy = 50) =>
  Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (to - from >= 6.28 ? n : n - 1)).map((a) => poly(...([[cx - w, cy - r1], [cx, cy - r2], [cx + w, cy - r1]] as P2[]).map((p) => turn(p, a, cx, cy)))).join('')
/** Ikki tomoni bir xil shakl. */
const pair = (...p: P2[]) => poly(...p) + poly(...p.map(([x, y]): P2 => [100 - x, y]))

/** Belgi 100×100 katakda chiziladi; ikkinchisi — sir rangi. */
const MARKS: Record<CarKey, [mark: string, enamel: string]> = {
  cityCoupe: [disc(68, 50, 17) + poly([8, 36], [50, 36], [46, 43], [16, 43]) + poly([2, 47], [44, 47], [44, 54], [10, 54]) + poly([14, 58], [46, 58], [50, 65], [22, 65]), '#0e7f86'],
  nexia: ['M30 60a20 20 0 0 1 40 0Z' + 'M12 66h76v6H12Z' + rays(5, 27, 41, 4, -1.25, 1.25, 50, 60), '#14428c'],
  gentra: [poly([46, 16], [30, 84], [42, 84], [48, 16]) + poly([54, 16], [70, 84], [58, 84], [52, 16]) + 'M48.6 28h2.8v12h-2.8ZM47.8 48h4.4v14h-4.4ZM47 70h6v14h-6Z', '#1c5b3d'],
  cobalt: ['M34 84V40a16 16 0 0 1 32 0V84ZM43 44v6h14v-6ZM43 56v6h14v-6Z' + 'M24 80h52v6H24Z', '#1d2f6e'],
  malibu: [[30, 47, 64].map((y) => `M12 ${y + 6}C26 ${y - 12} 38 ${y - 10} 50 ${y + 2}S74 ${y + 12} 88 ${y - 6}C76 ${y + 20} 60 ${y + 20} 48 ${y + 10}S26 ${y - 2} 12 ${y + 6}Z`).join(''), '#1977b8'],
  sedan: [poly([78, 16], [58, 58], [50, 50]) + poly([78, 16], [50, 50], [42, 42]) + poly([22, 84], [42, 42], [47, 47]) + poly([22, 84], [53, 53], [58, 58]), '#7c1626'],
  camaro: [poly([60, 10], [24, 54], [45, 54], [36, 90], [76, 42], [54, 42]), '#15181c'],
  offroad: [poly([6, 78], [36, 24], [50, 48], [40, 78]) + poly([48, 78], [66, 34], [94, 78]), '#c25a12'],
  supra: [pair([14, 18], [36, 34], [50, 36], [50, 84], [24, 54]).replace(/Z$/, 'Z') , '#c11d12'],
  cruiser: ['M6 76C26 46 40 46 56 62C66 50 78 50 94 76Z' + disc(66, 32, 11), '#a9782c'],
  escalade: [poly([12, 38], [50, 14], [88, 38]) + 'M18 42h64v6H18ZM24 52h9v26h-9ZM45.500 52h9v26h-9ZM67 52h9v26h-9ZM14 82h72v6H14Z', '#5c0f22'],
  karvon: [poly([4, 80], [34, 30], [42, 40], [50, 26], [60, 40], [66, 32], [96, 80]), '#1a2f4d'],
  regent: [disc(50, 30, 17) + 'M46 44h8v42h-8ZM54 62h14v7H54ZM54 75h10v7H54Z', '#0d0f13'],
  m8: ['M10 26C44 24 74 36 90 74C74 58 60 54 48 54C58 58 64 64 68 72C54 60 40 56 30 56C38 60 42 64 46 70C28 60 16 46 10 26Z', '#2a2f8f'],
  monolit: ['M24 16h12v10h8V16h12v10h8V16h12v24H24ZM30 44h40v32H30ZM20 80h60v8H20Z', '#23272c'],
  solenne: ['M50 14C74 14 88 34 86 54C84 76 64 88 46 84C30 80 22 64 28 50C34 38 50 34 60 42C68 50 64 62 54 64C60 56 56 50 50 50C40 50 36 62 42 70C50 78 68 74 72 56C76 38 64 24 46 26C34 28 26 34 20 44C22 26 34 14 50 14Z', '#b8860f'],
  vetta: ['M8 78C16 40 42 16 74 22C88 26 92 40 84 50C82 40 72 36 64 42C54 50 60 66 92 78Z', '#1b5fae'],
  palladio: ['M50 88C46 62 46 40 50 14C54 40 54 62 50 88Z' + pair([44, 42], [22, 22], [24, 40]) + pair([44, 58], [18, 42], [22, 60]) + pair([45, 74], [22, 62], [28, 78]), '#0f4a2c'],
  hyper: ['M50 48C66 48 78 64 72 78C66 88 58 80 50 80S34 88 28 78C22 64 34 48 50 48Z' + disc(24, 46, 8.5) + disc(40, 28, 9.5) + disc(60, 28, 9.5) + disc(76, 46, 8.5), '#3f8f16'],
  serenat: ['M58 12A34 34 0 1 0 84 60A28 28 0 1 1 58 12Z' + rays(4, 4, 15, 4, 0, Math.PI * 2, 70, 32), '#3a2a63'],
  sado: ['M14 36h12v28H14Z' + [[34, 26], [52, 34], [70, 42]].map(([x, h]) => `M${x} ${50 - h}Q${x + 22} 50 ${x} ${50 + h}h9Q${x + 32} 50 ${x + 9} ${50 - h}Z`).join(''), '#0f5a63'],
  aventador: ['M18 18C44 20 48 52 28 86C54 66 58 34 40 16ZM46 16C66 26 68 56 54 82C76 62 76 34 62 16ZM68 16C84 28 86 48 78 70C94 52 94 30 82 16Z', '#5b1a92'],
  vespero: ['M52 10C58 30 80 40 74 66C70 82 58 90 46 88C28 86 20 70 26 54C30 60 34 62 38 62C32 42 44 26 52 10ZM50 58C44 66 42 74 50 80C60 76 58 66 50 58Z', '#b3150f'],
  zarba: [disc(50, 50, 17) + rays(12, 21, 42, 6.5), '#c4500a'],
  trassa: [[0, 1, 2, 3].flatMap((i) => [0, 1, 2].filter((j) => (i + j) % 2 === 0).map((j) => poly([18 + i * 17 + j * -3, 24 + j * 17], [35 + i * 17 + j * -3, 24 + j * 17], [32 + i * 17 + j * -3, 41 + j * 17], [15 + i * 17 + j * -3, 41 + j * 17]))).join(''), '#12151a'],
  impuls: [poly([4, 46], [28, 46], [38, 16], [54, 72], [62, 46], [96, 46], [96, 54], [68, 54], [54, 92], [38, 40], [34, 54], [4, 54]), '#0b6f80'],
  piuma: ['M84 12C50 14 26 36 24 68L16 88L22 88L30 74C62 72 82 48 84 12ZM34 66C42 48 54 36 70 26C60 40 48 54 34 66Z', '#22466e'],
  libellula: ['M46.500 24h7l-1.500 64h-4Z' + disc(50, 20, 6.5) + pair([46, 34], [8, 20], [4, 30], [44, 46]) + pair([46, 50], [14, 54], [12, 64], [46, 58]), '#0d6b4f'],
  parsek: [disc(50, 50, 20) + 'M6 66C-2 58 34 30 94 34C102 40 74 58 62 62C78 50 84 44 80 42C66 38 24 54 22 62C22 66 30 66 38 64C24 70 10 70 6 66Z', '#2b2f36'],
  tovron: [poly([16, 74], [10, 30], [30, 48], [50, 16], [70, 48], [90, 30], [84, 74]) + 'M16 79h68v8H16Z', '#8c1420'],
}

/** Joylari: old (y yoki kapotda x), eni; orqa (y), eni; nom yozuvi (z o'rtasi, y, balandligi). Hammasi metrda. */
interface Spot { front: [y: number, w: number, out?: number]; rear?: [y: number, w: number, out?: number]; script?: [z: number, y: number, h: number] }
const SPOTS: Record<CarKey, Spot> = {
  cityCoupe: { front: [0.400, 0.155], rear: [0.560, 0.135], script: [-0.30, 0.215, 0.052] },
  nexia: { front: [0.410, 0.135], rear: [0.560, 0.115], script: [-0.24, 0.480, 0.049] },
  gentra: { front: [0.420, 0.135], rear: [0.690, 0.120], script: [-0.32, 0.560, 0.049] },
  cobalt: { front: [0.440, 0.150], rear: [0.590, 0.130], script: [-0.33, 0.480, 0.052] },
  malibu: { front: [0.390, 0.150], rear: [0.590, 0.125], script: [-0.47, 0.500, 0.046] },
  sedan: { front: [0.350, 0.145], rear: [0.560, 0.130], script: [0, 0.400, 0.052] },
  camaro: { front: [0.395, 0.140], rear: [0.510, 0.130], script: [-0.52, 0.300, 0.049] },
  offroad: { front: [0.560, 0.190, 0.02], script: [-0.38, 0.480, 0.075] },
  supra: { front: [0.340, 0.120], rear: [0.560, 0.105], script: [0, 0.430, 0.052] },
  cruiser: { front: [0.600, 0.180, 0.02], rear: [0.660, 0.150], script: [-0.40, 0.425, 0.060] },
  escalade: { front: [0.610, 0.200, 0.02], rear: [0.860, 0.170], script: [-0.42, 0.700, 0.058] },
  karvon: { front: [0.572, 0.200, 0.026], rear: [0.700, 0.140], script: [-0.42, 0.610, 0.060] },
  regent: { front: [0.470, 0.120], rear: [0.640, 0.100], script: [-0.46, 0.415, 0.046] },
  m8: { front: [0.470, 0.090], rear: [0.560, 0.095], script: [0.30, 0.350, 0.046] },
  monolit: { front: [0.540, 0.210, 0.03], rear: [0.800, 0.170, 0.03], script: [-0.62, 0.720, 0.049] },
  solenne: { front: [0.330, 0.170, 0.015], rear: [0.530, 0.100], script: [-0.44, 0.385, 0.045] },
  vetta: { front: [0.300, 0.072], script: [0, 0.300, 0.058] },
  palladio: { front: [0.480, 0.120], rear: [0.480, 0.130], script: [0, 0.350, 0.043] },
  hyper: { front: [0.120, 0.080], script: [0, 0.450, 0.049] },
  serenat: { front: [0.700, 0.085], rear: [0.640, 0.085], script: [0, 0.200, 0.043] },
  sado: { front: [0.260, 0.110], rear: [0.500, 0.105], script: [-0.32, 0.500, 0.043] },
  aventador: { front: [0.160, 0.080], script: [0, 0.440, 0.052] },
  vespero: { front: [0.200, 0.070], rear: [0.390, 0.080], script: [0, 0.300, 0.043] },
  zarba: { front: [0.150, 0.080], script: [0, 0.200, 0.046] },
  trassa: { front: [0.140, 0.085], script: [0, 0.330, 0.043] },
  impuls: { front: [0.240, 0.080], script: [0, 0.405, 0.046] },
  piuma: { front: [0.120, 0.070], script: [0, 0.040, 0.043] },
  libellula: { front: [0.060, 0.070] },
  parsek: { front: [0.180, 0.070], script: [0, 0.350, 0.043] },
  tovron: { front: [0.230, 0.090, 0.012], rear: [0.420, 0.080], script: [0, 0.250, 0.049] },
}

const WIDE = 384
const HIGH = 232
/** Olti burchak: yon uchlari o'tkir, tepasida kichik cho'qqi. Eni 1 ga teng. */
const hex = (k: number): P2[] => [[-0.5 + k * 1.3, 0], [-0.34 + k * 0.62, 0.29 - k], [-0.07, 0.29 - k], [0, 0.335 - k], [0.07, 0.29 - k], [0.34 - k * 0.62, 0.29 - k], [0.5 - k * 1.3, 0], [0.34 - k * 0.62, -0.29 + k], [-0.34 + k * 0.62, -0.29 + k]]

function chromeInk(g: CanvasRenderingContext2D, y0: number, y1: number): CanvasGradient {
  const c = g.createLinearGradient(0, y0, 0, y1)
  for (const [at, v] of [[0, '#ffffff'], [0.42, '#c6ccd2'], [0.5, '#8b929a'], [0.56, '#d3d8dd'], [1, '#f6f8fa']] as const) c.addColorStop(at, v)
  return c
}

/** Nishonning yuzi: sir ustida xrom belgi. */
export function drawBadge(g: CanvasRenderingContext2D, key: CarKey, w: number, h: number): void {
  const [mark, enamel] = MARKS[key]
  const base = new THREE.Color(enamel)
  const glow = g.createRadialGradient(w * 0.42, h * 0.2, 0, w * 0.5, h * 0.5, w * 0.6)
  glow.addColorStop(0, `#${base.clone().lerp(new THREE.Color(0xffffff), 0.16).getHexString()}`)
  glow.addColorStop(1, `#${base.clone().multiplyScalar(0.45).getHexString()}`)
  g.fillStyle = glow
  g.fillRect(0, 0, w, h)
  const k = (h * 0.86) / 100
  const p = new Path2D(mark)
  g.save()
  g.translate(w / 2 - 50 * k, h * 0.52 - 50 * k)
  g.scale(k, k)
  g.fillStyle = 'rgb(0 0 0 / .55)'
  g.translate(0, 2.6)
  g.fill(p, 'evenodd')
  g.translate(0, -2.6)
  g.fillStyle = chromeInk(g, 12, 88)
  g.fill(p, 'evenodd')
  g.restore()
}

/** Faqat belgining o'zi, hozirgi rangda: rul va salon ekrani uchun. `r` — yarim eni. */
export function drawMark(g: CanvasRenderingContext2D, key: CarKey, r: number): void {
  g.save()
  g.scale(r / 50, r / 50)
  g.translate(-50, -50)
  g.fill(new Path2D(MARKS[key][0]), 'evenodd')
  g.restore()
}

const FONT = '"Sofia Sans Extra Condensed", "Sofia Sans", "Arial Narrow", system-ui, sans-serif'
/** Xrom yozuv: eni balandligiga nisbatan shu son barobar. */
const SCRIPT = 6.4

const kept = new Map<string, THREE.Texture>()
function texture(id: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture {
  let t = kept.get(id)
  if (t) return t
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [w, h]
  draw(c.getContext('2d')!)
  t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  kept.set(id, t)
  return t
}

export const badgeTexture = (key: CarKey) => texture(`badge:${key}`, WIDE, HIGH, (g) => drawBadge(g, key, WIDE, HIGH))
export const scriptTexture = (name: string) => texture(`script:${name}`, 1152, 180, (g) => {
  const h = 180
  g.font = `800 ${h * 0.98}px ${FONT}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.letterSpacing = `${h * 0.13}px`
  g.lineJoin = 'round'
  g.lineWidth = h * 0.09
  g.strokeStyle = 'rgb(12 14 17 / .8)'
  g.strokeText(name.toUpperCase(), 576 + h * 0.06, h * 0.55, 1120)
  g.fillStyle = chromeInk(g, h * 0.18, h * 0.88)
  g.fillText(name.toUpperCase(), 576 + h * 0.06, h * 0.55, 1120)
})

export interface BadgeParts { chrome: THREE.BufferGeometry[]; enamel: THREE.BufferGeometry[]; script: THREE.BufferGeometry | null }

const shape = (p: P2[], s: number) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x * s, y * s)))

/** Bitta nishon: xrom hoshiya va sirlangan yuz, z o'qi tashqariga qaraydi. */
export function plaque(w: number): { frame: THREE.BufferGeometry; face: THREE.BufferGeometry } {
  const ring = shape(hex(0.012), w)
  ring.holes.push(new THREE.Path(hex(0.05).map(([x, y]) => new THREE.Vector2(x * w, y * w))))
  const deep = w * 0.045
  const frame = new THREE.ExtrudeGeometry(ring, { depth: deep, bevelEnabled: true, bevelSize: w * 0.012, bevelThickness: w * 0.012, bevelSegments: 2 })
  const face = new THREE.ShapeGeometry(shape(hex(0.045), w)).translate(0, 0, deep * 0.72)
  const { position, uv } = face.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / (w * (HIGH / WIDE)) + 0.5)
  return { frame, face }
}

/** Gardish o'rtasidagi qalpoqcha: belgi doira ichida. Qalpog'i yo'q gardishda — null. */
export function capDisc(face: THREE.BufferGeometry, R: number, at: 1 | -1): THREE.BufferGeometry | null {
  const p = face.attributes.position
  let z = -Infinity
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getY(i)) < R * 0.085) z = Math.max(z, p.getZ(i) * at)
  if (z === -Infinity) return null
  const r = R * 0.082
  const g = new THREE.CircleGeometry(r, 24)
  const { position, uv } = g.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, 0.5 + (position.getX(i) / r) * 0.5 * (HIGH / WIDE), 0.5 + (position.getY(i) / r) * 0.5)
  if (at < 0) g.rotateY(Math.PI)
  return g.translate(0, 0, at * (z + 0.0015))
}

/** Mashinaga nishon va nom yozuvini yopishtiradi: joyi kuzov yuzasidan topiladi. */
export function badges(key: CarKey, fit: Fit): BadgeParts {
  const spot = SPOTS[key]
  const out: BadgeParts = { chrome: [], enamel: [], script: null }
  const put = (view: 'front' | 'rear', [y, w, lift = 0.003]: [number, number, number?]) => {
    const at = fit.find(view, 0, y)
    if (!at) return
    const n = new THREE.Vector3(at.n[0], at.n[1], 0).normalize()
    const side = new THREE.Vector3(0, 0, view === 'front' ? -1 : 1)
    const m = new THREE.Matrix4().makeBasis(side, new THREE.Vector3().crossVectors(n, side), n).setPosition(at.p[0] + n.x * lift, at.p[1] + n.y * lift, 0)
    const { frame, face } = plaque(w)
    out.chrome.push(frame.applyMatrix4(m))
    out.enamel.push(face.applyMatrix4(m))
  }
  put('front', spot.front)
  if (spot.rear) put('rear', spot.rear)
  if (spot.script) {
    const [cz, cy, h] = spot.script
    const g = new THREE.PlaneGeometry(h * SCRIPT, h, 24, 2)
    const p = g.attributes.position
    let good = true
    for (let i = 0; i < p.count && good; i++) {
      const [z, y] = [cz + p.getX(i), cy + p.getY(i)]
      const at = fit.find('rear', Math.abs(z), y)
      if (at) p.setXYZ(i, at.p[0] + at.n[0] * 0.006, at.p[1] + at.n[1] * 0.006, z)
      else good = false
    }
    g.computeVertexNormals()
    if (good) out.script = g
  }
  return out
}
