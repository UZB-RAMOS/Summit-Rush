import { t } from '../lang/index.ts'
import { coin, money, PICTURES, SPEAKER } from '../menu.ts'
import { icon, PLAY } from '../symbols.ts'
import { chooseGraphics } from '../graphics.ts'
import { loadButton, onLoadButton } from '../offlineButton.ts'
import { music } from '../sound/music.ts'
import { SOLO } from '../place.ts'
import { store } from '../store.ts'
import { title } from './art.ts'
import { create, enter, enterByCode, google, guestPlayed, ranked, settle, type Entered, type Summary } from './accounts.ts'
import { fields, langRow, onEntry, onLang, reason } from './form.ts'
import { goGoogle, googleButton, googleId, googleReady, suggest, type GoogleBack } from './google.ts'

/** Akkaunt kartochkasi: mashinasi, nomi va boyligi. */
export const card = (a: Summary, attrs: string, name = a.login): string =>
  `<button type="button" class="face" ${attrs}><img src="${PICTURES[`./assets/cars/${a.car}.webp`]}" alt="" draggable="false" /><b>${name}</b><small>${coin}${money(a.coins)}<i>${icon('car')}${a.cars}</i></small></button>`

/** `home` — boshlanish menyusi, `new` va `in` — login bilan, `code` — boshqa qurilmadagi kod bilan, `name` — Google tanidi, faqat nom tanlash qoldi. */
type Mode = 'home' | 'new' | 'in' | 'code' | 'name'

/**
 * Boshlanish menyusi: katta tugma darrov o'yinga olib kiradi, akkaunt yonidagi tugmada. Rasm orqada, #boot ichida turadi (main.ts).
 * `back` — Google'dan qaytgan yangi odam, `failed` — Google bilan kirish chiqmadi.
 */
