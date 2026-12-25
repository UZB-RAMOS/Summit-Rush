import type { MapId, SurfaceKey } from '@sr/content'

type RGB = [number, number, number]

/** Yo'l sirtining naqshi (ground shaderidagi raqamlar). */
export const PATTERN = { plain: 0, tarmac: 1, boards: 2, steel: 3, ice: 4, salt: 5, water: 6 } as const

export interface SurfaceLook {
  color: number
  /** 0 — xira tuproq, 1 — jilolangan yoki ho'l: mashina va osmon aks etadi. */
  gloss: number
  pattern: keyof typeof PATTERN
  /** Yo'l cheti chizig'i, chiziqli rang (1 dan katta — nur sochadi). */
  edge: RGB
  dust: number
}

export type Profile = 'ridge' | 'hills' | 'dunes' | 'mesa' | 'pines' | 'grove' | 'trunks' | 'city'
/** Ufqdagi qatlam: uzoqdan yaqinga tartibda. */
export interface Layer {
  kind: Profile
  distance: number
  height: number
  base: number
  color: number
  /** Cho'qqidagi rang va u boshlanadigan balandlik ulushi. */
  cap?: [color: number, from: number]
  /** Havo pardasi: 0 — tiniq, 1 — ufq rangida. */
  haze: number
}

/** Jar tubidagi suv, muz yoki neft. */
export interface Stream { color: number; rough: number; opacity: number; /** Oqish tezligi; muz va neft joyida turadi. */ flow: number }

export type Weather = 'snow' | 'rain' | 'sand' | 'fireflies' | 'pollen'
export type Prop = 'broadleaf' | 'poplar' | 'pine' | 'snowPine' | 'bush' | 'rock' | 'redRock' | 'snowRock' | 'tuft' | 'flower' | 'reed' | 'fence' | 'saxaul' | 'snowPole'
  | 'deadTree' | 'lantern' | 'streetLamp' | 'pipe' | 'tank' | 'container' | 'flag' | 'saltHeap'
/** Bezak: turi, oralig'i (m), z oralig'i, o'lcham oralig'i. */
export type Scatter = [prop: Prop, every: number, z: [number, number], scale: [number, number]]

export interface Theme {
  day: boolean
  sky: { top: number; horizon: number; sun: RGB; sunDir: RGB; disc: number; clouds: number; stars: number; aurora: number; flares: number }
  fog: [near: number, far: number]
  key: { color: number; power: number; from: RGB }
  hemi: { sky: number; ground: number; power: number }
  env: number
  /** Kuzovdagi studiya chiziqlarining kuchi. */
  lamps: number
  /** Chet chiroqlarining yo'lga nuri, faralar nuri. */
  spill: number
  beam: number
  ground: Partial<Record<SurfaceKey, SurfaceLook>>
  /** Yo'l yonidagi yer: yaqin, uzoq, dog'lar rangi. */
  verge: [near: number, far: number, patch: number]
  /** Ko'prik tagidagi jar: qirg'oq rangi va tubidagi suv. */
  bank: number
  stream: Stream | null
  layers: Layer[]
  /** Kunning boshqa vaqtida ufqdagi rasmga tushadigan rang, uning ulushi va yorug'lik. */
  wash?: [to: number, part: number, light: number]
  scatter: Scatter[]
  weather: { kind: Weather; count: number }[]
  /** Darvoza ramkasi; null — nurli chiziq. */
  gate: number | null
}

