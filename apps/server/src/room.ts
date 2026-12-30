import { CAR_KEYS, CARS, FACTORY, NO_UPGRADES, type CarKey, type MapId } from '@sr/content'
import { MAX_PLAYERS, packFrames, type Frame, type Name, type NetCourse, type Result, type Ride, type RoomView, type Row, type ServerMessage, type WordName } from '@sr/net'
import { decodeReplay, DT, generateTrack, placeRockets, ROCKET_S, WEB_REST_S, WEB_S, WEB_TICKS, webTicks } from '@sr/sim'
import { BotDriver, PACES } from './bot.ts'
import { belongs, pickCourse } from './course.ts'
import type { Judge } from './judge.ts'

/** "Boshlandi" xabaridan startgacha: yo'l quriladi va 3-2-1 sanaladi. */
export const LEAD_MS = 6500
/** Tez poygada ikkinchi odam kelgach yana shuncha kutiladi. */
export const GATHER_MS = 10_000
/** Keyingi tez poygagacha tanaffus: natijani ko'rib olish uchun. */
export const REST_MS = 20_000
/** Birinchi bo'lib marraga yetilgach, qolganlarga beriladigan vaqt. */
export const TAIL_MS = 45_000
/** Aloqasi uzilgan o'yinchining joyi shuncha saqlanadi. */
export const GRACE_MS = 20_000
/** Yurish vaqti server soatidan shundan ortiq qolib ketolmaydi: o'yinni sekinlatib vaqt yutib bo'lmasin. */
const SLACK_MS = 4000
/** Kompyuter bilan to'ldirilganda poygadagi mashinalar soni. */
const FILL = 4

export interface Player {
  readonly id: number
  /** Tayyor so'zlardan tuzilgan ism: notanishlar shuni ko'radi. */
  name: WordName
  /** Akkaunt logini: do'stlar va xonadoshlar ko'radi. */
  login: string | null
  ride: Ride
  room: Room | null
  slot: number
  /** Do'stlar bo'limini yoqqan. */
  readonly pal: boolean
  /** Ulanish uzilgan payt; null — ulangan. */
  lostAt: number | null
  send(m: ServerMessage): void
  raw(bytes: Uint8Array): void
}

export interface Env {
  now(): number
  random(n: number): number
  judge: Judge
  /** Hozir yana nechta kompyuter haydovchi qo'shsa bo'ladi. */
  spareBots(): number
  /** Poyga tugadi: odamlar, birinchisi — g'olib. Chiqib ketgan va tekshiruvdan o'tmaganlar kirmaydi. */
  ended?(order: number[]): void
  /** Kimdir xonaga kirdi, chiqdi yoki poyga boshlandi: do'stlarining ro'yxati yangilanadi. */
  moved?(p: Player): void
  /** Sinov uchun qisqa yo'l, metr. */
  length?: number
}

interface Racer {
  id: number
  slot: number
  name: Name
  ride: Ride
  bot: BotDriver | null
  frame: Frame | null
  fresh: boolean
  result: Result
  metres: number
  ms: number
  /** Poyga davomida aloqasi uzilgan: vaqti uning yozuvidan olinadi. */
  lost: boolean
  /** Otgan raketalari va unga tekkan to'rlar soni. */
  fired: number
  webs: number
  /** Shu paytgacha (server soati) unga boshqa raketa tegmaydi. */
  safeTill: number
  /** Kompyuter o'tib ketgan raketalar va keyingi otishi. */
  passed: number
  shootAt: number
}

/** Kompyuter haydovchi yo'ldagi raketalarning shuncha foizini oladi. */
const BOT_GRABS = 45

/** Kompyuter raqiblarning mashinasi: narxi birinchi o'yinchinikiga yaqin, lekin har biri boshqa. */
const BY_PRICE = [...CAR_KEYS].sort((a, b) => CARS[a].price - CARS[b].price)
function near(car: CarKey, i: number): CarKey {
  const at = Math.min(BY_PRICE.length - 3, Math.max(2, BY_PRICE.indexOf(car)))
  return BY_PRICE[at + [1, -1, 2][i % 3]]
}

