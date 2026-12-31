import { THEMES, type Art } from './premium.ts'

/**
 * Tuning: faqat ko'rinish. Tezlik, tishlashish va benzinga ta'sir qilmaydi.
 * Oddiy qismlar o'yin tangasiga, noyoblari (`gems`) yo'ldan yig'ilgan olmosga olinadi.
 * Bo'sh id ('') — mashinaning zavod holati.
 */
export const SLOTS = [
  'paint', 'stripe', 'ink', 'tint',
  'front', 'hood', 'skirts', 'arches', 'roof', 'spoiler', 'rear', 'exhaust', 'stance', 'plate',
  'wheels', 'rim', 'size', 'tyre', 'caliper',
  'lamps', 'neon', 'smoke', 'helmet',
] as const
export type Slot = (typeof SLOTS)[number]
export type Style = Record<Slot, string>
export const FACTORY = Object.fromEntries(SLOTS.map((s) => [s, ''])) as Style

export interface Part {
  id: string
  name: string
  /** Tangadagi narxi; noyob qismda 0. */
  price: number
  /** Noyob qism: faqat olmosga sotiladi. */
  gems?: number
  /** Mavsum qismi (oy, 1–12): sotilmaydi, Premium darajasida beriladi va hamma mashinaga yaraydi. */
  season?: number
}
/** art — mavsum naqshi, tones — uning ranglari. */
export interface Stripe extends Part { art?: Art; tones?: [number, number, number] }
export interface Paint extends Part {
  /** sRGB. */
  color: number
  /** Qiya qaraganda ko'rinadigan ikkinchi rang (sadaf bo'yoq). */
  shift?: number
  /** chrome — ko'zgudek metall, stars — ichida yulduzdek yaltiroq donalar. */
  finish: 'gloss' | 'metal' | 'matte' | 'pearl' | 'chrome' | 'stars'
}
export interface Tint extends Part {
  color: number
  opacity: number
  /** Ko'zguli parda: aks kuchi. */
  mirror?: number
}
export interface Wheels extends Part { style: 'fork' | 'blade' | 'twin' | 'disc' | 'star' | 'mesh' | 'turbine' | 'facet'; count: number }
/** to — ikkinchi rang: neon va tutun ikkalasi orasida sekin almashadi. */
export interface Tone extends Part { color: number; to?: number }

