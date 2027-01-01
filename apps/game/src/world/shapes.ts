import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { hash } from './noise.ts'

export type V3 = [number, number, number]
export type Paint = number | ((x: number, y: number, z: number, ny: number) => THREE.Color)

/** Yorug'lik sochadigan qismlar alohida materialda: `glow` — nur, `solid` — oddiy yuza. */
export interface PropShape { solid: THREE.BufferGeometry; /** Yuzasi silliq: qirralari modelning o'zida. */ smooth?: boolean; glow?: THREE.BufferGeometry; /** 100 metrdan uzoqda shu yengil nusxa chiziladi. */ far?: THREE.BufferGeometry; /** «Yengil» grafikaning sodda nusxasi. */ plain?: THREE.BufferGeometry; /** Yo'l qiyaligiga ergashadi (panjara, quvur). */ along?: boolean; /** Ostidagi soya dog'i: radius yoki yarim bo'yi va yarim eni. */ shade?: number | [number, number]; /** Barg lavhalari: alohida, teshikli material. */ leafy?: boolean; /** Chiroq shu'lasining rangi; berilmasa — xaritaniki, 0 — shu'lasiz. */ halo?: number }

export const tint = new THREE.Color()
/** Qismlarni bitta geometriyaga qo'shadi, rang uchlarda saqlanadi. */
export function join(parts: [THREE.BufferGeometry, Paint][]): THREE.BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const col: number[] = []
  for (const [source, paint] of parts) {
    const g = source.index ? source.toNonIndexed() : source
    const p = g.attributes.position
    const n = g.attributes.normal
    for (let i = 0; i < p.count; i++) {
      const c = typeof paint === 'number' ? tint.set(paint) : paint(p.getX(i), p.getY(i), p.getZ(i), n.getY(i))
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      nor.push(n.getX(i), n.getY(i), n.getZ(i))
      col.push(c.r, c.g, c.b)
    }
    if (g !== source) g.dispose()
    source.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return out
}

export const box = (w: number, h: number, d: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
export const pole = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, sides = 6) => new THREE.CylinderGeometry(r1, r0, h, sides, 1).translate(x, y + h / 2, z)

/** Notekis shar: toj, buta yoki tosh. */
export function lump(radius: number, detail: number, rough: number, squash: V3, at: V3, seed: number, soft = false): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(radius, detail)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    // Bir nuqtadagi uchlar bir xil siljiydi, aks holda yuzada yoriq ochiladi.
    const k = 1 + (hash(Math.round(p.getX(i) * 50) + Math.round(p.getY(i) * 50) * 977, Math.round(p.getZ(i) * 50) + seed * 7919) - 0.5) * rough
    p.setXYZ(i, p.getX(i) * k * squash[0] + at[0], p.getY(i) * k * squash[1] + at[1], p.getZ(i) * k * squash[2] + at[2])
  }
  g.computeVertexNormals()
  if (soft) {
    // Barg to'plami: yorug'lik qirralarga emas, butun tojga tushadi.
    const n = g.attributes.normal
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.set((p.getX(i) - at[0]) / squash[0], (p.getY(i) - at[1]) / squash[1], (p.getZ(i) - at[2]) / squash[2]).normalize()
      n.setXYZ(i, n.getX(i) * 0.35 + v.x, n.getY(i) * 0.35 + v.y, n.getZ(i) * 0.35 + v.z)
    }
    g.normalizeNormals()
  }
  return g
}

/** Yuqoriga qaragan yuzada qor yoki yorug'lik. */
export const topped = (base: number, top: number, from = 0.25, to = 0.6): Paint => {
  const [a, b, out] = [new THREE.Color(base), new THREE.Color(top), new THREE.Color()]
  return (_x, _y, _z, ny) => out.copy(a).lerp(b, THREE.MathUtils.smoothstep(ny, from, to))
}
export const rising = (low: number, high: number, height: number): Paint => {
  const [a, b, out] = [new THREE.Color(low), new THREE.Color(high), new THREE.Color()]
  return (_x, y) => out.copy(a).lerp(b, Math.min(1, Math.max(0, y / height)))
}

