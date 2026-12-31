import { BRAND, CARS, ROUTES } from '@sr/content'
import { FRIEND_GIFT, MAX_FRIENDS, type Friend } from '@sr/net'
import { money, t } from '../lang/index.ts'
import { nameText } from '../lang/names.ts'
import { eyebrow } from '../logo.ts'
import { coin } from '../menu.ts'
import { noServer, serverPlace } from '../place.ts'
import { icon } from '../symbols.ts'
import type { Online } from './online.ts'

/** Kod o'qilishi oson bo'lsin: K7M PQ4. */
const spaced = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`
const ORDER = { menu: 0, room: 0, solo: 1, race: 1, off: 2 }
const dots = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12v.01M12 12v.01M19 12v.01"/></svg>'

export interface FriendsEvents {
  toggle(open: boolean): void
  /** Xona oynasi ochiladi: do'st chaqirilgan yoki uning xonasiga kirilyapti. */
  room(act: () => void): void
  /** O'zimizning rekordlar, ROUTES tartibida. */
  best(): number[]
}

/** Do'stlar oynasi: kod, so'rovlar, kim onlayn, birga poyga, sovg'a va do'stlar orasidagi rekordlar. */
export class FriendsSheet {
  private readonly root = document.createElement('section')
  private painted = ''
  private page: 'list' | 'records' = 'list'
  private map = 0
  /** Qo'shimcha amallari ochilgan do'st. */
  private more = ''
  private sure = false
  private shared = 0
  /** Havoladan kelgan do'st kodi. */
  private offered = ''

  constructor(parent: HTMLElement, private readonly online: Online, private readonly events: FriendsEvents) {
    this.root.className = 'sheet drawer online friends'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', t('Doʻstlar'))
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) return this.close()
      const b = (e.target as Element).closest<HTMLElement>('[data-pal]')
      if (!b) return
      const { pal, code = '' } = b.dataset
      if (pal === 'close') this.close()
      else if (pal === 'on') { online.enableFriends(); if (this.offered) online.ask(this.offered); this.offered = '' }
      else if (pal === 'retry') online.need('friends')
      else if (pal === 'share') void this.share()
      else if (pal === 'rename') online.rename()
      else if (pal === 'yes' || pal === 'no') online.answer(code, pal === 'yes')
      else if (pal === 'gifts') online.takeGifts()
      else if (pal === 'gift') online.gift(code)
      else if (pal === 'call') { this.close(); events.room(() => online.invite(code)) }
      else if (pal === 'follow') { this.close(); events.room(() => online.follow(code)) }
      else if (pal === 'more') this.more = this.more === code ? '' : code
      else if (pal === 'part') { online.part(code); this.more = '' }
      else if (pal === 'list' || pal === 'records') this.page = pal
      else if (pal === 'map') this.map = Number(b.dataset.n)
      else if (pal === 'wipe') this.sure = true
      else if (pal === 'keep') this.sure = false
      else if (pal === 'forget') { this.sure = false; online.forget() }
      this.paint()
    })
    this.root.addEventListener('submit', (e) => {
      e.preventDefault()
      const field = this.root.querySelector<HTMLInputElement>('#pal-code')!
      const code = /dost=([\w-]+)/.exec(field.value)?.[1] ?? field.value
      if (!code.trim()) return
      online.ask(code)
      field.value = this.offered = ''
    })
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.root.hidden) this.close() })
  }

  show(code = ''): void {
    this.offered = code
    this.online.palNote = ''
    this.sure = false
    this.painted = ''
    if (this.online.friendly) this.online.need('friends')
    this.root.hidden = false
    this.events.toggle(true)
    this.paint()
    const field = this.root.querySelector<HTMLInputElement>('#pal-code')
    if (code && field) field.value = spaced(code)
    this.root.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true })
  }

  close(): void {
    if (this.root.hidden) return
    this.root.hidden = true
    this.events.toggle(false)
  }

  /** Faqat o'zgargan bo'lsa qayta chiziladi: yozilayotgan kod, aylantirilgan joy va tanlangan tugma qoladi. */
  paint(): void {
    if (this.root.hidden) return
    const html = this.html()
    if (html === this.painted) return
    const $ = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)
    const typed = $<HTMLInputElement>('#pal-code')?.value ?? ''
    const at = this.root.firstElementChild?.scrollTop ?? 0
    const active = this.root.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null
    const mark = active && (active.id ? `#${active.id}` : `[data-pal="${active.dataset.pal}"]${active.dataset.code ? `[data-code="${active.dataset.code}"]` : ''}${active.dataset.n ? `[data-n="${active.dataset.n}"]` : ''}`)
    this.painted = html
    this.root.innerHTML = html
    const field = $<HTMLInputElement>('#pal-code')
    if (field) field.value = typed || (this.offered && spaced(this.offered))
    this.root.firstElementChild!.scrollTop = at
    if (mark) ($(mark) ?? $('.main, button'))?.focus({ preventScroll: true })
  }

  private async share(): Promise<void> {
    const text = `${this.online.base}#dost=${this.online.pals?.code ?? ''}`
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { return await navigator.share({ text: t('{game} oʻyinida doʻst boʻlaylik: {link}', { game: BRAND.name, link: text }) }) } catch (e) { if ((e as Error).name === 'AbortError') return }
    }
    try {
      await navigator.clipboard.writeText(text)
      this.shared = performance.now() + 1800
      setTimeout(() => { this.shared = 0; this.paint() }, 1850)
      this.paint()
    } catch {
      const field = this.root.querySelector<HTMLInputElement>('.link')!
      field.hidden = false
      field.focus()
      field.select()
    }
  }

  private status({ state, free, ago }: Friend): string {
    if (state === 'menu') return t('garajda')
    if (state === 'solo') return t('yakka yuryapti')
    if (state === 'race') return t('poygada')
    if (state === 'room') return t(free ? 'xonada, raqib kutyapti' : 'xonada')
    return ago > 1 ? t('{n} kun oldin kirgan', { n: ago }) : t(ago ? 'kecha kirgan' : 'bugun kirgan')
  }

  private row(f: Friend): string {
    const name = nameText(f.name)
    const on = f.state !== 'off'
    const [w, l] = f.score
    const main = f.free ? `<button class="act" data-pal="follow" data-code="${f.code}">${t('Qoʻshilish')}</button>`
      : on && f.state !== 'race' ? `<button class="act" data-pal="call" data-code="${f.code}">${t('Chaqirish')}${icon('flag')}</button>` : ''
    return `<li class="${on ? 'on' : ''}"><i class="ride" aria-hidden="true">${name.slice(0, 1).toUpperCase()}</i>
      <span><b>${name}</b><small>${this.status(f)}${w + l ? `, ${t('hisob')} ${w}:${l}` : ''}</small></span>
      <button class="icon${f.gave ? ' done' : ''}" data-pal="gift" data-code="${f.code}" aria-label="${name}: ${f.gave ? t('bugun sovgʻa yuborilgan') : t('{n} tanga sovgʻa yuborish', { n: FRIEND_GIFT })}" ${f.gave ? 'disabled' : ''}>${icon('gift')}</button>${main}
      <button class="icon" data-pal="more" data-code="${f.code}" aria-label="${name}: ${t('yana')}" aria-expanded="${this.more === f.code}">${dots}</button>
      ${this.more === f.code ? `<p class="extra">${CARS[f.car].name}. ${t('Kodi {code}.', { code: spaced(f.code) })}<button data-pal="part" data-code="${f.code}">${t('Roʻyxatdan chiqarish')}</button></p>` : ''}</li>`
  }

  private records(list: Friend[]): string {
    const rows = [...list.map((f) => ({ name: nameText(f.name), metres: f.best[this.map], me: false })), { name: this.online.title, metres: this.events.best()[this.map], me: true }].sort((a, b) => b.metres - a.metres)
    const { length } = ROUTES[this.map]
    return `<div class="talk maps" role="group" aria-label="${t('Xarita')}">${ROUTES.map((r, i) => `<button data-pal="map" data-n="${i}" aria-pressed="${i === this.map}">${t(r.name)}</button>`).join('')}</div>
      <ol class="records">${rows.map((r) => `<li${r.me ? ' class="me"' : ''}><span>${r.name}${r.me ? ` (${t('siz')})` : ''}</span><b>${r.metres ? t('{n} m', { n: money(r.metres) }) : t('hali yurmagan')}</b><s style="--v:${Math.min(1, r.metres / length).toFixed(3)}"></s></li>`).join('')}</ol>`
  }

  private html(): string {
    const { online } = this
    const { pals, link } = online
    const box = (body: string) => `<div><button class="shut" data-pal="close" aria-label="${t('Yopish')}">${icon('cross')}</button>${eyebrow(t('Hamjamiyat'))}<h1>${t('Doʻstlar')}</h1>${body}</div>`
    if (link.state === 'none' || !serverPlace()) return box(`<p>${noServer(t('Doʻstlar boʻlimi'))}</p>`)
    if (!online.friendly) return box(`<p>${t('Doʻstingizni kod bilan qoʻshing: u qachon oʻynayotganini koʻrasiz, bitta bosishda poygaga chaqirasiz, har kuni sovgʻa yuborasiz.')}</p>
      ${this.offered ? `<p>${t('{code} kodli oʻyinchi sizni doʻstlikka chaqirgan.', { code: `<b>${spaced(this.offered)}</b>` })}</p>` : ''}
      <p class="fine">${t('Buning uchun serverda oʻyindagi nomingiz, tasodifiy kodingiz, mashinangiz, rekordlaringiz, oxirgi kirgan kuningiz va doʻstlar roʻyxati saqlanadi. Haqiqiy ism, telefon yoki pochta soʻralmaydi. Istagan payt oʻchirasiz.')}</p>
      <div class="row"><button class="main" data-pal="on">${icon('check')}${t(this.offered ? 'Yoqish va soʻrov yuborish' : 'Yoqish')}</button></div>`)
    if (link.state === 'off') return box(`<p>${t('Serverga ulanib boʻlmadi. Internetni tekshiring, roʻyxatingiz serverda saqlanib turibdi.')}</p><div class="row"><button class="main" data-pal="retry">${icon('restart')}${t('Qayta urinish')}</button></div>`)
    if (!pals) return box(`<p>${t('Ulanmoqda…')}</p>`)

    const list = [...pals.list].sort((a, b) => +b.free - +a.free || ORDER[a.state] - ORDER[b.state] || a.ago - b.ago)
    const here = list.filter((f) => f.state !== 'off').length
    const asks = pals.asks.map((a) => `<li class="ask"><span><b>${nameText(a.name)}</b><small>${t('doʻst boʻlmoqchi')}</small></span><button class="act" data-pal="yes" data-code="${a.code}">${t('Qabul qilish')}</button><button class="icon" data-pal="no" data-code="${a.code}" aria-label="${nameText(a.name)}: ${t('rad etish')}">${icon('cross')}</button></li>`).join('')
    const sent = pals.sent.map((a) => `<li class="ask"><span><b>${nameText(a.name)}</b><small>${t('javobi kutilmoqda')}</small></span><button class="icon" data-pal="part" data-code="${a.code}" aria-label="${nameText(a.name)}: ${t('soʻrovni qaytarib olish')}">${icon('cross')}</button></li>`).join('')
    const tabs = list.length ? `<div class="pages" role="group" aria-label="${t('Boʻlim')}"><button data-pal="list" aria-pressed="${this.page === 'list'}">${t('Roʻyxat')}, ${here ? t('onlayn: {n}', { n: here }) : `${list.length} / ${MAX_FRIENDS}`}</button><button data-pal="records" aria-pressed="${this.page === 'records'}">${icon('trophy')}${t('Rekordlar')}</button></div>` : ''
    const body = !list.length ? (asks || sent ? '' : `<p class="empty">${t('Hali doʻst yoʻq. Kodingizni doʻstingizga yuboring yoki uning kodini yuqoriga yozing.')}</p>`)
      : this.page === 'records' ? this.records(list) : `<ul class="crew pals">${list.map((f) => this.row(f)).join('')}</ul>`
    return box(`${link.state === 'lost' ? `<p class="wrong" role="alert">${t('Aloqa uzildi, qayta ulanmoqda…')}</p>` : ''}
      <div class="plate"><span><small>${t('Kodingiz')}</small><b class="code" aria-label="${[...pals.code].join(' ')}">${spaced(pals.code)}</b></span><button data-pal="share">${t(this.shared ? 'Nusxalandi' : 'Ulashish')}${icon(this.shared ? 'check' : 'share')}</button></div>
      <input class="link" readonly hidden value="${online.base}#dost=${pals.code}" aria-label="${t('Doʻstlik havolasi')}" />
      <form><label for="pal-code">${t('Doʻstingizning kodi')}</label><div class="row"><input id="pal-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${t('Masalan, {code}', { code: 'K7M PQ4' })}" /><button>${t('Qoʻshish')}${icon('plus')}</button></div>
        <p class="said" role="status">${online.palNote}</p></form>
      ${pals.gifts ? `<div class="plate gifts">${icon('gift')}<span><b>${t('Sovgʻa keldi: {n}', { n: pals.gifts })}</b><small>${t('doʻstlaringizdan')}</small></span><button class="main" data-pal="gifts">${t('Olish')} ${coin}${money(pals.gifts * FRIEND_GIFT)}</button></div>` : ''}
      ${asks || sent ? `<ul class="crew">${asks}${sent}</ul>` : ''}${tabs}${body}
      <p class="alias"><span>${t('Nomingiz:')} <b>${online.title}</b></span>${online.login ? '' : `<button data-pal="rename">${icon('dice')}${t('Boshqa nom')}</button>`}</p>
      ${this.sure ? `<p class="wrong">${t('Kodingiz, doʻstlar roʻyxati va hisob serverdan butunlay oʻchadi. Tanga va mashinalaringiz qoladi.')}</p><div class="row"><button data-pal="forget">${icon('trash')}${t('Oʻchirish')}</button><button class="main" data-pal="keep">${t('Qolsin')}</button></div>`
        : `<div class="row"><button class="quiet" data-pal="wipe">${t('Boʻlimni oʻchirish')}</button></div>`}`)
  }
}

/** Do'st chaqirganda ekran tepasida chiqadigan kichik taklif. */
export class Call {
  private readonly root = document.createElement('div')
  private timer = 0

  constructor(parent: HTMLElement, private readonly accept: (room: string) => void) {
    this.root.className = 'call'
    this.root.hidden = true
    this.root.setAttribute('role', 'alert')
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button')
      if (!b) return
      this.hide()
      if (b.dataset.room) this.accept(b.dataset.room)
    })
  }

  show(name: string, room: string): void {
    this.root.innerHTML = `<p>${t('{name} poygaga chaqiryapti', { name: `<b>${name}</b>` })}</p><button data-room="${room}">${icon('flag')}${t('Qoʻshilish')}</button><button class="later">${t('Keyin')}</button>`
    this.root.hidden = false
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => this.hide(), 20_000)
  }

  hide(): void {
    clearTimeout(this.timer)
    this.root.hidden = true
  }
}
