import type { SurfaceKey } from './surfaces.ts'
export type MapId = 'vodiy' | 'qum' | 'qor' | 'botqoq' | 'neft' | 'tuz' | 'samarqand' | 'shahar'

/** Relyef qoidalari. Bo'laklar: 0 tepalik, 1 to'lqinlar, 2 tramplin, 3 zinapoya, 4 uzun tushish. */
export interface Relief {
  /** Navbat bilan almashadigan ikki yer turi. */
  ground: [main: SurfaceKey, other: SurfaceKey]
  kinds: number[]
  /** Hamma bo'lakni uzaytiradi. */
  stretch: number
  /** Tushishlar ko'tarilishdan necha barobar tik: sirpanchiq yerda ham harakat bo'lsin. */
  drop: number
  /** Tramplin balandligi. */
  kick: number
}

export interface Route {
  id: MapId
  name: string
  seed: number
  length: number
  /** 0 — oson, 1 — qiyin: tepaliklar tikroq, to'siqlar zichroq. */
  hard: number
  /** Tanga ko'paytirgichi. */
  bonus: number
  /** Oldingi xaritada shuncha metr yurilgach ochiladi. */
  unlock: number
  relief: Relief
}

export const ROUTES: Route[] = [
  { id: 'vodiy', name: 'Yashil vodiy', seed: 2, length: 3000, hard: 0, bonus: 1, unlock: 0, relief: { ground: ['asphalt', 'soil'], kinds: [0, 1, 2, 3, 4], stretch: 1, drop: 1, kick: 1 } },
  { id: 'qum', name: 'Qizil qum', seed: 21, length: 3500, hard: 0.2, bonus: 1.1, unlock: 2000, relief: { ground: ['hardpan', 'sand'], kinds: [1, 0, 1, 2, 4], stretch: 1.45, drop: 1.25, kick: 1.1 } },
  { id: 'qor', name: 'Oq dovon', seed: 101, length: 3500, hard: 0.4, bonus: 1.2, unlock: 2500, relief: { ground: ['snow', 'ice'], kinds: [0, 3, 4, 1, 2], stretch: 1.2, drop: 1.7, kick: 1.1 } },
  { id: 'botqoq', name: 'Botqoq oʻrmon', seed: 101, length: 4000, hard: 0.6, bonus: 1.3, unlock: 2500, relief: { ground: ['mud', 'boards'], kinds: [1, 0, 3, 1, 2], stretch: 0.95, drop: 1.4, kick: 1 } },
  { id: 'neft', name: 'Neft shahri', seed: 58, length: 4000, hard: 0.8, bonus: 1.35, unlock: 3000, relief: { ground: ['wet', 'steel'], kinds: [2, 3, 0, 2, 4], stretch: 1.1, drop: 1, kick: 1.1 } },
  { id: 'tuz', name: 'Tuz koʻli', seed: 104, length: 5000, hard: 1, bonus: 1.45, unlock: 3000, relief: { ground: ['salt', 'brine'], kinds: [2, 4, 0, 2, 1], stretch: 1.7, drop: 1.1, kick: 1.2 } },
  // Yangi xarita doim ro'yxat oxiriga qo'shiladi: yozuv kodlarida va do'stlar rekordida xaritaning tartib raqami turadi.
  { id: 'samarqand', name: 'Qadimiy Samarqand', seed: 4, length: 3500, hard: 0.15, bonus: 1.05, unlock: 0, relief: { ground: ['asphalt', 'hardpan'], kinds: [0, 3, 1, 2, 4], stretch: 1.15, drop: 1.05, kick: 1.05 } },
  { id: 'shahar', name: 'Tungi shahar', seed: 3, length: 4000, hard: 0.5, bonus: 1.2, unlock: 0, relief: { ground: ['wet', 'asphalt'], kinds: [2, 0, 4, 2, 3], stretch: 1.25, drop: 1.1, kick: 1.15 } },
]
/**
 * Sinov yo'li: hammaga birinchi kundan ochiq, tekis va bo'm-bo'sh. Mashinaning tezligi va kuchi shu yerda o'lchanadi:
 * benzin kamaymaydi, tanga va rekord yozilmaydi. Asosiy ro'yxatga kirmaydi.
 */
export const PROVING = { id: 'sinov', name: 'Sinov yoʻli', map: 'vodiy', length: 5000 } as const

/** Bitta yurishdan eng ko'pi bilan shuncha tanga olinadi: qaysi xarita, trik yoki poyga bo'lishidan qat'i nazar. */
export const RUN_LIMIT = 4000
/** Yo'ldan yig'ilgani hamyonga qancha bo'lib tushadi. */
export const runCoins = (raw: number, bonus: number): number => Math.min(RUN_LIMIT, Math.floor(raw * bonus))

export const routeById = (id: string): Route => ROUTES.find((r) => r.id === id) ?? ROUTES[0]
