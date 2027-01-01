import { ALL_STARS, STAR, starCoins, CAR_KEYS, CARS, DAILY_TRIES, dayOf, FACTORY, GEM_COINS, GIFTS, KITS, LADDERS, isPeak, LEVEL_MAPS, levelCoins, levelCost, levelGems, MAX_LEVEL, missionsOf, NO_UPGRADES, partGems, partPrice, partSeason, PASS_LEVELS, PASS_XP, passReward, PEAKS, PROVING, ROAD_DAY, ROAD_METRES, seasonAt, seasonById, weekAt, RETIRED, ROUTES, SLOTS, STATS, styleCost, TOP_LEVEL, UPGRADES, upgradeCost, type CarKey, type Cost, type Ladder, type Levels, type Mission, type Reward, type Route, type Slot, type Stat, type Style } from '@sr/content'
import { soumOf } from './place.ts'
import { store } from './store.ts'

/** Yozuv shaklining tartib raqami. Shakl o'zgarsa oshiriladi va eskisini o'qish `read` da qoladi. */
export const SAVE_VERSION = 2

export interface Data {
  coins: number
  /** Yo'ldan yig'ilgan, hali sarflanmagan olmoslar. */
  gems: number
  /** Keyingi daraja uchun yig'ilgani. Xaridda kamaymaydi, daraja oshganda uning sharti ayriladi. */
  grown: number
  /** O'yinchi darajasi, 1 dan. */
  level: number
  cars: Partial<Record<CarKey, Levels>>
  car: CarKey
  route: string
  best: Record<string, number>
  /** Xaritalarda olingan yulduzlar (`STAR` bitlari). Marra yulduzi eski rekorddan ham tan olinadi. */
  stars: Partial<Record<string, number>>
  /** Tuning: hozir o'rnatilgani va shu mashina uchun olingan qismlar ("slot:id"). */
  styles: Partial<Record<CarKey, { on: Style; got: string[] }>>
  /** Vazifalar uchun hisob; cars, maps va upgrades boshqa maydonlardan olinadi. */
  stats: Partial<Record<Stat, number>>
  /** Har narvonda mukofoti olingan pog'onalar soni. */
  done: Partial<Record<Stat, number>>
  gift: { day: number; step: number }
  /** Kunlik trassaga oxirgi chiqilgan kun va o'sha kungi urinishlar soni. */
  daily: { day: number; runs: number }
  /** Mavsum qismlari ("slot:id"): bir marta olinadi, hamma mashinaga yaraydi. */
  skins: string[]
  /** O'yinchining o'z to'plamlari: tasodifiy tanlab olingani va tayyor to'plam ustidan kiyilgani. Eskisi oldinda. */
  mixes: Partial<Style>[]
  pass: Pass
}

/** Shu oylik mavsumdagi yutuq. Ball alohida yozilmaydi: yo'l va bajarilgan missiyalardan chiqadi. */
export interface Pass {
  season: number
  /** Yo'ldan yig'ilgan ball, uning oxirgi kuni va o'sha kungi qismi. */
  road: number
  day: number
  today: number
  /** Missiyalardagi hisob. */
  tasks: Record<string, number>
  /** Mukofoti olingan darajalar: bepul va Premium qatorida. */
  free: number[]
  paid: number[]
}
export const newPass = (season: number): Pass => ({ season, road: 0, day: 0, today: 0, tasks: {}, free: [], paid: [] })
/** Mavsumda yig'ilgan ball. */
export const passXp = (p: Pass): number => p.road + (p.season ? missionsOf(p.season).reduce((n, m) => n + ((p.tasks[m.id] ?? 0) >= m.goal ? m.xp : 0), 0) : 0)
export const passLevel = (p: Pass): number => Math.min(PASS_LEVELS, Math.floor(passXp(p) / PASS_XP))

/** Narvonning hozirgi pog'onasi; rung — uning tartib raqami, 0 dan. */
export interface Task { ladder: Ladder; goal: number; reward: number; now: number; ready: boolean; rung: number }

