import type { ApiReply, Entries } from '@sr/net'
import { mergeEntries } from '../merge.ts'
import type { Save } from '../save.ts'
import { fill, peek, store } from '../store.ts'
import { ask, baseOf, change, known, outgoing, reopen, setBase, sharedBase } from './accounts.ts'

export type SyncState = 'local' | 'saving' | 'saved' | 'waiting' | 'taken' | 'stranger'
/** Shuncha kutib yuboriladi: yurishdagi ketma-ket yozuvlar bitta so'rovga yig'iladi. */
const REST_MS = 2500
const RETRY_MS = 60_000
/** Sahifa yopilayotganda brauzer shundan kattasini yubormaydi. */
const MAX_LAST = 55_000

const differs = (now: Entries, base: Entries | null): Entries => Object.fromEntries(Object.entries(now).filter(([k, v]) => base?.[k] !== v))

/** Akkaunt yozuvlarini serverga yuborib turadi va boshqa qurilmadagi yutuqni olib keladi. */
export class Sync {
  state: SyncState = 'waiting'
  private timer = 0
  private busy = false
  private again = false
  /** Server tiklashni rad etgan: sahifa qayta ochilguncha yana so'ralmaydi. */
  private refused = false

  constructor(readonly id: string, private readonly save: Save, private readonly changed: () => void) {
    const a = known(id)
    if (a?.state === 'taken' || a?.state === 'stranger') this.state = a.state
    window.addEventListener('online', () => this.soon(0))
    window.addEventListener('pagehide', () => this.last())
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.last() })
    this.soon(0)
  }

  soon(ms = REST_MS): void {
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => void this.push(), ms)
  }

  private show(state: SyncState): void {
    if (this.state === state) return
    this.state = state
    this.changed()
  }

  async push(): Promise<void> {
    if (this.busy) { this.again = true; return }
    this.busy = true
    clearTimeout(this.timer)
    try {
      for (let i = 0; i < 4 && (await this.once()); i++);
    } finally {
      this.busy = false
      if (this.again) { this.again = false; this.soon() }
    }
  }

  /** Bitta so'rov; yana biri kerak bo'lsa — true. */
  private async once(): Promise<boolean> {
    const { id } = this
    const a = known(id)
    if (!a || a.state === 'taken') { if (a) this.show('taken'); return false }
    if (a.state === 'stranger') return this.back()
    const now = outgoing(id)
    if (a.state === 'new' && a.proof) {
      const reply = await ask({ do: 'join', id, login: a.login, proof: a.proof, data: now })
      if (!reply) return this.wait()
      if (reply.why === 'taken') { change(id, { state: 'taken' }); this.show('taken'); return false }
      if (!reply.ok) return this.wait()
      setBase(id, reply.account?.data ?? now)
      change(id, { state: undefined, proof: undefined, rev: reply.rev ?? 1, line: reply.line })
      return true
    }
    // Oldingi yuborishning javobi kelmagan bo'lsa, avval u yetib borgan-bormagani so'raladi.
    const asking = this.sent() !== null
    const data = asking ? {} : differs(now, baseOf(id))
    const some = Object.keys(data).length > 0
    if (some) this.show('saving')
    const reply = await ask({ do: 'save', id, rev: a.rev, data, mark: some ? this.mark(now) : '' })
    if (!reply) return this.wait()
    if (reply.ok) {
      if (asking) { store.remove('sent'); return true }
      if (some) setBase(id, { ...baseOf(id), ...now })
      const perks = JSON.stringify([a.pass, a.cars, a.owner]) !== JSON.stringify([reply.perks?.pass, reply.perks?.cars, reply.perks?.owner])
      change(id, { rev: reply.rev ?? a.rev, ...(reply.perks ? { pass: reply.perks.pass, cars: reply.perks.cars, owner: reply.perks.owner } : {}) })
      store.remove('sent')
      if (reply.perks && perks) this.changed()
      this.show('saved')
      return false
    }
    if (reply.why === 'stranger') return this.back()
    if (reply.why !== 'conflict' || !reply.account) return this.wait()
    // Boshqa qurilmada ham o'ynalgan: ikkalasi birlashadi va qayta yuboriladi.
    const { data: theirs, rev, marks } = reply.account
    const sent = this.sent()
    const base = sent && marks.includes(sent.mark) ? sent.data : sharedBase(reply.account)
    const mine = outgoing(id)
    const all = mergeEntries(base, mine, theirs)
    if (!fill(id, all)) return this.wait()
    if (all.save !== mine.save) this.save.adopt(all.save)
    setBase(id, theirs)
    store.remove('sent')
    change(id, { rev, line: reply.account.line, pass: reply.account.pass, cars: reply.account.cars, owner: reply.account.owner })
    this.changed()
    return true
  }

  /** Server qurilmani tanimadi: akkauntni unutgan bo'lsa, u shu yerdagi nusxadan tiklanadi, bo'lmasa parol so'raladi. */
  private async back(): Promise<boolean> {
    const { id } = this
    const reply: ApiReply | null = this.refused ? { ok: false, why: 'stranger' } : await reopen(id, undefined, this.mark(outgoing(id)))
    if (!reply || reply.why === 'busy') return this.wait()
    if (reply.ok) { store.remove('sent'); return true }
    if (reply.why === 'taken') { this.show('taken'); return false }
    this.refused = true
    change(id, { state: 'stranger' })
    this.show('stranger')
    return false
  }

  private wait(): false {
    this.show(known(this.id)?.state === 'new' ? 'local' : 'waiting')
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => void this.push(), RETRY_MS)
    return false
  }

  /** Yuborishdan oldin nusxasi yozib qo'yiladi: javob kelmay qolsa, tanga ikki marta qo'shilmasligi uchun. */
  private mark(data: Entries): string {
    const mark = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('')
    store.set('sent', JSON.stringify({ mark, data }))
    return mark
  }

  private sent(): { mark: string; data: Entries } | null {
    try { return JSON.parse(peek(this.id, 'sent') ?? 'null') as { mark: string; data: Entries } | null } catch { return null }
  }

  /** Sahifa yopilyapti: javobini kutmasdan oxirgi holat yuboriladi. */
  private last(): void {
    const a = known(this.id)
    if (!a || a.state || this.busy || this.sent()) return
    const now = outgoing(this.id)
    const base = baseOf(this.id)
    const data = differs(now, base)
    if (!Object.keys(data).length || JSON.stringify(data).length > MAX_LAST) return
    const mark = this.mark(now)
    void ask({ do: 'save', id: this.id, rev: a.rev, data, mark }, 8000, true).then((reply) => {
      if (!reply?.ok) return this.soon()
      setBase(this.id, { ...base, ...now })
      change(this.id, { rev: reply.rev ?? a.rev })
      store.remove('sent')
    })
  }
}
