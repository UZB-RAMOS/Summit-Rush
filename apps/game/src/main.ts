import './style.css'
import './menu.css'
import './online/online.css'
import './account/account.css'
import './premium.css'
import './pages.css'
import { loadWords, t } from './lang/index.ts'
import type { Entered } from './account/accounts.ts'
import { art, title } from './account/art.ts'
import type { GoogleBack } from './account/google.ts'
import { icon } from './symbols.ts'
import { onlyWide } from './handset.ts'
import { startOffline } from './offline.ts'
import { apiPlace, IN_APP, SOLO } from './place.ts'
import { music, OPENING } from './sound/music.ts'

const boot = document.getElementById('boot')!

function fail(text: string, error: unknown): void {
  console.error(error)
  boot.hidden = false
  boot.className = 'failed'
  boot.textContent = text
}

function hasWebGL2(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null
  } catch {
    return false
  }
}

/** Garajda chiqadigan salom: akkaunt nomi yoki Google bilan kirish chiqmaganining sababi. */
interface Hello { greet?: string; said?: string }
/** Akkauntga hozirgina kirildi: qurilma kuchiga mos grafika so'raladi. */
async function picked(login: string): Promise<Hello> {
  await (await import('./graphics.ts')).chooseGraphics()
  return { greet: login }
}
/** Kim o'ynaydi: Google'dan qaytgan odam, qurilmadagi eng zo'r akkaunt, bo'lmasa kirish oynasi chiqadi. */
async function player(): Promise<Hello> {
  const query = new URLSearchParams(location.search)
  const { find, accounts, settle, google, enterByCode } = await import('./account/accounts.ts')
  if (['bot', 'drive'].some((k) => query.has(k))) return {}
  const { store } = await import('./store.ts')
  if (!store.set('sinov', '1')) return {} // xotira yopiq: akkaunt ham, yozuv ham saqlanmaydi
  store.remove('sinov')
  // Kompyuterda chiqqan QR kod: telefonda shu akkaunt parolsiz ochiladi.
  const code = /^#kirish=([\w-]{1,24})$/.exec(location.hash)?.[1]
  if (code) {
    history.replaceState(null, '', location.pathname + location.search)
    const r = await enterByCode(code)
    if (r.ok) return picked(r.login)
    const who = await find()
    if (who) return { said: (await import('./account/form.ts')).reason(r) }
    return ask(null, r)
  }
  const back = (await import('./account/google.ts')).returned()
  let fresh: GoogleBack | null = null
  let failed: Entered | null = null
  if (back) {
    const r: Entered = back === 'failed' ? { ok: false, why: 'google' } : await google(back)
    // `to` — ochiq akkauntga Google ulandi: bu kirish emas, grafika qayta so'ralmaydi.
    if (r.ok) return back !== 'failed' && back.to ? { greet: r.login } : picked(r.login)
    if (r.why === 'fresh' && back !== 'failed' && !back.to) fresh = back
    else failed = r.why === 'fresh' ? { ok: false, why: 'google' } : r
  }
  const who = fresh ? null : await find()
  if (who) return failed ? { said: (await import('./account/form.ts')).reason(failed) } : { greet: who.greet ? who.login : '' }
  // Boshqa sahifa ichida (yopiq havola) server yo'q: login va parol so'rash behuda, darrov akkauntsiz o'ynaladi.
  if (!IN_APP && !SOLO && !apiPlace() && !accounts().length) { settle(''); return {} }
  return ask(fresh, failed)
}
/** Boshlanish menyusi yuklash rasmining ustida ochiladi: rasm bittasi, almashganda miltillamaydi. */
async function ask(fresh: GoogleBack | null, failed: Entered | null): Promise<Hello> {
  const { gate } = await import('./account/gate.ts')
  boot.classList.add('quiet')
  const r = await gate(fresh, failed)
  boot.classList.remove('quiet')
  return { greet: r.ok ? r.login : '' }
}

/** Yuklanish foizi: o'yin fayllaridan nechtasi kelgani. Umumiy soni oldindan noma'lum, shuning uchun oxirigacha sekinlashib boradi. */
function progress(): void {
  const bar = boot.querySelector<HTMLElement>('.load p i')!
  const text = boot.querySelector('.load p b')!
  let shown = 0
  const tick = setInterval(() => {
    if (boot.hidden || !bar.isConnected) return clearInterval(tick)
    const done = boot.classList.contains('gone')
    const files = performance.getEntriesByType('resource').length
    shown = done ? 1 : Math.max(shown, 0.97 * (1 - Math.exp(-files / 28)))
    bar.style.setProperty('--v', shown.toFixed(3))
    text.textContent = `${Math.round(shown * 100)}%`
  }, 120)
}

async function run(): Promise<void> {
  document.documentElement.classList.toggle('solo', SOLO)
  await loadWords()
  onlyWide()
  void startOffline()
  boot.setAttribute('aria-label', t('Yuklanmoqda…'))
  boot.innerHTML = `${art()}<div class="load">${title()}<p><span>${t('Yuklanmoqda')}<b>0%</b></span><i></i></p></div><p class="tip">${icon('lamp')}<span>${t('Havoda gazni bossangiz, mashinaning oldi koʻtariladi. Tormoz uni pastga tushiradi.')}</span></p>`
  progress()
  if (typeof WebAssembly === 'undefined' || !hasWebGL2()) {
    return fail(t(IN_APP ? 'Telefon 3D grafikani ochmadi. Google Play’dan “Android System WebView” va Chrome’ni yangilab, qayta oching.'
      : 'Bu brauzer 3D grafikani (WebGL2) ochmadi. Chrome, Edge, Firefox yoki Safari’ning yangi versiyasida oching.'), 'WebGL2 yoki WASM yoʻq')
  }
  const query = new URLSearchParams(location.search)
  if (!['bot', 'drive'].some((k) => query.has(k))) music.go(OPENING)
  try {
    const game = import('./game.ts') // odam kirguncha o'yin fonda yuklanadi
    game.catch(() => {})
    const { greet, said } = await player()
    await (await game).startGame(greet, said)
    boot.classList.add('gone')
    setTimeout(() => { if (boot.className === 'gone') boot.hidden = true }, 500)
  } catch (e) {
    fail(t(IN_APP ? 'Oʻyin ochilmadi. Ilovani yopib, qayta oching.' : 'Oʻyin yuklanmadi. Internetni tekshirib, sahifani yangilang.'), e)
  }
}
void run()
