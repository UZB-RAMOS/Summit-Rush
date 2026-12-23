import { CAR_KEYS, CARS, MAX_LEVEL, NO_UPGRADES, ROUTES, UPGRADES, upgradeCost, type CarKey, type Levels, type Route } from '@sr/content'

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
}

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
  return { coins: whole(raw.coins, 1e9), cars, car, route, best }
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
