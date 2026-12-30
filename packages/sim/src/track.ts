import { routeById, SURFACES, surfaceId, type MapId, type SurfaceId } from '@sr/content'
import { KICK, makeDeck, type Deck, type Span } from './decks.ts'
import { clamp } from './dmath.ts'
import { placeItems, type Item } from './items.ts'
import { createRng } from './rng.ts'

export const TRACK_STEP = 0.5
/** Startdan orqadagi va marradan keyingi tekis joy, metr. */
export const TRACK_BEFORE = 40
export const TRACK_AFTER = 160

export interface Track {
  seed: number
  length: number
  hard: number
  map: MapId
  /** x bo'yicha tartiblangan tanga va benzin. */
  items: Item[]
  /** Yuqori yo'llar, x bo'yicha tartibda. */
  decks: Deck[]
  /** Jarlik ustidagi sinadigan ko'priklar, x bo'yicha tartibda. */
  spans: Span[]
  startX: number
  xs: Float32Array
  ys: Float32Array
  /** surface[i] — i va i+1 nuqtalar orasidagi yer turi. */
  surface: Uint8Array
  heightAt(x: number): number
  slopeAt(x: number): number
  surfaceAt(x: number): SurfaceId
  /** Sinov yo'li: benzin kamaymaydi, nazorat nuqtasi va mukofot yo'q. */
  proving?: true
}

export const BOARDS = surfaceId('boards')
/** Jar qirg'oqlari: har xaritada tishlashadigan tosh-tuproq, shunda tushib ketgan mashina chiqib oladi. */
export const BANK = surfaceId('bank')

type Shape = 'smooth' | 'kicker'
interface Node { x: number; y: number; shape: Shape }

/** Eng katta tiklik h/w dan necha barobar ko'p. */
const STEEPNESS: Record<Shape, number> = { smooth: 1.5, kicker: 2 }

function ease(shape: Shape, t: number): number {
  return shape === 'smooth' ? t * t * (3 - 2 * t) : t * t
}

