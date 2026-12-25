import { sha256 } from '../hash.ts'
import { LANG, t } from '../lang/index.ts'
import { IN_APP, publicPlace } from '../place.ts'
import { store } from '../store.ts'
import { ask } from './accounts.ts'

/** Google'dan qaytgan kirish: belgi, uni boshlagan kalit va qaysi akkauntga ulanishi. */
export interface GoogleBack { token: string; nonce: string; to: string }

const WAY = 'sr:google'
const MINUTES = 20
const hex = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('')
/** Google ilovalar ichidagi oynada (WebView) kirishga ruxsat bermaydi: u yerda tugma ham chiqmaydi. */
const boxed = () => IN_APP || (typeof navigator !== 'undefined' && /; wv\)|Instagram|FBAN|FBAV/.test(navigator.userAgent))

let asked: Promise<string> | null = null
/** Oxirgi marta server aytgan ilova raqami: tugma kutmasdan chiqadi. */
export const googleReady = (): string => (boxed() ? '' : store.get('gid') ?? '')
/** Server Google bilan kirishni yoqqanmi: ilova raqami yoki bo'sh. */
export function googleId(): Promise<string> {
  if (boxed()) return Promise.resolve('')
  return (asked ??= ask({ do: 'hello' }).then((r) => {
    if (!r) { asked = null; return googleReady() }
    if (r.google) store.set('gid', r.google)
    else store.remove('gid')
    return r.google ?? ''
  }))
}

const home = () => (publicPlace() ?? '').replace(/index\.html$/, '')

/** Google sahifasi manzili. Kirishni shu qurilma boshlagani yozib qo'yiladi. `to` — ulanadigan akkaunt. */
export function googleUrl(id: string, to = ''): string {
  const way: Way = { state: hex(16), nonce: hex(32), to, hash: location.hash, until: Date.now() + MINUTES * 60_000 }
  try { localStorage.setItem(WAY, JSON.stringify(way)) } catch { /* xotira yopiq: qaytganda rad etiladi */ }
  const ask = new URLSearchParams({ client_id: id, redirect_uri: home(), response_type: 'id_token', scope: 'openid', nonce: sha256(way.nonce), state: way.state, prompt: 'select_account' })
  return `https://accounts.google.com/o/oauth2/v2/auth?${ask}`
}
export const goGoogle = (to = ''): void => void googleId().then((id) => { if (id) location.assign(googleUrl(id, to)) })

interface Way { state: string; nonce: string; to: string; hash: string; until: number }
function started(): Way | null {
  try {
    const way = JSON.parse(localStorage.getItem(WAY) ?? 'null') as Way | null
    localStorage.removeItem(WAY)
    return way
  } catch { return null }
}

/** Sahifa Google'dan qaytib ochilgan bo'lsa: belgi yoki `failed`; oddiy ochilishda null. Belgi manzilda qolmaydi. */
export function returned(): GoogleBack | 'failed' | null {
  const got = new URLSearchParams(location.hash.slice(1))
  if (!got.has('state')) return null
  const way = started()
  history.replaceState(null, '', location.pathname + location.search + (way?.hash ?? ''))
  const token = got.get('id_token')
  return way && token && way.state === got.get('state') && way.until > Date.now() ? { token, nonce: way.nonce, to: way.to } : 'failed'
}

/** Birinchi kirishda taklif qilinadigan nom: odam o'zi almashtirishi mumkin. */
export const suggest = (): string => `${LANG === 'uz' ? 'Poygachi' : 'Racer'}_${1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000)}`

const G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.480-1.450-.760-2.990-.760-4.590s.270-3.140.760-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>'
/** Google talabidagi oq tugma: oq fon, kulrang chiziq, rangli G. */
export const googleButton = (label = t('Google bilan kirish')): string => `<button type="button" class="google" data-google>${G}<span>${label}</span></button>`
