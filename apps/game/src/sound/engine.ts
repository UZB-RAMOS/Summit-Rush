import type { CarKey } from '@sr/content'
import { burst, filter, noise, normalize, random, RATE } from './dsp.ts'

/** Turbina: qanchalik sekin aylanib ketadi (soniya), hushtagi va gaz qo'yilganda chiqadigan ovozi. */
export interface Turbo { lag: number; whistle: number; valve: 'sigh' | 'flutter' }
export interface Voice {
  cylinders: number
  /** Silindrlar quvurlarga qanday bo'lingan: one — hammasi bittaga, twin — navbat bilan ikkitaga, cross — notekis («g'udurlaydigan» V8). */
  banks: 'one' | 'twin' | 'cross'
  /** Uchqun oralig'ining notekisligi: 0 — tekis. */
  uneven: number
  /** Chiqarish quvuri uzunligi, metr: uzun — bo'g'iq va past. Ikkinchi quvur shuncha ulushga uzunroq. */
  pipe: number
  split: number
  /** Ovoz o'chirgichning o'z ohangi, Hz, va kuchi, dB. */
  body: [hz: number, db: number]
  /** Gaz bosilganda ochiladigan yuqori tovushlar chegarasi, Hz. */
  bright: number
  /** Bo'g'iqlik va xirildoqlik: 1 — sokin, 5 — baqiradi. */
  drive: number
  /** Havo so'rilishi, 0…1. */
  intake: number
  /** Salt aylanishdagi silkinish, 0…1. */
  lope: number
  /** Klapan chiqillashi (kichik motorlar) va og'ir motor taqillashi. */
  tick: number
  knock: number
  /** Shesterna, kompressor yoki elektromotor vizillashi: aylanishga nisbati va kuchi. */
  whine: [ratio: number, gain: number]
  turbo: Turbo | null
  /** Gaz qo'yilganda quvurdagi qarsillash, 0…1. */
  pops: number
}

const base: Voice = { cylinders: 4, banks: 'one', uneven: 0.03, pipe: 2, split: 0, body: [170, 0], bright: 1800, drive: 2.6, intake: 0.35, lope: 0.1, tick: 0, knock: 0, whine: [7, 0], turbo: null, pops: 0 }
const voice = (v: Partial<Voice>): Voice => ({ ...base, ...v })
const turbo = (lag: number, whistle: number, valve: Turbo['valve']): Turbo => ({ lag, whistle, valve })

