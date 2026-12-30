import { deckLine, type Deck, type Span } from './decks.ts'
import { clamp } from './dmath.ts'
import { createRng } from './rng.ts'
import { LANES } from './steer.ts'

/** Yo'lda faqat yig'iladigan narsa turadi: to'siq yo'q. Olmos bilan keyingi darajaga chiqiladi. */
export type ItemKind = 'coin' | 'fuel' | 'gem'

export interface Item {
  kind: ItemKind
  x: number
  /** Markazining balandligi. */
  y: number
  /** Qaysi qatorda: yo'l o'rtasidan yonga, metr. Berilmasa — hamma qatordan olinadi. */
  z?: number
  /** Tanga yoki olmos soni. */
  value: number
}
/** Oddiy, qimmat va eng qimmat tanga. */
export const COINS = [1, 5, 20] as const
const [PLAIN, DEAR, BEST] = COINS
/** Buyum markazi yo'l yuzidan shuncha metr balandda: hammasi yerda turadi, havoda hech narsa yo'q. */
export const UP: Record<ItemKind, number> = { coin: 0.36, gem: 0.72, fuel: 0.5 }
interface Ground { length: number; decks: Deck[]; spans: Span[]; heightAt(x: number): number }

/**
 * Yo'lga tanga, benzin va olmos joylaydi. O'z tasodif ketma-ketligi bor,
 * shuning uchun buyumlar o'zgarsa ham trassa shakli o'zgarmaydi.
 */
export function placeItems(track: Ground, seed: number, hard: number): Item[] {
  const rng = createRng((seed ^ 0x5bd1e995) >>> 0)
  const between = (lo: number, hi: number) => lo + (hi - lo) * rng()
  const { length, decks, spans } = track
  // Qatorlar ham o'z ketma-ketligi bilan: tangalarning x bo'yicha joyi ularga bog'liq emas.
  const side = createRng((seed ^ 0x3c6ef372) >>> 0)
  const items: Item[] = []
  const put = (kind: ItemKind, x: number, z: number, value = 0) => {
    // Jar ustida buyum ko'prik bilan bir tekisda turadi.
    const span = spans.find((s) => x > s.x0 && x < s.x1)
    items.push({ kind, x, y: (span ? deckLine(span, x) : track.heightAt(x)) + UP[kind], z, value })
  }

  // Benzin: oralig'i asta uzayadi. Bittasini o'tkazib yuborgan tejab haydasa yetib oladi, ikkitasini — yo'q.
  const cans: number[] = []
  for (let x = between(330, 380); x < length - 60; x += between(380, 440) + (90 + 60 * hard) * (x / length)) {
    // Ko'prikka chiqqan ham, tagidan o'tgan ham oladi: kanistr ikki yo'l qo'shilgan joyda turadi.
    const fork = decks.find((d) => x > d.foot - 6 && x < d.x1 + 52)
    if (fork) x = fork.x1 + 34
    // Sinadigan ko'prik ustida ham turmaydi: ko'prik qulagan bo'lsa, unga yetib bo'lmasdi.
    const span = spans.find((s) => x > s.x0 - 3 && x < s.x1 + 3)
    if (span) x = span.x1 + 6
    cans.push(x)
    // Ikkita kanistr bir qator oralab turadi: qayerda ketayotgan bo'lsa ham, ko'pi bilan qo'shni qatorga o'tiladi.
    const lane = side() < 0.5 ? 0 : 1
    put('fuel', x, LANES[lane])
    put('fuel', x, LANES[lane + 2])
  }

  // Tangalar: yer bo'ylab, uzoqlashgan sari qimmatroq. Ba'zi to'dalarning oxirida eng qimmati turadi.
  // Bir necha to'da bitta qatorda turadi, keyin qo'shni qatorga o'tadi; ba'zan to'daning o'zi qiyshayib o'tadi.
  let lane = 2
  for (let x = 40; x < length - 20;) {
    const n = 5 + Math.floor(rng() * 5)
    const rich = rng() < 0.4 && between(0.7, 1.7) > 1.2
    const far = x / length
    const was = lane
    if (x > 90 && side() < 0.5) lane = lane === 0 ? 1 : lane === 3 ? 2 : lane + (side() < 0.5 ? -1 : 1)
    const from = side() < 0.45 ? LANES[was] : LANES[lane]
    const value = rng() < clamp(far * 0.55 - 0.08, 0, 0.4) ? DEAR : PLAIN
    for (let i = 0; i < n; i++) {
      const px = x + i * 2.1
      const t = i / (n - 1)
      if (cans.every((c) => Math.abs(c - px) > 1.6) && !decks.some((d) => px > d.top && px < d.x1 + 3)) put('coin', px, from + (LANES[lane] - from) * t, value)
    }
    const end = x + n * 2.1 + 0.6
    if (far > 0.3 && rich && rng() < 0.5 && end < length - 5 && cans.every((c) => Math.abs(c - end) > 1.6) && !decks.some((d) => end > d.foot - 6 && end < d.x1 + 52)) put('coin', end, LANES[lane], BEST)
    x += n * 2.1 + between(16, 46)
  }

  // Baland ko'prik: bir qator qimmat tanga va oxirida eng qimmati. Pastda — oddiy tangalar.
  for (const d of decks) {
    const n = Math.floor((d.x1 - d.x0 - 8) / 2.1)
    const z = LANES[1 + Math.floor(side() * 2)]
    for (let i = 0; i <= n; i++) {
      const x = d.x0 + 5 + i * 2.1
      items.push({ kind: 'coin', x, y: deckLine(d, x) + UP.coin, z, value: i === n ? BEST : DEAR })
      if (i % 2 === 0 && i < 12) put('coin', d.x0 + 8 + i * 2.1, z, PLAIN)
    }
  }
  // Ba'zi jarlarning tubida xazina: ko'prikni sindirgan ham quruq qolmaydi.
  for (const s of spans) {
    if (rng() > 0.4) continue
    const x = s.x0 + (s.x1 - s.x0) * 0.4
    const z = LANES[1 + Math.floor(side() * 2)]
    for (let i = -1; i <= 1; i++) items.push({ kind: 'coin', x: x + i * 1.6, y: track.heightAt(x + i * 1.6) + UP.coin, z, value: i ? DEAR : BEST })
  }
  // Olmoslar: o'z tasodif ketma-ketligi bilan, tangalar joyi o'zgarmaydi. Hammasi yerda: qatorga o'tilsa bas.
  const luck = createRng((seed ^ 0x2f6e2b1) >>> 0)
  const gem = (x: number, y: number) => items.push({ kind: 'gem', x, y, z: LANES[Math.floor(side() * 4)], value: 1 })
  for (let x = 130 + luck() * 60; x < length - 40; x += 190 + luck() * 90) {
    let px = x
    while (items.some((i) => Math.abs(i.x - px) < 1.7) || spans.some((s) => px > s.x0 - 3 && px < s.x1 + 3) || decks.some((d) => px > d.top - 2 && px < d.x1 + 3)) px += 1
    luck() // oldin balandlik shu yerda tanlanardi: keyingi olmoslarning joyi o'zgarmasin
    gem(px, track.heightAt(px) + UP.gem)
  }
  for (const d of decks) gem((d.x0 + d.x1) / 2, deckLine(d, (d.x0 + d.x1) / 2) + UP.gem)
  return items.sort((a, b) => a.x - b.x)
}
