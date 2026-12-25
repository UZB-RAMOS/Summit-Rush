import { GEM_COINS, type Cost } from '@sr/content'
import { t } from './lang/index.ts'
import { coin, gem, sum } from './menu.ts'
import type { Quote } from './save.ts'
import { icon } from './symbols.ts'

/** Ochilgan zahoti bosilgani hisobga olinmaydi: ketma-ket tez bosganda olmos bexosdan ketmasin. */
const CALM = 350

/** Tanga yetmaganda: yetmaganini olmos bilan to'ldirishga rozilik so'raydi. */
export class Swap {
  private readonly root = document.createElement('section')
  private done: ((yes: boolean) => void) | null = null
  private since = 0

  constructor(parent: HTMLElement, private readonly toggle: (open: boolean) => void) {
    this.root.className = 'sheet swap'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', t('Olmos qoʻshamizmi?'))
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-swap]')
      if (e.target !== this.root && !b) return
      if (performance.now() - this.since > CALM) this.close(b?.dataset.swap === 'yes')
    })
    window.addEventListener('keydown', (e) => {
      if (this.root.hidden) return
      if (e.key === 'Escape') this.close(false)
      else if (e.key === 'Enter' && e.repeat) e.preventDefault()
    })
  }

  show(cost: Cost, quote: Quote, gems: number, done: (yes: boolean) => void): void {
    this.done = done
    this.since = performance.now()
    this.root.innerHTML = `<div><h1>${icon('gem')}${t('Olmos qoʻshamizmi?')}</h1>
      <p class="rate">${gem}<b>1</b><i>=</i>${coin}<b>${GEM_COINS}</b><span class="sr"> ${t('tanga')}</span></p>
      <dl>
        <div><dt>${t('Narxi')}</dt><dd>${sum(cost)}</dd></div>
        <div class="pay"><dt>${t('Toʻlaysiz')}</dt><dd>${sum(quote)}</dd></div>
        <div><dt>${t('Sizda qoladi')}</dt><dd>${sum({ coins: quote.change, gems: gems - quote.gems })}</dd></div>
      </dl>
      <div class="row"><button class="main" data-swap="yes">${icon('check')}${t('Sotib olish')}</button><button data-swap="no">${icon('cross')}${t('Yopish')}</button></div></div>`
    this.root.hidden = false
    this.toggle(true)
    this.root.querySelector<HTMLButtonElement>('.main')!.focus({ preventScroll: true })
  }

  private close(yes: boolean): void {
    this.root.hidden = true
    this.toggle(false)
    const { done } = this
    this.done = null
    done?.(yes)
  }
}
