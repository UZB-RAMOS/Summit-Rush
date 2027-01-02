import type { MapId, SurfaceKey } from '@sr/content'

type RGB = [number, number, number]

/** Yo'l sirtining naqshi (ground shaderidagi raqamlar). */
export const PATTERN = { plain: 0, tarmac: 1, boards: 2, steel: 3, ice: 4, salt: 5, water: 6, paving: 7, earth: 8 } as const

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

/** Ob-havo turlari. Faqat ko'rinish va ovoz: yo'l sirpanchiqligi hamma o'yinchida bir xil qoladi. */
export type Spell = 'clear' | 'cloudy' | 'rain' | 'storm' | 'rainbow' | 'wind' | 'fog' | 'snow' | 'blizzard' | 'hail' | 'sand'
export type Prop = 'blossom' | 'broadleaf' | 'poplar' | 'pine' | 'snowPine' | 'bush' | 'rock' | 'redRock' | 'snowRock' | 'tuft' | 'flower' | 'reed' | 'fence' | 'rail' | 'saxaul' | 'snowPole'
  | 'deadTree' | 'lantern' | 'streetLamp' | 'pipe' | 'tank' | 'container' | 'flag' | 'saltHeap'
  | 'clayWall' | 'stall' | 'jars' | 'tapchan' | 'archGate' | 'fanar' | 'cypress'
  | 'haystack' | 'hive' | 'sheep' | 'pebble' | 'bayou' | 'heron' | 'litPine' | 'snowman' | 'flamingo' | 'saltCone' | 'spire' | 'camel'
  | 'neonLamp' | 'neonStar' | 'neonPot' | 'neonArrow' | 'barrier' | 'litTree' | 'kiosk'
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
  /** Kunning boshqa vaqtida ufqdagi rasm va qatlamlarga tushadigan rang, uning ulushi va yorug'lik. */
  wash?: [to: number, part: number, light: number]
  scatter: Scatter[]
  /** Tinch havoda uchib yuradigan narsa: kunduz gulchang, tunda yaltiroq qo'ng'iz. */
  life?: 'pollen' | 'petals' | 'fireflies'
  /** Darvoza ramkasi; null — nurli chiziq. */
  gate: number | null
  /** Ko'cha chiroqlarining yerdagi dog'i; berilmasa — sarg'ish. */
  lamp?: number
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
    scatter: [['rail', 4, [-3.95, -3.95], [1, 1]], ['broadleaf', 14, [-46, -13], [0.7, 1.25]], ['poplar', 31, [-48, -19], [0.75, 1.15]], ['pine', 23, [-48, -17], [0.7, 1.25]], ['fence', 4, [-5.6, -5.6], [1, 1]], ['bush', 9, [-20, -6.6], [0.6, 1.2]], ['tuft', 1.6, [-9, -4.1], [0.7, 1.3]], ['tuft', 1.5, [3.8, 7], [0.7, 1.3]], ['flower', 5.2, [-13, -4.6], [0.6, 1]], ['flower', 8.5, [4.2, 7], [0.6, 0.95]], ['rock', 23, [-16, -6.4], [0.5, 1.1]]],
    life: 'petals',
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
    scatter: [['rail', 4, [-3.95, -3.95], [1, 1]], ['redRock', 15, [-40, -8], [0.9, 3.4]], ['saxaul', 12, [-26, -5.4], [0.7, 1.3]], ['redRock', 9, [-8, -4.6], [0.25, 0.6]], ['tuft', 7, [-12, -4.4], [0.6, 1]], ['redRock', 21, [4.4, 7], [0.25, 0.5]]],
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
      snow: { color: 0xa9b6cb, gloss: 0, pattern: 'plain', edge: [0.05, 0.06, 0.08], dust: 0xc9dcf5 },
      ice: { color: 0x2c4a6a, gloss: 1, pattern: 'ice', edge: [0.05, 0.06, 0.08], dust: 0xbfdcf5 },
    },
    verge: [0x9aa9c2, 0x7c8dab, 0x7e90ae],
    bank: 0x4d5a70, stream: { color: 0x3f6f96, rough: 0.12, opacity: 1, flow: 0 },
    layers: [
      { kind: 'ridge', distance: 330, height: 36, base: 3, color: 0x222e48, cap: [0x93a7c9, 0.3], haze: 0.24 },
      { kind: 'ridge', distance: 200, height: 19, base: -1, color: 0x1a263d, cap: [0x7388ad, 0.42], haze: 0.14 },
      { kind: 'pines', distance: 92, height: 9, base: -3, color: 0x0f1826, haze: 0.08 },
    ],
    scatter: [['rail', 4, [-3.95, -3.95], [1, 1]], ['snowPine', 9, [-44, -11], [0.6, 1.3]], ['snowPole', 26, [-4.6, -4.6], [1, 1]], ['snowRock', 17, [-20, -5.6], [0.5, 1.6]], ['snowRock', 24, [4.4, 7], [0.3, 0.6]]],
    gate: null,
  },
  /** Botqoq o'rmon: tuman, jala, fonus yorug'i va yaltiroq qo'ng'izlar. */
  botqoq: {
    day: false,
    sky: { top: 0x0a1420, horizon: 0x3b545a, sun: [0.5, 0.75, 0.6], sunDir: [0.3, 0.36, -0.88], disc: 0.022, clouds: 0.3, stars: 0, aurora: 0, flares: 0 },
    fog: [22, 150],
    key: { color: 0xc4dce0, power: 1.7, from: [6, 22, 6] },
    hemi: { sky: 0x8aa0a8, ground: 0x3f463c, power: 1.5 },
    env: 1.15, lamps: 0.55, spill: 0.55, beam: 1,
    ground: {
      mud: { color: 0x463725, gloss: 0.4, pattern: 'plain', edge: [0.05, 0.05, 0.04], dust: 0x3a2d1e },
      boards: { color: 0x6b4a2a, gloss: 0.1, pattern: 'boards', edge: [0.05, 0.05, 0.04], dust: 0x6d5a44 },
    },
    verge: [0x2f3b26, 0x2b3a30, 0x1b271d],
    bank: 0x33291c, stream: { color: 0x25402e, rough: 0.05, opacity: 0.94, flow: 0.012 },
    layers: [
      { kind: 'grove', distance: 170, height: 22, base: 0, color: 0x14231c, haze: 0.62 },
      { kind: 'trunks', distance: 105, height: 60, base: -8, color: 0x0f1a16, haze: 0.46 },
      { kind: 'trunks', distance: 66, height: 60, base: -8, color: 0x0a110e, haze: 0.18 },
    ],
    scatter: [['rail', 4, [-3.95, -3.95], [1, 1]], ['deadTree', 8, [-38, -8], [0.8, 1.6]], ['lantern', 13, [-4.7, -4.7], [1, 1]], ['reed', 1.9, [-8, -4.3], [0.8, 1.5]], ['reed', 3, [3.9, 6.6], [0.7, 1.1]], ['bush', 9, [-18, -6], [0.6, 1.3]]],
    life: 'fireflies',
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
      wet: { color: 0x15181c, gloss: 1, pattern: 'tarmac', edge: [0.2, 0.12, 0.05], dust: 0x6d6b70 },
      steel: { color: 0x2e3338, gloss: 0.7, pattern: 'steel', edge: [0.2, 0.12, 0.05], dust: 0x6d6b70 },
    },
    verge: [0x2b2822, 0x24211d, 0x39322a],
    bank: 0x2d2a27, stream: { color: 0x14161b, rough: 0.04, opacity: 1, flow: 0.01 },
    layers: [
      { kind: 'city', distance: 260, height: 36, base: 2, color: 0x221b1d, haze: 0.4 },
      { kind: 'city', distance: 150, height: 17, base: -2, color: 0x131116, haze: 0.14 },
    ],
    scatter: [['rail', 4, [-3.95, -3.95], [1, 1]], ['streetLamp', 26, [-6.4, -6.4], [1, 1]], ['pipe', 6, [-8.6, -8.6], [1, 1]], ['tank', 34, [-40, -24], [0.8, 1.4]], ['container', 13, [-20, -12.5], [1, 1]]],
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
    scatter: [['rail', 4, [-3.95, -3.95], [1, 1]], ['saltHeap', 17, [-40, -7], [0.7, 2.1]], ['flag', 26, [-4.8, -4.8], [1, 1]], ['saltHeap', 11, [-9, -4.8], [0.25, 0.5]], ['saltHeap', 25, [4.4, 7], [0.2, 0.4]]],
    life: 'pollen',
    gate: 0x2b2433,
  },
  /** Qadimiy Samarqand: tushdan keyingi iliq quyosh, moviy gumbazlar, xom g'isht devorlar va bozor rastalari. */
  samarqand: {
    day: true,
    sky: { top: 0x2f78bd, horizon: 0xecdcbc, sun: [1.0, 0.86, 0.6], sunDir: [-0.5, 0.36, -0.78], disc: 0.024, clouds: 0.35, stars: 0, aurora: 0, flares: 0 },
    fog: [55, 260],
    key: { color: 0xffe9c4, power: 2.9, from: [-12, 19, 9] },
    hemi: { sky: 0xc9def0, ground: 0x8f7450, power: 1.0 },
    env: 1, lamps: 0, spill: 0, beam: 0,
    ground: {
      asphalt: { color: 0xa88a62, gloss: 0.1, pattern: 'paving', edge: [0.03, 0.36, 0.44], dust: 0xc4a883 },
      hardpan: { color: 0xa47c54, gloss: 0, pattern: 'plain', edge: [0.3, 0.19, 0.1], dust: 0xc7a27a },
    },
    verge: [0xb79a6c, 0xa99a68, 0x86904e],
    bank: 0x9a7750, stream: { color: 0x3f8f9c, rough: 0.1, opacity: 0.9, flow: 0.08 },
    layers: [
      { kind: 'ridge', distance: 340, height: 30, base: 6, color: 0x8290a4, cap: [0xeef2f6, 0.55], haze: 0.45 },
      { kind: 'hills', distance: 200, height: 12, base: 1, color: 0xb59b72, haze: 0.3 },
      { kind: 'grove', distance: 98, height: 6, base: -3, color: 0x6d7a45, haze: 0.14 },
    ],
    scatter: [['rail', 4, [-3.95, -3.95], [1, 1]], ['clayWall', 6, [-7.4, -7.4], [1, 1]], ['stall', 19, [-10.6, -10.6], [0.95, 1.1]], ['poplar', 27, [-46, -17], [0.8, 1.2]], ['broadleaf', 24, [-44, -15], [0.6, 0.95]], ['archGate', 83, [-15.5, -15.5], [1, 1.12]], ['tapchan', 47, [-12.6, -12.6], [1, 1]], ['jars', 23, [-5.9, -5.1], [0.8, 1.15]], ['fanar', 31, [-4.7, -4.7], [1, 1]], ['cypress', 21, [-34, -13], [0.8, 1.25]], ['tuft', 4.6, [-6.4, -4.2], [0.6, 1]], ['tuft', 3.4, [3.9, 7], [0.6, 1.1]], ['flower', 9, [4.2, 7], [0.6, 0.95]]],
    life: 'pollen',
    gate: 0x1d4a5e,
  },
  /** Tungi shahar: ho'l asfaltda neon aksi, baland uylarning yonib turgan oynalari. */
  shahar: {
    day: false,
    sky: { top: 0x070816, horizon: 0x54343c, sun: [0.75, 0.8, 1.0], sunDir: [-0.28, 0.2, -0.94], disc: 0.02, clouds: 0.35, stars: 0.35, aurora: 0, flares: 0 },
    fog: [36, 200],
    key: { color: 0xc6ccff, power: 1.45, from: [-8, 20, 7] },
    hemi: { sky: 0x7f82a4, ground: 0x54443e, power: 1.2 },
    env: 1.15, lamps: 0.85, spill: 1, beam: 0.8,
    ground: {
      wet: { color: 0x14161b, gloss: 1, pattern: 'tarmac', edge: [0.3, 0.19, 0.09], dust: 0x6d6b70 },
      asphalt: { color: 0x212329, gloss: 0.75, pattern: 'tarmac', edge: [0.3, 0.19, 0.09], dust: 0x6d6b70 },
    },
    verge: [0x2b2c36, 0x23242e, 0x363844],
    bank: 0x2c2c36, stream: { color: 0x1c2238, rough: 0.04, opacity: 1, flow: 0.03 },
    layers: [
      { kind: 'city', distance: 270, height: 60, base: 4, color: 0x1c1b30, haze: 0.42 },
      { kind: 'city', distance: 150, height: 26, base: -2, color: 0x12121f, haze: 0.16 },
    ],
    scatter: [['neonLamp', 26, [-6.4, -6.4], [1, 1]], ['barrier', 3.2, [-5.3, -5.3], [1, 1]], ['litTree', 17, [-10.5, -9], [0.8, 1.05]], ['kiosk', 34, [-18, -18], [1, 1.15]], ['neonPot', 97, [-12.4, -12.4], [1, 1.1]], ['neonStar', 113, [-12.6, -12.6], [1, 1.1]], ['neonArrow', 71, [-12.2, -12.2], [1, 1.1]]],
    gate: null,
    lamp: 0x8fd8ff,
  },
}

