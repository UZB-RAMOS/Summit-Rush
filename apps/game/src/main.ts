import './style.css'
import './menu.css'
import './online/online.css'
import { IN_APP } from './place.ts'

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

if (typeof WebAssembly === 'undefined' || !hasWebGL2()) {
  fail(IN_APP ? 'Telefon 3D grafikani ochmadi. Google Play’dan “Android System WebView” va Chrome’ni yangilab, qayta oching.'
    : 'Bu brauzer 3D grafikani (WebGL2) ochmadi. Chrome, Edge, Firefox yoki Safari’ning yangi versiyasida oching.', 'WebGL2 yoki WASM yoʻq')
} else {
  import('./game.ts')
    .then(({ startGame }) => startGame())
    .then(() => { boot.hidden = true })
    .catch((e) => fail(IN_APP ? 'Oʻyin ochilmadi. Ilovani yopib, qayta oching.' : 'Oʻyin yuklanmadi. Internetni tekshirib, sahifani yangilang.', e))
}