/** To'lov hisobi. Tanga yetmasa, yetmagani olmos bilan to'ldiriladi, ortgani tanga bo'lib qaytadi. */
export interface Quote {
  ok: boolean
  /** Hamyondan ketadigan tanga va olmos. */
  coins: number
  gems: number
  /** Olmosdan shuncha qismi tanga o'rniga. */
  swap: number
  /** Qaytim, tanga. */
  change: number
  /** `ok` bo'lmasa, yana nima kerak. */
  lack: Cost
}

/** Xaritalardan oldingi uch yo'l: ochilgan joylar yopilib qolmasin. */
const RENAMED: Record<string, string> = { qiyalik: 'vodiy', tizma: 'qum', dovon: 'qor' }

const whole = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0)

/** 30 mashinadan oldingi yaxshilash narxi: o'shanda to'langan tanga to'liq qaytishi uchun kerak. */
const oldUpgradeCost = (price: number, level: number) => Math.round(((400 + price * 0.015) * 1.35 ** level) / 50) * 50

/** Garajdan olib tashlangan mashinalarga sarflangan hamma tanga: narxi, darajalari va tuning qismlari. */
function refundOf(owned: Record<string, unknown>, styles: unknown): number {
  let sum = 0
  for (const [key, price] of Object.entries(RETIRED)) {
    const levels = Object.hasOwn(owned, key) ? owned[key] : null
    if (!Array.isArray(levels)) continue
    sum += price
    for (let i = 0; i < UPGRADES.length; i++) for (let l = whole(levels[i], MAX_LEVEL) - 1; l >= 0; l--) sum += oldUpgradeCost(price, l)
    const got = (styles as Record<string, { got?: unknown } | null> | undefined)?.[key]?.got
    for (const part of new Set(Array.isArray(got) ? got : [])) {
      const [slot, id] = String(part).split(':')
      if (SLOTS.includes(slot as Slot) && id) sum += partPrice(slot as Slot, id) ?? 0
    }
  }
  return sum
}

type Raw = Record<string, unknown>
const table = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {})

/** Yozuv matni; buzilgan bo'lsa — null. */
export function parse(text: string | null): Raw | null {
  try {
    const parsed: unknown = JSON.parse(text ?? '')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Raw) : null
  } catch { return null }
}

const KNOWN = new Set(['v', 'coins', 'gems', 'grown', 'level', 'cars', 'car', 'route', 'best', 'stars', 'styles', 'stats', 'done', 'gift', 'daily', 'skins', 'mixes', 'pass'])
const PART = /^[a-z]{2,20}:[a-z][\w-]{0,30}$/
const MINE = (k: string) => !CAR_KEYS.includes(k as CarKey) && !Object.hasOwn(RETIRED, k) && /^\w{1,30}$/.test(k)
/** Bu versiya tanimaydigan yozuvlar (yangiroq o'yinniki): tegilmaydi va qaytarib yoziladi. */
function strange(raw: Raw): Raw {
  const only = (v: unknown) => Object.fromEntries(Object.entries(table(v)).filter(([k]) => MINE(k)))
  const out: Raw = Object.fromEntries(Object.entries(raw).filter(([k]) => !KNOWN.has(k)))
  const parts: Record<string, string[]> = {}
  for (const [k, one] of Object.entries(table(raw.styles))) {
    const got = table(one).got
    if (!CAR_KEYS.includes(k as CarKey) || !Array.isArray(got)) continue
    const list = got.filter((g): g is string => typeof g === 'string' && PART.test(g) && !knownPart(g)).slice(0, 200)
    if (list.length) parts[k] = list
  }
  const skins = (Array.isArray(raw.skins) ? raw.skins : []).filter((g): g is string => typeof g === 'string' && PART.test(g) && !knownPart(g)).slice(0, 500)
  return { ...out, cars: only(raw.cars), styles: only(raw.styles), parts, skins }
}
const knownPart = (g: string) => {
  const [slot, id] = g.split(':')
  return SLOTS.includes(slot as Slot) && !!id && partPrice(slot as Slot, id) !== null
}

/** Mavsum qismimi. */
const seasonal = (g: string) => { const [slot, id] = g.split(':'); return SLOTS.includes(slot as Slot) && !!id && partSeason(slot as Slot, id) > 0 }

