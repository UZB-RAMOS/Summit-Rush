import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CARS, NO_UPGRADES, raceTrim, upgraded, FACTORY } from '@sr/content'
import { PROTOCOL, packFrame, readFrames, type ClientMessage, type Frame, type NetCourse, type Ride, type ServerMessage } from '@sr/net'
import { botInput, DT, encodeReplay, generateTrack, PHYSICS_VERSION, Recorder, Simulation } from '@sr/sim'
import { Board } from '../src/board.ts'
import { Friends } from '../src/friends.ts'
import { Hub, type Session } from '../src/hub.ts'
import type { Judge } from '../src/judge.ts'
import { verify } from '../src/verify.ts'

export const START = Date.UTC(2026, 11, 23, 12)
export const judge: Judge = { waiting: 0, check: async (code) => verify(code) }
export const ride: Ride = { car: 'cityCoupe', levels: [...NO_UPGRADES], style: { ...FACTORY } }

/** Bitta soxta o'yinchi: kelgan hamma xabarni yig'adi. */
export class Fake {
  got: ServerMessage[] = []
  frames: { slot: number; frame: Frame }[] = []
  open = true
  session: Session
  constructor(hub: Hub, readonly name: [number, number, number] = [1, 1, 100], key?: string) {
    this.session = hub.connect({ text: (s) => this.got.push(JSON.parse(s) as ServerMessage), bytes: (b) => this.frames.push(...readFrames(Uint8Array.from(b).buffer)), close: () => (this.open = false) }, true)
    this.say({ t: 'hello', v: PROTOCOL, physics: PHYSICS_VERSION, name, ...(key ? { key } : {}) })
  }
  say(m: ClientMessage): void {
    this.session.text(JSON.stringify(m))
  }
  move(f: Partial<Frame>): void {
    this.session.bytes(packFrame({ tick: 1, metres: 0, state: 'running', v: [0, 0, 0, 0, 0, 0, 0, 0, 0], ...f }))
  }
  last<T extends ServerMessage['t']>(t: T): Extract<ServerMessage, { t: T }> | undefined {
    return this.got.findLast((m): m is Extract<ServerMessage, { t: T }> => m.t === t)
  }
}

export function world(length?: number) {
  const clock = { now: START }
  const now = () => clock.now
  const dir = mkdtempSync(join(tmpdir(), 'sr-'))
  const board = new Board(dir, judge, now)
  const friends = new Friends(dir, now)
  let n = 7
  /** Belgi -> login: haqiqiy serverda buni akkauntlar beradi. */
  const logins: Record<string, string> = {}
  const hub = new Hub({ now, judge, board, friends, loginOf: (ticket) => logins[ticket] ?? null, maxBots: 6, length, lan: 'http://192.168.1.5:4321/game/', random: (max) => (n = (n * 48_271) % 2_147_483_647) % max })
  /** Soatni oldinga suradi, server har 50 ms da ishlaydi. */
  const pass = async (ms: number) => {
    const settle = () => new Promise((done) => setTimeout(done, 0)) // tekshiruvchining javobi yetib kelsin
    await settle()
    for (let t = 0; t < ms; t += 50) { clock.now += 50; hub.tick() }
    await settle()
  }
  return { clock, hub, board, friends, dir, pass, logins }
}

/** Yo'lni dasturiy haydovchi bilan yurib, yozuvini beradi. `until` — shu masofada gazni oxirigacha bosib ag'dariladi. */
export function run(c: NetCourse, r: Omit<Ride, 'style'>, pace = 1, trim = true, webAt = 0) {
  const track = generateTrack(c.seed, c.length, c.hard, c.map)
  const sim = new Simulation({ track, car: trim ? raceTrim(upgraded(CARS[r.car], r.levels)) : upgraded(CARS[r.car], r.levels) })
  const rec = new Recorder(track, CARS[r.car], r.levels, trim)
  while (sim.state.status === 'running') {
    const input = { ...botInput(sim, pace), web: webAt > 0 && sim.state.tick >= webAt && sim.state.tick < webAt + 300 }
    rec.push(input)
    sim.step(input)
  }
  const metres = Math.floor(Math.min(sim.state.distance, c.length))
  const { status, tick } = sim.state
  sim.free()
  return { code: encodeReplay(rec.finish(), metres), metres, status, ms: tick * DT * 1000 }
}
