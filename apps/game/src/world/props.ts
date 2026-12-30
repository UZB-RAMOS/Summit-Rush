import * as THREE from 'three'
import { CITY } from './city.ts'
import { crown, fir, poplar, shrub, type Leaves } from './foliage.ts'
import { hash } from './noise.ts'
import { box, clump, join, limb, lump, pole, stone, tint, topped, type Paint, type PropShape } from './shapes.ts'
import type { Prop } from './theme.ts'

export type { PropShape } from './shapes.ts'

const PLANE: Leaves = { low: 0x34522a, high: 0x82964a, bark: 0x4d3d2d }
const POPLAR: Leaves = { low: 0x38562c, high: 0x8c9d50, bark: 0x776d5c }
const PINE: Leaves = { low: 0x254230, high: 0x587a45, bark: 0x46321f }
const NIGHT: Leaves = { low: 0x15222c, high: 0x3a5560, bark: 0x2a2320 }
const BUSH: Leaves = { low: 0x34522a, high: 0x7c8f47, bark: 0x4d3d2d }

/** Bezaklar: bitta tur — bitta geometriya, shuning uchun yuzlab daraxt ham bir necha chaqiruvda chiziladi. */
export const PROPS: Record<Prop, (rich?: boolean) => PropShape> = {
  ...CITY,
  broadleaf: (rich) => ({ solid: crown(3, 7.4, 6.6, PLANE, rich ? 2.2 : 0.6), far: crown(3, 7.4, 6.6, PLANE, 0.28), leafy: true, shade: 2.9 }),
  poplar: (rich) => ({ solid: poplar(9, 11.5, POPLAR, rich ? 2 : 0.6), far: poplar(9, 11.5, POPLAR, 0.28), leafy: true, shade: 1.5 }),
  pine: () => ({ solid: fir(4, 9, 4.6, PINE), far: fir(4, 9, 4.6, PINE, undefined, true), leafy: true, shade: 2.2 }),
  snowPine: () => ({ solid: fir(6, 8.4, 4.3, NIGHT, 0xb9cbe6), far: fir(6, 8.4, 4.3, NIGHT, 0xb9cbe6, true), leafy: true, shade: 2.0 }),
  bush: (rich) => ({ solid: shrub(5, BUSH, rich ? 2 : 0.7), far: shrub(5, BUSH, 0.3), leafy: true, shade: 0.9 }),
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
    return { solid: out, far: clump(7, 0.34, 0.03, 0.24, 0x4a6a2c, 0x9aa45c, 8).solid }
  },
  reed: () => clump(8, 1.15, 0.028, 0.3, 0x24331c, 0x7c8a4c, 4),
  /** Trassa chetidagi po'lat to'siq: ikki bukilgan tasma, ustunchalar va qaytargich. */
  rail: () => ({
    solid: join([[box(4.02, 0.15, 0.03, 0, 0.6), 0xaeb4b8], [box(4.02, 0.05, 0.065, 0, 0.53, -0.02), 0x8b9196], [box(4.02, 0.15, 0.03, 0, 0.42), 0xa2a8ac], ...[-1, 1].map((x): [THREE.BufferGeometry, Paint] => [box(0.09, 0.86, 0.07, x, 0.12, -0.07), 0x72787d])]),
    glow: join([[box(0.03, 0.05, 0.03, 0, 0.51, 0.03), 0xff9a3c]]), halo: 0, along: true, shade: [2.4, 0.4],
  }),
  fence: () => ({ solid: join([[box(0.1, 1.05, 0.1, -2, 0.42), 0x8a6a48], [box(4.06, 0.1, 0.05, 0, 0.78), 0x9c7a55], [box(4.06, 0.1, 0.05, 0, 0.44), 0x94734f]]), along: true, shade: [2.5, 0.42] }),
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
    glow: join([[pole(0.055, 0.055, 0.12, 0, 1.82, 0, 8), 0xffb066]]), shade: 0.3,
  }),
  deadTree: () => {
    const parts = limb([0, -0.4, 0], [0.06, 1, 0], 11, 0.34, 7, 21, 0x1d1a15)
    for (let i = 0; i < 6; i++) parts.push(...limb([0.1, 2.6 + i * 1.15, 0], [Math.cos(i * 2.2), 0.55, Math.sin(i * 2.2)], 2.6 - i * 0.22, 0.11, 4, i * 5 + 40, 0x1f1b16))
    return { solid: join(parts), shade: 1.3 }
  },
  lantern: () => ({
    solid: join([[pole(0.06, 0.05, 1.9), 0x3b2918], [box(0.5, 0.05, 0.05, 0.2, 1.86), 0x3b2918], [box(0.24, 0.04, 0.24, 0.4, 1.76), 0x1b140d], [box(0.24, 0.04, 0.24, 0.4, 1.42), 0x1b140d]]),
    glow: join([[box(0.17, 0.3, 0.17, 0.4, 1.59), 0xffa83c]]), shade: 0.32,
  }),
  streetLamp: () => ({
    solid: join([[pole(0.1, 0.06, 6.2, 0, 0, 0, 8), 0x23272c], [box(0.08, 0.08, 2.2, 0, 6.2, 1.05), 0x23272c], [box(0.24, 0.1, 0.6, 0, 6.2, 2.2), 0x2b3036]]),
    glow: join([[box(0.18, 0.03, 0.5, 0, 6.13, 2.2), 0xffb45e]]),
  }),
  pipe: () => {
    const tube = (r: number, y: number, z: number) => new THREE.CylinderGeometry(r, r, 6.04, 12, 1, true).rotateZ(Math.PI / 2).translate(0, y, z)
    return {
      solid: join([[tube(0.3, 0.95, 0), 0x6e7277], [tube(0.17, 1.0, 0.52), 0x8b3a22], [tube(0.12, 1.52, -0.1), 0x9a8b3a], [box(0.12, 1.4, 0.12, -2.4, 0.4, -0.35), 0x2b2e33], [box(0.12, 1.4, 0.12, -2.4, 0.4, 0.75), 0x2b2e33], [box(0.14, 0.12, 1.3, -2.4, 0.62, 0.2), 0x2b2e33],
        [new THREE.CylinderGeometry(0.37, 0.37, 0.1, 12).rotateZ(Math.PI / 2).translate(1.2, 0.95, 0), 0x84888d]]), along: true, shade: [3.7, 1.1],
    }
  },
  tank: () => ({
    solid: join([[new THREE.CylinderGeometry(4.2, 4.2, 6.4, 28, 1, true).translate(0, 2.6, 0), 0x4a4d50], [new THREE.CylinderGeometry(0.6, 4.25, 0.9, 28, 1).translate(0, 6.2, 0), 0x3b3e42], [new THREE.CylinderGeometry(4.25, 4.25, 0.5, 28, 1, true).translate(0, 4.4, 0), 0x8b3a22]]),
    glow: join([[box(0.2, 0.2, 0.2, 0, 6.8), 0xff3a20], [box(0.1, 0.1, 0.1, 2.9, 5.3, 3.05), 0xffc070]]), shade: 5.6,
  }),
  container: () => {
    const ribs: [THREE.BufferGeometry, Paint][] = Array.from({ length: 15 }, (_, i) => [box(0.12, 2.3, 0.06, -2.8 + i * 0.4, 1.05, 1.22), 0x2f5468])
    return { solid: join([[box(6, 2.5, 2.4, 0, 1.05), 0x27475a], ...ribs, [box(6.04, 0.12, 2.5, 0, 2.3), 0x1c3442]]), shade: 3.9 }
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
