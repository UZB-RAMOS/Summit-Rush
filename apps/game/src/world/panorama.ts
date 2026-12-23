/**
 * Ufqdagi rasmlarning sahnalari: minglab daraxt, qoya va binolar. O'yinda ishlamaydi, faqat `npm run scenes` chaqiradi:
 * sahna bir marta chiziladi va rasm bo'lib saqlanadi. Shuning uchun bu yerda uchburchak tejalmaydi.
 */
import type { MapId } from '@sr/content'
import * as THREE from 'three'
import { hash, wave } from './noise.ts'
import { PICTURES, PICTURE_SIZE, type Picture } from './pictures.ts'
import { PROPS } from './props.ts'
import { THEMES } from './theme.ts'

type V3 = [number, number, number]
type Layer = 'far' | 'near'
const { clamp, lerp } = THREE.MathUtils
/** Chegaralari teskari berilsa ham ishlaydi. */
const smoothstep = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const TAU = Math.PI * 2
const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(t, 0, 1))

/** Uchburchaklar yig'indisi: joyi, normali va rangi. */
class Mesher {
  readonly pos: number[] = []
  readonly nor: number[] = []
  readonly col: number[] = []

  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, n: THREE.Vector3, color: THREE.Color): void {
    for (const p of [a, b, c]) {
      this.pos.push(p.x, p.y, p.z)
      this.nor.push(n.x, n.y, n.z)
      this.col.push(color.r, color.g, color.b)
    }
  }

  add(geometry: THREE.BufferGeometry, color: number | ((x: number, y: number, z: number, ny: number) => THREE.Color), at?: THREE.Matrix4): this {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    if (at) g.applyMatrix4(at)
    const { position: p, normal: n, color: own } = g.attributes
    const flat = typeof color === 'number' ? new THREE.Color(color) : null
    for (let i = 0; i < p.count; i++) {
      const c = own ? new THREE.Color(own.getX(i), own.getY(i), own.getZ(i)) : (flat ?? (color as (x: number, y: number, z: number, ny: number) => THREE.Color)(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)))
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i))
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i))
      this.col.push(c.r, c.g, c.b)
    }
    return this
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, yaw = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y + h / 2, z), color)
  }

  tube(r0: number, r1: number, h: number, x: number, y: number, z: number, color: number, sides = 18): this {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, sides).translate(x, y + h / 2, z), color)
  }

  /** Ikki nuqta orasidagi sterjen. */
  rod(a: V3, b: V3, r: number, color: number, r1 = r): this {
    const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const way = to.clone().sub(from)
    const g = new THREE.CylinderGeometry(r1, r, way.length(), 7)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    return this.add(g, color)
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    return g
  }
}

const random = (seed: number) => { let i = 0; return () => hash(i++, seed) }
const onSphere = (r: () => number) => {
  const [a, h] = [r() * TAU, r() * 2 - 1]
  const k = Math.sqrt(1 - h * h)
  return new THREE.Vector3(Math.cos(a) * k, h, Math.sin(a) * k)
}
/** Yuzasi `n` ga qaragan mayda barg. */
function leaf(m: Mesher, at: THREE.Vector3, n: THREE.Vector3, long: number, wide: number, along: THREE.Vector3, shade: THREE.Vector3, color: THREE.Color): void {
  const t = along.clone().addScaledVector(n, -along.dot(n)).normalize().multiplyScalar(long)
  const s = new THREE.Vector3().crossVectors(n, t).normalize().multiplyScalar(wide)
  const [a, b, c, d] = [at.clone().sub(t), at.clone().add(s), at.clone().add(t), at.clone().sub(s)]
  m.tri(a, b, c, shade, color)
  m.tri(a, c, d, shade, color)
}

interface Leaves { low: number; high: number; accent: number; trunk: number }
/** Bargli daraxt: tanasi, shoxlari va mingga yaqin bargdan iborat shox-shabba. */
function broadleaf(seed: number, tall: number, wide: number, paint: Leaves): THREE.BufferGeometry {
  const m = new Mesher()
  const r = random(seed)
  const fork = tall * (0.24 + r() * 0.1)
  m.rod([0, -0.6, 0], [0, fork, 0], 0.03 * tall, paint.trunk, 0.02 * tall)
  const blobs: { c: THREE.Vector3; r: number }[] = []
  const count = 8 + Math.floor(r() * 5)
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + r()
    const up = i / (count - 1)
    const out = wide * (0.52 - 0.42 * up ** 1.6) * (0.7 + r() * 0.5)
    const c = new THREE.Vector3(Math.cos(a) * out, lerp(fork + tall * 0.1, tall * 0.86, up), Math.sin(a) * out)
    blobs.push({ c, r: wide * (0.27 - 0.08 * up) * (0.85 + r() * 0.35) })
    m.rod([0, fork * 0.92, 0], [c.x * 0.8, c.y - 0.1 * tall, c.z * 0.8], 0.012 * tall, paint.trunk, 0.004 * tall)
  }
  const mid = new THREE.Vector3(0, tall * 0.55, 0)
  for (const b of blobs) {
    m.add(new THREE.IcosahedronGeometry(b.r * 0.72, 1).translate(b.c.x, b.c.y, b.c.z), () => new THREE.Color(paint.low).multiplyScalar(0.55))
    for (let i = 0; i < 300; i++) {
      const u = onSphere(r)
      const at = b.c.clone().addScaledVector(u, b.r * (0.72 + r() * 0.42))
      const n = u.clone().multiplyScalar(0.8).add(at.clone().sub(mid).normalize().multiplyScalar(0.45)).normalize()
      const light = clamp(0.5 + 0.5 * u.y + (at.y / tall - 0.6) * 0.5 + (r() - 0.5) * 0.35, 0, 1)
      const tone = mix(paint.low, paint.high, light)
      if (r() < 0.1) tone.lerp(new THREE.Color(paint.accent), 0.6)
      leaf(m, at, n.clone().add(onSphere(r).multiplyScalar(0.7)).normalize(), 0.024 * tall * (0.8 + r() * 0.7), 0.016 * tall, onSphere(r), n, tone)
    }
  }
  return m.build()
}

