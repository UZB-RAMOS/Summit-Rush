import type { MapId } from '@sr/content'
import * as THREE from 'three'
import { built, type Built } from './blender.ts'
import { ROAD, type Tier } from './ground.ts'
import { hash } from './noise.ts'
import { weathered, type Rough } from './skin.ts'

/** Yonib turadigan qismi: markazi (modelning o'z o'qida), o'lchami, rangi va kuchi. */
type Lamp = [x: number, y: number, z: number, w: number, h: number, d: number, tone: number, power: number]
/** Aylanadigan qismi va o'qi turgan joy. */
interface Moving { name: Built; at: [number, number, number] }
interface Landmark {
  name: Built
  /** Shuncha metrda bitta joy va u band bo'lish ehtimoli. */
  every: number
  chance: number
  /** Yo'l chetidan uzoqligi va kattaligi: [dan, gacha]. */
  away: [number, number]
  size: [number, number]
  /** Yo'l bo'ylab egallaydigan yarim eni, metr (kattaligi 1 bo'lganda). */
  room: number
  /** 'road' — old tomoni yo'lga qaraydi, 'any' — har tomonga, 'along' — yo'l bo'ylab. */
  face: 'road' | 'any' | 'along'
  /** Yerga shuncha metr botib turadi. */
  sink?: number
  rough?: Rough
  moving?: Moving
  lamps?: Lamp[]
}

const SANDSTONE: Rough = { size: 2.6, deep: 0.7 }
const BUS: Lamp[] = [-3.25, -1.95, -0.6, 0.72, 2.05, 3.1].flatMap((x): Lamp[] => [[x, 1.9, 1.226, 1.05, 0.92, 0.02, 0xffd6a0, 0.62], [x, 1.9, -1.226, 1.05, 0.92, 0.02, 0xffd6a0, 0.62]])

/** Har xaritaning yirik buyumlari: hammasi Blender'da yasalgan (art/props/maps.py). */
const PLACES: Record<MapId, Landmark[]> = {
  vodiy: [
    { name: 'tegirmon', every: 340, chance: 0.9, away: [44, 56], size: [1, 1.15], room: 5, face: 'road', moving: { name: 'tegirmon_qanot', at: [0, 9.35, 2.05] }, lamps: [[0, 4.4, 2.13, 0.56, 0.78, 0.02, 0xffb866, 1.5], [0, 6.5, 1.79, 0.56, 0.78, 0.02, 0xffb866, 1.5]] },
    { name: 'traktor', every: 210, chance: 0.75, away: [9, 13], size: [1, 1], room: 2.4, face: 'along' },
    { name: 'quduq', every: 260, chance: 0.7, away: [8, 11], size: [1, 1.05], room: 1.6, face: 'any' },
  ],
  qum: [
    { name: 'ark', every: 420, chance: 0.9, away: [42, 54], size: [1.5, 2.1], room: 9, face: 'road', sink: 0.5, rough: SANDSTONE },
    { name: 'qasr', every: 190, chance: 0.8, away: [44, 62], size: [1, 1.7], room: 9, face: 'road', sink: 0.5, rough: SANDSTONE },
  ],
  qor: [{ name: 'ratrak', every: 300, chance: 0.85, away: [10, 14], size: [1, 1], room: 3.4, face: 'along', lamps: [-0.6, -0.2, 0.2, 0.6].map((z): Lamp => [1.03, 2.72, z, 0.02, 0.13, 0.13, 0xffe9b8, 2.6]) }],
  botqoq: [
    { name: 'qayiq', every: 130, chance: 0.85, away: [6, 12], size: [1, 1.1], room: 2.6, face: 'any', sink: 0.06, lamps: [[2.02, 1.18, 0, 0.13, 0.13, 0.13, 0xffa850, 2.6]] },
    { name: 'tonka', every: 62, chance: 0.75, away: [4, 15], size: [0.85, 1.4], room: 1.6, face: 'any', sink: 0.08, rough: { size: 0.9, deep: 0.7, long: 2 } },
  ],
  neft: [
    { name: 'kolonna', every: 145, chance: 0.85, away: [30, 42], size: [1, 1.5], room: 3, face: 'any', lamps: [[1.25, 5.2, 0.3, 0.1, 0.16, 0.1, 0xffd9a0, 2.6], [-1.2, 9.4, 0.5, 0.1, 0.16, 0.1, 0xffd9a0, 2.6], [0.2, 13.1, 1.1, 0.1, 0.16, 0.1, 0xffd9a0, 2.6], [0, 16.75, 0, 0.22, 0.22, 0.22, 0xff3a24, 2.8]] },
  ],
  tuz: [
    { name: 'barja', every: 330, chance: 0.95, away: [15, 27], size: [1.1, 1.5], room: 5.5, face: 'any', sink: 0.1 },
    { name: 'qayiq', every: 240, chance: 0.7, away: [8, 16], size: [1, 1.15], room: 2.6, face: 'any', sink: 0.04 },
  ],
  samarqand: [
    { name: 'minora', every: 230, chance: 0.9, away: [25, 31], size: [1.15, 1.45], room: 3, face: 'any', lamps: [[0, 21.2, 0, 1.5, 0.9, 1.5, 0xffb45a, 0.9]] },
    { name: 'maqbara', every: 310, chance: 0.9, away: [32, 38], size: [1.2, 1.5], room: 7, face: 'road' },
  ],
  shahar: [
    { name: 'avtobus', every: 205, chance: 0.85, away: [1.75, 1.75], size: [1, 1], room: 5.2, face: 'along', lamps: [...BUS, [4.64, 0.84, 0.88, 0.02, 0.15, 0.34, 0xfff0cc, 2.8], [4.64, 0.84, -0.88, 0.02, 0.15, 0.34, 0xfff0cc, 2.8], [-4.65, 0.98, 1, 0.02, 0.34, 0.18, 0xff2a1c, 2.2], [-4.65, 0.98, -1, 0.02, 0.34, 0.18, 0xff2a1c, 2.2], [4.66, 2.66, 0, 0.02, 0.2, 1.5, 0xffa63a, 1.9]] },
    { name: 'bekat', every: 205, chance: 1, away: [4.2, 4.2], size: [1, 1], room: 2.8, face: 'road', lamps: [[2.155, 1.3, 0.15, 0.015, 1.66, 1, 0xdff0ff, 1.25], [1.945, 1.3, 0.15, 0.015, 1.66, 1, 0xdff0ff, 1.25], [0, 2.58, 0.2, 3.9, 0.03, 0.12, 0xe8f4ff, 1.8]] },
  ],
}