export const THEMES: Record<MapId, Theme> = {
  /** Tong o'tgan yashil vodiy: tiniq osmon, qorli tog'lar, daraxtzor. */
  vodiy: {
    day: true,
    sky: { top: 0x3f7fbe, horizon: 0xc9dfe9, sun: [1.0, 0.9, 0.7], sunDir: [-0.55, 0.42, -0.72], disc: 0.02, clouds: 0.75, stars: 0, aurora: 0, flares: 0 },
    fog: [55, 260],
    key: { color: 0xfff1d6, power: 2.9, from: [-11, 21, 8] },
    hemi: { sky: 0xbfdcf5, ground: 0x59603f, power: 1.0 },
    env: 1, lamps: 0, spill: 0, beam: 0,
    ground: {
      asphalt: { color: 0x54585c, gloss: 0.12, pattern: 'tarmac', edge: [0.72, 0.71, 0.66], dust: 0x9aa0a4 },
      soil: { color: 0x94683f, gloss: 0, pattern: 'plain', edge: [0.2, 0.11, 0.05], dust: 0xb48a5c },
    },
    verge: [0x64803f, 0x86995c, 0x47662f],
    bank: 0x7c6248, stream: { color: 0x3d86a0, rough: 0.1, opacity: 0.9, flow: 0.09 },
    layers: [
      { kind: 'ridge', distance: 330, height: 40, base: 4, color: 0x5f7f9c, cap: [0xf3f7fb, 0.5], haze: 0.34 },
      { kind: 'hills', distance: 190, height: 14, base: 1, color: 0x5d7f55, haze: 0.32 },
      { kind: 'grove', distance: 96, height: 6.5, base: -3, color: 0x40613a, haze: 0.14 },
    ],
    scatter: [['broadleaf', 14, [-46, -13], [0.7, 1.25]], ['poplar', 31, [-48, -19], [0.75, 1.15]], ['pine', 23, [-48, -17], [0.7, 1.25]], ['fence', 4, [-5.6, -5.6], [1, 1]], ['bush', 9, [-20, -6.6], [0.6, 1.2]], ['tuft', 1.6, [-9, -4.1], [0.7, 1.3]], ['tuft', 1.5, [3.8, 7], [0.7, 1.3]], ['flower', 5.2, [-13, -4.6], [0.6, 1]], ['flower', 8.5, [4.2, 7], [0.6, 0.95]], ['rock', 23, [-16, -6.4], [0.5, 1.1]]],
    weather: [{ kind: 'pollen', count: 50 }],
    gate: 0x23272c,
  },
  /** Qizil qum: qatlamli qoyalar, qum bo'roni ko'rinishni yopadi. */
  qum: {
    day: true,
    sky: { top: 0x3f7fae, horizon: 0xf0c690, sun: [1.0, 0.82, 0.55], sunDir: [0.5, 0.5, -0.7], disc: 0.024, clouds: 0.18, stars: 0, aurora: 0, flares: 0 },
    fog: [34, 175],
    key: { color: 0xffe6bf, power: 2.9, from: [11, 21, 7] },
    hemi: { sky: 0xf0d7b4, ground: 0x9a5a35, power: 1.05 },
    env: 1, lamps: 0, spill: 0, beam: 0,
    ground: {
      hardpan: { color: 0x96573f, gloss: 0, pattern: 'plain', edge: [0.17, 0.055, 0.028], dust: 0xc98a62 },
      sand: { color: 0xd8a062, gloss: 0, pattern: 'plain', edge: [0.42, 0.24, 0.1], dust: 0xe6bd86 },
    },
    verge: [0xb97a52, 0xc99466, 0x9f6242],
    bank: 0x8f4a32, stream: null,
    layers: [
      { kind: 'mesa', distance: 300, height: 40, base: 2, color: 0xa65a42, cap: [0xc58261, 0.7], haze: 0.45 },
      { kind: 'mesa', distance: 190, height: 24, base: -2, color: 0x9a4a30, cap: [0xbb6b45, 0.72], haze: 0.24 },
      { kind: 'dunes', distance: 100, height: 8, base: -4, color: 0xc08a5c, haze: 0.12 },
    ],
    scatter: [['redRock', 15, [-40, -8], [0.9, 3.4]], ['saxaul', 12, [-26, -5.4], [0.7, 1.3]], ['redRock', 9, [-8, -4.6], [0.25, 0.6]], ['tuft', 7, [-12, -4.4], [0.6, 1]], ['redRock', 21, [4.4, 7], [0.25, 0.5]]],
    weather: [{ kind: 'sand', count: 420 }],
    gate: 0x3a2018,
  },
  /** Oq dovon: oydin tun, shimol yog'dusi, qor bo'roni. */
  qor: {
    day: false,
    sky: { top: 0x050a18, horizon: 0x33476a, sun: [0.75, 0.85, 1.0], sunDir: [0.3, 0.115, -0.94], disc: 0.024, clouds: 0, stars: 1, aurora: 1, flares: 0 },
    fog: [30, 170],
    key: { color: 0xc3d3f2, power: 1.6, from: [-10, 21, 6] },
    hemi: { sky: 0x6b80a8, ground: 0x4a566c, power: 1.1 },
    env: 1.1, lamps: 0.62, spill: 0.6, beam: 0.45,
    ground: {
      snow: { color: 0xa9b6cb, gloss: 0, pattern: 'plain', edge: [0.25, 0.8, 1.3], dust: 0xc9dcf5 },
      ice: { color: 0x2c4a6a, gloss: 1, pattern: 'ice', edge: [0.7, 1.6, 2.1], dust: 0xbfdcf5 },
    },
    verge: [0x9aa9c2, 0x7c8dab, 0x7e90ae],
    bank: 0x4d5a70, stream: { color: 0x3f6f96, rough: 0.12, opacity: 1, flow: 0 },
    layers: [
      { kind: 'ridge', distance: 330, height: 36, base: 3, color: 0x222e48, cap: [0x93a7c9, 0.3], haze: 0.24 },
      { kind: 'ridge', distance: 200, height: 19, base: -1, color: 0x1a263d, cap: [0x7388ad, 0.42], haze: 0.14 },
      { kind: 'pines', distance: 92, height: 9, base: -3, color: 0x0f1826, haze: 0.08 },
    ],
    scatter: [['snowPine', 9, [-44, -11], [0.6, 1.3]], ['snowPole', 26, [-4.6, -4.6], [1, 1]], ['snowRock', 17, [-20, -5.6], [0.5, 1.6]], ['snowRock', 24, [4.4, 7], [0.3, 0.6]]],
    weather: [{ kind: 'snow', count: 900 }],
    gate: null,
  },
  /** Botqoq o'rmon: tuman, jala, fonus yorug'i va yaltiroq qo'ng'izlar. */
  botqoq: {
    day: false,
    sky: { top: 0x070d0c, horizon: 0x2c4036, sun: [0.5, 0.75, 0.6], sunDir: [0.3, 0.36, -0.88], disc: 0.022, clouds: 0.3, stars: 0, aurora: 0, flares: 0 },
    fog: [16, 92],
    key: { color: 0xbcd6c4, power: 1.25, from: [6, 22, 6] },
    hemi: { sky: 0x7d9284, ground: 0x3a4232, power: 1.35 },
    env: 1.15, lamps: 0.55, spill: 0.55, beam: 1,
    ground: {
      mud: { color: 0x463725, gloss: 0.4, pattern: 'plain', edge: [0.3, 1.05, 0.42], dust: 0x3a2d1e },
      boards: { color: 0x6b4a2a, gloss: 0.1, pattern: 'boards', edge: [1.9, 1.0, 0.32], dust: 0x6d5a44 },
    },
    verge: [0x2f3b26, 0x2b3a30, 0x1b271d],
    bank: 0x33291c, stream: { color: 0x25402e, rough: 0.05, opacity: 0.94, flow: 0.012 },
    layers: [
      { kind: 'grove', distance: 170, height: 22, base: 0, color: 0x14231c, haze: 0.62 },
      { kind: 'trunks', distance: 105, height: 60, base: -8, color: 0x0f1a16, haze: 0.46 },
      { kind: 'trunks', distance: 66, height: 60, base: -8, color: 0x0a110e, haze: 0.18 },
    ],
    scatter: [['deadTree', 8, [-38, -8], [0.8, 1.6]], ['lantern', 13, [-4.7, -4.7], [1, 1]], ['reed', 1.9, [-8, -4.3], [0.8, 1.5]], ['reed', 3, [3.9, 6.6], [0.7, 1.1]], ['bush', 9, [-18, -6], [0.6, 1.3]]],
    weather: [{ kind: 'rain', count: 520 }, { kind: 'fireflies', count: 46 }],
    gate: null,
  },
  /** Neft shahri: ho'l asfaltda yonayotgan mash'alalar aksi. */
  neft: {
    day: false,
    sky: { top: 0x0b0d15, horizon: 0x53321f, sun: [1, 0.6, 0.3], sunDir: [0, -1, 0], disc: 0, clouds: 0.5, stars: 0, aurora: 0, flares: 1 },
    fog: [30, 170],
    key: { color: 0xffcf9c, power: 1.7, from: [-6, 20, 6] },
    hemi: { sky: 0x8a8692, ground: 0x4a3a2e, power: 1.35 },
    env: 1.15, lamps: 0.72, spill: 1, beam: 0.9,
    ground: {
      wet: { color: 0x15181c, gloss: 1, pattern: 'tarmac', edge: [1.9, 1.84, 1.72], dust: 0x8a97a6 },
      steel: { color: 0x2e3338, gloss: 0.7, pattern: 'steel', edge: [2.0, 0.92, 0.26], dust: 0x8a97a6 },
    },
    verge: [0x2b2822, 0x24211d, 0x39322a],
    bank: 0x2d2a27, stream: { color: 0x14161b, rough: 0.04, opacity: 1, flow: 0.01 },
    layers: [
      { kind: 'city', distance: 260, height: 36, base: 2, color: 0x221b1d, haze: 0.4 },
      { kind: 'city', distance: 150, height: 17, base: -2, color: 0x131116, haze: 0.14 },
    ],
    scatter: [['streetLamp', 26, [-6.4, -6.4], [1, 1]], ['pipe', 6, [-8.6, -8.6], [1, 1]], ['tank', 34, [-40, -24], [0.8, 1.4]], ['container', 13, [-20, -12.5], [1, 1]]],
    weather: [{ kind: 'rain', count: 620 }],
    gate: null,
  },
  /** Tuz ko'li: quyosh botishi, oyna kabi yupqa suv. */
  tuz: {
    day: true,
    sky: { top: 0x4a5a94, horizon: 0xf6b487, sun: [1.0, 0.6, 0.3], sunDir: [0.24, 0.085, -0.97], disc: 0.034, clouds: 0.8, stars: 0.25, aurora: 0, flares: 0 },
    fog: [70, 330],
    key: { color: 0xffe7d0, power: 2.2, from: [7, 13, 9] },
    hemi: { sky: 0xc9cbe0, ground: 0xc7a592, power: 1.0 },
    env: 1, lamps: 0, spill: 0, beam: 0.25,
    ground: {
      salt: { color: 0xd3d0cd, gloss: 0.1, pattern: 'salt', edge: [0.34, 0.2, 0.2], dust: 0xf0e2da },
      brine: { color: 0x8a7f97, gloss: 1, pattern: 'water', edge: [0.5, 0.42, 0.5], dust: 0xe9dcea },
    },
    verge: [0xd0cac6, 0xc6bcb8, 0xe4dfda],
    bank: 0xa8948f, stream: { color: 0xc58a9d, rough: 0.05, opacity: 0.9, flow: 0.015 },
    layers: [
      { kind: 'ridge', distance: 340, height: 24, base: 0, color: 0x62547c, haze: 0.3 },
      { kind: 'hills', distance: 230, height: 1.6, base: 0, color: 0xc4b4b6, haze: 0.2 },
    ],
    scatter: [['saltHeap', 17, [-40, -7], [0.7, 2.1]], ['flag', 26, [-4.8, -4.8], [1, 1]], ['saltHeap', 11, [-9, -4.8], [0.25, 0.5]], ['saltHeap', 25, [4.4, 7], [0.2, 0.4]]],
    weather: [{ kind: 'pollen', count: 40 }],
    gate: 0x2b2433,
  },
}