/** Marraga yetganlar vaqti bo'yicha, qolganlar masofasi bo'yicha. */
export function rank(rows: Row[]): Row[] {
  const order = (r: Row) => (r.result === 'finished' ? 0 : r.result === 'out' ? 2 : 1)
  return rows.sort((a, b) => order(a) - order(b) || (a.result === 'finished' ? a.ms - b.ms : b.metres - a.metres || a.ms - b.ms))
}

export class Room {
  readonly members: Player[] = []
  racers: Racer[] | null = null
  private course!: NetCourse
  /** Poyga boshlangan payt (server soati). */
  private at = 0
  private deadline = 0
  private checking = 0
  private tableAt = 0
  /** Tez poygada: shu paytda boshlanadi. */
  private startAt: number | null = null
  private map: MapId | 'any' = 'any'
  private bots = true
  /** Poyga yo'lidagi raketalar joyi, metr; har joyda ikki qatorda bittadan. */
  private rockets: number[] = []

  constructor(readonly code: string, readonly open: boolean, private readonly env: Env) {}

  get free(): boolean {
    return this.members.length < MAX_PLAYERS
  }

  get waiting(): boolean {
    return this.racers === null
  }

  get botCount(): number {
    return this.racers?.filter((r) => r.bot).length ?? 0
  }

  /** Notanishlar poygasida login ko'rsatilmaydi. */
  private nameOf(p: Player): Name {
    return (!this.open && p.login) || p.name
  }

  add(p: Player): void {
    p.slot = [0, 1, 2, 3, 4, 5].find((s) => !this.members.some((m) => m.slot === s))!
    p.room = this
    this.members.push(p)
    this.gather(GATHER_MS)
    this.tell()
    this.stir()
  }

  remove(p: Player): void {
    const i = this.members.indexOf(p)
    if (i < 0) return
    this.members.splice(i, 1)
    p.room = null
    const racer = this.racers?.find((r) => r.id === p.id)
    if (racer?.result === 'racing') this.settle(racer, 'left')
    this.gather(GATHER_MS)
    this.tell()
    this.env.moved?.(p)
    this.stir()
  }

  lost(p: Player): void {
    const racer = this.racers?.find((r) => r.id === p.id)
    if (racer) racer.lost = true
    this.tell()
  }

  /** Aloqa tiklandi: poyga davom etayotgan bo'lsa, o'yinchi o'z yurishini hech narsa bo'lmagandek davom ettiradi. */
  back(p: Player): void {
    this.tell()
    if (this.racers) p.send({ t: 'table', rows: this.rows(), final: false })
  }

  setup(p: Player, map: MapId | 'any', bots: boolean): void {
    if (this.open || p !== this.members[0] || !this.waiting) return
    Object.assign(this, { map, bots })
    this.tell()
  }

  say(p: Player, n: number): void {
    this.shout({ t: 'said', id: p.id, n })
  }

  /** Xonada — egasi; tez poygada — yolg'iz kutayotgan odam (kompyuterlar bilan). */
  start(p: Player): void {
    if (!this.waiting || (this.open ? this.members.length > 1 : p !== this.members[0])) return
    if (this.members.length < 2 && !this.open && !this.bots) return
    this.begin(this.open || this.bots)
  }

  /** Tez poyga vaqti: ikki kishi bo'lsa sanoq boshlanadi, yolg'iz qolinsa to'xtaydi. */
  private gather(ms: number): void {
    if (!this.open || !this.waiting) return
    if (this.members.length < 2) this.startAt = null
    else if (this.startAt === null) this.startAt = this.env.now() + ms
    else if (!this.free) this.startAt = Math.min(this.startAt, this.env.now() + 3000)
  }

  private begin(fill: boolean): void {
    const { env } = this
    const course = pickCourse(env.random, this.map, env.length)
    this.course = course
    this.rockets = [...new Set(placeRockets(generateTrack(course.seed, course.length, course.hard, course.map)).map((r) => r.x))]
    this.startAt = null
    this.at = env.now() + LEAD_MS
    this.deadline = this.at + (course.length / 2500) * 270_000
    const racers: Racer[] = this.members.map((p) => ({ id: p.id, slot: p.slot, name: this.nameOf(p), ride: p.ride, ...BLANK }))
    const count = fill ? Math.min(FILL - racers.length, env.spareBots()) : 0
    for (let i = 0; i < count; i++) {
      const its: Ride = { car: near(racers[0].ride.car, i), levels: [...NO_UPGRADES], style: { ...FACTORY } }
      const slot = [0, 1, 2, 3, 4, 5].find((s) => !racers.some((r) => r.slot === s))!
      racers.push({ id: -1 - slot, slot, name: [0, 0, 10], ride: its, ...BLANK, bot: new BotDriver(course, its, PACES[i % PACES.length]) })
    }
    this.racers = racers
    this.tell()
    this.stir()
    this.shout({ t: 'go', at: this.at, course, cars: racers.map(({ id, slot, name, ride: r, bot }) => ({ id, slot, name, bot: bot !== null, ...r })) })
  }

