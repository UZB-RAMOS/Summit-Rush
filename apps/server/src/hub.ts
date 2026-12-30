import { randomBytes } from 'node:crypto'
import { FACTORY, NO_UPGRADES } from '@sr/content'
import { CODE_LENGTH, CODE_LETTERS, makeName, PROTOCOL, readClient, readFrame, type ClientMessage, type Friend, type FriendState, type Pals, type Refusal, type ServerMessage } from '@sr/net'
import { PHYSICS_VERSION } from '@sr/sim'
import type { Board } from './board.ts'
import { nameOf, type Friends, type Profile } from './friends.ts'
import type { Judge } from './judge.ts'
import { GRACE_MS, Room, type Env, type Player } from './room.ts'

/** Hub ko'radigan ulanish: haqiqiy WebSocket ham, testdagi soxtasi ham. */
export interface Wire {
  text(s: string): void
  bytes(b: Uint8Array): void
  close(): void
}

export interface HubOptions {
  now(): number
  judge: Judge
  board: Board
  friends: Friends
  /** Akkaunt belgisi bo'yicha login (accounts.ts). */
  loginOf?(ticket: string): string | null
  maxBots: number
  length?: number
  /** Kompyuterning uy tarmog'idagi manzili: faqat shu kompyuterning o'zidan ochgan odamga aytiladi. */
  lan?: string
  /** Server turgan joy, masalan "Toshkent, O‘zbekiston": o'yinda ko'rsatiladi. */
  place?: string
  random?(n: number): number
}

/** Bosim cheklagichi: `size` ta birdan, keyin soniyasiga `rate` ta. */
class Bucket {
  private left: number
  private at: number
  constructor(private readonly size: number, private readonly rate: number, now: number) {
    this.left = size
    this.at = now
  }
  take(now: number): boolean {
    this.left = Math.min(this.size, this.left + ((now - this.at) / 1000) * this.rate)
    this.at = now
    if (this.left < 1) return false
    this.left--
    return true
  }
}

class Client implements Player {
  name: Player['name'] = [0, 0, 10]
  login: string | null = null
  ride: Player['ride'] = { car: 'cityCoupe', levels: [...NO_UPGRADES], style: { ...FACTORY } }
  room: Room | null = null
  slot = 0
  lostAt: number | null = null
  wire: Wire | null = null
  submitAt = -Infinity
  /** Do'stlar daftaridagi yozuvi; null — bo'lim yoqilmagan. */
  profile: Profile | null = null
  solo = false
  /** Do'stlar ro'yxati o'zgardi, yaqin daqiqada yuboriladi. */
  stale = false
  /** Kimga qachon chaqiruv yuborgan. */
  readonly called = new Map<string, number>()
  asks: Bucket | null = null
  get pal(): boolean {
    return this.profile !== null
  }
  constructor(readonly id: number, readonly key: string) {}
  send(m: ServerMessage): void {
    this.wire?.text(JSON.stringify(m))
  }
  raw(bytes: Uint8Array): void {
    this.wire?.bytes(bytes)
  }
}

export interface Session {
  /** `local` — shu kompyuterning o'zidan ulangan. */
  text(data: string): void
  bytes(data: Uint8Array): void
  closed(): void
}

/** Kim ulangan, kim qaysi xonada. Vaqt va tasodif tashqaridan beriladi, shuning uchun test soatni o'zi yuritadi. */
export class Hub {
  readonly rooms = new Map<string, Room>()
  private readonly clients = new Map<string, Client>()
  /** Hozir ulangan do'stlar: kod bo'yicha. */
  private readonly live = new Map<string, Client>()
  private palsAt = 0
  private lastId = 0
  private readonly env: Env

  constructor(private readonly o: HubOptions) {
    const random = o.random ?? ((n) => Math.floor(Math.random() * n))
    this.env = {
      now: o.now, random, judge: o.judge, length: o.length,
      moved: (p) => this.stir(p as Client),
      ended: (order) => this.ended(order),
      spareBots: () => o.maxBots - [...this.rooms.values()].reduce((n, r) => n + r.botCount, 0),
    }
  }

  get online(): number {
    let n = 0
    for (const c of this.clients.values()) if (c.wire) n++
    return n
  }