const blade = (h: number, w: number, a: number, lean: number) => {
  const [dx, dz] = [Math.cos(a), Math.sin(a)]
  const g = new THREE.BufferGeometry()
  const [bx, bz] = [dx * 0.06, dz * 0.06]
  const [sx, sz] = [-dz * w, dx * w]
  g.setAttribute('position', new THREE.Float32BufferAttribute([bx - sx, 0, bz - sz, bx + sx, 0, bz + sz, bx + dx * lean, h, bz + dz * lean], 3))
  // Barg yorug'likni yerdek qabul qiladi, shuning uchun orqasi qorayib qolmaydi.
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3))
  return g
}
export const clump = (n: number, h: number, w: number, lean: number, low: number, high: number, seed: number): PropShape => ({
  solid: join(Array.from({ length: n }, (_, i): [THREE.BufferGeometry, Paint] => {
    const k = 0.6 + hash(i, seed) * 0.6
    return [blade(h * k, w, (i / n) * 6.283 + hash(i, seed + 1), lean * (0.4 + hash(i, seed + 2))), rising(low, high, h)]
  })),
})
/** Egri shox: bir nechta ingichkalashib boruvchi bo'lak. */
export function limb(from: V3, dir: V3, length: number, r: number, parts: number, seed: number, color: number): [THREE.BufferGeometry, Paint][] {
  const out: [THREE.BufferGeometry, Paint][] = []
  const at = new THREE.Vector3(...from)
  const d = new THREE.Vector3(...dir).normalize()
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < parts; i++) {
    const l = length / parts
    const [r0, r1] = [r * (1 - (i / parts) * 0.8), r * (1 - ((i + 1) / parts) * 0.8)]
    const g = new THREE.CylinderGeometry(r1, r0, l * 1.06, 5, 1, true).translate(0, l / 2, 0)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)).translate(at.x, at.y, at.z)
    out.push([g, color])
    at.addScaledVector(d, l)
    d.add(new THREE.Vector3(hash(i, seed) - 0.5, hash(i, seed + 1) * 0.35 - 0.05, hash(i, seed + 2) - 0.5).multiplyScalar(0.85)).normalize()
  }
  return out
}

/** Uch o'lchamli silliq shovqin, 0…1. */
function grain(x: number, y: number, z: number, seed: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]
  const ease = (t: number) => t * t * (3 - 2 * t)
  const [u, v, w] = [ease(x - i), ease(y - j), ease(z - k)]
  const at = (a: number, b: number, c: number) => hash(i + a + (j + b) * 157, k + c + seed * 311)
  const mix = THREE.MathUtils.lerp
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w)
}
/** Qoya: yirik singan tekisliklar, ustida mayda g'adir-budur va gorizontal qatlamlar. */
function crag(radius: number, detail: number, squash: V3, at: V3, seed: number): THREE.BufferGeometry {
  // Uchlar birlashtiriladi: yirik siniqlar qoladi, mayda uchburchaklar esa ko'rinmaydi.
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'), 1e-3)
  const p = g.attributes.position
  const cuts = Array.from({ length: 11 }, (_, i) => new THREE.Vector3(hash(i, seed) - 0.5, (hash(i, seed + 1) - 0.4) * 0.9, hash(i, seed + 2) - 0.5).normalize().multiplyScalar(1 / (0.66 + hash(i, seed + 3) * 0.26)))
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    let r = 1
    for (const c of cuts) r = Math.min(r, 1 / Math.max(1e-3, v.dot(c)))
    const rough = (grain(v.x * 3 + 9, v.y * 3 + 9, v.z * 3 + 9, seed) - 0.5) * 0.2 + (grain(v.x * 7 + 9, v.y * 11 + 9, v.z * 7 + 9, seed) - 0.5) * 0.2
    const layer = (grain(9, (v.y * r + 3) * 8, 9, seed) - 0.5) * 0.17
    v.multiplyScalar(r * (1 + rough + layer) * radius)
    p.setXYZ(i, v.x * squash[0] + at[0], v.y * squash[1] + at[1], v.z * squash[2] + at[2])
  }
  g.computeVertexNormals()
  return g
}
export const stone = (base: number, top: number, seed: number): PropShape => {
  const [a, b, out] = [new THREE.Color(base), new THREE.Color(top), new THREE.Color()]
  const paint: Paint = (x, y, z, ny) => out.copy(a).lerp(b, THREE.MathUtils.smoothstep(ny, 0.1, 0.8)).multiplyScalar(0.62 + 0.42 * grain(x * 2.5 + 20, y * 14 + 20, z * 2.5 + 20, seed) + 0.36 * grain(x * 9 + 20, y * 12 + 20, z * 9 + 20, seed + 3))
  const pile = (big: number, small: number) => join([[crag(0.72, big, [1.3, 0.95, 1], [0, 0.18, 0], seed), paint], [crag(0.4, small, [1.25, 0.8, 1], [0.78, 0.06, 0.34], seed + 40), paint]])
  return { solid: pile(8, 5), far: pile(3, 1), shade: 1.0 }
}

