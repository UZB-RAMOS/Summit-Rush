/** Jarlik ustidagi ko'prik: tezligi yetgan mashina tramplindan ustiga chiqadi, yetmagani pastki yo'lda qoladi. */
export interface Deck {
  /** Usti: (x0, y0) dan (x1, y1) gacha to'g'ri chiziq. */
  x0: number
  y0: number
  x1: number
  y1: number
  /** Tramplin boshi va cho'qqisi. */
  foot: number
  top: number
  /** Chiqish uchun kerakli tezlik, m/s. */
  speed: number
}

/** Ko'prikning kirish tumshug'i: orqa g'ildirak qirraga urilmay ko'tariladi. */
export const NOSE = { length: 0.9, drop: 0.35 }
export const DECK_THICKNESS = 0.3
/** Taxta tramplin: eni va cho'qqidagi qiyaligi. */
export const KICK = { width: 14, slope: 0.31 }

/** Usti chizig'i; kirishdan oldin tumshuq bo'ylab pastga davom etadi. */
export function deckLine(d: Deck, x: number): number {
  if (x < d.x0) return d.y0 - ((d.x0 - x) * NOSE.drop) / NOSE.length
  return d.y0 + ((x - d.x0) * (d.y1 - d.y0)) / (d.x1 - d.x0)
}

/** Cho'qqidan `up` metr balanddagi ko'prik: eng kichik tezlik bilan yetiladigan joyga qo'yiladi. */
export function makeDeck(foot: number, top: number, y: number, up: number, long: number): Deck {
  const x0 = top + (2 * up) / KICK.slope
  return { x0, y0: y + up, x1: x0 + long, y1: y + up - long * 0.07, foot, top, speed: Math.sqrt(2 * 9.81 * up) / KICK.slope }
}

/** Shu nuqtadan pastdagi ko'prik; yo'q bo'lsa — null. */
export const deckBelow = (decks: Deck[], x: number, y: number): Deck | null =>
  decks.find((d) => x > d.x0 - NOSE.length && x < d.x1 && y > deckLine(d, x)) ?? null
