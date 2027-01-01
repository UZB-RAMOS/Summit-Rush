import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { built } from './blender.ts'
import * as THREE from 'three'
import { crown, poplar } from './foliage.ts'
import { hash } from './noise.ts'
import { box, join, lump, pole, type Paint, type PropShape } from './shapes.ts'
import type { Prop } from './theme.ts'

/** Samarqand va tungi shahar bezaklari. Belgilar o'zimizniki: hech qaysi haqiqiy do'kon yoki tashkilot nomi yo'q. */
type Parts = [THREE.BufferGeometry, Paint][]
type P2 = [number, number]

const CLAY = 0xb8925f
const TEAL = 0x1c8f9e
const BLUE = 0x1f4f86
const CREAM = 0xe9dcc0
const WOOD = 0x6d4a2c

/** Yassi naqsh: nuqtalar bilan chizilgan shakl, z tekisligida. */
const flat = (points: P2[], z: number, thick = 0.04) => {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, z)
}
const star = (r: number, x: number, y: number, z: number, n = 8, inner = 0.62): THREE.BufferGeometry =>
  flat(Array.from({ length: n * 2 }, (_, i): P2 => { const a = (i / (n * 2)) * 6.2832 + Math.PI / n; const k = i % 2 ? r * inner : r; return [x + Math.cos(a) * k, y + Math.sin(a) * k] }), z)

/** Uchli ravoq: sharqona peshtoq shakli. half — yarim eni, spring — ravoq boshlanadigan balandlik, top — uchi. */
function pointed(half: number, spring: number, top: number, n = 9): P2[] {
  const side = (k: number): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [k * half * Math.cos(t * Math.PI * 0.5) ** 0.72, spring + (top - spring) * Math.sin(t * Math.PI * 0.5) ** 1.15] })
  return [[-half, 0], ...side(-1), ...side(1).reverse(), [half, 0]]
}
/** Ravoqli devor: to'rtburchak ichidan ravoq o'yilgan. */
function gateWall(w: number, h: number, half: number, spring: number, top: number, depth: number, z: number): THREE.BufferGeometry {
  const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([x, y]) => new THREE.Vector2(x, y)))
  s.holes.push(new THREE.Path(pointed(half, spring, top).map(([x, y]) => new THREE.Vector2(x, y))))
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, z)
}
/** Egri chiziq bo'ylab neon nay. */
const tube = (points: [number, number, number?][], r = 0.055, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)), closed, 'catmullrom', 0.35), points.length * 5, r, 5, closed)

/** Neon belgi ustuni va orqa taxtasi: belgining o'zi nur sochadi. */
function sign(neon: Parts, halo: number, w = 3, h = 2.6): PropShape {
  return {
    solid: join([[pole(0.09, 0.09, 3.1, -w * 0.32), 0x1a1c24], [pole(0.09, 0.09, 3.1, w * 0.32), 0x1a1c24], [box(w, h, 0.14, 0, 2.9 + h / 2, -0.1), 0x12131b], [box(w + 0.14, 0.1, 0.24, 0, 2.86, -0.08), 0x2a2d3a], [box(w + 0.14, 0.1, 0.24, 0, 2.94 + h, -0.08), 0x2a2d3a]]),
    glow: join(neon), shade: [1.6, 0.4], halo,
  }
}

const plaster: Paint = (x, y, z) => new THREE.Color(CLAY).multiplyScalar(0.86 + 0.22 * hash(Math.round(x * 3) + Math.round(y * 5) * 91, Math.round(z * 3)))