export const PAINTS: Paint[] = [
  { id: 'qor', name: 'Qor', price: 400, color: 0xeceef0, finish: 'gloss' },
  { id: 'tun', name: 'Tun', price: 400, color: 0x17181c, finish: 'gloss' },
  { id: 'kumush', name: 'Kumush', price: 600, color: 0xa9b0b8, finish: 'metal' },
  { id: 'grafit', name: 'Grafit', price: 600, color: 0x4b5159, finish: 'metal' },
  { id: 'anor', name: 'Anor', price: 600, color: 0xa3101f, finish: 'metal' },
  { id: 'orik', name: 'Oʻrik', price: 600, color: 0xe8701a, finish: 'gloss' },
  { id: 'zafar', name: 'Zaʼfaron', price: 600, color: 0xeaa80e, finish: 'gloss' },
  { id: 'limon', name: 'Limon', price: 600, color: 0xb6d21c, finish: 'gloss' },
  { id: 'yalpiz', name: 'Yalpiz', price: 600, color: 0x7cc9ab, finish: 'gloss' },
  { id: 'zumrad', name: 'Zumrad', price: 700, color: 0x0c7a4e, finish: 'metal' },
  { id: 'feruza', name: 'Feruza', price: 700, color: 0x12a0a8, finish: 'metal' },
  { id: 'lojuvard', name: 'Lojuvard', price: 700, color: 0x1f47ad, finish: 'metal' },
  { id: 'binafsha', name: 'Binafsha', price: 700, color: 0x5d35a6, finish: 'metal' },
  { id: 'atirgul', name: 'Atirgul', price: 700, color: 0xe0688f, finish: 'gloss' },
  { id: 'mat-komir', name: 'Koʻmir, mat', price: 1000, color: 0x33363a, finish: 'matte' },
  { id: 'mat-zaytun', name: 'Zaytun, mat', price: 1000, color: 0x5f6642, finish: 'matte' },
  { id: 'mat-qum', name: 'Qum, mat', price: 1000, color: 0xb29a72, finish: 'matte' },
  { id: 'tovus', name: 'Tovus, sadaf', price: 2000, color: 0x0b6f8f, shift: 0x7a2fb8, finish: 'pearl' },
  { id: 'shafaq', name: 'Shafaq, sadaf', price: 2000, color: 0xb4245c, shift: 0xf0a030, finish: 'pearl' },
  { id: 'oqshom', name: 'Oqshom, sadaf', price: 2000, color: 0x3a2a9a, shift: 0x16b38a, finish: 'pearl' },
  { id: 'xrom', name: 'Xrom', price: 0, gems: 25, color: 0xe9eef4, finish: 'chrome' },
  { id: 'tilla', name: 'Tilla', price: 0, gems: 30, color: 0xf0b23a, finish: 'chrome' },
  { id: 'kahkashon', name: 'Kahkashon', price: 0, gems: 35, color: 0x24107a, shift: 0x0fb7d8, finish: 'stars' },
  // Yangi ranglar doim oxiriga qo'shiladi; garajda ular oddiy ranglar yonida ko'rinadi.
  { id: 'neon-yashil', name: 'Neon yashil', price: 900, color: 0x2ee65a, finish: 'gloss' },
  { id: 'maysa', name: 'Maysa', price: 600, color: 0x3f9b2f, finish: 'gloss' },
  { id: 'archa', name: 'Archa', price: 700, color: 0x0d4a2b, finish: 'metal' },
  { id: 'osmon', name: 'Osmon', price: 600, color: 0x4aa8ee, finish: 'gloss' },
  { id: 'dengiz', name: 'Dengiz', price: 700, color: 0x0e2f6e, finish: 'metal' },
  { id: 'olcha', name: 'Olcha', price: 700, color: 0x6b0a24, finish: 'metal' },
  { id: 'olov-qizil', name: 'Olov', price: 600, color: 0xe3190f, finish: 'gloss' },
  { id: 'quyosh', name: 'Quyosh', price: 600, color: 0xffd91a, finish: 'gloss' },
  { id: 'fuksiya', name: 'Fuksiya', price: 900, color: 0xe0189a, finish: 'gloss' },
  { id: 'qahva', name: 'Qahva', price: 600, color: 0x5a3422, finish: 'metal' },
  { id: 'sutrang', name: 'Sutrang', price: 600, color: 0xe6dcc6, finish: 'gloss' },
  { id: 'mat-qizil', name: 'Qizil, mat', price: 1000, color: 0x9c1a1c, finish: 'matte' },
  { id: 'mat-kok', name: 'Koʻk, mat', price: 1000, color: 0x24467e, finish: 'matte' },
  { id: 'mat-yashil', name: 'Yashil, mat', price: 1000, color: 0x24603c, finish: 'matte' },
  { id: 'zilol', name: 'Zilol, sadaf', price: 2000, color: 0x0fae6e, shift: 0x1a6fe0, finish: 'pearl' },
]

/** Zavod oynasi — to'q parda. */
export const TINTS: Tint[] = [
  { id: 'tiniq', name: 'Pardasiz', price: 150, color: 0x050608, opacity: 0.4 },
  { id: 'yengil', name: 'Yengil', price: 250, color: 0x040506, opacity: 0.66 },
  { id: 'qora', name: 'Toʻliq qora', price: 400, color: 0x010102, opacity: 0.97 },
  { id: 'kok', name: 'Koʻk koʻzgu', price: 900, color: 0x0b2c55, opacity: 0.94, mirror: 1 },
  { id: 'oltin', name: 'Oltin koʻzgu', price: 900, color: 0x5a3a0a, opacity: 0.94, mirror: 1 },
  { id: 'olov', name: 'Olov koʻzgu', price: 900, color: 0x5c1408, opacity: 0.94, mirror: 1 },
]