  frame(p: Player, f: Frame): void {
    const racer = this.racers?.find((r) => r.id === p.id)
    if (racer?.result !== 'racing') return
    // Vaqtdan oldinda yoki orqaga qaytgan holat qabul qilinmaydi.
    if (f.tick * DT * 1000 > this.env.now() - this.at + 500 || (racer.frame && f.tick <= racer.frame.tick) || f.v[0] > this.course.length + 300) return
    racer.frame = f
    racer.fresh = true
    racer.metres = Math.min(f.metres, this.course.length)
    racer.ms = f.tick * DT * 1000
  }

  fire(p: Player, to: number): void {
    const from = this.racers?.find((r) => r.id === p.id)
    if (from) this.launch(from, to)
  }

  /** Raketa uchadi: otgan odam uni yo'lda olgan bo'lishi, nishon esa hali yo'lda va himoyasiz bo'lishi kerak. */
  private launch(from: Racer, to: number): void {
    const now = this.env.now()
    const target = this.racers?.find((r) => r.id === to)
    if (!target || target === from || from.result !== 'racing' || target.result !== 'racing' || now < this.at || now < target.safeTill) return
    if (from.fired >= this.rockets.filter((x) => x <= from.metres + 30).length) return
    from.fired++
    target.webs++
    target.safeTill = now + (ROCKET_S + WEB_S + WEB_REST_S) * 1000
    const tick = Math.ceil((now - this.at) / 1000 / DT + ROCKET_S / DT)
    if (target.bot) target.bot.web = tick
    this.shout({ t: 'web', from: from.id, to: target.id, tick })
  }

  /** Kompyuter haydovchi ham raketa oladi va bir ozdan keyin tasodifiy raqibga otadi. */
  private aim(r: Racer, now: number): void {
    const { random } = this.env
    const seen = this.rockets.filter((x) => x <= r.metres).length
    if (seen > r.passed) {
      r.passed = seen
      if (!r.shootAt && random(100) < BOT_GRABS) r.shootAt = now + 1500 + random(5000)
    }
    if (!r.shootAt || now < r.shootAt) return
    r.shootAt = 0
    const list = this.racers!.filter((o) => o !== r && o.result === 'racing' && now >= o.safeTill)
    if (list.length) this.launch(r, list[random(list.length)].id)
  }

  /** O'yinchi yurishini tugatdi va tugmalar yozuvini yubordi. */
  done(p: Player, code: string): void {
    const racer = this.racers?.find((r) => r.id === p.id)
    if (racer?.result !== 'racing') return
    const read = decodeReplay(code)
    const elapsed = this.env.now() - this.at
    const ms = (read?.replay.ticks ?? 0) * DT * 1000
    if (!read || !belongs(read.replay, this.course, racer.ride) || ms > elapsed + 500 || webTicks(read.replay) > racer.webs * WEB_TICKS) return this.settle(racer, 'out')
    racer.metres = read.metres
    racer.ms = racer.lost ? ms : Math.max(ms, elapsed - SLACK_MS)
    const won = read.metres >= this.course.length
    const ended = racer.frame?.state
    this.settle(racer, won ? 'finished' : ended === 'empty' ? 'empty' : 'crashed')
    // Notanishlar bilan poygada marraga yetgan yurish qayta haydab tekshiriladi.
    if (!won || !this.open || this.env.judge.waiting > 8) return
    const { racers } = this
    this.checking++
    void this.env.judge.check(code).then((v) => {
      this.checking--
      if (v.ok || this.racers !== racers) return
      Object.assign(racer, { result: 'out', metres: 0 })
      this.table()
    })
  }

  private settle(racer: Racer, result: Result): void {
    racer.result = result
    if (result === 'finished') this.deadline = Math.min(this.deadline, this.env.now() + TAIL_MS)
    this.table()
  }

