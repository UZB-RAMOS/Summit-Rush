import type { CarKey } from '@sr/content'
import { ENTRY, LOGIN, MAX_ENTRIES, MAX_ENTRY, PASSWORD_MAX, PASSWORD_MIN, type AccountView, type ApiReply, type ApiRequest, type Entries } from '@sr/net'
import { proofOf, sha256 } from '../hash.ts'
import { mergeEntries } from '../merge.ts'
import { apiPlace, IN_APP } from '../place.ts'
import { parse, read, worth } from '../save.ts'
import { currentOwner, dump, fill, peek, store, useOwner, wipe } from '../store.ts'

/** Shu qurilmada kirilgan akkaunt. Parolning o'zi ham, serverga ketadigan izi ham (`proof`) saqlanmaydi: faqat `lock`. */
export interface Known {
  id: string
  login: string
  salt: string
  lock: string
  /** Parolsiz kiriladi; chiqilgan akkauntda false. */
  on: boolean
  rev: number
  /** new — serverga hali yetmagan, taken — login serverda band ekan, stranger — server parolni qayta so'rayapti. */
  state?: 'new' | 'taken' | 'stranger'
  /** Faqat server ochilguncha: akkaunt u yerda ro'yxatdan o'tgach o'chiriladi. */
  proof?: string
}
export type Why = 'login' | 'password' | 'taken' | 'wrong' | 'busy' | 'offline' | 'full'
export type Entered = { ok: true; login: string } | { ok: false; why: Why }

const NOW = 'sr:now'
const random = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('')
const isKnown = (v: unknown): v is Known => {
  const a = v as Known
  return !!a && typeof a === 'object' && /^[0-9a-f]{16}$/.test(a.id) && LOGIN.test(a.login) && typeof a.salt === 'string' && typeof a.lock === 'string'
}

export function accounts(): Known[] {
  try {
    const list: unknown = JSON.parse(store.get('accounts') ?? '[]')
    return Array.isArray(list) ? list.filter(isKnown) : []
  } catch { return [] }
}
const keepAll = (list: Known[]) => store.set('accounts', JSON.stringify(list))
export const known = (id: string): Known | undefined => accounts().find((a) => a.id === id)
/** Ro'yxat har safar qaytadan o'qiladi: boshqa oynada ham o'zgargan bo'lishi mumkin. */
export function change(id: string, to: Partial<Known>): void {
  keepAll(accounts().map((a) => (a.id === id ? (JSON.parse(JSON.stringify({ ...a, ...to })) as Known) : a)))
}
function remember(a: Known): boolean {
  return keepAll([...accounts().filter((x) => x.id !== a.id && x.login.toLowerCase() !== a.login.toLowerCase()), a])
}

/** Kartochkada ko'rinadigan ma'lumot. */
export interface Summary { id: string; login: string; on: boolean; coins: number; car: CarKey; cars: number; worth: number }
export function summary(id: string, login = '', on = true): Summary {
  const d = read(parse(peek(id, 'save')) ?? parse(peek(id, 'save:old')) ?? {})
  return { id, login, on, coins: d.coins, car: d.car, cars: Object.keys(d.cars).length, worth: worth(d) }
}
/** Qurilmadagi akkauntlar: boyligi ko'pi oldinda. */
export const ranked = (): Summary[] => accounts().map((a) => summary(a.id, a.login, a.on)).sort((a, b) => b.worth - a.worth)
/** Akkauntsiz o'ynalgan yutuq bormi. */
export const guestPlayed = (): boolean => peek('', 'save') !== null

/** Serverga so'rov; server yo'q, javob bermagan yoki boshqa narsa qaytargan bo'lsa — null. */
export async function ask(req: ApiRequest, wait = 8000, keepalive = false): Promise<ApiReply | null> {
  const place = apiPlace()
  if (!place) return null
  const device = IN_APP ? store.get('device') ?? undefined : undefined
  try {
    const res = await fetch(place, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...req, device }), signal: AbortSignal.timeout(wait), keepalive, credentials: IN_APP ? 'omit' : 'same-origin' })
    const reply = (await res.json()) as ApiReply
    if (typeof reply?.ok !== 'boolean') return null
    if (IN_APP && reply.device) store.set('device', reply.device)
    return reply
  } catch { return null }
}

