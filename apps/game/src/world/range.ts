import type { MapId } from '@sr/content'
import type { Track } from '@sr/sim'
import * as THREE from 'three'
import type { Look } from './climate.ts'
import { hash, noiseTexture } from './noise.ts'
import { reliefTexture } from './relief.ts'
import { join, lump, pole, rising, topped, type Paint } from './shapes.ts'
import { DUSK, SKIN } from './skin.ts'

const { clamp, lerp, smoothstep } = THREE.MathUtils
/** Bo'lakning yo'l bo'ylab uzunligi va undagi qadamlar. */
const LONG = 160
const NX = 33
/** Yo'l o'rtasidan yon tomonga masofalar: yaqinda zich, uzoqda siyrak. */
const ROWS = Array.from({ length: 29 }, (_, i) => 76 + 224 * (i / 28) ** 1.2)
/** Kamera shundan narisini ko'rmaydi: tog'lar undan oldin manzaraga singib ketadi. */
const SIGHT = 640

// ——— Shovqin
const WAY = Array.from({ length: 256 }, (_, i) => { const a = hash(i, 77) * 6.2832; return [Math.cos(a), Math.sin(a)] as const })
const soft = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
/** Silliq shovqin, taxminan −0.7…0.7. */
function swirl(x: number, y: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [x - i, y - j]
  const dot = (a: number, b: number) => { const w = WAY[(hash(i + a + (j + b) * 4099, seed) * 256) | 0]; return w[0] * (u - a) + w[1] * (v - b) }
  const [fx, fy] = [soft(u), soft(v)]
  const top = lerp(dot(0, 0), dot(1, 0), fx)
  return lerp(top, lerp(dot(0, 1), dot(1, 1), fx), fy)
}
/** Do'nglar, 0…1. */
function hills(x: number, z: number, cell: number, seed: number, octaves: number): number {
  let [sum, k, c] = [0.5, 0.5, cell]
  for (let i = 0; i < octaves; i++) { sum += swirl(x / c, z / c, seed + i) * k; k *= 0.5; c *= 0.47 }
  return clamp(sum, 0, 1)
}
/** O'tkir qirrali tog' tizmasi, 0…1: past joylarda mayda qirralar kamroq, xuddi yemirilgan vodiydek. */
function crest(x: number, z: number, cell: number, seed: number, octaves: number): number {
  let [sum, k, c, own, all] = [0, 1, cell, 1, 0]
  for (let i = 0; i < octaves; i++) {
    const v = (1 - Math.min(1, Math.abs(swirl(x / c, z / c, seed + i)) * 2.1)) ** 2
    sum += v * k * own
    all += k
    own = clamp(v * 1.7, 0.15, 1)
    k *= 0.52
    c *= 0.46
  }
  return clamp((sum / all) * 1.35, 0, 1)
}

type Wood = 'fir' | 'round' | 'whiteFir' | 'giant' | 'cactusBush'
type Block = 'tower' | 'plant' | 'clay'
interface Shape {
  /** d — yo'ldan uzoqligi, m; asosdan balandligini qaytaradi. */
  rise(d: number, x: number, z: number): number
  /** low — tekis joy, mid — yonbag'ir, rock — tik qoya, top — cho'qqi. */
  tones: { low: number; mid: number; rock: number; top: number; topFrom: number; topTo: number }
  /** Qatlam-qatlam qoya ranglari. */
  bands?: number[]
  /** Daraxtlar: turi, bir bo'lakdagi soni, shundan balandda o'smaydi. */
  woods?: [Wood, number, number][]
  blocks?: [Block, number, near: number, far: number]
  /** Yuza relyefining chuqurligi. */
  rough: number
  /** Tiniq havoda shuncha metrda tog' uchdan ikkiga xiralashadi. */
  clear: number
}

