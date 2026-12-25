import type { CarKey } from '@sr/content'
import { filter, noise, normalize, random, RATE } from './dsp.ts'

export interface Voice {
  cylinders: number
  /** Uchqun oralig'ining notekisligi: 0 — tekis, V8 da «g'udurlash» shundan. */
  uneven: number
  /** Chiqarish quvuri uzunligi, metr: uzun — bo'g'iq va past. */
  pipe: number
  /** Gaz bosilganda ochiladigan yuqori tovushlar chegarasi, Hz. */
  bright: number
}
export const VOICES: Record<CarKey, Voice> = {
  cityCoupe: { cylinders: 4, uneven: 0.05, pipe: 1.9, bright: 1900 },
  sedan: { cylinders: 4, uneven: 0.03, pipe: 2.3, bright: 1500 },
  offroad: { cylinders: 6, uneven: 0.07, pipe: 2.6, bright: 1400 },
  solenne: { cylinders: 8, uneven: 0.1, pipe: 1.75, bright: 2100 },
  karvon: { cylinders: 6, uneven: 0.075, pipe: 2.55, bright: 1500 },
  regent: { cylinders: 12, uneven: 0.02, pipe: 2.8, bright: 1200 },
  monolit: { cylinders: 8, uneven: 0.16, pipe: 2.7, bright: 1700 },
  hyper: { cylinders: 10, uneven: 0.04, pipe: 1.4, bright: 3200 },
  piuma: { cylinders: 12, uneven: 0.03, pipe: 1.3, bright: 3300 },
  tovron: { cylinders: 16, uneven: 0.05, pipe: 1.8, bright: 2600 },
  sado: { cylinders: 10, uneven: 0.03, pipe: 1.5, bright: 3300 },
  palladio: { cylinders: 8, uneven: 0.11, pipe: 2.56, bright: 2100 },
  vetta: { cylinders: 6, uneven: 0.04, pipe: 1.45, bright: 3100 },
  serenat: { cylinders: 12, uneven: 0.02, pipe: 3, bright: 1000 },
  vespero: { cylinders: 8, uneven: 0.05, pipe: 1.45, bright: 3000 },
  zarba: { cylinders: 12, uneven: 0.05, pipe: 1.5, bright: 3000 },
  trassa: { cylinders: 8, uneven: 0.068, pipe: 1.21, bright: 3400 },
  impuls: { cylinders: 6, uneven: 0.06, pipe: 2.25, bright: 1650 },
  libellula: { cylinders: 12, uneven: 0.02, pipe: 1.2, bright: 3500 },
  parsek: { cylinders: 8, uneven: 0.113, pipe: 1.65, bright: 2350 },
  nexia: { cylinders: 4, uneven: 0.06, pipe: 2.05, bright: 1750 },
  gentra: { cylinders: 4, uneven: 0.045, pipe: 2.15, bright: 1650 },
  cobalt: { cylinders: 4, uneven: 0.055, pipe: 2.2, bright: 1600 },
  malibu: { cylinders: 4, uneven: 0.04, pipe: 2.05, bright: 1750 },
  camaro: { cylinders: 6, uneven: 0.09, pipe: 2.2, bright: 2200 },
  supra: { cylinders: 6, uneven: 0.03, pipe: 1.8, bright: 2700 },
  cruiser: { cylinders: 6, uneven: 0.07, pipe: 2.65, bright: 1450 },
  escalade: { cylinders: 8, uneven: 0.14, pipe: 2.8, bright: 1550 },
  m8: { cylinders: 8, uneven: 0.08, pipe: 1.75, bright: 2300 },
  aventador: { cylinders: 12, uneven: 0.04, pipe: 1.3, bright: 3200 },
}

/**
 * Bitta aylanish tezligidagi dvigatel, choksiz halqa. Ton generatori emas: har silindrning portlashi alohida
 * bosim zarbasi va shovqin bo'lib yoziladi, keyin chiqarish quvuridan o'tadi. Har portlash biroz boshqacha.
 */
