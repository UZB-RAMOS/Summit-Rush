import type postgres from 'postgres'
import { connect, prepare, revOf, Vault, type Row } from './vault.ts'

/** Yangilanish paytida eski nusxa hali ishlab turadi: shuncha vaqt uning yozganlari ham yangi bazaga o'tkaziladi. */
const FOLLOW = 180_000
const STEP = 1000
/** Eski bazadan kelgan yozuvning egasi. Yangi bazada o'zgargan yozuvda boshqa nom turadi: u faqat eskisidagi akkaunt yangiroq yoki o'chirilgan bo'lsa almashadi. */
const OLD = 'eski'

export interface Opened { vault: Vault | null; base?: 'new' | 'old'; stop(): Promise<void> }

/** Neon sahifasidan `psql '…'` ko'rinishida yoki qo'shtirnoq bilan nusxalansa ham manzilning o'zi olinadi. */
export const address = (text: string | undefined): string | undefined => text?.match(/postgres(?:ql)?:\/\/[^\s'"`]+/)?.[0]

export type Neon = 'set' | 'missing' | 'bad' | 'direct'

/** Sozlamadagi bazalar. `neon` — NEON_URL holati, /health da ko'rinadi: qatorning o'zi hech qayerga chiqmaydi. Nomi boshqacha yozilgan bo'lsa ham qator `.neon.tech` manzilidan taniladi. */
export function bases(env: Record<string, string | undefined>): { database?: string; previous?: string; neon?: Neon } {
  const old = env.DATABASE_URL || undefined
  const rest = Object.entries(env).filter(([k, v]) => v && k !== 'DATABASE_URL')
  const given = (rest.find(([k]) => k.trim().toUpperCase() === 'NEON_URL') ?? rest.find(([k]) => /neon/i.test(k)))?.[1]
  const url = address(given) ?? rest.map(([, v]) => address(v)).find((u) => u?.includes('.neon.tech'))
  if (url) return { database: url, ...(old && { previous: old }), neon: 'set' }
  if (!old) return given ? { neon: 'bad' } : {}
  return { database: old, neon: given ? 'bad' : old.includes('.neon.tech') ? 'direct' : 'missing' }
}

/** `moved` jadvali: yangi bazada "in" — hammasi ko'chib bo'lgan, eskisida "out" — endi bu baza eskirgan. */
const marked = async (sql: postgres.Sql, way: 'in' | 'out') => (await sql`select 1 from moved where way = ${way}`).length > 0
const mark = (sql: postgres.Sql | postgres.TransactionSql, way: 'in' | 'out') => sql`insert into moved (way) values (${way}) on conflict do nothing`
const ready = async (sql: postgres.Sql) => { await prepare(sql); await sql`create table if not exists moved (way text primary key, at timestamptz not null default now())` }
const end = (sql: postgres.Sql) => sql.end({ timeout: 5 }).catch(() => {})

/**
 * Yangi bazani ochadi. Birinchi marta ulanganda eskisidagi hamma yozuv unga bir yo'la ko'chadi.
 * Yangi baza ochilmasa va hali hech narsa ko'chmagan bo'lsa, server eskisida ishlayveradi.
 */
export async function openMoved(url: string, previous: string, dir: string): Promise<Opened> {
  const stop = await move(url, previous)
  const vault = await Vault.open(url, dir)
  if (vault) return { vault, base: 'new', stop }
  await stop()
  const idle = async () => {}
  if (await gone(previous)) return { vault: null, stop: idle }
  return { vault: await Vault.open(previous, dir), base: 'old', stop: idle }
}

/** Eski baza ko'chib bo'lganmi: undagi yozuvlar eskirgan, qaytib bo'lmaydi. */
async function gone(previous: string): Promise<boolean> {
  const sql = connect(previous)
  try { await ready(sql); return await marked(sql, 'out') } catch { return false } finally { await end(sql) }
}

async function move(url: string, previous: string): Promise<() => Promise<void>> {
  const to = connect(url)
  let from: postgres.Sql | undefined
  const close = async () => { await Promise.all([end(to), from && end(from)]) }
  try {
    await ready(to)
    if (await marked(to, 'in')) { await close(); return async () => {} }
    const old = (from = connect(previous))
    await ready(old)
    let last = '0'
    const rows = await old<Row[]>`select name, body, seq from files order by seq`
    await to.begin(async (tx) => {
      for (const { name, body, seq } of rows) {
        last = seq
        if (body !== null) await tx`insert into files (name, body, seq, who) values (${name}, ${body}, nextval('files_seq'), ${OLD}) on conflict (name) do nothing`
      }
      await mark(tx, 'in')
    })
    await mark(old, 'out')
    console.log(`yangi bazaga koʻchdi: ${rows.length} ta yozuv`)
    return follow(old, to, last, close)
  } catch (e) {
    console.error('yangi bazaga koʻchmadi:', (e as Error).message)
    await close()
    return async () => {}
  }
}

function follow(from: postgres.Sql, to: postgres.Sql, last: string, close: () => Promise<void>): () => Promise<void> {
  const until = Date.now() + FOLLOW
  let timer: NodeJS.Timeout | undefined
  let work: Promise<void> | undefined
  let stopped = false
  const pass = async () => {
    for (const { name, body, seq } of await from<Row[]>`select name, body, seq from files where seq > ${last}::bigint order by seq`) {
      await to`insert into files (name, body, seq, who) values (${name}, ${body}, nextval('files_seq'), ${OLD})
        on conflict (name) do update set body = excluded.body, seq = excluded.seq, who = excluded.who, at = now()
        where files.who = ${OLD} or (files.name like 'accounts/%' and files.body is not null and (excluded.body is null or ${revOf(to, 'excluded')} > ${revOf(to, 'files')}))`
      last = seq
    }
  }
  const step = () => {
    work = pass().catch((e: unknown) => console.error('eski bazani kuzatish:', (e as Error).message)).then(async () => {
      if (stopped) return
      if (Date.now() < until) timer = setTimeout(step, STEP)
      else { stopped = true; await close() }
    })
  }
  timer = setTimeout(step, STEP)
  return async () => {
    if (stopped) return
    stopped = true
    clearTimeout(timer)
    await work
    await close()
  }
}
