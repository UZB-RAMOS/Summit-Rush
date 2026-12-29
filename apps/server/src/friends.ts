import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { CAR_KEYS, dayOf, ROUTES, type CarKey } from '@sr/content'
import { CODE_LETTERS, FRIEND_CODE_LENGTH, isName, LOGIN, MAX_FRIENDS, type Name, type Refusal, type WordName } from '@sr/net'
import { put, remove } from './disk.ts'

/** Shuncha kun kirmagan odamning yozuvi o'chiriladi. */
export const FORGET_DAYS = 180
/** Javobsiz so'rovlar chegarasi: begonalar birovni so'rovga ko'mib tashlay olmaydi. */
export const MAX_ASKS = 20
const MAX_BLOCKED = 100
export const MAX_GIFTS = 10

export interface Tie { won: number; lost: number; /** Oxirgi sovg'a yuborilgan kun. */ gave: number }
export interface Profile {
  code: string
  /** Kalitning bir tomonlama izi: kalitning o'zi saqlanmaydi. */
  who: string
  name: WordName
  /** Akkaunt logini; bitta login faqat bitta yozuvda turadi. */
  login?: string
  car: CarKey
  best: number[]
  /** Oxirgi kirgan kuni. Soati saqlanmaydi. */
  seen: number
  friends: Record<string, Tie>
  asks: string[]
  sent: string[]
  /** Rad etilganlar: ularning yangi so'rovi ko'rsatilmaydi, ularga ham bildirilmaydi. */
  no: string[]
  gifts: number
}

/** Do'stlarga ko'rinadigan nom. */
export const nameOf = (p: Profile): Name => p.login ?? p.name

const trace = (key: string) => createHash('sha256').update(`dost:${key}`).digest('hex').slice(0, 32)
const CODE = new RegExp(`^[${CODE_LETTERS}]{${FRIEND_CODE_LENGTH}}$`)
const whole = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) > 0 ? Math.min(max, v as number) : 0)
const codes = (v: unknown, max: number): string[] => (Array.isArray(v) ? [...new Set(v.filter((c): c is string => typeof c === 'string' && CODE.test(c)))].slice(0, max) : [])
const without = (list: string[], code: string) => list.filter((c) => c !== code)

/** Fayldagi yozuv: buzilgan maydon butun ro'yxatni yo'qotmaydi. */
function restore(raw: unknown): Profile | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.code !== 'string' || !CODE.test(r.code) || typeof r.who !== 'string' || !/^[0-9a-f]{32}$/.test(r.who) || !isName(r.name)) return null
  const friends: Profile['friends'] = {}
  for (const [code, t] of Object.entries((r.friends ?? {}) as Record<string, Partial<Tie> | null>)) if (CODE.test(code) && t) friends[code] = { won: whole(t.won, 1e6), lost: whole(t.lost, 1e6), gave: whole(t.gave, 1e6) }
  const best = Array.isArray(r.best) ? r.best : []
  return {
    code: r.code, who: r.who, name: r.name, ...(typeof r.login === 'string' && LOGIN.test(r.login) ? { login: r.login } : {}), car: CAR_KEYS.includes(r.car as CarKey) ? (r.car as CarKey) : 'cityCoupe',
    best: ROUTES.map((route, i) => whole(best[i], route.length)), seen: whole(r.seen, 1e6),
    friends, asks: codes(r.asks, MAX_ASKS), sent: codes(r.sent, MAX_ASKS), no: codes(r.no, MAX_BLOCKED), gifts: whole(r.gifts, MAX_GIFTS),
  }
}

/**
 * Do'stlar daftari. Odam haqida faqat o'yin uchun keraklisi turadi: tayyor so'zdan tuzilgan ism, tasodifiy kod, mashinasi va rekordlari.
 * Kodning birinchi harfi bo'yicha 28 ta faylga bo'lingan: bitta o'zgarish hammasini qayta yozdirmaydi.
 */