/** Serverga ketadigan yozuvlar. Hammasi sig'masa, arvohlar qoladi: progress doim birinchi. */
export function outgoing(id: string): Entries {
  let room = MAX_ENTRIES * 0.9
  const list = Object.entries(dump(id)).filter(([k, v]) => ENTRY.test(k) && v.length <= MAX_ENTRY)
  return Object.fromEntries(list.sort(([a], [b]) => +a.startsWith('ghost:') - +b.startsWith('ghost:')).filter(([k, v]) => (room -= k.length + v.length) >= 0))
}
/** Oxirgi marta server bilan bir xil bo'lgan yozuvlar. */
export function baseOf(id: string): Entries | null {
  try { return JSON.parse(peek(id, 'base') ?? 'null') as Entries | null } catch { return null }
}
export function setBase(id: string, data: Entries | null): void {
  try { localStorage.setItem(`sr:u:${id}:base`, JSON.stringify(data)) } catch { /* xotira to'lgan: keyingi safar birlashadi */ }
}

/** Akkaunt shu oynada ochiladi. */
export function settle(id: string): void {
  useOwner(id)
  try { sessionStorage.setItem(NOW, id || 'mehmon') } catch { /* xotira yopiq */ }
  if (id) change(id, { on: true })
  else store.set('guest', '1')
}

/** Serverdan kelgan akkaunt qurilmaga yoziladi; shu yerdagi yuborilmagan yutuq bo'lsa, qo'shiladi. */
function land(view: AccountView, lock: { salt: string; lock: string }): boolean {
  const mine = outgoing(view.id)
  const all = Object.keys(mine).length ? mergeEntries(baseOf(view.id), mine, view.data) : view.data
  if (!fill(view.id, all)) return false
  setBase(view.id, view.data)
  return remember({ id: view.id, login: view.login, ...lock, on: true, rev: view.rev })
}
/** Server cookie orqali tanigan akkauntning paroli bu yerda noma'lum: uni faqat server tekshiradi. */
const UNKNOWN = 'server'
const wrongFor = (a: Known, proof: string) => a.lock !== UNKNOWN && sha256(proof + a.salt) !== a.lock
const lockFor = (proof: string) => { const salt = random(8); return { salt, lock: sha256(proof + salt) } }

const badLogin = (login: string, password: string): Why | null =>
  !LOGIN.test(login) ? 'login' : password.length < PASSWORD_MIN || password.length > PASSWORD_MAX ? 'password' : null

/** Yangi akkaunt. Akkauntsiz yig'ilgan hamma narsa unga ko'chadi. Server bo'lmasa ham ochiladi va keyin yuboriladi. */
export async function create(login: string, password: string): Promise<Entered> {
  const why = badLogin(login, password)
  if (why) return { ok: false, why }
  if (accounts().some((a) => a.login.toLowerCase() === login.toLowerCase())) return { ok: false, why: 'taken' }
  const proof = await proofOf(login, password)
  const id = random(8)
  const data = outgoing('')
  const reply = await ask({ do: 'join', id, login, proof, data })
  if (reply && !reply.ok) return { ok: false, why: reply.why === 'taken' ? 'taken' : reply.why === 'busy' ? 'busy' : 'login' }
  const guest = dump('')
  // Avval nusxasi olinadi, joyiga tushgani tekshiriladi, shundan keyingina eskisi o'chadi.
  const kept = fill(id, guest) && remember({ id, login, ...lockFor(proof), on: true, rev: reply?.rev ?? 0, ...(reply ? {} : { state: 'new', proof }) })
  if (!kept) { wipe(id); return { ok: false, why: 'full' } }
  if (reply) setBase(id, data)
  if (guest.save) {
    try { localStorage.setItem('sr:mehmon', guest.save) } catch { /* nusxa shart emas */ }
    wipe('')
  }
  settle(id)
  return { ok: true, login }
}

/** Bor akkauntga kirish: serverda, server bo'lmasa — shu qurilmaning o'zida. */
export async function enter(login: string, password: string): Promise<Entered> {
  if (!LOGIN.test(login) || !password) return { ok: false, why: 'wrong' }
  const proof = await proofOf(login, password)
  const here = accounts().find((a) => a.login.toLowerCase() === login.toLowerCase())
  const right = !!here && here.lock !== UNKNOWN && !wrongFor(here, proof)
  // Serverga hali yetmagan akkauntni server tanimaydi.
  const local = here?.state === 'new' || here?.state === 'taken'
  const reply = local && right ? null : await ask({ do: 'enter', login, proof })
  if (reply?.account) {
    if (here && here.id !== reply.account.id && local) return { ok: false, why: 'wrong' }
    if (!land(reply.account, lockFor(proof))) return { ok: false, why: 'full' }
    settle(reply.account.id)
    return { ok: true, login: reply.account.login }
  }
  if (reply && !reply.ok) return { ok: false, why: reply.why === 'busy' ? 'busy' : 'wrong' }
  if (!here || here.lock === UNKNOWN) return { ok: false, why: 'offline' }
  if (!right) return { ok: false, why: 'wrong' }
  settle(here.id)
  return { ok: true, login: here.login }
}