function readPass(raw: Raw): Pass {
  const season = whole(raw.season, 1e6)
  if (!season) return newPass(0)
  const levels = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= PASS_LEVELS))].sort((a, b) => a - b) : [])
  const tasks: Record<string, number> = {}
  for (const m of missionsOf(season)) {
    const v = table(raw.tasks)[m.id]
    if (typeof v === 'number' && v > 0 && Number.isFinite(v)) tasks[m.id] = Math.min(v, m.goal)
  }
  return { season, road: whole(raw.road, 31 * ROAD_DAY), day: whole(raw.day, 1e6), today: whole(raw.today, ROAD_DAY), tasks, free: levels(raw.free), paid: levels(raw.paid) }
}

/** Shundan ko'p to'plam saqlanmaydi: eng eskisi chiqib ketadi. */
export const MOST_MIXES = 40
/** Bo'sh qismlarsiz, bo'limlar doim bir tartibda: ikki bir xil to'plamning matni ham bir xil. */
const plain = (style: Partial<Style>): Partial<Style> => Object.fromEntries(SLOTS.filter((s) => style[s]).map((s) => [s, style[s]!]))
/** Takrorlanmaydigan to'plamlar ro'yxati. */
export const mixesOf = (list: Partial<Style>[]): Partial<Style>[] => [...new Map(list.map((m) => [JSON.stringify(plain(m)), plain(m)])).values()].filter((m) => Object.keys(m).length).slice(-MOST_MIXES)

function write(data: Data, extra: Raw): string {
  const { cars, styles, parts, skins, ...rest } = extra as { cars: Raw; styles: Raw; parts: Record<string, string[]>; skins: string[] }
  const dressed = Object.fromEntries(Object.entries(data.styles).map(([k, one]) => [k, { on: one!.on, got: [...one!.got, ...(parts[k] ?? [])] }]))
  return JSON.stringify({ ...rest, ...data, v: SAVE_VERSION, skins: [...data.skins, ...skins], cars: { ...cars, ...data.cars }, styles: { ...styles, ...dressed } })
}
/** Yozuv matni; `from` dagi notanish maydonlar ham saqlanadi. */
export const textOf = (data: Data, from: Raw): string => write(data, strange(from))

/** Buzilgan yoki eski yozuv o'yinni to'xtatmaydi: har bir maydon alohida tekshiriladi. */
export function read(raw: Raw): Data {
  const cars: Data['cars'] = { cityCoupe: [...NO_UPGRADES] }
  const owned = (raw.cars ?? {}) as Record<string, unknown>
  for (const k of CAR_KEYS) {
    const list = owned[k]
    if (Array.isArray(list)) cars[k] = UPGRADES.map((_, i) => whole(list[i], MAX_LEVEL)) as Levels
  }
  const refund = refundOf(owned, raw.styles)
  const best: Record<string, number> = {}
  for (const [k, v] of Object.entries((raw.best ?? {}) as Record<string, unknown>)) {
    const id = RENAMED[k] ?? k
    best[id] = Math.max(best[id] ?? 0, whole(v, ROUTES.find((r) => r.id === id)?.length ?? 1e6))
  }
  const stars: Data['stars'] = {}
  for (const r of ROUTES) {
    const bits = (whole(table(raw.stars)[r.id], ALL_STARS) & ALL_STARS) | ((best[r.id] ?? 0) >= r.length ? STAR.finish : 0)
    if (bits) stars[r.id] = bits
  }
  const car = CAR_KEYS.includes(raw.car as CarKey) && cars[raw.car as CarKey] ? (raw.car as CarKey) : 'cityCoupe'
  const wanted = RENAMED[raw.route as string] ?? raw.route
  const route = wanted === PROVING.id || ROUTES.some((r) => r.id === wanted) ? (wanted as string) : ROUTES[0].id
  const skins = Array.isArray(raw.skins) ? [...new Set(raw.skins.filter((g): g is string => typeof g === 'string' && seasonal(g)))] : []
  const styles: Data['styles'] = {}
  const dressed = (raw.styles ?? {}) as Record<string, { on?: Record<string, unknown>; got?: unknown } | null>
  for (const k of CAR_KEYS) {
    const one = cars[k] && dressed[k]
    if (!one || typeof one !== 'object') continue
    const got = Array.isArray(one.got) ? [...new Set(one.got.filter((g): g is string => typeof g === 'string'))].filter((g) => knownPart(g) && !seasonal(g)) : []
    const on = { ...FACTORY }
    for (const s of SLOTS) if ([...got, ...skins].includes(`${s}:${one.on?.[s]}`)) on[s] = one.on![s] as string
    styles[k] = { on, got }
  }
  const mixes = mixesOf((Array.isArray(raw.mixes) ? raw.mixes : []).map((m) => Object.fromEntries(Object.entries(table(m)).filter(([slot, id]) => typeof id === 'string' && knownPart(`${slot}:${id}`)))))
  const stats: Data['stats'] = {}
  const done: Data['done'] = {}
  for (const s of STATS) {
    const v = (raw.stats as Record<string, unknown> | undefined)?.[s]
    stats[s] = PEAKS.includes(s) && typeof v === 'number' && v > 0 && v < 1e4 ? v : whole(v, 1e10)
    done[s] = whole((raw.done as Record<string, unknown> | undefined)?.[s], LADDERS.find((l) => l.stat === s)!.steps.length)
  }
  const gift = (raw.gift ?? {}) as Record<string, unknown>
  const daily = table(raw.daily)
  return { coins: Math.min(1e9, whole(raw.coins, 1e9) + refund), gems: whole(raw.gems, 1e6), grown: whole(raw.grown ?? raw.gems, 1e6), level: Math.max(1, whole(raw.level, TOP_LEVEL)), cars, car, route, best, stars, styles, stats, done, gift: { day: whole(gift.day, 1e6), step: whole(gift.step, 1e6) }, daily: { day: whole(daily.day, 1e6), runs: whole(daily.runs, DAILY_TRIES) }, skins, mixes, pass: readPass(table(raw.pass)) }
}

