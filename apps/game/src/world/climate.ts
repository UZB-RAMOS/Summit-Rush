import type { MapId } from '@sr/content'
import * as THREE from 'three'
import { hash } from './noise.ts'
import { moodTheme, THEMES, type Hour, type Mood, type Spell, type Theme, type Wish } from './theme.ts'

/** Havoning holati: hammasi 0 — ochiq. */
const AIR = { cover: 0, rain: 0, hail: 0, snow: 0, dust: 0, leaves: 0, fog: 0, wind: 0, storm: 0, bow: 0, wet: 0, white: 0, pool: 0 }
export type AirKey = keyof typeof AIR
export type AirState = Record<AirKey, number>
export const AIR_KEYS = Object.keys(AIR) as AirKey[]

const SPELLS: Record<Spell, Partial<AirState>> = {
  clear: { wind: 0.12 },
  cloudy: { cover: 0.72, wind: 0.3 },
  rain: { cover: 0.88, rain: 0.8, wind: 0.35, wet: 1, pool: 0.8 },
  storm: { cover: 1, rain: 1.25, wind: 0.8, storm: 1, wet: 1, pool: 1 },
  rainbow: { cover: 0.1, rain: 0.1, bow: 1, wet: 0.75, wind: 0.15, pool: 1 },
  wind: { cover: 0.28, leaves: 1, wind: 1 },
  fog: { cover: 0.5, fog: 1, wet: 0.3, wind: 0.05 },
  snow: { cover: 0.72, snow: 0.7, white: 1, wind: 0.2 },
  blizzard: { cover: 0.95, snow: 1.4, white: 1, wind: 1, fog: 0.4 },
  hail: { cover: 0.95, hail: 1, rain: 0.2, white: 0.22, wind: 0.5, wet: 0.7, pool: 0.5 },
  sand: { cover: 0.3, dust: 1, wind: 1 },
}

/** Saqlangan tanlov: «havo vaqt». Buzilgan yozuv — xaritaning o'z havosi. */
export function parseWish(saved: string | null): Wish {
  const [air, hour] = (saved ?? '').split(' ')
  return {
    air: air === 'turn' || Object.hasOwn(SPELLS, air) ? (air as Wish['air']) : 'own',
    hour: hour === 'dawn' || hour === 'day' || hour === 'gold' || hour === 'night' ? hour : 'turn',
  }
}

/** Ketma-ketlik: tur, davomi (soniya), kuchi. Birinchisi — xaritaning o'z ob-havosi; oxirgisidan keyin boshidan. */
type Plan = [spell: Spell, seconds: number, level?: number][]
/** hour — xaritaning o'z soati: yurish shundan boshlanadi. own — uning asl manzarasi kunning qaysi qismi. */
const MAPS: Record<MapId, { hour: number; own: Hour; plan: Plan }> = {
  vodiy: { hour: 9.5, own: 'day', plan: [['clear', 22], ['cloudy', 12], ['rain', 34], ['storm', 32], ['rainbow', 26], ['wind', 26], ['fog', 28], ['snow', 40], ['clear', 24], ['hail', 24], ['cloudy', 14]] },
  qum: { hour: 13, own: 'day', plan: [['sand', 24, 0.42], ['sand', 36], ['clear', 24], ['cloudy', 14], ['storm', 34], ['rainbow', 26], ['wind', 24, 0.7], ['fog', 24, 0.7]] },
  qor: { hour: 23, own: 'night', plan: [['snow', 26, 0.75], ['blizzard', 34], ['clear', 32], ['fog', 26], ['snow', 28], ['wind', 22, 0.5], ['hail', 22], ['cloudy', 14]] },
  botqoq: { hour: 1, own: 'night', plan: [['rain', 26, 0.6], ['storm', 36], ['fog', 32], ['clear', 26], ['wind', 24], ['rain', 28], ['rainbow', 24], ['hail', 22]] },
  neft: { hour: 21.5, own: 'night', plan: [['rain', 26, 0.7], ['storm', 34], ['cloudy', 18], ['fog', 28], ['snow', 38], ['clear', 24], ['hail', 22], ['wind', 22, 0.6]] },
  tuz: { hour: 18, own: 'gold', plan: [['clear', 26], ['wind', 22, 0.5], ['sand', 32, 0.85], ['cloudy', 14], ['rain', 32], ['rainbow', 28], ['fog', 26], ['storm', 30]] },
  samarqand: { hour: 17.4, own: 'day', plan: [['clear', 24], ['wind', 20, 0.7], ['cloudy', 12], ['rain', 32], ['rainbow', 28], ['sand', 30, 0.8], ['storm', 30], ['snow', 38], ['fog', 24]] },
  shahar: { hour: 20.8, own: 'night', plan: [['rain', 34], ['cloudy', 18], ['clear', 24], ['storm', 32], ['fog', 26], ['snow', 38], ['clear', 22], ['hail', 22], ['wind', 20, 0.6]] },
}
/** Yomg'irdan keyin chuqurlarda qoladigan ko'lmak: yog'in yo'q paytda ham qisman turadi. Cho'l, tuz ko'li va dovonda yo'q. */
const DAMP: Partial<Record<MapId, number>> = { vodiy: 0.42, samarqand: 0.3, shahar: 0.6, neft: 0.6, botqoq: 0.5 }
/** Bir ob-havodan ikkinchisiga o'tish, soniya. Yer sekinroq ho'l bo'ladi, qor esa asta erib ketadi. */
const FADE = 10
const SOAK = 16
/**
 * O'tishning qaysi bo'lagida o'zgaradi: [kuchayganda, pasayganda]. Avval osmonni bulut bosadi, keyin yog'adi;
 * yog'in tinadi, shundan keyin bulut tarqaydi. Kamalak yomg'ir tugab, quyosh chiqqanda ko'rinadi.
 */