/** Har mashinaning o'z ovozi. Sinov (sound.test.ts) hech qaysi ikkitasi bir-biriga o'xshab qolmaganini tekshiradi. */
export const VOICES: Record<CarKey, Voice> = {
  // Shahar mashinalari: to'rt silindr, har biri o'z xarakteri bilan.
  cityCoupe: voice({ uneven: 0.09, pipe: 1.45, body: [310, 5], bright: 2300, drive: 1.9, tick: 0.75, intake: 0.5 }),
  nexia: voice({ uneven: 0.14, pipe: 2.15, body: [135, 7], bright: 1500, drive: 3.4, tick: 0.45, lope: 0.45 }),
  gentra: voice({ uneven: 0.025, pipe: 2.5, body: [230, 5], bright: 1050, drive: 1.5, intake: 0.1, tick: 0.12 }),
  cobalt: voice({ uneven: 0.06, pipe: 3.1, body: [98, 10], bright: 1800, drive: 3, intake: 0.75, whine: [11.5, 0.08] }),
  malibu: voice({ uneven: 0.03, pipe: 1.7, body: [265, 6], bright: 1950, drive: 2.6, intake: 0.2, turbo: turbo(0.45, 0.55, 'sigh') }),
  sedan: voice({ cylinders: 5, uneven: 0.05, pipe: 2.35, body: [150, 6], bright: 1450, drive: 2.1, intake: 0.25, turbo: turbo(0.5, 0.25, 'sigh') }),
  // Yo'ltanlamaslar va og'irlar.
  offroad: voice({ cylinders: 6, uneven: 0.05, pipe: 2.7, body: [98, 7], bright: 1500, drive: 2.5, knock: 0.8, lope: 0.25, turbo: turbo(0.8, 0.7, 'sigh') }),
  cruiser: voice({ cylinders: 6, banks: 'twin', uneven: 0.03, pipe: 2.35, split: 0.12, body: [128, 5], bright: 1350, drive: 1.9, intake: 0.3, turbo: turbo(0.5, 0.35, 'sigh') }),
  escalade: voice({ cylinders: 8, banks: 'cross', uneven: 0.05, pipe: 3.1, split: 0.15, body: [84, 8], bright: 1150, drive: 2.2, lope: 0.35, intake: 0.2 }),
  regent: voice({ cylinders: 12, banks: 'twin', uneven: 0.01, pipe: 3.4, split: 0.02, body: [150, 3], bright: 720, drive: 1.1, intake: 0.06, lope: 0, turbo: turbo(0.7, 0.12, 'sigh') }),
  karvon: voice({ cylinders: 6, banks: 'twin', uneven: 0.09, pipe: 2.9, split: 0.3, body: [112, 9], bright: 1650, drive: 3.3, knock: 0.35, lope: 0.3, turbo: turbo(0.65, 0.45, 'sigh') }),
  monolit: voice({ cylinders: 8, banks: 'cross', uneven: 0.09, pipe: 1.45, split: 0.5, body: [165, 11], bright: 1700, drive: 5, lope: 0.5, intake: 0.15, turbo: turbo(0.5, 0.2, 'sigh'), pops: 0.75 }),
  // Sport va kuchli kupelar.
  camaro: voice({ cylinders: 8, banks: 'cross', uneven: 0.12, pipe: 2.35, split: 0.22, body: [96, 10], bright: 2300, drive: 3.9, lope: 0.85, intake: 0.4, pops: 0.6 }),
  supra: voice({ cylinders: 6, uneven: 0.015, pipe: 1.65, body: [240, 5], bright: 2650, drive: 3, intake: 0.45, turbo: turbo(0.5, 0.75, 'flutter'), pops: 0.55 }),
  m8: voice({ cylinders: 8, banks: 'cross', uneven: 0.04, pipe: 1.55, split: 0.08, body: [215, 8], bright: 2700, drive: 3.6, intake: 0.2, turbo: turbo(0.32, 0.4, 'sigh'), pops: 1 }),
  solenne: voice({ cylinders: 8, banks: 'cross', uneven: 0.03, pipe: 2.9, split: 0.03, body: [330, 6], bright: 1250, drive: 1.5, intake: 0.15, lope: 0.1, turbo: turbo(0.4, 0.2, 'sigh'), pops: 0.3 }),
  serenat: voice({ cylinders: 12, banks: 'twin', uneven: 0.015, pipe: 2.5, split: 0.2, body: [66, 9], bright: 1150, drive: 1.6, intake: 0.7, lope: 0, turbo: turbo(0.8, 0.22, 'sigh') }),
  palladio: voice({ cylinders: 8, banks: 'cross', uneven: 0.07, pipe: 2.1, split: 0.12, body: [175, 5], bright: 2500, drive: 2.4, lope: 0.3, whine: [9.5, 0.75], pops: 0.45 }),
  impuls: voice({ cylinders: 6, uneven: 0.07, pipe: 2.45, body: [205, 7], bright: 2050, drive: 4, intake: 0.35, lope: 0.4, turbo: turbo(0.95, 1, 'flutter'), pops: 0.9 }),
  vetta: voice({ cylinders: 6, banks: 'twin', uneven: 0.05, pipe: 1.2, split: 0.18, body: [430, 6], bright: 3500, drive: 3.1, intake: 0.75, tick: 0.3, whine: [13, 0.16], pops: 0.5 }),
  // O'n silindrlilar: biri baqiroq, biri musiqiy.
  hyper: voice({ cylinders: 10, banks: 'twin', uneven: 0.09, pipe: 1.3, split: 0.1, body: [300, 8], bright: 3500, drive: 4.8, intake: 0.25, pops: 0.85 }),
  sado: voice({ cylinders: 10, banks: 'one', uneven: 0.015, pipe: 1.02, body: [1150, 6], bright: 3700, drive: 2.4, intake: 0.6, pops: 0.35 }),
  // Giperkarlar.
  vespero: voice({ cylinders: 8, banks: 'twin', uneven: 0.02, pipe: 1.5, split: 0.02, body: [470, 6], bright: 2900, drive: 2.7, intake: 0.3, whine: [19, 0.55], turbo: turbo(0.35, 0.6, 'flutter'), pops: 0.5 }),
  trassa: voice({ cylinders: 8, banks: 'twin', uneven: 0.08, pipe: 0.95, split: 0.25, body: [610, 5], bright: 3600, drive: 4.6, intake: 0.5, tick: 0.35, whine: [10.5, 0.34], pops: 0.8 }),
  parsek: voice({ cylinders: 8, banks: 'cross', uneven: 0.06, pipe: 1.4, split: 0.3, body: [180, 8], bright: 2700, drive: 3.6, lope: 0.35, turbo: turbo(0.75, 0.9, 'sigh'), pops: 0.7 }),
  aventador: voice({ cylinders: 12, banks: 'twin', uneven: 0.07, pipe: 1.85, split: 0.28, body: [195, 10], bright: 2900, drive: 5.2, intake: 0.2, lope: 0.2, pops: 1 }),
  zarba: voice({ cylinders: 12, banks: 'twin', uneven: 0.03, pipe: 1.1, split: 0.08, body: [390, 6], bright: 3300, drive: 3.5, intake: 0.3, whine: [21, 0.3], pops: 0.65 }),
  piuma: voice({ cylinders: 12, banks: 'one', uneven: 0.02, pipe: 2.1, body: [285, 8], bright: 2150, drive: 1.6, intake: 1.45, turbo: turbo(0.55, 1, 'sigh'), pops: 0.25 }),
  libellula: voice({ cylinders: 12, banks: 'one', uneven: 0.01, pipe: 0.8, body: [720, 6], bright: 4100, drive: 3, intake: 0.7, whine: [15, 0.2], pops: 0.4 }),
  tovron: voice({ cylinders: 16, banks: 'twin', uneven: 0.05, pipe: 2, split: 0.4, body: [88, 9], bright: 2300, drive: 3.6, intake: 0.55, knock: 0.15, turbo: turbo(0.6, 0.8, 'sigh'), pops: 0.5 }),
}

