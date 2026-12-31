import * as THREE from 'three'
import { hash } from './noise.ts'

/**
 * Daraxt toji: barg chizilgan yuzlab kichik lavha. Lavhalar hajmi arzon, yaqindan ham barg-barg ko'rinadi.
 * Rasm ikkita: chapda bargli novda, o'ngda ignabargli shox; burchakda to'liq oq katak — tana va o'zak uchun.
 */
const SIZE = 512
type Tile = 'leaf' | 'fir' | 'bare'
const UV: Record<Tile, [number, number, number, number]> = { leaf: [0, 0.5, 0.5, 1], fir: [0.5, 0.5, 1, 1], bare: [0.04, 0.04, 0.05, 0.05] }

/** Chizmaning o'zi: `solid` bo'lsa orqa fon ham rangli, shunda uzoqda barg chetlari qoraymaydi. */
function paint(solid: boolean): Uint8ClampedArray {
  const c = document.createElement('canvas')
  c.width = c.height = SIZE
  const g = c.getContext('2d', { willReadFrequently: true })!
  if (solid) {
    g.fillStyle = '#a8a8a8'
    g.fillRect(0, 0, SIZE, SIZE)
  }
  const half = SIZE / 2
  const tone = (v: number) => `rgb(${v}, ${v}, ${v})`
  // Bargli novda: markazdan har tomonga yoyilgan barglar.
  for (let i = 0; i < 150; i++) {
    const a = hash(i, 1) * 6.283
    const d = Math.sqrt(hash(i, 2)) * half * 0.41
    const s = half * (0.05 + hash(i, 3) * 0.035)
    g.save()
    g.translate(half / 2 + Math.cos(a) * d, half / 2 + Math.sin(a) * d)
    g.rotate(a + (hash(i, 4) - 0.5) * 2.4)
    g.fillStyle = tone(110 + Math.round(145 * (0.25 + 0.75 * (i / 150)) * (0.72 + hash(i, 5) * 0.28)))
    g.beginPath()
    g.moveTo(-s, 0)
    g.quadraticCurveTo(-s * 0.1, -s * 0.85, s * 1.15, 0)
    g.quadraticCurveTo(-s * 0.1, s * 0.85, -s, 0)
    g.fill()
    g.restore()
  }
  // Ignabargli shox: pastdan yuqoriga o'q, ikki yonida ignali shoxchalar.
  g.lineCap = 'round'
  const twig = (x0: number, y0: number, x1: number, y1: number, needle: number, light: number, seed: number) => {
    const [dx, dy] = [x1 - x0, y1 - y0]
    const long = Math.hypot(dx, dy)
    const count = Math.ceil(long / (half * 0.017))
    for (let k = 0; k < count; k++) {
      const u = k / count
      const [x, y] = [x0 + dx * u, y0 + dy * u]
      const n = needle * (1.05 - u * 0.45) * (0.8 + hash(k, seed) * 0.4)
      g.strokeStyle = tone(Math.min(255, Math.round(light + 70 * u + 40 * hash(k, seed + 1))))
      g.lineWidth = half * 0.011
      for (const side of [-1, 1]) {
        const a = Math.atan2(dy, dx) + side * 0.85
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + Math.cos(a) * n, y + Math.sin(a) * n)
        g.stroke()
      }
    }
  }
  const mid = half * 1.5
  for (let i = 0; i < 11; i++) {
    const t = i / 10
    const y = half * (0.98 - 0.76 * t)
    for (const side of [-1, 1]) {
      const reach = half * (0.42 - 0.3 * t) * (0.75 + hash(i, 6 + side) * 0.4)
      twig(mid, y, mid + side * reach, y - reach * 0.72, half * 0.05, 95, i * 7 + side)
    }
  }
  twig(mid, half * 0.98, mid, half * 0.05, half * 0.055, 110, 90)
  g.fillStyle = '#fff'
  g.fillRect(0, SIZE - 64, 64, 64)
  return g.getImageData(0, 0, SIZE, SIZE).data
}

export function foliageMaterial(): THREE.MeshStandardMaterial {
  const color = paint(true)
  const cut = paint(false)
  // Tasvir yuqoridan pastga, tekstura pastdan yuqoriga o'qiladi: qatorlar teskari ko'chiriladi.
  const data = new Uint8Array(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [from, to] = [((SIZE - 1 - y) * SIZE + x) * 4, (y * SIZE + x) * 4]
      for (let i = 0; i < 3; i++) data[to + i] = color[from + i]
      data[to + 3] = cut[from + 3]
    }
  }
  const map = new THREE.DataTexture(data, SIZE, SIZE)
  map.colorSpace = THREE.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95, alphaTest: 0.42, alphaToCoverage: true })
}