const SHAPES: Record<MapId, Shape> = {
  /** Yashil adirlar, ortida qorli tog'. */
  vodiy: {
    rise: (d, x, z) => {
      const e = d + 46 * swirl(x / 210, 3, 5)
      return smoothstep(e, 78, 140) * (3 + 20 * hills(x, z, 74, 11, 3)) + smoothstep(e, 104, 232) * (14 + 84 * crest(x, z, 165, 21, 5))
    },
    tones: { low: 0x6d8a42, mid: 0x4f6d35, rock: 0x75787a, top: 0xeef3f8, topFrom: 46, topTo: 62 },
    woods: [['fir', 74, 44], ['round', 34, 18]], rough: 0.7, clear: 600,
  },
  /** Zinapoyasimon qizil qoyalar. */
  qum: {
    rise: (d, x, z) => {
      const v = hills(x, z, 118, 31, 4) + clamp((d - 104) / 260, -0.16, 0.5)
      const step = (from: number, w: number) => smoothstep(v, from, from + w)
      return smoothstep(d, 78, 140) * 7 * hills(x, z, 46, 41, 2) + 17 * step(0.6, 0.035) + 15 * step(0.75, 0.03) + 17 * step(0.89, 0.03) + (hills(x, z, 13, 51, 2) - 0.5) * 2.4 * step(0.55, 0.1)
    },
    tones: { low: 0xc6884f, mid: 0xb0693f, rock: 0x9c4d35, top: 0xc27a4e, topFrom: 90, topTo: 120 },
    bands: [0x9c4d35, 0xb5623f, 0xc87a50, 0x8a4230, 0xd59468, 0xa8553a], woods: [['cactusBush', 26, 9]], rough: 0.95, clear: 460,
  },
  /** Qorli tik tog'lar va archazor. */
  qor: {
    rise: (d, x, z) => {
      const e = d + 40 * swirl(x / 190, 8, 6)
      return smoothstep(e, 78, 140) * (4 + 18 * hills(x, z, 70, 12, 3)) + smoothstep(e, 100, 226) * (16 + 90 * crest(x, z, 150, 27, 5))
    },
    tones: { low: 0xa3b1c9, mid: 0x93a2bd, rock: 0x3b465a, top: 0xc3cfe2, topFrom: 20, topTo: 60 },
    woods: [['whiteFir', 96, 40]], rough: 0.7, clear: 470,
  },
  /** Past do'nglar, ustida bahaybat daraxtlar. */
  botqoq: {
    rise: (d, x, z) => smoothstep(d, 78, 170) * 15 * hills(x, z, 52, 13, 3),
    tones: { low: 0x2f3b26, mid: 0x27351f, rock: 0x2b2a20, top: 0x2f3b26, topFrom: 90, topTo: 120 },
    woods: [['giant', 24, 60]], rough: 0.8, clear: 150,
  },
  /** Shlak uyumlari orasida zavod. */
  neft: {
    rise: (d, x, z) => smoothstep(d, 78, 130) * 20 * hills(x, z, 58, 14, 3) ** 2.4 + smoothstep(d, 190, 290) * 24 * hills(x, z, 90, 15, 3),
    tones: { low: 0x2b2822, mid: 0x25211c, rock: 0x1d1a17, top: 0x2b2822, topFrom: 90, topTo: 120 },
    blocks: ['plant', 20, 88, 235], rough: 0.8, clear: 430,
  },
  /** Tekis tuz, uzoqda past binafsha tog'lar. */
  tuz: {
    rise: (d, x, z) => smoothstep(d + 34 * swirl(x / 180, 4, 9), 122, 246) * (3 + 54 * crest(x, z, 135, 33, 4)),
    tones: { low: 0xcfc8c4, mid: 0x8d7c8c, rock: 0x64556f, top: 0xa794a0, topFrom: 30, topTo: 60 }, rough: 0.7, clear: 560,
  },
  /** Sarg'ish adirlar, loy uylar va terakzor, ortida tog'. */
  samarqand: {
    rise: (d, x, z) => {
      const e = d + 40 * swirl(x / 200, 6, 7)
      return smoothstep(e, 82, 170) * (2 + 20 * hills(x, z, 80, 16, 3)) + smoothstep(e, 126, 250) * (8 + 66 * crest(x, z, 160, 37, 5))
    },
    tones: { low: 0xb4a068, mid: 0x9d8b58, rock: 0x8f7a5c, top: 0xe9e6df, topFrom: 44, topTo: 60 },
    woods: [['round', 46, 20]], blocks: ['clay', 13, 84, 150], rough: 0.7, clear: 500,
  },
  /** Baland uylar kvartali. */
  shahar: {
    rise: (d) => smoothstep(d, 78, 200) * 2.5,
    tones: { low: 0x24242e, mid: 0x20202a, rock: 0x20202a, top: 0x24242e, topFrom: 90, topTo: 120 },
    blocks: ['tower', 34, 82, 270], rough: 0.4, clear: 620,
  },
}

