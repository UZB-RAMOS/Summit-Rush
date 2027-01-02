import type { MapId } from '@sr/content'
import type { Scatter } from './theme.ts'

/** Uylar turi: shahar binosi, eski shahar g'ishti, yog'och tog' uyi, sex, oq qishloq uyi. */
export const enum Mode { City, Old, Chalet, Works, Village }

/** Yo'l bo'yi qanday quriladi: uylar, yozuvlar, chiroqlar va odamlar. Har xaritaning o'z uslubi. */
export interface Style {
  mode: Mode
  /** Uylar yuzi yo'l chetidan necha metrda; tekislangan yer eni. */
  front: number
  flat: number
  /** chance — joy band bo'lish ehtimoli. */
  house: { chance: number; wide: [number, number]; floors: [number, number]; gap: [number, number]; deep: number; tones: number[] }
  roof: { kind: 'flat' | 'gable' | 'dome'; tones: number[]; snow?: boolean }
  signs: number
  neon: number[]
  lamp: { every: number; tone: number; kind: 'arm' | 'lantern'; /** Har uchinchisi shu rangda. */ cold?: number } | null
  garland: { every: number; tones: number[]; high: number } | null
  people: number
  /** Odamlar yo'l chetidan qancha narida yuradi: [dan, gacha]. */
  walk: [number, number]
  pave: number | null
  /** Ko'cha oxiridagi shu'la rangi va kuchi. */
  glow: [tone: number, power: number]
  /** Quruq havoda yo'l qanchalik yaltiraydi, 0…1. */
  dry: number
  /** Yo'l yonidagi ko'zgudek suv, 0…1. */
  pool?: number
  /** Daladagi yovvoyi gullar qalinligi, 0…1. */
  bloom?: number
  /** Uzoqdagi narsalar singib ketadigan havo rangi: osmon chetiga ko'paytiriladi. */
  mist?: [number, number, number]
  extra: ('pipes' | 'arches' | 'balloons' | 'stilts' | 'orchard' | 'marsh' | 'madrasa' | 'refinery' | 'winter' | 'camp' | 'caravan')[]
  scatter: Scatter[]
}

/** Yangi ko'rinishi tayyor xaritalar. Qolganlari navbat bilan qo'shiladi, ungacha eski holicha turadi. */
export const READY: readonly MapId[] = ['shahar', 'samarqand', 'vodiy', 'botqoq', 'neft', 'qor', 'tuz', 'qum']
export const styleOf = (map: MapId): Style | null => (READY.includes(map) ? STYLES[map] : null)

