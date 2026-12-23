import { CAR_KEYS, ROUTES } from '@sr/content'
import { describe, expect, it } from 'vitest'
import { measure, PHYSICS_VERSION, survey } from '../../../tools/guide-run.ts'
import { GUIDE } from '../src/lib/guide.ts'

describe('saytdagi raqamlar (guide.json)', () => {
  it('shu fizika versiyasida oʻlchangan: eskirgan boʻlsa npm run guide', () => {
    expect(GUIDE.physics).toBe(PHYSICS_VERSION)
  })
  it('har mashina har xaritada marragacha yetgan', () => {
    expect(Object.keys(GUIDE.cars)).toEqual(CAR_KEYS)
    for (const k of CAR_KEYS) for (const r of ROUTES) expect(GUIDE.cars[k].maps[r.id].finished, `${k} / ${r.id}`).toBe(true)
  })
  it('mashina qayta oʻlchansa aynan oʻsha son chiqadi', () => {
    expect(measure('cityCoupe')).toEqual(GUIDE.cars.cityCoupe)
  }, 180_000) // oltita to'liq yurish: boshqa testlar bilan yonma-yon bir daqiqadan oshadi
  it('xarita qayta oʻlchansa aynan oʻsha son chiqadi', () => {
    expect(JSON.parse(JSON.stringify(survey('vodiy')))).toEqual(GUIDE.maps.vodiy)
  })
})