// ——— Daraxtlar: uzoqdan ko'rinadi, shuning uchun juda sodda
const cone = (r: number, h: number, y: number) => new THREE.ConeGeometry(r, h, 7, 1, true).translate(0, y + h / 2, 0)
const fir = (low: number, high: number, snow?: number): THREE.BufferGeometry => {
  const paint: Paint = snow === undefined ? rising(low, high, 9) : topped(low, snow, 0.12, 0.5)
  return join([[pole(0.24, 0.16, 1.6, 0, -0.4), 0x3b2d20], [cone(2.1, 3.9, 0.9), paint], [cone(1.65, 3.5, 3.1), paint], [cone(1.1, 3.4, 5.3), paint]])
}
const WOODS: Record<Wood, () => THREE.BufferGeometry> = {
  fir: () => fir(0x1f3a28, 0x4f7440),
  // Qor faqat shoxlar uchi va tepasida: uzoqdan ham qoramtir archa bo'lib ko'rinadi.
  whiteFir: () => join([[pole(0.24, 0.16, 1.6, 0, -0.4), 0x2a2420], ...([[2.1, 3.9, 0.9], [1.65, 3.5, 3.1], [1.1, 3.4, 5.3]] as const).map(([r, h, y]): [THREE.BufferGeometry, Paint] => [cone(r, h, y), (x, _y, z) => new THREE.Color(Math.hypot(x, z) > 0.2 ? (Math.sin(x * 9 + z * 5) > 0.3 ? 0x5f7590 : 0x16242e) : 0x9db0cc)])]),
  round: () => join([[pole(0.3, 0.2, 2.6, 0, -0.5), 0x4d3d2d], ...([[0.1, 4.6, 0, 1.9], [1.5, 3.3, 0.6, 1.5], [-1.3, 3.5, -0.7, 1.6], [0.3, 2.9, 1.3, 1.3], [-0.2, 3.2, -1.5, 1.4]] as const).map(([x, y, z, r], i): [THREE.BufferGeometry, Paint] => [lump(r, i ? 0 : 1, i ? 0.4 : 0.62, [1.1, 0.8, 1.1], [x, y, z], i + 3, true), rising(0x1c3018, 0x5f7a38, 6.4)])]),
  giant: () => join([[pole(0.9, 0.45, 21, 0, -1, 0, 6), 0x1c1a14], ...([[0, 20, 0, 6], [4, 17.5, 1.5, 4.2], [-4, 18, -1.5, 4.6]] as const).map(([x, y, z, r], i): [THREE.BufferGeometry, Paint] => [lump(r, i ? 0 : 1, 0.4, [1.15, 0.5, 1], [x, y, z], i + 13, true), rising(0x14200f, 0x36492a, 23)])]),
  cactusBush: () => join([[lump(1.1, 1, 0.5, [1.3, 0.55, 1.1], [0, 0.5, 0], 7, true), rising(0x55602f, 0x98994f, 1.2)]]),
}

