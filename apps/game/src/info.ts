import { BRAND } from '@sr/content'
import { onSite } from './menu.ts'

/** Ma'lumot oynasi: mashinalar haqida, boshqaruv va qoidalar. */
export class Info {
  private readonly root = document.createElement('section')

  constructor(parent: HTMLElement, private readonly toggle: (open: boolean) => void) {
    this.root.className = 'sheet info'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', 'Oʻyin haqida')
    this.root.innerHTML = `<div><h1>Oʻyin haqida</h1>
      <p class="cars-note">Bu mashinalar real hayotdan olingan. Shunchaki litsenziya yoʻqligi sababli dizayn va nomlariga oʻzgartirish kiritilgan.</p>
      <h2>Boshqarish</h2>
      <dl>
        <div><dt>Gaz</dt><dd>→ yoki oʻng pedal</dd></div>
        <div><dt>Tormoz, orqaga</dt><dd>← yoki chap pedal</dd></div>
        <div><dt>Havoda burilish</dt><dd>shu tugmalarning oʻzi</dd></div>
        <div><dt>Pauza, qayta start, ovoz</dt><dd>P, R, M</dd></div>
      </dl>
      <h2>Bilib qoʻying</h2>
      <ul>
        <li>Benzin mashina turganda ham kamayadi. Qizil kanistr bakni toʻldiradi.</li>
        <li>Koʻprik ustida toʻxtamang: taxtalar yorilib, sinib tushadi.</li>
        <li>Havoda aylanib gʻildirakka tushsangiz, tanga beriladi. Tomga tushsangiz, yurish tugaydi.</li>
        <li>Tuning faqat koʻrinishni oʻzgartiradi, tezlikni emas. Tezlik “Kuchaytirish” boʻlimida.</li>
      </ul>
      ${onSite ? '<p class="links"><a href="../uz/how-to-play/">Toʻliq qoʻllanma</a><a href="../uz/privacy/">Maxfiylik</a><a href="../uz/credits/">Kreditlar</a></p>' : ''}
      <div class="row"><button class="main" data-info="close">Yopish</button></div></div>`
    this.root.querySelector('h1')!.textContent = `${BRAND.name} haqida`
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
