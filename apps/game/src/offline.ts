import { IN_APP, SOLO } from './place.ts'

/** O'yinni to'liq yuklab olish: hamma fayl brauzer xotirasiga tushadi, keyin o'yin internetsiz ham ochiladi. Ro'yxat va xizmatchi: tools/offline.ts */
export type Offline = { step: 'none' | 'ready' | 'failed' | 'full' } | { step: 'loading'; part: number }
interface List { version: string; files: [string, number][] }
type Install = Event & { prompt(): Promise<unknown> }

const HOME = new URL('./', location.href.split(/[?#]/)[0]).href
/** Ilovada hammasi telefonning o'zida; boshqa sahifa ichida va ishlab chiqishda xizmatchi yo'q. */
export const CAN_LOAD = !IN_APP && !SOLO && !import.meta.env.DEV && 'serviceWorker' in navigator && 'caches' in window && window.top === window
const key = (name: string) => HOME + (name === 'index.html' ? '' : name)

let now: Offline = { step: 'none' }
let size = 0
let install: Install | null = null
const watchers = new Set<(s: Offline) => void>()
const tell = (s: Offline) => { now = s; for (const f of watchers) f(s) }
export const offlineState = (): Offline => now
/** Yuklab olinadigan hajm, MB; ro'yxat hali kelmagan bo'lsa 0. */
export const offlineSize = (): number => Math.max(1, Math.round(size / 1e6)) * +(size > 0)
export function onOffline(f: (s: Offline) => void): () => void { watchers.add(f); f(now); return () => watchers.delete(f) }
/** Bosh ekranga qo'yilgan holda ochilgan. */
export const installed = (): boolean => matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement || matchMedia('(display-mode: standalone)').matches || !!(navigator as Navigator & { standalone?: boolean }).standalone
/** Bosh ekranga qo'yish taklifi; brauzer qo'llab-quvvatlamasa false. */
export function offerInstall(): boolean {
  if (!install) return false
  void install.prompt()
  install = null
  return true
}

async function list(): Promise<List> {
  const r = await fetch(`${HOME}files.json`, { cache: 'no-store' })
  if (!r.ok) throw new Error(`files.json ${r.status}`)
  return r.json() as Promise<List>
}

let busy: Promise<void> | null = null
/** Yetishmayotgan fayllarni oladi. Uzilib qolsa, keyingi safar qolgan joyidan davom etadi. */
export function download(): Promise<void> {
  return (busy ??= load().catch((e: unknown) => {
    console.warn('Yuklab olinmadi', e)
    tell({ step: (e as Error).name === 'QuotaExceededError' ? 'full' : 'failed' })
  }).finally(() => { busy = null }))
}
async function load(): Promise<void> {
  tell({ step: 'loading', part: 0 })
  await navigator.serviceWorker.register('./sw.js')
  const { version, files } = await list()
  const cache = await caches.open('game')
  const fresh = version === localStorage.getItem('sr:offline')
  const have = new Set((await cache.keys()).map((r) => r.url))
  size = files.reduce((n, [, s]) => n + s, 0)
  let done = 0
  // Nomida muhri bor fayl (assets/) o'zgarmaydi, qolganlari har yangi nusxada qayta olinadi.
  const need = files.filter(([name, s]) => { const skip = have.has(key(name)) && (fresh || name.startsWith('assets/')); if (skip) done += s; return !skip })
  const page = need.filter(([name]) => name === 'index.html')
  const rest = need.filter(([name]) => name !== 'index.html')
  const take = async ([name, s]: [string, number]) => {
    const r = await fetch(key(name), { cache: name.startsWith('assets/') ? 'default' : 'no-store' })
    if (!r.ok) throw new Error(`${name} ${r.status}`)
    await cache.put(key(name), r)
    tell({ step: 'loading', part: (done += s) / size })
  }
  await Promise.all(Array.from({ length: 6 }, async () => { for (let f = rest.shift(); f; f = rest.shift()) await take(f) }))
  // Yuklash paytida yangi nusxa chiqqan bo'lsa, sahifa va fayllar aralashib ketmasin.
  if (page.length && (await list()).version !== version) return load()
  for (const f of page) await take(f)
  const names = new Set(files.map(([name]) => key(name)))
  await Promise.all([...have].filter((url) => !names.has(url)).map((url) => cache.delete(url)))
  localStorage.setItem('sr:offline', version)
  void navigator.storage?.persist?.().catch(() => {})
  tell({ step: 'ready' })
}

/** O'yin ochilganda: avval yuklab olingan bo'lsa, yangi nusxasi ortda sekin olinadi. */
export async function startOffline(): Promise<void> {
  if (!CAN_LOAD) return
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e as Install })
  const had = localStorage.getItem('sr:offline')
  if (had) {
    // Brauzer xotirani tozalab yuborgan bo'lsa, "yuklangan" deb aldanmaydi.
    if (await (await caches.open('game')).match(HOME)) tell({ step: 'ready' })
    else localStorage.removeItem('sr:offline')
  }
  try {
    const { version, files } = await list()
    size = files.reduce((n, [, s]) => n + s, 0)
    if (now.step === 'ready' && version !== had) await download()
    else tell(now)
  } catch { /* internet yo'q: borining o'zi ochiladi */ }
}
