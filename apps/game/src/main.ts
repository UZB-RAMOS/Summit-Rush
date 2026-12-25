import './style.css'
import './menu.css'
import './online/online.css'
import './account/account.css'
import { loadWords, t } from './lang/index.ts'
import { apiPlace, IN_APP } from './place.ts'

const boot = document.getElementById('boot')!

function fail(text: string, error: unknown): void {
  console.error(error)
  boot.hidden = false
  boot.classList.add('failed')
  boot.textContent = text
}

function hasWebGL2(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null
  } catch {
    return false
  }
}

/** Kim o'ynaydi: qurilmadagi eng zo'r akkaunt o'zi ochiladi, yo'q bo'lsa kirish oynasi chiqadi. */
async function player(): Promise<string> {
  const query = new URLSearchParams(location.search)
  const { find, accounts, settle } = await import('./account/accounts.ts')
  if (['bot', 'drive'].some((k) => query.has(k))) return ''
  const { store } = await import('./store.ts')
  if (!store.set('sinov', '1')) return '' // xotira yopiq: akkaunt ham, yozuv ham saqlanmaydi
  store.remove('sinov')
  const who = await find()
  if (who) return who.greet ? who.login : ''
  // Boshqa sahifa ichida (yopiq havola) server yo'q: login va parol so'rash behuda, darrov akkauntsiz o'ynaladi.
  if (!IN_APP && !apiPlace() && !accounts().length) { settle(''); return '' }
  const { gate } = await import('./account/gate.ts')
  boot.hidden = true
  const r = await gate()
  boot.hidden = false
  return r.ok ? r.login : ''
}

async function run(): Promise<void> {
  await loadWords()
  boot.setAttribute('aria-label', t('Yuklanmoqda…'))
  if (typeof WebAssembly === 'undefined' || !hasWebGL2()) {
    return fail(t(IN_APP ? 'Telefon 3D grafikani ochmadi. Google Play’dan “Android System WebView” va Chrome’ni yangilab, qayta oching.'
      : 'Bu brauzer 3D grafikani (WebGL2) ochmadi. Chrome, Edge, Firefox yoki Safari’ning yangi versiyasida oching.'), 'WebGL2 yoki WASM yoʻq')
  }
  try {
    const game = import('./game.ts') // odam kirguncha o'yin fonda yuklanadi
    game.catch(() => {})
    const greet = await player()
    await (await game).startGame(greet)
    boot.hidden = true
  } catch (e) {
    fail(t(IN_APP ? 'Oʻyin ochilmadi. Ilovani yopib, qayta oching.' : 'Oʻyin yuklanmadi. Internetni tekshirib, sahifani yangilang.'), e)
  }
}
void run()