const RAIL: Scatter = ['rail', 4, [-3.95, -3.95], [1, 1]]
export const STYLES: Record<MapId, Style> = {
  shahar: {
    mode: Mode.City, front: 7.6, flat: 26, house: { chance: 1, wide: [8, 15], floors: [2, 9], gap: [0, 0], deep: 13, tones: [] }, roof: { kind: 'flat', tones: [] }, signs: 1,
    neon: [0xff3a6e, 0x25d7ff, 0x2dff9a, 0xffa92e, 0xb25cff, 0xff5a2a, 0xffd95a, 0xff4fc3], lamp: { every: 24, tone: 0xffc488, kind: 'arm' }, garland: { every: 72, tones: [0xffc27a, 0xffc27a, 0xffdfb0, 0xff8a5a], high: 8.6 },
    people: 5, walk: [2.7, 4.3], pave: 0x4b4a50, glow: [0xffdeb1, 1], dry: 0.34, extra: [], scatter: [['barrier', 3.2, [-5.3, -5.3], [1, 1]], ['litTree', 31, [-7.3, -7.3], [0.5, 0.62]]],
  },
  samarqand: {
    mode: Mode.Old, front: 8.2, flat: 26, house: { chance: 0.94, wide: [9, 17], floors: [0, 2], gap: [0, 3.5], deep: 12, tones: [0xaa8c64, 0xb79a72, 0x9f825c, 0xc0a67e] }, roof: { kind: 'dome', tones: [0x1f8f9a, 0x2a7fb0, 0x23a08c] }, signs: 0.75,
    neon: [0xffb84a, 0x39c6d8, 0xffd98a, 0x4aa0ff, 0xff8a3a], lamp: { every: 15, tone: 0xffb060, kind: 'lantern' }, garland: { every: 34, tones: [0xffb45a, 0xff8a4a, 0xffd08a, 0x5ad0d8], high: 7.6 },
    people: 7, walk: [6.2, 7.4], pave: 0x7d6448, glow: [0xffcf9a, 0.6], dry: 0.42, extra: ['madrasa'], scatter: [RAIL, ['stall', 23, [-7.6, -7.6], [0.8, 0.9]], ['jars', 17, [-5.7, -5.2], [0.8, 1.1]], ['cypress', 46, [-5.8, -5.8], [0.62, 0.8]]],
  },
  neft: {
    mode: Mode.Works, front: 12.6, flat: 34, house: { chance: 0.5, wide: [15, 23], floors: [2, 4], gap: [2, 6], deep: 18, tones: [0x4a4d50, 0x5a4a40, 0x3f4a52, 0x5c5648] }, roof: { kind: 'flat', tones: [] }, signs: 0,
    neon: [0xffa040], lamp: { every: 26, tone: 0xffa040, kind: 'arm', cold: 0xbfe0ff }, garland: null,
    people: 2, walk: [4.5, 5.4], pave: 0x3a3836, glow: [0xffb884, 0.85], dry: 0.4, extra: ['pipes', 'refinery'], scatter: [RAIL, ['pipe', 6, [-6.3, -6.3], [1, 1]], ['container', 37, [-9.5, -9.3], [0.8, 0.9]]],
  },
  qor: {
    mode: Mode.Chalet, front: 11.5, flat: 30, house: { chance: 0.66, wide: [9, 13], floors: [1, 2], gap: [5, 15], deep: 11, tones: [0x5a3a22, 0x6b4529, 0x4a3020, 0x7a5232] }, roof: { kind: 'gable', tones: [0x3a2c26], snow: true }, signs: 0,
    neon: [0xffb060], lamp: { every: 22, tone: 0xffb866, kind: 'lantern' }, garland: { every: 66, tones: [0xffc27a, 0xffd9a0, 0xff7a5a, 0xffc27a, 0x7ad0a0], high: 7.8 },
    people: 2, walk: [4.6, 8.6], pave: null, glow: [0xffb070, 0], dry: 0.34, mist: [0.62, 0.72, 0.84], extra: ['winter'],
    scatter: [RAIL, ['snowPine', 12, [-46, -34], [0.8, 1.4]], ['snowPine', 27, [-9.4, -8.4], [0.5, 0.8]], ['litPine', 71, [-10, -10], [1.05, 1.05]], ['snowRock', 31, [-9, -7.4], [0.5, 1.1]], ['snowman', 59, [-11.2, -10.4], [1, 1.15]]],
  },
  vodiy: {
    mode: Mode.Village, front: 14.5, flat: 24, house: { chance: 0.72, wide: [9, 14], floors: [1, 1], gap: [7, 22], deep: 10, tones: [0xd6cdb9, 0xcbbd9f, 0xdcd6c8, 0xc9b48c] }, roof: { kind: 'gable', tones: [0x8a4a34, 0x5a646b, 0x96583a, 0x6e4433] }, signs: 0,
    neon: [0xffb060], lamp: { every: 34, tone: 0xffb866, kind: 'lantern' }, garland: null, people: 2, walk: [9.5, 12], pave: null, glow: [0xffc070, 0], dry: 0.14, bloom: 0.9, mist: [0.68, 0.76, 0.73], extra: ['orchard'],
    scatter: [RAIL, ['fence', 4, [-5.6, -5.6], [1, 1]], ['blossom', 13, [-10.4, -9], [0.74, 1.04]], ['poplar', 29, [-9, -8.7], [0.82, 1.1]], ['broadleaf', 17, [-46, -31], [0.8, 1.25]], ['blossom', 15, [-42, -30], [0.8, 1.15]], ['bush', 11, [-24, -9.4], [0.6, 1.2]], ['tuft', 1.3, [-11, -4.1], [0.7, 1.4]], ['flower', 2, [-13, -4.4], [0.7, 1.2]],
      ['pebble', 3.4, [-8.3, -6.3], [0.2, 0.42]], ['reed', 9, [-8.2, -6.4], [0.4, 0.7]], ['haystack', 53, [-36, -29], [0.9, 1.25]], ['hive', 97, [-15, -13], [1, 1]], ['sheep', 9, [-40, -29], [0.95, 1.2]]],
  },
  qum: {
    mode: Mode.Old, front: 11, flat: 22, house: { chance: 0.3, wide: [10, 14], floors: [0, 0], gap: [24, 52], deep: 9, tones: [0xb8764a, 0xa8663e, 0xc08a5a] }, roof: { kind: 'flat', tones: [0x2a7f8a, 0x8a4a34] }, signs: 1,
    neon: [0xff6a3a, 0x3ad8ff, 0xffd95a], lamp: { every: 52, tone: 0xffa850, kind: 'lantern' }, garland: null, people: 0, walk: [4, 8], pave: null, glow: [0xffa050, 0], dry: 0.2, mist: [0.84, 0.72, 0.6], extra: ['arches', 'caravan'],
    scatter: [RAIL, ['spire', 46, [-46, -29], [0.7, 1.35]], ['redRock', 17, [-40, -27], [2, 5]], ['redRock', 9, [-10, -6], [0.35, 0.95]], ['saxaul', 9, [-28, -7.4], [0.7, 1.5]], ['tuft', 4, [-14, -4.4], [0.6, 1.2]], ['camel', 4.4, [-11.4, -11.4], [0.95, 1.05]]],
  },
  botqoq: {
    mode: Mode.Chalet, front: 13, flat: 40, house: { chance: 0.62, wide: [7.5, 10.5], floors: [1, 1], gap: [9, 24], deep: 8, tones: [0x5a4330, 0x4a3828, 0x66503a, 0x4d4437] }, roof: { kind: 'gable', tones: [0x3a352b, 0x463a2c, 0x35382f] }, signs: 0,
    neon: [0xffb060], lamp: { every: 17, tone: 0xffa850, kind: 'lantern' }, garland: { every: 51, tones: [0xffa850, 0xffc070, 0x9affb0], high: 7.4 },
    people: 0, walk: [4, 8], pave: null, glow: [0xbfe8d8, 0.1], dry: 0.5, pool: 0.8, mist: [0.46, 0.51, 0.47], extra: ['stilts', 'marsh'],
    scatter: [RAIL, ['bayou', 12, [-20, -9.5], [0.8, 1.2]], ['bayou', 17, [-42, -33], [1, 1.5]], ['deadTree', 37, [-30, -12], [0.7, 1.2]], ['reed', 2.7, [-8.4, -4.6], [0.8, 1.5]], ['reed', 4, [-26, -9], [0.8, 1.6]], ['bush', 19, [-26, -7], [0.5, 1.1]], ['heron', 41, [-19, -8], [1, 1.25]]],
  },
  tuz: {
    mode: Mode.Village, front: 14, flat: 60, house: { chance: 0, wide: [9, 10], floors: [1, 1], gap: [60, 60], deep: 8, tones: [0xffffff] }, roof: { kind: 'gable', tones: [0xffffff] }, signs: 0,
    neon: [0xffb060], lamp: { every: 32, tone: 0xffbe78, kind: 'lantern' }, garland: null, people: 0, walk: [4, 8], pave: null, glow: [0xffc0a0, 0], dry: 0.5, pool: 0.92, extra: ['balloons', 'camp'],
    scatter: [RAIL, ['saltCone', 5.2, [-10.6, -10.6], [0.8, 1.05]], ['saltCone', 15, [-42, -30], [1.1, 2]], ['saltHeap', 26, [-28, -14], [0.6, 1.5]], ['flamingo', 5.5, [-32, -13], [1, 1.3]], ['flag', 32, [-4.8, -4.8], [1, 1]]],
  },
}