/** Foto rejimida tanlanadigan soat va ob-havo; null — xaritaning o'ziniki. */
export type Hour = 'day' | 'gold' | 'night'
/** Tanlanadigan vaqt: tong alohida manzara emas, shomdan yasaladi (climate.ts). */
export type Clock = Hour | 'dawn'
export interface Mood { hour: Clock | null; air: Spell | null }
/** Sozlamada tanlangan ob-havo: 'own' — xaritaning o'zi, o'zgarmaydi; 'turn' — sekin almashib turadi. Vaqt: 'turn' — kun aylanadi. */
export interface Wish { air: Spell | 'own' | 'turn'; hour: Clock | 'turn' }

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

/** Xaritaning boshqa soatdagi ko'rinishi: kunduz, shom yoki tun. */
export function moodTheme(base: Theme, hour: Hour): Theme {
  const h = HOURS[hour]
  const wash: [number, number, number] = hour === 'night' ? [0x1c2a48, base.day ? 0.45 : 0.1, base.day ? 0.42 : 1]
    : hour === 'gold' ? [0xd08a5a, 0.3, base.day ? 0.85 : 1.6] : [0x9fb4c4, base.day ? 0 : 0.35, base.day ? 1 : 1.9]
  return { ...base, ...h, sky: { ...h.sky, flares: base.sky.flares }, wash, fog: h.day ? [Math.max(base.fog[0], 40), Math.max(base.fog[1], 200)] : base.fog }
}
