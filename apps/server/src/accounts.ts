import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { boughtAt, dayOf, seasonAt, SOUM } from '@sr/content'
import { cleanFriendCode, CODE_LETTERS, ENTRY, LOGIN, MAX_ENTRIES, MAX_ENTRY, MINT_MAX, PREMIUM_CODE_LENGTH, type AccountView, type ApiReply, type Entries, type Perks } from '@sr/net'
import { put, remove } from './disk.ts'
import type { Google } from './google.ts'
import { MASTER, MASTER_MIN, plain, sealOf, type Seal } from './seal.ts'

/** Shuncha kun kirilmagan akkaunt o'chiriladi. */
export const KEEP_DAYS = 730
const MAX_DEVICES = 12
const MAX_MARKS = 30
const MAX_ACCOUNTS = 200_000
/** Shuncha oxirgi o'chirilgan akkauntning raqami eslab qolinadi. */
const MAX_ERASED = 50_000
/** Hali ishlatilmagan Premium kodlari ko'pi bilan. */
const MAX_CODES = 5000
const MINUTE = 60_000
/** Boshqa qurilmada ochish kodi shuncha vaqt yaraydi. */
const CODE_MS = 10 * MINUTE
/** Onlayn belgisi shuncha vaqt yaraydi: o'yin uni olgan zahoti ishlatadi. */
const TICKET_MS = 2 * MINUTE
/** Shu vaqt ichida ruxsat berilgan urinishlar: [soni, oyna]. Maktabda butun sinf bitta manzilda o'tiradi, shuning uchun manzilniki keng. */
const LIMITS = { join: [60, 60 * MINUTE], enter: [120, 10 * MINUTE], login: [24, 15 * MINUTE], redeem: [10, 15 * MINUTE], ask: [1200, MINUTE] } as const

interface Account {
  id: string
  login: string
  salt: string
  /** Qurilmadan tiklangan akkaunt: parolning izi emas, sha256(iz + pre) yopilgan. */
  pre?: string
  /** Google hisobining izi (google.ts). */
  google?: string
  /** scrypt(iz): faylni o'qigan odam ham parolni bilolmaydi va iz bilan kira olmaydi. Bo'sh — parol yo'q, faqat Google bilan kiriladi. */
  lock: string
  rev: number
  /** Shu nusxaning belgisi: akkaunt unutilib, qayta ochilsa, yangisi bo'ladi. */
  line?: string
  /** Qurilma kalitlarining izi. */
  devices: string[]
  /** Oxirgi kirilgan kun; soati saqlanmaydi. */
  seen: number
  marks: string[]
  /** Premium olingan mavsumlar. */
  pass?: number[]
  /** Pulga olingan mashinalar. */
  cars?: string[]
  data: Entries
}
/** Sotiladigan kodlar (premium.json): kodning o'zi emas, izi turadi. `cars` — mashina kodlari: iz → mashina. */
interface Codes { open: string[]; cars?: Record<string, string>; used: number; made: number }
/** Xotirada faqat ro'yxat turadi, yozuvlar fayldan o'qiladi. */
interface Entry { id: string; login: string; seen: number; devices: string[]; google?: string }

const ID = /^[0-9a-f]{16}$/
const HEX = /^[0-9a-f]{64}$/
const trace = (key: string) => createHash('sha256').update(`qurilma:${key}`).digest('hex')
const lockOf = (proof: string, salt: string) => new Promise<string>((ok, no) => scrypt(proof, salt, 32, { N: 16384, r: 8, p: 1 }, (e, key) => (e ? no(e) : ok(key.toString('hex')))))
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const right = async (proof: string, a: Account) => same(await lockOf(a.pre ? createHash('sha256').update(proof + a.pre).digest('hex') : proof, a.salt), a.lock)
/** Odam kodni chiziqchali, bo'shliqli yoki kichik harfda yozishi mumkin. */
const codeTrace = (code: string) => createHash('sha256').update(`premium:${plain(code)}`).digest('hex')
const isText = (v: unknown): v is string => typeof v === 'string'

