import { CARS, ROUTES, type CarKey, type MapId } from '@sr/content'
import { MAX_PLAYERS, PHRASES, SLOT_COLORS, type Refusal } from '@sr/net'
import { t } from '../lang/index.ts'
import { nameText } from '../lang/names.ts'
import { noServer } from '../place.ts'
import { icon, PLAY } from '../symbols.ts'
import city from '../assets/photo/shahar.webp'
import { eyebrow, pageBar } from '../logo.ts'
import type { Online } from './online.ts'

export const slotColor = (slot: number) => `#${SLOT_COLORS[slot].toString(16).padStart(6, '0')}`

const WHY: Partial<Record<Refusal, string>> = {
  'no-room': 'Bunday xona topilmadi. Kodni tekshiring: xona egasi chiqib ketgan boʻlishi ham mumkin.',
  full: 'Xona toʻla: bitta poygada 6 kishi boʻladi.',
}

/** Onlayn oyna: tez poyga, xona ochish, kod bilan kirish va start oldidagi kutish. */
export class Lobby {
  private readonly root = document.createElement('section')
  private painted = ''
  private timer = 0
  private shared = 0
  /** Shu xonada do'stlikka taklif qilinganlar. */
  private readonly asked = new Set<number>()

  constructor(parent: HTMLElement, private readonly online: Online, private readonly toggle: (open: boolean) => void, private readonly garage: () => CarKey[]) {
    this.root.className = 'sheet page online'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', t('Onlayn poyga'))
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-net]')
      const a = b?.dataset.net
      if (a === 'close' || (e.target === this.root && !online.room)) this.close()
      else if (a === 'rename') online.rename()
      else if (a === 'quick') online.quick()
      else if (a === 'open') online.open()
      else if (a === 'start') online.start()
      else if (a === 'leave') { online.leave(); this.paint() }
      else if (a === 'retry') online.need('lobby')
      else if (a === 'reload') location.reload()
      else if (a === 'share') void this.share()
      else if (a === 'say') online.say(Number(b!.dataset.n))
      else if (a === 'pal') { online.ask(Number(b!.dataset.n)); this.asked.add(Number(b!.dataset.n)); this.paint() }
      else if (a === 'call') online.invite(b!.dataset.code!)
    })
    this.root.addEventListener('change', (e) => {
      if ((e.target as HTMLSelectElement).name === 'ride') return online.ride((e.target as HTMLSelectElement).value as CarKey)
      const $ = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)
      const map = $<HTMLSelectElement>('[name=map]')
      if (map) online.setup(map.value as MapId | 'any', $<HTMLInputElement>('[name=bots]')!.checked)
    })
    this.root.addEventListener('submit', (e) => {
      e.preventDefault()
      const text = this.root.querySelector<HTMLInputElement>('#room-code')!.value
      online.join(/xona=([\w-]+)/.exec(text)?.[1] ?? text)
    })
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.root.hidden && !online.room) this.close() })
  }

  get shown(): boolean {
    return !this.root.hidden
  }

  /** `code` — havoladan kelgan xona. */
  show(code = ''): void {
    this.online.need('lobby')
    this.online.palNote = ''
    if (code) this.online.join(code)
    this.painted = ''
    this.root.hidden = false
    this.toggle(true)
    this.paint()
    this.root.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true })
    clearInterval(this.timer)
    this.timer = window.setInterval(() => this.tick(), 200)
  }

  /** Oyna yopiladi, xona qoladi (poyga boshlandi). */
  hide(): void {
    this.root.hidden = true
    clearInterval(this.timer)
    this.toggle(false)
  }

  close(): void {
    this.online.leave()
    this.hide()
    this.online.drop('lobby')
  }

  /** Faqat o'zgargan bo'lsa qayta chiziladi: yozilayotgan kod va tanlangan tugma joyida qoladi. */
  paint(): void {
    if (this.root.hidden) return
    const html = this.html()
    if (html !== this.painted) {
      const typed = this.root.querySelector<HTMLInputElement>('#room-code')?.value ?? ''
      const active = document.activeElement
      const mark = this.root.contains(active) ? (active as HTMLElement).dataset.net ?? (active as HTMLInputElement).name : ''
      this.painted = html
      this.root.innerHTML = html
      const input = this.root.querySelector<HTMLInputElement>('#room-code')
      if (input) input.value = typed
      if (mark) (this.root.querySelector<HTMLElement>(`[data-net="${mark}"], [name="${mark}"]`) ?? this.root.querySelector<HTMLElement>('.main, button'))?.focus({ preventScroll: true })
    }
    this.tick()
  }

  private tick(): void {
    const el = this.root.querySelector('[data-left]')
    const { startsAt, place, link } = this.online
    const server = this.root.querySelector<HTMLElement>('[data-server]')
    if (server) {
      const text = link.rtt === null ? '' : `${Math.max(1, Math.round(link.rtt))} ms`
      server.innerHTML = text && icon('signal') + text
      server.title = place
    }
    if (el && startsAt !== null) el.textContent = t('Poyga {n} soniyadan keyin', { n: Math.max(1, Math.ceil((startsAt - performance.now()) / 1000)) })
    if (this.shared && performance.now() > this.shared) { this.shared = 0; this.paint() }
  }

  private get address(): string {
    return `${this.online.base}#xona=${this.online.room?.code ?? ''}`
  }

  private async share(): Promise<void> {
    const text = this.address
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { return await navigator.share({ text: t('Poygaga kel: {link}', { link: text }) }) } catch (e) { if ((e as Error).name === 'AbortError') return }
    }
    try {
      await navigator.clipboard.writeText(text)
      this.shared = performance.now() + 1800
      this.paint()
    } catch {
      const field = this.root.querySelector<HTMLInputElement>('.link')!
      field.hidden = false
      field.focus()
      field.select()
    }
  }

  private html(): string {
    const { online } = this
    const { link, room } = online
    const wait = link.state === 'idle' || link.state === 'connecting' || link.state === 'off' || link.state === 'none'
    const box = (title: string, body: string) => `${pageBar(t('Onlayn poyga'), 'data-net="close"')}<div style="background-image:url(${city})"><div class="hero">${eyebrow(t('6 kishigacha'))}<b>${t('Birga')}<i>${t('haydang.')}</i></b>
      <p>${t('Ochiq poygada qatnashing yoki doʻstlaringiz uchun alohida xona oching.')}</p>${wait ? '' : `<p class="here">${icon('globe')}<b>${online.count > 1 ? t('Hozir onlayn: {n}', { n: online.count }) : t('Serverga ulangan')}</b><span data-server></span></p>`}</div>
      <div class="board"><h1><span>${title}</span></h1>${body}</div></div>`
    const only = (text: string, button = '') => box(t('Onlayn poyga'), `<p>${text}</p>${button && `<div class="row">${button}</div>`}`)
    if (online.refusal === 'old') return only(t('Oʻyin yangilangan, bu sahifa esa eski. Yangilasangiz, tanga va mashinalaringiz joyida qoladi.'), `<button class="main" data-net="reload">${icon('restart')}${t('Yangilash')}</button>`)
    if (link.state === 'none') return only(noServer(t('Onlayn poyga')))
    if (link.state === 'off') return only(t('Serverga ulanib boʻlmadi. Internetni tekshiring. Yakka yurish, kunlik trassa va doʻst arvohi serversiz ham ishlaydi.'), `<button class="main" data-net="retry">${icon('restart')}${t('Qayta urinish')}</button>`)
    if (link.state === 'idle' || link.state === 'connecting') return only(t('Ulanmoqda…'))
    if (!room) {
      return box(t('Poygani tanlang'), `<div class="row two"><button class="main" data-net="quick">${t('Tez poyga')}${icon('bolt')}</button><button data-net="open">${t('Xona ochish')}${icon('plus')}</button></div>
        <form><label for="room-code">${t('Xona kodi')}</label>
          <div class="row"><input id="room-code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${t('Masalan, {code}', { code: 'K7MP' })}" /><button>${t('Kirish')}${icon('enter')}</button></div>
          <p class="wrong" role="alert">${t(WHY[online.refusal!] ?? '')}</p></form>
        <p class="alias"><span>${online.login ? `${t('Doʻstlarga nomingiz:')} <b>${online.login}</b><br>${t('Notanishlarga:')}` : t('Nomingiz:')} <b>${online.alias}</b></span><button data-net="rename">${icon('dice')}${t('Boshqa nom')}</button></p>`)
    }
    const me = room.members.find((m) => m.id === link.id)
    const members = room.members.map((m) => {
      const said = online.said.get(m.id)
      const notes = [m.id === link.id ? 'siz' : '', m.host && !room.open ? 'xona egasi' : '', m.away ? 'aloqasi uzildi' : '', room.racing && m.racing ? 'poygada' : ''].filter(Boolean).map((x) => t(x))
      const pal = online.pals?.list.some((f) => f.id === m.id)
      const add = !online.pals || m.id === link.id || !m.pal || pal ? '' : this.asked.has(m.id) ? '<small class="far">' + t('soʻrov yuborildi') + '</small>' : `<button class="act" data-net="pal" data-n="${m.id}">${t('Doʻst boʻlish')}</button>`
      if (pal) notes.unshift(t('doʻst'))
      return `<li${m.away ? ' class="away"' : ''}><i style="background:${slotColor(m.slot)}"></i><span><b>${nameText(m.name)}</b><small>${[CARS[m.car].name, ...notes].filter(Boolean).join(', ')}</small></span>${add}${said && said.until > performance.now() ? `<q>${t(PHRASES[said.n])}</q>` : ''}</li>`
    }).join('')
    const list = `<ul class="crew">${members}</ul>`
    const talk = room.members.length > 1 ? `<div class="talk" role="group" aria-label="${t('Tayyor iboralar')}">${PHRASES.map((p, i) => `<button data-net="say" data-n="${i}">${t(p)}</button>`).join('')}</div>` : ''
    const later = room.racing && !me?.racing ? `<p class="when">${t('Poyga ketyapti, keyingisiga qoʻshilasiz.')}</p>` : room.racing ? `<p class="when">${t('Qolganlar hali yoʻlda.')}</p>` : ''
    // Mashinani garajga qaytmasdan, shu yerda almashtirsa bo'ladi.
    const cars = this.garage()
    const mine = me && !me.racing && cars.length > 1 ? `<label>${t('Mashinangiz')}<select name="ride">${cars.map((k) => `<option value="${k}"${me.car === k ? ' selected' : ''}>${CARS[k].name}</option>`).join('')}</select></label>` : ''
    const lost = link.state === 'lost' ? `<p class="wrong" role="alert">${t('Aloqa uzildi, qayta ulanmoqda…')}</p>` : ''
    if (room.open) {
      const alone = room.members.length < 2
      return box(t(alone ? 'Raqib kutilmoqda' : 'Poyga yigʻildi'), `${lost}${later || (alone ? `<p>${t('Ikkinchi oʻyinchi kelishi bilan sanoq boshlanadi. Kutgingiz kelmasa, hozir kompyuter raqiblar bilan yuring.')}</p>` : '<p class="when" data-left></p>')}
        ${list}${mine && `<div class="rules">${mine}</div>`}${talk}<div class="row">${online.mayStart ? `<button class="main" data-net="start">${icon('bot')}${t('Kompyuter bilan boshlash')}</button>` : ''}<button data-net="leave">${icon('out')}${t('Chiqish')}</button></div>`)
    }
    const host = me?.host
    // Onlayn do'stlar shu yerning o'zidan chaqiriladi.
    const near = room.members.length < MAX_PLAYERS ? (online.pals?.list ?? []).filter((f) => f.state !== 'off' && f.state !== 'race' && !room.members.some((m) => m.id === f.id)) : []
    const pals = near.length ? `<div class="near"><h2>${t('Onlayn doʻstlar')}</h2><div class="talk">${near.map((f) => `<button data-net="call" data-code="${f.code}"${online.calledTo.has(f.code) ? ' disabled' : ''}>${nameText(f.name)}<b>${t(online.calledTo.has(f.code) ? 'chaqirildi' : 'chaqirish')}</b></button>`).join('')}</div></div>` : ''
    const heard = online.palNote ? `<p class="said" role="status">${online.palNote}</p>` : ''
    const map = t(room.map === 'any' ? 'Tasodifiy xarita' : ROUTES.find((r) => r.id === room.map)!.name)
    const rules = host
      ? `<div class="rules"><label>${t('Xarita')}<select name="map"><option value="any">${t('Tasodifiy')}</option>${ROUTES.map((r) => `<option value="${r.id}"${room.map === r.id ? ' selected' : ''}>${t(r.name)}</option>`).join('')}</select></label>
          ${mine}
          <label class="tick"><input type="checkbox" name="bots"${room.bots ? ' checked' : ''} />${t('Boʻsh joylarga kompyuter raqib qoʻshilsin')}</label></div>`
      : `<p>${map}.${room.bots ? ` ${t('Boʻsh joylarga kompyuter raqib qoʻshiladi.')}` : ''}</p>${mine && `<div class="rules">${mine}</div>`}`
    const start = host ? `<button class="main" data-net="start"${online.mayStart ? '' : ' disabled'}>${PLAY}${t('Boshlash')}</button>` : ''
    return box(`${t('Xona')} <span class="code" aria-label="${[...room.code].join(' ')}">${room.code}</span>`, `${lost}${later}
      <div class="row invite"><button data-net="share">${icon(this.shared ? 'check' : 'send')}${t(this.shared ? 'Havola nusxalandi' : 'Havola yuborish')}</button></div><input class="link" readonly hidden value="${this.address}" aria-label="${t('Xona havolasi')}" />
      ${list}${pals}${heard}${rules}${talk}${host || room.racing ? '' : `<p>${t('Poygani xona egasi boshlaydi.')}</p>`}
      <div class="row">${start}<button data-net="leave">${icon('out')}${t('Chiqish')}</button></div>`)
  }
}