const RISE: [number, number] = [0, 1]
const LATE: [number, number] = [0.42, 1]
const EARLY: [number, number] = [0, 0.58]
const TURN: Partial<Record<AirKey, [rise: [number, number], fall: [number, number]]>> = {
  cover: [[0, 0.62], [0.36, 1]], rain: [LATE, EARLY], hail: [LATE, EARLY], snow: [LATE, EARLY], storm: [LATE, EARLY], bow: [LATE, EARLY],
}
/** «O'zi almashadi» tanlansa, har ob-havo shuncha marta uzoqroq turadi: bir yurishda ko'pi bilan bir-ikki marta o'zgaradi. */
export const SLOW = 1 / 5
/** Bir kecha-kunduz necha soniya: yaxshi yurishda kech kirib ulguradi. */
export const DAY_S = 300

/** Yirik chang rangi: xaritaning o'z qumi yoki tuzi. */
const DUST: Partial<Record<MapId, number>> = { qum: 0xd9a066, tuz: 0xe2d2c6, samarqand: 0xd6b484 }
/** Chaqmoqlar orasidagi katak, soniya. */
const BOLT_S = 5.2

const AT = { top: 0, horizon: 3, sun: 6, dir: 9, sky4: 12, key: 16, power: 19, from: 20, hemiSky: 23, hemiGround: 26, hemi: 29, env: 30, lamps: 31, spill: 32, beam: 33, day: 34, wash: 35, part: 38, light: 39, near: 40, far: 41, flares: 42 }
const SIZE = 43
const c = new THREE.Color()

/** Manzaraning hamma raqami bitta qatorda: ikki soat orasi oddiy aralashma bo'ladi. */
function pack(t: Theme): Float64Array {
  const v = new Float64Array(SIZE)
  const rgb = (at: number, hex: number) => v.set(c.set(hex).toArray(), at)
  rgb(AT.top, t.sky.top); rgb(AT.horizon, t.sky.horizon); v.set(t.sky.sun, AT.sun)
  v.set(new THREE.Vector3(...t.sky.sunDir).normalize().toArray(), AT.dir)
  v.set([t.sky.disc, t.sky.clouds, t.sky.stars, t.sky.aurora], AT.sky4)
  rgb(AT.key, t.key.color); v[AT.power] = t.key.power; v.set(t.key.from, AT.from)
  rgb(AT.hemiSky, t.hemi.sky); rgb(AT.hemiGround, t.hemi.ground); v[AT.hemi] = t.hemi.power
  v[AT.env] = t.env; v[AT.lamps] = t.lamps; v[AT.spill] = t.spill; v[AT.beam] = t.beam; v[AT.day] = +t.day
  const [to, part, light] = t.wash ?? [0x808080, 0, 1]
  rgb(AT.wash, to); v[AT.part] = part; v[AT.light] = light
  v[AT.near] = t.fog[0]; v[AT.far] = t.fog[1]; v[AT.flares] = t.sky.flares
  return v
}