/** Bitta mashinaga sarflangani, tangada: narxi, darajalari va tuning qismlari. */
function carWorth(d: Data, key: CarKey): number {
  let sum = CARS[key].price
  for (const n of d.cars[key]!) for (let l = 0; l < n; l++) sum += upgradeCost(CARS[key], l)
  for (const g of d.styles[key]?.got ?? []) {
    const [slot, id] = g.split(':') as [Slot, string]
    sum += (partPrice(slot, id) ?? 0) + partGems(slot, id) * GEM_COINS
  }
  return sum
}
/** Akkauntning umumiy boyligi: qurilmadagi eng zo'r akkaunt shunga qarab topiladi. */
export const worth = (d: Data): number =>
  d.coins + (d.gems + Array.from({ length: d.level - 1 }, (_, i) => levelCost(i + 1)).reduce((a, b) => a + b, 0)) * GEM_COINS + (Object.keys(d.cars) as CarKey[]).reduce((n, k) => n + carWorth(d, k), 0) + Math.round((d.stats.metres ?? 0) / 100) + Object.values(d.best).reduce((n, m) => n + m, 0)

export const DAILY_ID = 'kun:'
/** Kunlik trassaning arvohi bitta joyda turadi: ertasi kuni ustidan yoziladi. */
const ghostKey = (route: string) => `ghost:${route.startsWith(DAILY_ID) ? 'kun' : route}`

/** O'yinchining tangasi, mashinalari va rekordlari. */
export class Save {
  readonly data: Data

  /** Har yozilgandan keyin: akkaunt serverga yuboriladi. */
  onwrite: () => void = () => {}
  /** Shu mavsumning Premiumi olinganmi: buni server aytadi (`account/accounts.ts`). */
  premium: (season: number) => boolean = () => false
  /** Pulga olingan mashinalar: ularni ham server aytadi. */
  given: () => string[] = () => []
  /** Pulga olingan mashina garajga qo'yiladi. Yangisi bo'lsa — true. */
  collect(): boolean {
    const fresh = CAR_KEYS.filter((k) => !this.owns(k) && this.given().includes(k))
    for (const k of fresh) this.data.cars[k] = [...NO_UPGRADES]
    if (fresh.length) this.write()
    return fresh.length > 0
  }
  private extra: Raw