/** Aylanish videokartada hisoblanadi: soat bitta, boshlanish holati joyiga bog'liq. */
function animated<T extends THREE.Material>(material: T, clock: THREE.IUniform<number>): T {
  const before = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    shader.uniforms.clock = clock
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float clock;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  float turn = clock * .55 + instanceMatrix[3].x * .7; mat2 wheel = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)); objectNormal.xy = wheel * objectNormal.xy;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.xy = wheel * transformed.xy;')
  }
  const key = material.customProgramCacheKey.bind(material)
  material.customProgramCacheKey = () => `${key()}|spin`
  return material
}

const UP = new THREE.Vector3(0, 1, 0)
const [at, size, q] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()]
const box = new THREE.BoxGeometry(1, 1, 1)

/** Yirik buyumlar: qoya, tegirmon, minora, avtobus. Joyi x ga bog'liq, shuning uchun qaytib kelganda ham o'sha yerda turadi. «Yengil» grafikada yo'q. */
export class Landmarks {
  private readonly clock = { value: 0 }
  private readonly shapes = new Map<Built, THREE.BufferGeometry>()
  private readonly solids = new Map<string, THREE.Material>()
  private readonly lamp = new THREE.MeshBasicMaterial({ color: 0xffffff })
  private readonly list: Landmark[]

  constructor(map: MapId, private readonly tier: Tier, private readonly round: boolean, private readonly seed: number) {
    this.list = tier ? PLACES[map] : []
  }

  private shape(name: Built): THREE.BufferGeometry | null {
    let g = this.shapes.get(name) ?? null
    if (!g && (g = built(name))) this.shapes.set(name, g)
    return g
  }

