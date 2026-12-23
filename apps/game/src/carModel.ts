import { caliperOf, FACTORY, helmetOf, inkOf, lampsOf, neonOf, paintOf, plateOf, rimOf, sizeOf, smokeOf, stanceOf, tintOf, wheelsOf, type CarKey, type CarSpec, type Paint, type Style } from '@sr/content'
import * as THREE from 'three'
import { buildBody, lofts, type Opening } from './car/body.ts'
import { decalTexture } from './car/decal.ts'
import type { Cut, Shape } from './car/frame.ts'
import { cross, Projector, resample, unit, type P2, type Patch, type V3, type View } from './car/loft.ts'
import { SHAPES } from './car/shapes.ts'
import { applyStrips, decorate, refinish, type StripLights } from './car/strips.ts'
import { fitParts, shapeKey, type Stuff } from './car/tuning.ts'
import { doppiTexture, letterRing, picture } from './car/pictures.ts'

const TAU = Math.PI * 2
const { lerp } = THREE.MathUtils

/** Shu qatlam faqat asosiy kamerada chiziladi. */
export const INSIDE = 1

export interface CarModel {
  root: THREE.Group
  body: THREE.Group
  front: THREE.Group
  rear: THREE.Group
  /** G'ildirak bilan yurib, aylanmaydigan qism (tormoz tutqichi). */
  frontHub: THREE.Group
  rearHub: THREE.Group
  head: THREE.Object3D
  /** Aks chiziqlarining garajdagi tezligi. */
  strip: number
  /** Yarim uzunlik: garaj kamerasi shunga moslanadi. */
  half: number
  headLamp: THREE.MeshStandardMaterial
  tailLamp: THREE.MeshStandardMaterial
  /** Neon rangi; null — neonsiz. Kamalak neon rangini View har kadrda almashtiradi. */
  neon: THREE.Color | null
  rainbow: boolean
  /** Kuzov o'qlarga nisbatan shuncha metr baland yoki past ko'rinadi. */
  lift: number
  /** G'ildirak tutuni rangi; null — oddiy chang. */
  smoke: THREE.Color | 'rainbow' | null
  /** Rang, naqsh, oyna, chiroq va neonni almashtiradi. Kuzov detali yoki disk o'zgarsa, mashina qayta quriladi (buildKey). */
  dress(style: Style): void
  /** Poldagi aks uchun materiallarni almashtiradi: true — aks, false — mashinaning o'zi. */
  reflect(on: boolean): void
  dispose(): void
}

/**
 * Har materialning aks uchun nusxasi. Bitta material ikki xil yorug'likdagi sahnada chizilsa,
 * Three.js uning dasturini kadrda ikki marta qayta tanlaydi — telefonda vaqtning uchdan biri shunga ketardi.
 */
function twins(root: THREE.Object3D): { reflect(on: boolean): void; dispose(): void } {
  const pairs = new Map<THREE.Material, THREE.Material>()
  const meshes: { mesh: THREE.Mesh; own: THREE.Material; twin: THREE.Material }[] = []
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return
    const own = o.material as THREE.Material
    let twin = pairs.get(own)
    if (!twin) {
      twin = own.clone()
      twin.onBeforeCompile = own.onBeforeCompile
      twin.customProgramCacheKey = own.customProgramCacheKey
      // Rang bitta: tuningda almashsa, aksda ham almashadi.
      if (own instanceof THREE.MeshStandardMaterial) Object.assign(twin, { color: own.color, emissive: own.emissive })
      else if (own instanceof THREE.MeshBasicMaterial) Object.assign(twin, { color: own.color })
      pairs.set(own, twin)
    }
    meshes.push({ mesh: o, own, twin })
  })
  return {
    reflect(on) {
      for (const m of meshes) m.mesh.material = on ? m.twin : m.own
      // Tormoz chirog'i va faralar yorqinligi yurish paytida o'zgaradi.
      if (on) for (const [own, twin] of pairs) {
        twin.visible = own.visible
        twin.opacity = own.opacity
        if (own instanceof THREE.MeshStandardMaterial) Object.assign(twin, { emissiveIntensity: own.emissiveIntensity, roughness: own.roughness, metalness: own.metalness })
      }
    },
    dispose() { for (const m of pairs.values()) m.dispose() },
  }
}

/** Yarim yuzani ko'zgu nusxasi bilan bitta geometriyaga birlashtiradi. */
export function toGeometry(patches: Patch[], offset = 0): THREE.BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const index: number[] = []
  for (const m of patches)
    for (const side of [1, -1]) {
      const base = pos.length / 3
      m.p.forEach((p, i) => {
        const n = m.n[i]
        pos.push(p[0] + n[0] * offset, p[1] + n[1] * offset, (p[2] + n[2] * offset) * side)
        nor.push(n[0], n[1], n[2] * side)
      })
      for (let i = 0; i < m.tri.length; i += 3) {
        const [a, b, c] = [m.tri[i], m.tri[i + 1], m.tri[i + 2]]
        index.push(base + a, base + (side > 0 ? b : c), base + (side > 0 ? c : b))
      }
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(index)
  return g
}

/** Uchburchaklarni normal tomonga qaratadi. */
function orient(m: Patch): Patch {
  for (let i = 0; i < m.tri.length; i += 3) {
    const [a, b, c] = [m.tri[i], m.tri[i + 1], m.tri[i + 2]]
    const sub = (p: V3, q: V3): V3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
    const g = cross(sub(m.p[b], m.p[a]), sub(m.p[c], m.p[a]))
    if (g[0] * m.n[a][0] + g[1] * m.n[a][1] + g[2] * m.n[a][2] < 0) { m.tri[i + 1] = c; m.tri[i + 2] = b }
  }
  return m
}