  constructor() {
    const text = store.get('save')
    const raw = parse(text)
    // Yozuv buzilgan bo'lsa, oldingi ochilishdagi sog' nusxa olinadi; buzilgani ham o'chirilmaydi.
    const good = raw ?? parse(store.get('save:old'))
    if (text !== null && !raw) store.set('save:bad', text)
    else if (raw && text !== store.get('save:old')) store.set('save:old', text!)
    this.data = read(good ?? {})
    this.extra = strange(good ?? {})
    // Prototipdagi rekord yo'qolmasin.
    const old = Number(store.get('best:4'))
    if (old > (this.data.best[ROUTES[0].id] ?? 0)) this.data.best[ROUTES[0].id] = Math.floor(old)
  }

  get text(): string {
    return write(this.data, this.extra)
  }

  private write(): void {
    store.set('save', this.text)
    this.onwrite()
  }

  /** Boshqa qurilmadagi o'zgarishlar bilan birlashgan yozuv. */
  adopt(text: string): void {
    const raw = parse(text) ?? {}
    Object.assign(this.data, read(raw))
    this.extra = strange(raw)
    store.set('save', this.text)
  }

  /** Boshqa oynada yozilgan: shu yerdagi nusxa ham yangilanadi. */
  reload(): void {
    const raw = parse(store.get('save'))
    if (!raw) return
    Object.assign(this.data, read(raw))
    this.extra = strange(raw)
  }

  owns(key: CarKey): boolean {
    return this.data.cars[key] !== undefined
  }

  levels(key: CarKey): Levels {
    return this.data.cars[key] ?? NO_UPGRADES
  }

  earn(coins: number, gems = 0): void {
    this.data.coins += Math.floor(coins)
    this.data.gems += gems
    this.data.grown += gems
    this.write()
  }

  /** Keyingi darajagacha: qancha olmos yig'iladi va nima beriladi. Eng yuqori darajada — null. */
  next(): { level: number; cost: number; have: number; coins: number; gems: number; map: Route | null; ready: boolean } | null {
    const { level, grown } = this.data
    if (level >= TOP_LEVEL) return null
    const cost = levelCost(level)
    const map = ROUTES.find((r) => LEVEL_MAPS[r.id] === level + 1)
    return { level: level + 1, cost, have: Math.min(grown, cost), coins: levelCoins(level + 1), gems: levelGems(level + 1), map: map && this.locked(map) ? map : null, ready: grown >= cost }
  }

  /** Keyingi daraja: yig'ilgan olmoslar hamyonda qoladi, ustiga olmos va tanga sovg'a qilinadi. */
  levelUp(): boolean {
    const next = this.next()
    if (!next?.ready) return false
    this.data.grown -= next.cost
    this.data.gems += next.gems
    this.data.level = next.level
    this.data.coins += next.coins
    this.write()
    return true
  }

  /** Shu narsa nimaga tushadi: tanga yetmasa, olmos qo'shiladi (1 olmos = 300 tanga). */
  quote(cost: Cost): Quote {
    const { coins, gems } = this.data
    const short = Math.max(0, cost.coins - coins)
    const swap = Math.ceil(short / GEM_COINS)
    const ok = gems >= cost.gems + swap
    return { ok, coins: cost.coins - short, gems: cost.gems + swap, swap, change: swap * GEM_COINS - short, lack: ok ? { coins: 0, gems: 0 } : { coins: short, gems: Math.max(0, cost.gems - gems) } }
  }

  /** `swap` — o'yinchi olmos qo'shishga rozi. Rozilik bo'lmasa, tanga o'rniga olmos ketmaydi. */
  private pay(cost: Cost, swap: boolean): boolean {
    const q = this.quote(cost)
    if (!q.ok || (q.swap > 0 && !swap)) return false
    this.data.coins += q.change - q.coins
    this.data.gems -= q.gems
    return true
  }

  buy(key: CarKey, swap = false): boolean {
    if (this.owns(key) || soumOf(key) || !this.pay({ coins: CARS[key].price, gems: 0 }, swap)) return false
    this.data.cars[key] = [...NO_UPGRADES]
    this.data.car = key
    this.write()
    return true
  }

