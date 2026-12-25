import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { dayOf } from '@sr/content'
import { ENTRY, LOGIN, MAX_ENTRIES, MAX_ENTRY, type AccountView, type ApiReply, type Entries } from '@sr/net'

/** Shuncha kun kirilmagan akkaunt o'chiriladi. */
export const KEEP_DAYS = 730
const MAX_DEVICES = 12
const MAX_MARKS = 30
const MAX_ACCOUNTS = 200_000
/** Shuncha oxirgi o'chirilgan akkauntning raqami eslab qolinadi. */
const MAX_ERASED = 50_000
const MINUTE = 60_000
/** Shu vaqt ichida ruxsat berilgan urinishlar: [soni, oyna]. Maktabda butun sinf bitta manzilda o'tiradi, shuning uchun manzilniki keng. */
const LIMITS = { join: [60, 60 * MINUTE], enter: [120, 10 * MINUTE], login: [10, 15 * MINUTE], ask: [1200, MINUTE] } as const

interface Account {
  id: string
  login: string
  salt: string
  /** Qurilmadan tiklangan akkaunt: parolning izi emas, sha256(iz + pre) yopilgan. */
  pre?: string
  /** scrypt(iz): faylni o'qigan odam ham parolni bilolmaydi va iz bilan kira olmaydi. */
  lock: string
  rev: number
  /** Shu nusxaning belgisi: akkaunt unutilib, qayta ochilsa, yangisi bo'ladi. */
  line?: string
  /** Qurilma kalitlarining izi. */
  devices: string[]
  /** Oxirgi kirilgan kun; soati saqlanmaydi. */
  seen: number
  marks: string[]
  data: Entries
}
/** Xotirada faqat ro'yxat turadi, yozuvlar fayldan o'qiladi. */
interface Entry { id: string; login: string; seen: number; devices: string[] }