/** Teshik chetidagi yumaloq lab (rolled lip) va ichkariga qaytgan qirra. */
function lips(openings: Opening[], radius: number, depth: number): THREE.BufferGeometry[] {
  const RING = 7
  const out: THREE.BufferGeometry[] = []
  for (const o of openings)
    o.loops.forEach((raw, k) => {
      const { p, n, closed } = resample(raw, o.normals[k], 0.022)
      const count = p.length
      const tube: Patch = { p: [], n: [], tri: [] }
      const wall: Patch = { p: [], n: [], tri: [] }
      const steps = closed ? count + 1 : count
      const mid = [0, 1, 2].map((c) => p.reduce((sum, q) => sum + q[c], 0) / count)
      for (let s = 0; s < steps; s++) {
        const i = s % count
        const q = closed ? p[(i + 1) % count] : p[Math.min(i + 1, count - 1)]
        const r = closed ? p[(i + count - 1) % count] : p[Math.max(i - 1, 0)]
        // Halqa yuza normali bo'ylab yo'naltiriladi, shuning uchun buralib ketmaydi.
        const side = unit(cross([q[0] - r[0], q[1] - r[1], q[2] - r[2]], n[i]))
        for (let j = 0; j <= RING; j++) {
          const a = (j / RING) * Math.PI * 2
          const d = [0, 1, 2].map((c) => side[c] * Math.cos(a) + n[i][c] * Math.sin(a)) as V3
          tube.p.push([0, 1, 2].map((c) => p[i][c] + d[c] * radius) as V3)
          tube.n.push(d)
        }
        wall.p.push(p[i], [0, 1, 2].map((c) => p[i][c] - n[i][c] * depth) as V3)
        const inward = side[0] * (mid[0] - p[i][0]) + side[1] * (mid[1] - p[i][1]) + side[2] * (mid[2] - p[i][2]) < 0 ? (side.map((v) => -v) as V3) : side
        wall.n.push(inward, inward)
        if (!s) continue
        for (let j = 0; j < RING; j++) {
          const a = (s - 1) * (RING + 1) + j
          tube.tri.push(a, a + 1, a + RING + 1, a + 1, a + RING + 2, a + RING + 1)
        }
        const a = (s - 1) * 2
        wall.tri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
      if (radius > 0) out.push(toGeometry([orient(tube)]))
      if (depth > 0) out.push(toGeometry([orient(wall)]))
    })
  return out
}

export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const sum = (f: (g: THREE.BufferGeometry) => number) => list.reduce((n, g) => n + f(g), 0)
  const count = sum((g) => g.attributes.position.count)
  const pos = new Float32Array(count * 3)
  const nor = new Float32Array(count * 3)
  const uv = list.every((g) => g.attributes.uv) ? new Float32Array(count * 2) : null
  const index = new Uint32Array(sum((g) => g.index?.count ?? g.attributes.position.count))
  let base = 0
  let at = 0
  for (const g of list) {
    pos.set(g.attributes.position.array, base * 3)
    nor.set(g.attributes.normal.array, base * 3)
    uv?.set(g.attributes.uv.array, base * 2)
    const n = g.index?.count ?? g.attributes.position.count
    for (let i = 0; i < n; i++) index[at++] = base + (g.index ? g.index.array[i] : i)
    base += g.attributes.position.count
    g.dispose()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(new THREE.BufferAttribute(index, 1))
  return g
}

/** Bir materialdagi qo'zg'almas bo'laklarni bitta chizishga birlashtiradi (telefon uchun muhim). */
function bake(group: THREE.Group, material: { hidden: Set<THREE.Material> }): void {
  group.updateMatrixWorld(true)
  const sets = new Map<THREE.Material, THREE.Mesh[]>()
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) sets.set(o.material, [...(sets.get(o.material) ?? []), o])
  })
  const toGroup = group.matrixWorld.clone().invert()
  group.clear()
  for (const [m, parts] of sets) {
    const one = new THREE.Mesh(merge(parts.map((o) => o.geometry.clone().applyMatrix4(toGroup.clone().multiply(o.matrixWorld)))), m)
    one.castShadow = parts.some((o) => o.castShadow)
    one.renderOrder = parts[0].renderOrder
    // Pol aksida ko'rinmaydigan ichki qismlar ikkinchi kameraga chizilmaydi.
    if (material.hidden.has(m)) one.layers.set(INSIDE)
    group.add(one)
  }
}

/** Yuzaga tushirilgan tasma: chiroq chizig'i, bezak yoki tutqich. Uchlari ingichkalashadi. */
function ribbon(on: Projector, path: P2[], width: number, lift: number, sharpEnds = true): THREE.BufferGeometry | null {
  const spots: { p: V3; n: V3; at: number }[] = []
  let at = 0
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const steps = Math.max(1, Math.ceil(long / 0.018))
    for (let k = i > 1 ? 1 : 0; k <= steps; k++) {
      const s = on.find(a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps)
      if (!s) continue
      const last = spots[spots.length - 1]
      if (last) at += Math.hypot(s.p[0] - last.p[0], s.p[1] - last.p[1], s.p[2] - last.p[2])
      spots.push({ ...s, at })
    }
  }
  if (spots.length < 3) return null
  const m: Patch = { p: [], n: [], tri: [] }
  const middle = path[0][0] === 0 // o'rtadan boshlansa, u uchi ingichkalashmaydi: ikkinchi yarmi davom etadi
  spots.forEach(({ p, n, at: d }, i) => {
    const [q, r] = [spots[Math.min(i + 1, spots.length - 1)].p, spots[Math.max(i - 1, 0)].p]
    const side = unit(cross([q[0] - r[0], q[1] - r[1], q[2] - r[2]], n))
    const near = Math.min(middle ? Infinity : d, at - d)
    const w = (width / 2) * (sharpEnds ? Math.min(1, 0.25 + near / (width * 1.6)) : 1)
    for (const k of [-1, 1]) {
      m.p.push([0, 1, 2].map((c) => p[c] + side[c] * k * w + n[c] * lift) as V3)
      m.n.push(n)
    }
    if (i) { const a = (i - 1) * 2; m.tri.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
  })
  return toGeometry([orient(m)])
}

