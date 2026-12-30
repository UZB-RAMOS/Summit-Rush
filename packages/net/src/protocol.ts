import { CAR_KEYS, MAX_LEVEL, partPrice, ROUTES, SLOTS, type CarKey, type Levels, type MapId, type Style } from '@sr/content'
import { isName, PHRASES, type Name, type WordName } from './names.ts'

/** Xabarlar shakli o'zgarsa oshiriladi: eski sahifa ochiq qolgan o'yinchi yangilashni so'raydi. */
export const PROTOCOL = 5
export const MAX_PLAYERS = 6
/** Joylar soniyasiga shuncha marta yuboriladi. */
export const FRAME_HZ = 20
/** Eng katta xabar. Eng uzun yurish yozuvi ham bundan ancha kichik. */
export const MAX_MESSAGE = 64 * 1024
/** Xona kodi: adashtiradigan belgi (0/O, 1/I) va unli yo'q, shuning uchun so'z ham chiqib qolmaydi. */
export const CODE_LETTERS = '23456789BCDFGHJKLMNPQRSTVWXZ'
export const CODE_LENGTH = 4
/** O'rin uchun tanga. Faqat kompyuter bilan poygada yarmi. */
export const PRIZES = [600, 400, 300, 200, 150, 100]
/** Do'st kodi: xona kodidan uzunroq, shuning uchun taxmin qilib topib bo'lmaydi. */
export const FRIEND_CODE_LENGTH = 6
export const MAX_FRIENDS = 50
/** Bitta do'stdan keladigan kunlik sovg'a, tanga. */
export const FRIEND_GIFT = 50
/** O'rin raqamlari ranglari: nom, nuqta va mashina bir xil rangda. */
export const SLOT_COLORS = [0xe0312a, 0x2f7de0, 0xf0b429, 0x29a35a, 0xa44ddb, 0xf07a2a]

export interface Ride { car: CarKey; levels: Levels; style: Style }

export interface NetCourse {
  map: MapId
  seed: number
  length: number
  hard: number
  /** Tanga ko'paytirgichi. */
  bonus: number
}

export type Result = 'racing' | 'finished' | 'crashed' | 'empty' | 'left' | 'out'
export interface Row {
  id: number
  slot: number
  name: Name
  bot: boolean
  metres: number
  /** Marragacha yoki to'xtaguncha vaqt, ms. */
  ms: number
  /** 'out' — yurish tekshiruvdan o'tmadi. */
  result: Result
}

/** pal — do'stlar bo'limini yoqqan: xonaning o'zidan do'stlikka taklif qilsa bo'ladi. */
export interface Member { id: number; slot: number; name: Name; bot: boolean; car: CarKey; host: boolean; away: boolean; racing: boolean; pal: boolean }
export interface RoomView {
  code: string
  /** Hamma kira oladigan tez poyga. */
  open: boolean
  members: Member[]
  racing: boolean
  /** Poyga boshlanishigacha, ms; null — hali yig'ilyapti. */
  startsIn: number | null
  map: MapId | 'any'
  bots: boolean
}
export interface BoardRow { place: number; name: Name; metres: number; ms: number }

/** off — onlayn emas, menu — garajda, solo — yakka yuryapti, room — xonada kutyapti, race — onlayn poygada. */
export type FriendState = 'off' | 'menu' | 'solo' | 'room' | 'race'
export interface Friend {
  code: string
  name: Name
  car: CarKey
  state: FriendState
  /** Uning xonasiga hozir kirsa bo'ladi. */
  free: boolean
  /** Shu daqiqadagi raqami (xonadagi a'zoni tanish uchun); onlayn bo'lmasa — 0. */
  id: number
  /** Necha kun oldin kirgan: 0 — bugun. */
  ago: number
  /** Birga yurilgan poygalar hisobi: mening va uning g'alabalari. */
  score: [mine: number, theirs: number]
  /** Har xaritadagi rekordi, metr (ROUTES tartibida). */
  best: number[]
  /** Bugun unga sovg'a yuborilgan. */
  gave: boolean
}
export interface Pals {
  code: string
  list: Friend[]
  /** Do'stlashmoqchi bo'lganlar. */
  asks: { code: string; name: Name }[]
  /** Men yuborgan, javobi kutilayotgan so'rovlar. */
  sent: { code: string; name: Name }[]
  /** Olinmagan sovg'alar soni. */
  gifts: number
}