/** Urug'dan trassa yaratadi. Hech bir ko'tarilish yer turi ruxsat bergan tiklikdan oshmaydi. */
export function generateTrack(seed: number, length: number, hard = 0, map: MapId = 'vodiy'): Track {
  const { ground, kinds, stretch, drop, kick } = routeById(map).relief
  const [main, other] = ground.map((key) => surfaceId(key))
  const rng = createRng(seed)
  const between = (lo: number, hi: number) => lo + (hi - lo) * rng()

  // 1. Yer turlari navbat bilan almashadi.
  const zones: { end: number; id: SurfaceId }[] = []
  let zoneId: SurfaceId = main
  for (let x = 220 + between(0, 60); ; x += between(180, 380) * SURFACES[zoneId].span) {
    zones.push({ end: x, id: zoneId })
    zoneId = zoneId === main ? other : main
    if (x > length + TRACK_AFTER) break
  }
  const zoneAt = (x: number) => (zones.find((z) => x < z.end) ?? zones[zones.length - 1]).id
  const slopeLimit = (a: number, b: number) => {
    let limit = 1
    for (let x = a; x <= b + 1; x += 2) {
      const s = SURFACES[zoneAt(x)]
      limit = Math.min(limit, s.maxSlope - s.roughness * 1.8)
    }
    return limit
  }

  // 2. Relyef: tayyor bo'laklar ketma-ketligi.
  const decks: Deck[] = []
  const spans: Span[] = []
  const nodes: Node[] = [{ x: -TRACK_BEFORE, y: 0, shape: 'smooth' }, { x: 30, y: 0, shape: 'smooth' }]
  let x = 30
  let y = 0
  const add = (across: number, up: number, shape: Shape = 'smooth') => {
    const width = across * stretch
    const dy = up * stretch * (up < 0 ? drop : shape === 'kicker' ? kick : 1)
    const maxDy = (slopeLimit(x, x + width) * width) / STEEPNESS[shape]
    // Tushish ko'tarilishdan biroz tikroq bo'lishi mumkin, lekin yengil.
    y += clamp(dy, -maxDy * 1.15 * drop, maxDy)
    x += width
    nodes.push({ x, y, shape })
  }
  /** Ayri yo'l: tezlik olish joyi, taxta tramplin, jarlik va ustidagi ko'prik. O'lchamlari xaritaga qarab cho'zilmaydi. */
  const fork = () => {
    const go = (width: number, dy: number, shape: Shape = 'smooth') => { x += width; y += dy; nodes.push({ x, y, shape }) }
    go(46, -2.4)
    const foot = x
    go(KICK.width, (KICK.width * KICK.slope) / 2, 'kicker')
    const deck = makeDeck(foot, x, y, 1 + 0.15 * hard, between(30, 44))
    decks.push(deck)
    go(16.5, -4.4)
    go(deck.x1 - x - 4, 0)
    go(26, -2)
    go(30, 0)
  }
  /** Jarlik: tik qirg'oq, chuqur tub va chiqsa bo'ladigan qiyalik. Ustida yo'l bilan bir tekis ko'prik, tagi bo'm-bo'sh. */
  const ravine = () => {
    const go = (width: number, dy: number) => { x += width; y += dy; nodes.push({ x, y, shape: 'smooth' }) }
    go(9, 0)
    const x0 = x
    const depth = between(4.8, 6.4)
    go(depth * 2, -depth)
    const from = x
    go(between(6, 16), 0)
    const to = x
    go((depth * STEEPNESS.smooth) / (SURFACES[BANK].maxSlope * 0.94), depth)
    spans.push({ x0, y0: y, x1: x, y1: y, depth, low: [from, to] })
    go(11, 0)
  }
  // Jar kam uchraydi: haydovchi yo'lning o'zidan zavqlansin. Qiyin xaritada ular sal zichroq.
  const gap = () => between(420, 700) * (1 - 0.15 * hard)
  let next = 320 + between(0, 120)
  const forks = Math.max(2, Math.round(length / 1800))
  let last = -1
  while (x < length) {
    if (decks.length < forks && x > (length * (decks.length + 0.45)) / forks) { fork(); next = Math.max(next, x + 60); continue }
    if (x > next && x < length - 110) { ravine(); next = x + gap(); continue }
    const far = clamp(x / length, 0, 1)
    const power = (0.45 + 0.55 * far) * (1 + 0.18 * hard)
    let kind = kinds[Math.floor(rng() * 5)]
    if (kind === last) kind = (kind + 1) % 5
    if (x < 120) kind = 0
    last = kind
    const steep = slopeLimit(x, x + 80)
    switch (kind) {
      case 0: { // tepalik: chiqish va tushish
        const w = between(26, 52)
        const h = w * steep * between(0.4, 0.66) * power
        add(w, h)
        add(between(4, 12), 0)
        add(w * between(0.9, 1.3), -h * between(0.7, 1.25))
        break
      }
      case 1: { // to'lqinlar
        const n = 3 + Math.floor(rng() * 3)
        const w = between(14, 21)
        for (let i = 0; i < n; i++) {
          const h = w * steep * between(0.16, 0.32) * power
          add(w, h)
          add(w, -h)
        }
        break
      }
      case 2: { // tramplin va qo'nish qiyaligi
        add(between(12, 20), 0)
        const w = between(15, 24)
        const h = w * steep * between(0.32, 0.48) * power
        add(w, h, 'kicker')
        add(between(24, 40), -h * between(1.1, 1.8))
        break
      }
      case 3: { // zinapoyasimon ko'tarilish
        const n = 2 + Math.floor(rng() * 2)
        for (let i = 0; i < n; i++) {
          const w = between(20, 32)
          add(w, w * steep * between(0.42, 0.66) * power)
          add(between(8, 14), 0)
        }
        break
      }
      default: { // vodiyga uzun tushish
        const w = between(50, 85)
        add(w, -w * steep * between(0.35, 0.6) * power)
        add(between(16, 28), 0)
      }
    }
    // Juda baland yoki past ketib qolmasin.
    if (y > 34) add(between(60, 90), -between(12, 20))
    if (y < -30) add(between(60, 90), between(8, 12))
  }
  add(30, 0)
  const flatY = y
  nodes.push({ x: length + TRACK_AFTER + 200, y: flatY, shape: 'smooth' })

  // 3. Nuqtalarga aylantirish.
  const count = Math.round((length + TRACK_BEFORE + TRACK_AFTER) / TRACK_STEP) + 1
  const xs = new Float32Array(count)
  const ys = new Float32Array(count)
  const surface = new Uint8Array(count)
  const bumps = Array.from({ length: Math.ceil(count * TRACK_STEP / 4) + 2 }, () => rng() * 2 - 1)
  let n = 0
  for (let i = 0; i < count; i++) {
    const px = -TRACK_BEFORE + i * TRACK_STEP
    while (n < nodes.length - 2 && px > nodes[n + 1].x) n++
    const a = nodes[n]
    const b = nodes[n + 1]
    const t = clamp((px - a.x) / (b.x - a.x), 0, 1)
    const plank = decks.some((d) => px >= d.foot && px < d.top)
    const id = plank ? BOARDS : spans.some((s) => px >= s.x0 && px < s.x1) ? BANK : zoneAt(px)
    // Notekislik zona chetida nolga tushadi, aks holda zina paydo bo'ladi.
    const zone = zones.findIndex((z) => px < z.end)
    const from = zone > 0 ? zones[zone - 1].end : -TRACK_BEFORE
    const edge = clamp(Math.min(px - from, zones[Math.max(zone, 0)].end - px) / 6, 0, 1)
    const reach = (m: number, a: number, b: number) => Math.min(m, px < a ? a - px : px > b ? px - b : 0)
    const near = spans.reduce((m, s) => reach(m, s.x0, s.x1), decks.reduce((m, d) => reach(m, d.foot, d.top), 6)) / 6
    const cell = (px + TRACK_BEFORE) / 4
    const k = Math.floor(cell)
    const noise = bumps[k] + (bumps[k + 1] - bumps[k]) * ease('smooth', cell - k)
    xs[i] = px
    ys[i] = a.y + (b.y - a.y) * ease(b.shape, t) + noise * SURFACES[id].roughness * edge * near
    surface[i] = id
  }

  const index = (px: number) => clamp(Math.floor((px + TRACK_BEFORE) / TRACK_STEP), 0, count - 2)
  const track: Track = {
    seed, length, hard, map, items: [], decks, spans, startX: 0, xs, ys, surface,
    heightAt(px) {
      const i = index(px)
      const t = clamp((px - xs[i]) / TRACK_STEP, 0, 1)
      return ys[i] + (ys[i + 1] - ys[i]) * t
    },
    slopeAt(px) {
      const i = index(px)
      return (ys[i + 1] - ys[i]) / TRACK_STEP
    },
    surfaceAt: (px) => surface[index(px)],
  }
  track.items = placeItems(track, seed, hard)
  return track
}

/** Sinov yo'li: boshidan oxirigacha tekis asfalt, buyumsiz va ko'priksiz. */
export const provingTrack = (length: number): Track => ({ ...flatTrack(length), proving: true })

/** Sinovlar uchun mutlaqo tekis asfalt. */
export function flatTrack(length: number): Track {
  const count = Math.round((length + TRACK_BEFORE + TRACK_AFTER) / TRACK_STEP) + 1
  const xs = Float32Array.from({ length: count }, (_, i) => -TRACK_BEFORE + i * TRACK_STEP)
  return {
    seed: 0, length, hard: 0, map: 'vodiy', items: [], decks: [], spans: [], startX: 0, xs, ys: new Float32Array(count), surface: new Uint8Array(count),
    heightAt: () => 0, slopeAt: () => 0, surfaceAt: () => 0,
  }
}
