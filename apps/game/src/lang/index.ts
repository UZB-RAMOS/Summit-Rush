import { store } from '../store.ts'

export const LANGS = ['uz', 'ru', 'en'] as const
export type Lang = (typeof LANGS)[number]
export const LANG_NAME: Record<Lang, string> = { uz: 'Oʻzbekcha', ru: 'Русский', en: 'English' }
const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang)

/** Rus tili ko'proq tushunarli bo'lgan qo'shni tillar. */
const NEAR_RU = ['kk', 'ky', 'tg', 'be', 'uk', 'tt', 'hy', 'az', 'tk']

/** Til: tanlangani, saytdan kelgani, keyin qurilmaniki. */
export function detect(chosen: string | null, asked: string | null, device: readonly string[], zone: string, old: boolean): Lang {
  if (isLang(asked)) return asked
  if (isLang(chosen)) return chosen
  if (old) return 'uz' // uch tildan oldin o'ynagan odam o'zbekchaga o'rgangan
  const codes = device.map((l) => l.slice(0, 2).toLowerCase())
  // O'zbekistonda telefon ko'pincha inglizcha turadi, odam esa inglizcha gapirmaydi.
  if (codes[0] === 'en' && /Tashkent|Samarkand/.test(zone)) return codes.includes('ru') ? 'ru' : 'uz'
  for (const c of codes) {
    if (isLang(c)) return c
    if (NEAR_RU.includes(c)) return 'ru'
  }
  return 'en'
}

const inBrowser = typeof location !== 'undefined'
const asked = inBrowser ? new URLSearchParams(location.search).get('lang') : null
export const LANG: Lang = inBrowser
  ? detect(store.get('lang'), asked, navigator.languages ?? [navigator.language], Intl.DateTimeFormat().resolvedOptions().timeZone, store.get('save') !== null) : 'uz'
if (isLang(asked)) store.set('lang', asked)

let words: Record<string, string> = {}
/** Tanlangan tilning lug'ati: boshqa modullardan oldin chaqiriladi. */
export async function loadWords(): Promise<void> {
  if (inBrowser) document.documentElement.lang = LANG
  if (LANG === 'ru') words = (await import('./ru.ts')).default
  else if (LANG === 'en') words = (await import('./en.ts')).default
}

/** Matn o'zbekcha yoziladi va lug'atda shu matnning o'zi kalit bo'ladi. {n} o'rniga qiymat qo'yiladi. */
export function t(uz: string, vars?: Record<string, string | number>): string {
  const text = words[uz] ?? uz
  return vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all)) : text
}

/** Til almashsa sahifa qayta ochiladi: hamma yozuv bir tilda bo'ladi. */
export function chooseLang(to: string): void {
  if (!isLang(to) || to === LANG) return
  store.set('lang', to)
  const url = new URL(location.href)
  url.searchParams.delete('lang')
  history.replaceState(null, '', url)
  location.reload()
}

/** 0,5 — o'zbek va rus tilida, 0.5 — ingliz tilida. */
export const decimal = (v: number, digits = 0): string => (LANG === 'en' ? v.toFixed(digits) : v.toFixed(digits).replace('.', ','))
export const money = (n: number): string => String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, LANG === 'en' ? ',' : ' ')