/** Panjara naqshi: takrorlanadigan kichik rasm. */
const patterns = new Map<Cut['fill'], THREE.Texture>()
function pattern(fill: Cut['fill']): THREE.Texture {
  let t = patterns.get(fill)
  if (t) return t
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#050506'
  g.fillRect(0, 0, 128, 128)
  if (fill === 'hex') {
    g.strokeStyle = '#4b5056'
    g.lineWidth = 9
    // Bitta takrorda ikki ustun asalari uyasi.
    for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128], [64, 64], [0, 64], [128, 64], [64, 0], [64, 128]].filter(([x, y]) => (x / 64 + y / 64) % 2 === 0)) {
      g.beginPath()
      for (let i = 0; i <= 6; i++) g.lineTo(x + Math.cos((i * Math.PI) / 3) * 43, y + Math.sin((i * Math.PI) / 3) * 37)
      g.stroke()
    }
  } else if (fill !== 'dark') {
    const across = fill === 'slat'
    for (let i = 0; i < 128; i++) {
      const v = Math.max(0, Math.sin((i / 128) * Math.PI * 2)) ** 0.6
      g.fillStyle = `rgb(${10 + v * 165},${11 + v * 168},${12 + v * 172})`
      across ? g.fillRect(0, i, 128, 1) : g.fillRect(i, 0, 1, 128)
    }
  }
  t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  patterns.set(fill, t)
  return t
}

