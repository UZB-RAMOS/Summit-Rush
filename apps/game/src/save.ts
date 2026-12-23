import { CAR_KEYS, CARS, FACTORY, GIFTS, LADDERS, MAX_LEVEL, NO_UPGRADES, partPrice, PEAKS, ROUTES, SLOTS, STATS, UPGRADES, upgradeCost, type CarKey, type Ladder, type Levels, type Route, type Slot, type Stat, type Style } from '@sr/content'

export const store = {
  get(key: string): string | null {
    try { return localStorage.getItem('sr:' + key) } catch { return null }
  },
  set(key: string, value: string): void {
    try { localStorage.setItem('sr:' + key, value) } catch { /* maxfiy rejimda saqlash yopiq */ }
  },
}

interface Data {
  coins: number
  cars: Partial<Record<CarKey, Levels>>
  car: CarKey
  route: string
  best: Record<string, number>
  /** Tuning: hozir o'rnatilgani va shu mashina uchun olingan qismlar ("slot:id"). */
  styles: Partial<Record<CarKey, { on: Style; got: string[] }>>
  /** Vazifalar uchun hisob; cars, maps va upgrades boshqa maydonlardan olinadi. */
  stats: Partial<Record<Stat, number>>
  /** Har narvonda mukofoti olingan pog'onalar soni. */
  done: Partial<Record<Stat, number>>
  gift: { day: number; step: number }
}

/** Narvonning hozirgi pog'onasi. */
export interface Task { ladder: Ladder; goal: number; reward: number; now: number; ready: boolean }

/** Xaritalardan oldingi uch yo'l: ochilgan joylar yopilib qolmasin. */
const RENAMED: Record<string, string> = { qiyalik: 'vodiy', tizma: 'qum', dovon: 'qor' }

const whole = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0)

/** Buzilgan yoki eski yozuv o'yinni to'xtatmaydi: har bir maydon alohida tekshiriladi. */
function read(text: string | null): Data {
  let raw: Record<string, unknown> = {}
  try {
    const parsed: unknown = JSON.parse(text ?? '{}')
    if (parsed && typeof parsed === 'object') raw = parsed as typeof raw
  } catch { /* buzilgan yozuv: boshidan */ }
  const cars: Data['cars'] = { cityCoupe: [...NO_UPGRADES] }
  const owned = (raw.cars ?? {}) as Record<string, unknown>
  for (const k of CAR_KEYS) {
    const list = owned[k]
    if (Array.isArray(list)) cars[k] = UPGRADES.map((_, i) => whole(list[i], MAX_LEVEL)) as Levels
  }
  const best: Record<string, number> = {}
  for (const [k, v] of Object.entries((raw.best ?? {}) as Record<string, unknown>)) {
    const id = RENAMED[k] ?? k
    best[id] = Math.max(best[id] ?? 0, whole(v, ROUTES.find((r) => r.id === id)?.length ?? 1e6))
  }
  const car = CAR_KEYS.includes(raw.car as CarKey) && cars[raw.car as CarKey] ? (raw.car as CarKey) : 'cityCoupe'
  const wanted = RENAMED[raw.route as string] ?? raw.route
  const route = ROUTES.some((r) => r.id === wanted) ? (wanted as string) : ROUTES[0].id
  const styles: Data['styles'] = {}
  const dressed = (raw.styles ?? {}) as Record<string, { on?: Record<string, unknown>; got?: unknown } | null>
  for (const k of CAR_KEYS) {
    const one = cars[k] && dressed[k]
    if (!one || typeof one !== 'object') continue
    const got = Array.isArray(one.got) ? [...new Set(one.got.filter((g): g is string => typeof g === 'string'))].filter((g) => {
      const [slot, id] = g.split(':')
      return SLOTS.includes(slot as Slot) && id && partPrice(slot as Slot, id) !== null
    }) : []
    const on = { ...FACTORY }
    for (const s of SLOTS) if (got.includes(`${s}:${one.on?.[s]}`)) on[s] = one.on![s] as string
    styles[k] = { on, got }
  }
  const stats: Data['stats'] = {}
  const done: Data['done'] = {}
  for (const s of STATS) {
    const v = (raw.stats as Record<string, unknown> | undefined)?.[s]
    stats[s] = PEAKS.includes(s) && typeof v === 'number' && v > 0 && v < 1e4 ? v : whole(v, 1e10)
    done[s] = whole((raw.done as Record<string, unknown> | undefined)?.[s], LADDERS.find((l) => l.stat === s)!.steps.length)
  }
  const gift = (raw.gift ?? {}) as Record<string, unknown>
  return { coins: whole(raw.coins, 1e9), cars, car, route, best, styles, stats, done, gift: { day: whole(gift.day, 1e6), step: whole(gift.step, 1e6) } }
}

