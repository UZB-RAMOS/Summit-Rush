import { CARS, routeById, ROUTES, type MapId } from '@sr/content'
import type { NetCourse, Ride } from '@sr/net'
import type { Replay } from '@sr/sim'

/** Poyga yo'li — xaritaning asosiy yo'li: u hamma mashina bilan tekshirilgan, har kim esa o'z mashinasida yuradi. */
export function pickCourse(random: (n: number) => number, map: MapId | 'any', length?: number): NetCourse {
  const r = map === 'any' ? ROUTES[random(ROUTES.length)] : routeById(map)
  return { map: r.id, seed: r.seed, length: length ?? r.length, hard: r.hard, bonus: Math.max(1.4, r.bonus) }
}

/** Yozuv shu yo'l va shu mashinanikimi. `race` — birga poyga: mashina pasaytirilgan bo'lishi shart, kunlik trassada esa to'liq kuchda. */
export const belongs = (r: Replay, c: NetCourse, ride: Omit<Ride, 'style'>, race = true): boolean =>
  (r.race ?? false) === race && r.seed === c.seed && r.length === c.length && Math.abs(r.hard - c.hard) < 0.001 && (r.map ?? 'vodiy') === c.map && r.car === CARS[ride.car].id && String(r.levels) === String(ride.levels)