export type Phase = 'night' | 'dawn' | 'day' | 'gold'
export const PHASES: Phase[] = ['night', 'dawn', 'day', 'gold']
/** Kun burilishlari: shu soatda shu manzara to'liq turadi. */
const TURNS: [hour: number, phase: Phase][] = [[0, 'night'], [4.6, 'night'], [6.3, 'dawn'], [8.6, 'day'], [15.8, 'day'], [18, 'gold'], [18.6, 'gold'], [20.6, 'night'], [24, 'night']]
const lum = (x: THREE.Color) => x.r * 0.3 + x.g * 0.5 + x.b * 0.2
const soft = (t: number) => t * t * (3 - 2 * t)
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Ko'rinishga kerakli hamma narsa. Bitta nusxa har kadrda qayta to'ldiriladi. */
export class Look {
  readonly top = new THREE.Color()
  readonly horizon = new THREE.Color()
  readonly sun = new THREE.Color()
  readonly sunDir = new THREE.Vector3(0, 1, 0)
  readonly key = new THREE.Color()
  readonly keyFrom = new THREE.Vector3(0, 20, 5)
  readonly hemiSky = new THREE.Color()
  readonly hemiGround = new THREE.Color()
  readonly wash = new THREE.Color()
  disc = 0; clouds = 0; stars = 0; aurora = 0; flares = 0
  power = 0; hemi = 0; env = 1; lamps = 0; spill = 0; beam = 0
  /** 1 — kunduz, 0 — tun. */
  day = 1
  part = 0; light = 1; near = 50; far = 200
  /** Uzoqdagi tog'larni tuman, qor yoki chang yopishi, 0…1. */
  murk = 0
  readonly air: AirState = { ...AIR }
  hour = 12
  spell: Spell = 'clear'
  /** Hozir aralashayotgan ikki manzara va ikkinchisining ulushi: kuzovdagi osmon aksi ham shunday aralashadi. */
  from: Phase = 'day'
  to: Phase = 'day'
  mixed = 0
  /** Ob-havosiz osmonning o'rtacha yorug'ligi va ob-havo uni qanchalik rangsizlantirgani, 0…1. */
  bare = 1
  veil = 0
  /** Quyosh ufqda: tong va shomda 1, kunduz va tunda 0. Bulut va chang yopsa kamayadi. */
  dusk = 0
  /** Chaqmoq yorug'i va uning osmondagi o'rni. */
  flash = 0
  bolt = 0
  boltAt = 0
}

/**
 * Xaritaning osmoni vaqt bo'yicha: kun, kech, tun va ob-havo. Sof hisob — bir xil soniyada doim bir xil manzara,
 * shuning uchun takrorni orqaga surganda ham yomg'ir o'z joyida qoladi.
 */
export class Climate {
  readonly look = new Look()
  private readonly keys: Record<Phase, Float64Array>
  private readonly v = new Float64Array(SIZE)
  private readonly plan: Plan
  private readonly total: number
  private readonly start: number
  private readonly dust: THREE.Color

  constructor(private readonly map: MapId) {
    const own = MAPS[map]
    const base = THEMES[map]
    const at = (hour: Hour) => pack(own.own === hour ? base : moodTheme(base, hour))
    const gold = at('gold')
    // Tong: shomning o'zi, faqat quyosh narigi tomondan chiqadi va osmon pushtiroq.
    const dawn = (own.own === 'gold' ? pack(moodTheme(THEMES.vodiy, 'gold')) : gold).slice()
    dawn.set([-0.4, 0.09, -0.91], AT.dir)
    dawn[AT.from] *= -1
    for (const [at, hex, k] of [[AT.horizon, 0xf3b3a8, 0.55], [AT.top, 0x4f6fa6, 0.6]] as const) c.set(hex).toArray().forEach((x, i) => { dawn[at + i] = lerp(dawn[at + i], x, k) })
    this.keys = { day: at('day'), night: at('night'), gold, dawn }
    this.plan = own.plan
    this.total = own.plan.reduce((s, p) => s + p[1], 0)
    this.start = own.hour
    this.dust = new THREE.Color(DUST[map] ?? base.verge[1])
  }

