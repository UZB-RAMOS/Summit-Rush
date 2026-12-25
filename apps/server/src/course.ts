import { CARS, DAILY, DAILY_LENGTH, DAILY_LEVELS, FACTORY, routeById, ROUTES, type MapId } from '@sr/content'
import type { NetCourse, Ride } from '@sr/net'
import type { Replay } from '@sr/sim'

export interface Choice { course: NetCourse; /** Hammaga bir xil mashina; null — har kim o'ziniki. */ ride: Ride | null }

/**
 * Poyga yo'li. Bir xil mashinada — kunlik trassalar ro'yxatidan: har yo'lni o'sha mashina bilan dasturiy haydovchi
 * marragacha haydab ko'rgan. O'z mashinasida — xaritaning asosiy yo'li: u 28 mashinaning hammasi bilan tekshirilgan.
 */
export function pickCourse(random: (n: number) => number, map: MapId | 'any', same: boolean, length?: number): Choice {
  if (!same) {
    const r = map === 'any' ? ROUTES[random(ROUTES.length)] : routeById(map)
    return { course: { map: r.id, seed: r.seed, length: length ?? r.length, hard: r.hard, bonus: Math.max(1.4, r.bonus) }, ride: null }
  }
  const list = map === 'any' ? DAILY : DAILY.filter((d) => d[0] === map)
  const [id, seed, car] = list[random(list.length)]
  return { course: { map: id, seed, length: length ?? DAILY_LENGTH, hard: routeById(id).hard, bonus: 2 }, ride: { car, levels: [...DAILY_LEVELS], style: { ...FACTORY } } }
}

/** Yozuv shu yo'l va shu mashinanikimi. */
export const belongs = (r: Replay, c: NetCourse, ride: Omit<Ride, 'style'>): boolean =>
  r.seed === c.seed && r.length === c.length && Math.abs(r.hard - c.hard) < 0.001 && (r.map ?? 'vodiy') === c.map && r.car === CARS[ride.car].id && String(r.levels) === String(ride.levels)
