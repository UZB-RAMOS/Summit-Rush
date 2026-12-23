/** Ko'prik usti: (x0, y0) dan (x1, y1) gacha to'g'ri chiziq. */
export interface Line { x0: number; y0: number; x1: number; y1: number }

/** Jarlik ustidagi baland ko'prik: tezligi yetgan mashina tramplindan ustiga chiqadi, yetmagani pastki yo'lda qoladi. */
export interface Deck extends Line {
  /** Tramplin boshi va cho'qqisi. */
  foot: number
  top: number
  /** Chiqish uchun kerakli tezlik, m/s. */
  speed: number
}

/** Asosiy yo'ldagi eski yog'och ko'prik: ustida sekinlagan mashinani uzoq ko'tarmaydi. */
export interface Span extends Line {
  /** Jar tubi, ko'prikdan necha metr past. */
  depth: number
  /** Tekis tubning boshi va oxiri, metr. */
  low: [number, number]
}

/** Ko'prikning yurish paytidagi holati. */
export interface BridgeState {
  readonly line: Line
  /** 0 — butun, 1 — sinadi. */
  strain: number
  /** Singan qadam; 0 — hali butun. */
  broke: number
  /** Singan joyi, metr. */
  at: number
}

/** Ko'prikning kirish tumshug'i: orqa g'ildirak qirraga urilmay ko'tariladi. */
export const NOSE = { length: 0.9, drop: 0.35 }
export const DECK_THICKNESS = 0.3
/** Taxta tramplin: eni va cho'qqidagi qiyaligi. */
export const KICK = { width: 14, slope: 0.31 }
/** To'xtab turgan mashinani ko'prik shuncha soniya ko'taradi; og'ir mashinani kamroq. */
export const PATIENCE_S = 2.2
export const patience = (mass: number): number => PATIENCE_S * Math.max(0.65, Math.min(1.1, 1.3 - mass / 5000))
/** Shundan tez yurgan mashina ko'prikka zarar bermaydi, m/s; bir m/s dan sekini — to'liq yuk. */
export const SAFE_SPEED = 6
/** Shuncha shikastlangan ko'prik mashina o'tib bo'lgach baribir qulaydi. */
export const FRAIL = 0.25

/** Usti chizig'i; kirishdan oldin tumshuq bo'ylab pastga davom etadi. */
export function deckLine(d: Line, x: number): number {
  if (x < d.x0) return d.y0 - ((d.x0 - x) * NOSE.drop) / NOSE.length
  return d.y0 + ((x - d.x0) * (d.y1 - d.y0)) / (d.x1 - d.x0)
}

/** Cho'qqidan `up` metr balanddagi ko'prik: eng kichik tezlik bilan yetiladigan joyga qo'yiladi. */
export function makeDeck(foot: number, top: number, y: number, up: number, long: number): Deck {
  const x0 = top + (2 * up) / KICK.slope
  return { x0, y0: y + up, x1: x0 + long, y1: y + up - long * 0.07, foot, top, speed: Math.sqrt(2 * 9.81 * up) / KICK.slope }
}

/** Shu nuqtadan pastdagi butun ko'prik; yo'q bo'lsa — null. */
export const bridgeBelow = (bridges: readonly BridgeState[], x: number, y: number): Line | null =>
  bridges.find(({ line: d, broke }) => !broke && x > d.x0 - NOSE.length && x < d.x1 && y > deckLine(d, x))?.line ?? null
