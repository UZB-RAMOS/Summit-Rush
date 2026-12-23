import { CAR_KEYS, type CarKey, type MapId } from '@sr/content'
import type { CarGuide, MapGuide } from '../../../../tools/guide-run.ts'
import data from '../data/guide.json'

/** tools/guide.ts o'lchagan raqamlar. */
export const GUIDE = data as unknown as { physics: number; cars: Record<CarKey, CarGuide>; maps: Record<MapId, MapGuide> }

/** Shu xaritada eng yaxshi uchtasi. */
export const quickest = (id: MapId) => [...CAR_KEYS].sort((a, b) => GUIDE.cars[a].maps[id].time - GUIDE.cars[b].maps[id].time).slice(0, 3)
export const thriftiest = (id: MapId) => [...CAR_KEYS].sort((a, b) => GUIDE.cars[b].maps[id].low - GUIDE.cars[a].maps[id].low).slice(0, 3)
/** Mashina shu xaritada nechanchi: 1 — eng tez. */
export const place = (key: CarKey, id: MapId) => 1 + CAR_KEYS.filter((k) => GUIDE.cars[k].maps[id].time < GUIDE.cars[key].maps[id].time).length