/** So'rovdagi yozuvlar: begona kalit yoki juda katta matn butun so'rovni rad etadi. */
function entries(v: unknown): Entries | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const list = Object.entries(v)
  if (list.length > 40 || list.some(([k, x]) => !ENTRY.test(k) || !isText(x) || x.length > MAX_ENTRY)) return null
  if (isText((v as Entries).save)) try { if (typeof JSON.parse((v as Entries).save) !== 'object') return null } catch { return null }
  return Object.fromEntries(list) as Entries
}
const size = (d: Entries) => Object.entries(d).reduce((n, [k, v]) => n + k.length + v.length, 0)

/** Login va parolli akkauntlar. Har biri bitta faylda: bittasi buzilsa, qolganiga tegmaydi. */
export class Accounts {
  private readonly dir: string
  /** Egasi o'chirgan akkauntlar: boshqa qurilmasidagi nusxa ularni qayta ochib yubormaydi. */
  private erased: Set<string>
  private readonly byId = new Map<string, Entry>()
  private readonly byLogin = new Map<string, Entry>()
  private readonly byGoogle = new Map<string, Entry>()
  private readonly tries = new Map<string, { n: number; until: number }>()
  /** Boshqa qurilmada ochish kodlari: xotirada turadi, bir marta ishlaydi. */
  private readonly codes = new Map<string, { id: string; until: number }>()
  private readonly tickets = new Map<string, { id: string; until: number }>()
  /** Yozilayotgan akkaunt: ikki so'rov bir vaqtda kelsa, navbat bilan bajariladi. */
  private queue: Promise<unknown> = Promise.resolve()

  /** `news` — bazadan kelgan yangi fayllar nomi (vault.ts): har so'rovdan oldin so'raladi. */
  constructor(private readonly data: string, private readonly now: () => number, private readonly news?: () => Promise<string[]>, private readonly google?: Google, private readonly owner = '', private readonly master: Seal = MASTER) {
    this.dir = join(data, 'accounts')
    mkdirSync(this.dir, { recursive: true })
    this.erased = this.loadErased()
    for (const f of readdirSync(this.dir)) {
      if (!/^[0-9a-f]{16}\.json$/.test(f)) continue
      const a = this.load(f.slice(0, 16))
      if (a) this.index(a)
    }
    this.sweep()
  }

  get size(): number {
    return this.byId.size
  }

  /** Belgi kimniki: onlaynda ko'rinadigan login. */
  loginOf(ticket: string): string | null {
    const t = this.tickets.get(ticket)
    return (t && t.until > this.now() && this.byId.get(t.id)?.login) || null
  }

  private codesLeft(): Codes {
    try {
      const v = JSON.parse(readFileSync(join(this.data, 'premium.json'), 'utf8')) as Codes
      if (Array.isArray(v.open) && Number.isInteger(v.made) && Number.isInteger(v.used)) return v
      throw new Error('yozuv toʻliq emas')
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { open: [], used: 0, made: 0 }
      throw e // ustidan yozib yuborilsa, sotilgan kodlar yo'qoladi
    }
  }

  /** Fayldagi bu maydonlarni faqat server yozadi: qurilmadan kelgan yozuvlar (data) ularga tegmaydi. */
  private perks(a: Account): Perks {
    return { ...(a.pass?.length ? { pass: a.pass } : {}), ...(a.cars?.length ? { cars: a.cars } : {}), ...(this.owner && a.login.toLowerCase() === this.owner.toLowerCase() ? { owner: true } : {}) }
  }

  private path(id: string): string {
    return join(this.dir, `${id}.json`)
  }

  private loadErased(): Set<string> {
    try {
      const list: unknown = JSON.parse(readFileSync(join(this.data, 'erased.json'), 'utf8'))
      return new Set(Array.isArray(list) ? list.filter((x): x is string => isText(x) && ID.test(x)) : [])
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') console.error('oʻchirilgan akkauntlar roʻyxati oʻqilmadi:', e)
      return new Set()
    }
  }

