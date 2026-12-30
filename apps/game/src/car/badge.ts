import type { CarKey } from '@sr/content'
import * as THREE from 'three'
import type { Fit } from './fit.ts'
import type { P2 } from './loft.ts'

/** Mashinalarning nishoni: hammasida bir xil, belgisiz va yozuvsiz qop-qora olti burchak. Hayotdagi hech bir zavod belgisi olinmagan. */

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
  m8: { front: [0.450, 0.080], rear: [0.565, 0.085], script: [0.215, 0.535, 0.036] },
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

/** Olti burchak: yon uchlari o'tkir, tepasida kichik cho'qqi. Eni 1 ga teng. */
const hex = (k: number): P2[] => [[-0.5 + k * 1.3, 0], [-0.34 + k * 0.62, 0.29 - k], [-0.07, 0.29 - k], [0, 0.335 - k], [0.07, 0.29 - k], [0.34 - k * 0.62, 0.29 - k], [0.5 - k * 1.3, 0], [0.34 - k * 0.62, -0.29 + k], [-0.34 + k * 0.62, -0.29 + k]]

const FONT = '"Sofia Sans Extra Condensed", "Sofia Sans", "Arial Narrow", system-ui, sans-serif'
/** Nom yozuvi: eni balandligiga nisbatan shu son barobar. */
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

export const scriptTexture = (name: string) => texture(`script:${name}`, 1152, 180, (g) => {
  const h = 180
  g.font = `800 ${h * 0.98}px ${FONT}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.letterSpacing = `${h * 0.13}px`
  g.fillStyle = '#000'
  g.fillText(name.toUpperCase(), 576 + h * 0.06, h * 0.55, 1120)
})

export interface BadgeParts { signs: THREE.BufferGeometry[]; script: THREE.BufferGeometry | null }

const shape = (p: P2[], s: number) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x * s, y * s)))

/** Bitta nishon: qirrasi yumshatilgan yaxlit qora taxtacha, z o'qi tashqariga qaraydi. */
export const plaque = (w: number): THREE.BufferGeometry =>
  new THREE.ExtrudeGeometry(shape(hex(0.012), w), { depth: w * 0.045, bevelEnabled: true, bevelSize: w * 0.012, bevelThickness: w * 0.012, bevelSegments: 2 })

/** Gardish o'rtasidagi qora qalpoqcha. Qalpog'i yo'q gardishda — null. */
export function capDisc(face: THREE.BufferGeometry, R: number, at: 1 | -1): THREE.BufferGeometry | null {
  const p = face.attributes.position
  let z = -Infinity
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getY(i)) < R * 0.085) z = Math.max(z, p.getZ(i) * at)
  if (z === -Infinity) return null
  const r = R * 0.082
  const g = new THREE.CircleGeometry(r, 24)
  if (at < 0) g.rotateY(Math.PI)
  return g.translate(0, 0, at * (z + 0.0015))
}

/** Mashinaga nishon va nom yozuvini yopishtiradi: joyi kuzov yuzasidan topiladi. */
export function badges(key: CarKey, fit: Fit): BadgeParts {
  const spot = SPOTS[key]
  const out: BadgeParts = { signs: [], script: null }
  const put = (view: 'front' | 'rear', [y, w, lift = 0.003]: [number, number, number?]) => {
    const at = fit.find(view, 0, y)
    if (!at) return
    const n = new THREE.Vector3(at.n[0], at.n[1], 0).normalize()
    const side = new THREE.Vector3(0, 0, view === 'front' ? -1 : 1)
    const m = new THREE.Matrix4().makeBasis(side, new THREE.Vector3().crossVectors(n, side), n).setPosition(at.p[0] + n.x * lift, at.p[1] + n.y * lift, 0)
    out.signs.push(plaque(w).applyMatrix4(m))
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
