import { SURFACES, type SurfaceId } from '@sr/content'
import { clamp } from './dmath.ts'

/** Yo'l to'rt qatorli trassa: qator eni, qatorlar o'rtasi va qoplamaning yarim eni, metr. z o'ngga qarab o'sadi. */
export const LANE = 3.4
export const LANES = [-1.5 * LANE, -0.5 * LANE, 0.5 * LANE, 1.5 * LANE] as const
export const ROAD_HALF = 7.3
/** Yurish boshlanadigan qator. */
export const START_LANE = LANES[2]
/** Mashina o'rtasi yo'l o'rtasidan shundan nariga o'tmaydi: g'ildirak qoplamadan chiqib ketmaydi. */
export const SIDE_LIMIT = ROAD_HALF - 1.25
/**
 * Rul: `lock` — sekin yurgandagi eng katta burilish, rad; `side` — tez yurganda yonga ko'pi bilan shuncha m/s;
 * `wheel` — rul chambaragi soniyasiga necha marta to'la buriladi; `grip` — burunning rulga ergashishi, 1/s; `air` — havoda uning ulushi;
 * `least` — muz va qorda ham rul kamida shu ulushda ishlaydi; `soft` — yo'l chetiga shuncha metr qolganda rul asta kuchsizlanadi.
 */
const STEER = { lock: 0.34, side: 6.4, wheel: 5, grip: 6.5, air: 0.12, least: 0.55, soft: 1.3 }

/**
 * Yonga harakat. Tepalik fizikasi x va y da hisoblanadi, burilish esa uning ustiga qo'shiladi:
 * faqat qo'shish va ko'paytirishdan iborat, shuning uchun yozuv hamma qurilmada bir xil takrorlanadi.
 */
export class Steering {
  z: number = START_LANE
  /** Burun yo'l bo'ylab yo'nalishdan qancha o'ngga qaragan, rad. */
  yaw = 0
  /** Rul: −1 — oxirigacha chapga, 1 — o'ngga. */
  wheel = 0

  /** `speed` — yo'l bo'ylab tezlik, m/s; `flying` — havoda: tugma mashinani aylantiradi, rul esa sakrashdan oldingi tomonini yo'qotmaydi. */
  step(key: number, speed: number, grounded: boolean, flying: boolean, surface: SurfaceId, loose: boolean, dt: number): void {
    const side = flying ? (key * this.wheel > 0 ? this.wheel : 0) : key
    this.wheel += clamp(side - this.wheel, -STEER.wheel * dt, STEER.wheel * dt)
    const fast = Math.abs(speed)
    if (!loose) {
      const way = speed < 0 ? -1 : 1
      const room = clamp((SIDE_LIMIT - this.z * (this.wheel * way < 0 ? -1 : 1)) / STEER.soft, 0, 1)
      const target = this.wheel * Math.min(STEER.lock, STEER.side / Math.max(fast, 1)) * room
      // Muzda va qorda burun rulga sekinroq ergashadi: mashina yon bilan sirpanadi.
      const hold = STEER.grip * clamp(SURFACES[surface].grip * 1.15, STEER.least, 1) * (grounded ? 1 : STEER.air) * clamp(fast / 5, 0, 1)
      this.yaw += (target - this.yaw) * Math.min(1, hold * dt)
    }
    const next = this.z + speed * this.yaw * (1 + (this.yaw * this.yaw) / 3) * dt
    this.z = clamp(next, -SIDE_LIMIT, SIDE_LIMIT)
    // Chetga tegib turganda burun yo'l bo'ylab to'g'rilanadi.
    if (this.z !== next) this.yaw *= 1 - Math.min(1, 9 * dt)
  }
}
