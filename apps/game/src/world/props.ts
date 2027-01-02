import { built, type Built } from './blender.ts'
import * as THREE from 'three'
import { CITY } from './city.ts'
import { bayou, crown, fir, poplar, shrub, type Leaves } from './foliage.ts'
import { hash } from './noise.ts'
import { box, clump, join, limb, lump, pole, stone, tint, topped, type Paint, type PropShape } from './shapes.ts'
import type { Prop } from './theme.ts'

export type { PropShape } from './shapes.ts'

const PLANE: Leaves = { low: 0x34522a, high: 0x82964a, bark: 0x4d3d2d }
/** Gullagan o'rik. */
const BLOSSOM: Leaves = { low: 0xe6a9b4, high: 0xfff2f0, bark: 0x4a382c }
const POPLAR: Leaves = { low: 0x38562c, high: 0x8c9d50, bark: 0x776d5c }
const MARSH: Leaves = { low: 0x1f3a26, high: 0x5f7d42, bark: 0x4a4036 }
const PINE: Leaves = { low: 0x254230, high: 0x587a45, bark: 0x46321f }
const NIGHT: Leaves = { low: 0x15222c, high: 0x3a5560, bark: 0x2a2320 }
const BUSH: Leaves = { low: 0x34522a, high: 0x7c8f47, bark: 0x4d3d2d }

/** Blender modeli bo'lsa — o'sha, kod chizgan shakl «Yengil» grafikaga qoladi (`far` — uzoqda ham). Model kelmasa hammasi eskicha. */
const real = (name: Built, old: PropShape, far = false): PropShape => {
  const solid = built(name)
  if (!solid) return old
  // Eski shaklning yengil nusxasi bo'lsa, uzoqqa va «Yengil»ga o'sha yetadi.
  if (old.far) old.solid.dispose()
  const light = old.far ?? old.solid
  return { ...old, solid, smooth: true, ...(far ? { far: light } : { plain: light }) }
}