export const WHEELS: Wheels[] = [
  { id: 'yulduz', name: 'Yulduz', price: 700, style: 'star', count: 5 },
  { id: 'ayri', name: 'Ayri', price: 700, style: 'fork', count: 6 },
  { id: 'qosh', name: 'Qoʻsh', price: 700, style: 'twin', count: 6 },
  { id: 'tor', name: 'Toʻr', price: 900, style: 'mesh', count: 12 },
  { id: 'tig', name: 'Tigʻ', price: 900, style: 'blade', count: 11 },
  { id: 'parrak', name: 'Parrak', price: 1100, style: 'turbine', count: 11 },
  { id: 'likop', name: 'Likop', price: 500, style: 'disc', count: 8 },
  { id: 'qirra', name: 'Qirrali', price: 0, gems: 20, style: 'facet', count: 7 },
]

export const RIMS: Tone[] = [
  { id: 'kumush', name: 'Kumush', price: 200, color: 0xb4b9be },
  { id: 'qora', name: 'Qora', price: 300, color: 0x24262a },
  { id: 'bronza', name: 'Bronza', price: 400, color: 0x8a5a2c },
  { id: 'oltin', name: 'Oltin', price: 600, color: 0xd09a2c },
  { id: 'oq', name: 'Oq', price: 300, color: 0xe6e8ea },
  { id: 'qizil', name: 'Qizil', price: 400, color: 0xb51220 },
  { id: 'kok', name: 'Koʻk', price: 400, color: 0x1f52b8 },
  { id: 'muz', name: 'Muz', price: 0, gems: 10, color: 0x9fd6f5 },
  { id: 'pushti', name: 'Pushti tilla', price: 0, gems: 10, color: 0xffd6d0 },
]

export const SPOILERS: Part[] = [
  { id: 'yoq', name: 'Spoylersiz', price: 100 },
  { id: 'lab', name: 'Lab', price: 500 },
  { id: 'dum', name: 'Oʻrdak dumi', price: 800 },
  { id: 'qanot', name: 'Qanot', price: 1400 },
  { id: 'baland', name: 'Baland qanot', price: 2200 },
]

export const NEONS: Tone[] = [
  { id: 'feruza', name: 'Feruza', price: 1200, color: 0x18e0ff },
  { id: 'binafsha', name: 'Binafsha', price: 1200, color: 0x9a3cff },
  { id: 'atirgul', name: 'Atirgul', price: 1200, color: 0xff2f8e },
  { id: 'olov', name: 'Olov', price: 1200, color: 0xff5a14 },
  { id: 'zumrad', name: 'Zumrad', price: 1200, color: 0x22ff88 },
  { id: 'oq', name: 'Oq', price: 1200, color: 0xdfe9ff },
  { id: 'kamalak', name: 'Kamalak', price: 3000, color: 0xffffff },
  { id: 'billur', name: 'Billur', price: 0, gems: 15, color: 0xbff0ff, to: 0x1f7dff },
  { id: 'tilla', name: 'Tilla', price: 0, gems: 15, color: 0xffd070, to: 0xff7a08 },
  { id: 'kahkashon', name: 'Kahkashon', price: 0, gems: 15, color: 0xa02cff, to: 0x10d8ff },
]

export const LAMPS: Tone[] = [
  { id: 'muz', name: 'Muz', price: 500, color: 0x9fd0ff },
  { id: 'kehribar', name: 'Kahrabo', price: 500, color: 0xffb02e },
  { id: 'binafsha', name: 'Binafsha', price: 700, color: 0xb07cff },
  { id: 'zumrad', name: 'Zumrad', price: 700, color: 0x6dffb0 },
]