function planar(g: THREE.BufferGeometry, view: View, size: number): THREE.BufferGeometry {
  const p = g.attributes.position
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (view === 'front' || view === 'rear' ? p.getZ(i) : p.getX(i)) / size
    uv[i * 2 + 1] = (view === 'top' ? p.getZ(i) : p.getY(i)) / size
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

let rotorMap: THREE.Texture | null = null
function rotorTexture(): THREE.Texture {
  return (rotorMap ??= paintRotor())
}

function paintRotor(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#8b9095'
  ctx.fillRect(0, 0, 256, 256)
  ctx.translate(128, 128)
  // Charxlangan yuza: konsentrik chiziqlar.
  for (let r = 40; r < 128; r += 1) {
    const v = 120 + Math.round((Math.sin(r * 12.9898) * 43758.5453 % 1) * 46)
    ctx.strokeStyle = `rgb(${v},${v + 3},${v + 6})`
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.fillStyle = '#17191b'
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2
    const r = [70, 88, 106][i % 3]
    ctx.beginPath()
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 3.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(0, 0, 50, 0, Math.PI * 2)
  ctx.fillStyle = '#2a2d30'
  ctx.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Gardish kegaylari: har mashinada o'z uslubi. O'lchamlar gardish radiusiga nisbatan. */
function spokeShapes(style: Shape['wheels']['style'], R: number): THREE.Shape[] {
  const s = new THREE.Shape()
  const p = (x: number, y: number): [number, number] => [x * R, y * R]
  if (style === 'fork') {
    // Poyasi bitta, uchi ikkiga ajraladi.
    s.moveTo(...p(0.127, -0.093))
    s.lineTo(...p(0.445, -0.072))
    s.quadraticCurveTo(...p(0.635, -0.102), ...p(0.99, -0.28))
    s.lineTo(...p(1, -0.186))
    s.quadraticCurveTo(...p(0.72, -0.042), ...p(0.6, 0))
    s.quadraticCurveTo(...p(0.72, 0.042), ...p(1, 0.186))
    s.lineTo(...p(0.99, 0.28))
    s.quadraticCurveTo(...p(0.635, 0.102), ...p(0.445, 0.072))
    s.lineTo(...p(0.127, 0.093))
    s.closePath()
    return [s]
  }
  if (style === 'blade') {
    // Bir tomonga egilgan ingichka tig'.
    s.moveTo(...p(0.12, -0.05))
    s.quadraticCurveTo(...p(0.55, -0.075), ...p(1, 0.05))
    s.lineTo(...p(0.985, 0.13))
    s.quadraticCurveTo(...p(0.55, 0.03), ...p(0.12, 0.06))
    s.closePath()
    return [s]
  }
  if (style === 'twin') {
    return [-1, 1].map((k) => {
      const t = new THREE.Shape()
      t.moveTo(...p(0.12, k * 0.02))
      t.lineTo(...p(1, k * 0.085))
      t.lineTo(...p(1, k * 0.2))
      t.lineTo(...p(0.12, k * 0.125))
      t.closePath()
      return t
    })
  }
  if (style === 'star') {
    // Yo'g'on, uchi keng kegay, o'rtasi o'yilgan.
    s.moveTo(...p(0.13, -0.12))
    s.quadraticCurveTo(...p(0.5, -0.1), ...p(1, -0.235))
    s.lineTo(...p(1, 0.235))
    s.quadraticCurveTo(...p(0.5, 0.1), ...p(0.13, 0.12))
    s.closePath()
    const slot = new THREE.Path()
    slot.moveTo(...p(0.42, 0))
    slot.lineTo(...p(0.93, 0.13))
    slot.lineTo(...p(0.93, -0.13))
    slot.closePath()
    s.holes.push(slot)
    return [s]
  }
  if (style === 'mesh') {
    // Kesishgan ingichka novdalar.
    return [-1, 1].map((k) => {
      const t = new THREE.Shape()
      t.moveTo(...p(0.12, -k * 0.07))
      t.quadraticCurveTo(...p(0.55, -k * 0.06), ...p(1, k * 0.2))
      t.lineTo(...p(0.985, k * 0.265))
      t.quadraticCurveTo(...p(0.52, k * 0.01), ...p(0.12, -k * 0.005))
      t.closePath()
      return t
    })
  }
  if (style === 'turbine') {
    // Keng egik parrak: orasidan ozgina tirqish qoladi.
    s.moveTo(...p(0.11, -0.05))
    s.quadraticCurveTo(...p(0.5, -0.2), ...p(0.985, -0.15))
    s.lineTo(...p(0.97, 0.22))
    s.quadraticCurveTo(...p(0.5, 0.06), ...p(0.11, 0.06))
    s.closePath()
    return [s]
  }
  // Po'lat disk: bitta bo'lak va yumaloq teshik.
  s.moveTo(...p(0.1, -0.045))
  s.lineTo(...p(1, -0.4))
  s.lineTo(...p(1, 0.4))
  s.lineTo(...p(0.1, 0.045))
  s.closePath()
  const hole = new THREE.Path()
  hole.absarc(0.74 * R, 0, 0.125 * R, 0, Math.PI * 2, true)
  s.holes.push(hole)
  return [s]
}

/** Shakli bir xil mashinalar bitta modelni ishlatadi: rang almashganda qayta qurilmaydi. */
export const buildKey = (key: CarKey, style: Style) => `${key}/${shapeKey(style)}`

/** Bo'yoq turlari: rang ustidagi lak qanday yaltiraydi. */
const FINISH: Record<Paint['finish'], { metal: number; rough: number; coat: number; base: number; sharp: number; flake: number; sky: number; clear: number }> = {
  gloss: { metal: 0.05, rough: 0.42, coat: 2.3, base: 0.75, sharp: 0.02, flake: 0, sky: 1, clear: 0.04 },
  metal: { metal: 0.55, rough: 0.42, coat: 2.3, base: 0.75, sharp: 0.022, flake: 0.5, sky: 1, clear: 0.04 },
  matte: { metal: 0.1, rough: 0.78, coat: 0.75, base: 2.1, sharp: 0.5, flake: 0, sky: 0.22, clear: 0.7 },
  pearl: { metal: 0.45, rough: 0.4, coat: 2.4, base: 0.8, sharp: 0.02, flake: 0.35, sky: 1, clear: 0.04 },
}

/** Tayyor kuzov yuzalari: disk yoki spoyler almashganda eng og'ir hisob qaytarilmaydi. */
const bodies = new Map<string, { loft: ReturnType<typeof lofts>; surfaces: ReturnType<typeof buildBody> }>()
function bodyOf(key: CarKey, detail: number) {
  const id = `${key}/${detail}`
  let b = bodies.get(id)
  if (b) bodies.delete(id)
  else {
    const loft = lofts(SHAPES[key])
    b = { loft, surfaces: buildBody(SHAPES[key], loft, detail) }
  }
  bodies.set(id, b)
  if (bodies.size > 3) bodies.delete(bodies.keys().next().value!)
  return b
}

/** Mashinani to'liq kodda quradi: shakl shapes.ts dan, o'qlar va g'ildirak fizikadan, bezagi — tuningdan. */
export function createCar(key: CarKey, car: CarSpec, lights: StripLights, detail: number, style: Style = FACTORY): CarModel {
  const shape = SHAPES[key]
  const { loft, surfaces: s } = bodyOf(key, detail)
  const { paint: look, axles } = shape
  const wheels = { ...shape.wheels, ...wheelsOf(style) }
  wheels.rim = Math.min(car.wheel.radius - 0.045, wheels.rim * (sizeOf(style)?.k ?? 1))
  const { tyre: sort } = style
  if (sort === 'silliq' || sort === 'dala') wheels.width += 0.026
  if (Math.abs(car.axle.front - axles[0]) + Math.abs(car.axle.rear - axles[1]) > 1e-6) throw new Error('Kuzov va fizika oʻqlari mos emas')
  const owned: { dispose(): void }[] = []
  const own = <T extends THREE.Material>(m: T): T => { owned.push(m); return m }
  const segments = (lines: P2[][]) => lines.flatMap((line) => line.slice(1).map((b, i) => new THREE.Vector4(line[i][0], line[i][1], b[0], b[1])))
  const gaps = segments(shape.gaps)
  const seams = segments(shape.seams)
  const color = new THREE.Color().setRGB(...look.color, THREE.LinearSRGBColorSpace)
  const paint = own(applyStrips(new THREE.MeshPhysicalMaterial({
    color, metalness: look.metal, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.04, envMapIntensity: 0.62,
  }), lights, { coat: 2.3, base: 0.75, sharp: look.sharp, broad: 0.5, flake: look.flake, gaps, seams, sky: 1 }))
  // Kamar labi ingichka: donador bo'yoq unda miltillaydi, shuning uchun sokinroq pardoz.
  const trim = own(applyStrips(new THREE.MeshStandardMaterial({ color: shape.cladding ? 0x0b0c0d : color.clone().multiplyScalar(0.42), roughness: shape.cladding ? 0.8 : 0.5, metalness: shape.cladding ? 0 : 0.3 }), lights, { coat: shape.cladding ? 0.15 : 0.5, base: 0.8, sharp: 0.15, broad: 0.6 }))
  const black = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.4, metalness: 0.1 }), lights, { coat: 0.5, base: 0.4, sharp: 0.05, broad: 0.4, sky: 0.35 }))
  const matte = own(new THREE.MeshStandardMaterial({ color: 0x060607, roughness: 0.95, side: THREE.DoubleSide }))
  const glass = own(applyStrips(new THREE.MeshPhysicalMaterial({
    color: 0x050608, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.56, envMapIntensity: 0.4, depthWrite: false,
  }), lights, { coat: 1.9, base: 0, sharp: 0.006, broad: 0.1, glass: true }))
  // Tonirovka: yon va orqa oynalar to'q, haydovchining faqat soyasi ko'rinadi. Old oyna va chiroqlar shaffofroq qoladi.
  const tint = own(applyStrips(new THREE.MeshPhysicalMaterial({
    color: 0x030405, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.86, envMapIntensity: 0.4, depthWrite: false,
  }), lights, { coat: 1.9, base: 0, sharp: 0.006, broad: 0.1, glass: true }))
  const chrome = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0xb9bec3, metalness: 0.9, roughness: 0.16, envMapIntensity: 0.7 }), lights, { coat: 1.8, base: 0.5, sharp: 0.02, broad: 0.3, sky: 0.8 }))
  const roofPaint = shape.roofColor ? own(applyStrips(new THREE.MeshPhysicalMaterial({
    color: new THREE.Color().setRGB(...shape.roofColor, THREE.LinearSRGBColorSpace), metalness: look.metal, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.04, envMapIntensity: 0.62,
  }), lights, { coat: 2.3, base: 0.75, sharp: look.sharp, broad: 0.5, flake: look.flake, gaps, seams, sky: 1 })) : paint
  const headLamp = own(new THREE.MeshStandardMaterial({ color: 0x3a3d40, emissive: 0xfff6e6, emissiveIntensity: 0, roughness: 0.2 }))
  const tailLamp = own(new THREE.MeshStandardMaterial({ color: 0x3a0204, emissive: 0xff1410, emissiveIntensity: 0, roughness: 0.3 }))

  const root = new THREE.Group()
  const body = new THREE.Group()
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = body, shadow = false) => {
    const o = new THREE.Mesh(g, m)
    o.castShadow = shadow
    parent.add(o)
    return o
  }

  mesh(toGeometry([s.body]), paint, body, true)
  if (shape.roof) {
    mesh(toGeometry([s.cabin]), black, body, true)
    if (s.roof) mesh(toGeometry([s.roof]), roofPaint, body, true)
  } else mesh(toGeometry([s.cabin]), roofPaint, body, true)
  if (s.lower) mesh(toGeometry([s.lower]), black, body, true)
  mesh(merge(lips(s.arches, shape.cladding ?? 0.008, 0)), trim)
  mesh(merge(lips(s.arches, 0, 0.05)), matte)
  mesh(merge(lips(s.windows, 0.006, 0.02)), black)
  const windscreen = (i: number) => !shape.windows[i].side && shape.windows[i].points[0][0] > 0
  for (const [material, clear] of [[glass, true], [tint, false]] as const)
    mesh(toGeometry(s.windows.filter((_, i) => windscreen(i) === clear).map((o) => o.patch), -0.008), material).renderOrder = 2

  // Panjara va havo teshiklari: ichida naqshli tub, chetida ingichka lab.
  shape.cuts.forEach((c, i) => {
    const depth = c.depth ?? 0.05
    const rim = { black, chrome, paint }[c.rim ?? 'black']
    mesh(merge(lips([s.cuts[i]], c.rim === 'chrome' ? 0.009 : 0.005, 0)), rim)
    mesh(merge(lips([s.cuts[i]], 0, depth)), black)
    const floor = toGeometry([s.cuts[i].patch], -depth + 0.004)
    if (c.fill === 'dark') mesh(floor, matte)
    else mesh(planar(floor, c.view, c.fill === 'hex' ? 0.062 : 0.05), own(new THREE.MeshStandardMaterial({ map: pattern(c.fill), roughness: 0.45, metalness: 0.5 })))
  })

  // Chiroq bloki: qora uya, yonadigan chiziqlar, linzalar va tiniq qopqoq.
  const [ahead, behind] = shape.axles
  const face: Record<View, Projector> = {
    front: new Projector(s.whole, 'front', (p, n) => p[0] > ahead + 0.05 && n[0] > 0.02),
    rear: new Projector(s.whole, 'rear', (p, n) => p[0] < behind - 0.05 && n[0] < -0.02),
    side: new Projector(s.whole, 'side', (_, n) => n[2] > 0.15),
    top: new Projector(s.whole, 'top', (_, n) => n[1] > 0.2),
  }
  const lay = (view: View, path: P2[], width: number, lift: number, m: THREE.Material, sharpEnds = true) => {
    const g = ribbon(face[view], path, width, lift, sharpEnds)
    if (g) mesh(g, m)
  }
  shape.lamps.forEach((lamp, i) => {
    const lit = lamp.view === 'rear' ? tailLamp : headLamp
    mesh(merge(lips([s.lamps[i]], 0.0035, 0)), black)
    mesh(merge(lips([s.lamps[i]], 0, 0.04)), matte)
    mesh(toGeometry([s.lamps[i].patch], -0.038), black)
    mesh(toGeometry([s.lamps[i].patch], -0.003), glass).renderOrder = 2
    for (const [path, width] of lamp.lines) lay(lamp.view, path, width, -0.014, lit)
    for (const [a, b, r] of lamp.eyes ?? []) {
      const at = face[lamp.view].find(a, b)
      if (!at) continue
      const way = lamp.view === 'rear' ? -1 : 1
      for (const z of [-1, 1]) {
        const ring = mesh(new THREE.TorusGeometry(r, r * 0.2, 8, 24).rotateY(Math.PI / 2), chrome)
        const lens = mesh(new THREE.SphereGeometry(r * 0.62, 14, 10).scale(0.5, 1, 1), lit)
        for (const o of [ring, lens]) o.position.set(at.p[0] - at.n[0] * 0.026 - way * 0.004, at.p[1] - at.n[1] * 0.026, (at.p[2] - at.n[2] * 0.026) * z)
      }
    }
  })
  for (const t of shape.trims) lay(t.view, t.path, t.width, t.look === 'black' ? 0.0025 : 0.004, { chrome, black, paint, head: headLamp, tail: tailLamp }[t.look])
  for (const [x, y] of shape.handles) {
    lay('side', [[x - 0.11, y], [x + 0.11, y + 0.004]], 0.034, 0.0015, black)
    lay('side', [[x - 0.095, y + 0.001], [x + 0.095, y + 0.005]], 0.017, 0.011, shape.cladding ? black : paint)
  }

  // Ichki qism: pol, g'ildirak uyalari.
  const { frame } = shape
  const half = Math.max(...frame.x.map(Math.abs))
  const belt = frame.belt[3]
  const inner = Math.max(...frame.w)
  // Shina qanot bilan bir tekis turadi: uya tepasidagi kuzov kengligidan hisoblanadi.
  const hw = wheels.width / 2
  const tracks = s.arches.map((a) => a.loops[0].reduce((best, p) => (p[1] > best[1] ? p : best))[2] + (shape.cladding ? 0.03 : 0) - hw - 0.012 + (stanceOf(style)?.track ?? 0) + (style.arches === 'keng' || style.arches === 'rangli' ? 0.042 : 0))
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rot = 0) => {
    const o = mesh(new THREE.BoxGeometry(w, h, d), m)
    o.position.set(x, y, z)
    o.rotation.z = rot
    return o
  }
  const low = Math.min(...frame.under) + 0.02
  const deck = belt - 0.12
  // Eshik botig'idan ichki pol ko'rinib qolmasin.
  const waist = Math.min(inner * 0.79, face.side.find(-0.55, (belt + low) / 2)?.p[2] ?? 1, face.side.find(0.1, low + 0.12)?.p[2] ?? 1) - 0.07
  box(axles[0] - axles[1] - shape.arch * 2 - 0.06, deck - low, waist * 2, (axles[0] + axles[1]) / 2, (deck + low) / 2, 0, matte)
  // Rama: tumshug'i past mashinada kapotdan chiqib qolmasin.
  const rail = Math.min(0.21, frame.deck[6] - 0.16)
  box(half * 1.72, rail + 0.09, 0.72, 0.02, (rail - 0.09) / 2, 0, matte)
  axles.forEach((x, i) => {
    const out = tracks[i] + hw - 0.02
    for (const z of [-1, 1]) {
      // Yuqori yarim silindr: pastki qismi yo'q, aks holda polga tegib turadi.
      const liner = mesh(new THREE.CylinderGeometry(shape.arch + 0.008, shape.arch + 0.008, 0.46, 28, 1, true, -0.2 - Math.PI / 2, Math.PI + 0.4).rotateX(-Math.PI / 2), matte)
      liner.position.set(x, 0, z * (out - 0.23))
      // Past kapotda uya tepasi kuzovdan chiqib qolmasin.
      const at = liner.geometry.attributes.position
      for (let k = 0; k < at.count; k++) {
        const roof = face.top.find(x + at.getX(k), Math.abs(liner.position.z + at.getZ(k)))
        if (roof) at.setY(k, Math.min(at.getY(k), roof.p[1] - 0.025))
      }
      liner.geometry.computeVertexNormals()
      const cap = mesh(new THREE.CircleGeometry(shape.arch + 0.006, 28, -0.2, Math.PI + 0.4), matte)
      cap.position.set(x, 0, z * (out - 0.45))
      const edge = cap.geometry.attributes.position
      for (let k = 0; k < edge.count; k++) edge.setY(k, Math.min(edge.getY(k), (face.top.find(x + edge.getX(k), out - 0.45)?.p[1] ?? 1) - 0.025))
    }
  })
  // Neon naychasi ostona ostida: yoqilmaguncha chizilmaydi.
  const tube = own(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }))
  const sill = axles[0] - axles[1] - shape.arch * 2 - 0.1
  for (const z of [-1, 1]) box(sill, 0.018, 0.018, (axles[0] + axles[1]) / 2, Math.min(...frame.under) - 0.012, z * inner * 0.82, tube)
  // Yon oynachalar: orqasi kesik, ichida oyna.
  const [mx, my] = shape.mirror
  const mz = face.side.find(mx, Math.min(my - 0.05, belt - 0.03))?.p[2] ?? inner
  for (const z of [-1, 1]) {
    const pod = new THREE.SphereGeometry(1, 22, 16).scale(0.1, 0.052, 0.092)
    const q = pod.attributes.position
    for (let i = 0; i < q.count; i++) if (q.getX(i) < -0.028) q.setX(i, -0.028 + (q.getX(i) + 0.028) * 0.08)
    pod.computeVertexNormals()
    mesh(pod, shape.roof ? black : paint).position.set(mx, my, z * (mz + 0.045))
    const pane = mesh(new THREE.CircleGeometry(1, 20).scale(0.074, 0.038, 1).rotateY(-Math.PI / 2), chrome)
    pane.position.set(mx - 0.037, my, z * (mz + 0.045))
    const stalk = mesh(new THREE.BoxGeometry(0.05, 0.014, 0.16).rotateX(z * 0.42), black)
    stalk.position.set(mx, my - 0.045, z * (mz - 0.03))
  }

  // Sayra: to'q sariq dubulg'a, ko'k sharf.
  const [sx, sy] = shape.seat
  const sz = Math.min(0.42, inner * 0.35)
  const seat = own(new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.8 }))
  const folk = style.helmet === 'doppi'
  const helmet = own(new THREE.MeshStandardMaterial(folk ? { color: 0xb87a50, roughness: 0.7 } : { color: 0xff8a14, roughness: 0.35, emissive: 0xff7a08, emissiveIntensity: 0.1 }))
  const scarf = own(new THREE.MeshStandardMaterial({ color: 0x2c6fb0, roughness: 0.9, emissive: 0x1d5a99, emissiveIntensity: 0.12 }))
  const visor = own(new THREE.MeshStandardMaterial({ color: 0x0a0d10, roughness: 0.15, metalness: 0.5 }))
  for (const z of [-sz, sz]) box(0.12, 0.46, 0.4, sx - 0.44, sy + 0.48, z, seat, 0.32)
  const torso = mesh(new THREE.CapsuleGeometry(0.13, 0.14, 4, 10), seat)
  torso.position.set(sx - 0.24, sy + 0.4, sz)
  const head = new THREE.Group()
  head.position.set(sx - 0.2, sy + 0.52, sz)
  mesh(new THREE.TorusGeometry(0.07, 0.035, 8, 14), scarf, head).rotation.x = Math.PI / 2
  mesh(new THREE.SphereGeometry(0.115, 18, 14), helmet, head).position.y = 0.105
  if (folk) {
    // Do'ppi: qora kvadratga yaqin qalpoq, oq qalampir gullari bilan; ko'zoynak dubulg'a oynasi o'rnida.
    const cap = new THREE.CylinderGeometry(0.098, 0.113, 0.088, 28, 1, true)
    const roof = new THREE.CircleGeometry(0.098, 28).rotateX(-Math.PI / 2).translate(0, 0.044, 0)
    const cloth = own(new THREE.MeshStandardMaterial({ map: doppiTexture(), roughness: 0.85 }))
    mesh(cap, cloth, head).position.y = 0.17
    mesh(roof, own(new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.85 })), head).position.y = 0.17
  }
  const v = mesh(new THREE.SphereGeometry(0.1175, 18, 10, -0.75, 1.5, folk ? 1.36 : 1.15, folk ? 0.26 : 0.62), visor, head)
  v.position.y = 0.105
  v.rotation.y = Math.PI
  body.add(head)
  const wheelRing = mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 24), seat)
  wheelRing.position.set(sx + 0.12, sy + 0.5, sz)
  wheelRing.rotation.set(0, Math.PI / 2 - 0.35, 0)

  const plain = (color: number, roughness = 0.6) => () => own(applyStrips(new THREE.MeshStandardMaterial({ color, roughness }), lights, { coat: 0.7, base: 0.5, sharp: 0.08, broad: 0.4 }))
  const special: Partial<Record<Stuff, THREE.Material>> = { paint, black, matte, chrome, headLamp, tailLamp }
  const make: Partial<Record<Stuff, () => THREE.Material>> = {
    red: plain(0xb81420, 0.5), bag: plain(0x7a4a26, 0.8), green: plain(0x3d4a2c, 0.85),
    taxi: () => own(new THREE.MeshStandardMaterial({ map: picture('taxi'), emissiveMap: picture('taxi'), emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5 })),
    flag: () => own(new THREE.MeshStandardMaterial({ map: picture('flag'), roughness: 0.8, side: THREE.DoubleSide })),
    plate: () => own(new THREE.MeshStandardMaterial({ map: picture('plate', plateOf(style)?.name), roughness: 0.4 })),
  }
  fitParts({ shape, loft, s, add: (g, m) => { mesh(g, (special[m] ??= make[m]!()), body, m === 'black' || m === 'paint' || m === 'chrome') } }, style)

  // G'ildirak: rezina, yaltiroq gardish, kegaylar, charxlangan disk — alohida materiallar.
  const r = car.wheel.radius - (sort === 'dala' ? 0.014 : 0)
  const R = wheels.rim
  const lathe = (pts: number[][], seg: number) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg).rotateX(Math.PI / 2)
  const seg = detail < 1 ? 36 : 56
  const rubber = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.88 }), lights, { coat: 0.04, base: 0.9, sharp: 0.3, broad: 0.7 }))
  const bright = own(applyStrips(new THREE.MeshStandardMaterial({ color: wheels.dark ? 0x4a4e54 : 0xb4b9be, metalness: 0.85, roughness: wheels.dark ? 0.32 : 0.24, envMapIntensity: 0.75 }), lights, { coat: wheels.dark ? 1.5 : 2.6, base: 0.5, sharp: 0.02, broad: 0.3 }))
  const satin = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x4a4e53, metalness: 0.9, roughness: 0.36 }), lights, { coat: 1.1, base: 0.8, sharp: 0.06, broad: 0.4 }))
  const rotorFace = own(applyStrips(new THREE.MeshStandardMaterial({ map: rotorTexture(), metalness: 0.85, roughness: 0.34 }), lights, { coat: 0.7, base: 0.5, sharp: 0.12, broad: 0.6 }))
  const side = R + (r - R) * 0.62
  const tyre = lathe([[R, -hw + 0.014], [R + (r - R) * 0.28, -hw + 0.001], [side, -hw], [r - 0.012, -hw + 0.013], [r - 0.002, -hw + 0.031], [r, -hw * 0.42], [r, hw * 0.42], [r - 0.002, hw - 0.031], [r - 0.012, hw - 0.013], [side, hw], [R + (r - R) * 0.28, hw - 0.001], [R, hw - 0.014]], seg)
  const barrel = lathe([[R - 0.004, -hw + 0.019], [R - 0.021, -hw + 0.039], [R - 0.031, 0], [R - 0.021, hw - 0.039], [R - 0.004, hw - 0.019]], seg)
  const lip = new THREE.TorusGeometry(R + 0.002, 0.0075, 8, seg)
  // Balon turlari: yon devordagi halqa yoki yozuv, yirik tishlar.
  const [wallIn, wallOut] = [R + (r - R) * 0.3, side]
  const wall = sort === 'oq' ? [wallIn, wallOut] : sort === 'qizil' ? [lerp(wallIn, wallOut, 0.42), lerp(wallIn, wallOut, 0.42) + 0.012] : sort === 'silliq' ? [lerp(wallIn, wallOut, 0.7), lerp(wallIn, wallOut, 0.7) + 0.014] : sort === 'yozuv' ? [wallIn, wallOut] : null
  const band = wall && new THREE.RingGeometry(wall[0], wall[1], seg)
  const bandLook = band && own(sort === 'yozuv' ? new THREE.MeshStandardMaterial({ map: letterRing(wallIn / wallOut), transparent: true, roughness: 0.8, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: sort === 'oq' ? 0xe9e6de : sort === 'qizil' ? 0xc81820 : 0xf0c018, roughness: 0.8 }))
  const knobs = sort === 'dala' ? merge(Array.from({ length: 26 }, (_, i) => i).flatMap((i) => [-1, 0, 1].map((k) =>
    new THREE.BoxGeometry(k ? 0.03 : 0.024, k ? 0.046 : 0.038, hw * (k ? 0.62 : 0.52)).translate(r + 0.003, 0, k * hw * 0.68).rotateZ(((i + (k ? 0 : 0.5)) * TAU) / 26)))) : null
  const blades = spokeShapes(wheels.style, R)
  const spokes = (at: number) => {
    const list: THREE.BufferGeometry[] = []
    for (let i = 0; i < wheels.count; i++)
      for (const b of blades) {
        const g = new THREE.ExtrudeGeometry(b, { depth: 0.016, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 6 })
        // Botiq gardish: kegay markazga qarab ichkariga ketadi.
        const q = g.attributes.position
        for (let k = 0; k < q.count; k++) q.setZ(k, q.getZ(k) - 0.042 * Math.max(0, 1 - q.getX(k) / R) ** 1.4)
        g.computeVertexNormals()
        // Egilgan kegaylar ikki tomonda ham oldinga qaraydi.
        if (at < 0 && wheels.style !== 'blade' && wheels.style !== 'turbine') g.scale(1, 1, -1)
        else if (at < 0) g.rotateX(Math.PI)
        list.push(g.rotateZ((i * Math.PI * 2) / wheels.count).translate(0, 0, at > 0 ? hw - 0.034 : -hw + 0.034))
      }
    list.push(new THREE.CylinderGeometry(0.034, 0.042, 0.03, 20).rotateX(at * Math.PI / 2).translate(0, 0, at * (hw - 0.058)))
    return merge(list)
  }
  const spokeSet = { 1: spokes(1), [-1]: spokes(-1) } as Record<number, THREE.BufferGeometry>
  const rotor = new THREE.CylinderGeometry(R * 0.7, R * 0.7, 0.022, 40).rotateX(Math.PI / 2)
  const wheel = (track: number) => {
    const g = new THREE.Group()
    for (const at of [-1, 1]) {
      const w = new THREE.Group()
      w.position.z = at * track
      mesh(tyre, rubber, w, true)
      if (knobs) mesh(knobs, rubber, w)
      if (band) {
        const ring = mesh(band, bandLook!, w)
        ring.position.z = at * (hw + 0.0012)
        if (at < 0) ring.rotation.y = Math.PI
      }
      mesh(barrel, satin, w)
      mesh(lip, bright, w).position.z = at * (hw - 0.016)
      mesh(spokeSet[at], bright, w)
      mesh(rotor, rotorFace, w).position.z = at * 0.02
      g.add(w)
    }
    return g
  }
  const caliper = own(applyStrips(new THREE.MeshStandardMaterial({ color: shape.caliper, roughness: 0.4 }), lights, { coat: 0.6, base: 0.3, sharp: 0.05, broad: 0.4 }))
  const hub = (track: number) => {
    const g = new THREE.Group()
    for (const at of [-1, 1]) {
      const c = mesh(new THREE.TorusGeometry(R * 0.6, 0.03, 8, 12, 1.1).scale(1, 1, 1.1), caliper, g)
      c.position.z = at * (track + 0.025)
      c.rotation.z = Math.PI - 0.55
    }
    return g
  }
  const hidden = { hidden: new Set<THREE.Material>([matte, seat, glass, tint, satin]) }
  const [front, rear, frontHub, rearHub] = [wheel(tracks[0]), wheel(tracks[1]), hub(tracks[0]), hub(tracks[1])]
  body.remove(head)
  for (const g of [body, head, front, rear, frontHub, rearHub]) bake(g, hidden)
  for (const g of [tyre, barrel, lip, rotor, spokeSet[1], spokeSet[-1], band, knobs]) g?.dispose()
  body.add(head)
  root.add(body, front, rear, frontHub, rearHub)
  const mirror = twins(root)
  const stock = { paint: paint.color.clone(), trim: trim.color.clone(), rim: bright.color.clone(), caliper: caliper.color.clone(), lamp: headLamp.emissive.clone(), tint: tint.color.clone(), helmet: helmet.color.clone() }
  let decal: { id: string; map: THREE.Texture | null } = { id: '', map: null }
  const model: CarModel = {
    reflect: mirror.reflect, neon: null, rainbow: false, lift: 0, smoke: null,
    dress(next) {
      const p = paintOf(next)
      const f = p && FINISH[p.finish]
      paint.color.copy(stock.paint)
      if (p) paint.color.set(p.color)
      paint.metalness = f?.metal ?? look.metal
      paint.roughness = f?.rough ?? 0.42
      paint.clearcoatRoughness = f?.clear ?? 0.04
      refinish(paint, { coat: f?.coat ?? 2.3, base: f?.base ?? 0.75, sharp: f?.sharp ?? look.sharp, broad: 0.5, flake: f?.flake ?? look.flake, sky: f?.sky ?? 1, shift: p?.shift === undefined ? null : new THREE.Color(p.shift) })
      trim.color.copy(stock.trim)
      if (p && !shape.cladding) trim.color.copy(paint.color).multiplyScalar(0.42)

      const g = tintOf(next)
      tint.color.copy(stock.tint)
      if (g) tint.color.set(g.color)
      tint.opacity = g?.opacity ?? 0.86
      refinish(tint, { coat: g?.mirror ? 3 : 1.9, base: 0, sharp: 0.006, broad: 0.1, sky: g?.mirror ? 0.55 : 0 })

      const rim = rimOf(next)
      bright.color.copy(stock.rim)
      if (rim) bright.color.set(rim.color)
      const c = caliperOf(next)
      caliper.color.copy(stock.caliper)
      if (c) caliper.color.set(c.color)
      const l = lampsOf(next)
      headLamp.emissive.copy(stock.lamp)
      if (l) headLamp.emissive.set(l.color)
      const n = neonOf(next)
      model.neon = n ? tube.color.set(n.color) : null
      model.rainbow = n?.id === 'kamalak'
      tube.visible = !!n

      // Naqsh: rang tanlanmagan bo'lsa, och bo'yoqda qora, to'q bo'yoqda oq chiqadi.
      const { r: pr, g: pg, b: pb } = paint.color
      const light = pr * 0.2126 + pg * 0.7152 + pb * 0.0722 > 0.3
      const id = [next.stripe, next.ink, next.hood, light].join('/')
      if (id !== decal.id) {
        decal.map?.dispose()
        decal = { id, map: decalTexture(shape, next, inkOf(next)?.color ?? null, light, detail < 1 ? 1024 : 2048) }
        decorate(paint, decal.map)
        if (roofPaint !== paint) decorate(roofPaint, decal.map)
      }
      const cap = helmetOf(next)
      if (!folk) {
        helmet.color.copy(stock.helmet)
        if (cap) helmet.color.set(cap.color)
        helmet.emissive.copy(helmet.color)
      }
      model.lift = stanceOf(next)?.lift ?? 0
      const s = smokeOf(next)
      model.smoke = !s ? null : s.id === 'kamalak' ? 'rainbow' : new THREE.Color(s.color)
    },
    root, body, front, rear, frontHub, rearHub, head, headLamp, tailLamp, strip: shape.strip, half,
    dispose() {
      root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
      for (const m of owned) m.dispose()
      decal.map?.dispose()
      mirror.dispose()
    },
  }
  model.dress(style)
  return model
}