/** Ignabargli: qavat-qavat osilgan shoxlar; snow berilsa, ustida qor. */
function conifer(seed: number, tall: number, wide: number, low: number, high: number, snow?: number): THREE.BufferGeometry {
  const m = new Mesher()
  const r = random(seed)
  m.rod([0, -0.8, 0], [0, tall * 0.96, 0], 0.018 * tall, 0x3b2a1d, 0.003 * tall)
  m.add(new THREE.ConeGeometry(wide * 0.3, tall * 0.82, 9).translate(0, tall * 0.53, 0), () => new THREE.Color(low).multiplyScalar(0.35))
  const whorls = 13 + Math.floor(r() * 4)
  for (let w = 0; w < whorls; w++) {
    const up = w / whorls
    const y = tall * (0.13 + 0.85 * up)
    const reach = wide * 0.5 * (1 - up) ** 0.85 * (0.82 + r() * 0.32) + 0.05
    const arms = Math.max(5, Math.round(13 * (1 - up * 0.55)))
    for (let k = 0; k < arms; k++) {
      const a = (k / arms) * TAU + w * 0.7 + r() * 0.35
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
      const own = reach * (0.75 + r() * 0.4)
      for (let i = 0; i < 12; i++) {
        const t = 0.18 + (0.86 * (i + r())) / 12
        const sag = own * (0.34 * t + 0.2 * t * t)
        const side = new THREE.Vector3(-out.z, 0, out.x).multiplyScalar((r() - 0.5) * own * 0.46 * (1.15 - t))
        const at = new THREE.Vector3(out.x * own * t, y - sag, out.z * own * t).add(side)
        const n = new THREE.Vector3(out.x * 0.75, 0.75, out.z * 0.75).addScaledVector(onSphere(r), 0.3).normalize()
        const light = clamp(0.15 + t * 0.6 + up * 0.2 + (r() - 0.5) * 0.4, 0, 1)
        const white = snow !== undefined && r() < 0.3 + t * 0.42
        const tone = white ? new THREE.Color(snow).multiplyScalar(0.72 + 0.3 * light) : mix(low, high, light)
        leaf(m, white ? at.clone().add(new THREE.Vector3(0, 0.012 * tall, 0)) : at, white ? new THREE.Vector3(out.x * 0.3, 1, out.z * 0.3).normalize() : n, 0.026 * tall * (1.1 - up * 0.5), 0.012 * tall, out.clone().add(new THREE.Vector3(0, -0.45, 0)), n, tone)
      }
    }
  }
  return m.build()
}

/** Botqoq daraxti: ildizlari yoyilgan yo'g'on tana, shoxlaridan osilgan mox. */
function swampTree(seed: number, tall: number): THREE.BufferGeometry {
  const m = new Mesher()
  const r = random(seed)
  const bark = 0x2a2a20
  let at: V3 = [0, 0, 0]
  const thick = 0.045 * tall
  for (let i = 0; i < 6; i++) {
    const next: V3 = [at[0] + (r() - 0.5) * 0.07 * tall, at[1] + tall / 6, at[2] + (r() - 0.5) * 0.05 * tall]
    m.rod(at, next, thick * (1 - i * 0.13), bark, thick * (1 - (i + 1) * 0.13))
    if (i > 1) for (let k = 0; k < 3; k++) {
      const a = r() * TAU
      const l = tall * (0.12 + r() * 0.16)
      const tip: V3 = [next[0] + Math.cos(a) * l, next[1] + l * (0.1 + r() * 0.45), next[2] + Math.sin(a) * l]
      m.rod(next, tip, thick * 0.32, bark, thick * 0.08)
      for (let j = 0; j < 9; j++) {
        // Mox pardasi: shoxdan pastga osilgan ingichka tasmalar.
        const t = 0.2 + r() * 0.8
        const drop = tall * (0.03 + r() * 0.1)
        const p = new THREE.Vector3(lerp(next[0], tip[0], t), lerp(next[1], tip[1], t) - drop, lerp(next[2], tip[2], t))
        leaf(m, p, new THREE.Vector3(0, 0, 1), drop, 0.007 * tall, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0.4, 0.9), mix(0x2c3a24, 0x5b6d45, r()))
      }
    }
    at = next
  }
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + r()
    m.rod([Math.cos(a) * thick * 2.6, -0.5, Math.sin(a) * thick * 2.6], [Math.cos(a) * thick * 0.3, tall * 0.1, Math.sin(a) * thick * 0.3], thick * 0.42, bark, thick * 0.3)
  }
  for (let i = 0; i < 460; i++) {
    const u = onSphere(r)
    const p = new THREE.Vector3(at[0] + u.x * tall * 0.24, tall * 0.93 + u.y * tall * 0.13, at[2] + u.z * tall * 0.2)
    leaf(m, p, u, 0.02 * tall, 0.014 * tall, onSphere(r), u, mix(0x1c2a19, 0x46603a, 0.5 + 0.5 * u.y + (r() - 0.5) * 0.4))
  }
  return m.build()
}

/** Bargning orqasi ham oldidek yoritiladi: aks holda tojning yarmi qorayib qoladi. */
function matte(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    const own = THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0')
    if (own === THREE.ShaderChunk.normal_fragment_begin) throw new Error('normal_fragment_begin oʻzgargan')
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', own)
  }
  return m
}

class Scene {
  readonly root = new THREE.Scene()
  private readonly wood = matte()
  private readonly shine = new THREE.MeshBasicMaterial({ vertexColors: true })
  readonly P: number

  constructor(readonly picture: Picture, readonly map: MapId) { this.P = picture.period }