type V = THREE.Vector3
const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

class Tree {
  private readonly pos: number[] = []
  private readonly nor: number[] = []
  private readonly col: number[] = []
  private readonly uv: number[] = []
  private n = 0

  constructor(private readonly seed: number) {}
  r(): number { return hash(this.n++, this.seed) }
  ball(): V {
    const [a, h] = [this.r() * 6.283, this.r() * 2 - 1]
    const k = Math.sqrt(1 - h * h)
    return vec(Math.cos(a) * k, h, Math.sin(a) * k)
  }

  /** Butun yuza: tana, shox va toj ichidagi qorong'i o'zak. */
  solid(g: THREE.BufferGeometry, color: number | ((y: number) => THREE.Color)): this {
    const s = g.index ? g.toNonIndexed() : g
    const [p, n] = [s.attributes.position, s.attributes.normal]
    const flat = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const c = typeof color === 'number' ? flat.set(color) : color(p.getY(i))
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i))
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i))
      this.col.push(c.r, c.g, c.b)
      this.uv.push(UV.bare[0], UV.bare[1])
    }
    if (s !== g) s.dispose()
    g.dispose()
    return this
  }

  rod(a: V, b: V, r0: number, r1: number, color: number): this {
    const way = b.clone().sub(a)
    const g = new THREE.CylinderGeometry(r1, r0, way.length(), 6, 1, true)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), way.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
    return this.solid(g, color)
  }

  /** Barg lavhasi ikki tomonlama; yorug'lik lavhaning o'ziga emas, tojning shakliga qarab tushadi. */
  card(tile: 'leaf' | 'fir', at: V, right: V, up: V, normal: V, front: THREE.Color, back = front): void {
    const [u0, v0, u1, v1] = UV[tile]
    const corner = (x: number, y: number) => at.clone().addScaledVector(right, x).addScaledVector(up, y)
    const p = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
    for (const [order, c] of [[[0, 1, 2, 0, 2, 3], front], [[2, 1, 0, 3, 2, 0], back]] as const) {
      for (const i of order) {
        this.pos.push(p[i].x, p[i].y, p[i].z)
        this.nor.push(normal.x, normal.y, normal.z)
        this.col.push(c.r, c.g, c.b)
        this.uv.push(uv[i][0], uv[i][1])
      }
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    for (const [name, list, size] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.col, 3], ['uv', this.uv, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
    return g
  }
}

export interface Leaves { low: number; high: number; bark: number }
/** Shox-shabba bo'laklari: markazi va radiusi. */
type Puff = [x: number, y: number, z: number, r: number]

/** `puffs` ustiga barg yopadi; `mid` — tojning o'rtasi, yorug'lik shundan tashqariga qarab tushadi. */
function dress(t: Tree, puffs: Puff[], mid: V, top: number, base: number, each: number, size: number, paint: Leaves): void {
  const [low, high] = [new THREE.Color(paint.low), new THREE.Color(paint.high)]
  const core = low.clone().multiplyScalar(0.6)
  for (const [x, y, z, r] of puffs) {
    const c = vec(x, y, z)
    t.solid(new THREE.IcosahedronGeometry(r * 0.26, 0).translate(x, y, z), () => core)
    for (let i = 0; i < each; i++) {
      const u = t.ball()
      const deep = i < each * 0.3
      const at = c.clone().addScaledVector(u, deep ? r * 0.4 : r * (0.42 + Math.sqrt(t.r()) * 0.62))
      const face = u.clone().addScaledVector(t.ball(), 0.75).normalize()
      const right = vec(0, 1, 0).applyAxisAngle(face, t.r() * 6.283).cross(face).normalize()
      const s = size * (0.75 + t.r() * 0.5)
      const n = u.clone().multiplyScalar(0.7).add(at.clone().sub(mid).normalize().multiplyScalar(0.6)).normalize()
      const light = THREE.MathUtils.clamp(0.4 + 0.3 * u.y + 0.42 * ((at.y - base) / (top - base)) + (t.r() - 0.5) * 0.3, 0, 1)
      const color = low.clone().lerp(high, deep ? light * 0.45 : light).multiplyScalar(deep ? 0.74 : 1)
      t.card('leaf', at, right.clone().multiplyScalar(s), right.cross(face).normalize().multiplyScalar(s), n, color)
    }
  }
}

/** Keng tojli daraxt (chinor, yong'oq). */
/** `thin` — barglar ulushi: uzoqdagi nusxada barg kamroq, lekin yirikroq, tojning quyuqligi bir xil ko'rinadi. */
export function crown(seed: number, tall: number, wide: number, paint: Leaves, thin = 1): THREE.BufferGeometry {
  const t = new Tree(seed)
  const fork = tall * 0.27
  t.rod(vec(0, -0.5, 0), vec(0.02 * tall, fork, 0), 0.034 * tall, 0.024 * tall, paint.bark)
  const puffs: Puff[] = Array.from({ length: 11 }, (_, i) => {
    const up = i / 10
    const a = i * 2.4 + t.r()
    const out = wide * (0.4 - 0.36 * up ** 1.8) * (0.75 + t.r() * 0.45)
    return [Math.cos(a) * out, tall * (0.4 + 0.44 * up), Math.sin(a) * out, wide * (0.235 - 0.05 * up) * (0.85 + t.r() * 0.35)]
  })
  for (const [x, y, z] of puffs) t.rod(vec(0.02 * tall, fork * 0.94, 0), vec(x * 0.85, y, z * 0.85), 0.014 * tall, 0.005 * tall, paint.bark)
  dress(t, puffs, vec(0, tall * 0.52, 0), tall, tall * 0.3, Math.round(40 * thin), 0.085 * tall * thin ** -0.4, paint)
  return t.build()
}

/** Terak: baland va ingichka. */
export function poplar(seed: number, tall: number, paint: Leaves, thin = 1): THREE.BufferGeometry {
  const t = new Tree(seed)
  t.rod(vec(0, -0.5, 0), vec(0, tall * 0.8, 0), 0.02 * tall, 0.006 * tall, paint.bark)
  const puffs: Puff[] = Array.from({ length: 10 }, (_, i) => {
    const up = i / 9
    const a = i * 2.4
    const swell = Math.sin(Math.PI * (0.2 + 0.74 * up))
    return [Math.cos(a) * 0.022 * tall, tall * (0.17 + 0.75 * up), Math.sin(a) * 0.022 * tall, tall * (0.034 + 0.062 * swell)]
  })
  dress(t, puffs, vec(0, tall * 0.5, 0), tall, 0, Math.round(30 * thin), 0.05 * tall * thin ** -0.4, paint)
  return t.build()
}

/** Botqoq sarvi: tagi suvda yoyilgan tana, tepada siyrak yassi toj, shoxlardan osilgan uzun yo'sin. */
export function bayou(seed: number, tall: number, paint: Leaves, moss: number, thin = 1): THREE.BufferGeometry {
  const t = new Tree(seed)
  const trunk = new THREE.CylinderGeometry(1, 1, 1, thin < 1 ? 8 : 14, thin < 1 ? 5 : 9, true).translate(0, 0.5, 0)
  const p = trunk.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [a, y] = [Math.atan2(p.getZ(i), p.getX(i)), p.getY(i)]
    // Ildiz qovurg'alari tepaga chiqqan sari yo'qoladi.
    const root = Math.exp(-y * 9)
    const r = tall * (0.017 + 0.017 * (1 - y) + 0.058 * root * (0.72 + 0.4 * Math.cos(a * 5 + seed)))
    p.setXYZ(i, Math.cos(a) * r + Math.sin(y * 3 + seed) * 0.02 * tall * y, y * tall * 0.9 - 0.6, Math.sin(a) * r + Math.cos(y * 2.4 + seed) * 0.018 * tall * y)
  }
  trunk.computeVertexNormals()
  const [bark, wet] = [new THREE.Color(paint.bark), new THREE.Color(paint.bark).multiplyScalar(0.45)]
  const tone = new THREE.Color()
  t.solid(trunk, (y) => tone.copy(wet).lerp(bark, THREE.MathUtils.clamp((y - 0.2) / 1.6, 0, 1)))
  const puffs: Puff[] = []
  const grey = new THREE.Color(moss)
  for (let i = 0; i < 11; i++) {
    const up = i / 10
    const a = i * 2.4 + t.r() * 0.8
    const reach = tall * (0.3 - 0.17 * up) * (0.75 + t.r() * 0.5)
    const from = vec(Math.sin((0.5 + 0.38 * up) * 3 + seed) * 0.012 * tall, tall * (0.46 + 0.4 * up), 0)
    const tip = vec(Math.cos(a) * reach, from.y + tall * (0.05 + 0.05 * t.r()), Math.sin(a) * reach)
    t.rod(from, tip, 0.011 * tall * (1.2 - 0.6 * up), 0.003 * tall, paint.bark)
    puffs.push([tip.x * 0.92, tip.y + 0.02 * tall, tip.z * 0.92, tall * (0.085 + 0.03 * t.r())])
    if (i % 2 === 0) puffs.push([tip.x * 0.55, tip.y + 0.035 * tall, tip.z * 0.55, tall * 0.075])
    // Yo'sin: shox bo'ylab osilgan uzun tutamlar.
    for (let k = 0; k < Math.round(5 * thin ** 0.5); k++) {
      const at = from.clone().lerp(tip, 0.3 + 0.7 * t.r())
      const long = tall * (0.05 + 0.075 * t.r())
      const turn = t.r() * 6.283
      t.card('fir', at.clone().add(vec(0, -long * 0.92, 0)), vec(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar(long * 0.34), vec(0, -long, 0), vec(Math.cos(a) * 0.5, 0.5, Math.sin(a) * 0.5), grey.clone().multiplyScalar(0.7 + 0.5 * t.r()))
    }
  }
  dress(t, puffs, vec(0, tall * 0.62, 0), tall, tall * 0.4, Math.round(20 * thin), 0.05 * tall * thin ** -0.4, paint)
  return t.build()
}

export function shrub(seed: number, paint: Leaves, thin = 1): THREE.BufferGeometry {
  const t = new Tree(seed)
  dress(t, [[0, 0.34, 0, 0.5], [0.52, 0.26, 0.14, 0.4], [-0.46, 0.24, -0.1, 0.38], [0.1, 0.24, 0.4, 0.34]], vec(0, 0, 0), 0.9, 0, Math.round(26 * thin), 0.22 * thin ** -0.4, paint)
  return t.build()
}

/** Archa: qavat-qavat osilgan shoxlar. snow berilsa, shoxlar usti qor. */
export function fir(seed: number, tall: number, wide: number, paint: Leaves, snow?: number, far = false): THREE.BufferGeometry {
  const t = new Tree(seed)
  const [low, high] = [new THREE.Color(paint.low), new THREE.Color(paint.high)]
  t.rod(vec(0, -0.5, 0), vec(0, tall * 0.95, 0), 0.021 * tall, 0.004 * tall, paint.bark)
  t.solid(new THREE.ConeGeometry(wide * 0.13, tall * 0.7, 7, 1, true).translate(0, tall * 0.58, 0), () => low.clone().multiplyScalar(0.4))
  const rows = far ? 9 : 15
  const broad = far ? 0.8 : 0.6
  for (let w = 0; w < rows; w++) {
    const up = w / rows
    const reach = wide * 0.5 * (1 - up) ** 0.9 * (0.86 + t.r() * 0.24) + 0.03 * tall
    const arms = Math.round(10 - 4 * up)
    for (let k = 0; k < arms; k++) {
      const a = (k / arms) * 6.283 + w * 1.1 + t.r() * 0.4
      const own = reach * (0.82 + t.r() * 0.3)
      const drop = 0.42 + t.r() * 0.22 - up * 0.5
      const out = vec(Math.cos(a), -drop, Math.sin(a)).normalize()
      const side = vec(-Math.sin(a), 0, Math.cos(a))
      const lift = side.clone().cross(out).normalize()
      if (lift.y < 0) lift.negate()
      const at = vec(0, tall * (0.15 + 0.83 * up), 0).addScaledVector(out, own * 0.5)
      const n = vec(out.x * 0.7, 0.65, out.z * 0.7).normalize()
      const light = THREE.MathUtils.clamp(0.25 + up * 0.35 + t.r() * 0.45, 0, 1)
      const green = low.clone().lerp(high, light)
      const white = snow !== undefined && t.r() < 0.8 ? new THREE.Color(snow).multiplyScalar(0.8 + 0.3 * light) : green
      // Ikki lavha: biri ustidan, biri yonidan ko'rinadi, shunda shox qayerdan qaralsa ham to'liq.
      for (const tilt of far ? [0.1] : [0.45, -0.75]) {
        const across = side.clone().applyAxisAngle(out, tilt)
        const over = across.clone().cross(out).dot(vec(0, 1, 0)) > 0
        t.card('fir', at, across.multiplyScalar(own * broad), out.clone().multiplyScalar(own * 0.6), n, over ? white : green, over ? green : white)
      }
    }
  }
  return t.build()
}