export function gate(back: GoogleBack | null = null, failed: Entered | null = null): Promise<Entered> {
  const root = document.createElement('main')
  root.id = 'gate'
  const here = ranked()
  const guest = guestPlayed()
  // Bu qurilmada akkaunt bor bo'lsa, katta tugma o'shanga kiritadi: adashib akkauntsiz o'ynab ketmaydi.
  let mode: Mode = back ? 'name' : !failed ? 'home' : here.length ? 'in' : 'new'
  let login = here[0]?.login ?? ''
  const nick = back ? suggest() : ''
  return new Promise((done) => {
    const paint = () => {
      const moves = guest ? t('Yigʻgan tanga va mashinalaringiz akkauntga oʻtadi.') : ''
      const note = mode === 'code' ? t('Akkaunt ochiq turgan qurilmada “Akkaunt” → “Boshqa qurilmada ochish” tugmasini bosing.') : mode === 'name' ? moves : mode === 'new' ? [moves, t('Parolni eslab qoling: uni tiklab boʻlmaydi. Login takrorlanmaydi, uni doʻstlaringiz koʻradi.')].filter(Boolean).join(' ') : ''
      const faces = here.length ? `<div class="faces" role="group" aria-label="${t('Shu qurilmadagi akkauntlar')}">${here.slice(0, 4).map((a) => card(a, `data-pick="${a.login}" aria-pressed="${mode === 'in' && a.login === login}"`)).join('')}</div>` : ''
      const tab = (id: Mode, sign: 'plus' | 'door', name: string) => `<button type="button" role="tab" data-mode="${id}" aria-selected="${mode === id}">${icon(sign)}<span>${name}</span></button>`
      const step = mode === 'home' ? 'home' : 'form'
      root.classList.toggle('still', root.dataset.step === step) // shu oynaning o'zida almashsa, qayta uchib kirmaydi
      root.dataset.step = step
      const plain = mode === 'new' || mode === 'in'
      const hush = `<button type="button" class="hush" aria-label="${t('Ovoz')}" aria-pressed="${store.get('sound') !== 'off'}"><svg viewBox="0 0 24 24" class="ico" aria-hidden="true">${SPEAKER}</svg></button>`
      // Boshlanish oynasida hamma tugma pastdagi bitta menyu qatorida.
      root.innerHTML = `${mode === 'home' ? `<section class="home">${title()}<p class="told" role="status"></p></section><div class="deck">${faces}
          ${here.length ? `<button type="button" class="start" data-pick="${here[0].login}">${PLAY}<span>${t('Kirish')}</span></button>
          <button type="button" class="mine" data-guest>${icon('car')}<span>${t('Akkauntsiz oʻynash')}</span></button>`
          : `<button type="button" class="start" data-guest aria-label="${t('Akkauntsiz oʻynash')}">${PLAY}<span>${t('Oʻynash')}</span></button>
          ${SOLO ? `<button type="button" class="mine" data-quality>${icon('sliders')}<span>${t('Grafika')}</span></button>` : `<button type="button" class="mine" data-mode="new">${icon('person')}<span>${t('Akkaunt')}</span></button>`}`}${loadButton('fetch')}${langRow()}${hush}</div>`
        : `${langRow()}${hush}<section class="panel"><div class="bar"><button type="button" class="back" data-mode="${plain ? 'home' : 'in'}" aria-label="${t('Orqaga')}">${icon('back')}</button>
          ${plain ? `<div class="modes" role="tablist">${tab('new', 'plus', t('Yangi akkaunt'))}${tab('in', 'door', t('Kirish'))}</div>` : `<h2>${t(mode === 'code' ? 'Kod bilan kirish' : 'Oʻyindagi nomingiz')}</h2>`}</div>
          ${mode === 'in' ? faces : ''}
          ${mode === 'code' ? fields({ code: true, go: t('Kirish va oʻynash'), note }) : mode === 'name' ? fields({ login: nick, only: true, go: t('Ochish va oʻynash'), note }) : fields({ login: mode === 'in' ? login : '', fresh: mode === 'new', go: t(mode === 'new' ? 'Ochish va oʻynash' : 'Kirish va oʻynash'), note })}
          ${plain ? `${googleReady() ? googleButton() : ''}<div class="other"><button type="button" class="guest" data-mode="code">${icon('phone')}<span>${t('Kod bilan kirish')}</span></button></div>` : ''}</section>`}`
    }
    const finish = async (r: Entered) => {
      if (r.ok && r.login) await chooseGraphics()
      quiet()
      root.classList.add('gone')
      setTimeout(() => root.remove(), 400)
      done(r)
    }
    root.addEventListener('click', (e) => {
      const hush = (e.target as Element).closest('.hush')
      if (hush) {
        const on = store.get('sound') === 'off'
        store.set('sound', on ? 'on' : 'off')
        hush.setAttribute('aria-pressed', String(on))
        return music.mute(!on)
      }
      if ((e.target as Element).closest('[data-quality]')) return void chooseGraphics()
      const b = (e.target as Element).closest<HTMLElement>('[data-mode], [data-pick], [data-guest], [data-google]')
      if (!b) return
      if (b.dataset.google !== undefined) return goGoogle()
      if (b.dataset.guest !== undefined) { settle(''); return finish({ ok: true, login: '' }) }
      if (b.dataset.pick) { mode = 'in'; login = b.dataset.pick } else mode = b.dataset.mode as Mode
      paint()
      // Telefonda klaviatura o'zi chiqib, oynani yopib qo'ymaydi: faqat bitta maydon qolganda ochiladi.
      if (b.dataset.pick || mode === 'code' || !matchMedia('(pointer: coarse)').matches) root.querySelector<HTMLInputElement>(b.dataset.pick ? '[name=password]' : mode === 'code' ? '[name=code]' : '[name=login]')?.focus()
    })
    onLang(root)
    const quiet = onLoadButton(root, (text) => { const p = root.querySelector('.told'); if (p) p.textContent = text })
    onEntry(root, ({ login, password, code }) => (mode === 'code' ? enterByCode(code) : mode === 'name' ? google(back!, login) : mode === 'new' ? create(login, password) : enter(login, password)), finish)
    paint()
    if (failed) root.querySelector('.wrong')!.textContent = reason(failed)
    document.body.append(root)
    // Google yoqilganini server aytadi: tugma kelgach qo'shiladi, yozilayotgan maydonlarga tegilmaydi.
    const ready = googleReady()
    void googleId().then((id) => {
      if (!!id === !!ready || mode === 'name' || mode === 'code' || mode === 'home') return
      root.querySelector('.google')?.remove()
      if (id) root.querySelector('.other')?.insertAdjacentHTML('beforebegin', googleButton())
    })
  })
}