/** Uzoqlik pardasi: past joylarda qalinroq, eng uzoqda manzara rasmiga singiydi. */
const VEIL = `
  {
    float dist = length(vViewPosition);
    float veil = 1. - exp(-pow(dist / clear, 1.7));
    veil = max(veil, smoothstep(fogNear, fogFar, dist) * exp(-max(vRise, 0.) * .13) * .94);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, veil);
    // Tekis yer uzoqda butunlay yo'qoladi: ufqda uning o'rnini manzara rasmi egallaydi.
    gl_FragColor.a *= 1. - smoothstep(fogFar * .7, fogFar * 1.15, dist) * exp(-max(vRise - 1., 0.) * .22);
    gl_FragColor.a *= 1. - smoothstep(${(SIGHT * 0.72).toFixed(1)}, ${SIGHT.toFixed(1)}, dist);
  }`

/** Hozirgi havoning tiniqligi, m: hamma uzoq narsa uchun bitta. */
const CLEAR = { value: 500 }

interface Hooks { vertex?: string; color?: string; normal?: string; glow?: string; pars?: string; uniforms?: Record<string, THREE.IUniform> }
function distant(key: string, { vertex = '', color = '', normal = '', glow = '', pars = '', uniforms = {} }: Hooks): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { white: SKIN.white, night: SKIN.night, clear: CLEAR })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float rise; varying float vRise; varying vec3 vSpot, vFace; flat varying vec3 vSize; flat varying float vId;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vRise = rise + position.y * vSize.y; vSpot = position * vSize; vFace = normal; vId = fract(instanceMatrix[3].x * .137 + instanceMatrix[3].z * .311);
        #else
        vSize = vec3(1.); vRise = rise; vSpot = position; vFace = normal; vId = 0.;
        #endif
        ${vertex}`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vRise; varying vec3 vSpot, vFace; flat varying vec3 vSize; flat varying float vId; uniform float white, night, clear;\n${pars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}\n${DUSK}\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .83, .91), white * .85 * smoothstep(.1, .6, vFace.y));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`)
      .replace('#include <fog_fragment>', VEIL)
  }
  m.customProgramCacheKey = () => `range-${key}`
  return m
}

const H2 = 'float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }'

/** Yo'lning ikki yonidagi haqiqiy relyef: yurgan sari yaqini tez, uzog'i sekin suriladi. */
export class Range {
  readonly group = new THREE.Group()
  private readonly shape: Shape
  private readonly chunks = new Map<number, THREE.Group>()
  private readonly land: THREE.MeshLambertMaterial
  private readonly wood = distant('wood', {})
  private readonly block: THREE.MeshLambertMaterial
  private readonly night = { value: 0 }
  private readonly woods = new Map<Wood, THREE.BufferGeometry>()
  private readonly solids: THREE.BufferGeometry[] = []

