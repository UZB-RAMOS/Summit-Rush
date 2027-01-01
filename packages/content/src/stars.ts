import { ROUTES, type MapId, type Route } from './routes.ts'

/**
 * Har xaritada uch yulduz: marraga yetish, tez yetish va tangalarning ko'pini yig'ish. Har biri bir marta mukofot beradi,
 * uchalasi bitta yurishda olinishi shart emas.
 * Tezlik va tanga bir-biriga qarshi: gazni bosib turgan odam tangalarning yarmidan kamini oladi,
 * qatorma-qator yig'adigan ehtiyotkor haydovchi esa vaqtga ulgurmaydi.
 */
export const STAR = { finish: 1, time: 2, coins: 4 } as const
export const ALL_STARS = STAR.finish | STAR.time | STAR.coins

/** Shuncha soniyada yetish kerak: zavod holatidagi eng arzon mashina ulgurmaydi, 6-darajagacha kuchaytirilgani ulguradi (sinov tekshiradi). */
export const STAR_TIME: Record<MapId, number> = { vodiy: 59, qum: 65, qor: 65, botqoq: 74, neft: 80, tuz: 92, samarqand: 68, shahar: 81 }
/** Yo'ldagi tangalar qiymatining shuncha qismi. */
export const STAR_COINS = 0.7

const REWARD = { [STAR.finish]: 300, [STAR.time]: 700, [STAR.coins]: 500 }
/** Shu yulduzlarning mukofoti, tangada. */
export const starCoins = (route: Route, bits: number): number =>
  Object.entries(REWARD).reduce((n, [bit, coins]) => n + (bits & Number(bit) ? Math.round((coins * route.bonus) / 10) * 10 : 0), 0)

/** Marraga yetgan yurish qaysi yulduzlarga arziydi. */
export const starsFor = (route: Route, seconds: number, haul: number): number =>
  STAR.finish | (seconds <= STAR_TIME[route.id] ? STAR.time : 0) | (haul >= STAR_COINS ? STAR.coins : 0)

export const starCount = (bits: number): number => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1)
export const MOST_STARS = ROUTES.length * 3
