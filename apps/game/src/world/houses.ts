import * as THREE from 'three'
import { built, type Fitting } from './blender.ts'

/** Shahar va eski shahar uylarining o'lchamlari: devor rasmi (street.ts) va hajmli qismlar bir xil sonlardan chiqadi. */
export const [SHOP, FLOOR, LEVEL] = [4.3, 3.25, 2.8]
const fract = (v: number) => v - Math.floor(v)
const WHITE = 0xffffff

/** Shahar uyining oynalari: nechta ustun, yarim eni, pasti va tepasi. Devor rasmidagi hisob bilan bir xil. */
export function windows(wide: number, seed: number): { bays: number; half: number; low: number; high: number; brick: boolean } {
  const bays = Math.max(1, Math.floor(wide / (2.1 + fract(seed * 5.3))))
  const kind = fract(seed * 13.7)
  return { bays, half: (wide / bays) * (0.24 + 0.16 * fract(seed * 9.1)), low: kind > 0.62 ? 0.18 : 0.95, high: 2.55, brick: kind < 0.4 }
}
/** Eski shahar uyidagi ravoqlar soni: biri 4 metrdan oshmaydi, uchi yuqori qavatga kirmaydi. */
export const arches = (wide: number): number => Math.max(1, Math.floor(wide / 3.4 + 0.5))

/** Bir uyning joyi: x0 — chap cheti, y — pol, z — ko'chaga qaragan yuzi, side — yo'lning qaysi tomonida. */
export interface Spot { x0: number; w: number; y: number; z: number; side: 1 | -1; high: number; floors: number; seed: number; tone: number }

/** Blender'da yasalgan uy qismlarini yig'adi: har tur bitta chizishda chiqadi. */
export class Fittings {
  readonly lists = new Map<Fitting, { matrix: THREE.Matrix4[]; color: number[]; glow: number[] }>()
  private readonly turn = new THREE.Quaternion()
  private readonly up = new THREE.Vector3(0, 1, 0)

  static ready(): boolean { return !!built('vitrina') }

