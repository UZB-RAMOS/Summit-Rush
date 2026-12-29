import { add, burst, filter, modal, noise, normalize, random, RATE, type Random } from './dsp.ts'

const sec = (s: number) => new Float32Array(Math.round(s * RATE))
const pick = (r: Random, a: number, b: number) => a + (b - a) * r()

/** Mayda donalar yog'ini: shag'al, tomchi. Halqa: chetdan oshgan dona boshidan davom etadi. */
function grains(seconds: number, perSecond: number, seed: number, dona: (r: Random) => { hz: number; q: number; decay: number; gain: number }): Float32Array {
  const r = random(seed)
  const x = sec(seconds)
  for (let k = 0; k < seconds * perSecond; k++) {
    const { hz, q, decay, gain } = dona(r)
    const g = filter(burst(decay * 6, decay, r), 'band', hz, q)
    const at = Math.floor(r() * x.length)
    for (let i = 0; i < g.length; i++) x[(at + i) % x.length] += g[i] * gain
  }
  return x
}
/** Shovqin halqasi, balandligi sekin to'lqinlanadi. */
function breeze(seconds: number, low: number, high: number, swell: number, seed: number): Float32Array {
  const r = random(seed)
  const x = filter(filter(noise(Math.round(seconds * RATE), r), 'low', high, 0.6, 0, 2), 'high', low, 0.6, 0, 2)
  const [p, q] = [r() * 6.283, r() * 6.283]
  for (let i = 0; i < x.length; i++) {
    const t = (i / x.length) * 6.283
    x[i] *= 1 - swell + swell * (0.5 + 0.32 * Math.sin(t + p) + 0.18 * Math.sin(3 * t + q))
  }
  return x
}
function backfire(seed: number, k: number): Float32Array {
  const r = random(seed)
  const x = modal(0.24, [[96 * k, 1, 0.024], [171 * k, 0.7, 0.018], [330 * k, 0.45, 0.012]], r)
  add(x, filter(burst(0.12, 0.008, r), 'band', 900 * k, 0.5), 1.7)
  add(x, filter(burst(0.03, 0.0022, r), 'high', 2400), 0.8)
  return fadeOut(normalize(x, 0.75, 'peak'))
}
/** Gumburlash: past shovqin, bir necha marta kuchayib-pasayib so'nadi. */
function rolling(seconds: number, hz: number, seed: number): Float32Array {
  const r = random(seed)
  const x = filter(filter(noise(Math.round(seconds * RATE), r), 'low', hz, 0.7), 'low', hz * 1.7, 0.6)
  const swells = Array.from({ length: 6 }, (_, i) => [0.08 + i * 0.58 + r() * 0.3, pick(r, 0.45, 1) * 0.8 ** i, pick(r, 0.16, 0.4)])
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE
    let e = 0
    for (const [at, gain, wide] of swells) e += gain * Math.exp(-(((t - at) / (t < at ? wide * 0.35 : wide * 1.6)) ** 2))
    x[i] *= e * Math.min(1, t * 60)
  }
  return x
}
/** Oxirgi choragida jimga tushadi: «chirt» etib uzilmaydi. */
function fadeOut(x: Float32Array): Float32Array {
  const n = x.length >> 2
  for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n
  return x
}
/** Halqa ustiga sochilgan zarbalar: har biri boshqa joyda, boshqa kuchda; oxiridan oshgani boshidan davom etadi. */
function strew(x: Float32Array, count: number, r: Random, one: (r: Random, i: number) => Float32Array, gain: (r: Random) => number): Float32Array {
  for (let k = 0; k < count; k++) {
    const g = one(r, k)
    const a = gain(r)
    // Teng oraliqda emas, lekin uzoq jimlik ham bo'lmaydi.
    const at = Math.floor(((k + r() * 1.6) / count) * x.length)
    for (let i = 0; i < g.length; i++) x[(at + i) % x.length] += g[i] * a
  }
  return x
}
/** Shamolning uvillashi: tor yo'lakdagi shovqin, ohangi sekin ko'tarilib-tushadi. Ikkinchi aylanishi yoziladi, chok qolmaydi. */
function moan(seconds: number, hz: number, wide: number, seed: number): Float32Array {
  const r = random(seed)
  const n = Math.round(seconds * RATE)
  const [src, x] = [noise(n, r), new Float32Array(n)]
  const [p, q, s] = [r() * 6.283, r() * 6.283, r() * 6.283]
  let [low, band] = [0, 0]
  for (let i = 0; i < n * 2; i++) {
    const t = ((i % n) / n) * 6.283
    const k = 0.5 + 0.3 * Math.sin(t + p) + 0.14 * Math.sin(2 * t + q) + 0.08 * Math.sin(5 * t + s)
    const f = 2 * Math.sin((3.14159 * hz * (1 - wide + 2 * wide * k)) / RATE)
    low += f * band
    const high = src[i % n] - low - 0.045 * band
    band += f * high
    if (i >= n) x[i - n] = band * (0.12 + k ** 2.2)
  }
  return x
}
const heavy = (r: Random) => 0.15 + r() ** 5 * 1.6

