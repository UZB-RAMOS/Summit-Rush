import { SOUM, type CarKey } from '@sr/content'
import { t } from './lang/index.ts'

/**
 * O'yin qayerda ochilgan va uni boshqalarga qanday havola bilan berish mumkin.
 * Android ilovasida sahifa telefonning o'zida turadi (https://localhost): bu manzil na havolaga, na serverga yaraydi.
 */
export const IN_APP = import.meta.env.VITE_APP === '1' || (typeof location !== 'undefined' && location.host === 'appassets.androidplatform.net')
/** Do'kon nusxasi (npm run nashr): bir kishilik, internetsiz. Akkaunt, do'stlar, onlayn va Premium sotuvi ko'rinmaydi. */
export const SOLO = import.meta.env.VITE_SOLO === '1'

/** Mashinaning so'mdagi narxi; 0 — tangaga olinadi. Do'kon nusxasida sotuv yo'q, hammasi tangaga. */
export const soumOf = (car: CarKey): number => (SOLO ? 0 : SOUM[car] ?? 0)

/** Ilova uchun saytning manzili, masalan https://domen.uz. Server ochilguncha bo'sh. */
const site = ((import.meta.env.VITE_SITE as string | undefined) ?? '').replace(/\/+$/, '')

/** O'yinning boshqalar ocha oladigan manzili. Yo'q bo'lsa null: unda havola o'rniga faqat kod beriladi. */
export function publicPlace(): string | null {
  if (SOLO) return null
  if (IN_APP) return site ? `${site}/game/` : null
  return window.top === window && location.protocol.startsWith('http') ? location.origin + location.pathname : null
}

/** Serversiz nusxa: VITE_ONLINE=off bilan yig'iladi. */
const ALONE = SOLO || import.meta.env.VITE_ONLINE === 'off'

/** Server boshqa manzilda (ilova, GitHub Pages): u yerga cookie bormaydi, qurilma kaliti shu yerda saqlanadi. */
export const APART = IN_APP || /^wss?:/.test((import.meta.env.VITE_ONLINE as string | undefined) ?? '')

/** Onlayn server manzili. Boshqa joyda tursa, yig'ishda VITE_ONLINE beriladi. */
export function serverPlace(): string | null {
  if (ALONE) return null
  const set = import.meta.env.VITE_ONLINE as string | undefined
  if (set) return set
  const place = publicPlace()
  return place && `${new URL(place).origin.replace(/^http/, 'ws')}/ws`
}

/** Hisob xizmati manzili (akkauntlar); server yo'q joyda — null. */
export function apiPlace(): string | null {
  const ws = serverPlace()
  return ws && ws.replace(/^ws/, 'http').replace(/\/ws$/, '/api')
}

/** Server yo'q joyda chiqadigan izoh. */
export const noServer = (what: string): string => t(IN_APP || ALONE
  ? '{what} hozircha ishlamaydi: oʻyin serveri hali ochilmagan. Qolgan hamma narsa internetsiz ham ishlaydi.'
  : '{what} bu yerda ishlamaydi: oʻyin boshqa sahifa ichida ochilgan va serverga ulana olmaydi. Oʻyinni oʻz manzilida oching.', { what })