  /** `base` — yo'l yonidagi yer balandligi, `sides` — qaysi tomonlar ko'rinadi. */
  constructor(private readonly track: Track, private readonly base: (x: number, z: number) => number, private readonly sides: readonly (1 | -1)[]) {
    this.shape = SHAPES[track.map]
    const { rough, bands } = this.shape
    this.land = distant(`land-${track.map}`, {
      pars: `uniform sampler2D noise, relief;${bands ? ' uniform vec3 bands[6];' : ''}`,
      uniforms: { noise: { value: noiseTexture() }, relief: { value: reliefTexture() }, ...(bands ? { bands: { value: bands.map((c) => new THREE.Color(c)) } } : {}) },
      color: `
        float steep = 1. - smoothstep(.55, .85, vFace.y);
        vec4 wide = texture2D(noise, vSpot.xz * .011), mid = texture2D(noise, mix(vSpot.xz, vec2(vSpot.x + vSpot.z * .7, vSpot.y * 1.6), steep) * .045);
        ${bands ? `
        // Cho'kindi qatlamlari: qalinligi har xil, sal to'lqinli chiziqlar.
        float layer = vRise * .5 + (wide.r - .5) * 3.2 + (mid.g - .5) * .7, id = floor(layer);
        vec3 one = bands[int(mod(id * 5. + floor(id / 6.) * 2., 6.))], two = bands[int(mod((id + 1.) * 5. + floor((id + 1.) / 6.) * 2., 6.))];
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(one, two, smoothstep(.78, 1., fract(layer))), max(steep, smoothstep(7., 12., vRise) * .8) * smoothstep(3., 7., vRise));
        diffuseColor.rgb *= 1. - .22 * smoothstep(.12, .0, abs(fract(layer * 2.) - .5));` : ''}
        diffuseColor.rgb *= (.74 + .52 * mid.r) * (.86 + .28 * wide.g);`,
      normal: `
        vec2 flat_ = texture2D(relief, vSpot.xz * .052).ba * 2. - 1. + (texture2D(relief, vSpot.zx * .014).ba * 2. - 1.) * 1.1;
        vec2 wall = texture2D(relief, vec2(vSpot.x + vSpot.z * .7, vSpot.y) * .06).ba * 2. - 1.;
        vec3 lean = vec3(flat_.x, 0., flat_.y) * (1. - steep) + vec3(wall.x, wall.y, wall.x * .7) * steep;
        normal = normalize(normal + (viewMatrix * vec4(lean, 0.)).xyz * ${rough.toFixed(2)});
        diffuseColor.rgb *= 1.08 - .3 * min(1., length(lean));`,
    })
    this.block = distant(`block-${track.map}`, {
      pars: H2, uniforms: { night: this.night },
      color: `
        // Devor: qavatlar va oynalar binoning haqiqiy o'lchamidan topiladi.
        bool side = abs(vFace.y) < .5;
        vec2 wall = vec2(abs(vFace.x) > .5 ? vSpot.z : vSpot.x, vSpot.y), pane = vec2(3.1, 3.4), cell = floor(wall / pane), f = fract(wall / pane);
        float glass = side ? step(.2, f.x) * step(f.x, .8) * step(.26, f.y) * step(f.y, .8) * step(1.2, vSpot.y) * step(vSpot.y, vSize.y - 1.4) : 0.;
        float soft_ = clamp(1.6 - fwidth(wall.x) * .5, 0., 1.);
        glass *= vColor.b > vColor.r * .8 ? 1. : .55;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .35, glass * soft_);`,
      glow: track.map === 'samarqand' ? `totalEmissiveRadiance += vec3(1.2, .66, .24) * glass * night * step(.7, h2(cell + vId * 91.));` : `
        float lit = step(${track.map === 'neft' ? '.86' : '.52'}, h2(cell + vId * 91.));
        vec3 lamp = mix(vec3(1.25, .74, .32), vec3(.5, .85, 1.25), step(.72, h2(cell + vId * 37.)));
        totalEmissiveRadiance += lamp * glass * lit * night * (.45 + .75 * h2(cell * 1.7 + vId));
        ${track.map === 'shahar' ? `
        // Ba'zi tomlar neon bilan hoshiyalangan.
        vec3 neon = vId < .33 ? vec3(.2, 1.5, 2.1) : vId < .66 ? vec3(2.1, .35, 1.5) : vec3(1.7, .8, .25);
        totalEmissiveRadiance += neon * night * step(.45, fract(vId * 7.)) * (side ? step(vSize.y - .9, vSpot.y) * step(vSpot.y, vSize.y - .35) : 0.);` : `
        totalEmissiveRadiance += vec3(1.9, .2, .1) * night * step(vSize.y - .8, vSpot.y) * step(30., vSize.y);`}`,
    })
  }

  /** usual — shu xaritaning odatdagi ko'rinish masofasi: tuman va bo'ronda tog'lar ham yo'qoladi. */
  apply(o: Look, usual: number): void {
    this.night.value = clamp(1 - o.day + 0.3 * o.air.cover, 0, 1)
    CLEAR.value = this.shape.clear * clamp((o.far / usual) * (1 - 0.45 * clamp(o.air.fog, 0, 1)), 0.08, 1.7)
  }

  update(x: number): void {
    const now = Math.floor(x / LONG)
    for (let k = now - 1; k <= now + 4; k++) if (!this.chunks.has(k)) this.build(k)
    for (const [k, g] of this.chunks) if (k < now - 1 || k > now + 5) this.drop(k, g)
  }

  private drop(k: number, g: THREE.Group): void {
    this.group.remove(g)
    for (const o of g.children) o instanceof THREE.InstancedMesh ? (o.dispose(), o.userData.own && o.geometry.dispose()) : (o as THREE.Mesh).geometry.dispose()
    this.chunks.delete(k)
  }

  dispose(): void {
    for (const [k, g] of this.chunks) this.drop(k, g)
    for (const g of [...this.woods.values(), ...this.solids]) g.dispose()
    for (const m of [this.land, this.wood, this.block]) m.dispose()
  }

  private build(k: number): void {
    const g = new THREE.Group()
    for (const side of this.sides) this.half(g, k, side)
    this.group.add(g)
    this.chunks.set(k, g)
  }

  /** Yo'lning bir tomonidagi bo'lak: yer, daraxtlar va binolar. */
  private half(g: THREE.Group, k: number, side: 1 | -1): void {
    const { shape, track, base } = this
    const from = k * LONG
    const seed = track.seed * 13 + (side > 0 ? 500 : 0)
    const [nx, nz] = [NX + 2, ROWS.length + 1]
    const dx = LONG / (NX - 1)
    // Yaqin cheti yo'l yonidagi yerga ulanadi, uzog'i kengroq o'rtachaga tayanadi: tog' yo'l bilan birga tebranmaydi.
    const foot = Array.from({ length: nx }, (_, i) => { const x = from + (i - 1) * dx; return [base(x, side * 80), [-120, -60, 0, 60, 120].reduce((s, a) => s + track.heightAt(x + a), 0) / 5] })
    const rows = [...ROWS, 318]
    const up = new Float32Array(nx * nz)
    const y = new Float32Array(nx * nz)
    const push = seed * 37.7
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const [x, d] = [from + (i - 1) * dx, rows[j]]
        const h = shape.rise(d, x + push, d + push * 0.7)
        up[i * nz + j] = h
        y[i * nz + j] = lerp(foot[i][0], foot[i][1], smoothstep(d, 80, 190)) + h - 0.35 * (1 - smoothstep(d, 76, 84))
      }
    const count = NX * (nz - 1)
    const pos = new Float32Array(count * 3)
    const nor = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const rise = new Float32Array(count)
    const { tones } = shape
    const [low, mid, rock, top] = [tones.low, tones.mid, tones.rock, tones.top].map((c) => new THREE.Color(c))
    const [c, n] = [new THREE.Color(), new THREE.Vector3()]
    const steepAt = new Float32Array(count)
    for (let i = 0; i < NX; i++)
      for (let j = 0; j < nz - 1; j++) {
        const v = i * (nz - 1) + j
        const at = (i + 1) * nz + j
        const x = from + i * dx
        const j0 = Math.max(0, j - 1)
        const slopeX = (y[at + nz] - y[at - nz]) / (2 * dx)
        const slopeD = (y[(i + 1) * nz + j + 1] - y[(i + 1) * nz + j0]) / (rows[j + 1] - rows[j0])
        n.set(-slopeX, 1, -slopeD * side).normalize()
        const h = up[at]
        const patch = hills(x + push, rows[j], 34, 61, 2)
        c.copy(low).lerp(mid, clamp(h / 26 + (patch - 0.5) * 1.6, 0, 1))
        const cliff = smoothstep(1 - n.y, 0.2, 0.42)
        c.lerp(rock, cliff * 0.92)
        c.lerp(top, smoothstep(h + (patch - 0.5) * 22, tones.topFrom, tones.topTo) * (1 - cliff * 0.72))
        pos.set([x, y[at], side * rows[j]], v * 3)
        nor.set([n.x, n.y, n.z], v * 3)
        col.set([c.r, c.g, c.b], v * 3)
        rise[v] = h
        steepAt[v] = n.y
      }
    const index: number[] = []
    for (let i = 0; i < NX - 1; i++)
      for (let j = 0; j < nz - 2; j++) {
        const [a, b] = [i * (nz - 1) + j, (i + 1) * (nz - 1) + j]
        if (side < 0) index.push(a, b, a + 1, a + 1, b, b + 1)
        else index.push(a, a + 1, b, a + 1, b + 1, b)
      }
    const land = new THREE.BufferGeometry()
    land.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    land.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    land.setAttribute('color', new THREE.BufferAttribute(col, 3))
    land.setAttribute('rise', new THREE.BufferAttribute(rise, 1))
    land.setIndex(index)
    land.computeBoundingSphere()
    this.add(g, new THREE.Mesh(land, this.land))

    /** Tekis to'r orasidagi balandlik. */
    const ground = (x: number, d: number): [y: number, rise: number, flat: number] => {
      const u = clamp((x - from) / dx, 0, NX - 1.001)
      const i = Math.floor(u)
      let j = 0
      while (j < nz - 3 && rows[j + 1] < d) j++
      const t = clamp((d - rows[j]) / (rows[j + 1] - rows[j]), 0, 1)
      const [a, b] = [i * (nz - 1) + j, (i + 1) * (nz - 1) + j]
      const mixed = (f: (v: number) => number) => lerp(lerp(f(a), f(a + 1), t), lerp(f(b), f(b + 1), t), u - i)
      return [mixed((v) => pos[v * 3 + 1]), mixed((v) => rise[v]), mixed((v) => steepAt[v])]
    }
    const [m, q, p, s, axis] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]

    shape.woods?.forEach(([kind, many, most], w) => {
      const list: THREE.Matrix4[] = []
      const high: number[] = []
      for (let i = 0; i < many * 2 && list.length < many; i++) {
        const r = (a: number) => hash(k * 977 + i, seed + w * 31 + a)
        const [x, d] = [from + r(1) * LONG, 80 + 200 * r(2) ** 1.5]
        const [gy, gh, flat] = ground(x, d)
        // Daraxtlar to'p-to'p o'sadi: shovqin past joyda ochiq maysazor qoladi.
        if (gh > most * (0.7 + 0.5 * r(5)) || flat < 0.72 || hills(x + push, d, 44, 71 + w, 2) < 0.4 + 0.18 * r(6)) continue
        const size = 0.75 + r(3) * 0.75
        list.push(m.compose(p.set(x, gy, side * d), q.setFromAxisAngle(axis, r(4) * 6.283), s.set(size, size * (0.85 + r(7) * 0.4), size)).clone())
        high.push(gh)
      }
      let geometry = this.woods.get(kind)
      if (!geometry) this.woods.set(kind, (geometry = WOODS[kind]()))
      this.instanced(g, geometry, this.wood, list, high)
    })

    if (!shape.blocks) return
    const [kind, many, near, far] = shape.blocks
    if (!this.solids.length) {
      const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
      const tube = new THREE.CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0)
      for (const solid of [box, tube]) solid.setAttribute('color', new THREE.BufferAttribute(new Float32Array(solid.attributes.position.count * 3).fill(1), 3))
      this.solids.push(box, tube)
    }
    const lists: [THREE.Matrix4[], number[], THREE.Color[]][] = [[[], [], []], [[], [], []]]
    const put = (which: 0 | 1, x: number, y0: number, z: number, w: number, h: number, l: number, turn: number, gh: number, tone: number) => {
      const [a, b, t] = lists[which]
      a.push(m.compose(p.set(x, y0, z), q.setFromAxisAngle(axis, turn), s.set(w, h, l)).clone())
      b.push(gh)
      t.push(new THREE.Color(tone))
    }
    for (let i = 0; i < many; i++) {
      const r = (a: number) => hash(k * 613 + i, seed + 200 + a)
      const deep = r(2) ** 1.2
      const [x, d] = [from + ((i + r(1) * 0.8) / many) * LONG, near + (far - near) * deep]
      const [gy, gh] = ground(x, d)
      const z = side * d
      if (kind === 'tower') {
        const [w, l] = [10 + r(3) * 12, 10 + r(4) * 12]
        const h = 13 + 26 * r(5) ** 1.6 + 46 * deep * r(6)
        const tone = [0x1b1d2b, 0x232338, 0x16202e, 0x2a2233][(r(7) * 4) | 0]
        put(0, x, gy - 2, z, w, h, l, 0, gh, tone)
        if (h > 30 && r(8) > 0.35) put(0, x + w * (r(9) - 0.5) * 0.3, gy - 2 + h, z, w * 0.6, 5 + r(10) * 12, l * 0.6, 0, gh + h, tone)
      } else if (kind === 'clay') {
        const tone = [0xb08a5c, 0xc09a68, 0xa27e52][(r(7) * 3) | 0]
        const [w, l, h] = [8 + r(3) * 8, 7 + r(4) * 7, 3.4 + r(5) * 3.2]
        put(0, x, gy - 1, z, w, h + 1, l, r(6) * 0.8 - 0.4, gh, tone)
        if (r(8) > 0.6) put(1, x + w * 0.2, gy + h - 0.2, z, l * 0.5, 2.2, l * 0.5, 0, gh + h, 0x3f8f9c)
      } else {
        const what = r(3)
        if (what < 0.34) put(1, x, gy - 1, z, 13 + r(4) * 9, 9 + r(5) * 8, 13 + r(4) * 9, 0, gh, 0x35312e)
        else if (what < 0.62) put(1, x, gy - 1, z, 2.6 + r(4) * 1.6, 32 + r(5) * 26, 2.6 + r(4) * 1.6, 0, gh, [0x3a2f2b, 0x57302a][(r(6) * 2) | 0])
        else put(0, x, gy - 1, z, 14 + r(4) * 18, 8 + r(5) * 16, 12 + r(6) * 12, r(7) * 0.5, gh, 0x2b2a2e)
      }
    }
    lists.forEach(([a, b, t], i) => this.instanced(g, this.solids[i], this.block, a, b, t))
  }

  private instanced(g: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, list: THREE.Matrix4[], rise: number[], tones?: THREE.Color[]): void {
    if (!list.length) return
    // Har to'plamning o'z balandlik ro'yxati bor, shakli esa umumiy.
    const own = new THREE.BufferGeometry()
    own.setIndex(geometry.index)
    for (const [name, a] of Object.entries(geometry.attributes)) own.setAttribute(name, a)
    own.setAttribute('rise', new THREE.InstancedBufferAttribute(Float32Array.from(rise), 1))
    const mesh = new THREE.InstancedMesh(own, material, list.length)
    list.forEach((m, i) => { mesh.setMatrixAt(i, m); if (tones) mesh.setColorAt(i, tones[i]) })
    mesh.computeBoundingSphere()
    mesh.userData.own = true
    this.add(g, mesh)
  }

  /** Manzara rasmidan keyin, zarralardan oldin chiziladi. */
  private add(g: THREE.Group, o: THREE.Mesh): void {
    o.renderOrder = 1
    o.matrixAutoUpdate = false
    g.add(o)
  }
}