export const CALIPERS: Tone[] = [
  { id: 'qizil', name: 'Qizil', price: 200, color: 0xc01218 },
  { id: 'sariq', name: 'Sariq', price: 200, color: 0xe8c21a },
  { id: 'kok', name: 'Koʻk', price: 200, color: 0x1668d8 },
  { id: 'yashil', name: 'Yashil', price: 200, color: 0x3fae2a },
  { id: 'orik', name: 'Oʻrik', price: 200, color: 0xe8701a },
  { id: 'oq', name: 'Oq', price: 200, color: 0xe6e8ea },
]

/** Kuzovdagi naqsh. */
export const STRIPES: Stripe[] = [
  { id: 'poyga', name: 'Qoʻsh chiziq', price: 600 },
  { id: 'yakka', name: 'Yakka chiziq', price: 500 },
  { id: 'yon', name: 'Yon chiziq', price: 500 },
  { id: 'raqam', name: 'Poyga raqami', price: 700 },
  { id: 'shaxmat', name: 'Shaxmat', price: 900 },
  { id: 'tog', name: 'Togʻlar', price: 1200 },
  { id: 'olov', name: 'Alanga', price: 1500 },
  { id: 'adras', name: 'Adras', price: 1800 },
  { id: 'qirra', name: 'Qirralar', price: 0, gems: 20 },
  { id: 'suzani', name: 'Suzani', price: 0, gems: 20 },
  { id: 'yulduz', name: 'Yulduzlar', price: 0, gems: 25 },
]

export const INKS: Tone[] = [
  { id: 'oq', name: 'Oq', price: 150, color: 0xf0f1f2 },
  { id: 'qora', name: 'Qora', price: 150, color: 0x121316 },
  { id: 'kumush', name: 'Kumush', price: 200, color: 0x9aa1a9 },
  { id: 'oltin', name: 'Oltin', price: 300, color: 0xd6a02a },
  { id: 'qizil', name: 'Qizil', price: 200, color: 0xc4121c },
  { id: 'orik', name: 'Oʻrik', price: 200, color: 0xf07818 },
  { id: 'yashil', name: 'Yashil', price: 200, color: 0x22a052 },
  { id: 'feruza', name: 'Feruza', price: 200, color: 0x14aab4 },
  { id: 'kok', name: 'Koʻk', price: 200, color: 0x1d55c8 },
  { id: 'atirgul', name: 'Atirgul', price: 200, color: 0xe85a92 },
]