  /** Qismning old tomoni yo'lga qaraydi; `spin` — shundan keyingi burilish. */
  put(name: Fitting, side: 1 | -1, x: number, y: number, z: number, tone = WHITE, [sx, sy, sz] = [1, 1, 1], spin = 0, glow = 0): void {
    let list = this.lists.get(name)
    if (!list) this.lists.set(name, (list = { matrix: [], color: [], glow: [] }))
    this.turn.setFromAxisAngle(this.up, (side > 0 ? Math.PI : 0) + spin)
    list.matrix.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), this.turn, new THREE.Vector3(sx, sy, sz)))
    list.color.push(tone)
    list.glow.push(glow, 0)
  }

  /** Bir xil qism ketma-ket teriladi va uy eniga aniq to'g'rilanadi. */
  private run(name: Fitting, s: Spot, y: number, long: number, tone: number): void {
    const n = Math.max(1, Math.round(s.w / long))
    for (let i = 0; i < n; i++) this.put(name, s.side, s.x0 + ((i + 0.5) * s.w) / n, y, s.z, tone, [s.w / n / long, 1, 1])
  }

  /** Shahar uyi: deraza hoshiyalari, ayvonlar, yong'in narvoni, tom karnizi. `hang` — osma lavhalar turgan joylar. */
  city(s: Spot, hang: readonly number[], rich: boolean, r: (a: number) => number): void {
    const { bays, half, low, high, brick } = windows(s.w, s.seed)
    const bay = s.w / bays
    const trim = pale(s.tone, brick ? 0.34 : 0.2)
    const clear = (x: number, room: number) => hang.every((h) => Math.abs(h - x) > room)
    const stairs = brick && s.floors > 2 && r(1) < 0.55 ? Array.from({ length: bays }, (_, i) => s.x0 + (i + 0.5) * bay).find((x) => x - s.x0 > 1.9 && s.x0 + s.w - x > 1.9 && clear(x, 2.5)) : undefined
    for (let f = 0; f < s.floors; f++) {
      const y = s.y + SHOP + f * FLOOR
      if (f < (rich ? 5 : 3)) for (let i = 0; i < bays; i++) {
        const x = s.x0 + (i + 0.5) * bay
        this.put('deraza', s.side, x, y + low, s.z, trim, [half / 0.8, (high - low) / 1.6, 1])
        // Yerga yaqin oynali uylarda har derazaning o'z ayvoni bor.
        if (!brick && low < 0.5 && r(10 + f * 7 + i) < 0.6 && clear(x, 1.7) && x - s.x0 > 1.2 && s.x0 + s.w - x > 1.2) this.put('balkon', s.side, x, y + 0.14, s.z, trim, [Math.min(1, (bay - 0.15) / 2.5), 1, 1])
      }
      if (stairs !== undefined && f < s.floors - 1) this.put('narvon', s.side, stairs, y + 0.3, s.z)
    }
    this.run('karniz', s, s.y + s.high, 2, trim)
  }

  /** Bitta do'kon: peshtaxta, ikki yonida ustun, ba'zisida soyabon va ko'cha stoli. */
  shop(s: Spot, x: number, wide: number, paint: number, cloth: number | null, table: number | null): void {
    this.put('vitrina', s.side, x, s.y, s.z, paint, [wide / 6, 1, 1])
    if (cloth !== null) this.put('soyabon', s.side, x, s.y + 3.12, s.z - s.side * 0.05, cloth, [(wide - 0.5) / 5, 1, 1])
    if (table !== null) this.put('kafe', s.side, x + wide * 0.22, s.y + 0.02, s.z - s.side * 1.95, table, [1, 1, 1], 0.4)
  }

  /** Eski shahar: har ravoqda koshinli hoshiya, oralarida o'yma ustun, tepada kungura. `board` — o'rtadagi lavhaning yarim eni: u yerda chiqma ayvon bo'lmaydi. */
  old(s: Spot, board: number, r: (a: number) => number): void {
    const n = arches(s.w)
    const bay = s.w / n
    const big = (bay / 2 - 0.46) / 1.5
    const brick = pale(s.tone, 0.16)
    for (let i = 0; i <= n; i++) this.put('ustuncha', s.side, clampTo(s.x0 + i * bay, s.x0 + 0.3, s.x0 + s.w - 0.3), s.y, s.z)
    for (let i = 0; i < n; i++) {
      const x = s.x0 + (i + 0.5) * bay
      this.put('ravoq', s.side, x, s.y + 1.75, s.z, WHITE, [big, big, 1])
      for (let f = 0; f < s.floors; f++) {
        const y = s.y + SHOP + f * FLOOR
        if (r(i * 5 + f) < 0.38 && (f || Math.abs(x - s.x0 - s.w / 2) > board)) this.put('shinak', s.side, x, y + 0.45, s.z)
        else this.put('ravoq', s.side, x, y + 1.3, s.z, WHITE, [0.387, 0.387, 0.6])
      }
    }
    this.run('kungura', s, s.y + s.high, 1.8, brick)
  }

  /** Yog'och yoki oq uy: darcha, qanotlar, eshik, tom peshtog'i. `foot` — poydevor balandligi, `peak` — tom balandligi. */
  cottage(s: Spot, door: number, foot: number, white: boolean, roof: number): void {
    const bays = Math.max(1, Math.floor(s.w / 2.9))
    const hue = fract(s.seed * 5.9)
    const dye = white ? (hue < 0.4 ? 0x5a86a8 : hue < 0.72 ? 0x5f8364 : 0xa4603f) : fract(s.seed * 7.7) < 0.5 ? 0xa2473a : 0x467a62
    for (let f = 0; f < s.floors; f++) for (let i = 0; i < bays; i++) {
      const x = s.x0 + ((i + 0.5) * s.w) / bays
      const y = s.y + foot + f * LEVEL
      if (!f && i === door) { this.put('eshik', s.side, x, y, s.z, white ? dye : 0xa9764a); continue }
      this.put('darcha', s.side, x, y + 0.85, s.z)
      this.put('qopqoq', s.side, x, y + 0.85, s.z, dye)
      if (white || f) this.put('gulquti', s.side, x, y + 0.62, s.z)
    }
    const k = s.w / 10
    this.put('fronton', s.side, s.x0 + s.w / 2, s.y + s.high, s.z, white ? 0xf2ead8 : pale(roof, 0.3), [k, k, 1])
    // G'o'lalarning uchi burchakda ham ko'chaga, ham yonga chiqib turadi.
    const [right, left] = s.side > 0 ? [s.x0, s.x0 + s.w] : [s.x0 + s.w, s.x0]
    if (!white) for (let f = 0; f < s.floors; f++) {
      this.put('bursa', s.side, right, s.y + foot + f * LEVEL, s.z)
      this.put('bursa', s.side, left, s.y + foot + f * LEVEL, s.z, WHITE, [1, 1, 1], -Math.PI / 2)
    }
  }

  /** Sex: har darvozada temir rom va parda, chetida quvurlar. */
  works(s: Spot, gates: number): void {
    const bay = s.w / gates
    for (let i = 0; i < gates; i++) this.put('darvoza', s.side, s.x0 + (i + 0.5) * bay, s.y, s.z)
    for (let i = 0; i < gates; i++) if (bay > 8.3) this.put('quvurlar', s.side, s.x0 + i * bay + (i ? 0 : 0.8), s.y, s.z)
  }
}

const clampTo = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/** Devor rangidan ochroq hoshiya rangi. */
function pale(tone: number, by: number): number {
  return new THREE.Color(tone).lerp(new THREE.Color(0xfff2dc), by).getHex()
}