export class Friends {
  private readonly all = new Map<string, Profile>()
  private readonly byKey = new Map<string, string>()
  private readonly dirty = new Set<string>()

  constructor(private readonly dir: string, private readonly now: () => number) {
    mkdirSync(dir, { recursive: true })
    for (const f of readdirSync(dir)) {
      if (!/^friends-[0-9A-Z]\.json$/.test(f)) continue
      try {
        const raw: unknown = JSON.parse(readFileSync(join(dir, f), 'utf8'))
        for (const one of Array.isArray(raw) ? raw : []) {
          const p = restore(one)
          if (p) { this.all.set(p.code, p); this.byKey.set(p.who, p.code) }
        }
      } catch (e) {
        // Buzuq fayl chetga olinadi: keyingi yozish uning ustidan tushmasin.
        console.error(`doʻstlar fayli oʻqilmadi (${f}):`, e)
        renameSync(join(dir, f), join(dir, `${f}.bad`))
      }
    }
    this.sweep()
  }

  private get today(): number {
    return dayOf(this.now())
  }

  get size(): number {
    return this.all.size
  }

  private touch(...list: (Profile | undefined)[]): void {
    for (const p of list) if (p) this.dirty.add(p.code[0])
  }

  /** Kalit bo'yicha yozuv; yo'q bo'lsa — yangisi. Kod kalitdan chiqadi, lekin koddan kalitni bilib bo'lmaydi. */
  enter(key: string, name: WordName): Profile {
    const who = trace(key)
    let p = this.all.get(this.byKey.get(who) ?? '')
    if (!p) {
      let code = ''
      for (let salt = 0; !code || this.all.has(code); salt++) {
        const bytes = createHash('sha256').update(`kod:${who}:${salt}`).digest()
        code = Array.from({ length: FRIEND_CODE_LENGTH }, (_, i) => CODE_LETTERS[bytes.readUInt16BE(i * 2) % CODE_LETTERS.length]).join('')
      }
      p = { code, who, name, car: 'cityCoupe', best: ROUTES.map(() => 0), seen: this.today, friends: {}, asks: [], sent: [], no: [], gifts: 0 }
      this.all.set(code, p)
      this.byKey.set(who, code)
    }
    Object.assign(p, { name, seen: this.today })
    this.touch(p)
    return p
  }

  /** Tayyor ism boshqa birovnikimi. */
  taken(name: WordName, me: Profile | null): boolean {
    for (const p of this.all.values()) if (p !== me && String(p.name) === String(name)) return true
    return false
  }

  /** Akkaunt logini shu yozuvga o'tadi, boshqasida turgan bo'lsa — olinadi. O'zgarganlar qaytariladi. */
  sign(me: Profile, login: string): Profile[] {
    const changed = [...this.all.values()].filter((p) => (p === me) !== (p.login?.toLowerCase() === login.toLowerCase()))
    for (const p of changed) if (p === me) p.login = login; else delete p.login
    this.touch(...changed)
    return changed
  }

  get(code: string): Profile | undefined {
    return this.all.get(code)
  }

  update(p: Profile, what: Partial<Pick<Profile, 'name' | 'car' | 'best'>>): void {
    Object.assign(p, what, { seen: this.today })
    this.touch(p)
  }

  ago(p: Profile): number {
    return Math.max(0, this.today - p.seen)
  }