/** Bezaklar: bitta tur — bitta geometriya, shuning uchun yuzlab daraxt ham bir necha chaqiruvda chiziladi. */
export const PROPS: Record<Prop, (rich?: boolean) => PropShape> = {
  ...CITY,
  blossom: (rich) => ({ solid: crown(5, 5.2, 5.4, BLOSSOM, rich ? 1.6 : 0.6), far: crown(5, 5.2, 5.4, BLOSSOM, 0.28), leafy: true, shade: 2.4 }),
  broadleaf: (rich) => ({ solid: crown(3, 7.4, 6.6, PLANE, rich ? 2.2 : 0.6), far: crown(3, 7.4, 6.6, PLANE, 0.28), leafy: true, shade: 2.9 }),
  poplar: (rich) => ({ solid: poplar(9, 11.5, POPLAR, rich ? 2 : 0.6), far: poplar(9, 11.5, POPLAR, 0.28), leafy: true, shade: 1.5 }),
  pine: () => ({ solid: fir(4, 9, 4.6, PINE), far: fir(4, 9, 4.6, PINE, undefined, true), leafy: true, shade: 2.2 }),
  snowPine: () => ({ solid: fir(6, 8.4, 4.3, NIGHT, 0xb9cbe6), far: fir(6, 8.4, 4.3, NIGHT, 0xb9cbe6, true), leafy: true, shade: 2.0 }),
  bush: (rich) => ({ solid: shrub(5, BUSH, rich ? 2 : 0.7), far: shrub(5, BUSH, 0.3), leafy: true, shade: 0.9 }),
  rock: () => real('xarsang', stone(0x6b6f70, 0xa3a7a2, 11), true),
  /** Soy bo'yidagi mayda tosh: yuzlab turadi, shuning uchun yengil. */
  pebble: () => ({ solid: stone(0x7d7f7c, 0xb9b7ae, 17).far! }),
  redRock: () => real('palax', stone(0x7c3b25, 0xcb8057, 12), true),
  snowRock: () => real('muzqoya', stone(0x3b475b, 0xc2d2ea, 13), true),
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
  rail: () => real('otboynik', {
    solid: join([[box(4.02, 0.15, 0.03, 0, 0.6), 0xaeb4b8], [box(4.02, 0.05, 0.065, 0, 0.53, -0.02), 0x8b9196], [box(4.02, 0.15, 0.03, 0, 0.42), 0xa2a8ac], ...[-1, 1].map((x): [THREE.BufferGeometry, Paint] => [box(0.09, 0.86, 0.07, x, 0.12, -0.07), 0x72787d])]),
    glow: join([[box(0.03, 0.05, 0.03, 0, 0.51, 0.03), 0xff9a3c]]), halo: 0, along: true, shade: [2.4, 0.4],
  }, true),
  fence: () => real('panjara', { solid: join([[box(0.1, 1.05, 0.1, -2, 0.42), 0x8a6a48], [box(4.06, 0.1, 0.05, 0, 0.78), 0x9c7a55], [box(4.06, 0.1, 0.05, 0, 0.44), 0x94734f]]), along: true, shade: [2.5, 0.42] }, true),
  saxaul: () => {
    const parts: [THREE.BufferGeometry, Paint][] = limb([0, 0, 0], [0.2, 1, 0.1], 1.0, 0.1, 3, 5, 0x6d5140)
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9
      parts.push(...limb([Math.cos(a) * 0.05, 0.3 + i * 0.09, Math.sin(a) * 0.05], [Math.cos(a), 0.75, Math.sin(a)], 0.95, 0.045, 3, i * 3 + 1, 0x7a5c47))
      parts.push([lump(0.3, 1, 0.7, [1.2, 0.6, 1.2], [Math.cos(a) * 0.62, 0.95 + i * 0.07, Math.sin(a) * 0.62], i), topped(0x555c38, 0x85875a, -0.4, 0.9)])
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
    return real('quvur', {
      solid: join([[tube(0.3, 0.95, 0), 0x5f6467], [tube(0.17, 1.0, 0.52), 0x6b3826], [tube(0.12, 1.52, -0.1), 0x7c7038], [box(0.12, 1.4, 0.12, -2.4, 0.4, -0.35), 0x2b2e33], [box(0.12, 1.4, 0.12, -2.4, 0.4, 0.75), 0x2b2e33], [box(0.14, 0.12, 1.3, -2.4, 0.62, 0.2), 0x2b2e33],
        [new THREE.CylinderGeometry(0.37, 0.37, 0.1, 12).rotateZ(Math.PI / 2).translate(1.2, 0.95, 0), 0x84888d]]), along: true, shade: [3.7, 1.1],
    }, true)
  },
  tank: () => ({
    solid: join([[new THREE.CylinderGeometry(4.2, 4.2, 6.4, 28, 1, true).translate(0, 2.6, 0), 0x4a4d50], [new THREE.CylinderGeometry(0.6, 4.25, 0.9, 28, 1).translate(0, 6.2, 0), 0x3b3e42], [new THREE.CylinderGeometry(4.25, 4.25, 0.5, 28, 1, true).translate(0, 4.4, 0), 0x8b3a22]]),
    glow: join([[box(0.2, 0.2, 0.2, 0, 6.8), 0xff3a20], [box(0.1, 0.1, 0.1, 2.9, 5.3, 3.05), 0xffc070]]), shade: 5.6,
  }),
  container: () => {
    const ribs: [THREE.BufferGeometry, Paint][] = Array.from({ length: 15 }, (_, i) => [box(0.12, 2.3, 0.06, -2.8 + i * 0.4, 1.05, 1.22), 0x2f5468])
    const model = built('konteyner', 'mat', 0x3f7391)
    const old = join([[box(6, 2.5, 2.4, 0, 1.05), 0x27475a], ...ribs, [box(6.04, 0.12, 2.5, 0, 2.3), 0x1c3442]])
    return model ? { solid: model, far: old, smooth: true, shade: 3.9 } : { solid: old, shade: 3.9 }
  },
  flag: () => {
    const cloth = new THREE.PlaneGeometry(0.9, 0.42, 6, 1).translate(0.47, 2.2, 0)
    const p = cloth.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6) * 0.07 * p.getX(i))
    cloth.computeVertexNormals()
    return { solid: join([[pole(0.03, 0.022, 2.5, 0, 0, 0, 6), 0x3b3340], [cloth, 0xd8432a]]), shade: 0.25 }
  },
  /** Yangi yil archasi: katta archa, rangli chiroqlari bilan. */
  litPine: () => ({
    solid: fir(9, 9.4, 5, NIGHT, 0xb9cbe6), leafy: true, shade: 2.3, halo: 0xffcf90,
    glow: join(Array.from({ length: 64 }, (_, i): [THREE.BufferGeometry, Paint] => {
      const [up, a] = [i / 63, i * 0.62]
      const r = 2.35 * (1 - up) ** 0.92 + 0.08
      return [new THREE.OctahedronGeometry(i === 63 ? 0.26 : 0.115).translate(Math.cos(a) * r, 1.35 + up * 7.95, Math.sin(a) * r), i === 63 ? 0xffe2a0 : [0xffc26a, 0xff4a3a, 0xffc26a, 0x4ac07a, 0xffc26a, 0x4aa8ff][i % 6]]
    })),
  }),
  snowman: () => real('qorbobo', {
    solid: join([[lump(0.46, 2, 0.05, [1, 0.92, 1], [0, 0.36, 0], 71), topped(0x8fa0bf, 0xdfe8f5, -0.6, 0.5)], [lump(0.33, 2, 0.05, [1, 0.95, 1], [0, 0.98, 0], 72), topped(0x95a6c4, 0xdfe8f5, -0.6, 0.5)], [lump(0.23, 2, 0.04, [1, 1, 1], [0, 1.44, 0], 73), topped(0x9aabc8, 0xe4ecf7, -0.6, 0.5)],
      [new THREE.ConeGeometry(0.035, 0.26, 6).rotateX(Math.PI / 2).translate(0, 1.44, 0.32), 0xc9682a], [new THREE.TorusGeometry(0.235, 0.05, 6, 14).rotateX(Math.PI / 2).translate(0, 1.25, 0), 0xa83328], [box(0.1, 0.4, 0.04, 0.12, 1.05, 0.31), 0xa83328],
      [new THREE.CylinderGeometry(0.17, 0.19, 0.26, 12).translate(0, 1.72, 0), 0x2a2e38], [new THREE.CylinderGeometry(0.29, 0.29, 0.03, 14).translate(0, 1.6, 0), 0x2a2e38],
      ...[-0.08, 0.08].map((x): [THREE.BufferGeometry, Paint] => [box(0.035, 0.035, 0.03, x, 1.5, 0.215), 0x15171c]), ...[-1, 1].flatMap((e) => limb([e * 0.28, 1.02, 0], [e, 0.45, 0.1], 0.62, 0.022, 2, 5 + e, 0x4a3828))]), shade: 0.5,
  }),
  bayou: () => ({ solid: bayou(7, 14, MARSH, 0x66765a, 0.7), far: bayou(7, 14, MARSH, 0x66765a, 0.3), leafy: true, shade: 3.2 }),
  /** Oq qarqara: sayoz suvda bir oyoqlab turadi. */
  heron: () => real('qarqara', {
    solid: join([[lump(0.17, 2, 0.05, [1.75, 1, 0.85], [0, 0.72, 0], 61), topped(0xaeb6b4, 0xf0f2ee, -0.2, 0.6)], [lump(0.1, 1, 0, [2.4, 0.5, 0.7], [-0.32, 0.67, 0], 62), 0xc9cfcc],
      ...([[[0.24, 0.8, 0], [0.4, 1, 0]], [[0.4, 1, 0], [0.33, 1.2, 0]], [[0.33, 1.2, 0], [0.42, 1.34, 0]]] as const).map(([a, b]): [THREE.BufferGeometry, Paint] => {
        const way = new THREE.Vector3(b[0] - a[0], b[1] - a[1], 0)
        return [new THREE.CylinderGeometry(0.034, 0.045, way.length() * 1.15, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0), 0xe9ece8]
      }),
      [lump(0.06, 1, 0, [1.4, 0.9, 0.8], [0.45, 1.36, 0], 63), 0xf0f2ee], [new THREE.ConeGeometry(0.018, 0.24, 5).rotateZ(-Math.PI / 2 - 0.12).translate(0.64, 1.345, 0), 0xd9a23a],
      [pole(0.013, 0.013, 0.66, 0.02, 0, 0.04), 0x2d2a26], [pole(0.013, 0.013, 0.66, -0.02, 0, -0.05), 0x2d2a26]]), shade: 0.3,
  }),
  /** Qizil ustun qoya: gorizontal qatlamlari yemirilgan. */
  spire: () => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 18, 34, false).translate(0, 0.5, 0)
    const p = g.attributes.position
    const bands = [0x8a4230, 0xb5623f, 0xa8553a, 0xc87a50, 0x9c4d35, 0xd0905f, 0xad5a3b]
    const wobble = (a: number, y: number) => 0.5 + 0.25 * Math.sin(a * 2 + y * 1.7) + 0.16 * Math.sin(a * 5 - y * 2.3) + 0.09 * Math.sin(a * 9 + y * 5)
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i) * 13, p.getZ(i)]
      const [a, flat] = [Math.atan2(z, x), Math.min(1, Math.hypot(x, z))]
      const layer = Math.floor(y / 0.72)
      const r = (1.35 + 1.9 * Math.exp(-y * 0.42) + 0.62 * hash(layer, 91) + (y > 10.6 ? 0.55 : 0)) * (0.74 + 0.5 * wobble(a, y)) * flat
      p.setXYZ(i, Math.cos(a) * r, y - 0.8, Math.sin(a) * r * 0.86)
    }
    g.computeVertexNormals()
    return real('ustun', { solid: join([[g, (x, y, z) => tint.set(bands[(Math.floor((y + 0.8 + 0.2 * Math.sin(x * 2 + z)) / 0.72) + 70) % 7]).multiplyScalar(0.86 + 0.16 * Math.sin(x * 3.1 + y * 1.3) * Math.sin(z * 2.7 - y * 0.8))]]), shade: 2.6 })
  },
  /** Ikki o'rkachli tuya: ustida gilam va yuk. */
  camel: () => real('tuya', {
    solid: join([[lump(0.62, 2, 0.06, [1.55, 0.85, 0.8], [0, 1.5, 0], 81), topped(0x8a6540, 0xc19a68, -0.3, 0.8)], ...[-0.42, 0.42].map((x, i): [THREE.BufferGeometry, Paint] => [lump(0.3, 2, 0.08, [0.95, 1.25, 0.8], [x, 2.05, 0], 82 + i), topped(0x7a5636, 0xb38a5a, -0.2, 0.8)]),
      ...([[[0.85, 1.55, 0], [1.28, 1.62, 0], 0.2], [[1.28, 1.62, 0], [1.5, 2.1, 0], 0.16], [[1.5, 2.1, 0], [1.52, 2.5, 0], 0.13]] as const).map(([a, c, r]): [THREE.BufferGeometry, Paint] => {
        const way = new THREE.Vector3(c[0] - a[0], c[1] - a[1], 0)
        return [new THREE.CylinderGeometry(r * 0.85, r, way.length() * 1.25, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 0), 0xa67d4e]
      }),
      [lump(0.17, 1, 0, [1.7, 0.85, 0.8], [1.7, 2.55, 0], 85), 0xb0885a], [box(0.05, 0.12, 0.22, 1.54, 2.72), 0x8a6540],
      ...[[-0.6, -0.26], [-0.66, 0.26], [0.62, -0.26], [0.54, 0.26]].flatMap(([x, z]): [THREE.BufferGeometry, Paint][] => [[pole(0.07, 0.12, 1.35, x, 0, z), 0x9a7046], [box(0.2, 0.08, 0.16, x + 0.03, 0.03, z), 0x5a4028]]),
      [box(0.62, 0.66, 1.12, 0, 1.68), 0x8f2f28], [box(0.64, 0.1, 1.14, 0, 1.45), 0xe0b456], ...[-0.62, 0.62].map((z): [THREE.BufferGeometry, Paint] => [box(0.55, 0.42, 0.24, 0, 1.6, z), 0x5a6a4a]), [pole(0.015, 0.015, 0.7, -1, 1, 0), 0x6a4a2c]]), shade: [1.35, 0.6],
  }),
  /** Pushti g'oz (flamingo): uzun oyoqli, bo'yni egilgan. */
  flamingo: () => real('flamingo', {
    solid: join([[lump(0.2, 2, 0.05, [1.6, 1, 0.9], [0, 1.12, 0], 64), topped(0xd9788a, 0xf6b4bd, -0.2, 0.6)], [lump(0.1, 1, 0, [2.2, 0.6, 0.8], [-0.3, 1.08, 0], 65), 0xc95670],
      ...([[0.26, 1.2], [0.44, 1.32], [0.5, 1.52], [0.38, 1.7], [0.42, 1.86], [0.54, 1.86]] as const).flatMap(([x, y], i, all): [THREE.BufferGeometry, Paint][] => {
        if (!i) return []
        const way = new THREE.Vector3(x - all[i - 1][0], y - all[i - 1][1], 0)
        return [[new THREE.CylinderGeometry(0.035, 0.04, way.length() * 1.2, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate((x + all[i - 1][0]) / 2, (y + all[i - 1][1]) / 2, 0), 0xf2a3b0]]
      }),
      [new THREE.ConeGeometry(0.032, 0.16, 6).rotateZ(-2.2).translate(0.63, 1.8, 0), 0x2c2428], [pole(0.014, 0.014, 1.05, 0.03, 0, 0.05), 0xd8697f], [pole(0.014, 0.014, 1.05, -0.03, 0, -0.05), 0xd8697f]]), shade: 0.32,
  }),
  /** Yig'ib qo'yilgan tuz uyumi: silliq konus. */
  saltCone: () => real('tuzuyum', { solid: join([[new THREE.LatheGeometry([[1.5, -0.1], [1.32, 0.06], [0.72, 0.72], [0.2, 1.22], [0, 1.32]].map(([a, b]) => new THREE.Vector2(a, b)), 18), topped(0xbfb0b6, 0xf7efec, 0.2, 0.75)]]), shade: 1.5 }, true),
  /** G'aram: tashqarisi somon rang, etagi soyada. */
  haystack: () => real('garam', { solid: join([[lump(1, 3, 0.1, [1.55, 1.15, 1.55], [0, 0.72, 0], 41), topped(0x7a5f2c, 0xd9b767, 0, 1.6)], [lump(0.62, 2, 0.12, [1.1, 1.05, 1.1], [0.04, 1.5, 0], 43), topped(0xa88943, 0xe3c67a, 1.2, 2.1)], [pole(0.035, 0.03, 0.8, 0.03, 1.9), 0x5b4630]]), shade: 1.9 }),
  /** Asalari uyalari: uchta rangli quti, oyoqchada turadi. */
  hive: () => real('uyalar', {
    solid: join([-1.05, 0, 1.05].flatMap((x, i): [THREE.BufferGeometry, Paint][] => {
      const y = 0.32 + (i % 2) * 0.05
      return [[box(0.62, 0.5, 0.56, x, y + 0.25), [0x3f78a8, 0xd8ab3c, 0xd9d6cb][i]], [box(0.64, 0.04, 0.58, x, y + 0.27), 0x8b7a5c], [box(0.74, 0.07, 0.68, x, y + 0.54), 0x9aa1a4], [box(0.4, 0.03, 0.12, x, y + 0.05, 0.33), 0x2a2118], ...[-0.24, 0.24].map((d): [THREE.BufferGeometry, Paint] => [box(0.06, y + 0.1, 0.5, x + d, y / 2 - 0.05), 0x5b4630])]
    })), shade: [1.6, 0.6],
  }),
  /** O'tlab yurgan qo'y: boshi yerda. */
  sheep: () => real('qoy', {
    solid: join([[lump(0.36, 2, 0.16, [1.45, 0.95, 0.88], [0, 0.66, 0], 51), topped(0x8f8674, 0xe9e2d2, 0.35, 0.95)], [lump(0.17, 1, 0.12, [0.9, 1, 0.8], [0.5, 0.56, 0], 52), 0xcfc6b2],
      [lump(0.12, 1, 0, [1, 1.5, 0.8], [0.62, 0.34, 0], 53), 0x2d251f], [box(0.05, 0.05, 0.3, 0.56, 0.47), 0x2d251f],
      ...[[-0.28, -0.14], [-0.28, 0.14], [0.26, -0.14], [0.26, 0.14]].map(([x, z]): [THREE.BufferGeometry, Paint] => [pole(0.04, 0.045, 0.46, x, 0, z), 0x2d251f])]), shade: [0.75, 0.42],
  }),
  saltHeap: () => ({ solid: join([[lump(0.8, 2, 0.16, [1.2, 0.72, 1.1], [0, 0.02, 0], 31), topped(0xb7a5ab, 0xf6ebe6, -0.1, 0.8)]]), shade: 1.0 }),
}