export const DAILY_ID = 'kun:'
/** Kunlik trassaning arvohi bitta joyda turadi: ertasi kuni ustidan yoziladi. */
const ghostKey = (route: string) => `ghost:${route.startsWith(DAILY_ID) ? 'kun' : route}`

/** O'yinchining tangasi, mashinalari va rekordlari. */
export class Save {
  readonly data: Data

  constructor() {
    this.data = read(store.get('save'))
    // Prototipdagi rekord yo'qolmasin.
    const old = Number(store.get('best:4'))
    if (old > (this.data.best[ROUTES[0].id] ?? 0)) this.data.best[ROUTES[0].id] = Math.floor(old)
  }

  private write(): void {
    store.set('save', JSON.stringify(this.data))
  }

  owns(key: CarKey): boolean {
    return this.data.cars[key] !== undefined
  }

  levels(key: CarKey): Levels {
    return this.data.cars[key] ?? NO_UPGRADES
  }

  earn(coins: number): void {
    this.data.coins += Math.floor(coins)
    this.write()
  }

  buy(key: CarKey): boolean {
    if (this.owns(key) || this.data.coins < CARS[key].price) return false
    this.data.coins -= CARS[key].price
    this.data.cars[key] = [...NO_UPGRADES]
    this.data.car = key
    this.write()
    return true
  }

  upgrade(key: CarKey, part: number): boolean {
    const levels = this.data.cars[key]
    if (!levels || levels[part] >= MAX_LEVEL) return false
    const cost = upgradeCost(CARS[key], levels[part])
    if (this.data.coins < cost) return false
    this.data.coins -= cost
    levels[part]++
    this.write()
    return true
  }

  style(key: CarKey): Style {
    return this.data.styles[key]?.on ?? FACTORY
  }

  /** Bu qism shu mashina uchun olinganmi (zavod holati doim bor). */
  hasPart(key: CarKey, slot: Slot, id: string): boolean {
    return id === '' || !!this.data.styles[key]?.got.includes(`${slot}:${id}`)
  }

  /** Qismni o'rnatadi; olinmagan bo'lsa, avval sotib oladi. */
  fit(key: CarKey, slot: Slot, id: string): boolean {
    const price = partPrice(slot, id)
    if (!this.owns(key) || price === null) return false
    const mine = (this.data.styles[key] ??= { on: { ...FACTORY }, got: [] })
    if (!this.hasPart(key, slot, id)) {
      if (this.data.coins < price) return false
      this.data.coins -= price
      mine.got.push(`${slot}:${id}`)
      this.data.stats.styled = (this.data.stats.styled ?? 0) + 1
    }
    mine.on[slot] = id
    this.write()
    return true
  }

  /** Tanlangan qismlardan hali olinmaganlarining umumiy narxi. */
  priceOf(key: CarKey, wish: Partial<Style>): number {
    return Object.entries(wish).reduce((sum, [slot, id]) => sum + (this.hasPart(key, slot as Slot, id) ? 0 : partPrice(slot as Slot, id) ?? 0), 0)
  }

  /** Bir nechta qismni birga oladi va o'rnatadi: tanga hammasiga yetmasa, hech biri olinmaydi. */
  fitAll(key: CarKey, wish: Partial<Style>): boolean {
    if (!this.owns(key) || this.data.coins < this.priceOf(key, wish)) return false
    return Object.entries(wish).every(([slot, id]) => this.fit(key, slot as Slot, id))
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
      return [{ ladder, goal: step[0], reward: step[1], now, ready: now >= step[0] }]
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

  /** Rekord yurishning kodi (arvoh). */
  ghost(route: string): string | null {
    return store.get(ghostKey(route))
  }

  keepGhost(route: string, code: string): void {
    store.set(ghostKey(route), code)
  }

  /** Yo'l ochilishi uchun oldingisida yurilishi kerak bo'lgan masofa; 0 — ochiq. */
  locked(route: Route): number {
    const i = ROUTES.indexOf(route)
    return i <= 0 || this.best(ROUTES[i - 1].id) >= route.unlock ? 0 : route.unlock
  }

  chooseRoute(id: string): void {
    this.data.route = id
    this.write()
  }

  get route(): Route {
    const r = ROUTES.find((x) => x.id === this.data.route)!
    return this.locked(r) ? ROUTES[0] : r
  }
}
