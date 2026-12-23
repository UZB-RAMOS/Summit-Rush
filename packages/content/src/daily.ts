import { type CarKey } from './cars.ts'
import { DAILY } from './dailyList.ts'
import { routeById, type MapId } from './routes.ts'
import { type Levels } from './upgrades.ts'

/** Kunlik trassa: UTC sana bo'yicha hammada bir xil yo'l, mashina va daraja. Natija faqat mahoratga bog'liq. */
export interface Daily {
  /** 1970-yildan beri o'tgan kunlar (UTC). */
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
export const DAILY_LENGTH = 2500
export const DAILY_LEVELS: Levels = [5, 5, 5, 5, 5]

export function dailyCourse(now: number): Daily {
  const day = Math.floor(now / DAY_MS)
  const [map, seed, car] = DAILY[day % DAILY.length]
  return { day, map, seed, length: DAILY_LENGTH, hard: routeById(map).hard, car, levels: [...DAILY_LEVELS], bonus: 2 }
}

/** Keyingi trassagacha qolgan vaqt, ms. */
export const dailyLeft = (now: number): number => DAY_MS - (now % DAY_MS)
