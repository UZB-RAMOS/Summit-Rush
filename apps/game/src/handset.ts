import { icon } from './symbols.ts'
import { t } from './lang/index.ts'
import { IN_APP } from './place.ts'

/** Telefon va planshet qulayliklari. Brauzer birortasini bilmasa, o'yin shusiz ham ishlayveradi. */
const touch = matchMedia('(pointer: coarse)').matches
const upright = matchMedia('(orientation: portrait)')
type Lockable = ScreenOrientation & { lock?: (to: string) => Promise<void> }

const canTurn = (): boolean => !!document.documentElement.requestFullscreen && 'lock' in (screen.orientation ?? {})

/** Telefon tik ushlangan: o'yin yopiq turadi. */
export const isUpright = (): boolean => touch && upright.matches
export function onUpright(f: () => void): void {
  if (touch) upright.addEventListener('change', () => { if (upright.matches) f() })
}
/** O'yin telefonda faqat yotiq holatda. Tik ushlansa, ustini shu oyna yopadi; bosilsa, Android ekranni o'zi yotqizadi. */
export function onlyWide(): void {
  if (!touch) return
  const b = document.createElement('button')
  b.id = 'turn'
  b.innerHTML = `${icon('phone')}<b>${t('Telefonni yotqizing')}</b><span>${canTurn() ? t('Oʻzi burilmasa, ekranga bosing') : t('Burilmasa, telefon sozlamasida ekran burilishini yoqing')}</span>`
  b.addEventListener('click', () => { asked = false; fill() })
  document.body.append(b)
  const cover = () => { document.getElementById('ui')!.inert = upright.matches }
  upright.addEventListener('change', cover)
  cover()
  // Birinchi bosishdayoq brauzer satri yo'qoladi: garaj ham to'liq ekranda.
  addEventListener('click', fill, { once: true, capture: true })
}

let asked = false
/** Birinchi bosishda va yo'lga chiqishda: ekran to'liq ochiladi va yotiq holatga qulflanadi. Odam to'liq ekrandan o'zi chiqsa, qayta majburlanmaydi. */
export function fill(): void {
  if (!touch || IN_APP || window.top !== window) return
  const turn = () => { void (screen.orientation as Lockable | undefined)?.lock?.('landscape').catch(() => {}) }
  if (document.fullscreenElement) return turn()
  if (asked || !document.documentElement.requestFullscreen) return
  asked = true
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(turn, () => {})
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
