import { BRAND } from '@sr/content'
import { OWNER, TELEGRAM } from '../owner.ts'
import { GAME, href, type Lang } from './i18n.ts'

const url = (path: string, site: URL | undefined) => new URL(path, site).href
export const person = { '@type': 'Person', name: OWNER.name, url: TELEGRAM }

/** O'yin haqidagi tuzilgan ma'lumot. Baho va o'yinchilar soni yo'q: ular hali mavjud emas. */
export const game = (lang: Lang, site: URL | undefined, description: string) => ({
  '@type': 'VideoGame', '@id': url('/#game', site), name: BRAND.name, description, url: url(href(lang), site),
  image: url('/og/home.jpg', site), genre: 'Racing', playMode: 'SinglePlayer', inLanguage: 'uz',
  gamePlatform: 'Web browser', applicationCategory: 'Game', operatingSystem: 'Any', author: person,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', url: url(GAME, site) },
})
