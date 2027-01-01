import { BRAND, GEM_COINS, RUN_LIMIT } from '@sr/content'
import { LANG, money, t } from './lang/index.ts'
import road from './assets/photo/yol.webp'
import { eyebrow, pageBar } from './logo.ts'
import { onSite } from './menu.ts'
import { icon, type Sign } from './symbols.ts'

/** Ma'lumot oynasi: mashinalar haqida, boshqaruv va qoidalar. */
export class Info {
  private readonly root = document.createElement('section')

  constructor(parent: HTMLElement, private readonly toggle: (open: boolean) => void) {
    this.root.className = 'sheet page info'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', t('Oʻyin haqida'))
    const key = (name: string, ...keys: string[]) => `<div><dt>${name}</dt><dd>${keys.map((k) => `<kbd>${k}</kbd>`).join('')}</dd></div>`
    // Telefonda klaviatura yo'q: ekrandagi tugmalarning o'zi ko'rsatiladi.
    const touch = matchMedia('(pointer: coarse)').matches
    const keys = touch
      ? key(t('Gaz'), icon('up')) + key(t('Tormoz, orqaga'), icon('down')) + key(t('Chapga, oʻngga'), icon('left'), icon('right')) + key(t('Nitro'), icon('flame')) + key(t('Pauza'), icon('pause')) + key(t('Kamera, ob-havo, kun vaqti'), icon('camera'), icon('sun'), icon('clock')) + key(t('Toʻr raketasi (onlayn poygada)'), icon('rocket'))
      : key(t('Gaz'), 'W', '↑', '→') + key(t('Tormoz, orqaga'), 'S', '↓', '←') + key(t('Chapga, oʻngga'), 'A', 'D') + key(t('Nitro'), t('Boʻshliq (Space)')) + key(t('Pauza'), 'P') + key(t('Qayta start'), 'R') + key(t('Ovoz'), 'M') + key(t('Kamera, ob-havo, kun vaqti'), 'C', 'O', 'T') + key(t('Toʻr raketasi (onlayn poygada)'), 'Q')
    const tip = (sign: Sign, name: string, text: string) => `<li>${icon(sign)}<b>${name}</b><span>${text}</span></li>`
    this.root.innerHTML = `${pageBar(t('{name} haqida', { name: BRAND.name }), 'data-info="close"')}<div><div>${eyebrow(t(touch ? 'Telefonda oʻynash' : 'Kompyuterda oʻynash'))}<h1>${t('Boshqaruv')}</h1>
      <dl>${keys}</dl>
      <p class="cars-note">${t('Mashinalar hayotdagilardan ilhomlangan. Nomi va nishoni oʻzimizniki.')}</p>
      ${onSite ? `<p class="links"><a href="../${LANG}/how-to-play/">${t('Toʻliq qoʻllanma')}</a><a href="../${LANG}/privacy/">${t('Maxfiylik')}</a><a href="../${LANG}/credits/">${t('Kreditlar')}</a></p>` : ''}</div>
      <div><img src="${road}" alt="" draggable="false" /><h2>${t('Bilib qoʻying')}</h2>
      <ul>
        ${tip('medal', t('Yulduzlar'), t('Har xaritada uchta yulduz bor: marra, tanga va vaqt. Har biri bir marta mukofot beradi.'))}
        ${tip('fuel', t('Benzin'), t('Benzin turganda ham kamayadi.'))}
        ${tip('bolt', t('Nitro'), t('Toʻla balon 10 soniyaga yetadi. Qoʻyib yuborsangiz, 17 soniyada 0 dan toʻladi.'))}
        ${tip('jump', t('Havoda boshqarish'), t('Havoda gaz va nitro burunni koʻtaradi, tormoz tushiradi, A va D salto qildiradi. Hammasini qoʻyib yuborsangiz, mashina oʻzi toʻgʻrilanadi.'))}
        ${tip('check', t('Toza qoʻnish'), t('Ikkala gʻildirakka birdan qoʻning: mashina oldinga otiladi. Ketma-ket silliq qoʻnish koʻproq tanga beradi.'))}
        ${tip('road', t('Qatorlar'), t('Tanga, olmos va benzin qatorlarda turadi: A va D bilan oʻsha qatorga oʻting.'))}
        ${tip('broken', t('Koʻprik'), t('Koʻprikda toʻxtamang: sinib tushadi.'))}
        ${tip('roof', t('Agʻdarilish'), t('Tomga tushsangiz, yurish tugaydi.'))}
        ${tip('gem', t('Olmos'), t('Olmos darajangizni oshiradi, yangi xaritalarni ochadi.'))}
        ${tip('cart', t('Toʻplamlar'), t('Noyob toʻplamlar olmosga olinadi. Tanga yetmasa ham olmos qoʻshiladi: 1 olmos = {n} tanga.', { n: GEM_COINS }))}
        ${tip('wallet', t('Tanga'), t('Bitta yurishda eng koʻpi bilan {n} tanga yigʻiladi.', { n: money(RUN_LIMIT) }))}
      </ul></div></div>`
    parent.append(this.root)
    this.root.addEventListener('click', (e) => { if (e.target === this.root || (e.target as Element).closest('[data-info]')) this.close() })
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.root.hidden) this.close() })
  }

  show(): void {
    this.root.hidden = false
    this.toggle(true)
    for (const el of this.root.querySelectorAll('div')) el.scrollTop = 0
    this.root.querySelector<HTMLButtonElement>('.back')!.focus({ preventScroll: true })
  }

  close(): void {
    this.root.hidden = true
    this.toggle(false)
  }
}