export type ClientMessage =
  | { t: 'hello'; v: number; physics: number; name: WordName; key?: string }
  | { t: 'name'; name: WordName }
  /** Akkaunt egasi ekanini isbotlaydi: belgini /api beradi (`do: 'ticket'`). */
  | { t: 'sign'; ticket: string }
  | { t: 'quick' } | { t: 'open' } | { t: 'join'; code: string } | { t: 'leave' } | { t: 'start' }
  | { t: 'setup'; map: MapId | 'any'; bots: boolean }
  | { t: 'ride'; ride: Ride }
  | { t: 'say'; n: number }
  | { t: 'done'; code: string }
  /** To'r raketasi: `to` — nishondagi o'yinchi. */
  | { t: 'fire'; to: number }
  | { t: 'ping'; at: number }
  | { t: 'board'; day: number; who?: string }
  | { t: 'submit'; day: number; who: string; code: string }
  | { t: 'ghost'; day: number; place: number }
  /** Do'stlar bo'limini yoqadi: `key` — shu qurilmada yaratilgan tasodifiy kalit. */
  | { t: 'me'; key: string }
  | { t: 'about'; car: CarKey; best: number[]; solo: boolean }
  /** Do'stlikka taklif: kod bilan yoki shu xonadagi a'zo raqami bilan. */
  | { t: 'ask'; code: string } | { t: 'ask'; id: number }
  | { t: 'answer'; code: string; yes: boolean }
  | { t: 'unfriend' | 'invite' | 'follow' | 'gift'; code: string }
  | { t: 'gifts' }
  /** Do'stlar bo'limidagi hamma ma'lumotimni o'chir. */
  | { t: 'forget' }

/** Nega bajarilmadi: matni o'yinda yoziladi. */
export type Refusal = 'old' | 'no-room' | 'full' | 'busy' | 'bad-run' | 'late' | 'no-ghost' | 'no-pal' | 'self' | 'many' | 'away'
export type ServerMessage =
  | { t: 'welcome'; id: number; key: string; now: number; online: number; lan?: string; place?: string }
  | { t: 'pong'; at: number; now: number; online: number }
  | { t: 'room'; room: RoomView }
  | { t: 'left' }
  /** Tayyor ism band ekan: server boshqasini berdi. */
  | { t: 'named'; name: WordName }
  | { t: 'go'; at: number; course: NetCourse; cars: (Ride & { id: number; slot: number; name: Name; bot: boolean })[] }
  | { t: 'table'; rows: Row[]; final: boolean }
  | { t: 'said'; id: number; n: number }
  /** Raketa uchdi: `tick` — poyga boshidan hisoblangan qadam, shunda nishon to'rga o'raladi. */
  | { t: 'web'; from: number; to: number; tick: number }
  | { t: 'no'; why: Refusal }
  | { t: 'board'; day: number; total: number; rows: BoardRow[]; mine: BoardRow | null }
  | { t: 'ghost'; day: number; place: number; name: Name; code: string }
  /** null — do'stlar bo'limi o'chirildi. */
  | { t: 'pals'; pals: Pals | null }
  | { t: 'asked'; name: Name; friend: boolean }
  | { t: 'invited'; code: string; name: Name; room: string }
  | { t: 'invitation'; code: string }
  | { t: 'got'; count: number }

const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max
const isKey = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v)
const isCode = (v: unknown): v is string => typeof v === 'string' && v.length >= 16 && v.length < MAX_MESSAGE && /^[\w-]+$/.test(v)
const isFriendCode = (v: unknown): v is string => typeof v === 'string' && v.length <= 24
const isMap = (v: unknown): v is MapId | 'any' => v === 'any' || ROUTES.some((r) => r.id === v)

