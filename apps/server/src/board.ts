import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CARS, dailyCourse, dayOf, dayStart } from '@sr/content'
import { isName, type BoardRow, type Name, type Refusal } from '@sr/net'
import { decodeReplay, DT } from '@sr/sim'
import { belongs } from './course.ts'
import type { Judge } from './judge.ts'

/** Natijalar shuncha kun saqlanadi. */
export const KEEP_DAYS = 7
/** Kechagi trassada boshlangan yurish yarim tundan keyin ham shuncha vaqt qabul qilinadi. */
const LATE_MS = 15 * 60_000
const KEEP_ROWS = 1000
export const TOP = 10

interface Entry { who: string; name: Name; metres: number; ticks: number; code: string }

/** O'yinchining kaliti saqlanmaydi, faqat bir tomonlama izi: natijasini yaxshilaganda eskisini almashtirish uchun. */
const trace = (who: string) => createHash('sha256').update(who).digest('hex').slice(0, 32)

/** Kunlik trassaning umumiy reytingi. Har kun alohida faylda. */
export class Board {
  private readonly days = new Map<number, Entry[]>()
  private readonly dirty = new Set<number>()

  constructor(private readonly dir: string, private readonly judge: Judge, private readonly now: () => number) {
    mkdirSync(dir, { recursive: true })
    this.sweep()
  }

  private get today(): number {
    return dayOf(this.now())
  }

  private file(day: number): string {
    return join(this.dir, `board-${day}.json`)
  }

  private rows(day: number): Entry[] {
    let list = this.days.get(day)
    if (list) return list
    list = []
    // Faqat saqlash muddatidagi kunlar o'qiladi: begona raqam xotirani to'ldirmasin.
    if (day > this.today || day <= this.today - KEEP_DAYS) return list
    try {
      if (existsSync(this.file(day))) {
        // Fizika yangilangan bo'lsa, eski yozuvni hech qaysi o'yin ocholmaydi va u bilan bellashib ham bo'lmaydi: reytingdan tushadi.
        const raw: unknown = JSON.parse(readFileSync(this.file(day), 'utf8'))
        if (Array.isArray(raw)) list = (raw as Entry[]).filter((e) => e && typeof e.who === 'string' && isName(e.name) && Number.isInteger(e.metres) && Number.isInteger(e.ticks) && typeof e.code === 'string' && decodeReplay(e.code) !== null)
      }
    } catch (e) {
      console.error(`reyting fayli oʻqilmadi (${day}):`, e)
    }
    this.days.set(day, list)
    return list
  }

  top(day: number, who?: string): { total: number; rows: BoardRow[]; mine: BoardRow | null } {
    const list = this.rows(day)
    const row = (e: Entry, i: number): BoardRow => ({ place: i + 1, name: e.name, metres: e.metres, ms: Math.round(e.ticks * DT * 1000) })
    const at = who ? list.findIndex((e) => e.who === trace(who)) : -1
    return { total: list.length, rows: list.slice(0, TOP).map(row), mine: at < 0 ? null : row(list[at], at) }
  }

  ghost(day: number, place: number): { name: Name; code: string } | null {
    const e = this.rows(day)[place - 1]
    return e ? { name: e.name, code: e.code } : null
  }

  /** Yozuv shu kunning yo'li va mashinasiniki bo'lsa, qayta haydab tekshiriladi va reytingga qo'yiladi. */
  async submit(day: number, who: string, name: Name, code: string): Promise<Refusal | null> {
    const now = this.now()
    if (day !== this.today && !(day === this.today - 1 && now - dayStart(this.today) < LATE_MS)) return 'late'
    const read = decodeReplay(code)
    const c = dailyCourse(dayStart(day))
    if (!read || !belongs(read.replay, c, { car: c.car, levels: c.levels }) || CARS[c.car].id !== read.replay.car) return 'bad-run'
    const { metres } = read
    const { ticks } = read.replay
    const id = trace(who)
    const better = (e: Entry) => metres > e.metres || (metres === e.metres && ticks < e.ticks)
    const old = this.rows(day).find((e) => e.who === id)
    if (old && !better(old)) return null
    if (this.judge.waiting > 40) return 'busy'
    if (!(await this.judge.check(code)).ok) return 'bad-run'
    // Tekshiruv paytida ro'yxat o'zgargan bo'lishi mumkin: joy qaytadan topiladi.
    const list = this.rows(day)
    const mine = list.findIndex((e) => e.who === id)
    if (mine >= 0) {
      if (!better(list[mine])) return null
      list.splice(mine, 1)
    }
    const at = list.findIndex(better)
    list.splice(at < 0 ? list.length : at, 0, { who: id, name, metres, ticks, code })
    list.length = Math.min(list.length, KEEP_ROWS)
    this.dirty.add(day)
    return null
  }

  /** O'zgargan kunlarni diskka yozadi. Avval yonidagi faylga: yozish paytida o'chib qolsa ham eskisi butun qoladi. */
  flush(): void {
    for (const day of this.dirty) {
      try {
        writeFileSync(`${this.file(day)}.new`, JSON.stringify(this.rows(day)))
        renameSync(`${this.file(day)}.new`, this.file(day))
        this.dirty.delete(day)
      } catch (e) {
        console.error('reyting yozilmadi:', e)
      }
    }
  }

  /** Muddati o'tgan kunlar o'chiriladi. */
  sweep(): void {
    for (const f of readdirSync(this.dir)) {
      const day = Number(/^board-(\d+)\.json$/.exec(f)?.[1] ?? NaN)
      if (day <= this.today - KEEP_DAYS) rmSync(join(this.dir, f))
    }
    for (const day of this.days.keys()) if (day <= this.today - KEEP_DAYS) this.days.delete(day)
  }
}
