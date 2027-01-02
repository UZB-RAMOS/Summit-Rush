import { randomBytes } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import postgres from 'postgres'
import { watch } from './disk.ts'

/** Bazadagi nom faylga aylanadi, shuning uchun faqat server o'zi yozadigan nomlar o'tadi. */
const NAME = /^(accounts\/[0-9a-f]{16}|erased|premium|board-\d{1,6}|friends-[0-9A-Z])\.json$/
/** Baza javob bermasa, so'rovlar uni shuncha vaqt kutib o'tirmaydi. */
const PAUSE = 5000
const TRIES = 4

export interface Row { name: string; body: string | null; seq: string }

export const connect = (url: string): postgres.Sql => postgres(url, { max: 1, idle_timeout: 20, connect_timeout: 6, query_timeout: 20, onnotice: () => {} })

/**
 * Akkauntning necha marta saqlangani ("rev" — fayldagi birinchi shunday yozuv). Ikki nusxa yonma-yon ishlaganda
 * kami ko'pi ustidan tushmaydi: aks holda boshqa nusxada endigina saqlangan yutuq yo'qolardi.
 */
export const revOf = (sql: postgres.Sql, row: 'files' | 'excluded') => sql`coalesce(substring(${sql(row)}.body from '"rev":([0-9]{1,15})')::bigint, 0)`

export async function prepare(sql: postgres.Sql): Promise<void> {
  await sql`create sequence if not exists files_seq`
  await sql`create table if not exists files (name text primary key, body text, seq bigint not null, who text not null, at timestamptz not null default now())`
  await sql`create index if not exists files_seq_at on files (seq)`
}

/**
 * DATA_DIR papkasining Postgres'dagi nusxasi. Bepul serverda disk har uxlaganda tozalanadi, baza esa qoladi:
 * ishga tushganda hamma fayl bazadan olinadi, keyin har o'zgarish darrov bazaga yoziladi.
 * O'chirilgan faylning o'rni bo'sh (null) qoladi, shunda ishlab turgan ikkinchi nusxa ham uni o'chiradi.
 */
export class Vault {
  private readonly me = randomBytes(6).toString('hex')
  private readonly waiting = new Set<string>()
  private sending: string[] = []
  private last = '0'
  private work: Promise<void> | null = null
  private timer: NodeJS.Timeout | undefined
  private pause = 0
  private closed = false
  private readonly stop: () => void

  private constructor(private readonly sql: postgres.Sql, private readonly dir: string) {
    this.stop = watch((file) => {
      const name = relative(dir, file).split(sep).join('/')
      if (!NAME.test(name)) return
      this.waiting.add(name)
      void this.flush()
    })
  }

  /** Bazaga ulanadi va fayllarni tiklaydi. Baza ochilmasa — null: server fayllarning o'zi bilan ishlayveradi. */
  static async open(url: string, dir: string): Promise<Vault | null> {
    const sql = connect(url)
    for (let i = 1; ; i++) {
      try {
        await prepare(sql)
        await sql`delete from files where body is null and at < now() - interval '3 days'`
        const vault = new Vault(sql, dir)
        await vault.restore()
        return vault
      } catch (e) {
        console.error(`baza ochilmadi (${i}/${TRIES}):`, (e as Error).message)
        if (i === TRIES) { void sql.end({ timeout: 0 }).catch(() => {}); return null }
        await new Promise((ok) => setTimeout(ok, 400 * i))
      }
    }
  }

  private async restore(): Promise<void> {
    mkdirSync(join(this.dir, 'accounts'), { recursive: true })
    const known = new Set(this.lay(await this.sql<Row[]>`select name, body, seq from files order by seq`))
    // Baza birinchi marta ulangan: papkada bor narsa unga ko'chadi.
    for (const f of [...readdirSync(this.dir), ...readdirSync(join(this.dir, 'accounts')).map((f) => `accounts/${f}`)]) if (NAME.test(f) && !known.has(f)) this.waiting.add(f)
    await this.flush()
  }

  /** Bazadan kelgan yozuvlar papkaga tushadi. Shu yerda o'zgargan, hali yuborilmagan fayl almashtirilmaydi. */
  private lay(rows: Row[]): string[] {
    const names: string[] = []
    for (const { name, body, seq } of rows) {
      this.last = seq
      if (!NAME.test(name) || this.waiting.has(name) || this.sending.includes(name)) continue
      const file = join(this.dir, name)
      if (body === null) rmSync(file, { force: true })
      else {
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(`${file}.tmp`, body)
        renameSync(`${file}.tmp`, file)
      }
      names.push(name)
    }
    return names
  }

  /** Serverning boshqa nusxasi yozgan yangiliklar: yangilanish paytida ikki nusxa bir necha soniya yonma-yon ishlaydi. */
  async fresh(): Promise<string[]> {
    if (this.closed || Date.now() < this.pause) return []
    try {
      return this.lay(await this.sql<Row[]>`select name, body, seq from files where seq > ${this.last}::bigint and who <> ${this.me} order by seq`)
    } catch (e) {
      this.failed(e)
      return []
    }
  }

  private failed(e: unknown): void {
    this.pause = Date.now() + PAUSE
    console.error('baza javob bermadi:', (e as Error).message)
  }

  flush(): Promise<void> {
    return (this.work ??= this.send().finally(() => {
      this.work = null
      if (this.waiting.size && !this.closed && Date.now() >= this.pause) void this.flush()
    }))
  }

  private async send(): Promise<void> {
    clearTimeout(this.timer)
    while (this.waiting.size) {
      this.sending = [...this.waiting]
      this.waiting.clear()
      try {
        for (const name of [...this.sending]) {
          const body = this.read(name)
          await this.sql`insert into files (name, body, seq, who) values (${name}, ${body}, nextval('files_seq'), ${this.me})
            on conflict (name) do update set body = excluded.body, seq = excluded.seq, who = excluded.who, at = now()
            where files.name not like 'accounts/%' or files.body is null or excluded.body is null or ${revOf(this.sql, 'excluded')} >= ${revOf(this.sql, 'files')}`
          this.sending.shift()
        }
      } catch (e) {
        for (const name of this.sending) this.waiting.add(name)
        this.sending = []
        this.failed(e)
        if (!this.closed) this.timer = setTimeout(() => void this.flush(), PAUSE)
        return
      }
    }
  }

  private read(name: string): string | null {
    try { return readFileSync(join(this.dir, name), 'utf8') } catch { return null }
  }

  /** Yozilmagani yuboriladi va ulanish yopiladi. */
  async close(): Promise<void> {
    this.stop()
    this.closed = true
    await this.flush()
    clearTimeout(this.timer)
    await this.sql.end({ timeout: 5 }).catch(() => {})
  }
}