const ID = /^[0-9a-f]{16}$/
const HEX = /^[0-9a-f]{64}$/
const trace = (key: string) => createHash('sha256').update(`qurilma:${key}`).digest('hex')
const lockOf = (proof: string, salt: string) => new Promise<string>((ok, no) => scrypt(proof, salt, 32, { N: 16384, r: 8, p: 1 }, (e, key) => (e ? no(e) : ok(key.toString('hex')))))
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
/** Parol to'g'rimi. Akkaunt yo'q bo'lsa ham bir xil vaqt ketadi: loginlarni terib bilib bo'lmaydi. */
const right = async (proof: string, a: Account | null) => same(await lockOf(a?.pre ? createHash('sha256').update(proof + a.pre).digest('hex') : proof, a?.salt ?? 'yoʻq'), a?.lock ?? '')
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
  private readonly erased: Set<string>
  private readonly byId = new Map<string, Entry>()
  private readonly byLogin = new Map<string, Entry>()
  private readonly tries = new Map<string, { n: number; until: number }>()
  /** Yozilayotgan akkaunt: ikki so'rov bir vaqtda kelsa, navbat bilan bajariladi. */
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly data: string, private readonly now: () => number) {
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
    const file = join(this.data, 'erased.json')
    writeFileSync(`${file}.tmp`, JSON.stringify([...this.erased]))
    renameSync(`${file}.tmp`, file)
  }

  private load(id: string): Account | null {
    try {
      const a = JSON.parse(readFileSync(this.path(id), 'utf8')) as Account
      if (a.id === id && LOGIN.test(a.login) && HEX.test(a.lock) && isText(a.salt) && Number.isInteger(a.rev) && Array.isArray(a.devices) && a.data && typeof a.data === 'object') return a
      throw new Error('yozuv toʻliq emas')
    } catch (e) {
      console.error(`akkaunt fayli oʻqilmadi (${id}):`, e)
      try { renameSync(this.path(id), `${this.path(id)}.bad`) } catch { /* fayl yo'q */ }
      return null
    }
  }

  private index(a: Account): void {
    const e = { id: a.id, login: a.login, seen: a.seen, devices: a.devices }
    this.byId.set(a.id, e)
    this.byLogin.set(a.login.toLowerCase(), e)
  }

  /** Avval yoniga yoziladi, keyin almashtiriladi: tok o'chsa ham eski yozuv butun qoladi. */
  private keep(a: Account): void {
    a.seen = dayOf(this.now())
    writeFileSync(`${this.path(a.id)}.tmp`, JSON.stringify(a))
    renameSync(`${this.path(a.id)}.tmp`, this.path(a.id))
    this.index(a)
  }

  private drop(e: Entry): void {
    rmSync(this.path(e.id), { force: true })
    this.byId.delete(e.id)
    this.byLogin.delete(e.login.toLowerCase())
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
    return { id: a.id, login: a.login, rev: a.rev, data: a.data, marks: a.marks ?? [], line: a.line }
  }

  private async open(id: string, login: string, key: string, data: Entries, mark: string, more: Pick<Account, 'pre' | 'marks'> = { marks: [] }): Promise<ApiReply> {
    const salt = randomBytes(16).toString('hex')
    const a: Account = { id, login, salt, lock: await lockOf(key, salt), rev: 1, line: randomBytes(8).toString('hex'), devices: [mark], seen: 0, data, ...more }
    this.keep(a)
    return { ok: true, rev: 1, line: a.line }
  }

  /** `device` — so'rov bilan kelgan qurilma kaliti; javobda yangisi qaytsa, qurilmaga beriladi. */
  handle(raw: unknown, ip: string, device: string): Promise<ApiReply> {
    const next = this.queue.then(() => this.answer(raw, ip, device))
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
      if (!(await right(m.proof, a)) || !a) return no('wrong')
      this.tries.delete(`login:${login}`)
      link(a)
      this.keep(a)
      return { ok: true, account: this.view(a), ...given }
    }

    // Qolgan amallar faqat shu qurilmaga bog'langan akkauntga.
    const e = isText(m.id) ? this.byId.get(m.id) : undefined
    const a = e?.devices.includes(mark) ? this.load(e.id) : null
    if (!a) return no('stranger')
    if (m.do === 'save') {
      const data = entries(m.data)
      if (!data || !Number.isInteger(m.rev)) return no('bad')
      if (m.rev !== a.rev) return { ok: false, why: 'conflict', account: this.view(a) }
      if (!Object.keys(data).length) {
        if (a.seen !== dayOf(this.now())) this.keep(a)
        return { ok: true, rev: a.rev }
      }
      const all = { ...a.data, ...data }
      if (size(all) > MAX_ENTRIES) return no('bad')
      a.data = all
      a.rev++
      if (isText(m.mark) && ID.test(m.mark)) a.marks = [...(a.marks ?? []), m.mark].slice(-MAX_MARKS)
      this.keep(a)
      return { ok: true, rev: a.rev }
    }
    if (m.do === 'leave') {
      a.devices = a.devices.filter((d) => d !== mark)
      this.keep(a)
      return { ok: true }
    }
    if (m.do === 'pass' || m.do === 'erase') {
      const old = m.do === 'pass' ? m.old : m.proof
      if (!isText(old) || !HEX.test(old) || (m.do === 'pass' && (!isText(m.proof) || !HEX.test(m.proof)))) return no('bad')
      if (!this.allowed('login', a.login.toLowerCase())) return no('busy')
      if (!(await right(old, a))) return no('wrong')
      this.tries.delete(`login:${a.login.toLowerCase()}`)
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

  /** Eski urinishlar va ikki yil kirilmagan akkauntlar tozalanadi. */
  sweep(): void {
    const now = this.now()
    for (const [k, t] of this.tries) if (t.until < now) this.tries.delete(k)
    const today = dayOf(now)
    for (const e of [...this.byId.values()]) if (e.seen > 0 && today - e.seen > KEEP_DAYS) this.drop(e)
  }
}