  upgrade(key: CarKey, part: number, swap = false): boolean {
    const levels = this.data.cars[key]
    if (!levels || levels[part] >= MAX_LEVEL) return false
    if (!this.pay({ coins: upgradeCost(CARS[key], levels[part]), gems: 0 }, swap)) return false
    levels[part]++
    this.write()
    return true
  }

  style(key: CarKey): Style {
    return this.data.styles[key]?.on ?? FACTORY
  }

  /** Bu qism shu mashina uchun olinganmi (zavod holati doim bor). */
  hasPart(key: CarKey, slot: Slot, id: string): boolean {
    return id === '' || this.data.skins.includes(`${slot}:${id}`) || !!this.data.styles[key]?.got.includes(`${slot}:${id}`)
  }

  /** Tanlangan qismlardan hali olinmaganlarining umumiy narxi. */
  costOf(key: CarKey, wish: Partial<Style>): Cost {
    return styleCost(wish, (slot, id) => this.hasPart(key, slot, id))
  }

  /** Qismni o'rnatadi; olinmagan bo'lsa, avval sotib oladi. */
  fit(key: CarKey, slot: Slot, id: string, swap = false): boolean {
    return this.fitAll(key, { [slot]: id }, swap)
  }

  /** Bir nechta qismni birga oladi va o'rnatadi: puli hammasiga yetmasa, hech biri olinmaydi. */
  fitAll(key: CarKey, wish: Partial<Style>, swap = false): boolean {
    const parts = Object.entries(wish) as [Slot, string][]
    if (!this.owns(key) || parts.some(([slot, id]) => partPrice(slot, id) === null || (partSeason(slot, id) > 0 && !this.hasPart(key, slot, id))) || !this.pay(this.costOf(key, wish), swap)) return false
    const mine = (this.data.styles[key] ??= { on: { ...FACTORY }, got: [] })
    for (const [slot, id] of parts) {
      if (!this.hasPart(key, slot, id)) {
        mine.got.push(`${slot}:${id}`)
        this.data.stats.styled = (this.data.stats.styled ?? 0) + 1
      }
      mine.on[slot] = id
    }
    this.write()
    return true
  }

  /**
   * To'plamni oladi va o'rnatadi. Ustidan yozilayotgan ko'rinish yo'qolmaydi: u tayyor to'plamlardan biri bo'lmasa, o'yinchining
   * to'plamlariga qo'shiladi. `keep` — yangi olingani ham qo'shilsin (tasodifiy tanlov).
   */
  fitKit(key: CarKey, wish: Partial<Style>, keep: boolean, swap = false): boolean {
    const before = plain(this.style(key))
    if (!this.fitAll(key, wish, swap)) return false
    const ready = new Set(KITS.map((k) => JSON.stringify(plain(k.style))))
    const add = [...(Object.keys(before).length > 1 ? [before] : []), ...(keep ? [wish] : [])].filter((m) => !ready.has(JSON.stringify(plain(m))))
    // O'z to'plamini qayta kiyganda ro'yxat tartibi o'zgarmaydi.
    const next = mixesOf([...this.data.mixes, ...add])
    if (next.length !== this.data.mixes.length || add.length) { this.data.mixes = next; this.write() }
    return true
  }

  /** Yurishdan keyin: yig'indi qo'shiladi, eng katta qiymatlar yangilanadi. */
  count(add: Partial<Record<Stat, number>>): void {
    for (const [k, v] of Object.entries(add) as [Stat, number][]) this.data.stats[k] = PEAKS.includes(k) ? Math.max(this.data.stats[k] ?? 0, v) : (this.data.stats[k] ?? 0) + v
    this.write()
  }

  private stat(s: Stat): number {
    const { cars, best, stats } = this.data
    if (s === 'cars') return Object.keys(cars).length
    if (s === 'maps') return ROUTES.filter((r) => (best[r.id] ?? 0) >= r.length).length
    if (s === 'upgrades') return Object.values(cars).reduce((n, l) => n + l.reduce((a, b) => a + b, 0), 0)
    const v = stats[s] ?? 0
    return s === 'metres' ? v / 1000 : v
  }

