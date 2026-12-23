import * as THREE from 'three'
import { hash } from './noise.ts'
import type { Prop } from './theme.ts'

type V3 = [number, number, number]
type Paint = number | ((x: number, y: number, z: number, ny: number) => THREE.Color)

/** Yorug'lik sochadigan qismlar alohida materialda: `glow` — nur, `solid` — oddiy yuza. */
export interface PropShape { solid: THREE.BufferGeometry; glow?: THREE.BufferGeometry; /** Yo'l qiyaligiga ergashadi (panjara, quvur). */ along?: boolean; /** Ostidagi soya dog'i, radius. */ shade?: number }

const tint = new THREE.Color()
/** Qismlarni bitta geometriyaga qo'shadi, rang uchlarda saqlanadi. */
function join(parts: [THREE.BufferGeometry, Paint][]): THREE.BufferGeometry {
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

const box = (w: number, h: number, d: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const pole = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, sides = 6) => new THREE.CylinderGeometry(r1, r0, h, sides, 1).translate(x, y + h / 2, z)

/** Notekis shar: toj, buta yoki tosh. */
function lump(radius: number, detail: number, rough: number, squash: V3, at: V3, seed: number, soft = false): THREE.BufferGeometry {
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
const topped = (base: number, top: number, from = 0.25, to = 0.6): Paint => {
  const [a, b, out] = [new THREE.Color(base), new THREE.Color(top), new THREE.Color()]
  return (_x, _y, _z, ny) => out.copy(a).lerp(b, THREE.MathUtils.smoothstep(ny, from, to))
}
const rising = (low: number, high: number, height: number): Paint => {
  const [a, b, out] = [new THREE.Color(low), new THREE.Color(high), new THREE.Color()]
  return (_x, y) => out.copy(a).lerp(b, Math.min(1, Math.max(0, y / height)))
}

const cone = (r: number, h: number, y: number, seed: number) => {
  const g = new THREE.ConeGeometry(r, h, 13, 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i))
    const k = p.getY(i) < 0 ? 1 + (hash(Math.round(a * 9), seed) - 0.5) * 0.5 : 1
    p.setXYZ(i, p.getX(i) * k, p.getY(i) + y + h / 2 - (1 - k) * 0.5, p.getZ(i) * k)
  }
  g.computeVertexNormals()
  return g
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
const clump = (n: number, h: number, w: number, lean: number, low: number, high: number, seed: number): PropShape => ({
  solid: join(Array.from({ length: n }, (_, i): [THREE.BufferGeometry, Paint] => {
    const k = 0.6 + hash(i, seed) * 0.6
    return [blade(h * k, w, (i / n) * 6.283 + hash(i, seed + 1), lean * (0.4 + hash(i, seed + 2))), rising(low, high, h)]
  })),
})
/** Egri shox: bir nechta ingichkalashib boruvchi bo'lak. */
function limb(from: V3, dir: V3, length: number, r: number, parts: number, seed: number, color: number): [THREE.BufferGeometry, Paint][] {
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

const stone = (base: number, top: number, seed: number): PropShape => ({
  solid: join([[lump(0.62, 1, 0.5, [1.25, 0.8, 1], [0, 0.22, 0], seed), topped(base, top)], [lump(0.34, 1, 0.5, [1.2, 0.8, 1], [0.66, 0.08, 0.3], seed + 4), topped(base, top)]]), shade: 0.95,
})
const pineTree = (needles: number, tip: number, snow?: number): PropShape => {
  const paint = (): Paint => (snow === undefined ? topped(needles, tip, 0.2, 0.75) : topped(needles, snow, 0.3, 0.52))
  return { solid: join([[pole(0.17, 0.12, 1.1), 0x4b3524], ...[[1.45, 1.5, 0.7], [1.24, 1.45, 1.4], [1.02, 1.4, 2.1], [0.78, 1.35, 2.8], [0.52, 1.5, 3.45]].map(([r, h, y], i): [THREE.BufferGeometry, Paint] => [cone(r, h, y, i + 1), paint()])]), shade: 1.5 }
}

/** Bezaklar: bitta tur — bitta geometriya, shuning uchun yuzlab daraxt ham bir necha chaqiruvda chiziladi. */
export const PROPS: Record<Prop, () => PropShape> = {
  broadleaf: () => {
    const leaves: [THREE.BufferGeometry, Paint][] = [[0, 2.8, 0, 1.25], [0.95, 2.35, 0.35, 0.88], [-0.95, 2.45, -0.15, 0.85], [0.35, 3.55, -0.2, 0.8], [-0.45, 2.15, 0.55, 0.7], [0.4, 2.0, -0.6, 0.7]]
      .map(([x, y, z, r], i) => [lump(r, 3, 0.34, [1, 0.88, 1], [x, y, z], i + 1, true), topped(0x2f4f22, 0x86a04a, -0.7, 0.95)])
    return { solid: join([[pole(0.2, 0.13, 1.9), 0x5a4029], ...leaves]), shade: 1.9 }
  },
  pine: () => pineTree(0x27502c, 0x5c8c46),
  snowPine: () => pineTree(0x1c3040, 0, 0xb9cbe6),
  bush: () => ({ solid: join([[lump(0.6, 2, 0.5, [1.2, 0.75, 1], [0, 0.28, 0], 5, true), topped(0x2f4f22, 0x7f9a48, -0.5, 0.95)], [lump(0.42, 2, 0.5, [1.2, 0.8, 1], [0.6, 0.2, 0.15], 6, true), topped(0x2f4f22, 0x748f42, -0.5, 0.95)]]), shade: 0.9 }),
  rock: () => stone(0x6b6f70, 0xa3a7a2, 11),
  redRock: () => stone(0x7c3b25, 0xcb8057, 12),
  snowRock: () => stone(0x3b475b, 0xc2d2ea, 13),
  tuft: () => clump(7, 0.42, 0.03, 0.2, 0x4a6a2c, 0x9aae5c, 3),
  flower: () => {
    const { solid } = clump(9, 0.34, 0.016, 0.24, 0x4a6a2c, 0x7f9a48, 8)
    const buds: [THREE.BufferGeometry, Paint][] = Array.from({ length: 6 }, (_, i) => {
      const a = i * 1.1
      return [lump(0.045, 0, 0, [1, 0.7, 1], [Math.cos(a) * (0.1 + hash(i, 3) * 0.2), 0.2 + hash(i, 4) * 0.16, Math.sin(a) * (0.1 + hash(i, 5) * 0.2)], i), [0xf2ead2, 0xe8b93c, 0xd9534f][i % 3]]
    })
    const heads = join(buds)
    const out = join([[solid, 0x5f8038], [heads, (x) => tint.set(x > 0.05 ? 0xf2ead2 : x > -0.1 ? 0xe8b93c : 0xd9534f)]])
    return { solid: out }
  },
  reed: () => clump(8, 1.15, 0.028, 0.3, 0x24331c, 0x7c8a4c, 4),
  fence: () => ({ solid: join([[box(0.1, 1.05, 0.1, -2, 0.42), 0x8a6a48], [box(4.06, 0.1, 0.05, 0, 0.78), 0x9c7a55], [box(4.06, 0.1, 0.05, 0, 0.44), 0x94734f]]), along: true }),
  saxaul: () => {
    const parts: [THREE.BufferGeometry, Paint][] = limb([0, 0, 0], [0.2, 1, 0.1], 1.0, 0.1, 3, 5, 0x6d5140)
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9
      parts.push(...limb([Math.cos(a) * 0.05, 0.3 + i * 0.09, Math.sin(a) * 0.05], [Math.cos(a), 0.75, Math.sin(a)], 0.95, 0.045, 3, i * 3 + 1, 0x7a5c47))
      parts.push([lump(0.3, 1, 0.7, [1.2, 0.6, 1.2], [Math.cos(a) * 0.62, 0.95 + i * 0.07, Math.sin(a) * 0.62], i), topped(0x6d7442, 0xa3a566, -0.4, 0.9)])
    }
    return { solid: join(parts), shade: 1.0 }
  },
  snowPole: () => ({
    solid: join([[pole(0.045, 0.045, 1.0, 0, 0, 0, 8), 0x20262f], [pole(0.047, 0.047, 0.42, 0, 1.0, 0, 8), 0xe2571c], [pole(0.045, 0.045, 0.4, 0, 1.42, 0, 8), 0x20262f], [box(0.16, 0.05, 0.16, 0, 1.96), 0xc2d2ea]]),
    glow: join([[pole(0.055, 0.055, 0.12, 0, 1.82, 0, 8), 0xffb066]]),
  }),
  deadTree: () => {
    const parts = limb([0, -0.4, 0], [0.06, 1, 0], 11, 0.34, 7, 21, 0x1d1a15)
    for (let i = 0; i < 6; i++) parts.push(...limb([0.1, 2.6 + i * 1.15, 0], [Math.cos(i * 2.2), 0.55, Math.sin(i * 2.2)], 2.6 - i * 0.22, 0.11, 4, i * 5 + 40, 0x1f1b16))
    return { solid: join(parts) }
  },
  lantern: () => ({
    solid: join([[pole(0.06, 0.05, 1.9), 0x3b2918], [box(0.5, 0.05, 0.05, 0.2, 1.86), 0x3b2918], [box(0.24, 0.04, 0.24, 0.4, 1.76), 0x1b140d], [box(0.24, 0.04, 0.24, 0.4, 1.42), 0x1b140d]]),
    glow: join([[box(0.17, 0.3, 0.17, 0.4, 1.59), 0xffa83c]]),
  }),
  streetLamp: () => ({
    solid: join([[pole(0.1, 0.06, 6.2, 0, 0, 0, 8), 0x23272c], [box(0.08, 0.08, 2.2, 0, 6.2, 1.05), 0x23272c], [box(0.24, 0.1, 0.6, 0, 6.2, 2.2), 0x2b3036]]),
    glow: join([[box(0.18, 0.03, 0.5, 0, 6.13, 2.2), 0xffb45e]]),
  }),
  pipe: () => {
    const tube = (r: number, y: number, z: number) => new THREE.CylinderGeometry(r, r, 6.04, 12, 1, true).rotateZ(Math.PI / 2).translate(0, y, z)
    return {
      solid: join([[tube(0.3, 0.95, 0), 0x6e7277], [tube(0.17, 1.0, 0.52), 0x8b3a22], [tube(0.12, 1.52, -0.1), 0x9a8b3a], [box(0.12, 1.4, 0.12, -2.4, 0.4, -0.35), 0x2b2e33], [box(0.12, 1.4, 0.12, -2.4, 0.4, 0.75), 0x2b2e33], [box(0.14, 0.12, 1.3, -2.4, 0.62, 0.2), 0x2b2e33],
        [new THREE.CylinderGeometry(0.37, 0.37, 0.1, 12).rotateZ(Math.PI / 2).translate(1.2, 0.95, 0), 0x84888d]]), along: true,
    }
  },
  tank: () => ({
    solid: join([[new THREE.CylinderGeometry(4.2, 4.2, 6.4, 28, 1, true).translate(0, 2.6, 0), 0x4a4d50], [new THREE.CylinderGeometry(0.6, 4.25, 0.9, 28, 1).translate(0, 6.2, 0), 0x3b3e42], [new THREE.CylinderGeometry(4.25, 4.25, 0.5, 28, 1, true).translate(0, 4.4, 0), 0x8b3a22]]),
    glow: join([[box(0.2, 0.2, 0.2, 0, 6.8), 0xff3a20], [box(0.1, 0.1, 0.1, 2.9, 5.3, 3.05), 0xffc070]]),
  }),
  container: () => {
    const ribs: [THREE.BufferGeometry, Paint][] = Array.from({ length: 15 }, (_, i) => [box(0.12, 2.3, 0.06, -2.8 + i * 0.4, 1.05, 1.22), 0x2f5468])
    return { solid: join([[box(6, 2.5, 2.4, 0, 1.05), 0x27475a], ...ribs, [box(6.04, 0.12, 2.5, 0, 2.3), 0x1c3442]]) }
  },
  flag: () => {
    const cloth = new THREE.PlaneGeometry(0.9, 0.42, 6, 1).translate(0.47, 2.2, 0)
    const p = cloth.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6) * 0.07 * p.getX(i))
    cloth.computeVertexNormals()
    return { solid: join([[pole(0.03, 0.022, 2.5, 0, 0, 0, 6), 0x3b3340], [cloth, 0xd8432a]]), shade: 0.25 }
  },
  saltHeap: () => ({ solid: join([[lump(0.8, 2, 0.16, [1.2, 0.72, 1.1], [0, 0.02, 0], 31), topped(0xb7a5ab, 0xf6ebe6, -0.1, 0.8)]]), shade: 1.0 }),
}