/** Parolsiz: shu qurilmada chiqilmagan akkaunt. */
export function resume(id: string): boolean {
  if (!known(id)?.on) return false
  settle(id)
  return true
}

/** Chiqish: yozuvlar qurilmada qoladi, lekin keyingi safar parol so'raladi. */
export function leave(id: string): void {
  change(id, { on: false })
  try { sessionStorage.removeItem(NOW) } catch { /* xotira yopiq */ }
  store.remove('guest')
  void ask({ do: 'leave', id }, 4000, true)
}

export async function changePassword(id: string, old: string, fresh: string): Promise<Entered> {
  const a = known(id)
  if (!a) return { ok: false, why: 'wrong' }
  if (fresh.length < PASSWORD_MIN || fresh.length > PASSWORD_MAX) return { ok: false, why: 'password' }
  const [before, after] = [await proofOf(a.login, old), await proofOf(a.login, fresh)]
  if (wrongFor(a, before)) return { ok: false, why: 'wrong' }
  if (a.state === 'new' || a.state === 'taken') change(id, { ...lockFor(after), proof: after })
  else {
    const reply = await ask({ do: 'pass', id, old: before, proof: after })
    if (!reply) return { ok: false, why: 'offline' }
    if (!reply.ok) return { ok: false, why: reply.why === 'busy' ? 'busy' : 'wrong' }
    change(id, lockFor(after))
  }
  return { ok: true, login: a.login }
}

/** Serverda band ekan: akkaunt boshqa login oladi, yutuq o'zgarmaydi. */
export async function relogin(id: string, login: string, password: string): Promise<Entered> {
  const why = badLogin(login, password)
  if (why) return { ok: false, why }
  if (accounts().some((a) => a.id !== id && a.login.toLowerCase() === login.toLowerCase())) return { ok: false, why: 'taken' }
  const proof = await proofOf(login, password)
  const data = outgoing(id)
  const reply = await ask({ do: 'join', id, login, proof, data })
  if (!reply) return { ok: false, why: 'offline' }
  if (!reply.ok) return { ok: false, why: reply.why === 'taken' ? 'taken' : reply.why === 'busy' ? 'busy' : 'login' }
  change(id, { login, ...lockFor(proof), rev: reply.rev ?? 1, state: undefined, proof: undefined })
  setBase(id, data)
  return { ok: true, login }
}

/** Akkaunt butunlay o'chadi: serverdan ham, qurilmadan ham. */
export async function erase(id: string, password: string): Promise<Entered> {
  const a = known(id)
  if (!a) return { ok: false, why: 'wrong' }
  const proof = await proofOf(a.login, password)
  if (wrongFor(a, proof)) return { ok: false, why: 'wrong' }
  if (a.state !== 'new' && a.state !== 'taken') {
    const reply = await ask({ do: 'erase', id, proof })
    if (!reply) return { ok: false, why: 'offline' }
    if (!reply.ok) return { ok: false, why: reply.why === 'busy' ? 'busy' : 'wrong' }
  }
  keepAll(accounts().filter((x) => x.id !== id))
  wipe(id)
  useOwner('')
  try { sessionStorage.removeItem(NOW) } catch { /* xotira yopiq */ }
  store.remove('guest')
  return { ok: true, login: a.login }
}

/**
 * O'yin ochilganda kim o'ynaydi. Tartibi: shu oynada tanlangani, qurilmadagi eng zo'r akkaunt, akkauntsiz o'yinchi,
 * server eslab qolgan qurilma. Hech biri bo'lmasa — null: kirish oynasi chiqadi.
 */
export async function find(): Promise<{ login: string; greet: boolean } | null> {
  let now: string | null = null
  try { now = sessionStorage.getItem(NOW) } catch { /* xotira yopiq */ }
  if (now === 'mehmon') { settle(''); return { login: '', greet: false } }
  if (now && resume(now)) return { login: known(now)!.login, greet: false }
  const best = ranked().find((a) => a.on)
  if (best && resume(best.id)) return { login: best.login, greet: true }
  if (store.get('guest') === '1') { settle(''); return { login: '', greet: false } }
  if (accounts().length) return null
  const reply = await ask({ do: 'device' }, 1500)
  for (const view of reply?.accounts ?? []) land(view, { salt: random(8), lock: UNKNOWN })
  const back = ranked().find((a) => a.on)
  return back && resume(back.id) ? { login: back.login, greet: true } : null
}

export const signedIn = (): Known | undefined => (currentOwner() ? known(currentOwner()) : undefined)