  /** Har narvonning navbatdagi pog'onasi; tugagani ro'yxatdan chiqadi. Tayyorlari oldinda. */
  tasks(): Task[] {
    return LADDERS.flatMap((ladder) => {
      const step = ladder.steps[this.data.done[ladder.stat] ?? 0]
      if (!step) return []
      const now = this.stat(ladder.stat)
      return [{ ladder, goal: step[0], reward: step[1], now, ready: now >= step[0], rung: this.data.done[ladder.stat] ?? 0 }]
    }).sort((a, b) => +b.ready - +a.ready || Math.min(1, b.now / b.goal) - Math.min(1, a.now / a.goal))
  }

  claim(stat: Stat): number {
    const task = this.tasks().find((t) => t.ladder.stat === stat)
    if (!task?.ready) return 0
    this.data.done[stat] = (this.data.done[stat] ?? 0) + 1
    this.data.coins += task.reward
    this.write()
    return task.reward
  }

  /** Tayyor mukofotlarning hammasi birdan; bir narvonda bir necha pog'ona yig'ilgan bo'lsa, ular ham. */
  claimAll(day: number): number {
    let sum = this.takeGift(day)
    for (let t; (t = this.tasks().find((x) => x.ready)); ) sum += this.claim(t.ladder.stat)
    return sum
  }

  /** Bugungi sovg'a olinmaganmi va u qaysi pog'ona. */
  gift(day: number): { ready: boolean; step: number } {
    const { gift } = this.data
    return { ready: gift.day !== day, step: gift.step % GIFTS.length }
  }

  takeGift(day: number): number {
    const { ready, step } = this.gift(day)
    if (!ready) return 0
    this.data.gift = { day, step: this.data.gift.step + 1 }
    this.data.coins += GIFTS[step]
    this.write()
    return GIFTS[step]
  }

  /**
   * Hozirgi mavsum. Oy almashgan bo'lsa, o'tgan oyda yetilgan, lekin olinmagan mukofotlar avval hamyonga tushadi:
   * hech narsa yonib ketmaydi. Soat orqaga surilgan bo'lsa, eski mavsumga qaytilmaydi.
   */
  pass(now = Date.now()): Pass {
    const { id } = seasonAt(now)
    if (this.data.pass.season < id) {
      this.takeAll()
      this.data.pass = newPass(id)
      this.write()
    }
    return this.data.pass
  }

  /** Olsa bo'ladigan darajalar. */
  passReady(): { level: number; paid: boolean }[] {
    const p = this.data.pass
    const top = passLevel(p)
    const month = seasonById(p.season).month
    return [false, true].flatMap((paid) => (paid && !this.premium(p.season) ? [] : Array.from({ length: top }, (_, i) => i + 1)
      .filter((l) => !(paid ? p.paid : p.free).includes(l) && passReward(month, l, paid)).map((level) => ({ level, paid }))))
  }

  /** Bitta darajaning mukofoti; hali yetilmagan yoki olingan bo'lsa — null. */
  takePass(level: number, paid: boolean): Reward | null {
    if (!this.passReady().some((r) => r.level === level && r.paid === paid)) return null
    const reward = this.give(level, paid)
    this.write()
    return reward
  }
  /** Tayyor mukofotlarning hammasi. */
  takePassAll(): Reward[] {
    const got = this.takeAll()
    if (got.length) this.write()
    return got
  }
  private takeAll(): Reward[] {
    return this.data.pass.season ? this.passReady().map((r) => this.give(r.level, r.paid)) : []
  }
  private give(level: number, paid: boolean): Reward {
    const p = this.data.pass
    const reward = passReward(seasonById(p.season).month, level, paid)!
    ;(paid ? p.paid : p.free).push(level)
    if ('coins' in reward) this.data.coins += reward.coins
    else if ('gems' in reward) { this.data.gems += reward.gems; this.data.grown += reward.gems }
    else if (!this.data.skins.includes(reward.part)) this.data.skins.push(reward.part)
    return reward
  }

  /** Mavsum missiyalari: ochilgan haftalarniki. Premium missiyalar faqat Premium olinganda ochiq. */
  missions(now = Date.now()): (Mission & { now: number; done: boolean; open: boolean })[] {
    const p = this.pass(now)
    const week = weekAt(seasonById(p.season), now)
    return missionsOf(p.season).filter((m) => m.week <= week).map((m) => ({ ...m, now: p.tasks[m.id] ?? 0, done: (p.tasks[m.id] ?? 0) >= m.goal, open: !m.paid || this.premium(p.season) }))
  }

