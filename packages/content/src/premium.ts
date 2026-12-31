import type { CarKey } from './cars.ts'
import { dayOf, dayStart } from './daily.ts'
import { LADDERS, PEAKS, type Stat } from './tasks.ts'

/**
 * Premium: har oy yangi mavsum. Mavsum oyning 1-kuni, Toshkent vaqti bilan 00:00 da almashadi.
 * 50 daraja, ikki qator mukofot: bepuli hammaga, Premium qatori shu oyni olganlarga.
 */
export const PASS_LEVELS = 50
/** Bir daraja uchun ball. */
export const PASS_XP = 100
/** Yo'lda har 100 metr — 1 ball, kuniga ko'pi bilan shuncha. */
export const ROAD_METRES = 100
export const ROAD_DAY = 120
/** Mavsum tugashiga shuncha kun qolganda olingan Premium keyingi mavsumni ham ochadi. */
export const LATE_DAYS = 7

/** Naqsh turi: rasmi `apps/game/src/car/decal.ts` da chiziladi. */
export type Art = 'snow' | 'claw' | 'bloom' | 'bolt' | 'wave' | 'scale' | 'comet' | 'weave' | 'leaf'
export interface Theme {
  name: string
  art: Art
  /** Bosh rang, uning juftligi va yorug' rang. */
  main: number
  pair: number
  light: number
  /** 1-darajadagi va 50-darajadagi bo'yoq. */
  first: 'metal' | 'gloss' | 'matte' | 'pearl'
  last: 'chrome' | 'stars' | 'pearl'
  plate: string
}

/** 12 oyning mavzusi. Ro'yxat bir yildan keyin boshidan takrorlanadi; mavzuni almashtirsa, id o'sha oyniki qoladi. */
export const THEMES: Theme[] = [
  { name: 'Ayoz', art: 'snow', main: 0x2f7fd0, pair: 0x9fe4ff, light: 0xeaf8ff, first: 'pearl', last: 'chrome', plate: 'AYOZ' },
  { name: 'Boʻri', art: 'claw', main: 0x3c444f, pair: 0x8fb4d8, light: 0xdfe8f2, first: 'matte', last: 'stars', plate: 'BOʻRI' },
  { name: 'Navroʻz', art: 'bloom', main: 0x1f9a55, pair: 0xff8fb4, light: 0xfff0f4, first: 'metal', last: 'pearl', plate: 'NAVROʻZ' },
  { name: 'Lola', art: 'bloom', main: 0xc8102e, pair: 0xffb020, light: 0xffe9b8, first: 'gloss', last: 'chrome', plate: 'LOLA' },
  { name: 'Yashin', art: 'bolt', main: 0x3a22a0, pair: 0xffe11a, light: 0xd8d0ff, first: 'metal', last: 'stars', plate: 'YASHIN' },
  { name: 'Toʻlqin', art: 'wave', main: 0x0878a8, pair: 0x2ff0d0, light: 0xe2fffa, first: 'gloss', last: 'pearl', plate: 'TOʻLQIN' },
  { name: 'Ajdar', art: 'scale', main: 0x7a0e12, pair: 0xff7a10, light: 0xffd873, first: 'pearl', last: 'chrome', plate: 'AJDAR' },
  { name: 'Kometa', art: 'comet', main: 0x141a5c, pair: 0x38c8ff, light: 0xf0f6ff, first: 'metal', last: 'stars', plate: 'KOMETA' },
  { name: 'Ipak yoʻli', art: 'weave', main: 0x0d6a78, pair: 0xe2a83a, light: 0xf6ead0, first: 'metal', last: 'chrome', plate: 'IPAK' },
  { name: 'Xazon', art: 'leaf', main: 0x8a3c10, pair: 0xf2a01e, light: 0xffe0a0, first: 'matte', last: 'pearl', plate: 'XAZON' },
  { name: 'Qora yoʻlbars', art: 'claw', main: 0x16171b, pair: 0xff6a00, light: 0xffc890, first: 'matte', last: 'chrome', plate: 'YOʻLBARS' },
  { name: 'Qish bayrami', art: 'snow', main: 0x0c5a3a, pair: 0xe8b83c, light: 0xfff6dc, first: 'metal', last: 'stars', plate: 'BAYRAM' },
]

/** Premium oynasidagi rasmda har oyning mashinasi: shu oyning qismlari bilan bezalgan (npm run portraits -- seasons). */
export const FACES = ['supra', 'monolit', 'm8', 'vespero', 'zarba', 'libellula', 'aventador', 'parsek', 'tovron', 'camaro', 'trassa', 'impuls'] as const

export interface Season {
  /** Yil × 12 + oy (0 dan): har mavsumniki boshqa. */
  id: number
  /** Oy, 1–12. */
  month: number
  year: number
  theme: Theme
  start: number
  /** Keyingi mavsum boshlanadigan lahza. */
  end: number
}