export const FRONTS: Part[] = [
  { id: 'yoq', name: 'Labsiz', price: 100 },
  { id: 'lab', name: 'Old lab', price: 700 },
  { id: 'poyga', name: 'Poyga labi', price: 1500 },
  { id: 'temir', name: 'Temir bamper', price: 1300 },
]
export const HOODS: Part[] = [
  { id: 'karbon', name: 'Karbon', price: 900 },
  { id: 'panjara', name: 'Panjarali', price: 800 },
  { id: 'havo', name: 'Havo olgich', price: 1100 },
  { id: 'motor', name: 'Ochiq motor', price: 2600 },
]
export const SKIRTS: Part[] = [
  { id: 'yoq', name: 'Labsiz', price: 100 },
  { id: 'lab', name: 'Ostona labi', price: 600 },
  { id: 'poyga', name: 'Qanotli', price: 1200 },
  { id: 'quvur', name: 'Temir zina', price: 900 },
]
export const ARCHES: Part[] = [
  { id: 'himoya', name: 'Himoyali', price: 600 },
  { id: 'keng', name: 'Keng, qora', price: 1600 },
  { id: 'rangli', name: 'Keng, rangli', price: 1900 },
]
export const ROOFS: Part[] = [
  { id: 'yoq', name: 'Boʻsh tom', price: 100 },
  { id: 'chiroq', name: 'Projektorlar', price: 900 },
  { id: 'havo', name: 'Havo yoʻli', price: 800 },
  { id: 'quti', name: 'Quti', price: 700 },
  { id: 'yuk', name: 'Safar yuki', price: 1100 },
  { id: 'bayroq', name: 'Bayroqcha', price: 400 },
  { id: 'taksi', name: 'Taksi', price: 500 },
]
export const REARS: Part[] = [
  { id: 'yoq', name: 'Diffuzorsiz', price: 100 },
  { id: 'diffuzor', name: 'Diffuzor', price: 800 },
  { id: 'poyga', name: 'Poyga diffuzori', price: 1600 },
  { id: 'loy', name: 'Loy toʻsgich', price: 400 },
]
export const EXHAUSTS: Part[] = [
  { id: 'markaz', name: 'Markaziy', price: 700 },
  { id: 'tort', name: 'Toʻrtta', price: 900 },
  { id: 'yirik', name: 'Yirik', price: 800 },
  { id: 'yon', name: 'Yon quvur', price: 1300 },
  { id: 'tik', name: 'Tik quvur', price: 1500 },
]
/** lift — kuzov balandligi, track — g'ildiraklar oralig'i, metr. Fizikadagi mashina o'zgarmaydi. */
export interface Stance extends Part { lift: number; track: number }
export const STANCES: Stance[] = [
  { id: 'past', name: 'Past', price: 600, lift: -0.032, track: 0 },
  { id: 'yer', name: 'Juda past', price: 1000, lift: -0.058, track: 0 },
  { id: 'baland', name: 'Baland', price: 800, lift: 0.06, track: 0 },
  { id: 'keng', name: 'Keng iz', price: 700, lift: 0, track: 0.045 },
]
/** Raqam belgisi: faqat tayyor so'zlar, shuning uchun hech kim yomon so'z yoza olmaydi. */
export const PLATES: Part[] = ['LOCHIN', 'BURGUT', 'SHER', 'QOPLON', 'POLVON', 'CHAQMOQ', 'BOʻRON', 'SHAMOL', 'YULDUZ', 'DOʻST']
  .map((name) => ({ id: name.toLowerCase().replace('ʻ', ''), name, price: 300 }))
for (const name of ['OLMOS', 'SHOH', 'AFSONA']) PLATES.push({ id: name.toLowerCase(), name, price: 0, gems: 5 })

/** k — gardish radiusiga ko'paytirgich. Shina tashqi o'lchami o'zgarmaydi. */
export interface Size extends Part { k: number }
export const SIZES: Size[] = [
  { id: 'kichik', name: 'Kichik', price: 300, k: 0.86 },
  { id: 'katta', name: 'Katta', price: 600, k: 1.09 },
  { id: 'ulkan', name: 'Ulkan', price: 1000, k: 1.18 },
]
export const TYRES: Part[] = [
  { id: 'silliq', name: 'Poyga', price: 900 },
  { id: 'dala', name: 'Yirik tishli', price: 900 },
  { id: 'oq', name: 'Oq chetli', price: 500 },
  { id: 'qizil', name: 'Qizil chiziqli', price: 400 },
  { id: 'yozuv', name: 'Yozuvli', price: 600 },
]
export const SMOKES: Tone[] = [
  { id: 'oq', name: 'Oq', price: 500, color: 0xf2f4f6 },
  { id: 'qizil', name: 'Qizil', price: 900, color: 0xff3a30 },
  { id: 'orik', name: 'Oʻrik', price: 900, color: 0xff9a2a },
  { id: 'yashil', name: 'Yashil', price: 900, color: 0x35e07a },
  { id: 'feruza', name: 'Feruza', price: 900, color: 0x2ad6ee },
  { id: 'binafsha', name: 'Binafsha', price: 900, color: 0xa45aff },
  { id: 'atirgul', name: 'Atirgul', price: 900, color: 0xff6ab0 },
  { id: 'kamalak', name: 'Kamalak', price: 2500, color: 0xffffff },
  { id: 'billur', name: 'Billur', price: 0, gems: 10, color: 0xe6fbff, to: 0x58b8ff },
  { id: 'tilla', name: 'Tilla', price: 0, gems: 10, color: 0xffe08a, to: 0xf09a18 },
  { id: 'kahkashon', name: 'Kahkashon', price: 0, gems: 10, color: 0xa040ff, to: 0x20c8ff },
]
export const HELMETS: Tone[] = [
  { id: 'doppi', name: 'Doʻppi', price: 800, color: 0x101114 },
  { id: 'oq', name: 'Oq', price: 200, color: 0xf0f1f2 },
  { id: 'qora', name: 'Qora', price: 200, color: 0x15161a },
  { id: 'qizil', name: 'Qizil', price: 200, color: 0xd01420 },
  { id: 'kok', name: 'Koʻk', price: 200, color: 0x1d55c8 },
  { id: 'yashil', name: 'Yashil', price: 200, color: 0x1f9a4c },
  { id: 'oltin', name: 'Oltin', price: 500, color: 0xe0a828 },
]

