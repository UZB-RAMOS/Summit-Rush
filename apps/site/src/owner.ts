import type { Text } from './lib/i18n.ts'

/**
 * Saytda ko'rinadigan shaxsiy ma'lumot va manzil faqat shu yerda.
 * Sayt internetga chiqishidan oldin egasi tasdiqlaydi.
 */
export const OWNER = {
  name: 'Javohir',
  telegram: 'Javohirbek_10_03',
}
export const TELEGRAM = `https://t.me/${OWNER.telegram}`

/** Haqiqiy domen bilan yig'ilganmi: aks holda qidiruv tizimlari sahifani olmasin. */
export const IS_LIVE = Boolean(process.env.SITE_URL)

/** Server turgan joy: maxfiylik sahifasida faqat haqiqiy domen bilan yig'ilganda yoziladi. Boshqa joyga ko'chsa, SERVER_AT (yig'ishda) va PLACE (serverda) to'g'rilanadi. */
export const SERVER_PLACE: Text = process.env.SERVER_AT === 'frankfurt'
  ? { uz: 'Frankfurt, Germaniya', ru: 'Франкфурт, Германия', en: 'Frankfurt, Germany' }
  : { uz: 'Toshkent, O‘zbekiston', ru: 'Ташкент, Узбекистан', en: 'Tashkent, Uzbekistan' }

/** O'yinni birinchi ochib, birinchi yo'lga chiqquncha yuklanadigan hajm, MB (siqilgan). Sinov haqiqiy yig'ilgan nusxa bilan solishtiradi. */
export const DOWNLOAD_MB = 2.3