  private bury(id: string): void {
    this.erased.add(id)
    for (const old of this.erased) { if (this.erased.size <= MAX_ERASED) break; this.erased.delete(old) }
    put(join(this.data, 'erased.json'), JSON.stringify([...this.erased]))
  }

  private load(id: string): Account | null {
    try {
      const a = JSON.parse(readFileSync(this.path(id), 'utf8')) as Account
      if (a.id === id && LOGIN.test(a.login) && (HEX.test(a.lock) || (a.lock === '' && isText(a.google))) && isText(a.salt) && Number.isInteger(a.rev) && Array.isArray(a.devices) && a.data && typeof a.data === 'object') return a
      throw new Error('yozuv toʻliq emas')
    } catch (e) {
      console.error(`akkaunt fayli oʻqilmadi (${id}):`, e)
      try { renameSync(this.path(id), `${this.path(id)}.bad`) } catch { /* fayl yo'q */ }
      return null
    }
  }

  private index(a: Account): void {
    const old = this.byId.get(a.id)
    if (old?.google && old.google !== a.google) this.byGoogle.delete(old.google)
    const e = { id: a.id, login: a.login, seen: a.seen, devices: a.devices, google: a.google }
    this.byId.set(a.id, e)
    this.byLogin.set(a.login.toLowerCase(), e)
    if (a.google) this.byGoogle.set(a.google, e)
  }

  private keep(a: Account): void {
    a.seen = dayOf(this.now())
    put(this.path(a.id), JSON.stringify(a))
    this.index(a)
  }

  private drop(e: Entry): void {
    remove(this.path(e.id))
    this.unlist(e)
  }

  private unlist(e: Entry): void {
    this.byId.delete(e.id)
    if (this.byLogin.get(e.login.toLowerCase())?.id === e.id) this.byLogin.delete(e.login.toLowerCase())
    if (e.google && this.byGoogle.get(e.google)?.id === e.id) this.byGoogle.delete(e.google)
  }

  /** Papkadagi fayllar yangilangan: ro'yxat ham shunga moslanadi. */
  private renew(names: string[]): void {
    for (const name of names) {
      if (name === 'erased.json') { this.erased = new Set([...this.erased, ...this.loadErased()]); continue }
      const id = /^accounts\/([0-9a-f]{16})\.json$/.exec(name)?.[1]
      if (!id) continue
      const e = this.byId.get(id)
      if (e) this.unlist(e)
      const a = existsSync(this.path(id)) ? this.load(id) : null
      if (a) this.index(a)
    }
  }

  private allowed(kind: keyof typeof LIMITS, who: string): boolean {
    const [max, window] = LIMITS[kind]
    const key = `${kind}:${who}`
    const now = this.now()
    const t = this.tries.get(key)
    if (!t || t.until < now) { this.tries.set(key, { n: 1, until: now + window }); return true }
    return ++t.n <= max
  }

  private view(a: Account): AccountView {
    return { id: a.id, login: a.login, rev: a.rev, data: a.data, marks: a.marks ?? [], line: a.line, ...(a.google ? { google: true } : {}), ...(a.lock ? {} : { bare: true }), ...this.perks(a) }
  }

  private async open(id: string, login: string, key: string, data: Entries, mark: string, more: Pick<Account, 'pre' | 'marks' | 'google'> = { marks: [] }): Promise<ApiReply> {
    const salt = randomBytes(16).toString('hex')
    const a: Account = { id, login, salt, lock: key && (await lockOf(key, salt)), rev: 1, line: randomBytes(8).toString('hex'), devices: [mark], seen: 0, data, ...more }
    this.keep(a)
    return { ok: true, rev: 1, line: a.line }
  }

  /** `device` — so'rov bilan kelgan qurilma kaliti; javobda yangisi qaytsa, qurilmaga beriladi. */
  handle(raw: unknown, ip: string, device: string): Promise<ApiReply> {
    const next = this.queue.then(async () => {
      if (this.news) this.renew(await this.news())
      return this.answer(raw, ip, device)
    })
    this.queue = next.catch(() => {})
    return next
  }

