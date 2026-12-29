/** Ufq rasmlarini chizadigan sahna: shakl yig'uvchi, joylashtirish va davriy shovqin. O'yinda ishlamaydi, faqat `npm run scenes` uchun. */
import type { MapId } from '@sr/content'
import * as THREE from 'three'
import { hash, wave } from './noise.ts'
import type { Picture } from './pictures.ts'

export type V3 = [number, number, number]
export type Layer = 'far' | 'near'
export const { clamp, lerp } = THREE.MathUtils
/** Chegaralari teskari berilsa ham ishlaydi. */
export const smoothstep = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const TAU = Math.PI * 2
export const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(t, 0, 1))

/** Uchburchaklar yig'indisi: joyi, normali va rangi. */
export class Mesher {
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

export const random = (seed: number) => { let i = 0; return () => hash(i++, seed) }
export const onSphere = (r: () => number) => {
  const [a, h] = [r() * TAU, r() * 2 - 1]
  const k = Math.sqrt(1 - h * h)
  return new THREE.Vector3(Math.cos(a) * k, h, Math.sin(a) * k)
}
/** Yuzasi `n` ga qaragan mayda barg. */
export function leaf(m: Mesher, at: THREE.Vector3, n: THREE.Vector3, long: number, wide: number, along: THREE.Vector3, shade: THREE.Vector3, color: THREE.Color): void {
  const t = along.clone().addScaledVector(n, -along.dot(n)).normalize().multiplyScalar(long)
  const s = new THREE.Vector3().crossVectors(n, t).normalize().multiplyScalar(wide)
  const [a, b, c, d] = [at.clone().sub(t), at.clone().add(s), at.clone().add(t), at.clone().sub(s)]
  m.tri(a, b, c, shade, color)
  m.tri(a, c, d, shade, color)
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

export class Scene {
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

  /** Rasm yopishtirilgan yuza: koshin naqsh yoki yonib turgan oynalar. glow — yorug'likni sezmaydi. */
  sheet(geometry: THREE.BufferGeometry, picture: HTMLCanvasElement, glow = false): void {
    let map = this.maps.get(picture)
    if (!map) {
      map = new THREE.CanvasTexture(picture)
      map.colorSpace = THREE.SRGBColorSpace
      map.anisotropy = 8
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      this.maps.set(picture, map)
    }
    const key = `${map.uuid}${glow}`
    let material = this.sheets.get(key)
    if (!material) this.sheets.set(key, (material = glow ? new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.4 }) : new THREE.MeshStandardMaterial({ map, roughness: 0.75, alphaTest: 0.4, side: THREE.DoubleSide })))
    for (const x of [-this.P, 0, this.P]) {
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.x = x
      mesh.castShadow = mesh.receiveShadow = !glow
      this.root.add(mesh)
    }
  }
  private readonly maps = new Map<HTMLCanvasElement, THREE.CanvasTexture>()
  private readonly sheets = new Map<string, THREE.Material>()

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

export type Paint = (s: Scene) => void

/** Tasodifiy joylar: `keep` ruxsat bergan yerlarda. */
export function spread(s: Scene, count: number, seed: number, z: [number, number], size: [number, number], ground: (x: number, z: number) => number, keep: (x: number, z: number, r: number) => boolean = () => true) {
  return Array.from({ length: count }, (_, i) => {
    const r = (k: number) => hash(i, seed * 64 + k)
    const [x, zz] = [r(1) * s.P, lerp(z[0], z[1], r(2))]
    return { x, y: ground(x, zz) - 0.1, z: zz, s: lerp(size[0], size[1], r(3) ** 1.4), turn: r(4) * TAU, tone: 0.82 + r(5) * 0.36, ok: keep(x, zz, r(6)) }
  }).filter((p) => p.ok)
}
/** Turlarga bo'lib ekish. */
export const grow = (s: Scene, kinds: THREE.BufferGeometry[], places: ReturnType<typeof spread>) =>
  kinds.forEach((g, k) => s.plant(g, places.filter((_, i) => i % kinds.length === k)))

export const range = (n: number) => Array.from({ length: n }, (_, i) => i)
