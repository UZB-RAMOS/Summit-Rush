import { BRAND, GEM_COINS, RUN_LIMIT } from '@sr/content'
import { LANG, money, t } from './lang/index.ts'
import { onSite } from './menu.ts'
import { icon } from './symbols.ts'

/** Ma'lumot oynasi: mashinalar haqida, boshqaruv va qoidalar. */
export class Info {
  private readonly root = document.createElement('section')

  constructor(parent: HTMLElement, private readonly toggle: (open: boolean) => void) {
    this.root.className = 'sheet info'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', t('Oʻyin haqida'))
    this.root.innerHTML = `<div><h1>${t('{name} haqida', { name: BRAND.name })}</h1>
      <p class="cars-note">${t('Mashinalar hayotdagilardan ilhomlangan. Nomi va nishoni oʻzimizniki.')}</p>
      <h2>${t('Boshqarish')}</h2>
      <dl>
        <div><dt>${icon('right')}${t('Gaz')}</dt><dd>→</dd></div>
        <div><dt>${icon('left')}${t('Tormoz, orqaga')}</dt><dd>←</dd></div>
        <div><dt>${icon('flame')}${t('Turbo')}</dt><dd>${t('Boʻshliq (Space)')}</dd></div>
        <div><dt>${icon('pause')}${t('Pauza, qayta start, ovoz')}</dt><dd>P, R, M</dd></div>
      </dl>
      <h2>${t('Bilib qoʻying')}</h2>
      <ul>
        <li>${icon('fuel')}<span>${t('Benzin turganda ham kamayadi, turboda 2,5 barobar tez ketadi.')}</span></li>
        <li>${icon('flame')}<span>${t('Havoda turbo mashinani uchiradi: gaz balandlatadi, tormoz pastga tushiradi. Kuchi yerda qayta toʻladi.')}</span></li>
        <li>${icon('broken')}<span>${t('Koʻprikda toʻxtamang: sinib tushadi.')}</span></li>
        <li>${icon('roof')}<span>${t('Tomga tushsangiz, yurish tugaydi.')}</span></li>
        <li>${icon('gem')}<span>${t('Olmos darajangizni oshiradi, yangi xaritalarni ochadi.')}</span></li>
        <li>${icon('cart')}<span>${t('Noyob toʻplamlar olmosga olinadi. Tanga yetmasa ham olmos qoʻshiladi: 1 olmos = {n} tanga.', { n: GEM_COINS })}</span></li>
        <li>${icon('wallet')}<span>${t('Bitta yurishda eng koʻpi bilan {n} tanga yigʻiladi.', { n: money(RUN_LIMIT) })}</span></li>
      </ul>
      ${onSite ? `<p class="links"><a href="../${LANG}/how-to-play/">${t('Toʻliq qoʻllanma')}</a><a href="../${LANG}/privacy/">${t('Maxfiylik')}</a><a href="../${LANG}/credits/">${t('Kreditlar')}</a></p>` : ''}
      <div class="row"><button class="main" data-info="close">${icon('cross')}${t('Yopish')}</button></div></div>`
    parent.append(this.root)
    this.root.addEventListener('click', (e) => { if (e.target === this.root || (e.target as Element).closest('[data-info]')) this.close() })
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.root.hidden) this.close() })
  }

  show(): void {
    this.root.hidden = false
    this.toggle(true)
    this.root.firstElementChild!.scrollTop = 0
    this.root.querySelector<HTMLButtonElement>('.main')!.focus({ preventScroll: true })
  }

  close(): void {
    this.root.hidden = true
    this.toggle(false)
  }
}