  /** Yurishdan keyin mavsum hisobi. Bajarilgan missiyalar va oshgan ball qaytadi. */
  progress(add: Partial<Record<Stat, number>>, now = Date.now()): { xp: number; done: Mission[] } {
    const p = this.pass(now)
    const before = passXp(p)
    const day = dayOf(now)
    if (p.day !== day) Object.assign(p, { day, today: 0 })
    const road = Math.min(ROAD_DAY - p.today, Math.floor((add.metres ?? 0) / ROAD_METRES))
    if (road > 0) { p.today += road; p.road += road }
    const done: Mission[] = []
    for (const m of this.missions(now)) {
      if (!m.open || m.done) continue
      const v = (add[m.stat] ?? 0) / (m.stat === 'metres' ? 1000 : 1)
      const next = Math.min(m.goal, isPeak(m.stat) ? Math.max(m.now, v) : m.now + v)
      if (next <= 0) continue
      p.tasks[m.id] = next
      if (next >= m.goal) done.push(m)
    }
    this.write()
    return { xp: passXp(p) - before, done }
  }

  /** Shu kunning trassasiga yana necha marta chiqish mumkin. */
  tries(day: number): number {
    const { daily } = this.data
    return DAILY_TRIES - (daily.day === day ? daily.runs : 0)
  }

  /** Kunlik trassaga chiqish: bitta urinish ketadi. Urinish qolmagan bo'lsa — false. */
  enter(day: number): boolean {
    const left = this.tries(day)
    if (left <= 0) return false
    this.data.daily = { day, runs: DAILY_TRIES - left + 1 }
    this.write()
    return true
  }

  select(key: CarKey): void {
    if (!this.owns(key)) return
    this.data.car = key
    this.write()
  }

  best(route: string): number {
    return this.data.best[route] ?? 0
  }

  record(route: string, metres: number): boolean {
    const whole = Math.floor(metres) // kasr metr rekord emas: joyida turib ham "yangi rekord" chiqardi
    if (whole <= this.best(route)) return false
    this.data.best[route] = whole
    // Kecha va undan oldingi kunlik trassalar endi kerak emas.
    if (route.startsWith(DAILY_ID)) for (const k of Object.keys(this.data.best)) if (k.startsWith(DAILY_ID) && k !== route) delete this.data.best[k]
    this.write()
    return true
  }

  /** Xaritada olingan yulduzlar. */
  stars(route: string): number {
    return this.data.stars[route] ?? 0
  }

  /** Yurishda olingan yulduzlar yoziladi, yangilarining mukofoti hamyonga tushadi. Yangilari qaytadi. */
  award(route: Route, bits: number): number {
    const had = this.stars(route.id)
    const fresh = bits & ~had
    if (!fresh) return 0
    this.data.stars[route.id] = had | fresh
    this.data.coins += starCoins(route, fresh)
    this.write()
    return fresh
  }

  /** Rekord yurishning kodi (arvoh). */
  ghost(route: string): string | null {
    return store.get(ghostKey(route))
  }

  keepGhost(route: string, code: string): void {
    store.set(ghostKey(route), code)
    this.onwrite()
  }

  /** Yo'l ochilishi uchun oldingisida yurilishi kerak bo'lgan masofa; 0 — ochiq. Yetarli daraja ham ochadi. */
  locked(route: Route): number {
    const i = ROUTES.indexOf(route)
    return i <= 0 || this.data.level >= (LEVEL_MAPS[route.id] ?? Infinity) || this.best(ROUTES[i - 1].id) >= route.unlock ? 0 : route.unlock
  }

  /** Sinov yo'li tanlangan. */
  get proving(): boolean {
    return this.data.route === PROVING.id
  }

  chooseRoute(id: string): void {
    this.data.route = id
    this.write()
  }

  get route(): Route {
    const r = ROUTES.find((x) => x.id === this.data.route) ?? ROUTES[0]
    return this.locked(r) ? ROUTES[0] : r
  }
}