  private rows(): Row[] {
    return rank(this.racers!.map(({ id, slot, name, bot, metres, ms, result }) => ({ id, slot, name, bot: bot !== null, metres: Math.floor(metres), ms: Math.round(ms), result })))
  }

  private table(final = false): void {
    this.tableAt = this.env.now()
    this.shout({ t: 'table', rows: this.rows(), final })
  }

  /** Soniyasiga 20 marta. */
  tick(): void {
    const now = this.env.now()
    for (const p of [...this.members]) if (p.lostAt !== null && now - p.lostAt > GRACE_MS) this.remove(p)
    const { racers } = this
    if (!racers) {
      if (this.startAt !== null && now >= this.startAt) this.begin(false)
      return
    }
    for (const r of racers) {
      if (!r.bot || r.result !== 'racing' || now < this.at) continue
      r.frame = r.bot.drive(now - this.at)
      r.fresh = true
      r.metres = r.frame.metres
      r.ms = r.frame.tick * DT * 1000
      if (r.frame.state !== 'running') this.settle(r, r.frame.state)
      else this.aim(r, now)
    }
    const fresh = racers.filter((r) => r.fresh)
    if (fresh.length) {
      const bytes = packFrames(fresh.map((r) => ({ slot: r.slot, frame: r.frame! })))
      for (const p of this.members) if (racers.some((r) => r.id === p.id)) p.raw(bytes)
      for (const r of fresh) r.fresh = false
    }
    // Odamlar tugatgan bo'lsa, kompyuterlarning marrasi kutilmaydi: to'xtab qolganlardan o'tib olsa bas, o'rinlar endi o'zgarmaydi.
    const stopped = Math.max(-1, ...racers.filter((r) => !r.bot && r.result !== 'racing' && r.result !== 'finished').map((r) => r.metres))
    const decided = racers.every((r) => r.result !== 'racing' || (r.bot && r.metres > stopped && !racers.some((o) => !o.bot && o.result === 'racing')))
    if (decided || now > this.deadline || !this.members.some((m) => racers.some((r) => r.id === m.id))) {
      if (this.checking && now < this.deadline + 6000) return
      this.end()
    } else if (now - this.tableAt > 1000 && racers.some((r) => r.result !== 'racing')) this.table()
  }

  private end(): void {
    const racers = this.racers!
    for (const r of racers) {
      if (r.result === 'racing' && !r.bot) r.result = r.metres > 0 ? 'empty' : 'left'
      r.bot?.free()
    }
    this.table(true)
    this.env.ended?.(this.rows().filter((r) => !r.bot && r.result !== 'left' && r.result !== 'out').map((r) => r.id))
    // Tez poygada qimirlamagan odam joyni band qilib turmaydi.
    const idle = this.open ? this.members.filter((m) => racers.some((r) => r.id === m.id && r.metres < 5)) : []
    this.racers = null
    for (const p of idle) { this.remove(p); p.send({ t: 'left' }) }
    this.gather(REST_MS)
    this.tell()
    this.stir()
  }

  /** Xonadagilarning holati o'zgardi. */
  private stir(): void {
    for (const p of this.members) this.env.moved?.(p)
  }

  /** Xona yopilyapti: kompyuter haydovchilarning xotirasi bo'shatiladi. */
  close(): void {
    for (const r of this.racers ?? []) r.bot?.free()
    this.racers = null
  }

  view(): RoomView {
    return {
      code: this.code, open: this.open, racing: !this.waiting, map: this.map, bots: this.bots,
      startsIn: this.startAt === null ? null : Math.max(0, this.startAt - this.env.now()),
      members: this.members.map((p, i) => ({ id: p.id, slot: p.slot, name: this.nameOf(p), bot: false, car: p.ride.car, host: i === 0, away: p.lostAt !== null, racing: this.racers?.some((r) => r.id === p.id) ?? false, pal: p.pal })),
    }
  }

  tell(): void {
    this.shout({ t: 'room', room: this.view() })
  }

  private shout(m: ServerMessage): void {
    for (const p of this.members) p.send(m)
  }
}

const BLANK = { bot: null, frame: null, fresh: false, result: 'racing' as Result, metres: 0, ms: 0, lost: false, fired: 0, webs: 0, safeTill: 0, passed: 0, shootAt: 0 }