/** Foto rejimida tanlanadigan soat va ob-havo; null — xaritaning o'ziniki. */
export type Hour = 'day' | 'gold' | 'night'
export type Air = 'clear' | 'rain' | 'snow' | 'sand'
export interface Mood { hour: Hour | null; air: Air | null }

const HOURS: Record<Hour, Pick<Theme, 'day' | 'sky' | 'key' | 'hemi' | 'env' | 'lamps' | 'spill' | 'beam'>> = {
  day: (({ day, sky, key, hemi, env, lamps, spill, beam }) => ({ day, sky, key, hemi, env, lamps, spill, beam }))(THEMES.vodiy),
  gold: {
    day: true,
    sky: { top: 0x3a4a78, horizon: 0xf4a860, sun: [1.0, 0.62, 0.3], sunDir: [0.42, 0.09, -0.9], disc: 0.03, clouds: 0.6, stars: 0, aurora: 0, flares: 0 },
    key: { color: 0xffc794, power: 2.5, from: [13, 9, 9] },
    hemi: { sky: 0xa9a6c0, ground: 0x5b5148, power: 0.95 },
    env: 0.95, lamps: 0.15, spill: 0, beam: 0,
  },
  night: (({ day, sky, key, hemi, env, lamps, spill, beam }) => ({ day, sky: { ...sky, aurora: 0 }, key, hemi, env, lamps, spill, beam }))(THEMES.qor),
}

