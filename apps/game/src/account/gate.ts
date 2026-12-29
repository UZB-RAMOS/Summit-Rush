import { BRAND } from '@sr/content'
import logo from '../assets/start/logo.webp'
import scene from '../assets/start/scene.webp'
import { t } from '../lang/index.ts'
import { coin, money, PICTURES } from '../menu.ts'
import { icon, PLAY } from '../symbols.ts'
import { create, enter, enterByCode, google, guestPlayed, ranked, settle, type Entered, type Summary } from './accounts.ts'
import { fields, langRow, onEntry, onLang, reason } from './form.ts'
import { goGoogle, googleButton, googleId, googleReady, suggest, type GoogleBack } from './google.ts'

/** Akkaunt kartochkasi: mashinasi, nomi va boyligi. */
export const card = (a: Summary, attrs: string, name = a.login): string =>
  `<button type="button" class="face" ${attrs}><img src="${PICTURES[`./assets/cars/${a.car}.webp`]}" alt="" draggable="false" /><b>${name}</b><small>${coin}${money(a.coins)}<i>${icon('car')}${a.cars}</i></small></button>`

/** `new` va `in` — login bilan, `code` — boshqa qurilmadagi kod bilan, `name` — Google tanidi, faqat nom tanlash qoldi. */
type Mode = 'new' | 'in' | 'code' | 'name'

/**
 * Kirish oynasi. O'yinchi akkaunt ochgach, kirgach yoki akkauntsiz davom etgach tugaydi.
 * `back` — Google'dan qaytgan yangi odam, `failed` — Google bilan kirish chiqmadi.
 */
export function gate(back: GoogleBack | null = null, failed: Entered | null = null): Promise<Entered> {
  const root = document.createElement('main')
  root.id = 'gate'
  const here = ranked()
  const guest = guestPlayed()
  let mode: Mode = back ? 'name' : here.length ? 'in' : 'new'
  let login = here[0]?.login ?? ''
  const nick = back ? suggest() : ''
  return new Promise((done) => {
    const paint = () => {
      const moves = guest ? t('Yigʻgan tanga va mashinalaringiz akkauntga oʻtadi.') : ''
      const note = mode === 'code' ? t('Akkaunt ochiq turgan qurilmada “Akkaunt” → “Boshqa qurilmada ochish” tugmasini bosing.') : mode === 'name' ? moves : mode === 'new' ? [moves, t('Parolni eslab qoling: uni tiklab boʻlmaydi. Login takrorlanmaydi, uni doʻstlaringiz koʻradi.')].filter(Boolean).join(' ') : ''
      const faces = here.length ? `<div class="faces" role="group" aria-label="${t('Shu qurilmadagi akkauntlar')}">${here.slice(0, 4).map((a) => card(a, `data-pick="${a.login}" aria-pressed="${mode === 'in' && a.login === login}"`)).join('')}</div>` : ''
      const tab = (id: Mode, sign: 'plus' | 'door', name: string) => `<button type="button" role="tab" data-mode="${id}" aria-selected="${mode === id}">${icon(sign)}<span>${name}</span></button>`
      root.innerHTML = `<div class="stage"><img class="scene" src="${scene}" alt="" draggable="false" /><h1><img src="${logo}" alt="${BRAND.name}" draggable="false" /></h1></div>
        <section>${langRow()}
          ${mode === 'name' || mode === 'code' ? `<h2>${t(mode === 'code' ? 'Kod bilan kirish' : 'Oʻyindagi nomingiz')}</h2>` : `${faces}<div class="modes" role="tablist">${tab('new', 'plus', t('Yangi akkaunt'))}${tab('in', 'door', t('Kirish'))}</div>`}
          ${mode === 'code' ? fields({ code: true, go: t('Kirish va oʻynash'), note }) : mode === 'name' ? fields({ login: nick, only: true, go: t('Ochish va oʻynash'), note }) : fields({ login: mode === 'in' ? login : '', fresh: mode === 'new', go: t(mode === 'new' ? 'Ochish va oʻynash' : 'Kirish va oʻynash'), note })}
          ${mode === 'name' || mode === 'code' ? `<button type="button" class="guest" data-mode="in">${icon('back')}<span>${t('Orqaga')}</span></button>` : `${googleReady() ? googleButton() : ''}<div class="other"><button type="button" class="guest" data-mode="code">${icon('phone')}<span>${t('Kod bilan kirish')}</span></button><button type="button" class="guest" data-guest>${PLAY}<span>${t('Akkauntsiz oʻynash')}</span></button></div>`}</section>`
    }
    const finish = (r: Entered) => { root.remove(); done(r) }
    root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-mode], [data-pick], [data-guest], [data-google]')
      if (!b) return
      if (b.dataset.google !== undefined) return goGoogle()
      if (b.dataset.guest !== undefined) { settle(''); return finish({ ok: true, login: '' }) }
      if (b.dataset.pick) { mode = 'in'; login = b.dataset.pick } else mode = b.dataset.mode as Mode
      paint()
      root.querySelector<HTMLInputElement>(b.dataset.pick ? '[name=password]' : mode === 'code' ? '[name=code]' : '[name=login]')!.focus()
    })
    onLang(root)
    onEntry(root, ({ login, password, code }) => (mode === 'code' ? enterByCode(code) : mode === 'name' ? google(back!, login) : mode === 'new' ? create(login, password) : enter(login, password)), finish)
    paint()
    if (failed) root.querySelector('.wrong')!.textContent = reason(failed)
    document.body.append(root)
    // Google yoqilganini server aytadi: tugma kelgach qo'shiladi, yozilayotgan maydonlarga tegilmaydi.
    const ready = googleReady()
    void googleId().then((id) => {
      if (!!id === !!ready || mode === 'name' || mode === 'code') return
      root.querySelector('.google')?.remove()
      if (id) root.querySelector('.other')?.insertAdjacentHTML('beforebegin', googleButton())
    })
  })
}