  /** Taklif. Ikki tomon bir-birini taklif qilgan bo'lsa, darrov do'st bo'lishadi. */
  ask(me: Profile, code: string): Refusal | 'friend' | 'asked' {
    const to = this.all.get(code)
    if (!to) return 'no-pal'
    if (to === me) return 'self'
    if (me.friends[code]) return 'friend'
    if (me.asks.includes(code)) return this.answer(me, code, true) ?? 'friend'
    if (Object.keys(me.friends).length >= MAX_FRIENDS) return 'many'
    if (me.sent.includes(code)) return 'asked'
    if (me.sent.length >= MAX_ASKS) return 'many'
    me.no = without(me.no, code)
    me.sent.push(code)
    // Rad etgan yoki ro'yxati to'lgan odamga ko'rinmaydi; taklif qilgan esa buni bilmaydi.
    if (!to.no.includes(me.code) && to.asks.length < MAX_ASKS) to.asks.push(me.code)
    this.touch(me, to)
    return 'asked'
  }

  answer(me: Profile, code: string, yes: boolean): Refusal | null {
    if (!me.asks.includes(code)) return 'no-pal'
    const from = this.all.get(code)
    if (yes && from && [me, from].some((p) => Object.keys(p.friends).length >= MAX_FRIENDS)) return 'many'
    me.asks = without(me.asks, code)
    if (yes && from) {
      me.friends[code] = { won: 0, lost: 0, gave: 0 }
      from.friends[me.code] = { won: 0, lost: 0, gave: 0 }
      for (const [a, b] of [[me, from], [from, me]]) { a.sent = without(a.sent, b.code); a.asks = without(a.asks, b.code); a.no = without(a.no, b.code) }
    } else if (!yes) me.no = [...without(me.no, code), code].slice(-MAX_BLOCKED)
    this.touch(me, from)
    return null
  }

  /** Do'stlikdan chiqarish yoki yuborilgan so'rovni qaytarib olish. */
  part(me: Profile, code: string): void {
    const other = this.all.get(code)
    for (const [a, c] of [[me, code], [other, me.code]] as const) {
      if (!a) continue
      delete a.friends[c]
      a.sent = without(a.sent, c)
      a.asks = without(a.asks, c)
    }
    this.touch(me, other)
  }

  /** Kuniga har do'stga bitta sovg'a. */
  gift(me: Profile, code: string): boolean {
    const tie = me.friends[code]
    const to = this.all.get(code)
    if (!tie || !to || tie.gave === this.today) return false
    tie.gave = this.today
    to.gifts = Math.min(MAX_GIFTS, to.gifts + 1)
    this.touch(me, to)
    return true
  }

  gave(me: Profile, code: string): boolean {
    return me.friends[code]?.gave === this.today
  }

  takeGifts(me: Profile): number {
    const { gifts } = me
    me.gifts = 0
    if (gifts) this.touch(me)
    return gifts
  }

  /** Birga yurilgan poyga: `order` — kodlar, birinchisi g'olib. Faqat do'stlar o'rtasida hisoblanadi. */
  raced(order: string[]): void {
    order.forEach((a, i) => order.slice(i + 1).forEach((b) => {
      const [winner, loser] = [this.all.get(a), this.all.get(b)]
      if (!winner?.friends[b] || !loser?.friends[a]) return
      winner.friends[b].won++
      loser.friends[a].lost++
      this.touch(winner, loser)
    }))
  }

  forget(me: Profile): void {
    for (const code of [...Object.keys(me.friends), ...me.sent, ...me.asks]) this.part(me, code)
    this.all.delete(me.code)
    this.byKey.delete(me.who)
    this.touch(me)
  }

  /** O'zgargan fayllarni yozadi. */
  flush(): void {
    for (const letter of this.dirty) {
      const file = join(this.dir, `friends-${letter}.json`)
      const list = [...this.all.values()].filter((p) => p.code[0] === letter)
      try {
        if (list.length) put(file, JSON.stringify(list))
        else remove(file)
        this.dirty.delete(letter)
      } catch (e) {
        console.error('doʻstlar yozilmadi:', e)
      }
    }
  }

  /** Uzoq kirmaganlar o'chiriladi, ro'yxatlardagi izi ham. */
  sweep(): void {
    for (const p of [...this.all.values()]) if (this.ago(p) > FORGET_DAYS) this.forget(p)
  }
}