/** Tanga: ikki tanga bir-biriga tegishi. Uchta varianti bor, ketma-ket olinganda bir xil takrorlanmaydi. */
function coin(variant: number): Float32Array {
  const r = random(40 + variant)
  const k = [1, 1.09, 0.94][variant]
  const x = modal(0.34, [[3150 * k, 0.5, 0.05], [4870 * k, 0.42, 0.07], [6420 * k, 0.3, 0.045], [8130 * k, 0.2, 0.03], [10350 * k, 0.12, 0.02]], r)
  add(x, modal(0.26, [[3390 * k, 0.4, 0.06], [5310 * k, 0.3, 0.05], [7240 * k, 0.2, 0.035]], r), 0.8, Math.round(0.028 * RATE))
  add(x, filter(burst(0.02, 0.0015, r), 'high', 3000), 0.8)
  return normalize(x, 0.6, 'peak')
}

export const EFFECTS = {
  coin0: () => coin(0),
  coin1: () => coin(1),
  coin2: () => coin(2),
  /** Bir hovuch tanga: nazorat nuqtasi, sotib olish, marra. */
  coins: () => {
    const r = random(50)
    const x = sec(0.95)
    for (let i = 0; i < 9; i++) add(x, coin(i % 3), pick(r, 0.35, 1) * (1 - i * 0.06), Math.round((0.02 + (i / 9) ** 1.25 * 0.6 + r() * 0.02) * RATE))
    return normalize(x, 0.7, 'peak')
  },
  /** Kanistr: yupqa temir idishning do'q etishi. */
  can: () => {
    const r = random(60)
    const x = modal(0.42, [[212, 0.9, 0.05], [388, 0.7, 0.06], [571, 0.45, 0.05], [934, 0.35, 0.04], [1430, 0.2, 0.03], [2210, 0.12, 0.02]], r)
    add(x, filter(burst(0.05, 0.006, r), 'band', 1600, 0.7), 0.9)
    add(x, modal(0.25, [[240, 0.5, 0.035], [430, 0.4, 0.04], [1010, 0.2, 0.025]], r), 0.6, Math.round(0.11 * RATE))
    return normalize(x, 0.7, 'peak')
  },
  /** Taxta qirsillashi: quruq yog'ochning qisqa, qo'pol yorilishi. */
  crack: () => {
    const r = random(70)
    const x = modal(0.3, [[287, 0.7, 0.03], [451, 0.6, 0.026], [690, 0.5, 0.02], [1120, 0.4, 0.014], [1790, 0.25, 0.01]], r)
    add(x, filter(burst(0.06, 0.005, r), 'band', 1900, 0.7), 1.4)
    // Tolalar ketma-ket uziladi: oralig'i borgan sari qisqaradi.
    for (let i = 0; i < 7; i++) add(x, filter(burst(0.02, pick(r, 0.0015, 0.004), r), 'band', pick(r, 900, 3400), 1.1), pick(r, 0.4, 1), Math.round((0.02 + 0.2 * (1 - (1 - i / 7) ** 1.7)) * RATE))
    return normalize(x, 0.7, 'peak')
  },
  /** Ko'prik qulashi: to'sin sinadi, taxtalar birin-ketin jarga tushadi. */
  collapse: () => {
    const r = random(80)
    const x = sec(1.9)
    add(x, modal(0.5, [[164, 1, 0.05], [287, 0.8, 0.045], [451, 0.6, 0.03], [690, 0.5, 0.025], [1120, 0.35, 0.018]], r), 1)
    add(x, filter(burst(0.18, 0.018, r), 'band', 1200, 0.6), 1.7)
    add(x, EFFECTS.crack(), 0.9, Math.round(0.07 * RATE))
    for (let i = 0; i < 22; i++) {
      const k = pick(r, 0.75, 1.35)
      const at = Math.round((0.16 + (i / 22) ** 0.9 * 1.25 + r() * 0.06) * RATE)
      add(x, modal(0.14, [[210 * k, 0.8, 0.026], [372 * k, 0.6, 0.022], [604 * k, 0.4, 0.016], [1010 * k, 0.25, 0.01]], r), pick(r, 0.25, 0.75) * (1 - i / 34), at)
      add(x, filter(burst(0.03, 0.004, r), 'band', pick(r, 900, 2600), 0.8), pick(r, 0.15, 0.5) * (1 - i / 34), at)
    }
    return normalize(x, 0.85, 'peak')
  },
  /** Mashina yerga tushishi: osma va shinaning bo'g'iq zarbasi. */
  land: () => {
    const r = random(90)
    const x = sec(0.4)
    for (let i = 0; i < x.length; i++) {
      const t = i / RATE
      x[i] = Math.sin(6.283 * (46 * t + 1.5 * (1 - Math.exp(-t * 26)))) * Math.exp(-t * 15) * Math.min(1, t * 400)
    }
    add(x, filter(burst(0.16, 0.022, r), 'low', 420), 1.4)
    add(x, filter(burst(0.2, 0.03, r), 'band', 900, 0.6), 0.35, 200)
    add(x, modal(0.2, [[318, 0.3, 0.025], [547, 0.2, 0.018], [1290, 0.1, 0.012]], r), 0.6, Math.round(0.02 * RATE))
    return normalize(x, 0.85, 'peak')
  },
  /** Kuzov tosh yoki yerga urilishi. */
  crunch: () => {
    const r = random(100)
    const x = modal(0.6, [[143, 1, 0.05], [264, 0.7, 0.06], [473, 0.5, 0.05], [887, 0.35, 0.05], [1530, 0.25, 0.035], [2610, 0.14, 0.025]], r)
    add(x, filter(burst(0.3, 0.05, r), 'band', 1500, 0.5), 1.1)
    for (let i = 0; i < 14; i++) add(x, filter(burst(0.05, pick(r, 0.003, 0.012), r), 'band', pick(r, 700, 3600), 1.6), pick(r, 0.3, 1.1), Math.round(r() * 0.32 * RATE))
    return normalize(x, 0.85, 'peak')
  },
  /** Halokat: katta zarba, temir ezilishi va oyna sochilishi. */
  crash: () => {
    const r = random(110)
    const x = sec(1.5)
    add(x, EFFECTS.land(), 1.1)
    add(x, EFFECTS.crunch(), 1)
    add(x, EFFECTS.crunch(), 0.55, Math.round(0.17 * RATE))
    for (let i = 0; i < 46; i++) add(x, modal(0.16, [[pick(r, 3200, 9000), 0.5, pick(r, 0.008, 0.03)], [pick(r, 5000, 12000), 0.3, 0.012]], r), pick(r, 0.05, 0.26) * (1 - i / 60), Math.round((0.05 + (i / 46) ** 1.6 * 1.1 + r() * 0.05) * RATE))
    return normalize(x, 0.9, 'peak')
  },
  /** Taxta yo'l yoki po'lat plita choki ustidan o'tish. */
  plank: () => {
    const r = random(120)
    const x = modal(0.16, [[131, 1, 0.022], [226, 0.6, 0.02], [405, 0.35, 0.014], [820, 0.15, 0.008]], r)
    add(x, filter(burst(0.02, 0.003, r), 'low', 1400), 0.5)
    return normalize(x, 0.6, 'peak')
  },
  plate: () => {
    const r = random(130)
    const x = modal(0.24, [[172, 0.9, 0.03], [311, 0.6, 0.04], [742, 0.3, 0.035], [1380, 0.16, 0.025], [2350, 0.08, 0.02]], r)
    add(x, filter(burst(0.02, 0.003, r), 'band', 1500, 0.7), 0.5)
    return normalize(x, 0.6, 'peak')
  },
  /** Qism o'rnatish: kalitning tishli shiqirlashi. */
  ratchet: () => {
    const r = random(140)
    const x = sec(0.5)
    for (let i = 0; i < 6; i++) {
      const at = Math.round((0.01 + i * 0.062 + r() * 0.006) * RATE)
      add(x, modal(0.05, [[1870, 0.5, 0.006], [3140, 0.5, 0.005], [5260, 0.3, 0.004]], r), pick(r, 0.6, 1), at)
      add(x, filter(burst(0.02, 0.002, r), 'high', 1800), 0.6, at)
    }
    return normalize(x, 0.5, 'peak')
  },
  /** Uzoqdagi mushak: bo'g'iq gumburlash, ketidan mayda qarsillash. */
  firework: () => {
    const r = random(170)
    const x = sec(1.5)
    add(x, filter(burst(0.5, 0.09, r), 'low', 240, 0.7), 1.6)
    add(x, filter(burst(0.12, 0.02, r), 'band', 700, 0.6), 0.6)
    for (let i = 0; i < 46; i++) add(x, filter(burst(0.012, 0.0022, r), 'band', pick(r, 1800, 4600), 0.8), pick(r, 0.08, 0.34) * (1 - i / 60), Math.round((0.22 + r() * 0.95) * RATE))
    return normalize(x, 0.6, 'peak')
  },
  /** Gaz qo'yilganda quvurda yonib ketgan benzin: qisqa qarsillash. Uchta varianti bor. */
  pop0: () => backfire(400, 1),
  pop1: () => backfire(401, 1.25),
  pop2: () => backfire(402, 0.82),
  /** Turbina klapani: ortiqcha havo «pshsh» etib chiqadi. */
  sigh: () => {
    const r = random(410)
    const x = noise(Math.round(0.42 * RATE), r)
    const high = filter(x.slice(), 'band', 4600, 0.8)
    const low = filter(x, 'band', 2100, 0.8)
    for (let i = 0; i < x.length; i++) {
      const t = i / x.length
      x[i] = (high[i] * (1 - t) ** 2.2 + low[i] * t * (1 - t) ** 1.4 * 1.6) * Math.min(1, i / 90)
    }
    return fadeOut(normalize(x, 0.6, 'peak'))
  },
  /** Klapansiz turbina: havo parraklarga qaytib uriladi, «tu-tu-tu» etib sekinlashadi. */
  flutter: () => {
    const r = random(420)
    const x = sec(0.62)
    let at = 0.005
    for (let i = 0; i < 11 && at < 0.55; i++) {
      add(x, filter(burst(0.045, 0.009, r), 'band', 2500 - i * 95, 1.1), (1 - i / 13) * pick(r, 0.85, 1.1), Math.round(at * RATE))
      add(x, filter(burst(0.03, 0.006, r), 'low', 620), 0.7 * (1 - i / 13), Math.round(at * RATE))
      at += 0.031 + i * 0.0032
    }
    return fadeOut(normalize(x, 0.6, 'peak'))
  },
  /** Nitro yonishi: bo'g'iq «vuh», ustida gaz shuvillashi ko'tariladi. */
  ignite: () => {
    const r = random(430)
    const x = sec(0.75)
    for (let i = 0; i < x.length; i++) { const t = i / RATE; x[i] = Math.sin(6.283 * (38 * t + 3.4 * (1 - Math.exp(-t * 9)))) * Math.exp(-t * 6.5) * Math.min(1, t * 90) * 0.9 }
    const gas = filter(filter(noise(x.length, r), 'high', 900), 'low', 6200)
    for (let i = 0; i < x.length; i++) { const t = i / x.length; x[i] += gas[i] * 0.75 * Math.min(1, t * 7) * (1 - t) ** 1.3 }
    add(x, filter(burst(0.2, 0.03, r), 'low', 380), 1.3)
    return fadeOut(normalize(x, 0.85, 'peak'))
  },
  /** Nitro tugashi: trubkada qolgan gaz chiqib ketadi. */
  purge: () => {
    const r = random(440)
    const x = filter(noise(Math.round(0.34 * RATE), r), 'high', 3200)
    for (let i = 0; i < x.length; i++) { const t = i / x.length; x[i] *= Math.min(1, i / 60) * (1 - t) ** 2.6 }
    return fadeOut(normalize(x, 0.45, 'peak'))
  },
  /** Yaqin momaqaldiroq: quruq qarsillash, ketidan pasayib boruvchi gumburlash. */
  thunder: () => {
    const r = random(300)
    const x = sec(4.2)
    for (let i = 0; i < 26; i++) add(x, filter(burst(0.09, pick(r, 0.004, 0.02), r), 'band', pick(r, 500, 2600), 0.6), pick(r, 0.5, 1.5) * (1 - i / 34), Math.round((i / 26) ** 1.4 * 0.42 * RATE))
    add(x, rolling(4, 170, 301), 1.5, Math.round(0.05 * RATE))
    return fadeOut(normalize(x, 0.9, 'peak'))
  },
  /** Uzoqdagi momaqaldiroq: faqat bo'g'iq gumburlash. */
  rumble: () => fadeOut(normalize(rolling(4.6, 110, 310), 0.8, 'peak')),
  /** Tugma: yengil mexanik chertish. */
  tick: () => {
    const r = random(150)
    const x = modal(0.05, [[1240, 0.5, 0.004], [2480, 0.35, 0.003]], r)
    add(x, filter(burst(0.012, 0.0012, r), 'band', 2600, 0.8), 0.9)
    return normalize(x, 0.35, 'peak')
  },
  /** Starter: uch-to'rt marta aylantirish, keyin o't olish. */
  starter: () => {
    const r = random(160)
    const x = sec(0.62)
    for (let i = 0; i < 5; i++) {
      const at = Math.round((0.01 + i * 0.096 + r() * 0.008) * RATE)
      add(x, filter(burst(0.085, 0.026, r), 'band', 520 + i * 26, 0.8), 0.9, at)
      add(x, modal(0.07, [[94, 0.7, 0.02], [410, 0.25, 0.012], [1150, 0.1, 0.008]], r), 0.8, at)
    }
    return normalize(x, 0.5, 'peak')
  },

  // Halqalar: tezlikka qarab balandligi o'zgaradi.
  smooth: () => normalize(add(filter(noise(RATE * 2, random(200)), 'band', 720, 0.5, 0, 2), grains(2, 160, 201, (r) => ({ hz: pick(r, 900, 2600), q: 1, decay: 0.0012, gain: heavy(r) * 0.5 }))), 0.1, 'rms'),
  gravel: () => normalize(add(filter(noise(RATE * 2, random(210)), 'band', 380, 0.6, 0, 2), grains(2, 420, 211, (r) => ({ hz: pick(r, 500, 3400), q: 1.4, decay: pick(r, 0.0008, 0.004), gain: heavy(r) * 2.2 })), 1), 0.1, 'rms'),
  powder: () => normalize(add(filter(noise(RATE * 2, random(220)), 'band', 560, 0.5, 0, 2), grains(2, 300, 221, (r) => ({ hz: pick(r, 300, 1500), q: 0.9, decay: pick(r, 0.003, 0.009), gain: heavy(r) * 0.9 }))), 0.1, 'rms'),
  splash: () => normalize(add(filter(noise(RATE * 2, random(230)), 'band', 2300, 0.4, 0, 2), grains(2, 260, 231, (r) => ({ hz: pick(r, 700, 4200), q: 1.2, decay: pick(r, 0.002, 0.008), gain: heavy(r) * 1.4 }))), 0.1, 'rms'),
  scrub: () => normalize(grains(1.5, 900, 240, (r) => ({ hz: pick(r, 620, 1500), q: 2.2, decay: pick(r, 0.003, 0.008), gain: heavy(r) })), 0.12, 'rms'),
  wind: () => normalize(breeze(7, 90, 520, 0.75, 250), 0.09, 'rms'),
  gusts: () => normalize(breeze(9, 160, 1100, 0.95, 260), 0.09, 'rms'),
  /** Turbo: yuqori bosimli havo shuvillashi. */
  jet: () => normalize(add(breeze(3, 700, 5200, 0.12, 280), breeze(3, 120, 420, 0.3, 281), 0.8), 0.1, 'rms'),
  rain: () => normalize(add(breeze(4, 1800, 7000, 0.15, 270), grains(4, 520, 271, (r) => ({ hz: pick(r, 1500, 7000), q: 1.6, decay: pick(r, 0.0008, 0.003), gain: heavy(r) * 2.4 }))), 0.08, 'rms'),
  /** Turbina hushtagi: tezlashgani sari ingichkalashadi. */
  spool: () => {
    const x = filter(noise(RATE * 2, random(340)), 'band', 2600, 5, 0, 2)
    normalize(x, 0.12, 'rms')
    for (let i = 0; i < x.length; i++) x[i] += 0.09 * Math.sin((6.283185307 * 2600 * i) / RATE + 0.8 * Math.sin((6.283185307 * 11 * i) / RATE)) + 0.035 * Math.sin((6.283185307 * 3911 * i) / RATE)
    return normalize(x, 0.08, 'rms')
  },
  /** Salon ichidan yomg'ir: tomga tinimsiz urilayotgan tomchilar, bo'g'iq va iliq gumburlash. */
  drum: () => normalize(add(breeze(5, 90, 520, 0.3, 350), grains(5, 330, 351, (r) => ({ hz: pick(r, 170, 760), q: 1.5, decay: pick(r, 0.004, 0.014), gain: heavy(r) * 2.1 })), 1.25), 0.09, 'rms'),
  /** Alohida eshitiladigan tomchilar: ba'zisi tom temiriga «tuk», ba'zisi oynaga «tik» etadi. */
  drips: () => {
    const r = random(360)
    const x = strew(sec(6), 118, r, (q) => {
      if (q() < 0.42) {
        const k = pick(q, 0.8, 1.35)
        const g = modal(0.09, [[1980 * k, 0.42, 0.006], [3120 * k, 0.24, 0.004], [880 * k, 0.4, 0.008]], q)
        return add(g, filter(burst(0.012, 0.0014, q), 'band', 2600 * k, 0.8), 0.7)
      }
      const k = pick(q, 0.72, 1.4)
      const g = modal(0.13, [[262 * k, 1, 0.016], [437 * k, 0.6, 0.013], [791 * k, 0.34, 0.009], [1340 * k, 0.16, 0.006]], q)
      return add(g, filter(burst(0.016, 0.0022, q), 'band', 1200 * k, 0.8), 0.55)
    }, (q) => 0.22 + 0.9 * q() ** 2.4)
    return normalize(x, 0.075, 'rms')
  },
  /** Salon ichidan do'l: muz donalari tomga taqillaydi, temir jaranglaydi. */
  knock: () => {
    const r = random(370)
    const x = strew(sec(5), 210, r, (q) => {
      const k = pick(q, 0.7, 1.5)
      const g = modal(0.16, [[318 * k, 0.9, 0.02], [655 * k, 0.7, 0.022], [1187 * k, 0.45, 0.018], [2240 * k, 0.24, 0.01], [3630 * k, 0.12, 0.006]], q)
      return add(g, filter(burst(0.012, 0.0013, q), 'band', 2500, 0.7), 1.1)
    }, (q) => 0.16 + 1.1 * q() ** 3)
    return normalize(add(x, breeze(5, 200, 900, 0.3, 371), 0.35), 0.09, 'rms')
  },
  /** Qum yoki quruq qorning kuzov va oynaga ishqalanishi. */
  grit: () => normalize(add(breeze(4, 1900, 5600, 0.7, 380), grains(4, 620, 381, (r) => ({ hz: pick(r, 2200, 7200), q: 1.8, decay: pick(r, 0.0006, 0.002), gain: heavy(r) * 1.6 })), 0.8), 0.07, 'rms'),
  /** Bo'ronning uvillashi: ikki ohang, bir-biriga urilib. */
  howl: () => normalize(add(moan(11, 330, 0.42, 390), moan(11, 545, 0.38, 391), 0.6), 0.08, 'rms'),
  /** Oyna tozalagich: rezinaning ho'l oynadagi yumshoq surilishi, burilishda yengil «duk». */
  wipe: () => {
    const r = random(395)
    const x = filter(filter(noise(Math.round(0.5 * RATE), r), 'band', 1150, 0.9), 'low', 2600)
    for (let i = 0; i < x.length; i++) { const t = i / x.length; x[i] *= Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 1.4 * (0.72 + 0.28 * Math.sin(6.283 * 23 * t * 0.5)) }
    add(x, modal(0.09, [[118, 0.8, 0.018], [236, 0.4, 0.012]], r), 0.28)
    return fadeOut(normalize(x, 0.4, 'peak'))
  },
  /** Do'l: tomga va yo'lga urilgan qattiq donalar. */
  pelt: () => normalize(add(breeze(3, 900, 4200, 0.2, 320), grains(3, 300, 321, (r) => ({ hz: pick(r, 700, 3800), q: 3, decay: pick(r, 0.002, 0.007), gain: heavy(r) * 4 })), 1), 0.09, 'rms'),
  /** Tungi chigirtkalar: bir necha tasi har xil ohangda, navbat bilan. */
  crickets: () => {
    const r = random(330)
    const x = sec(6)
    for (let k = 0; k < 5; k++) {
      const hz = pick(r, 3700, 4900)
      const every = [0.6, 0.75, 1, 1.2, 1.5][k]
      const gain = pick(r, 0.25, 1)
      const phase = r() * every
      for (let n = 0; n < Math.round(6 / every); n++)
        for (let p = 0; p < 3; p++) {
          const at = Math.floor((phase + n * every + p * 0.062) * RATE)
          for (let i = 0; i < 0.042 * RATE; i++) x[(at + i) % x.length] += Math.sin((6.283185 * hz * i) / RATE) * Math.sin((i / (0.042 * RATE)) * 3.1416) ** 2 * gain * (0.7 + 0.3 * p / 2)
        }
    }
    return normalize(x, 0.05, 'rms')
  },
} satisfies Record<string, () => Float32Array>
export type EffectName = keyof typeof EFFECTS
export const LOOPS = ['smooth', 'gravel', 'powder', 'splash', 'scrub', 'wind', 'gusts', 'rain', 'jet', 'pelt', 'drum', 'drips', 'knock', 'grit', 'howl', 'crickets', 'spool'] as const satisfies readonly EffectName[]
export type LoopName = (typeof LOOPS)[number]
