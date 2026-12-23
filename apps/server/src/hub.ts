import { randomBytes } from 'node:crypto'
import { FACTORY, NO_UPGRADES } from '@sr/content'
import { CODE_LENGTH, CODE_LETTERS, PROTOCOL, readClient, readFrame, type ClientMessage, type Refusal, type ServerMessage } from '@sr/net'
import { PHYSICS_VERSION } from '@sr/sim'
import type { Board } from './board.ts'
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
  ride: Player['ride'] = { car: 'cityCoupe', levels: [...NO_UPGRADES], style: { ...FACTORY } }
  room: Room | null = null
  slot = 0
  lostAt: number | null = null
  wire: Wire | null = null
  submitAt = -Infinity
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
  private lastId = 0
  private readonly env: Env

  constructor(private readonly o: HubOptions) {
    const random = o.random ?? ((n) => Math.floor(Math.random() * n))
    this.env = {
      now: o.now, random, judge: o.judge, length: o.length,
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
    return c
  }

  private handle(c: Client, m: ClientMessage): void {
    const no = (why: Refusal) => c.send({ t: 'no', why })
    switch (m.t) {
      case 'ping': return c.send({ t: 'pong', at: m.at, now: this.o.now(), online: this.online })
      case 'name': c.name = m.name; return c.room?.tell()
      case 'ride': c.ride = m.ride; return c.room?.tell()
      case 'leave': this.leave(c); return c.send({ t: 'left' })
      case 'quick': {
        this.leave(c)
        const waiting = this.openRooms().filter((r) => r.free).sort((a, b) => b.members.length - a.members.length)
        return (waiting[0] ?? this.create(true)).add(c)
      }
      case 'open': this.leave(c); return this.create(false).add(c)
      case 'join': {
        const room = this.rooms.get(m.code)
        if (!room || room.open) return no('no-room')
        if (room === c.room) return room.tell()
        if (!room.free) return no('full')
        this.leave(c)
        return room.add(c)
      }
      case 'setup': return c.room?.setup(c, m.map, m.same, m.bots)
      case 'start': return c.room?.start(c)
      case 'say': return c.room?.say(c, m.n)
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
    for (const c of this.clients.values()) if (c.lostAt !== null && now - c.lostAt > GRACE_MS && !c.room) this.clients.delete(c.key)
  }
}