  connect(wire: Wire, local = false): Session {
    const { now } = this.o
    const talk = new Bucket(30, 6, now())
    const frames = new Bucket(60, 30, now())
    let me: Client | null = null
    let junk = 0
    const bad = () => { if (++junk > 200) wire.close() }
    return {
      text: (data) => {
        if (!talk.take(now())) return bad()
        const m = readClient(data)
        if (!m) return bad()
        if (m.t === 'hello') { if (!me) me = this.hello(wire, m, local) } else if (me?.wire === wire) this.handle(me, m)
      },
      bytes: (data) => {
        if (!frames.take(now())) return bad()
        const f = readFrame(new DataView(data.buffer, data.byteOffset, data.byteLength))
        if (f && me?.wire === wire) me.room?.frame(me, f)
        else bad()
      },
      closed: () => {
        if (me?.wire !== wire) return
        me.wire = null
        me.lostAt = now()
        me.room?.lost(me)
        this.stir(me)
      },
    }
  }

  private hello(wire: Wire, m: Extract<ClientMessage, { t: 'hello' }>, local: boolean): Client | null {
    if (m.v !== PROTOCOL || m.physics !== PHYSICS_VERSION) {
      wire.text(JSON.stringify({ t: 'no', why: 'old' } satisfies ServerMessage))
      return null
    }
    let c = m.key ? this.clients.get(m.key) : undefined
    const back = c !== undefined
    if (!c) {
      c = new Client(++this.lastId, randomBytes(16).toString('hex'))
      this.clients.set(c.key, c)
    }
    c.wire?.close()
    c.wire = wire
    c.lostAt = null
    c.name = m.name
    c.send({ t: 'welcome', id: c.id, key: c.key, now: this.o.now(), online: this.online, ...(local && this.o.lan ? { lan: this.o.lan } : {}), ...(this.o.place ? { place: this.o.place } : {}) })
    if (back && c.room) c.room.back(c)
    else if (back) c.send({ t: 'left' })
    this.stir(c)
    return c
  }

  private handle(c: Client, m: ClientMessage): void {
    const no = (why: Refusal) => c.send({ t: 'no', why })
    switch (m.t) {
      case 'ping': return c.send({ t: 'pong', at: m.at, now: this.o.now(), online: this.online })
      case 'name':
        c.name = m.name
        this.distinct(c)
        if (c.profile) this.o.friends.update(c.profile, { name: c.name })
        this.stir(c)
        return c.room?.tell()
      case 'sign':
        c.login = this.o.loginOf?.(m.ticket) ?? null
        this.sign(c)
        return c.room?.tell()
      case 'ride': c.ride = m.ride; return c.room?.tell()
      case 'leave': this.leave(c); return c.send({ t: 'left' })
      case 'quick': {
        this.leave(c)
        const waiting = this.openRooms().filter((r) => r.free).sort((a, b) => b.members.length - a.members.length)
        return this.enter(waiting[0] ?? this.create(true), c)
      }
      case 'open': this.leave(c); return this.enter(this.create(false), c)
      case 'join': {
        const room = this.rooms.get(m.code)
        if (!room || room.open) return no('no-room')
        if (room === c.room) return room.tell()
        if (!room.free) return no('full')
        this.leave(c)
        return this.enter(room, c)
      }
      case 'me': case 'about': case 'ask': case 'answer': case 'unfriend': case 'invite': case 'follow': case 'gift': case 'gifts': case 'forget': return this.pals(c, m)
      case 'setup': return c.room?.setup(c, m.map, m.bots)
      case 'start': return c.room?.start(c)
      case 'say': return c.room?.say(c, m.n)
      case 'fire': return c.room?.fire(c, m.to)
      case 'done': return c.room?.done(c, m.code)
      case 'board': return this.showBoard(c, m.day, m.who)
      case 'ghost': {
        const g = this.o.board.ghost(m.day, m.place)
        return g ? c.send({ t: 'ghost', day: m.day, place: m.place, ...g }) : no('no-ghost')
      }
      case 'submit': {
        const now = this.o.now()
        if (now - c.submitAt < 5000) return no('busy')
        c.submitAt = now
        void this.o.board.submit(m.day, m.who, c.name, m.code).then((why) => (why ? no(why) : this.showBoard(c, m.day, m.who)))
        return
      }
    }
  }

