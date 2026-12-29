/**
 * Avariya turi: yengil shikast, pachaq, bo'laklanish yoki yong'in. Faqat ko'rinish — fizika, yozuv va natijaga tegmaydi.
 * Tezlik hal qiladi; turbo bosib turib ag'darilgan mashina yonadi.
 */
export const WRECKS = ['yengil', 'pachaq', 'bolak', 'yongin'] as const
export type Wreck = (typeof WRECKS)[number]
/** speed — zarba oldidagi eng katta tezlik, m/s; vx, vy — zarba paytidagi harakat. */
export interface Crash { kind: Wreck; speed: number; vx: number; vy: number }

/** Chegaralar, m/s: 32 km/soatgacha yengil, 80 gacha pachaq, undan tezi bo'laklanadi; turboda 43 dan boshlab yonadi. */
export const CRASH = { light: 9, crush: 22.2, burn: 12, window: 0.8, boost: 2.5 }

export function wreckOf(speed: number, boosted: boolean): Wreck {
  if (boosted && speed >= CRASH.burn) return 'yongin'
  return speed < CRASH.light ? 'yengil' : speed < CRASH.crush ? 'pachaq' : 'bolak'
}

/** Zarbagacha bo'lgan tezlik va turboni kuzatib boradi: tomi tekkan lahzada mashina allaqachon sekinlashgan bo'ladi. */
export class CrashWatch {
  private peak = 0
  private age = 0
  private turbo = 0
  reset(): void { this.peak = this.age = this.turbo = 0 }
  watch(vx: number, vy: number, boost: number, dt: number): void {
    const v = Math.hypot(vx, vy)
    this.age += dt
    // Eng katta tezlik oxirgi soniyadagisi: undan eskisi asta unutiladi.
    if (this.age > CRASH.window) this.peak *= Math.max(0, 1 - 2.5 * dt)
    if (v >= this.peak) { this.peak = v; this.age = 0 }
    this.turbo = boost > 0.5 ? CRASH.boost : Math.max(0, this.turbo - dt)
  }
  crash(vx: number, vy: number): Crash {
    return { kind: wreckOf(this.peak, this.turbo > 0), speed: this.peak, vx, vy }
  }
}