// Mavsum qismlari doim ro'yxat oxirida. Har oyda o'nta: ranglari bitta mavzudan.
THEMES.forEach(({ name, art, main, pair, light, first, last, plate }, i) => {
  const base = { id: `oy${i + 1}`, name, price: 0, season: i + 1 }
  PAINTS.push({ ...base, color: main, shift: first === 'pearl' ? pair : undefined, finish: first })
  PAINTS.push({ ...base, id: `${base.id}-b`, color: main, shift: last === 'chrome' ? undefined : pair, finish: last })
  STRIPES.push({ ...base, art, tones: [main, pair, light] })
  INKS.push({ ...base, color: pair })
  TINTS.push({ ...base, color: shade(main, 0.45), opacity: 0.94, mirror: 1 })
  RIMS.push({ ...base, color: pair })
  CALIPERS.push({ ...base, color: pair })
  LAMPS.push({ ...base, color: light })
  NEONS.push({ ...base, color: main === 0x16171b || main === 0x3c444f ? light : main, to: pair })
  SMOKES.push({ ...base, color: light, to: pair })
  HELMETS.push({ ...base, color: main })
  PLATES.push({ ...base, name: plate })
})
function shade(color: number, k: number): number {
  return [16, 8, 0].reduce((n, s) => n | (Math.round(((color >> s) & 255) * k) << s), 0)
}

export const GROUPS = [['rang', 'Rang'], ['kuzov', 'Kuzov'], ['gildirak', 'Gʻildirak'], ['nur', 'Chiroq va tutun'], ['odam', 'Haydovchi']] as const
export type Group = (typeof GROUPS)[number][0]
/** Bo'limlar: garajdagi tartibi, nomi va zavod holatining nomi. */
export const TUNING: { slot: Slot; group: Group; name: string; stock: string; parts: Part[] }[] = [
  { slot: 'paint', group: 'rang', name: 'Boʻyoq', stock: 'Zavod rangi', parts: PAINTS },
  { slot: 'stripe', group: 'rang', name: 'Naqsh', stock: 'Naqshsiz', parts: STRIPES },
  { slot: 'ink', group: 'rang', name: 'Naqsh rangi', stock: 'Mos rang', parts: INKS },
  { slot: 'tint', group: 'rang', name: 'Oyna', stock: 'Toʻq parda', parts: TINTS },
  { slot: 'front', group: 'kuzov', name: 'Old bamper', stock: 'Zavod holati', parts: FRONTS },
  { slot: 'hood', group: 'kuzov', name: 'Kapot', stock: 'Zavod holati', parts: HOODS },
  { slot: 'skirts', group: 'kuzov', name: 'Ostona', stock: 'Zavod holati', parts: SKIRTS },
  { slot: 'arches', group: 'kuzov', name: 'Gʻildirak qanoti', stock: 'Zavod holati', parts: ARCHES },
  { slot: 'roof', group: 'kuzov', name: 'Tom', stock: 'Zavod holati', parts: ROOFS },
  { slot: 'spoiler', group: 'kuzov', name: 'Spoyler', stock: 'Zavod holati', parts: SPOILERS },
  { slot: 'rear', group: 'kuzov', name: 'Orqa bamper', stock: 'Zavod holati', parts: REARS },
  { slot: 'exhaust', group: 'kuzov', name: 'Egzoz', stock: 'Zavod holati', parts: EXHAUSTS },
  { slot: 'stance', group: 'kuzov', name: 'Balandlik', stock: 'Zavod holati', parts: STANCES },
  { slot: 'plate', group: 'kuzov', name: 'Raqam', stock: 'Raqamsiz', parts: PLATES },
  { slot: 'wheels', group: 'gildirak', name: 'Disk', stock: 'Zavod diski', parts: WHEELS },
  { slot: 'rim', group: 'gildirak', name: 'Disk rangi', stock: 'Zavod rangi', parts: RIMS },
  { slot: 'size', group: 'gildirak', name: 'Disk oʻlchami', stock: 'Zavod oʻlchami', parts: SIZES },
  { slot: 'tyre', group: 'gildirak', name: 'Balon', stock: 'Yoʻl baloni', parts: TYRES },
  { slot: 'caliper', group: 'gildirak', name: 'Kaliper', stock: 'Zavod rangi', parts: CALIPERS },
  { slot: 'lamps', group: 'nur', name: 'Fara', stock: 'Zavod chirogʻi', parts: LAMPS },
  { slot: 'neon', group: 'nur', name: 'Neon', stock: 'Neonsiz', parts: NEONS },
  { slot: 'smoke', group: 'nur', name: 'Tutun', stock: 'Oddiy chang', parts: SMOKES },
  { slot: 'helmet', group: 'odam', name: 'Kiyim', stock: 'Zavod rangi', parts: HELMETS },
]

