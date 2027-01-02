import { ROUTES } from '@sr/content'
import { expect, test } from 'vitest'
import { AIR_KEYS, Climate, DAY_S, parseWish, SLOW, type Look } from '../src/world/climate.ts'
import { THEMES, type Spell } from '../src/world/theme.ts'
import { rainbowAt } from '../src/world/backdrop.ts'
import * as THREE from 'three'

/** Ko'zga ko'rinadigan raqamlar: bitta ro'yxat qilib. */
const flat = (o: Look): number[] => [
  ...o.top.toArray(), ...o.horizon.toArray(), ...o.key.toArray(), ...o.hemiSky.toArray(), ...o.hemiGround.toArray(), ...o.wash.toArray(),
  o.power / 3, o.hemi / 1.5, o.env, o.lamps, o.spill, o.beam, o.day, o.part, o.light / 2, o.near / 70, o.far / 330, o.murk, o.stars, o.aurora, ...AIR_KEYS.map((k) => o.air[k]),
]
const maps = ROUTES.map((r) => r.id)
const long = 3 * DAY_S

test.each(maps)('%s: osmon silliq o‘zgaradi, hech qachon sakramaydi, sonlar buzilmaydi', (map) => {
  const c = new Climate(map)
  let old: number[] | null = null
  let worst = 0
  for (let t = 0; t < long; t += 0.25) {
    const now = flat(c.at(t))
    expect(now.every(Number.isFinite)).toBe(true)
    if (old) for (let i = 0; i < now.length; i++) worst = Math.max(worst, Math.abs(now[i] - old[i]))
    old = now
  }
  expect(worst).toBeLessThan(0.1)
})

test.each(maps)('%s: yurish xaritaning o‘z manzarasidan boshlanadi', (map) => {
  const o = new Climate(map).at(0)
  const { sky, hemi } = THEMES[map]
  // Qor va yomg'irli xaritada osmon bir oz bulutli, lekin tuni tun, kunduzi kunduz.
  expect(o.day).toBeCloseTo(+THEMES[map].day, 1)
  expect(o.hemi).toBeGreaterThan(hemi.power * 0.8)
  // Samarqand kechga yaqin boshlanadi: osmoni allaqachon oltin tusda.
  if (map !== 'samarqand' && o.air.cover < 0.05 && o.air.dust < 0.05) expect(o.top.getHex()).toBe(new THREE.Color(sky.top).getHex())
})

test.each(maps)('%s: bir kecha-kunduzda tong ham, kun ham, tun ham bor, ob-havo kamida 6 xil', (map) => {
  const c = new Climate(map)
  const spells = new Set<Spell>()
  let [light, dark] = [0, 0]
  for (let t = 0; t < long; t += 1) {
    const o = c.at(t)
    spells.add(o.spell)
    if (o.day > 0.95) light++
    if (o.day < 0.05) dark++
  }
  expect(spells.size).toBeGreaterThanOrEqual(6)
  expect(light / long).toBeGreaterThan(0.25)
  expect(dark / long).toBeGreaterThan(0.2)
})

test('birinchi yarim daqiqada havo o‘zgara boshlaydi: qisqa yurishda ham ko‘rinadi', () => {
  const c = new Climate('vodiy')
  const spells = new Set<Spell>()
  for (let t = 0; t < 45; t++) spells.add(c.at(t).spell)
  expect([...spells]).toEqual(['clear', 'cloudy', 'rain'])
})

test('hamma ob-havo biror xaritada uchraydi', () => {
  const all = new Set<Spell>()
  for (const map of maps) { const c = new Climate(map); for (let t = 0; t < long; t += 1) all.add(c.at(t).spell) }
  expect([...all].sort()).toEqual(['blizzard', 'clear', 'cloudy', 'fog', 'hail', 'rain', 'rainbow', 'sand', 'snow', 'storm', 'wind'])
})

test('bir xil soniyada doim bir xil manzara: takror orqaga surilsa ham', () => {
  const c = new Climate('vodiy')
  const a = flat(c.at(61.3))
  c.at(200)
  expect(flat(c.at(61.3))).toEqual(a)
})

test('chaqmoq: bo‘ronda uradi, har urganda bitta momaqaldiroq, sokin rejimda ko‘zni qamashtirmaydi', () => {
  const c = new Climate('vodiy')
  let [bolts, claps, bright, calm] = [0, 0, 0, 0]
  let lit = false
  for (let t = 68; t < 100; t += 1 / 60) {
    const o = c.at(t)
    if (o.flash > 0.4 && !lit) bolts++
    lit = o.flash > 0.1
    bright = Math.max(bright, o.flash)
    if (c.thunder(t - 1 / 60, t) !== null) claps++
    calm = Math.max(calm, c.at(t, undefined, true).flash)
  }
  expect(bolts).toBeGreaterThanOrEqual(3)
  expect(claps).toBeGreaterThanOrEqual(bolts)
  expect(claps).toBeLessThanOrEqual(bolts + 1)
  expect(bright).toBeGreaterThan(0.8)
  expect(calm).toBeLessThan(0.15)
  expect(c.thunder(0, 50)).toBeNull() // lenta surilganda gumburlamaydi
})

