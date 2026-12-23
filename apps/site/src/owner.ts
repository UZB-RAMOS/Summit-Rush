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

/** O'yinni birinchi ochishda yuklanadigan hajm, MB (siqilgan). Sinov haqiqiy yig'ilgan nusxa bilan solishtiradi. */
export const DOWNLOAD_MB = 1.5