  private solid(name: Built, rough?: Rough, spin = false): THREE.Material {
    let m = this.solids.get(name)
    if (!m) {
      const base = weathered(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: name === 'avtobus' || name === 'traktor' || name === 'ratrak' ? 0.38 : name === 'maqbara' || name === 'minora' ? 0.55 : 0.85 }), { rough: this.tier === 2 ? rough : undefined })
      this.solids.set(name, (m = spin ? animated(base, this.clock) : base))
    }
    return m
  }

  /** Shu joyda turgan buyumlar: [o'rni, yarim eni]. Daraxt va toshlar shu yerga ekilmaydi. */
  private spots(l: Landmark, n: number, side: 1 | -1, from: number, to: number): { x: number; z: number; k: number; r: (i: number) => number }[] {
    const out = []
    for (let i = Math.floor(from / l.every) - 1; i * l.every < to + l.every; i++) {
      const r = (k: number) => hash(i, this.seed % 977 + n * 64 + (side > 0 ? 32 : 0) + k)
      if (r(1) > l.chance) continue
      // Avtobus bekatga kelib to'xtaydi: ikkalasining joyi bitta raqamdan chiqadi.
      const step = l.name === 'bekat' || l.name === 'avtobus' ? 0.5 : 0.15 + 0.7 * r(2)
      const x = (i + step) * l.every + (l.name === 'bekat' ? 2.2 : 0)
      const k = l.size[0] + (l.size[1] - l.size[0]) * r(3)
      if (x >= from && x < to) out.push({ x, z: side * (ROAD + l.away[0] + (l.away[1] - l.away[0]) * r(4)), k, r })
    }
    return out
  }

  busy(x: number, z: number): boolean {
    const side = z > 0 ? 1 : -1
    return this.list.some((l, n) => this.spots(l, n, side, x - 16, x + 16).some((s) => Math.abs(s.x - x) < l.room * s.k + 1 && Math.abs(s.z - z) < l.room * s.k + 1))
  }

  /** `free` — shu oraliqda uy, ko'prik yoki garaj yo'qmi. */
  plant(g: THREE.Group, from: number, to: number, height: (x: number, z: number) => number, free: (x: number, z: number, room: number) => boolean): void {
    for (const [n, l] of this.list.entries()) {
      const solid = this.shape(l.name)
      if (!solid) continue
      const places: THREE.Matrix4[] = []
      for (const side of this.round ? ([1, -1] as const) : ([-1] as const)) for (const s of this.spots(l, n, side, from, to)) {
        const room = l.room * s.k
        if (!free(s.x, s.z, room)) continue
        // Yonbag'irda osilib qolmaydi: eng past burchagiga qarab o'tiradi.
        const y = Math.min(...[-0.6, 0, 0.6].map((e) => height(s.x + e * room, s.z)))
        const slope = Math.atan((height(s.x + 1, s.z) - height(s.x - 1, s.z)) / 2)
        if (l.face === 'along') q.setFromAxisAngle(at.set(0, 0, 1), slope).multiply(new THREE.Quaternion().setFromAxisAngle(UP, side > 0 ? 0 : Math.PI))
        else q.setFromAxisAngle(UP, l.face === 'any' ? s.r(5) * 6.283 : side > 0 ? Math.PI : 0)
        places.push(new THREE.Matrix4().compose(at.set(s.x, l.face === 'along' ? height(s.x, s.z) : y - (l.sink ?? 0) * s.k, s.z), q, size.setScalar(s.k)))
      }
      if (!places.length) continue
      const add = (geometry: THREE.BufferGeometry, material: THREE.Material, list: THREE.Matrix4[], casts: boolean) => {
        const mesh = new THREE.InstancedMesh(geometry, material, list.length)
        list.forEach((m, i) => mesh.setMatrixAt(i, m))
        mesh.computeBoundingSphere()
        mesh.receiveShadow = this.tier === 2
        if (casts) mesh.userData.pair = { solid: geometry, casts: true }
        g.add(mesh)
        return mesh
      }
      add(solid, this.solid(l.name, l.rough), places, true)
      const part = l.moving && this.shape(l.moving.name)
      if (part) add(part, this.solid(l.moving!.name, undefined, true), places.map((m) => m.clone().multiply(new THREE.Matrix4().makeTranslation(...l.moving!.at))), false)
      if (l.lamps) {
        const lit = add(box, this.lamp, places.flatMap((m) => l.lamps!.map(([x, y, z, w, h, d]) => m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).scale(size.set(w, h, d)))), false)
        lit.receiveShadow = false
        for (let p = 0; p < places.length; p++) l.lamps.forEach(([, , , , , , tone, power], i) => lit.setColorAt(p * l.lamps!.length + i, new THREE.Color(tone).multiplyScalar(power)))
      }
    }
  }

  update(time: number): void { this.clock.value = time }

  /** on — 0 kunduz, 1 tun. */
  light(on: number): void { this.lamp.color.setScalar(0.3 + 0.9 * on) }

  dispose(): void {
    for (const g of this.shapes.values()) g.dispose()
    for (const m of this.solids.values()) m.dispose()
    this.lamp.dispose()
  }
}
