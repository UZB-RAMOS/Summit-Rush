import * as THREE from 'three'
import { join, lump, pole, rising, topped, type Paint } from './shapes.ts'
import type { Prop } from './theme.ts'

/**
 * «Yengil» grafikaning daraxtlari: qirrali sodda shakllar, bittasi 100 uchburchak atrofida.
 * Barg rasmi ham, shaffof piksel ham yo'q, shuning uchun eng kuchsiz telefon ham bemalol chizadi.
 */
type Part = [THREE.BufferGeometry, Paint]
const cone = (r: number, h: number, y: number) => new THREE.ConeGeometry(r, h, 7, 1).rotateY(y).translate(0, y + h / 2, 0)
const round = (tall: number, wide: number, low: number, high: number, bark: number, seed: number) => join([
  [pole(0.034 * tall, 0.02 * tall, tall * 0.5, 0, -0.3, 0, 5), bark],
  ...([[0, 0.66, 0, 0.36], [0.24, 0.5, 0.1, 0.25], [-0.25, 0.53, -0.08, 0.26], [0.02, 0.5, -0.24, 0.24]] as const).map(([x, y, z, r], i): Part =>
    [lump(wide * r, 1, 0.24, [1, 0.86, 1], [x * wide, y * tall, z * wide], seed + i), rising(low, high, tall * 0.95)]),
])
const column = (tall: number, low: number, high: number, bark: number, seed: number) => join([
  [pole(0.02 * tall, 0.014 * tall, tall * 0.3, 0, -0.3, 0, 5), bark],
  [lump(1, 1, 0.16, [tall * 0.1, tall * 0.42, tall * 0.1], [0, tall * 0.55, 0], seed), rising(low, high, tall)],
])
const layers = (tall: number, wide: number, paint: (i: number) => Paint, bark: number) => join([
  [pole(0.024 * tall, 0.016 * tall, tall * 0.2, 0, -0.3, 0, 5), bark],
  ...[0, 1, 2, 3].map((i): Part => [cone(wide * (0.5 - i * 0.1), tall * 0.36, tall * (0.12 + i * 0.18)), paint(i)]),
])

export const PLAIN: Partial<Record<Prop, () => THREE.BufferGeometry>> = {
  broadleaf: () => round(7.4, 6.6, 0x3f6a2e, 0x8fae4e, 0x5a4632, 3),
  litTree: () => round(6.4, 5, 0x1d3a2c, 0x4a7a4c, 0x3a3029, 17),
  poplar: () => column(11.5, 0x41682f, 0x93ac52, 0x776d5c, 9),
  cypress: () => column(8.5, 0x27452f, 0x56783f, 0x4d3d2d, 5),
  pine: () => layers(9, 4.6, () => rising(0x25503a, 0x5b8a4c, 9), 0x4a3524),
  snowPine: () => layers(8.4, 4.3, () => topped(0x1b2c3a, 0xb9cbe6, 0.2, 0.45), 0x2a2320),
  bush: () => join([[lump(0.62, 1, 0.3, [1.3, 0.88, 1.1], [0, 0.26, 0], 5), rising(0x3f6a2e, 0x86a04a, 0.7)]]),
}
/** Mayda o't-o'lan: «Yengil» grafikada chizilmaydi. */
export const SMALL: ReadonlySet<Prop> = new Set<Prop>(['tuft', 'flower', 'reed', 'jars'])
