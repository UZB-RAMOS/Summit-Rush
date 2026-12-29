import { CAR_KEYS, CARS, carById } from '@sr/content'
import { expect, test } from 'vitest'

test('har mashinaning nomi bitta soʻz, takrorlanmaydi va hayotdagi zavodlarga oʻxshamaydi', () => {
  const names = CAR_KEYS.map((k) => CARS[k].name)
  expect(new Set(names).size).toBe(names.length)
  for (const k of CAR_KEYS) {
    expect(CARS[k].name).toMatch(/^[A-Z][a-z]{5,11}$/)
    expect(CARS[k].id).toBe(CARS[k].name.toLowerCase())
    expect(CARS[k].name).not.toMatch(/chev|toyo|bmw|merc|lambo|ferr|pors|bent|rolls|bugat|lexus|cadil|mclar|rimac|pagan|aston|koenig|jgu/i)
  }
})

test('eski nomlar bilan yozilgan arvoh va doʻst kodlari ochilaveradi', () => {
  const old = { uchqur: 'cityCoupe', sayyoh: 'nexia', sarbon: 'cruiser', qoya: 'monolit', jahongir: 'tovron', 'chevrolet-spark': 'cityCoupe', 'bugatti-chiron': 'tovron', 'shevar-uchqun': 'cityCoupe', 'bogatir-16': 'tovron' } as const
  for (const [id, key] of Object.entries(old)) expect(carById(id), id).toBe(CARS[key])
})
