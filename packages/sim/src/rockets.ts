import { clamp } from './dmath.ts'
import type { Replay } from './replay.ts'
import { createRng } from './rng.ts'
import { DT } from './simulation.ts'
import { LANES } from './steer.ts'
import type { Track } from './track.ts'

/** To'r shuncha soniya ushlab turadi, keyin o'zi yechiladi. */
export const WEB_S = 5
export const WEB_TICKS = Math.round(WEB_S / DT)
/** Raketa nishonga shuncha soniyada yetadi. */
export const ROCKET_S = 1.3
/** To'rdan chiqqan o'yinchiga shuncha soniya boshqa raketa tegmaydi. */
export const WEB_REST_S = 9

export interface RocketSpot { x: number; y: number; z: number }

/**
 * Poyga yo'lidagi raketalar. Fizikaga ham, buyumlar ro'yxatiga ham kirmaydi: joyi faqat yo'ldan chiqadi,
 * shuning uchun server va hamma o'yinchida bir xil.
 */
export function placeRockets(track: Track): RocketSpot[] {
  if (track.proving) return []
  const rng = createRng((track.seed ^ 0x71c94a5d) >>> 0)
  const out: RocketSpot[] = []
  for (let x = 170 + rng() * 60; x < track.length - 200; x += 300 + rng() * 120) {
    let px = x
    const busy = () => track.spans.some((s) => px > s.x0 - 6 && px < s.x1 + 6) || track.decks.some((d) => px > d.foot - 6 && px < d.x1 + 8) || track.items.some((i) => i.kind !== 'coin' && Math.abs(i.x - px) < 4)
    while (busy()) px += 2
    // Ikki qatorda bittadan: qayerda ketayotgan bo'lsa ham bittasi yaqin.
    const lane = rng() < 0.5 ? 0 : 1
    for (const l of [lane, lane + 2]) out.push({ x: px, y: track.heightAt(px), z: LANES[l] })
    x = px
  }
  return out
}

/** Mashina shu raketani oldimi. */
export const grabs = (r: RocketSpot, x: number, y: number, z: number): boolean => Math.abs(r.x - x) < 1.9 && Math.abs(r.z - z) < 1.5 && Math.abs(r.y + 0.8 - y) < 2.2

/** Yozuvda mashina necha qadam to'rda turgan: bit 32. */
export function webTicks(r: Replay): number {
  let sum = 0
  let at = 0
  let on = false
  for (let i = 0; i < r.changes.length; i += 2) {
    at += r.changes[i]
    if (on) sum += r.changes[i]
    on = (r.changes[i + 1] & 32) !== 0
  }
  return on ? sum + clamp(r.ticks - at, 0, r.ticks) : sum
}
