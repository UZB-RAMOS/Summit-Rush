import { PLACE, type Frame, type NetCourse, type Ride, type Row, type ServerMessage } from '@sr/net'
import { DT } from '@sr/sim'
import { t } from '../lang/index.ts'
import { nameText, shortName } from '../lang/names.ts'

type Go = Extract<ServerMessage, { t: 'go' }>
type Entry = Go['cars'][number]

const TAU = Math.PI * 2

/**
 * Raqibning yo'ldagi joyi. Joylar soniyasiga 20 marta, tarmoq kechikishi bilan keladi: raqib shu kechikishga teng
 * vaqt orqada ko'rsatiladi va ikki ma'lum joy orasida silliq yuradi.
 */
export class Rival {
  private readonly frames: Frame[] = []
  /** Kelgan joylarning kechikishi, s: kattalashsa darrov, kichraysa asta ergashadi. */
  private late = 0.1
  private delay = 0.15
  /** Hozir ko'rinib turgan joy: Frame.v bilan bir xil tartibda. */
  readonly at = new Float64Array(PLACE)
  seen = false

  constructor(readonly entry: Entry, readonly label: string, readonly short: string) {}

  /** Startdagi joyi: birinchi xabar kelguncha shu yerda turadi. */
  place(v: Frame['v']): void {
    this.at.set(v)
    this.seen = true
  }

  push(f: Frame, time: number): void {
    const last = this.frames.at(-1)
    if (last && f.tick <= last.tick) return
    this.frames.push(f)
    if (this.frames.length > 60) this.frames.shift()
    const late = Math.min(1, Math.max(0, time - f.tick * DT))
    this.late = late > this.late ? late : this.late + (late - this.late) * 0.03
  }

  get last(): Frame | null {
    return this.frames.at(-1) ?? null
  }

  /** Hozir taxminan qayerda: kechikish tezligiga ko'paytirib qo'shiladi. O'rin va oraliq shundan olinadi. */
  metres(): number {
    const [a, b] = this.frames.slice(-2)
    if (!b) return a?.metres ?? 0
    const speed = Math.max(0, (b.v[0] - a.v[0]) / ((b.tick - a.tick) * DT))
    return b.metres + (b.state === 'running' ? speed * Math.min(0.4, this.late) : 0)
  }

  update(time: number, dt: number): void {
    const { frames, at } = this
    if (!frames.length) return
    // Oraliq keskin o'zgarsa, mashina sakraydi: kechikish asta moslanadi.
    this.delay += (Math.min(0.9, this.late + 0.06) - this.delay) * (1 - Math.exp(-3 * dt))
    const at0 = (time - this.delay) / DT
    let i = frames.length - 1
    while (i > 0 && frames[i].tick > at0) i--
    const a = frames[i]
    const b = frames[i + 1]
    if (!b) {
      // Yangi joy kechikdi: oxirgi tezlikda yana chorak soniya yuradi, keyin kutadi.
      const p = frames[i - 1]
      const k = p && a.state === 'running' ? Math.min(0.25 / DT, Math.max(0, at0 - a.tick)) / (a.tick - p.tick) : 0
      for (let j = 0; j < PLACE; j++) at[j] = a.v[j] + (p ? wrap(a.v[j] - p.v[j], j) : 0) * k
      return
    }
    const k = Math.min(1, Math.max(0, (at0 - a.tick) / (b.tick - a.tick)))
    for (let j = 0; j < PLACE; j++) at[j] = a.v[j] + wrap(b.v[j] - a.v[j], j) * k
  }
}
/** Burchak eng yaqin tomondan buriladi. */
const wrap = (d: number, j: number) => (j === 2 || j === 8 ? d - TAU * Math.round(d / TAU) : d)

/** Bitta onlayn poyga: kim qayerda, soat, o'rinlar. Fizika o'yinning o'zida qoladi. */
export class NetRace {
  readonly me: Entry
  readonly rivals: Rival[]
  rows: Row[] = []
  final = false
  /** Server bilan aloqa butunlay uzildi: yurish davom etadi, natija hisoblanmaydi. */
  dead = false
  /** O'z yurishimiz tugagach yuborilgan yozuv. */
  code: string | null = null
  /** Mukofot bir marta beriladi. */
  paid = false
  private zero: number | null = null

  constructor(readonly go: Go, id: number, private readonly now: () => number) {
    this.me = go.cars.find((c) => c.id === id)!
    let bots = 0
    this.rivals = go.cars.filter((c) => c !== this.me).map((c) => {
      const bot = c.bot ? t('Kompyuter {n}', { n: ++bots }) : ''
      return new Rival(c, bot || nameText(c.name), bot || shortName(c.name))
    })
  }

  get course(): NetCourse {
    return this.go.course
  }

  get ride(): Ride {
    return this.me
  }

  /** Yana kimdir shunday mashinadami: bo'yalmagani o'rin rangida chiziladi, aralashib ketmaydi. */
  twin(e: Entry): boolean {
    return this.go.cars.some((c) => c !== e && c.car === e.car)
  }

  get humans(): number {
    return this.go.cars.filter((c) => !c.bot).length
  }

  /** Startdan o'tgan vaqt, s; startgacha manfiy. Start berilgach soat o'zgarmaydi: tuzatishlar mashinani sakratmasin. */
  get time(): number {
    if (this.zero !== null) return (performance.now() - this.zero) / 1000
    const since = this.now() - this.go.at
    if (since >= 0) this.zero = performance.now() - since
    return since / 1000
  }

  frames(list: { slot: number; frame: Frame }[]): void {
    const { time } = this
    for (const { slot, frame } of list) this.rivals.find((r) => r.entry.slot === slot)?.push(frame, time)
  }

  table(rows: Row[], final: boolean): void {
    this.rows = rows
    this.final = final
  }

  get mine(): Row | undefined {
    return this.rows.find((r) => r.id === this.me.id)
  }

  label(id: number): string {
    return id === this.me.id ? t('Siz') : (this.rivals.find((r) => r.entry.id === id)?.label ?? '')
  }

  /** Yurish paytidagi o'rin va eng yaqin raqobatchi: birinchi bo'lsa — ortidagisi, aks holda — oldidagisi. */
  standing(metres: number): { place: number; total: number; next: Rival | null; gap: number } {
    const done = (r: Rival) => this.rows.find((w) => w.id === r.entry.id)
    const list = this.rivals.filter((r) => !['out', 'left'].includes(done(r)?.result ?? '')).map((r) => ({ r, m: r.metres() + (done(r)?.result === 'finished' ? 1 : 0) })).sort((a, b) => b.m - a.m)
    const ahead = list.filter((x) => x.m > metres)
    const near = ahead.at(-1) ?? list[0]
    return { place: ahead.length + 1, total: this.rivals.length + 1, next: near?.r ?? null, gap: near ? metres - near.m : 0 }
  }
}
