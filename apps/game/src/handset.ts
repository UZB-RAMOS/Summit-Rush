import { IN_APP } from './place.ts'

/** Telefon va planshet qulayliklari. Brauzer birortasini bilmasa, o'yin shusiz ham ishlayveradi. */
const touch = matchMedia('(pointer: coarse)').matches
const small = Math.min(screen.width, screen.height) < 600
type Lockable = ScreenOrientation & { lock?: (to: string) => Promise<void> }

let asked = false
/** Yo'lga chiqishda: ekran to'liq ochiladi, telefon yotqizilgan holatga o'tadi. Odam to'liq ekrandan o'zi chiqsa, qayta majburlanmaydi. */
export function fill(): void {
  if (!touch || IN_APP || window.top !== window) return
  const turn = () => { if (small) void (screen.orientation as Lockable | undefined)?.lock?.('landscape').catch(() => {}) }
  if (document.fullscreenElement) return turn()
  if (asked || !document.documentElement.requestFullscreen) return
  asked = true
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(turn, () => {})
}
/** Garajda telefonni istagancha ushlash mumkin. */
export function loosen(): void {
  if (touch && document.fullscreenElement) try { screen.orientation?.unlock() } catch { /* qulf yo'q edi */ }
}

/** Qisqa titrash: zarba, toza qo'nish, benzin. */
export function buzz(ms: number): void {
  if (touch) navigator.vibrate?.(ms)
}

let lamp: WakeLockSentinel | null = null
let wanted = false
/** Yurish paytida ekran o'chib qolmaydi. */
export function awake(on: boolean): void {
  if (wanted === on) return
  wanted = on
  if (!on) { void lamp?.release(); lamp = null; return }
  navigator.wakeLock?.request('screen').then((l) => {
    if (!wanted) return void l.release()
    lamp = l
    l.addEventListener('release', () => { if (lamp === l) lamp = null })
  }, () => {})
}

/** Brauzer joy yetmaganda o'yin yozuvini o'chirib yubormasin. Firefox buni odamdan so'raydi, shuning uchun u yerda so'ralmaydi. */
export function keepStore(): void {
  if (!/firefox/i.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {})
}
