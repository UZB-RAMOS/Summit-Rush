import { BRAND, STARTER } from '@sr/content'
import { t } from '../lang/index.ts'
import { coin, money, PICTURES } from '../menu.ts'
import { icon, PLAY } from '../symbols.ts'
import { create, enter, guestPlayed, ranked, settle, summary, type Entered, type Summary } from './accounts.ts'
import { fields, langRow, onEntry, onLang } from './form.ts'

/** Akkaunt kartochkasi: mashinasi, nomi va boyligi. */
export const card = (a: Summary, attrs: string, name = a.login): string =>
  `<button type="button" class="face" ${attrs}><img src="${PICTURES[`./assets/cars/${a.car}.webp`]}" alt="" draggable="false" /><b>${name}</b><small>${coin}${money(a.coins)}<i>${icon('car')}${a.cars}</i></small></button>`

/** Kirish oynasi. O'yinchi akkaunt ochgach, kirgach yoki akkauntsiz davom etgach tugaydi. */
export function gate(): Promise<Entered> {
  const root = document.createElement('main')
  root.id = 'gate'
  const here = ranked()
  const guest = guestPlayed()
  let mode: 'new' | 'in' = here.length ? 'in' : 'new'
  let login = here[0]?.login ?? ''
  const hero = here[0]?.car ?? (guest ? summary('').car : STARTER)
  return new Promise((done) => {
    const paint = () => {
      const note = mode === 'new' ? [guest ? t('Yigʻgan tanga va mashinalaringiz akkauntga oʻtadi.') : '', t('Parolni eslab qoling: uni tiklab boʻlmaydi.')].filter(Boolean).join(' ') : ''
      root.innerHTML = `<div class="stage" aria-hidden="true"><img src="${PICTURES[`./assets/cars/${hero}.webp`]}" alt="" /></div>
        <section><header><h1>${BRAND.name}</h1>${langRow()}</header>
          ${here.length ? `<div class="faces" role="group" aria-label="${t('Shu qurilmadagi akkauntlar')}">${here.slice(0, 4).map((a) => card(a, `data-pick="${a.login}" aria-pressed="${mode === 'in' && a.login === login}"`)).join('')}</div>` : ''}
          <div class="modes" role="tablist"><button type="button" role="tab" data-mode="new" aria-selected="${mode === 'new'}">${icon('plus')}<span>${t('Yangi akkaunt')}</span></button><button type="button" role="tab" data-mode="in" aria-selected="${mode === 'in'}">${icon('door')}<span>${t('Kirish')}</span></button></div>
          ${fields({ login: mode === 'in' ? login : '', fresh: mode === 'new', go: t(mode === 'new' ? 'Ochish va oʻynash' : 'Kirish va oʻynash'), note })}
          <button type="button" class="guest" data-guest>${PLAY}<span>${t('Akkauntsiz oʻynash')}</span></button></section>`
    }
    const finish = (r: Entered) => { root.remove(); done(r) }
    root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-mode], [data-pick], [data-guest]')
      if (!b) return
      if (b.dataset.guest !== undefined) { settle(''); return finish({ ok: true, login: '' }) }
      if (b.dataset.pick) { mode = 'in'; login = b.dataset.pick } else mode = b.dataset.mode as typeof mode
      paint()
      root.querySelector<HTMLInputElement>(b.dataset.pick ? '[name=password]' : '[name=login]')!.focus()
    })
    onLang(root)
    onEntry(root, ({ login, password }) => (mode === 'new' ? create(login, password) : enter(login, password)), finish)
    paint()
    document.body.append(root)
  })
}