  /** `t` — shu xaritada o'tgan soniyalar; `mood` — foto rejimida tanlangan soat va havo. `pace` — ob-havo almashish tezligi: 0 — xaritaning birinchi havosi turaveradi. `calm` — harakat kamaytirilgan: chaqmoq ko'zga urmaydi. */
  at(t: number, mood: Mood = { hour: null, air: null }, calm = false, pace = 1): Look {
    const { look: o } = this
    const time = Math.max(0, t)
    o.hour = mood.hour ? { dawn: 6.3, day: 12, gold: 18.3, night: 23 }[mood.hour] : (this.start + (time / DAY_S) * 24) % 24
    this.paint(o)
    this.weather(o, time * pace, mood.air, pace)
    this.blend(o)
    this.lightning(o, time, calm)
    return o
  }

  /** Bitta manzaraning ob-havosiz ko'rinishi: osmon aksi shundan bir marta olinadi. */
  clear(phase: Phase): Look {
    const o = new Look()
    o.hour = { night: 0, dawn: 6.3, day: 12, gold: 18.3 }[phase]
    this.paint(o)
    return o
  }

  /** Soatga qarab: ikki eng yaqin manzara aralashadi. */
  private paint(o: Look): void {
    const { v } = this
    const h = o.hour
    let i = 0
    while (i < TURNS.length - 2 && h >= TURNS[i + 1][0]) i++
    const [[h0, a], [h1, b]] = [TURNS[i], TURNS[i + 1]]
    const raw = clamp((h - h0) / (h1 - h0))
    const k = soft(raw)
    ;[o.from, o.to, o.mixed] = [a, b, k]
    const low = (p: Phase) => +(p === 'gold' || p === 'dawn')
    o.dusk = low(a) * (1 - k) + low(b) * k
    const [A, B] = [this.keys[a], this.keys[b]]
    for (let n = 0; n < SIZE; n++) v[n] = A[n] + (B[n] - A[n]) * k
    const color = (to: THREE.Color, at: number) => to.setRGB(v[at], v[at + 1], v[at + 2], THREE.LinearSRGBColorSpace)
    color(o.top, AT.top); color(o.horizon, AT.horizon); color(o.key, AT.key); color(o.hemiSky, AT.hemiSky); color(o.hemiGround, AT.hemiGround); color(o.wash, AT.wash)
    o.keyFrom.set(v[AT.from], v[AT.from + 1], v[AT.from + 2])
    // Kun va tun orasida quyosh botadi, keyin oy chiqadi: biri ikkinchisiga aylanib qolmaydi.
    const swap = (a === 'night') !== (b === 'night')
    const S = swap ? (raw < 0.5 ? A : B) : v
    o.sun.setRGB(S[AT.sun], S[AT.sun + 1], S[AT.sun + 2], THREE.LinearSRGBColorSpace)
    o.sunDir.set(S[AT.dir], S[AT.dir + 1], S[AT.dir + 2])
    o.disc = S[AT.sky4]
    if (swap) {
      const up = Math.abs(raw - 0.5) * 2
      o.sunDir.y = lerp(-0.14, o.sunDir.y, soft(up))
      o.sun.multiplyScalar(0.25 + 0.75 * up)
    }
    o.sunDir.normalize()
    ;[, o.clouds, o.stars, o.aurora] = [0, v[AT.sky4 + 1], v[AT.sky4 + 2], v[AT.sky4 + 3]]
    o.power = v[AT.power]; o.hemi = v[AT.hemi]; o.env = v[AT.env]; o.lamps = v[AT.lamps]; o.spill = v[AT.spill]; o.beam = v[AT.beam]; o.day = v[AT.day]
    o.part = v[AT.part]; o.light = v[AT.light]; o.near = v[AT.near]; o.far = v[AT.far]; o.flares = v[AT.flares]
  }

