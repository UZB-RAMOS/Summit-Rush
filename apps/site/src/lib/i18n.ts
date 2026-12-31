import { CAR_KEYS, CARS, ROUTES, type CarKey, type MapId } from '@sr/content'

export const LANGS = ['uz', 'ru', 'en'] as const
export type Lang = (typeof LANGS)[number]
/** Har matn uch tilda yonma-yon turadi: bittasi unutilsa, tip xato beradi. */
export type Text<T = string> = Record<Lang, T>

export const LANG_NAME: Text = { uz: 'O‘zbekcha', ru: 'Русский', en: 'English' }
export const LOCALE: Text = { uz: 'uz_UZ', ru: 'ru_RU', en: 'en_US' }

export const langPaths = () => LANGS.map((lang) => ({ params: { lang } }))
export const href = (lang: Lang, page = '') => `/${lang}/${page ? `${page}/` : ''}`
export const GAME = '/game/'
/** O'yin sahifa bilan bir tilda ochiladi. */
export const gameHref = (lang: Lang) => `${GAME}?lang=${lang}`

export const MAP_SLUG: Record<MapId, string> = {
  vodiy: 'yashil-vodiy', qum: 'qizil-qum', qor: 'oq-dovon', botqoq: 'botqoq-ormon', neft: 'neft-shahri', tuz: 'tuz-koli', samarqand: 'qadimiy-samarqand', shahar: 'tungi-shahar',
}
export const carHref = (lang: Lang, key: CarKey) => href(lang, `cars/${CARS[key].id}`)
export const mapHref = (lang: Lang, id: MapId) => href(lang, `maps/${MAP_SLUG[id]}`)

export const carPaths = () => LANGS.flatMap((lang) => CAR_KEYS.map((key) => ({ params: { lang, car: CARS[key].id }, props: { key } })))
export const mapPaths = () => LANGS.flatMap((lang) => ROUTES.map((r) => ({ params: { lang, map: MAP_SLUG[r.id] }, props: { id: r.id } })))

/** Son: o'zbek va rus tilida 1 100 va 0,5; ingliz tilida 1,100 va 0.5. */
export function num(lang: Lang, value: number, digits = 0): string {
  const [whole, part] = value.toFixed(digits).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, lang === 'en' ? ',' : '\u00a0')
  return part ? `${grouped}${lang === 'en' ? '.' : ','}${part}` : grouped
}
export const clock = (lang: Lang, s: number) => `${Math.floor(s / 60)}:${num(lang, s % 60, 1).padStart(4, '0')}`

const MONTHS: Text<string[]> = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
}
/** 2026-12-23 */
export function day(lang: Lang, iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const month = MONTHS[lang][m - 1]
  return lang === 'uz' ? `${y}-yil ${d}-${month}` : lang === 'ru' ? `${d} ${month} ${y} года` : `${month} ${d}, ${y}`
}

/** Ko'rsatish tartibi: avval boshidan ochiq xaritalar (o'yin menyusidagidek). */
export const SHOWN = [...ROUTES.filter((r) => !r.unlock), ...ROUTES.filter((r) => r.unlock)]