  private pals(c: Client, m: Extract<ClientMessage, { t: 'me' | 'about' | 'ask' | 'answer' | 'unfriend' | 'invite' | 'follow' | 'gift' | 'gifts' | 'forget' }>): void {
    const { friends } = this.o
    const no = (why: Refusal) => c.send({ t: 'no', why })
    if (m.t === 'me') {
      c.profile = friends.enter(m.key, c.name)
      this.distinct(c)
      friends.update(c.profile, { name: c.name })
      this.sign(c)
      this.live.set(c.profile.code, c)
      c.stale = true
      this.stir(c)
      return c.room?.tell()
    }
    const me = c.profile
    if (!me) return
    const other = 'code' in m ? friends.get(m.code) : undefined
    const there = other && this.live.get(other.code)
    switch (m.t) {
      case 'about':
        c.solo = m.solo
        friends.update(me, { car: m.car, best: m.best })
        return this.stir(c)
      case 'ask': {
        // Kodlarni birma-bir taxmin qilib chiqib bo'lmaydi.
        c.asks ??= new Bucket(12, 0.1, this.o.now())
        if (!c.asks.take(this.o.now())) return no('busy')
        const code = 'code' in m ? m.code : c.room?.members.map((p) => p as Client).find((p) => p.id === m.id)?.profile?.code
        const to = code && friends.get(code)
        if (!to) return no('no-pal')
        const done = friends.ask(me, code)
        if (done !== 'friend' && done !== 'asked') return no(done)
        c.send({ t: 'asked', name: nameOf(to), friend: done === 'friend' })
        return this.refresh(me.code, code)
      }
      case 'answer': {
        const why = friends.answer(me, m.code, m.yes)
        if (why === 'many') no(why)
        return this.refresh(me.code, m.code)
      }
      case 'unfriend': friends.part(me, m.code); return this.refresh(me.code, m.code)
      case 'gift': if (friends.gift(me, m.code)) this.refresh(me.code, m.code); return
      case 'gifts': {
        const count = friends.takeGifts(me)
        if (count) c.send({ t: 'got', count })
        return this.refresh(me.code)
      }
      case 'forget': {
        const near = Object.keys(me.friends)
        friends.forget(me)
        this.live.delete(me.code)
        c.profile = null
        c.send({ t: 'pals', pals: null })
        c.room?.tell()
        return this.refresh(...near)
      }
      case 'invite': {
        const now = this.o.now()
        if (!me.friends[m.code] || !there?.wire) return no('away')
        if (now - (c.called.get(m.code) ?? -Infinity) < 8000) return no('busy')
        // Xonada bo'lmasa, avval xona ochiladi: bitta bosishda chaqirsa bo'ladi.
        if (!c.room || c.room.open) { this.leave(c); this.enter(this.create(false), c) }
        const room = c.room as Room | null
        if (!room?.free) return no('full')
        c.called.set(m.code, now)
        there.send({ t: 'invited', code: me.code, name: nameOf(me), room: room.code })
        return c.send({ t: 'invitation', code: m.code })
      }
      case 'follow': {
        const room = there?.room
        if (!me.friends[m.code] || !room || room.open) return no('no-room')
        if (room === c.room) return room.tell()
        if (!room.free) return no('full')
        this.leave(c)
        return this.enter(room, c)
      }
    }
  }

  private enter(room: Room, c: Client): void {
    this.distinct(c, room)
    room.add(c)
  }

  /** Tayyor ism ham ikki kishida bo'lmaydi: do'stlar daftarida yoki shu xonada band bo'lsa, boshqasi beriladi. */
  private distinct(c: Client, room = c.room): void {
    const taken = () => this.o.friends.taken(c.name, c.profile) || room?.members.some((p) => p !== c && String(p.name) === String(c.name))
    if (!taken()) return
    do c.name = makeName(this.env.random)
    while (taken())
    if (c.profile) this.o.friends.update(c.profile, { name: c.name })
    c.send({ t: 'named', name: c.name })
  }

  /** Akkaunt logini do'stlar daftariga ham yoziladi. */
  private sign(c: Client): void {
    if (!c.profile || !c.login) return
    for (const p of this.o.friends.sign(c.profile, c.login)) this.refresh(p.code, ...Object.keys(p.friends))
  }