  private async answer(raw: unknown, ip: string, key: string): Promise<ApiReply> {
    const no = (why: ApiReply['why']): ApiReply => ({ ok: false, why })
    if (!raw || typeof raw !== 'object') return no('bad')
    const m = raw as Record<string, unknown>
    if (!this.allowed('ask', ip)) return no('busy')
    const device = HEX.test(key) ? key : randomBytes(32).toString('hex')
    const mark = trace(device)
    const link = (a: Account) => { if (!a.devices.includes(mark)) a.devices = [...a.devices, mark].slice(-MAX_DEVICES) }
    const given = device === key ? {} : { device }

    if (m.do === 'device') {
      if (device !== key) return { ok: true, accounts: [] }
      const list = [...this.byId.values()].filter((e) => e.devices.includes(mark)).flatMap((e) => this.load(e.id) ?? [])
      return { ok: true, accounts: list.map((a) => this.view(a)) }
    }

    if (m.do === 'hello') return { ok: true, ...(this.google ? { google: this.google.id } : {}) }

    if (m.do === 'google') {
      if (!this.google || !isText(m.token) || m.token.length > 4096 || !isText(m.nonce) || !HEX.test(m.nonce)) return no('google')
      if (!this.allowed('enter', ip)) return no('busy')
      const who = await this.google.check(m.token, m.nonce)
      if (!who) return no('google')
      const own = this.byGoogle.get(who)
      const here = isText(m.to) ? this.byId.get(m.to) : undefined
      const a = own ? this.load(own.id) : here?.devices.includes(mark) ? this.load(here.id) : null
      if (a) {
        this.google.spend(m.nonce)
        a.google = who
        link(a)
        this.keep(a)
        return { ok: true, account: this.view(a), ...given }
      }
      if (!m.make) return no('fresh')
      const { id, login, data: sent } = m.make as Record<string, unknown>
      const data = entries(sent)
      if (!isText(login) || !LOGIN.test(login) || !isText(id) || !ID.test(id) || !data || size(data) > MAX_ENTRIES || this.byId.has(id) || this.erased.has(id)) return no('bad')
      if (this.byLogin.has(login.toLowerCase())) return no('taken')
      if (!this.allowed('join', ip) || this.byId.size >= MAX_ACCOUNTS) return no('busy')
      this.google.spend(m.nonce)
      return { ...(await this.open(id, login, '', data, mark, { marks: [], google: who })), ...given }
    }

    if (m.do === 'join') {
      const data = entries(m.data)
      if (!isText(m.login) || !LOGIN.test(m.login) || !isText(m.proof) || !HEX.test(m.proof) || !isText(m.id) || !ID.test(m.id) || !data || size(data) > MAX_ENTRIES) return no('bad')
      if (!this.allowed('join', ip) || this.byId.size >= MAX_ACCOUNTS) return no('busy')
      const old = this.byLogin.get(m.login.toLowerCase())
      if (old) {
        // Javobi yo'lda yo'qolgan o'sha so'rovning o'zi: qayta ochilmaydi, borini qaytaradi.
        const a = old.id === m.id ? this.load(old.id) : null
        if (!a || !(await right(m.proof, a))) return no('taken')
        link(a)
        this.keep(a)
        return { ok: true, rev: a.rev, line: a.line, account: this.view(a), ...given }
      }
      if (this.byId.has(m.id)) return no('bad')
      return { ...(await this.open(m.id, m.login, m.proof, data, mark)), ...given }
    }

    if (m.do === 'back') {
      const data = entries(m.data)
      if (!isText(m.login) || !LOGIN.test(m.login) || !isText(m.lock) || !HEX.test(m.lock) || !isText(m.salt) || !ID.test(m.salt) || !isText(m.id) || !ID.test(m.id) || !data || size(data) > MAX_ENTRIES) return no('bad')
      // Akkaunt joyida: uni faqat parol ochadi.
      if (this.byId.has(m.id) || this.erased.has(m.id)) return no('stranger')
      if (this.byLogin.has(m.login.toLowerCase())) return no('taken')
      if (!this.allowed('join', ip) || this.byId.size >= MAX_ACCOUNTS) return no('busy')
      return { ...(await this.open(m.id, m.login, m.lock, data, mark, { pre: m.salt, marks: isText(m.mark) && ID.test(m.mark) ? [m.mark] : [] })), ...given }
    }

    if (m.do === 'enter') {
      if (!isText(m.login) || !LOGIN.test(m.login) || !isText(m.proof) || !HEX.test(m.proof)) return no('wrong')
      const login = m.login.toLowerCase()
      const e = this.byLogin.get(login)
      // Begona parol terib ko'rsa, egasi o'z qurilmasidan baribir kira oladi.
      if (!e?.devices.includes(mark) && (!this.allowed('enter', ip) || !this.allowed('login', login))) return no('busy')
      const a = e ? this.load(e.id) : null
      if (!a) return no('nobody')
      if (!(await right(m.proof, a))) return no('wrong')
      this.tries.delete(`login:${login}`)
      link(a)
      this.keep(a)
      return { ok: true, account: this.view(a), ...given }
    }

    if (m.do === 'code') {
      if (!isText(m.code) || m.code.length > 24) return no('code')
      if (!this.allowed('enter', ip)) return no('busy')
      const code = cleanFriendCode(m.code)
      const c = this.codes.get(code)
      this.codes.delete(code)
      const a = c && c.until > this.now() ? this.load(c.id) : null
      if (!a) return no('code')
      link(a)
      this.keep(a)
      return { ok: true, account: this.view(a), ...given }
    }

    // Qolgan amallar faqat shu qurilmaga bog'langan akkauntga.
    const e = isText(m.id) ? this.byId.get(m.id) : undefined
    const a = e?.devices.includes(mark) ? this.load(e.id) : null
    if (!a) return no('stranger')
    if (m.do === 'link') {
      this.burn(a.id)
      const code = Array.from({ length: 6 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')
      this.codes.set(code, { id: a.id, until: this.now() + CODE_MS })
      return { ok: true, code, ms: CODE_MS }
    }
    if (m.do === 'ticket') {
      const ticket = randomBytes(16).toString('hex')
      for (const [k, t] of this.tickets) if (t.until <= this.now()) this.tickets.delete(k)
      this.tickets.set(ticket, { id: a.id, until: this.now() + TICKET_MS })
      return { ok: true, ticket }
    }
    if (m.do === 'save') {
      const data = entries(m.data)
      if (!data || !Number.isInteger(m.rev)) return no('bad')
      if (m.rev !== a.rev) return { ok: false, why: 'conflict', account: this.view(a) }
      if (!Object.keys(data).length) {
        if (a.seen !== dayOf(this.now())) this.keep(a)
        return { ok: true, rev: a.rev, perks: this.perks(a) }
      }
      const all = { ...a.data, ...data }
      if (size(all) > MAX_ENTRIES) return no('bad')
      a.data = all
      a.rev++
      if (isText(m.mark) && ID.test(m.mark)) a.marks = [...(a.marks ?? []), m.mark].slice(-MAX_MARKS)
      this.keep(a)
      return { ok: true, rev: a.rev, perks: this.perks(a) }
    }
    if (m.do === 'redeem') {
      if (!isText(m.code) || m.code.length > 40) return no('code')
      if (!this.allowed('redeem', ip) || !this.allowed('redeem', a.id)) return no('busy')
      const codes = this.codesLeft()
      const seal = codeTrace(m.code)
      const car = codes.cars && Object.hasOwn(codes.cars, seal) ? codes.cars[seal] : ''
      if (car) {
        if (a.cars?.includes(car)) return no('taken')
        a.cars = [...(a.cars ?? []), car]
        this.keep(a)
        delete codes.cars![seal]
        codes.used++
        put(join(this.data, 'premium.json'), JSON.stringify(codes))
        return { ok: true, car, perks: this.perks(a) }
      }
      const at = codes.open.indexOf(seal)
      const master = at < 0 && plain(m.code).length >= MASTER_MIN && same(await sealOf(m.code, this.master.salt), this.master.lock)
      if (at < 0 && !master) return no('code')
      const seasons = boughtAt(this.now())
      // Shu oyniki allaqachon bor: kod kuyib ketmaydi, keyingi oyga qoladi.
      if (seasons.every((s) => a.pass?.includes(s))) return no('taken')
      // Avval akkaunt yoziladi: server shu orada to'xtasa, odam pulini yo'qotmaydi.
      a.pass = [...new Set([...(a.pass ?? []).filter((s) => s >= seasonAt(this.now()).id - 24), ...seasons])]
      this.keep(a)
      if (master) return { ok: true, perks: this.perks(a) }
      codes.open.splice(at, 1)
      codes.used++
      put(join(this.data, 'premium.json'), JSON.stringify(codes))
      return { ok: true, perks: this.perks(a) }
    }
    if (m.do === 'mint') {
      if (!this.perks(a).owner) return no('stranger')
      if (!Number.isInteger(m.count) || (m.count as number) < 0 || (m.count as number) > MINT_MAX) return no('bad')
      if (m.car !== undefined && !(isText(m.car) && Object.hasOwn(SOUM, m.car))) return no('bad')
      const codes = this.codesLeft()
      if (codes.open.length + Object.keys(codes.cars ?? {}).length + (m.count as number) > MAX_CODES) return no('busy')
      const fresh = Array.from({ length: m.count as number }, () => Array.from({ length: PREMIUM_CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join(''))
      if (fresh.length) {
        if (m.car) codes.cars = { ...codes.cars, ...Object.fromEntries(fresh.map((c) => [codeTrace(c), m.car as string])) }
        else codes.open.push(...fresh.map(codeTrace))
        codes.made += fresh.length
        put(join(this.data, 'premium.json'), JSON.stringify(codes))
      }
      return { ok: true, codes: fresh.map((c) => c.match(/.{4}/g)!.join('-')), made: codes.made, used: codes.used }
    }
    if (m.do === 'leave') {
      a.devices = a.devices.filter((d) => d !== mark)
      this.keep(a)
      return { ok: true }
    }
    if (m.do === 'pass' || m.do === 'erase') {
      const old = m.do === 'pass' ? m.old : m.proof
      const bare = !a.lock // Google bilan ochilgan, paroli hali yo'q: qurilmaning o'zi tasdiq
      if (!isText(old) || (!bare && !HEX.test(old)) || (m.do === 'pass' && (!isText(m.proof) || !HEX.test(m.proof)))) return no('bad')
      if (!this.allowed('login', a.login.toLowerCase())) return no('busy')
      if (!bare && !(await right(old, a))) return no('wrong')
      this.tries.delete(`login:${a.login.toLowerCase()}`)
      this.burn(a.id)
      if (m.do === 'erase') { this.bury(a.id); this.drop(a); return { ok: true } }
      a.salt = randomBytes(16).toString('hex')
      a.lock = await lockOf(m.proof as string, a.salt)
      delete a.pre
      a.devices = [mark] // parol almashsa, boshqa qurilmalar qaytadan kiradi
      this.keep(a)
      return { ok: true }
    }
    return no('bad')
  }

  private burn(id: string): void {
    for (const [code, c] of this.codes) if (c.id === id) this.codes.delete(code)
  }

  /** Eski urinishlar va ikki yil kirilmagan akkauntlar tozalanadi. */
  sweep(): void {
    const now = this.now()
    for (const [k, t] of this.tries) if (t.until < now) this.tries.delete(k)
    for (const [k, c] of this.codes) if (c.until < now) this.codes.delete(k)
    const today = dayOf(now)
    for (const e of [...this.byId.values()]) if (e.seen > 0 && today - e.seen > KEEP_DAYS) this.drop(e)
  }
}