export function engineLoop(voice: Voice, rpm: number, load: boolean, seed: number): Float32Array {
  const r = random(seed)
  const n = voice.cylinders
  const cycles = Math.max(10, Math.round((1.7 * rpm) / 120))
  const length = Math.round((cycles * 120 * RATE) / rpm)
  const cycle = length / cycles
  const x = new Float32Array(length)
  const own = Array.from({ length: n }, (_, k) => ({ shift: (r() - 0.5) * 2 * voice.uneven, power: (1 - r() * 0.4) * (k % 2 ? (n >= 8 ? 0.35 : 0.7) : 1) })) // ikki qator silindr quvurga har xil masofadan uradi
  const spread = load ? 0.16 : 0.34
  // Zarbalar bir-biriga qo'shilib silliq to'lqinga aylanmasin: tez aylanishda ular ham qisqaradi.
  const push = Math.min(RATE * (load ? 0.0013 : 0.002), (cycle / n) * (load ? 0.1 : 0.13))
  const size = Math.round(push * 9)
  // Bosim zarbasi va undan keyingi siyraklashuv, ustida gaz oqimining shovqini.
  const wave = Float32Array.from({ length: size }, (_, i) => { const t = i / push; return t * Math.exp(1 - t) - 0.42 * (t / 3) * Math.exp(1 - t / 3) })
  // Zarbalar tezlashgan sari oqim shovqini ortadi: ko'p silindrli dvigatel yuqorida bitta notaga aylanib qolmaydi.
  const rush = (load ? 1.1 : 0.8) * (1 + (n * rpm) / 120 / 260)
  const hiss = Float32Array.from({ length: size }, (_, i) => rush * Math.exp((-i / push) * 0.42))
  const loose = Math.min(0.03, 26 / rpm)
  for (let c = 0; c < cycles; c++)
    for (let k = 0; k < n; k++) {
      const at = Math.floor((c + (k + own[k].shift + (r() - 0.5) * loose) / n) * cycle) + length
      const power = own[k].power * (1 - r() * spread) * (n > 8 ? 0.8 : 1)
      for (let i = 0; i < size; i++) x[(at + i) % length] += power * (wave[i] + (r() - 0.5) * hiss[i])
    }
  // Quvur: to'lqin ochiq uchidan teskari qaytadi. Ikki aylanish — halqa choksiz yopiladi.
  const back = Math.round(((2 * voice.pipe) / 420) * RATE)
  const line = new Float32Array(back)
  let soft = 0
  for (let p = 0; p < 2; p++)
    for (let i = 0; i < length; i++) {
      const slot = i % back
      soft += (line[slot] - soft) * 0.42
      const y = x[i] - soft * 0.52
      line[slot] = y
      if (p === 1) x[i] = y
    }
  // Havo so'rilishi: har portlash bilan kuchayib-pasayadi, tezlik oshsa ko'payadi.
  const air = filter(noise(length, r), 'band', load ? 1100 : 620, 0.6, 0, 2)
  const flow = (load ? 0.16 : 0.12) * (0.6 + rpm / 6000)
  for (let i = 0; i < length; i++) x[i] += air[i] * flow * (1 + Math.cos((i / cycle) * n * 3.1416))
  filter(x, 'high', 38, 0.7, 0, 2)
  // Kuchli bosim quvurda «to'yinadi»: past tovushdan o'rta tovushlar tug'iladi, telefon karnayida ham eshitiladi.
  normalize(x, 0.5, 'rms')
  const drive = load ? 3 : 1.8
  for (let i = 0; i < length; i++) x[i] = Math.tanh(x[i] * drive + 0.25) + (r() - 0.5) * 0.03
  filter(x, 'high', 45, 0.7, 0, 2)
  filter(x, 'peak', 190, 0.6, -5, 2)
  filter(x, 'peak', 900, 0.5, load ? 9 : 6, 2)
  filter(x, 'low', load ? voice.bright : Math.max(1100, voice.bright * 0.6), 0.6, 0, 2)
  filter(x, 'low', load ? voice.bright * 1.9 : 2400, 0.6, 0, 2)
  return normalize(x, load ? 0.15 : 0.1, 'rms')
}

/** Halqalar olinadigan aylanishlar; oralig'i pleyer tezligi bilan to'ldiriladi. */
export const engineSteps = (idle: number, redline: number): number[] => [idle, idle * (redline / idle) ** 0.36, idle * (redline / idle) ** 0.68, redline * 0.97]