  /** Shu soniyadagi ob-havo: tugayotgani keyingisiga asta o'tadi. */
  private weather(o: Look, t: number, only: Spell | null, pace: number): void {
    const { plan } = this
    let [now, before]: [Plan[number], Plan[number]] = [plan[0], plan[0]]
    let since = t
    if (only) now = before = [only, 1]
    else {
      let i = 0
      since = t % this.total
      while (since >= plan[i][1]) since -= plan[i++][1]
      now = plan[i]
      before = t < plan[0][1] ? now : plan[(i + plan.length - 1) % plan.length]
    }
    o.spell = now[0]
    const damp = (s: Spell) => (s === 'snow' || s === 'blizzard' || s === 'sand' ? 0 : (DAMP[this.map] ?? 0))
    const [A, B] = [SPELLS[before[0]], SPELLS[now[0]]]
    const [la, lb] = [before[2] ?? 1, now[2] ?? 1]
    for (const k of AIR_KEYS) {
      const [a, b] = [(A[k] ?? 0) * la, (B[k] ?? 0) * lb]
      if (k === 'pool') {
        // Ko'lmak yomg'irda tez to'ladi, keyin butun keyingi havo davomida asta quriydi.
        const [x, y] = [Math.max(a, damp(before[0])), Math.max(b, damp(now[0]))]
        o.air.pool = x + (y - x) * soft(clamp(since / (y > x ? SOAK : now[1] * 0.9) / Math.max(0.05, pace)))
        continue
      }
      const slow = k === 'wet' || k === 'white'
      const [x0, x1] = TURN[k]?.[b > a ? 0 : 1] ?? RISE
      o.air[k] = a + (b - a) * soft(clamp((since / ((slow ? SOAK : FADE) * Math.max(0.05, pace)) - x0) / (x1 - x0)))
    }
  }