export function seasonById(id: number): Season {
  const [year, m] = [Math.floor(id / 12), id % 12]
  const first = (y: number, mo: number) => dayStart(Date.UTC(y, mo, 1) / 86_400_000)
  return { id, month: m + 1, year, theme: THEMES[m], start: first(year, m), end: first(year, m + 1) }
}
export function seasonAt(now: number): Season {
  const d = new Date(dayOf(now) * 86_400_000)
  return seasonById(d.getUTCFullYear() * 12 + d.getUTCMonth())
}
/** Hozir olingan Premium qaysi mavsumlarni ochadi. */
export function boughtAt(now: number): number[] {
  const s = seasonAt(now)
  return s.end - now <= LATE_DAYS * 86_400_000 ? [s.id, s.id + 1] : [s.id]
}

/** Mukofot: tanga, olmos yoki hamma mashinaga yaraydigan mavsum qismi ("slot:id"). */
export type Reward = { coins: number } | { gems: number } | { part: string }

/** Premium qatoridagi mavsum qismlari, daraja bo'yicha. */
const PAID_PARTS: Record<number, string> = { 1: 'paint:a', 5: 'plate:', 10: 'lamps:', 15: 'rim:', 20: 'caliper:', 25: 'smoke:', 30: 'tint:', 35: 'neon:', 42: 'stripe:', 50: 'paint:b' }
const FREE_PARTS: Record<number, string> = { 20: 'helmet:', 40: 'ink:' }
export const seasonPart = (month: number, slot: string, last = false): string => `${slot}:oy${month}${last ? '-b' : ''}`
const partFor = (month: number, code: string) => { const [slot, kind] = code.split(':'); return seasonPart(month, slot, kind === 'b') }

/** Shu darajadagi mukofot; bepul qatorda ba'zi darajalar bo'sh. */
export function passReward(month: number, level: number, paid: boolean): Reward | null {
  const code = (paid ? PAID_PARTS : FREE_PARTS)[level]
  if (code) return { part: partFor(month, code) }
  if (paid) return level % 4 === 0 || level === 49 ? { gems: 4 + Math.floor(level / 8) } : { coins: 1000 + 50 * level }
  if (level % 10 === 0) return { gems: 3 + Math.floor(level / 10) }
  return level % 2 ? null : { coins: 300 + 20 * level }
}

export interface Mission {
  /** Mavsum ichidagi kalit: hafta, qator va tartib. */
  id: string
  stat: Stat
  goal: number
  xp: number
  paid: boolean
  /** 0 dan; hafta boshlanmaguncha yopiq. */
  week: number
}

export const WEEKS = 4
/** Hafta mavsumning shu kunidan ochiladi (0 dan). */
export const weekStart = (s: Season, week: number): number => s.start + week * 7 * 86_400_000
export const weekAt = (s: Season, now: number): number => Math.min(WEEKS - 1, Math.max(0, Math.floor((now - s.start) / (7 * 86_400_000))))

/** Maqsadlar hafta sayin o'sadi. Oddiylari — yurish, Premiumniki — mahorat. */
const PLAIN: [Stat, number[]][] = [['metres', [10, 15, 20, 30]], ['finishes', [2, 3, 4, 5]], ['cans', [15, 20, 25, 30]], ['coins', [3000, 4000, 5000, 7000]], ['bridges', [12, 16, 20, 25]], ['daily', [3, 4, 5, 6]]]
const SKILL: [Stat, number[]][] = [['flips', [8, 12, 16, 25]], ['clean', [10, 15, 20, 30]], ['air', [0.7, 0.8, 1, 1.2]], ['speed', [140, 170, 200, 230]], ['metres', [25, 35, 45, 60]], ['coins', [8000, 10_000, 12_000, 15_000]], ['finishes', [4, 6, 8, 10]]]

/** Mavsumning hamma missiyasi: har hafta 4 ta oddiy va 4 ta Premium. Hammaga bir xil. */
export function missionsOf(season: number): Mission[] {
  return Array.from({ length: WEEKS }, (_, week) => [PLAIN, SKILL].flatMap((pool, p) =>
    Array.from({ length: 4 }, (_, i) => {
      const [stat, goals] = pool[(season * 3 + week * 5 + i) % pool.length]
      return { id: `${week}${p ? 'p' : 'o'}${i}`, stat, goal: goals[week], xp: p ? 150 : 100, paid: !!p, week }
    }))).flat()
}
/** Missiya yozuvi: vazifalar narvoniniki bilan bir xil. */
export const missionText = (stat: Stat) => LADDERS.find((l) => l.stat === stat)!
export const isPeak = (stat: Stat) => PEAKS.includes(stat)

/** Premium kodini shu Telegram manzilidan olishadi (saytdagi aloqa bilan bir xil). */
export const PREMIUM_SELLER = 'Javohirbek_10_03'
/** Pulga sotiladigan mashinalar, so'm: eng qimmat beshtasi. Tangaga olinmaydi, Premium kabi kod bilan ochiladi va butunlay qoladi. */
export const SOUM: Partial<Record<CarKey, number>> = { impuls: 80_000, piuma: 105_000, libellula: 130_000, parsek: 155_000, tovron: 180_000 }
/** Ega oynasidagi tugmalar: bir bosishda nechta kod chiqadi. */
export const MINT_STEPS = [1, 5, 10]
/** Narxi hali belgilanmagan: egasi aytgach, shu yerga yoziladi ("25 000 soʻm"). `null` — oynada narx ko'rinmaydi. */
export const PREMIUM_PRICE: string | null = null