  /** Bitta shakl ko'p joyda; chetdagilari narigi chetda ham takrorlanadi, rasm choksiz ulanadi. */
  plant(geometry: THREE.BufferGeometry, places: { x: number; y: number; z: number; s: number; turn?: number; tone?: number }[], glow = false): void {
    const list = places.flatMap((p) => [p, ...(p.x < 30 ? [{ ...p, x: p.x + this.P }] : []), ...(p.x > this.P - 30 ? [{ ...p, x: p.x - this.P }] : [])])
    if (!list.length) return
    const mesh = new THREE.InstancedMesh(geometry, glow ? this.shine : this.wood, list.length)
    const [m, q, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)]
    list.forEach((p, i) => {
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(up, p.turn ?? 0), new THREE.Vector3(p.s, p.s, p.s)))
      mesh.setColorAt(i, new THREE.Color().setScalar(p.tone ?? 1))
    })
    mesh.castShadow = mesh.receiveShadow = !glow
    mesh.frustumCulled = false
    this.root.add(mesh)
  }

  /** Yakka narsa: joyi shaklning ichida, qo'shni davrlarda ham takrorlanadi. */
  put(m: Mesher, glow = false): void {
    const g = m.build()
    for (const x of [-this.P, 0, this.P]) {
      const mesh = new THREE.Mesh(g, glow ? this.shine : this.wood)
      mesh.position.x = x
      mesh.castShadow = mesh.receiveShadow = !glow
      this.root.add(mesh)
    }
  }

  /** Balandlik maydoni: x bo'yicha davriy. */
  field(f: (x: number, z: number) => number, paint: (x: number, y: number, z: number, n: THREE.Vector3) => THREE.Color, z0: number, z1: number, nx: number, nz: number): void {
    const [from, wide] = [-30, this.P + 60]
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3)
    const index: number[] = []
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const [x, z] = [from + (wide * i) / nx, lerp(z0, z1, j / nz)]
        // Oldingi chet pastga davom etadi: rasmning osti ochiq qolmaydi.
        pos.set([x, j ? f(x, z) : f(x, z) - 60, z], (j * (nx + 1) + i) * 3)
        if (i < nx && j < nz) {
          const a = j * (nx + 1) + i
          index.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1)
        }
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    const n = g.attributes.normal
    const col = new Float32Array(pos.length)
    const v = new THREE.Vector3()
    // Pastga tushgan chet qoya emas: yorug'ligi va rangi yonidagi yerniki.
    for (let i = 0; i < 2 * (nx + 1); i++) { const k = 2 * (nx + 1) + (i % (nx + 1)); n.setXYZ(i, n.getX(k), n.getY(k), n.getZ(k)) }
    for (let i = 0; i < n.count; i++) {
      const c = paint(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], v.set(n.getX(i), n.getY(i), n.getZ(i)))
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const mesh = new THREE.Mesh(g, this.wood)
    mesh.castShadow = mesh.receiveShadow = true
    this.root.add(mesh)
  }

  /** Davriy shovqin, 0…1: `cell` — katak o'lchami, metr. */
  noise(x: number, z: number, cell: number, seed: number): number {
    const cells = Math.max(2, Math.round(this.P / cell))
    const j = Math.floor(z / cell)
    const t = z / cell - j
    const s = t * t * (3 - 2 * t)
    const u = (((x / this.P) % 1) + 1) % 1
    return wave(u, cells, seed + j * 37) * (1 - s) + wave(u, cells, seed + (j + 1) * 37) * s
  }

  fbm(x: number, z: number, cell: number, seed: number, octaves = 4): number {
    let [sum, k, all] = [0, 1, 0]
    for (let i = 0; i < octaves; i++) { sum += this.noise(x, z, cell / 2 ** i, seed + i * 101) * k; all += k; k *= 0.5 }
    return sum / all
  }

  /** O'tkir qirrali tog': burmalar pastga qarab yoyiladi. */
  ridge(x: number, z: number, cell: number, seed: number, octaves = 6): number {
    let [sum, k, all, prev] = [0, 1, 0, 1]
    for (let i = 0; i < octaves; i++) {
      const v = 1 - Math.abs(2 * this.noise(x + (this.noise(x, z, cell / 2 ** i, seed + 900 + i) - 0.5) * (cell / 2 ** i) * 0.7, z, cell / 2 ** i, seed + i * 131) - 1)
      sum += v * v * k * prev
      all += k
      prev = clamp(v * 1.5, 0, 1)
      k *= 0.52
    }
    return sum / all
  }
}

type Paint = (s: Scene) => void

/** Tasodifiy joylar: `keep` ruxsat bergan yerlarda. */
function spread(s: Scene, count: number, seed: number, z: [number, number], size: [number, number], ground: (x: number, z: number) => number, keep: (x: number, z: number, r: number) => boolean = () => true) {
  return Array.from({ length: count }, (_, i) => {
    const r = (k: number) => hash(i, seed * 64 + k)
    const [x, zz] = [r(1) * s.P, lerp(z[0], z[1], r(2))]
    return { x, y: ground(x, zz) - 0.1, z: zz, s: lerp(size[0], size[1], r(3) ** 1.4), turn: r(4) * TAU, tone: 0.82 + r(5) * 0.36, ok: keep(x, zz, r(6)) }
  }).filter((p) => p.ok)
}
/** Turlarga bo'lib ekish. */
const grow = (s: Scene, kinds: THREE.BufferGeometry[], places: ReturnType<typeof spread>) =>
  kinds.forEach((g, k) => s.plant(g, places.filter((_, i) => i % kinds.length === k)))

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const strata = (y: number, x: number, tones: number[]): THREE.Color => {
  const v = y * 0.62 + Math.sin(x * 0.05) * 0.5
  const i = Math.floor(v)
  const at = (k: number) => new THREE.Color(tones[((Math.floor(hash(k, 5) * 97) % tones.length) + tones.length) % tones.length])
  return at(i).lerp(at(i + 1), smoothstep(v - i, 0.75, 1))
}