  /** Ob-havo osmon va yorug'likni o'zgartiradi. */
  private blend(o: Look): void {
    const { air } = o
    o.bare = Math.max(0.004, lum(o.horizon) * 0.6 + lum(o.top) * 0.4)
    const cover = clamp(air.cover)
    if (cover > 0) {
      const [hi, lo] = [lum(o.horizon), lum(o.top)]
      const dark = (1 - 0.18 * cover) * (1 - 0.45 * air.storm)
      const grey = (hi * 0.5 + lo * 0.3) * dark
      o.horizon.lerp(c.setRGB(hi * 0.78 * dark, hi * 0.81 * dark, hi * 0.86 * dark, THREE.LinearSRGBColorSpace), cover * 0.85)
      o.top.lerp(c.setRGB(grey * 0.9, grey * 0.97, grey * 1.08, THREE.LinearSRGBColorSpace), cover * 0.9)
      o.key.lerp(c.setRGB(0.82, 0.9, 1, THREE.LinearSRGBColorSpace), cover * 0.6)
      o.power *= 1 - 0.68 * cover
      o.hemi *= (1 - 0.12 * cover) * (1 - 0.25 * air.storm)
      const clear = (1 - cover) ** 1.5
      o.sun.multiplyScalar(clear)
      o.stars *= clear
      o.aurora *= clear
      o.env *= 1 - 0.18 * cover
      o.lamps = Math.max(o.lamps, 0.45 * cover * (1 - o.day * 0.4))
      o.light *= 1 - 0.3 * cover * (0.4 + 0.6 * o.day) - 0.15 * air.storm
      o.part = lerp(o.part, Math.max(o.part, 0.35), cover)
      o.wash.lerp(c.setRGB(hi * 0.5, hi * 0.55, hi * 0.62, THREE.LinearSRGBColorSpace), cover * (1 - o.part * 0.6) * 0.7)
    }
    const dust = clamp(air.dust)
    if (dust > 0) {
      const bright = clamp(lum(o.horizon) * 1.35, 0.05, 0.85)
      c.copy(this.dust).multiplyScalar(bright / Math.max(0.05, lum(this.dust)) * 0.9)
      o.horizon.lerp(c, dust * 0.85)
      o.top.lerp(c.multiplyScalar(0.75), dust * 0.72)
      o.key.lerp(this.dust, dust * 0.3)
      o.power *= 1 - 0.42 * dust
      o.sun.multiplyScalar(1 - 0.6 * dust)
      o.stars *= 1 - dust
    }
    // Qalin tumanda tepadagi osmon ham oqaradi, quyosh xira dog'ga aylanadi.
    const mist = clamp(air.fog)
    if (mist > 0) {
      o.top.lerp(c.copy(o.horizon).multiplyScalar(0.94), mist * 0.82)
      o.sun.multiplyScalar(1 - 0.86 * mist)
      o.power *= 1 - 0.3 * mist
      o.stars *= 1 - 0.9 * mist
      o.aurora *= 1 - 0.8 * mist
    }
    o.veil = 1 - (1 - 0.9 * cover) * (1 - 0.85 * dust) * (1 - 0.7 * mist)
    o.dusk *= (1 - o.veil) * (1 - 0.6 * clamp(air.bow))
    // Kamalak doim quyoshning ro'parasida turadi: bulut ortida quyosh narigi tomonga o'tadi va orqadan yoritadi.
    if (air.bow > 0) {
      o.sun.multiplyScalar(Math.abs(1 - 2 * clamp(air.bow)))
      if (air.bow > 0.5) { o.sunDir.x *= -1; o.sunDir.z *= -1 }
    }
    const snow = clamp(air.snow)
    // Yog'in, tuman va chang uzoqni yopadi.
    const thick = 1 - (1 - 0.9 * air.fog) * (1 - 0.72 * dust ** 1.4) * (1 - 0.5 * snow ** 2) * (1 - 0.28 * clamp(air.rain)) * (1 - 0.3 * clamp(air.hail))
    o.far = Math.min(o.far, lerp(o.far, 60, thick))
    o.near = Math.min(o.near, lerp(o.near, 4, thick))
    o.murk = clamp(thick * 1.04)
    // Zim-ziyoda faralar yo'lni yoritadi.
    const gloom = clamp(cover * 0.35 + air.storm * 0.35 + air.fog * 0.5 + dust * 0.45)
    o.beam = Math.max(o.beam, gloom * (1 - 0.45 * o.day))
    // Oq qor faralar nurini kuchli qaytaradi: ko'zni qamashtirmasin.
    o.beam *= 1 - 0.68 * air.white
    // Yerdagi qor yorug'likni qaytaradi: tun ham yorishadi.
    o.hemiGround.lerp(c.setRGB(0.62, 0.68, 0.78, THREE.LinearSRGBColorSpace), air.white * 0.45)
    // Dovonda hamma narsa allaqachon qorli.
    if (this.map === 'qor') air.white *= 0.35
  }

  /** Chaqmoq: har katakda ko'pi bilan bitta, joyi va vaqti oldindan ma'lum. */
  private lightning(o: Look, t: number, calm: boolean): void {
    o.flash = o.bolt = 0
    if (o.air.storm < 0.25) return
    const cell = Math.floor(t / BOLT_S)
    const at = this.strike(cell)
    const s = at === null ? -1 : t - at
    if (s < 0 || s > 1.1) return
    const beat = Math.exp(-s * 9) + (s > 0.16 ? 0.7 * Math.exp(-(s - 0.16) * 6) : 0)
    o.flash = Math.min(1, beat) * o.air.storm * (calm ? 0.12 : 1)
    o.bolt = calm ? 0 : clamp((s < 0.05 ? 1 : s < 0.16 ? 0.35 : Math.exp(-(s - 0.16) * 5)) * o.air.storm)
    o.boltAt = hash(cell, 7)
  }

  private strike(cell: number): number | null {
    return hash(cell, this.map.length * 13 + 1) < 0.8 ? (cell + 0.12 + 0.6 * hash(cell, 3)) * BOLT_S : null
  }

  /** (from, to] oralig'ida urgan chaqmoqning yaqinligi, 0…1; bo'lmasa null. Momaqaldiroq ovozi shundan. */
  thunder(from: number, to: number): number | null {
    if (to <= from || to - from > 1 || this.look.air.storm < 0.25) return null
    const at = this.strike(Math.floor(to / BOLT_S))
    return at !== null && at > from && at <= to ? 0.35 + 0.65 * hash(Math.floor(to / BOLT_S), 5) : null
  }
}