export const CITY: Record<Extract<Prop, 'clayWall' | 'stall' | 'jars' | 'tapchan' | 'archGate' | 'fanar' | 'cypress' | 'neonLamp' | 'neonStar' | 'neonPot' | 'neonArrow' | 'barrier' | 'litTree' | 'kiosk'>, () => PropShape> = {
  /** Xom g'isht devor: usti kungurali, bir joyida koshin tasma. */
  clayWall: () => {
    const parts: Parts = [[box(6.04, 1.25, 0.42, 0, 0.42), plaster], [box(6.06, 0.1, 0.54, 0, 1.1), 0xa07d50], [box(6.04, 0.2, 0.46, 0, 0.82), TEAL], [box(6.05, 0.05, 0.48, 0, 0.95), CREAM], [box(6.05, 0.05, 0.48, 0, 0.69), CREAM]]
    for (let i = 0; i < 8; i++) parts.push([box(0.42, 0.34, 0.4, -2.62 + i * 0.75, 1.3), plaster])
    for (let i = 0; i < 12; i++) parts.push([star(0.075, -2.75 + i * 0.5, 0.82, 0.23, 4, 0.5), CREAM])
    return { solid: join(parts), along: true, shade: [3.3, 0.7] }
  },
  /** Bozor rastasi: yo'l-yo'l soyabon, uyum-uyum meva. */
  stall: () => {
    const parts: Parts = []
    for (const x of [-1.5, 1.5]) for (const z of [-0.8, 0.9]) parts.push([pole(0.045, 0.045, z < 0 ? 2.5 : 2.1, x, 0, z), WOOD])
    for (let i = 0; i < 10; i++) {
      const g = new THREE.BoxGeometry(0.345, 0.05, 2.15).rotateX(0.22).translate(-1.55 + i * 0.345, 2.33, 0.05)
      parts.push([g, i % 2 ? 0xc33b2e : 0xf1e6cf], [box(0.345, 0.24, 0.03, -1.55 + i * 0.345, 1.98, 1.1), i % 2 ? 0xa93226 : 0xe5d8bd])
    }
    parts.push([box(3.1, 0.1, 1.2, 0, 0.82, 0.1), WOOD], [box(3.0, 0.72, 0.06, 0, 0.42, 0.68), 0x1f6f79], [box(3.06, 0.1, 0.08, 0, 0.7, 0.7), 0xd9a441])
    const fruit = [0xd8b13c, 0x3f7a35, 0xc0392b, 0xe07b2a, 0x7c2d4a]
    for (let k = 0; k < 5; k++)
      for (let i = 0; i < 9; i++) {
        const [a, r] = [hash(i, k + 20) * 6.283, hash(i, k + 40) * 0.2]
        const size = k < 2 ? 0.13 : 0.085
        parts.push([new THREE.IcosahedronGeometry(size, 1).scale(k === 0 ? 1.35 : 1, 1, 1).translate(-1.18 + k * 0.59 + Math.cos(a) * r, 0.93 + (i > 5 ? size * 1.4 : 0), 0.2 + Math.sin(a) * r * 1.4), (x, y) => new THREE.Color(fruit[k]).multiplyScalar(0.8 + y * 0.18 + x * 0.02)])
      }
    // Osilgan suzani mato.
    parts.push([box(1.1, 1.3, 0.03, -0.8, 1.45, -0.82), 0x8c2438], [box(1.2, 1.3, 0.03, 0.75, 1.45, -0.82), 0x23456f])
    for (const [x, c] of [[-0.8, 0xe9c45a], [0.45, 0xd9534f], [1.05, 0xe9dcc0]] as const) parts.push([star(0.26, x, 1.5, -0.79, 8, 0.7), c])
    const old = join(parts)
    const model = built('rasta')
    return model ? { solid: model, far: old, smooth: true, shade: [2.1, 1.3] } : { solid: old, shade: [2.1, 1.3] }
  },
  /** Sopol ko'zalar. */
  jars: () => {
    const profile = (k: number) => [[0, 0], [0.13, 0], [0.25, 0.2], [0.27, 0.38], [0.15, 0.6], [0.1, 0.7], [0.15, 0.78]].map(([x, y]) => new THREE.Vector2(x * k, y * k))
    const jar = (k: number, x: number, z: number, c: number): [THREE.BufferGeometry, Paint] => [new THREE.LatheGeometry(profile(k), 14).translate(x, 0, z), (_x, y) => new THREE.Color(y > 0.32 * k && y < 0.44 * k ? TEAL : c)]
    const pot = (k: number, x: number, z: number, turn: number, tone: number) => built('koza', 'mat', tone)?.scale(k, k, k).rotateY(turn).translate(x, 0, z)
    const pots = [pot(1, 0, 0, 0.4, 0xffffff), pot(0.72, 0.44, 0.18, 1.9, 0xffe2c4), pot(0.55, -0.36, 0.24, 1.1, 0xd9b8a4)].filter((g) => !!g)
    const old = join([jar(1, 0, 0, 0xa85f3a), jar(0.72, 0.42, 0.18, 0xb9764a), jar(0.55, -0.34, 0.24, 0x8d4c30)])
    return pots.length ? { solid: mergeGeometries(pots)!, plain: old, smooth: true, shade: 0.6 } : { solid: old, shade: 0.6 }
  },
  /** Tapchan: gilam to'shalgan so'ri, dasturxon va choynak. */
  tapchan: () => {
    const parts: Parts = [[box(2.6, 0.12, 2, 0, 0.55), WOOD], [box(2.4, 0.07, 1.8, 0, 0.64), 0x9c2a34], [box(2.1, 0.02, 1.5, 0, 0.685), 0xc9993a], [box(1.9, 0.02, 1.3, 0, 0.7), 0x7d1f2b]]
    for (const x of [-1.22, 1.22]) for (const z of [-0.92, 0.92]) parts.push([pole(0.07, 0.07, z < 0 ? 1.2 : 0.62, x, 0, z), 0x553820])
    for (let i = 0; i < 7; i++) parts.push([box(0.06, 0.4, 0.05, -1.05 + i * 0.35, 0.95, -0.93), 0x7a5533])
    parts.push([box(2.5, 0.07, 0.07, 0, 1.18, -0.93), 0x553820], [box(0.8, 0.22, 0.7, 0, 0.82), 0x8a5f36], [box(0.86, 0.02, 0.76, 0, 0.94), CREAM])
    parts.push([new THREE.SphereGeometry(0.11, 12, 8).translate(-0.15, 1.04, 0), 0x2558a3], [new THREE.CylinderGeometry(0.05, 0.03, 0.06, 10).translate(0.18, 0.98, 0.12), 0xf4f1ea], [new THREE.CylinderGeometry(0.15, 0.15, 0.05, 14).translate(0.12, 0.98, -0.16), 0xd9a65a])
    for (const [x, c] of [[-0.9, 0x23457c], [0.9, 0x1d7d86]] as const) parts.push([lump(0.28, 1, 0, [1.5, 0.5, 0.9], [x, 0.78, -0.5], 3), c])
    return { solid: join(parts), shade: [1.6, 1.2] }
  },
  /** Koshinkor darvoza: peshtoq, uchli ravoq va ikki yonida kichik minoralar. */
  archGate: () => {
    const parts: Parts = [[gateWall(6.2, 7.2, 1.9, 2.9, 5.1, 1.5, -0.75), plaster], [gateWall(5.5, 6.7, 2.05, 2.9, 5.3, 0.06, 0.75), TEAL], [gateWall(4.9, 6.1, 2.2, 2.9, 5.5, 0.05, 0.81), BLUE], [gateWall(4.5, 5.75, 1.95, 2.9, 5.2, 0.05, 0.86), CREAM]]
    // Peshtoq tepasidagi yozuv o'rnida naqsh tasma.
    parts.push([box(5.3, 0.62, 0.08, 0, 6.42, 0.86), BLUE])
    for (let i = 0; i < 9; i++) parts.push([star(0.2, -2.24 + i * 0.56, 6.42, 0.9, 8, 0.58), i % 2 ? CREAM : 0xd9a441])
    for (const k of [-1, 1]) {
      for (let i = 0; i < 6; i++) parts.push([star(0.17, k * 2.47, 0.7 + i * 0.9, 0.81, 8, 0.6), i % 2 ? 0xd9a441 : CREAM])
      parts.push([star(0.42, k * 1.5, 5.2, 0.92, 10, 0.72), TEAL], [star(0.2, k * 1.5, 5.2, 0.96, 8, 0.6), 0xd9a441])
      // Yon minora: bezakli belbog'lar va moviy qubba.
      const x = k * 3.55
      parts.push([new THREE.CylinderGeometry(0.42, 0.52, 7.9, 18).translate(x, 3.6, 0), plaster])
      for (const y of [1.6, 3.4, 5.2, 7]) parts.push([new THREE.CylinderGeometry(0.47, 0.49, 0.34, 18).translate(x, y, 0), y === 3.4 ? BLUE : TEAL])
      parts.push([new THREE.CylinderGeometry(0.62, 0.44, 0.3, 18).translate(x, 7.6, 0), CREAM], [new THREE.SphereGeometry(0.5, 18, 10, 0, 6.2832, 0, 1.6).scale(1, 1.25, 1).translate(x, 7.75, 0), TEAL], [pole(0.03, 0.01, 0.45, x, 8.3, 0), 0xd9a441])
    }
    return { solid: join(parts), shade: [4.4, 1.6] }
  },
  /** Naqshinkor ko'cha fanari. */
  fanar: () => ({
    solid: join([[pole(0.07, 0.045, 2.5, 0, 0, 0, 8), 0x23313a], [new THREE.CylinderGeometry(0.16, 0.2, 0.16, 10).translate(0, 0.08, 0), 0x23313a], [box(0.5, 0.05, 0.05, 0.22, 2.44), 0x23313a], [new THREE.ConeGeometry(0.19, 0.18, 8).translate(0.42, 2.38, 0), TEAL], [new THREE.CylinderGeometry(0.13, 0.08, 0.05, 8).translate(0.42, 1.92, 0), 0x23313a]]),
    glow: join([[new THREE.CylinderGeometry(0.13, 0.1, 0.34, 8).translate(0.42, 2.12, 0), 0xffb557]]), shade: 0.32,
  }),
  cypress: () => ({ solid: poplar(31, 8.6, { low: 0x24452c, high: 0x5c7f42, bark: 0x5b4a38 }), leafy: true, shade: 1.1 }),

  /** Shahar chirog'i: ingichka ustun, yo'l ustida oppoq chiziq. */
  neonLamp: () => ({
    solid: join([[pole(0.09, 0.06, 7, 0, 0, 0, 8), 0x20232e], [box(0.08, 0.07, 2.6, 0, 6.95, 1.25), 0x20232e], [box(0.2, 0.08, 1.3, 0, 6.92, 2.1), 0x2b2f3c]]),
    glow: join([[box(0.14, 0.03, 1.2, 0, 6.86, 2.1), 0xd6ecff], [box(0.05, 2.2, 0.03, 0, 3.2, 0.09), 0x35c8ff]]), halo: 0xbfe2ff,
  }),
  neonStar: () => sign([[tube(Array.from({ length: 10 }, (_, i): [number, number] => { const a = (i / 10) * 6.2832 + 0.314; const k = i % 2 ? 0.95 : 0.42; return [Math.cos(a) * k, 4.2 + Math.sin(a) * k] }), 0.06, true), 0xffc02e], [tube([[-1.3, 3.15], [0, 3.02], [1.3, 3.15]], 0.045), 0xff3fa4], [tube([[-1.3, 5.25], [0, 5.38], [1.3, 5.25]], 0.045), 0xff3fa4]], 0xff9a5a),
  /** Choyxona belgisi: neon choynak va bug'i. */
  neonPot: () => sign([
    [tube([[-0.62, 3.5], [-0.78, 4], [-0.45, 4.42], [0.45, 4.42], [0.78, 4], [0.62, 3.5], [0, 3.36]], 0.06, true), 0x2fd6ff], [tube([[0.7, 3.85], [1.05, 4.05], [1.2, 4.5]], 0.055), 0x2fd6ff], [tube([[-0.74, 4.25], [-1.2, 4.2], [-1.15, 3.75], [-0.72, 3.68]], 0.055), 0x2fd6ff], [tube([[-0.16, 4.5], [0, 4.62], [0.16, 4.5]], 0.05), 0xffc02e],
    [tube([[-0.2, 4.8], [-0.08, 4.98], [-0.2, 5.14], [-0.08, 5.32]], 0.04), 0xff5fb8], [tube([[0.2, 4.8], [0.32, 4.98], [0.2, 5.14], [0.32, 5.32]], 0.04), 0xff5fb8],
  ], 0x5fd2ff),
  neonArrow: () => sign([[tube([[-1.1, 4.2], [0.2, 4.2], [0.2, 4.75], [1.2, 3.95], [0.2, 3.15], [0.2, 3.7], [-1.1, 3.7]], 0.06, true), 0x46ff9a], [tube([[-1.25, 5.15], [1.25, 5.15]], 0.045), 0x2fd6ff]], 0x4dffb0, 3, 2.5),
  /** Yo'l to'sig'i: beton, ustida qizg'ish nur qaytargichlar. */
  barrier: () => {
    const s = new THREE.Shape([[-0.3, 0], [0.3, 0], [0.26, 0.16], [0.11, 0.36], [0.08, 0.78], [-0.08, 0.78], [-0.11, 0.36], [-0.26, 0.16]].map(([x, y]) => new THREE.Vector2(x, y)))
    const old: PropShape = { solid: join([[new THREE.ExtrudeGeometry(s, { depth: 3.1, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-1.55, 0, 0), (_x, y) => new THREE.Color(0x6b6f80).multiplyScalar(0.7 + y * 0.4)]]), glow: join([[box(0.16, 0.05, 0.02, 0, 0.62, 0.105), 0xffa040]]), along: true, shade: [1.8, 0.5], halo: 0 }
    const model = built('toskich')
    return model ? { ...old, solid: model, far: old.solid, smooth: true } : old
  },
  /** Bulvar daraxti: shoxlariga chiroqcha osilgan. */
  litTree: () => ({ solid: crown(17, 6.4, 5, { low: 0x1d3a2c, high: 0x4a7a4c, bark: 0x3a3029 }), glow: join(Array.from({ length: 34 }, (_, i): [THREE.BufferGeometry, Paint] => { const a = i * 2.4; const up = hash(i, 5); const r = 1.9 * Math.sqrt(1 - (up * 1.7 - 0.75) ** 2 * 0.9) * (0.85 + hash(i, 6) * 0.3); return [new THREE.OctahedronGeometry(0.055).translate(Math.cos(a) * r, 2.5 + up * 3.2, Math.sin(a) * r), [0xffd27a, 0xffd27a, 0x7fe0ff, 0xff8ac6][i % 4]] })), leafy: true, shade: 2.1, halo: 0xffc88a }),
  /** Kichik do'kon: yorug' vitrina, tepasida neon chiziq. */
  kiosk: () => {
    const [solid, glow]: [Parts, Parts] = [[[box(7, 3.6, 4, 0, 1.4), 0x232532], [box(7.3, 0.24, 4.5, 0, 3.3), 0x343849], [box(7, 0.5, 0.2, 0, 0.05, 2), 0x161821]], []]
    for (let i = 0; i < 4; i++) {
      glow.push([box(1.42, 1.75, 0.03, -2.45 + i * 1.62, 1.35, 2.02), (_x, y) => new THREE.Color([0x7a6440, 0x6e6650, 0x56666e, 0x7a6440][i]).multiplyScalar(0.3 + y * 0.32)])
      solid.push([box(0.08, 1.85, 0.08, -3.26 + i * 1.62, 1.35, 2.05), 0x10121a])
      for (const y of [0.86, 1.3, 1.74]) solid.push([box(1.42, 0.03, 0.06, -2.45 + i * 1.62, y, 2.05), 0x14151d])
      for (let k = 0; k < 18; k++) {
        const tall = 0.13 + hash(k, i + 3) * 0.17
        solid.push([box(0.09 + hash(k, i + 5) * 0.06, tall, 0.04, -3.02 + i * 1.62 + (k % 6) * 0.23, [0.875, 1.315, 1.755][Math.floor(k / 6)] + tall / 2, 2.05), [0x3a2c26, 0x263441, 0x4a3b26, 0x33283a, 0x2a3a30][(k + i) % 5]])
      }
    }
    glow.push([box(7.1, 0.07, 0.04, 0, 3.12, 2.27), 0xff3f9e], [box(7.1, 0.07, 0.04, 0, 2.6, 2.05), 0x2fd6ff])
    return { solid: join(solid), glow: join(glow), shade: [4.2, 2.6], halo: 0xff7fc4 }
  },
}