/** Uzoqdagi tog' va daraxtlar o'z rangida chiziladi, yorug'likni sezmaydi: soatga qarab bo'yaladi. */
function tint(color: number, to: number, part: number, light: number): number {
  const mix = (shift: number) => Math.round(Math.min(255, (((color >> shift) & 255) * (1 - part) + ((to >> shift) & 255) * part) * light)) << shift
  return mix(16) | mix(8) | mix(0)
}

export function moodTheme(base: Theme, { hour, air }: Mood): Theme {
  const theme = { ...base }
  if (hour) {
    const h = HOURS[hour]
    Object.assign(theme, h)
    const [to, part, light]: [number, number, number] = hour === 'night' ? [0x1c2a48, base.day ? 0.45 : 0.1, base.day ? 0.42 : 1]
      : hour === 'gold' ? [0xd08a5a, 0.3, base.day ? 0.85 : 1.6] : [0x9fb4c4, base.day ? 0 : 0.35, base.day ? 1 : 1.9]
    theme.wash = [to, part, light]
    theme.layers = base.layers.map((l) => ({ ...l, color: tint(l.color, to, part, light), ...(l.cap ? { cap: [tint(l.cap[0], to, part, light), l.cap[1]] as [number, number] } : {}) }))
    theme.fog = h.day ? [Math.max(base.fog[0], 40), Math.max(base.fog[1], 200)] : base.fog
  }
  if (air) theme.weather = air === 'clear' ? [] : [{ kind: air, count: { rain: 520, snow: 900, sand: 420 }[air] }]
  return theme
}
