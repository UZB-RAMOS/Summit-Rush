import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { built, unpack, type Built } from '../src/world/blender.ts'

const SIZE: Record<Built, [w: number, h: number]> = { peshtoq: [17.9, 24], rasta: [4.4, 2.7], erkak: [1.3, 2.17], ayol: [1.3, 2.17], konteyner: [6, 2.5], dvigatel: [1.2, 1.1], ventil: [1.5, 1],
  qoy: [1.3, 1.05], tuya: [3.1, 2.75], qarqara: [1.15, 1.45], flamingo: [1.15, 1.95], qorbobo: [1.8, 2.1], koza: [0.55, 0.82], garam: [3.4, 2.95], uyalar: [2.84, 1], otov: [5.1, 3.5], asos: [6.5, 3.7], tosin: [5.8, 3.3],
  kanistr: [0.66, 0.84], otboynik: [4.02, 0.85], toskich: [3.12, 0.87], panjara: [4.1, 1.4], quvur: [6.04, 2], shina: [0.78, 0.22], bochka: [0.59, 0.87], sandiq: [1.1, 1.07], tapchan: [2.3, 1.22],
  // Uy va do'kon qismlari (houses.bin)
  deraza: [2.10, 2.08], balkon: [2.50, 1.74], karniz: [2.00, 0.70], pilyastr: [0.62, 4.30], vitrina: [5.52, 4.50], soyabon: [5.00, 0.97], narvon: [3.55, 4.78], kafe: [2.34, 2.60], ravoq: [3.66, 2.50], ustuncha: [0.62, 1.74], kungura: [1.80, 1.30], shinak: [1.94, 2.94], darcha: [1.48, 1.73], qopqoq: [2.27, 1.36], gulquti: [1.30, 0.54], eshik: [1.50, 2.32], ayvoncha: [3.02, 3.79], fronton: [11.53, 5.74], mori: [1.12, 2.68], tomcha: [2.08, 2.23], tosiq: [1.50, 0.92], bursa: [0.77, 2.90], darvoza: [6.24, 5.99], mori_t: [1.44, 6.00], quvurlar: [2.23, 6.01], dokon: [6.90, 5.35],
  // Yirik xarita buyumlari (maps.bin)
  ustun: [11.11, 15.12], qasr: [18.88, 13.14], ark: [19.17, 9.24], palax: [2.28, 0.82], xarsang: [2.63, 1.28], muzqoya: [3.35, 2.22], tegirmon: [7.50, 11.42], tegirmon_qanot: [10.60, 10.60], traktor: [3.51, 2.42], quduq: [2.72, 3.06], qayiq: [4.18, 1.55], tonka: [2.90, 1.29], ratrak: [4.65, 2.81], kolonna: [4.75, 17.72], tuzuyum: [3.54, 1.48], barja: [9.15, 5.36], minora: [5.00, 25.80], maqbara: [10.69, 19.20], avtobus: [9.71, 3.22], bekat: [5.13, 3.00] }

test('Blender buyumlari: hammasi ochiladi, oʻlchami toʻgʻri, uchlari va normallari butun', async () => {
  expect(built('rasta')).toBeNull() // fayl kelmaguncha eski sodda shakl ishlaydi
  for (const [name, most] of [['props', 960_000], ['maps', 1_500_000], ['houses', 300_000]] as const) {
    const file = readFileSync(new URL(`../src/assets/props/${name}.bin`, import.meta.url))
    expect(file.length).toBeLessThan(most)
    await unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer)
  }
  for (const [name, [w, h]] of Object.entries(SIZE) as [Built, [number, number]][]) {
    const g = built(name)!
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    expect(Math.abs(max.x - min.x - w), `${name} eni ${max.x - min.x}`).toBeLessThan(w * 0.15)
    expect(Math.abs(max.y - min.y - h), `${name} boʻyi ${max.y - min.y}`).toBeLessThan(h * 0.15)
    const n = g.attributes.position.count
    expect(Math.max(...g.index!.array)).toBe(n - 1)
    const nor = g.attributes.normal
    for (let i = 0; i < n; i += 7) expect(Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i))).toBeGreaterThan(0.9)
  }
  const [grey, blue] = [built('konteyner')!, built('konteyner', 'mat', 0x3f7391)!]
  expect(blue.attributes.color.getX(0)).toBeLessThan(grey.attributes.color.getX(0))
})