const PAINTERS: Record<MapId, Record<Layer, Paint>> = {
  vodiy: {
    far(s) {
      const f = (x: number, z: number) => {
        const back = smoothstep(-z, 60, 210)
        const foot = 5 + s.fbm(x, z, 90, 7, 4) * 15 * smoothstep(-z, -10, 60)
        return foot + back * (6 + s.ridge(x, z, 150, 21, 7) * 58)
      }
      s.field(f, (x, y, z, n) => {
        const grain = s.fbm(x, z, 14, 60, 3)
        const c = mix(0x5d7a48, 0x3c5c39, s.fbm(x, z, 26, 40, 3) * 2 - 0.5)
        c.lerp(mix(0x59616b, 0x8b8f92, grain), smoothstep(y + (grain - 0.5) * 16, 21, 29))
        return c.lerp(new THREE.Color(0xf4f8fc), smoothstep(y + (grain - 0.5) * 26 + (n.y - 0.55) * 34, 36, 43))
      }, 0, -260, 1500, 300)
      const pines = [1, 2, 3].map((i) => conifer(i + 70, 1, 0.42, 0x213f2b, 0x4c7446))
      grow(s, pines, spread(s, 9000, 3, [-4, -150], [3.4, 6.4], f, (x, z, r) => r < smoothstep(s.fbm(x, z, 46, 11, 3), 0.42, 0.6) && f(x, z) < 24))
    },
    near(s) {
      const f = (x: number, z: number) => -3.4 + -z * 0.05 + (s.fbm(x, z, 44, 3, 3) - 0.5) * 5 * smoothstep(-z, 4, 40)
      const meadow = (x: number, z: number) => s.fbm(x, z, 60, 17, 2)
      s.field(f, (x, _y, z) => mix(0x55753a, 0x93a85e, s.fbm(x, z, 9, 20, 4) * 1.5 - 0.25), 12, -86, 900, 120)
      const summer: Leaves = { low: 0x2c4b21, high: 0x86a546, accent: 0xb9bf5a, trunk: 0x54402c }
      const deep: Leaves = { low: 0x223f22, high: 0x63893f, accent: 0x8da34d, trunk: 0x4a3828 }
      const birch: Leaves = { low: 0x44632b, high: 0xaabd5c, accent: 0xd6c65e, trunk: 0xcfcabd }
      const wood = [broadleaf(1, 1, 0.92, summer), broadleaf(2, 1, 0.8, deep), broadleaf(3, 1, 1.02, summer), broadleaf(4, 1, 0.62, birch), broadleaf(5, 1, 0.86, deep)]
      const pines = [conifer(6, 1, 0.42, 0x1d3b28, 0x4d7a45), conifer(7, 1, 0.36, 0x1f4029, 0x568148)]
      const open = (x: number, z: number) => smoothstep(meadow(x, z), 0.38, 0.52)
      grow(s, wood, spread(s, 2300, 4, [-9, -80], [4.4, 8.2], f, (x, z, r) => r < open(x, z) * smoothstep(-z, 4, 26)))
      grow(s, pines, spread(s, 950, 5, [-14, -84], [5.5, 11], f, (x, z, r) => r < open(x, z) * 0.9))
      grow(s, wood, spread(s, 420, 6, [2, -40], [0.9, 1.9], f, (_x, _z, r) => r < 0.7)) // butalar
      // Ochiq joydagi qishloq uylari.
      for (const i of range(4)) {
        let best = { x: 0, v: 9 }
        for (const k of range(60)) { const x = ((i + 0.1 + (k / 60) * 0.8) / 4) * s.P; const v = meadow(x, -22); if (v < best.v) best = { x, v } }
        const [x, z] = [best.x, -20 - i * 2]
        const y = f(x, z)
        const [w, d] = [6 + hash(i, 1) * 2.4, 4.6]
        const m = new Mesher()
        m.box(w, 2.8, d, x, y - 0.3, z, [0xe6dcc6, 0xd9c7a4, 0xe9e4d8, 0xcfd8d6, 0xe3cfb0][i]).box(w * 0.98, 0.35, d * 1.01, x, y - 0.35, z, 0x7a6a58)
        const roof = new THREE.CylinderGeometry(0.01, d * 0.62, 2.3, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 1.02).applyMatrix4(new THREE.Matrix4().makeScale((w * 1.16) / (d * 0.877), 1, 1)).translate(x, y + 3.6, z)
        m.add(roof.toNonIndexed(), [0x9a4630, 0x7f3b2c, 0x5e6a70, 0xa35234, 0x8a4a34][i])
        for (const k of range(3)) m.box(0.75, 0.95, 0.08, x - w * 0.3 + k * w * 0.3, y + 0.85, z + d / 2, k === 1 ? 0x5a4231 : 0x39505f).box(0.95, 0.09, 0.12, x - w * 0.3 + k * w * 0.3, y + 1.82, z + d / 2, 0xf2ece0)
        m.box(0.5, 1.7, 0.5, x + w * 0.24, y + 3.4, z - 0.4, 0x8a5a45)
        for (const k of range(7)) m.box(0.09, 0.95, 0.09, x - w * 0.8 + k * 1.7, y - 0.2, z + d * 0.95, 0x8f6f4c)
        m.box(10.4, 0.08, 0.06, x - w * 0.8 + 5.1, y + 0.42, z + d * 0.95, 0x9c7a55)
        s.put(m)
      }
      // Pichan g'aramlari.
      const hay = new Mesher().add(new THREE.CylinderGeometry(0.95, 0.95, 1.5, 20).rotateX(Math.PI / 2).translate(0, 0.9, 0), (_x, y) => mix(0xa98b45, 0xe0c677, y / 1.8)).build()
      s.plant(hay, spread(s, 60, 9, [0, -30], [0.7, 0.9], f, (x, z) => meadow(x, z) < 0.42).map((p) => ({ ...p, turn: p.turn * 0.12 })))
    },
  },
  qum: {
    far(s) {
      const f = (x: number, z: number) => {
        const h = s.fbm(x, z, 120, 5, 4) + (s.fbm(x, z, 16, 9, 3) - 0.5) * 0.12
        const step = (from: number, w: number) => smoothstep(h, from, from + w)
        const deep = smoothstep(-z, 20, 90)
        return 2 + s.fbm(x, z, 60, 8, 3) * 7 + deep * (13 * step(0.49, 0.035) + 13 * step(0.56, 0.03) + 11 * step(0.63, 0.03) + (s.fbm(x, z, 8, 14, 2) - 0.5) * 3)
      }
      s.field(f, (x, y, z, n) => mix(0xd29a68, 0xb97a50, s.fbm(x, z, 20, 30, 3)).lerp(strata(y * 0.55, x, [0x9c4d35, 0xb5623f, 0xc87a50, 0x8a4230, 0xd59468]), smoothstep(n.y, 0.9, 0.6)), 0, -210, 2200, 420)
    },
    near(s) {
      const f = (x: number, z: number) => {
        const h = s.fbm(x, z, 40, 5, 3) + (s.fbm(x, z, 5, 9, 3) - 0.5) * 0.14
        const deep = smoothstep(-z, 12, 30)
        const dune = -4 + -z * 0.05 + s.fbm(x, z, 34, 8, 2) * 4.5
        return dune + deep * (5.4 * smoothstep(h, 0.55, 0.59) + 4.4 * smoothstep(h, 0.63, 0.665) + 3 * smoothstep(h, 0.71, 0.74)) + (s.fbm(x, z, 2.4, 15, 2) - 0.5) * 0.7 * deep
      }
      s.field(f, (x, y, z, n) => {
        const sand = mix(0xe0ad72, 0xc48a56, s.fbm(x, z, 7, 30, 3) + 0.25 * Math.sin(x * 1.1 + Math.sin(z * 0.6) * 2))
        return sand.lerp(strata(y, x, [0x9a4a30, 0xb4603c, 0xcb7f52, 0x843c2a, 0xdba172, 0xa8553a]), smoothstep(n.y, 0.86, 0.6)).multiplyScalar(0.9 + s.fbm(x, z, 1.2, 33, 2) * 0.2)
      }, 14, -78, 2600, 640)
      const stone = new Mesher().add(PROPS.redRock().solid, 0).build()
      s.plant(stone, spread(s, 420, 3, [8, -60], [0.5, 3.4], f))
      s.plant(new Mesher().add(PROPS.saxaul().solid, 0).build(), spread(s, 170, 4, [6, -40], [1.3, 2.8], f, (x, z, r) => f(x, z) < 2.5 && r < 0.7))
      // Tosh ravoqlar.
      for (const [x, z, r] of [[52, -14, 3.8], [171, -16, 4.6]] as const) {
        const arch = new THREE.TorusGeometry(r, r * 0.3, 26, 80, Math.PI * 1.12).rotateZ(-Math.PI * 0.06).scale(1.16, 1.25, 1.35)
        const p = arch.attributes.position
        for (const i of range(p.count)) {
          const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)]
          const k = 1 + (s.fbm(a + 60, b + c * 0.6, 3.2, 44, 3) - 0.5) * 0.36
          p.setXYZ(i, a * k, b * k, c * (1 + (s.fbm(a + 30, b, 2.2, 45, 3) - 0.5) * 0.9))
        }
        arch.computeVertexNormals()
        s.put(new Mesher().add(arch.translate(x, f(x, z) - 0.8, z), (ax, ay) => strata(ay, ax, [0x9a4a30, 0xb4603c, 0xcb7f52, 0x843c2a, 0xdba172])))
      }
    },
  },
  qor: {
    far(s) {
      const f = (x: number, z: number) => 3 + s.fbm(x, z, 80, 7, 4) * 11 + smoothstep(-z, 40, 190) * (4 + s.ridge(x, z, 130, 51, 7) * 56)
      s.field(f, (x, _y, z, n) => mix(0xa3b4d0, 0xc6d4ea, s.fbm(x, z, 20, 40, 3)).lerp(mix(0x1f2a40, 0x3c4a64, s.fbm(x, z, 9, 60, 3)), smoothstep(n.y + (s.fbm(x, z, 11, 61, 3) - 0.5) * 0.5, 0.68, 0.46)), 0, -240, 1700, 320)
      const pines = [1, 2, 3].map((i) => conifer(i + 170, 1, 0.42, 0x111d2a, 0x2a3f4d, 0xa9bcd8))
      grow(s, pines, spread(s, 9000, 3, [-2, -130], [3.4, 6.6], f, (x, z, r) => r < smoothstep(s.fbm(x, z, 46, 11, 3), 0.4, 0.56) && f(x, z) < 22))
      // Vodiydagi uzoq qishloq chiroqlari.
      const lights = new Mesher()
      for (const i of range(70)) {
        const x = [130, 410, 640][i % 3] + (hash(i, 1) - 0.5) * 46
        const z = 2 - hash(i, 2) * 16
        lights.box(0.5, 0.5, 0.2, x, f(x, z) + 0.8 + hash(i, 3), z + 1, hash(i, 4) < 0.8 ? 0xffc46b : 0xffe9c0)
      }
      s.put(lights, true)
    },
    near(s) {
      const f = (x: number, z: number) => -3.6 + -z * 0.05 + (s.fbm(x, z, 44, 3, 3) - 0.5) * 5 * smoothstep(-z, 4, 40)
      const glade = (x: number, z: number) => s.fbm(x, z, 60, 23, 2)
      s.field(f, (x, _y, z) => mix(0x8e9ebc, 0xc4d3ea, s.fbm(x, z, 10, 20, 4) * 1.5 - 0.25), 12, -86, 900, 120)
      const pines = range(5).map((i) => conifer(i + 26, 1, [0.44, 0.38, 0.5, 0.34, 0.42][i], 0x13212d, 0x30495a, 0xc3d4ee))
      grow(s, pines, spread(s, 3000, 5, [-6, -84], [4.6, 10.5], f, (x, z, r) => r < smoothstep(glade(x, z), 0.38, 0.5) * smoothstep(-z, 2, 22)))
      grow(s, pines, spread(s, 240, 6, [4, -30], [1.2, 3], f))
      const glow = new Mesher()
      for (const i of range(4)) {
        let best = { x: 0, v: 9 }
        for (const k of range(60)) { const x = ((i + k / 60) / 4) * s.P; const v = glade(x, -20); if (v < best.v) best = { x, v } }
        const [x, z] = [best.x, -18]
        const y = f(x, z)
        const m = new Mesher()
        for (const k of range(8)) m.add(new THREE.CylinderGeometry(0.21, 0.21, 6.6, 10).rotateZ(Math.PI / 2).translate(x, y + 0.2 + k * 0.38, z + 2.2), k % 2 ? 0x4a3324 : 0x5c4230)
        m.box(6.2, 3, 4, x, y, z, 0x3d2a1e)
        // Ikki nishabli tom va ustidagi qalin qor.
        for (const side of [-1, 1]) m.add(new THREE.BoxGeometry(7.6, 0.34, 3.5).rotateX(side * 0.72).translate(x, y + 4.05, z + side * 1.25), 0xc6d6ef)
        for (const e of [-3.1, 3.1]) m.add(new THREE.ConeGeometry(2.3, 2, 4, 1).rotateY(Math.PI / 4).scale(0.06, 1, 1).translate(x + e, y + 3.8, z), 0x4a3324)
        m.box(0.7, 2.2, 0.7, x + 1.7, y + 3.7, z - 0.7, 0x4d4a52).box(0.86, 0.22, 0.86, x + 1.7, y + 5.9, z - 0.7, 0xc6d6ef)
        s.put(m)
        for (const k of [-1.9, 1.9]) glow.box(1, 0.95, 0.1, x + k, y + 1.1, z + 2.42, 0xffb658)
        glow.box(0.8, 1.7, 0.1, x, y + 0.3, z + 2.42, 0x9a5a26)
      }
      s.put(glow, true)
    },
  },
  botqoq: {
    far(s) {
      const f = (x: number, z: number) => -1 + -z * 0.05 + s.fbm(x, z, 40, 3, 3) * 4
      s.field(f, () => new THREE.Color(0x1d2a20), 6, -130, 500, 90)
      const trees = range(4).map((i) => swampTree(i + 60, 1))
      grow(s, trees, spread(s, 760, 5, [0, -120], [15, 33], f))
      const crowns = [broadleaf(61, 1, 0.9, { low: 0x15241a, high: 0x3c553a, accent: 0x4d6440, trunk: 0x201d17 }), broadleaf(62, 1, 1.1, { low: 0x13211a, high: 0x35503a, accent: 0x46603f, trunk: 0x201d17 })]
      grow(s, crowns, spread(s, 1100, 6, [0, -120], [8, 19], f))
    },
    near(s) {
      const f = (x: number, z: number) => -4.4 + -z * 0.06 + (s.fbm(x, z, 30, 3, 3) - 0.5) * 3.4
      s.field(f, (x, _y, z) => mix(0x1b2a1c, 0x44573a, s.fbm(x, z, 8, 20, 4) * 1.5 - 0.3), 12, -80, 700, 100)
      const trees = range(5).map((i) => swampTree(i + 80, 1))
      grow(s, trees, spread(s, 240, 5, [-2, -76], [11, 22], f))
      const green: Leaves = { low: 0x1a2c1c, high: 0x4f6b40, accent: 0x6d8048, trunk: 0x2a251c }
      const crowns = [broadleaf(81, 1, 1, green), broadleaf(82, 1, 0.8, green), broadleaf(83, 1, 1.15, green)]
      grow(s, crowns, spread(s, 560, 6, [-14, -78], [4.5, 10], f))
      grow(s, crowns, spread(s, 520, 7, [6, -40], [0.9, 2.6], f)) // paporotnik va butalar
      // Ustunli kulba: derazasida chiroq.
      const glow = new Mesher()
      for (const [x, z] of [[70, -9], [188, -12]] as const) {
        const y = f(x, z) + 1.6
        const m = new Mesher()
        for (const [a, b] of [[-2.4, -1.6], [2.4, -1.6], [-2.4, 1.6], [2.4, 1.6], [0, 1.6]]) m.tube(0.14, 0.12, 2.8, x + a, y - 2.6, z + b, 0x33281c, 8)
        m.box(6.6, 0.2, 4.6, x, y, z, 0x4a3a28)
        for (const k of range(11)) m.box(0.46, 2.5, 0.08, x - 2.4 + k * 0.48, y + 0.2, z + 1.56, k % 2 ? 0x46362a : 0x55432f)
        m.box(4.9, 2.5, 3, x, y + 0.2, z, 0x3b2e22)
        for (const side of [-1, 1]) m.add(new THREE.BoxGeometry(6.6, 0.16, 2.7).rotateX(side * 0.6).translate(x, y + 3.35, z + side * 1.05), 0x37402c)
        for (const k of range(6)) m.box(0.08, 0.9, 0.08, x - 3.2 + k * 1.28, y + 0.2, z + 2.24, 0x55432f)
        m.box(6.5, 0.08, 0.07, x, y + 1.05, z + 2.24, 0x5f4b35)
        s.put(m)
        glow.box(0.9, 0.85, 0.06, x - 1.2, y + 1.1, z + 1.64, 0xffa945).box(0.16, 0.26, 0.16, x + 2.9, y + 1.7, z + 2.2, 0xffc06a)
      }
      s.put(glow, true)
    },
  },
  neft: { far: (s) => refinery(s, true), near: (s) => refinery(s, false) },
  tuz: {
    far(s) {
      const f = (x: number, z: number) => 0.4 + smoothstep(-z, 30, 170) * (2 + s.ridge(x, z, 140, 91, 7) * 38)
      s.field(f, (x, y, z, n) => mix(0x6b5a80, 0x9b7f97, s.fbm(x, z, 24, 40, 3) + (n.y - 0.7) * 0.6).lerp(new THREE.Color(0xd8bdb8), smoothstep(y, 5, 0.6) * 0.8), 0, -230, 1700, 320)
    },
    near(s) {
      const f = (x: number, z: number) => -2.3 + -z * 0.012 + s.fbm(x, z, 20, 3, 3) * 0.7
      s.field(f, (x, _y, z) => mix(0xc9b8b8, 0xefe4e0, s.fbm(x, z, 12, 20, 4) * 1.5 - 0.25), 14, -80, 700, 80)
      // Tuz koni: qator-qator oppoq uyumlar.
      const heap = new THREE.ConeGeometry(1, 0.78, 40, 8)
      const p = heap.attributes.position
      for (const i of range(p.count)) {
        const k = 1 + (hash(Math.round(Math.atan2(p.getZ(i), p.getX(i)) * 6), Math.round(p.getY(i) * 20)) - 0.5) * 0.1
        p.setXYZ(i, p.getX(i) * k, p.getY(i) + 0.36, p.getZ(i) * k)
      }
      heap.computeVertexNormals()
      const salt = new Mesher().add(heap, (_x, y) => mix(0xd2bfc4, 0xfff6f1, y * 1.4)).build()
      s.plant(salt, range(3).flatMap((row) => range(15).filter((i) => hash(i, row + 5) < 0.62).map((i) => {
        const [x, z] = [((i + hash(i, row) * 0.5) / 15) * s.P, -10 - row * 17]
        return { x, y: f(x, z) - 0.2, z, s: 3 + hash(i, row + 9) * 4.4, turn: i, tone: 1 }
      })))
      const m = new Mesher()
      // Eski tuz zavodi: ombor, ko'targich va temir yo'ldagi vagonlar.
      const [hx, hz] = [150, -16]
      const y = f(hx, hz)
      for (const k of range(28)) m.box(0.62, 5 + (k % 2) * 0.05, 0.1, hx - 8.7 + k * 0.645, y, hz + 4.06, [0x7b6470, 0x8a6f77, 0x6f5a68][k % 3])
      m.box(18, 5, 8, hx, y, hz, 0x6a5663)
      for (const side of [-1, 1]) m.add(new THREE.BoxGeometry(19, 0.22, 5.1).rotateX(side * 0.5).translate(hx, y + 6.05, hz + side * 2.15), 0x8d5b58)
      m.box(3.4, 3.6, 0.12, hx + 3, y, hz + 4.14, 0x3e3340)
      m.rod([hx - 9, y + 5.4, hz + 2], [hx - 24, y + 0.6, hz + 2], 0.2, 0x5d4c58).rod([hx - 9, y + 6.1, hz + 2], [hx - 24, y + 1.3, hz + 2], 0.09, 0x5d4c58)
      for (const k of range(9)) m.rod([hx - 10.5 - k * 1.6, y + 4.9 - k * 0.51, hz + 2], [hx - 11.3 - k * 1.6, y + 5.35 - k * 0.51, hz + 2], 0.06, 0x5d4c58)
      m.rod([hx - 16, y - 0.4, hz + 2], [hx - 14.6, y + 4.1, hz + 2], 0.12, 0x5d4c58).rod([hx - 13, y - 0.4, hz + 2], [hx - 14.6, y + 4.1, hz + 2], 0.12, 0x5d4c58)
      for (const k of range(5)) {
        const x = 40 + k * 8.2
        const v = f(x, -6) + 0.2
        m.box(7.2, 0.4, 2.4, x, v + 0.75, -6, 0x4a3f4b)
        m.box(7, 2, 2.5, x, v + 1.15, -6, [0x9c5340, 0x7d5a63, 0xa4604a, 0x6e6573, 0x9c5340][k])
        for (const i of range(8)) m.box(0.12, 2, 0.1, x - 3.1 + i * 0.88, v + 1.15, -4.72, 0x5d3f3c)
        m.add(new THREE.SphereGeometry(1, 20, 8, 0, TAU, 0, Math.PI / 2).scale(3.2, 0.75, 1.1).translate(x, v + 3.1, -6), 0xf6ebe6)
        for (const w of [-2.5, -1.4, 1.4, 2.5]) m.add(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 18).rotateX(Math.PI / 2).translate(x + w, v + 0.42, -4.9), 0x3a323c)
      }
      m.box(62, 0.12, 0.12, 57, f(57, -6) + 0.05, -5, 0x5d4a50)
      // Sim yog'ochlar.
      for (const k of range(8)) {
        const x = (k / 8) * s.P + 7
        const v = f(x, -32)
        m.rod([x, v - 0.4, -32], [x, v + 8.4, -32], 0.15, 0x5a4854, 0.1)
        m.box(2.2, 0.14, 0.14, x, v + 7.7, -32, 0x5a4854)
        for (const i of range(10)) {
          const sag = (t: number) => 7.8 - 1.5 * 4 * t * (1 - t)
          for (const o of [-0.9, 0.9]) m.rod([x + o + i * 3, v + sag(i / 10), -32], [x + o + (i + 1) * 3, v + sag((i + 1) / 10), -32], 0.035, 0x5a4854)
        }
      }
      s.put(m)
    },
  },
}

