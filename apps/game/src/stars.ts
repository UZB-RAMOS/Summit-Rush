import { STAR, STAR_COINS, STAR_TIME, type Route } from '@sr/content'
import { t } from './lang/index.ts'
import { coin } from './menu.ts'
import { icon } from './symbols.ts'

export const star = '<svg class="star" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.200l2.700 5.700 6.200.8-4.600 4.300 1.200 6.200L10 15.200l-5.500 3 1.200-6.200L1.100 7.700l6.200-.8z"/></svg>'
const ORDER = [STAR.finish, STAR.coins, STAR.time]
const short = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

/** Faqat yulduzlar: xarita kartasi uchun. */
export const starRow = (bits: number): string => `<span class="stars">${ORDER.map((b) => `<i${bits & b ? ' class="on"' : ''}>${star}</i>`).join('')}</span>`

/** Yulduzlar va har biri nima uchun berilishi. `fresh` — shu yurishda olinganlari. */
export function goals(route: Route, bits: number, fresh = 0): string {
  const one = (bit: number, sign: string, name: string, text: string) =>
    `<span class="${bits & bit ? 'on' : ''}${fresh & bit ? ' new' : ''}" title="${name}">${star}${sign}<b>${text}</b><span class="sr">${name}, ${t(bits & bit ? 'olingan' : 'hali olinmagan')}. </span></span>`
  return `<span class="goals">${one(STAR.finish, icon('finish'), t('Marraga yeting'), t('Marra'))}${one(STAR.coins, coin, t('Yoʻldagi tangalarning {n} foizini yigʻing', { n: STAR_COINS * 100 }), `${STAR_COINS * 100}%`)}${one(STAR.time, icon('clock'), t('{time} ichida marraga yeting', { time: short(STAR_TIME[route.id]) }), short(STAR_TIME[route.id]))}</span>`
}
