/** Akkaunt xizmati: POST /api, JSON. Parolning o'zi hech qachon yuborilmaydi, undan hisoblangan iz (proof) ketadi. */
export const LOGIN = /^[A-Za-z0-9_]{3,16}$/
export const PASSWORD_MIN = 6
export const PASSWORD_MAX = 64
/** Akkaunt yozuvlari: kalit va matn. */
export type Entries = Record<string, string>
export const ENTRY = /^(save|me|name|who|board|best:4|ghost:(?!seed)[\w:-]{1,30})$/
export const MAX_ENTRY = 60_000
/** Bitta akkauntning hamma yozuvi, belgi. */
export const MAX_ENTRIES = 240_000

export type ApiRequest = { device?: string } & (
  | { do: 'join'; id: string; login: string; proof: string; data: Entries }
  | { do: 'enter'; login: string; proof: string }
  /** Boshqa qurilmada parolsiz ochish: akkaunt ochiq turgan qurilma bir martalik kod oladi, ikkinchisi uni `code` bilan yuboradi. */
  | { do: 'link'; id: string }
  | { do: 'code'; code: string }
  /** Onlaynda login bilan ko'rinish uchun qisqa muddatli belgi. */
  | { do: 'ticket'; id: string }
  /** Serverda nimalar yoqilgan. */
  | { do: 'hello' }
  /** Google bilan kirish. `to` — shu qurilmadagi akkauntga ulash; `make` — hali akkaunt yo'q bo'lsa, ochiladigani. */
  | { do: 'google'; token: string; nonce: string; to?: string; make?: { id: string; login: string; data: Entries } }
  /** Server akkauntni unutgan: qurilma uni o'zidagi nusxadan qayta ochadi. Parol kerak emas, `lock` = sha256(iz + salt). */
  | { do: 'back'; id: string; login: string; salt: string; lock: string; data: Entries; mark: string }
  /** Shu qurilmaga bog'langan akkauntlar. */
  | { do: 'device' }
  /** `data` — faqat o'zgargan yozuvlar; bo'sh bo'lsa, yangilik bor-yo'qligi so'raladi. */
  | { do: 'save'; id: string; rev: number; data: Entries; mark: string }
  /** Sotilgan kod: Premium kodi shu mavsumni (oxirgi haftada keyingisini ham), mashina kodi o'sha mashinani ochadi. Bir marta ishlaydi. */
  | { do: 'redeem'; id: string; code: string }
  /** Yangi kodlar: faqat o'yin egasining akkauntiga (server sozlamasidagi OWNER_LOGIN). `car` — mashina kodi, bo'lmasa Premiumniki. */
  | { do: 'mint'; id: string; count: number; car?: string }
  | { do: 'leave'; id: string }
  | { do: 'pass'; id: string; old: string; proof: string }
  | { do: 'erase'; id: string; proof: string }
)
/** `nobody` — bunday login yo'q; `code` — bir martalik kod notog'ri yoki eskirgan; `fresh` — bu Google hisobida hali akkaunt yo'q; `google` — Google belgisi o'tmadi. */
export type ApiWhy = 'taken' | 'wrong' | 'busy' | 'bad' | 'conflict' | 'stranger' | 'nobody' | 'code' | 'fresh' | 'google'
/** `line` — akkaunt serverda har ochilganda yangi belgi: u almashgan bo'lsa, qurilmadagi oxirgi umumiy holat yaramaydi. */
/** `marks` — oxirgi qabul qilingan yuborishlar belgisi: javobi yo'lda yo'qolgan bo'lsa, qurilma shundan biladi. */
/** `google` — Google ulangan, `bare` — parol hali qo'yilmagan. */
/** Serverdagi huquqlar: `pass` — Premium olingan mavsumlar, `cars` — pulga olingan mashinalar, `owner` — o'yin egasi. Ularni faqat server beradi. */
export interface Perks { pass?: number[]; cars?: string[]; owner?: true }
export const PREMIUM_CODE_LENGTH = 12
export const MINT_MAX = 20
export interface AccountView extends Perks { id: string; login: string; rev: number; data: Entries; marks: string[]; line?: string; google?: true; bare?: true }
export interface ApiReply {
  ok: boolean
  why?: ApiWhy
  rev?: number
  line?: string
  account?: AccountView
  /** Google'dagi ilova raqami (ochiq qiymat); sozlanmagan bo'lsa yo'q. */
  google?: string
  accounts?: AccountView[]
  /** Bir martalik kod va u necha ms yaraydi. `lan` — server shu kompyuterda bo'lsa, uning uy tarmog'idagi manzili. */
  code?: string
  ms?: number
  ticket?: string
  /** `save` va `redeem` javobida: huquqlarning hozirgi holati. */
  perks?: Perks
  /** `redeem`: kod shu mashinani ochdi. */
  car?: string
  /** `mint`: yangi kodlar va hozirgacha berilgan-ishlatilganlari soni. */
  codes?: string[]
  made?: number
  used?: number
  lan?: string
  /** Yangi qurilma kaliti: faqat ilovaga beriladi, brauzerda u cookie'da turadi. */
  device?: string
}