/** Neftni qayta ishlash zavodi: kolonnalar, sharsimon va silindrsimon rezervuarlar, quvur yo'laklari, chiroqlar. */
function refinery(s: Scene, far: boolean): void {
  const k = far ? 2.2 : 0.72
  const m = new Mesher()
  const glow = new Mesher()
  const r = random(far ? 900 : 300)
  const ground = far ? 0 : -3.6
  const steel = [0x5b5a5c, 0x6c6864, 0x4c4d52, 0x77706a, 0x584a42]
  s.field((x, z) => ground + (s.fbm(x, z, 30, 3, 2) - 0.5) * 1.2, (x, _y, z) => mix(0x2a241f, 0x463b31, s.fbm(x, z, 8, 9, 3)), 14, -130, 300, 40)
  const lamp = (x: number, y: number, z: number, size = 0.24) => glow.box(size * k, size * k, size * k, x, y, z, [0xffb45e, 0xffd9a0, 0xffb45e, 0xfff0d0, 0xff5a3a][Math.floor(r() * 4.3)])
  for (const row of range(far ? 4 : 5)) {
    const z = -6 - row * (far ? 24 : 13)
    for (let x = r() * 6 * k; x < s.P - 4 * k;) {
      const kind = r()
      const tone = steel[Math.floor(r() * steel.length)]
      if (kind < 0.26) {
        // Haydash kolonnasi: supachalar, narvon, tepadagi quvur.
        const [h, w] = [(9 + r() * 11) * k * (1 + row * 0.12), (0.8 + r() * 0.8) * k]
        m.tube(w, w, h, x + w, ground, z, tone).add(new THREE.SphereGeometry(w, 18, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.6, 1).translate(x + w, ground + h, z), tone)
        for (let y = h * 0.22; y < h; y += 2.6 * k) {
          m.tube(w * 1.42, w * 1.42, 0.12 * k, x + w, ground + y, z, 0x3a3634)
          m.add(new THREE.TorusGeometry(w * 1.4, 0.035 * k, 5, 26).rotateX(Math.PI / 2).translate(x + w, ground + y + 0.62 * k, z), 0x8d7b4a)
          if (r() < 0.8) lamp(x + w + (r() < 0.5 ? -1 : 1) * w * 1.2, ground + y + 0.5 * k, z + w)
        }
        for (const e of [-0.14, 0.14]) m.rod([x + w + e * k, ground, z + w * 1.02], [x + w + e * k, ground + h, z + w * 1.02], 0.03 * k, 0x8d7b4a)
        m.rod([x + w * 2.3, ground, z + 0.3], [x + w * 2.3, ground + h * 0.97, z + 0.3], 0.14 * k, 0x7d6f63).rod([x + w * 2.3, ground + h * 0.97, z + 0.3], [x + w, ground + h + w * 0.5, z], 0.14 * k, 0x7d6f63)
        x += w * 2 + (1.4 + r() * 2.4) * k
      } else if (kind < 0.44) {
        // Rezervuar.
        const [w, h] = [(3 + r() * 2.4) * k, (3.6 + r() * 2.6) * k]
        m.tube(w, w, h, x + w, ground, z, [0x77706a, 0x8a7f73, 0x5f5d5e][Math.floor(r() * 3)], 48).tube(w, 0.5 * k, 0.7 * k, x + w, ground + h, z, 0x5b5552, 48)
        m.tube(w * 1.008, w * 1.008, 0.55 * k, x + w, ground + h * 0.7, z, 0x9a4326, 48)
        for (const i of range(12)) m.rod([x + w + Math.cos(i * 0.12 + 0.6) * w * 1.03, ground + (h * i) / 12, z + Math.sin(i * 0.12 + 0.6) * w * 1.03], [x + w + Math.cos((i + 1) * 0.12 + 0.6) * w * 1.03, ground + (h * (i + 1)) / 12, z + Math.sin((i + 1) * 0.12 + 0.6) * w * 1.03], 0.07 * k, 0x8d7b4a)
        lamp(x + w, ground + h + 0.7 * k, z); lamp(x + w * 0.3, ground + h, z + w * 0.8)
        x += w * 2 + (0.8 + r() * 1.6) * k
      } else if (kind < 0.56) {
        // Oyoqdagi shar idish.
        const w = (2 + r() * 1.2) * k
        m.add(new THREE.SphereGeometry(w, 32, 20).translate(x + w, ground + w * 1.5, z), 0x8a8178)
        for (const i of range(8)) m.rod([x + w + Math.cos(i * 0.785) * w * 0.95, ground, z + Math.sin(i * 0.785) * w * 0.95], [x + w + Math.cos(i * 0.785) * w * 0.95, ground + w * 1.5, z + Math.sin(i * 0.785) * w * 0.95], 0.11 * k, 0x4a4542)
        lamp(x + w, ground + w * 2.55, z)
        x += w * 2 + (1 + r() * 1.4) * k
      } else if (kind < 0.7) {
        // Mo'ri: qizil-oq halqalar.
        const [h, w] = [(16 + r() * 9) * k, (0.7 + r() * 0.35) * k]
        for (const i of range(8)) m.tube(w * (1.25 - i * 0.05), w * (1.2 - i * 0.05), h / 8, x + w, ground + (h * i) / 8, z, i > 4 ? (i % 2 ? 0x9a3a26 : 0xb9aea2) : 0x6b625c)
        glow.box(0.34 * k, 0.34 * k, 0.34 * k, x + w, ground + h, z, 0xff3a20)
        x += w * 2 + (1.6 + r() * 2.6) * k
      } else {
        // Temir karkas ichidagi uskunalar, ko'p qavatli.
        const [w, h, floors] = [(4 + r() * 4) * k, (2.6 + r() * 0.5) * k, 2 + Math.floor(r() * 3)]
        const bays = Math.max(2, Math.round(w / (2 * k)))
        for (const y of range(floors)) {
          m.box(w, 0.16 * k, 3.2 * k, x + w / 2, ground + (y + 1) * h, z, 0x3d3937)
          for (const i of range(bays + 1)) {
            const bx = x + (w * i) / bays
            for (const e of [-1.5, 1.5]) m.box(0.16 * k, h, 0.16 * k, bx, ground + y * h, z + e * k, 0x574d45)
            if (i < bays && (i + y) % 2) m.rod([bx, ground + y * h, z + 1.5 * k], [bx + w / bays, ground + (y + 1) * h, z + 1.5 * k], 0.045 * k, 0x574d45)
            if (i < bays && r() < 0.75) lamp(bx + w / bays / 2, ground + (y + 1) * h - 0.3 * k, z + 1.6 * k)
          }
          if (r() < 0.8) m.add(new THREE.CylinderGeometry(0.75 * k, 0.75 * k, w * 0.6, 18).rotateZ(Math.PI / 2).translate(x + w * 0.45, ground + y * h + 1.1 * k, z), tone)
          else m.box(w * 0.4, h * 0.7, 2 * k, x + w * 0.6, ground + y * h, z, tone)
        }
        x += w + (0.9 + r() * 1.8) * k
      }
    }
    if (far) continue
    // Quvur yo'lagi: butun qator bo'ylab.
    const [pz, py] = [z + 5.5, ground + 2.2 + row * 0.6]
    for (const i of range(5)) m.add(new THREE.CylinderGeometry(0.13 + (i % 3) * 0.06, 0.13 + (i % 3) * 0.06, s.P, 10).rotateZ(Math.PI / 2).translate(s.P / 2, py + 0.35, pz - 0.9 + i * 0.45), [0x7d6f63, 0x8b3a22, 0x6e6b69, 0x9a8b3a, 0x6b625c][i])
    for (const i of range(40)) {
      const x = (i / 40) * s.P + 1
      for (const e of [-1.1, 1.1]) m.rod([x, ground - 0.4, pz + e], [x, py + 0.1, pz + e], 0.09, 0x4a4542)
      m.box(0.14, 0.16, 2.5, x, py, pz, 0x4a4542)
    }
  }
  s.put(m)
  s.put(glow, true)
}

