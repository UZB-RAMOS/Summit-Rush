import type { MapId } from './routes.ts'

/** O'yinchi darajasi: yo'ldan yig'ilgan olmoslar soni bilan ko'tariladi. Olmosning o'zi ketmaydi, hamyonda qoladi. */
export const TOP_LEVEL = 50

/** Tanga yetmaganda bitta olmos shuncha tanga o'rnini bosadi. */
export const GEM_COINS = 300

/** `level` dan keyingisiga o'tish uchun yig'iladigan olmos. */
export const levelCost = (level: number): number => Math.min(100, 10 + 5 * (level - 1))
/** `level` ga yetganda beriladigan tanga. */
export const levelCoins = (level: number): number => 500 + 100 * level
/** `level` ga yetganda sovg'a qilinadigan olmos. */
export const levelGems = (level: number): number => Math.min(25, 4 + Math.floor(level / 2))

/** Shu darajaga yetgan odamga xarita masofasiz ham ochiladi. */
export const LEVEL_MAPS: Partial<Record<MapId, number>> = { qum: 3, qor: 5, botqoq: 7, neft: 9, tuz: 11 }
