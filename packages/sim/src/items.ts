import { SURFACES } from '@sr/content'
import { deckLine, type Deck } from './decks.ts'
import { clamp } from './dmath.ts'
import { createRng } from './rng.ts'

/** coin, fuel — yig'iladi; ramp, rock, log — qimirlamaydi; crate, barrel — urilsa uchib ketadi. */
export type ItemKind = 'coin' | 'fuel' | 'ramp' | 'rock' | 'log' | 'crate' | 'barrel'

export interface Item {
  kind: ItemKind
  x: number
  /** Tanga va kanistr uchun markaz, qolganlari uchun yer balandligi. */
  y: number
  /** Tanga qiymati. */
  value: number
  /** Yer qiyaligi (burchak, rad). */
  tilt: number
}

interface Ground { length: number; decks: Deck[]; heightAt(x: number): number; slopeAt(x: number): number; surfaceAt(x: number): number }

export const FIXED: ReadonlySet<ItemKind> = new Set(['ramp', 'rock', 'log'])
export const LOOSE: ReadonlySet<ItemKind> = new Set(['crate', 'barrel'])

/**
 * Yo'lga tanga, benzin va to'siqlarni joylaydi. O'z tasodif ketma-ketligi bor,
 * shuning uchun buyumlar o'zgarsa ham trassa shakli o'zgarmaydi.
 */
export function placeItems(track: Ground, seed: number, hard: number): Item[] {
  const rng = createRng((seed ^ 0x5bd1e995) >>> 0)
  const between = (lo: number, hi: number) => lo + (hi - lo) * rng()
  const { length, decks } = track
  /** Tramplindan ko'prikdan keyingi qo'nish joyigacha. */
  const forkAt = (x: number) => decks.find((d) => x > d.foot - 6 && x < d.x1 + 52)
  const items: Item[] = []
  const put = (kind: ItemKind, x: number, up: number, value = 0) => {
    const s = track.slopeAt(x)
    items.push({ kind, x, y: track.heightAt(x) + up, value, tilt: s - (s * s * s) / 3 })
  }

  // Benzin: oralig'i asta uzayadi. Bittasini o'tkazib yuborgan tejab haydasa yetib oladi, ikkitasini — yo'q.
  const cans: number[] = []
  for (let x = between(330, 380); x < length - 60; x += between(380, 440) + (90 + 60 * hard) * (x / length)) {
    // Ko'prikka chiqqan ham, tagidan o'tgan ham oladi: kanistr ikki yo'l qo'shilgan joyda turadi.
    const fork = forkAt(x)
    if (fork) x = fork.x1 + 34
    cans.push(x)
    put('fuel', x, 0.85)
  }
  const clearOfCans = (x: number, gap: number) => cans.every((c) => Math.abs(c - x) > gap)

  // To'siqlar: faqat tekisroq joyda va benzindan uzoqda.
  const blocks: number[] = []
  const flat = (x: number, limit: number) => {
    for (let d = -3; d <= 3; d += 1.5) if (Math.abs(track.slopeAt(x + d)) > limit) return false
    return true
  }
  // Sakrash joyidan keyin to'siq qo'yilmaydi: o'yinchi uni ko'rmay ustiga qo'nib qolardi.
  const blind = (x: number) => {
    for (let d = 3; d < 42; d += 1.5) if (track.slopeAt(x - d) - track.slopeAt(x - d + 4.5) > 0.1) return true
    return false
  }
  const fits = (x: number) => !forkAt(x) && flat(x, 0.16) && clearOfCans(x, 14) && !blind(x)
  for (let x = 150; x < length - 40;) {
    let at = -1
    for (let i = 0; i < 24 && at < 0; i++) if (fits(x + i * 2.5)) at = x + i * 2.5
    if (at < 0) { x += 45; continue }
    const soil = SURFACES[track.surfaceAt(at)].natural
    const pick = rng()
    if (pick < 0.42) put(soil ? (rng() < 0.55 ? 'rock' : 'log') : 'ramp', at, 0)
    else if (pick < 0.74 || !flat(at, 0.04)) {
      // Qutilar uyumi: 1–3 ta, ustma-ust.
      const n = 1 + Math.floor(rng() * (2.4 + hard))
      for (let i = 0; i < n; i++) put('crate', at + (i % 2) * 0.12, CRATE * (2 * i + 1) + 0.01)
    } else {
      put('barrel', at, BARREL + 0.01)
      if (rng() < 0.4) put('barrel', at + 0.9, BARREL + 0.01)
    }
    blocks.push(at)
    x = at + between(60, 115) * (1 - 0.3 * hard) * (1 - (0.25 * at) / length)
  }

  // Tangalar: yer bo'ylab yoki yoy shaklida, uzoqlashgan sari qimmatroq.
  for (let x = 40; x < length - 20;) {
    const n = 5 + Math.floor(rng() * 5)
    const arc = rng() < 0.4 ? between(0.7, 1.7) : 0
    const far = x / length
    const value = rng() < clamp(far * 0.55 - 0.08, 0, 0.4) ? 25 : 5
    for (let i = 0; i < n; i++) {
      const px = x + i * 2.1
      const t = i / (n - 1)
      const over = blocks.some((b) => Math.abs(b - px) < 1.6) ? 0.55 : 0
      if (clearOfCans(px, 1.6) && !decks.some((d) => px > d.top && px < d.x1 + 3)) put('coin', px, 0.75 + Math.max(over, arc * 4 * t * (1 - t)), value)
    }
    const mid = x + ((n - 1) * 2.1) / 2
    if (far > 0.3 && arc > 1.2 && rng() < 0.5 && !forkAt(mid)) put('coin', mid, 3.1, 100)
    x += n * 2.1 + between(16, 46)
  }

  // Ko'prik: bir qator qimmat tanga va oxirida eng qimmati. Pastda — oddiy tangalar.
  for (const d of decks) {
    const n = Math.floor((d.x1 - d.x0 - 8) / 2.1)
    const tilt = (d.y1 - d.y0) / (d.x1 - d.x0)
    for (let i = 0; i <= n; i++) {
      const x = d.x0 + 5 + i * 2.1
      items.push({ kind: 'coin', x, y: deckLine(d, x) + 0.75, value: i === n ? 100 : 25, tilt })
      if (i % 2 === 0 && i < 12) put('coin', d.x0 + 8 + i * 2.1, 0.75, 5)
    }
  }
  return items.sort((a, b) => a.x - b.x)
}

/** Quti yarim tomoni va bochka radiusi, metr. */
export const CRATE = 0.34
export const BARREL = 0.31
/** Qimirlamaydigan to'siqlar shakli: yo'l sirtiga nisbatan (x, y). Past mashina ham ustidan o'tadi. */
export const RAMP: [number, number][] = [[-0.7, -0.1], [-0.68, 0], [-0.3, 0.11], [0.3, 0.11], [0.68, 0], [0.7, -0.1]]
export const ROCK: [number, number][] = [[-0.58, -0.1], [-0.55, 0], [-0.28, 0.14], [0.02, 0.18], [0.3, 0.12], [0.52, 0], [0.56, -0.1]]
export const LOG = { radius: 0.24, up: -0.09 }