/** Sahnani chizib, rasm qilib qaytaradi (data URL). */
export function panorama(map: MapId, layer: Layer): { url: string; triangles: number } {
  const theme = THEMES[map]
  const picture = PICTURES[map][layer]
  const [w, h] = PICTURE_SIZE
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(w * 2, h * 2, false)
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.NoToneMapping // ohangni o'yinning o'zi beradi
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const s = new Scene(picture, map)
  PAINTERS[map][layer](s)

  const { root, P } = s
  const deep = layer === 'far' ? 260 : 90
  // Rasm ichidagi havo: orqa qatorlar ufq rangiga yaqinlashadi.
  const air: Record<MapId, [number, number]> = { vodiy: [0.42, 0.5], qum: [0.45, 0.4], qor: [0.4, 0.45], botqoq: [0.8, 0.78], neft: [0.6, 0.55], tuz: [0.5, 0.35] }
  const part = air[map][layer === 'far' ? 0 : 1]
  root.fog = new THREE.Fog(theme.sky.horizon, 300 - 10, 300 + deep / part)
  root.add(new THREE.HemisphereLight(theme.hemi.sky, theme.hemi.ground, theme.hemi.power * (map === 'botqoq' ? 3.4 : 1.7)))
  const sun = new THREE.DirectionalLight(theme.key.color, theme.key.power * (map === 'botqoq' ? 1.9 : 1.1))
  const from = new THREE.Vector3(...theme.key.from)
  from.set(from.x * 1.4, Math.min(from.y, 15), Math.max(from.z, 9)).normalize()
  sun.position.set(P / 2, 0, -deep / 2).addScaledVector(from, 420)
  sun.target.position.set(P / 2, 0, -deep / 2)
  sun.castShadow = true
  sun.shadow.mapSize.set(8192, 4096)
  Object.assign(sun.shadow.camera, { left: -P / 2 - 40, right: P / 2 + 40, top: deep * 0.75, bottom: -deep * 0.75, near: 10, far: 900 })
  sun.shadow.bias = -0.0008
  sun.shadow.normalBias = layer === 'far' ? 0.5 : 0.12
  root.add(sun, sun.target)
  const camera = new THREE.OrthographicCamera(0, P, picture.base + picture.height, picture.base, 1, 900)
  camera.position.set(0, 0, 300)
  renderer.render(root, camera)

  const out = document.createElement('canvas')
  ;[out.width, out.height] = [w, h]
  const g = out.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(canvas, 0, 0, w, h)
  const { triangles } = renderer.info.render
  renderer.dispose()
  renderer.forceContextLoss()
  return { url: out.toDataURL('image/webp', layer === 'near' ? 0.8 : 0.84), triangles }
}