export interface Kit { id: string; name: string; style: Partial<Style> }
/**
 * Tayyor to'plamlar: bir bosishda butun ko'rinish. Narxi — hali olinmagan qismlarniki.
 * Noyob to'plamda (isRare) faqat olmosli qismlar hisoblanadi, oddiylari sovg'a.
 */
export const KITS: Kit[] = [
  { id: 'billur', name: 'Billur', style: { paint: 'xrom', stripe: 'qirra', ink: 'kok', tint: 'kok', front: 'lab', skirts: 'lab', rear: 'diffuzor', spoiler: 'dum', stance: 'past', wheels: 'qirra', rim: 'muz', size: 'katta', caliper: 'kok', lamps: 'muz', neon: 'billur', smoke: 'billur', plate: 'olmos' } },
  { id: 'shoh', name: 'Shoh', style: { paint: 'tilla', stripe: 'suzani', ink: 'qora', tint: 'qora', hood: 'karbon', front: 'lab', skirts: 'lab', rear: 'diffuzor', stance: 'past', rim: 'oltin', size: 'katta', caliper: 'oq', neon: 'tilla', smoke: 'tilla', plate: 'shoh', helmet: 'oltin' } },
  { id: 'kahkashon', name: 'Kahkashon', style: { paint: 'kahkashon', stripe: 'yulduz', tint: 'qora', front: 'poyga', skirts: 'poyga', rear: 'poyga', arches: 'keng', spoiler: 'baland', stance: 'yer', wheels: 'parrak', rim: 'pushti', size: 'ulkan', exhaust: 'tort', lamps: 'binafsha', neon: 'kahkashon', smoke: 'kahkashon', plate: 'afsona' } },
  { id: 'kocha', name: 'Koʻcha', style: { paint: 'lojuvard', stance: 'past', skirts: 'lab', front: 'lab', spoiler: 'dum', wheels: 'tig', size: 'katta', tint: 'yengil', neon: 'feruza' } },
  { id: 'poyga', name: 'Poyga', style: { paint: 'qor', stripe: 'poyga', ink: 'qizil', front: 'poyga', skirts: 'poyga', rear: 'poyga', arches: 'keng', spoiler: 'baland', hood: 'panjara', tyre: 'silliq', size: 'katta', rim: 'qizil', helmet: 'qizil' } },
  { id: 'dala', name: 'Dala', style: { paint: 'mat-qum', front: 'temir', skirts: 'quvur', arches: 'himoya', roof: 'yuk', rear: 'loy', stance: 'baland', tyre: 'dala', size: 'kichik', rim: 'qora', lamps: 'kehribar', spoiler: 'yoq' } },
  { id: 'milliy', name: 'Milliy', style: { paint: 'feruza', stripe: 'adras', rim: 'oltin', caliper: 'oq', plate: 'lochin', tint: 'tiniq', helmet: 'doppi' } },
  { id: 'tungi', name: 'Tungi', style: { paint: 'tun', stripe: 'olov', hood: 'karbon', stance: 'yer', tint: 'qora', rim: 'qora', size: 'ulkan', exhaust: 'tort', neon: 'binafsha', lamps: 'binafsha', smoke: 'binafsha' } },
  { id: 'retro', name: 'Retro', style: { paint: 'yalpiz', stripe: 'yon', ink: 'oq', tyre: 'oq', wheels: 'likop', size: 'kichik', rim: 'kumush', hood: 'motor', exhaust: 'yon', spoiler: 'yoq' } },
]

