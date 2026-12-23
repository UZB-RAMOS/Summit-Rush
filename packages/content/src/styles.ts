/**
 * Tuning: faqat ko'rinish. Tezlik, tishlashish va benzinga ta'sir qilmaydi, faqat o'yin tangasiga olinadi.
 * Bo'sh id ('') — mashinaning zavod holati.
 */
export const SLOTS = ['paint', 'tint', 'wheels', 'rim', 'spoiler', 'neon', 'lamps', 'caliper'] as const
export type Slot = (typeof SLOTS)[number]
export type Style = Record<Slot, string>
export const FACTORY: Style = { paint: '', tint: '', wheels: '', rim: '', spoiler: '', neon: '', lamps: '', caliper: '' }

export interface Part {
  id: string
  name: string
  price: number
}
export interface Paint extends Part {
  /** sRGB. */
  color: number
  /** Qiya qaraganda ko'rinadigan ikkinchi rang (sadaf bo'yoq). */
  shift?: number
  finish: 'gloss' | 'metal' | 'matte' | 'pearl'
}
export interface Tint extends Part {
  color: number
  opacity: number
  /** Ko'zguli parda: aks kuchi. */
  mirror?: number
}
export interface Wheels extends Part { style: 'fork' | 'blade' | 'twin' | 'disc' | 'star' | 'mesh' | 'turbine'; count: number }
export interface Tone extends Part { color: number }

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
]

export const RIMS: Tone[] = [
  { id: 'kumush', name: 'Kumush', price: 200, color: 0xb4b9be },
  { id: 'qora', name: 'Qora', price: 300, color: 0x24262a },
  { id: 'bronza', name: 'Bronza', price: 400, color: 0x8a5a2c },
  { id: 'oltin', name: 'Oltin', price: 600, color: 0xd09a2c },
  { id: 'oq', name: 'Oq', price: 300, color: 0xe6e8ea },
  { id: 'qizil', name: 'Qizil', price: 400, color: 0xb51220 },
  { id: 'kok', name: 'Koʻk', price: 400, color: 0x1f52b8 },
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

/** Bo'limlar: garajdagi tartibi, nomi va zavod holatining nomi. */
export const TUNING: { slot: Slot; name: string; stock: string; parts: Part[] }[] = [
  { slot: 'paint', name: 'Boʻyoq', stock: 'Zavod rangi', parts: PAINTS },
  { slot: 'tint', name: 'Oyna', stock: 'Toʻq parda', parts: TINTS },
  { slot: 'wheels', name: 'Disk', stock: 'Zavod diski', parts: WHEELS },
  { slot: 'rim', name: 'Disk rangi', stock: 'Zavod rangi', parts: RIMS },
  { slot: 'spoiler', name: 'Spoyler', stock: 'Zavod holati', parts: SPOILERS },
  { slot: 'neon', name: 'Neon', stock: 'Neonsiz', parts: NEONS },
  { slot: 'lamps', name: 'Chiroq', stock: 'Zavod chirogʻi', parts: LAMPS },
  { slot: 'caliper', name: 'Kaliper', stock: 'Zavod rangi', parts: CALIPERS },
]

const find = <T extends Part>(list: T[], id: string): T | null => list.find((p) => p.id === id) ?? null
export const paintOf = (s: Style) => find(PAINTS, s.paint)
export const tintOf = (s: Style) => find(TINTS, s.tint)
export const wheelsOf = (s: Style) => find(WHEELS, s.wheels)
export const rimOf = (s: Style) => find(RIMS, s.rim)
export const neonOf = (s: Style) => find(NEONS, s.neon)
export const lampsOf = (s: Style) => find(LAMPS, s.lamps)
export const caliperOf = (s: Style) => find(CALIPERS, s.caliper)

/** Qismning narxi; zavod holati bepul, noma'lum qism — null. */
export function partPrice(slot: Slot, id: string): number | null {
  if (id === '') return 0
  return find(TUNING.find((t) => t.slot === slot)!.parts, id)?.price ?? null
}