test('foto rejimi: tanlangan soat va havo darrov to‘liq turadi', () => {
  const o = new Climate('qum').at(0, { hour: 'night', air: 'snow' })
  expect(o.day).toBe(0)
  expect(o.air.white).toBe(1)
  expect(o.air.dust).toBe(0)
})

test('ob-havo o‘zi almashmaydi: tanlanmasa xaritaning birinchi havosi turadi, sekin rejimda kamida bir yarim daqiqa', () => {
  for (const map of maps) {
    const c = new Climate(map)
    const seen = new Set<Spell>()
    for (let t = 0; t < DAY_S; t++) seen.add(c.at(t, undefined, false, 0).spell)
    expect(seen.size).toBe(1)
    const first = c.at(0, undefined, false, SLOW).spell
    expect(c.at(95, undefined, false, SLOW).spell).toBe(first)
  }
})

test('tanlangan ob-havo saqlangan yozuvdan o‘qiladi, buzuq yozuv oddiy holatga qaytadi', () => {
  expect(parseWish('rain night')).toEqual({ air: 'rain', hour: 'night' })
  expect(parseWish('turn turn')).toEqual({ air: 'turn', hour: 'turn' })
  for (const bad of [null, '', 'toString x', 'olov day2']) expect(parseWish(bad)).toEqual({ air: 'own', hour: 'turn' })
})

test('almashish tartibi: avval bulut bosadi, keyin yog‘adi; yog‘in tinib, keyin osmon ochiladi', () => {
  // Vodiy: 0–22 ochiq, 22–34 bulut, 34–68 yomg'ir, 68–100 momaqaldiroq, 100–126 kamalak.
  const c = new Climate('vodiy')
  const at = (t: number) => ({ ...c.at(t).air })
  for (const map of maps) {
    const one = new Climate(map)
    for (let t = 1; t < long; t += 0.5) { const a = one.at(t).air; if (a.rain > 0.4) expect(a.cover).toBeGreaterThan(0.3) }
  }
  expect(at(37).rain).toBe(0)
  expect(at(104).cover).toBeGreaterThan(0.6)
  expect(at(103.5).bow).toBe(0)
  expect(at(112).bow).toBe(1)
  expect(at(112).rain).toBeLessThan(0.15)
})

test('kamalak quyoshning ro‘parasida: u ko‘ringanda quyosh teskari tomonda', () => {
  const c = new Climate('vodiy')
  const clear = c.at(0, { hour: 'day', air: 'clear' }).sunDir.clone()
  const bow = c.at(0, { hour: 'day', air: 'rainbow' }).sunDir.clone()
  expect(bow.z * clear.z).toBeLessThan(0)
  expect(bow.y).toBeCloseTo(clear.y, 5)
})

test('kamalak o‘z joyida turadi: mashina yaqinlashadi, u bilan birga yurmaydi', () => {
  const first = rainbowAt(0, true)
  for (let at = 0; at < first.x - 210; at += 5) expect(rainbowAt(at, true).x).toBe(first.x)
  // Uzoqda to'liq ko'rinadi, yoniga borilganda erib ketadi, keyingisi oldinda paydo bo'ladi.
  expect(rainbowAt(100, true).power).toBe(1)
  expect(rainbowAt(first.x - 212, true).power).toBeLessThan(0.02)
  expect(rainbowAt(first.x, true).x).toBeGreaterThan(first.x + 500)
  let old = rainbowAt(0, true).power
  for (let at = 1; at < 6000; at++) { const now = rainbowAt(at, true).power; expect(Math.abs(now - old)).toBeLessThan(0.03); old = now }
  expect(rainbowAt(0, false)).toEqual(rainbowAt(900, false))
})

test('tong va quyosh botishi: osmon ufqda yonadi, kunduzi, tunda va yomgʻirda esa yoʻq', () => {
  const c = new Climate('vodiy')
  const dusk = (hour: 'dawn' | 'day' | 'gold' | 'night', air: 'clear' | 'storm' = 'clear') => c.at(0, { hour, air }).dusk
  expect(parseWish('clear dawn')).toEqual({ air: 'clear', hour: 'dawn' })
  expect(dusk('dawn')).toBeGreaterThan(0.5)
  expect(dusk('gold')).toBeGreaterThan(0.5)
  expect(dusk('day')).toBeLessThan(0.05)
  expect(dusk('night')).toBeLessThan(0.05)
  expect(dusk('gold', 'storm')).toBeLessThan(0.35)
})