const find = <T extends Part>(list: T[], id: string): T | null => list.find((p) => p.id === id) ?? null
export const paintOf = (s: Style) => find(PAINTS, s.paint)
export const tintOf = (s: Style) => find(TINTS, s.tint)
export const wheelsOf = (s: Style) => find(WHEELS, s.wheels)
export const rimOf = (s: Style) => find(RIMS, s.rim)
export const neonOf = (s: Style) => find(NEONS, s.neon)
export const lampsOf = (s: Style) => find(LAMPS, s.lamps)
export const caliperOf = (s: Style) => find(CALIPERS, s.caliper)
export const inkOf = (s: Style) => find(INKS, s.ink)
export const stanceOf = (s: Style) => find(STANCES, s.stance)
export const plateOf = (s: Style) => find(PLATES, s.plate)
export const sizeOf = (s: Style) => find(SIZES, s.size)
export const smokeOf = (s: Style) => find(SMOKES, s.smoke)
export const helmetOf = (s: Style) => find(HELMETS, s.helmet)

/** Qismning narxi; zavod holati bepul, noma'lum qism — null. */
export function partPrice(slot: Slot, id: string): number | null {
  if (id === '') return 0
  return find(TUNING.find((t) => t.slot === slot)!.parts, id)?.price ?? null
}
/** Noyob qismning olmosdagi narxi; oddiy va noma'lum qismda 0. */
export const partGems = (slot: Slot, id: string): number => find(TUNING.find((t) => t.slot === slot)!.parts, id)?.gems ?? 0

/** Mavsum qismining oyi; oddiy qismda 0. */
export const partSeason = (slot: Slot, id: string): number => find(TUNING.find((t) => t.slot === slot)!.parts, id)?.season ?? 0

export const partsIn = (style: Partial<Style>) => Object.entries(style) as [Slot, string][]
/** Olmosga sotiladigan to'plam. */
export const isRare = (kit: Kit): boolean => partsIn(kit.style).some(([slot, id]) => partGems(slot, id) > 0)

/** Tanga va olmosdagi narx. */
export interface Cost { coins: number; gems: number }
/** Tanlangan qismlarning narxi: olinganlari bepul, ichida noyob to'plam to'liq bo'lsa, uning oddiy qismlari sovg'a. */
export function styleCost(wish: Partial<Style>, has: (slot: Slot, id: string) => boolean): Cost {
  const gifts = new Set(KITS.filter((k) => isRare(k) && partsIn(k.style).every(([slot, id]) => wish[slot] === id)).flatMap((k) => Object.keys(k.style)))
  const cost = { coins: 0, gems: 0 }
  for (const [slot, id] of partsIn(wish)) {
    if (has(slot, id)) continue
    cost.gems += partGems(slot, id)
    if (!gifts.has(slot)) cost.coins += partPrice(slot, id) ?? 0
  }
  return cost
}
