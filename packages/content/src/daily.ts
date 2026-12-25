import { type CarKey } from './cars.ts'
import { DAILY } from './dailyList.ts'
import { routeById, type MapId } from './routes.ts'
import { type Levels } from './upgrades.ts'

/** Kunlik trassa: Toshkent sanasi bo'yicha hammada bir xil yo'l, mashina va daraja. Natija faqat mahoratga bog'liq. */
export interface Daily {
  /** 1970-yildan beri o'tgan kunlar (Toshkent vaqti). */
  day: number
  map: MapId
  seed: number
  length: number
  hard: number
  car: CarKey
  levels: Levels
  bonus: number
}

const DAY_MS = 86_400_000
/** Toshkent UTC dan 5 soat oldinda, yozgi vaqt yo'q: kun shu yerda yarim tunda almashadi. */
const TASHKENT_MS = 5 * 3_600_000

/** Kun raqami: kunlik trassa, reyting va kunlik sovg'a birga almashadi. */
export const dayOf = (now: number): number => Math.floor((now + TASHKENT_MS) / DAY_MS)
/** Shu kun boshlangan lahza, ms. */
export const dayStart = (day: number): number => day * DAY_MS - TASHKENT_MS

export const DAILY_LENGTH = 2500
/** Kunlik trassaga kuniga shuncha marta chiqish mumkin; qayta start ham sanaladi. */
export const DAILY_TRIES = 5
export const DAILY_LEVELS: Levels = [5, 5, 5, 5, 5]

export function dailyCourse(now: number): Daily {
  const day = dayOf(now)
  const [map, seed, car] = DAILY[day % DAILY.length]
  return { day, map, seed, length: DAILY_LENGTH, hard: routeById(map).hard, car, levels: [...DAILY_LEVELS], bonus: 2 }
}

/** Keyingi trassagacha qolgan vaqt, ms. */
export const dailyLeft = (now: number): number => dayStart(dayOf(now) + 1) - now