/** V8 ning klassik tartibi: chap va o'ng quvurga zarbalar notekis oraliqda tushadi. */
const CROSS = [0, 1, 1, 0, 1, 0, 0, 1]
const bankOf = (v: Voice, k: number): 0 | 1 => (v.banks === 'one' ? 0 : v.banks === 'twin' ? (k % 2) as 0 | 1 : CROSS[k % 8] as 0 | 1)

/**
 * Bitta aylanish tezligidagi dvigatel, choksiz halqa. Ton generatori emas: har silindrning portlashi alohida
 * bosim zarbasi va shovqin bo'lib yoziladi, keyin o'z quvuridan o'tadi. Har portlash biroz boshqacha.
 */
export function engineLoop(v: Voice, rpm: number, load: boolean, seed: number): Float32Array {
  const r = random(seed)
  const n = v.cylinders
  const cycles = Math.max(10, Math.round((1.7 * rpm) / 120))
  const length = Math.round((cycles * 120 * RATE) / rpm)
  const cycle = length / cycles
  const slow = Math.max(0, 1 - (rpm - 800) / 1400) // 1 — salt aylanish, 0 — yo'lda
  const bank = [new Float32Array(length), v.banks === 'one' ? null : new Float32Array(length)]
  const own = Array.from({ length: n }, () => ({ shift: (r() - 0.5) * 2 * v.uneven, power: 1 - r() * (0.38 + v.uneven * 2) }))
  const spread = (load ? 0.14 + (n > 8 ? 0.24 : 0) : n > 8 ? 0.7 : 0.3) + v.lope * slow * 0.5
  // Zarbalar bir-biriga qo'shilib silliq to'lqinga aylanmasin: tez aylanishda ular ham qisqaradi.
  const push = Math.min(RATE * (load ? 0.0013 : 0.002), (cycle / n) * (load ? 0.062 : 0.09))
  const size = Math.round(push * 9)
  // Bosim zarbasi va undan keyingi siyraklashuv, ustida gaz oqimining shovqini.
  const wave = Float32Array.from({ length: size }, (_, i) => { const t = i / push; return t * Math.exp(1 - t) - 0.42 * (t / 3) * Math.exp(1 - t / 3) })
  // Zarbalar tezlashgan sari oqim shovqini ortadi: ko'p silindrli dvigatel yuqorida bitta notaga aylanib qolmaydi.
  const rush = (load ? 1.1 : n > 8 ? 1.7 : 0.8) * (1 + ((n * rpm) / 120 / 260) ** 1.2 * 1.3)
  const hiss = Float32Array.from({ length: size }, (_, i) => rush * Math.exp((-i / push) * 0.42))
  const loose = (Math.min(0.03, 26 / rpm) + n * 0.0028) * (1 + v.lope * slow * 3)
  for (let c = 0; c < cycles; c++) {
    const breath = 1 - v.lope * slow * 0.45 * r() // salt aylanishda ba'zi aylanishlar kuchsizroq: motor «chayqaladi»
    for (let k = 0; k < n; k++) {
      const x = bank[bankOf(v, k)]!
      const at = Math.floor((c + (k + own[k].shift + (r() - 0.5) * loose) / n) * cycle) + length
      const power = own[k].power * breath * (1 - r() * spread) * (n > 8 ? 0.8 : 1)
      for (let i = 0; i < size; i++) x[(at + i) % length] += power * (wave[i] + (r() - 0.5) * hiss[i])
    }
  }
  // Quvur: to'lqin ochiq uchidan teskari qaytadi. Ikki aylanish — halqa choksiz yopiladi.
  bank.forEach((x, b) => {
    if (!x) return
    const line = new Float32Array(Math.round(((2 * v.pipe * (b ? 1 + v.split : 1)) / 420) * RATE))
    let soft = 0
    for (let p = 0; p < 2; p++)
      for (let i = 0; i < length; i++) {
        const slot = i % line.length
        soft += (line[slot] - soft) * 0.42
        const y = x[i] - soft * 0.56
        line[slot] = y
        if (p === 1) x[i] = y
      }
  })
  const x = bank[0]!
  if (bank[1]) for (let i = 0; i < length; i++) x[i] += bank[1][i] * (v.banks === 'cross' ? 0.8 : 0.5)
  // Havo so'rilishi: har portlash bilan kuchayib-pasayadi, tezlik oshsa ko'payadi.
  const air = filter(noise(length, r), 'band', load ? 900 + v.bright * 0.12 : 620, 0.6, 0, 2)
  const flow = v.intake * (load ? 0.46 : 0.26) * (0.6 + rpm / 6000)
  for (let i = 0; i < length; i++) x[i] += air[i] * flow * (1 + Math.cos((i / cycle) * n * 3.1416))
  filter(x, 'high', 38, 0.7, 0, 2)
  // Kuchli bosim quvurda «to'yinadi»: past tovushdan o'rta tovushlar tug'iladi, telefon karnayida ham eshitiladi.
  normalize(x, 0.5, 'rms')
  const drive = v.drive * (load ? 1 : 0.6)
  for (let i = 0; i < length; i++) x[i] = Math.tanh(x[i] * drive + 0.25) + (r() - 0.5) * 0.03
  filter(x, 'high', 45, 0.7, 0, 2)
  filter(x, 'peak', 190, 0.6, -5, 2)
  filter(x, 'peak', v.body[0], 1.3, v.body[1], 2)
  filter(x, 'peak', 900, 0.5, (load ? 5.5 : 3.5) + v.drive, 2)
  filter(x, 'low', load ? v.bright : Math.max(900, v.bright * 0.68), 0.6, 0, 2)
  filter(x, 'low', load ? v.bright * 1.9 : Math.max(1700, v.bright), 0.6, 0, 2)
  normalize(x, 0.15, 'rms')
  // Motorning o'zidan chiqadigan mayda tovushlar quvurdan o'tmaydi: klapan, taqillash va vizillash alohida.
  if (v.tick || v.knock) {
    const click = filter(burst(0.006, 0.0011, r), 'band', 4300, 1.2)
    const clack = filter(burst(0.012, 0.0024, r), 'band', 1650, 1.6)
    const [ga, gb] = [v.tick * (load ? 0.55 : 0.9), v.knock * (load ? 1.5 : 1.15)]
    for (let c = 0; c < cycles; c++)
      for (let k = 0; k < n; k++) {
        const at = Math.floor((c + (k + 0.37 + (r() - 0.5) * 0.05) / n) * cycle)
        const [a, b] = [ga * (0.4 + 0.6 * r()), gb * (0.35 + 0.65 * r())]
        if (a) for (let i = 0; i < click.length; i++) x[(at + i) % length] += click[i] * a
        if (b) for (let i = 0; i < clack.length; i++) x[(at + i) % length] += clack[i] * b
      }
  }
  if (v.whine[1]) {
    // Halqada butun son marta tebranadi: chok qolmaydi.
    const turns = Math.round((v.whine[0] * rpm * length) / 60 / RATE)
    const gain = v.whine[1] * 0.3 * (load ? 1 : 0.55) * Math.min(1, 0.25 + rpm / 6500)
    const wobble = Math.max(2, Math.round((length / RATE) * 5))
    for (let i = 0; i < length; i++) {
      const p = (6.283185307 * turns * i) / length + 0.5 * Math.sin((6.283185307 * wobble * i) / length)
      x[i] += gain * (Math.sin(p) + 0.42 * Math.sin(2 * p + 0.7) + 0.16 * Math.sin(3 * p))
    }
  }
  return normalize(x, load ? 0.15 : 0.1, 'rms')
}

/** Halqalar olinadigan aylanishlar; oralig'i pleyer tezligi bilan to'ldiriladi. */
export const engineSteps = (idle: number, redline: number): number[] => [idle, idle * (redline / idle) ** 0.36, idle * (redline / idle) ** 0.68, redline * 0.97]
