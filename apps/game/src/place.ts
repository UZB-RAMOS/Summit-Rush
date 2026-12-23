/**
 * O'yin qayerda ochilgan va uni boshqalarga qanday havola bilan berish mumkin.
 * Android ilovasida sahifa telefonning o'zida turadi (https://localhost): bu manzil na havolaga, na serverga yaraydi.
 */
export const IN_APP = import.meta.env.VITE_APP === '1'

/** Ilova uchun saytning manzili, masalan https://domen.uz. Server ochilguncha bo'sh. */
const site = ((import.meta.env.VITE_SITE as string | undefined) ?? '').replace(/\/+$/, '')

/** O'yinning boshqalar ocha oladigan manzili. Yo'q bo'lsa null: unda havola o'rniga faqat kod beriladi. */
export function publicPlace(): string | null {
  if (IN_APP) return site ? `${site}/game/` : null
  return window.top === window && location.protocol.startsWith('http') ? location.origin + location.pathname : null
}

/** Onlayn server manzili. Boshqa joyda tursa, yig'ishda VITE_ONLINE beriladi. */
export function serverPlace(): string | null {
  const set = import.meta.env.VITE_ONLINE as string | undefined
  if (set) return set
  const place = publicPlace()
  return place && `${new URL(place).origin.replace(/^http/, 'ws')}/ws`
}

/** Server yo'q joyda chiqadigan izoh. */
export const noServer = (what: string, there: string): string => IN_APP
  ? `${what} hozircha ishlamaydi: oʻyin serveri hali ochilmagan. Qolgan hamma narsa internetsiz ham ishlaydi.`
  : `${there} ${what[0].toLowerCase() + what.slice(1)} ishlamaydi: oʻyin boshqa sahifa ichida ochilgan va serverga ulana olmaydi. Oʻyinni oʻz manzilida oching.`
