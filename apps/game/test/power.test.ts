import { expect, test } from 'vitest'
import { gauge, gaugeDesk, Pacer, SCALES } from '../src/power.ts'

test.each([
  ['Adreno (TM) 506', 'low'], ['Adreno (TM) 610', 'low'], ['ANGLE (Qualcomm, Adreno (TM) 613, OpenGL ES 3.2)', 'low'], ['PowerVR Rogue GE8320', 'low'],
  ['Mali-T720', 'low'], ['Mali-G31', 'low'], ['Mali-G52 MC2', 'low'], ['Mali-G57 MC1', 'low'], ['ANGLE (ARM, Mali-G57 MC2, OpenGL ES 3.2)', 'medium'],
  ['Adreno (TM) 619', 'medium'], ['Adreno (TM) 642L', 'medium'], ['Adreno (TM) 710', 'medium'], ['Adreno (TM) 810', 'medium'], ['Mali-G68 MC4', 'medium'], ['Mali-G610 MC4', 'medium'], ['Samsung Xclipse 540', 'medium'],
  ['Adreno (TM) 650', 'high'], ['Adreno (TM) 740', 'high'], ['ANGLE (Qualcomm, Adreno (TM) 830, OpenGL ES 3.2)', 'high'], ['Mali-G78 MP14', 'high'], ['Mali-G715-Immortalis MC11', 'high'],
  ['ANGLE (Samsung Xclipse 940) on Vulkan 1.3', 'high'], ['Apple GPU', 'high'], ['Apple A10 GPU', 'low'], ['Apple A12 GPU', 'medium'],
] as const)('telefon kuchi: %s → %s', (gpu, level) => { expect(gauge({ gpu, memory: 8, cores: 8 })).toBe(level) })

test('nomi yashirilgan telefon oʻrtacha hisoblanadi, xotirasi yoki yadrosi kami oddiy', () => {
  expect(gauge({ gpu: 'WebKit WebGL', cores: 8 })).toBe('medium')
  expect(gauge({ gpu: 'WebKit WebGL', cores: 4 })).toBe('low')
  expect(gauge({ gpu: 'Adreno (TM) 740', memory: 2, cores: 8 })).toBe('low')
})

/** Telefon taqlidi: `power(level, scale)` — shu sozlamada necha kadr chiqishi. */
const drive = (p: Pacer, seconds: number, power: (p: Pacer) => number) => { let changes = 0; for (let s = 0; s < seconds; s += 0.5) if (p.sample(power(p), 0.5, true)) changes++; return changes }

test('ulgurmagan telefonda avval tiniqlik tushadi, daraja joyida qoladi', () => {
  const p = new Pacer('medium')
  drive(p, 120, (x) => Math.min(60, 40 / x.scale))
  expect(p.level).toBe('medium')
  expect(p.scale).toBeLessThan(1)
  expect(Math.min(60, 40 / p.scale)).toBeGreaterThanOrEqual(54)
})
test('tiniqlik yetmasa daraja tushadi va keyingi safar shundan boshlanadi', () => {
  const p = new Pacer('high')
  drive(p, 60, (x) => (x.level === 'low' ? 60 : 25))
  expect(p.level).toBe('low')
  const next = Pacer.parse(String(p), 'high')
  drive(next, 300, () => 60)
  expect(next.climb()).toBe(false)
  expect(next.level).toBe('low')
})
test('rasm tiniqligi u yoq-bu yoqqa sakramaydi', () => {
  const p = new Pacer('low')
  expect(drive(p, 600, (x) => (x.scale > SCALES[1] ? 48 : 60))).toBeLessThanOrEqual(3)
})
test('vaqtincha ogʻirlik oʻtgach tiniqlik qaytadi', () => {
  const p = new Pacer('medium')
  drive(p, 4, () => 45)
  expect(p.scale).toBeLessThan(1)
  drive(p, 60, () => 60)
  expect(p.scale).toBe(1)
})
test('bemalol yurgan telefonga garajda bir pogʻona chiroyliroq grafika beriladi', () => {
  const p = new Pacer('medium')
  expect(p.climb()).toBe(false)
  drive(p, 70, () => 60)
  expect(p.climb()).toBe(true)
  expect(p.level).toBe('high')
  drive(p, 60, (x) => (x.level === 'high' ? 30 + 5 * x.scale : 60))
  expect(String(p)).toBe('medium medium')
})
test('quvvat tejash rejimida (ekran 30 kadr beradi) grafika bekorga tushmaydi', () => {
  const p = new Pacer('high')
  drive(p, 30, () => 30)
  expect([p.level, p.scale]).toEqual(['high', 1])
})
test('kompyuterda rasm xiralashmaydi, faqat daraja tushadi', () => {
  const p = new Pacer('high', 'high', 1)
  drive(p, 3, () => 40)
  expect([p.level, p.scale]).toEqual(['medium', 1])
})
test('buzilgan yozuv eʼtiborga olinmaydi', () => { expect(Pacer.parse('zor', 'medium').level).toBe('medium') })

test('kadrni ekran cheklasa, kompyuterda grafika tushmaydi; oʻyin ulgurmasa tushadi', () => {
  const run = (cost: number) => { const p = new Pacer('high', 'high', 1); for (let s = 0; s < 60; s += 0.5) p.sample(30, 0.5, true, cost); return p.level }
  expect(run(9)).toBe('high')
  expect(run(25)).toBe('low')
  expect(run(Infinity)).toBe('low')
})

test('kompyuterga tavsiya: alohida videokarta kuchli, protsessor ichidagisi oʻrtacha', () => {
  const of = (name: string) => gaugeDesk(`ANGLE (${name} Direct3D11 vs_5_0 ps_5_0, D3D11)`)
  for (const name of ['NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU', 'AMD, AMD Radeon RX 6600M', 'AMD, AMD Radeon(TM) RX 580', 'Intel, Intel(R) Arc(TM) A770 Graphics', 'Apple, ANGLE Metal Renderer: Apple M2']) expect(of(name), name).toBe('high')
  for (const name of ['AMD, AMD Radeon 740M Graphics', 'AMD, AMD Radeon(TM) Graphics', 'AMD, AMD Radeon(TM) Vega 8 Graphics', 'Intel, Intel(R) UHD Graphics 620', 'Intel, Intel(R) Iris(R) Xe Graphics', 'Intel, Intel(R) Arc(TM) Graphics']) expect(of(name), name).toBe('medium')
  expect(of('Google, Vulkan 1.3.0 (SwiftShader Device)')).toBe('low')
})

test('oʻyinchi tanlagan daraja tushmaydi: sekin kompyuterda faqat tiniqlik pasayadi, tezida oʻzgarmaydi', () => {
  const slow = new Pacer('high', 'high', undefined, true)
  for (let s = 0; s < 60; s += 0.5) slow.sample(22, 0.5, true)
  expect([slow.level, slow.scale]).toEqual(['high', 0.62])
  const fast = new Pacer('high', 'high', undefined, true)
  for (let s = 0; s < 60; s += 0.5) fast.sample(60, 0.5, true)
  expect([fast.level, fast.scale]).toEqual(['high', 1])
})