export function isRide(v: unknown): v is Ride {
  if (!v || typeof v !== 'object') return false
  const { car, levels, style } = v as Record<string, unknown>
  return CAR_KEYS.includes(car as CarKey) && Array.isArray(levels) && levels.length === 5 && levels.every((l) => isInt(l, 0, MAX_LEVEL))
    && !!style && typeof style === 'object' && SLOTS.every((s) => {
      const id = (style as Record<string, unknown>)[s]
      return id === '' || (typeof id === 'string' && partPrice(s, id) !== null)
    })
}

/** Begona matnni o'qiydi: shakli to'g'ri kelmasa — null. Faqat kerakli maydonlar olinadi. */
export function readClient(text: string): ClientMessage | null {
  let m: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(text)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    m = parsed as typeof m
  } catch {
    return null
  }
  switch (m.t) {
    case 'hello': return isInt(m.v, 0, 1e6) && isInt(m.physics, 0, 1e6) && isName(m.name) && (m.key === undefined || isKey(m.key)) ? { t: 'hello', v: m.v, physics: m.physics, name: m.name, ...(m.key ? { key: m.key } : {}) } : null
    case 'name': return isName(m.name) ? { t: 'name', name: m.name } : null
    case 'fire': return isInt(m.to, -MAX_PLAYERS, 1e9) ? { t: 'fire', to: m.to } : null
    case 'sign': return isKey(m.ticket) ? { t: 'sign', ticket: m.ticket } : null
    case 'quick': case 'open': case 'leave': case 'start': return { t: m.t }
    case 'join': return typeof m.code === 'string' && m.code.length <= 12 ? { t: 'join', code: cleanCode(m.code) } : null
    case 'setup': return isMap(m.map) && typeof m.bots === 'boolean' ? { t: 'setup', map: m.map, bots: m.bots } : null
    case 'ride': return isRide(m.ride) ? { t: 'ride', ride: { car: m.ride.car, levels: m.ride.levels, style: Object.fromEntries(SLOTS.map((s) => [s, (m.ride as Ride).style[s]])) as Style } } : null
    case 'say': return isInt(m.n, 0, PHRASES.length - 1) ? { t: 'say', n: m.n } : null
    case 'done': return isCode(m.code) ? { t: 'done', code: m.code } : null
    case 'ping': return typeof m.at === 'number' && Number.isFinite(m.at) ? { t: 'ping', at: m.at } : null
    case 'board': return isInt(m.day, 0, 1e6) && (m.who === undefined || isKey(m.who)) ? { t: 'board', day: m.day, ...(m.who ? { who: m.who } : {}) } : null
    case 'submit': return isInt(m.day, 0, 1e6) && isKey(m.who) && isCode(m.code) ? { t: 'submit', day: m.day, who: m.who, code: m.code } : null
    case 'ghost': return isInt(m.day, 0, 1e6) && isInt(m.place, 1, 100) ? { t: 'ghost', day: m.day, place: m.place } : null
    case 'me': return isKey(m.key) ? { t: 'me', key: m.key } : null
    case 'about': return CAR_KEYS.includes(m.car as CarKey) && typeof m.solo === 'boolean' && Array.isArray(m.best) && m.best.length === ROUTES.length && m.best.every((b, i) => isInt(b, 0, ROUTES[i].length))
      ? { t: 'about', car: m.car as CarKey, best: [...m.best as number[]], solo: m.solo } : null
    case 'ask': return isInt(m.id, 1, 1e9) ? { t: 'ask', id: m.id } : isFriendCode(m.code) ? { t: 'ask', code: cleanFriendCode(m.code) } : null
    case 'answer': return isFriendCode(m.code) && typeof m.yes === 'boolean' ? { t: 'answer', code: cleanFriendCode(m.code), yes: m.yes } : null
    case 'unfriend': case 'invite': case 'follow': case 'gift': return isFriendCode(m.code) ? { t: m.t, code: cleanFriendCode(m.code) } : null
    case 'gifts': case 'forget': return { t: m.t }
    default: return null
  }
}

/** Kod qo'lda yoziladi: kichik harf va bo'shliq kechiriladi. */
export const cleanCode = (text: string): string => text.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, CODE_LENGTH)
export const cleanFriendCode = (text: string): string => text.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, FRIEND_CODE_LENGTH)