  /** Shu odamlarga yangi ro'yxat yuboriladi. */
  private refresh(...list: string[]): void {
    for (const code of list) { const c = this.live.get(code); if (c) c.stale = true }
  }

  /** Odamning holati o'zgardi: onlayn do'stlari yangi ro'yxat oladi. */
  private stir(c: Client): void {
    if (c.profile) this.refresh(...Object.keys(c.profile.friends))
  }

  private ended(order: number[]): void {
    const by = new Map([...this.clients.values()].map((c) => [c.id, c.profile?.code]))
    const list = order.map((id) => by.get(id)).filter((code): code is string => !!code)
    this.o.friends.raced(list)
    this.refresh(...list)
  }

  private stateOf(c: Client | undefined): FriendState {
    if (!c?.wire) return 'off'
    if (!c.room) return c.solo ? 'solo' : 'menu'
    return c.room.waiting || !c.room.view().members.find((m) => m.id === c.id)?.racing ? 'room' : 'race'
  }

  private palsOf(me: Profile): Pals {
    const { friends } = this.o
    const known = (codes: string[]) => codes.flatMap((code) => { const p = friends.get(code); return p ? [{ code, name: nameOf(p) }] : [] })
    return {
      code: me.code, asks: known(me.asks), sent: known(me.sent), gifts: me.gifts,
      list: Object.entries(me.friends).flatMap(([code, tie]): Friend[] => {
        const p = friends.get(code)
        if (!p) return []
        const c = this.live.get(code)
        const state = this.stateOf(c)
        const room = state === 'off' ? null : c?.room
        return [{
          code, name: nameOf(p), car: p.car, state, free: !!room && !room.open && room.free, id: state === 'off' ? 0 : c!.id,
          ago: friends.ago(p), score: [tie.won, tie.lost], best: p.best, gave: friends.gave(me, code),
        }]
      }),
    }
  }

  private showBoard(c: Client, day: number, who?: string): void {
    c.send({ t: 'board', day, ...this.o.board.top(day, who) })
  }

  private openRooms(): Room[] {
    return [...this.rooms.values()].filter((r) => r.open && r.waiting)
  }

  private leave(c: Client): void {
    const { room } = c
    room?.remove(c)
    if (room && !room.members.length) this.drop(room)
  }

  private drop(room: Room): void {
    room.close()
    this.rooms.delete(room.code)
  }

  private create(open: boolean): Room {
    let code: string
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[this.env.random(CODE_LETTERS.length)]).join('')
    while (this.rooms.has(code))
    const room = new Room(code, open, this.env)
    this.rooms.set(code, room)
    return room
  }

  /** Soniyasiga 20 marta chaqiriladi. */
  tick(): void {
    const now = this.o.now()
    for (const r of [...this.rooms.values()]) {
      r.tick()
      if (!r.members.length) this.drop(r)
    }
    // Ikki xil tez poygada yolg'iz kutayotganlar bir joyga yig'iladi.
    const lone = this.openRooms().filter((r) => r.members.length === 1)
    for (const r of lone) {
      const other = this.openRooms().find((o) => o !== r && o.free && o.members.length >= r.members.length)
      if (!other || !r.members.length) continue
      const [p] = r.members
      r.remove(p)
      this.drop(r)
      other.add(p)
      break
    }
    for (const c of this.clients.values()) if (c.lostAt !== null && now - c.lostAt > GRACE_MS && !c.room) {
      this.clients.delete(c.key)
      if (!c.profile || this.live.get(c.profile.code) !== c) continue
      // O'yin ikki varaqda ochiq bo'lsa, ikkinchisi qoladi.
      const twin = [...this.clients.values()].find((o) => o.profile === c.profile && o.wire)
      if (twin) this.live.set(c.profile.code, twin)
      else this.live.delete(c.profile.code)
    }
    // Ro'yxatlar soniyasiga ikki martadan ko'p yuborilmaydi: ko'p o'zgarish bitta xabarga yig'iladi.
    if (now - this.palsAt < 500) return
    this.palsAt = now
    for (const c of this.live.values()) if (c.stale && c.wire && c.profile) {
      c.stale = false
      c.send({ t: 'pals', pals: this.palsOf(c.profile) })
    }
  }
}
