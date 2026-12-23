import { CARS, ROUTES, type MapId } from '@sr/content'
import { MAX_PLAYERS, nameText, PHRASES, SLOT_COLORS, type Refusal } from '@sr/net'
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

  constructor(parent: HTMLElement, private readonly online: Online, private readonly toggle: (open: boolean) => void) {
    this.root.className = 'sheet online'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', 'Onlayn poyga')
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
    this.root.addEventListener('change', () => {
      const $ = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)
      const map = $<HTMLSelectElement>('[name=map]')
      if (map) online.setup(map.value as MapId | 'any', $<HTMLSelectElement>('[name=same]')!.value === '1', $<HTMLInputElement>('[name=bots]')!.checked)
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
    const server = this.root.querySelector('[data-server]')
    if (server) {
      const text = [place, link.rtt === null ? '' : `javob ${Math.max(1, Math.round(link.rtt))} ms`].filter(Boolean).join(', ')
      server.textContent = text && `Server: ${text}`
    }
    if (el && startsAt !== null) el.textContent = `Poyga ${Math.max(1, Math.ceil((startsAt - performance.now()) / 1000))} soniyadan keyin`
    if (this.shared && performance.now() > this.shared) { this.shared = 0; this.paint() }
  }

  private get address(): string {
    return `${this.online.base}#xona=${this.online.room?.code ?? ''}`
  }

  private async share(): Promise<void> {
    const text = this.address
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { return await navigator.share({ text: `Poygaga kel: ${text}` }) } catch (e) { if ((e as Error).name === 'AbortError') return }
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
    const box = (title: string, body: string) => `<div><h1>${title}</h1>${body}</div>`
    const only = (text: string, button = '') => box('Onlayn poyga', `<p>${text}</p><div class="row">${button}<button data-net="close"${button ? '' : ' class="main"'}>Yopish</button></div>`)
    if (online.refusal === 'old') return only('Oʻyin yangilangan, bu sahifa esa eski. Yangilasangiz, tanga va mashinalaringiz joyida qoladi.', '<button class="main" data-net="reload">Yangilash</button>')
    if (link.state === 'none') return only('Bu yerda onlayn poyga ishlamaydi: oʻyin boshqa sahifa ichida ochilgan va serverga ulana olmaydi. Oʻyinni oʻz manzilida oching.')
    if (link.state === 'off') return only('Serverga ulanib boʻlmadi. Internetni tekshiring. Yakka yurish, kunlik trassa va doʻst arvohi serversiz ham ishlaydi.', '<button class="main" data-net="retry">Qayta urinish</button>')
    if (link.state === 'idle' || link.state === 'connecting') return only('Ulanmoqda…')
    if (!room) {
      const n = online.count
      return box('Onlayn poyga', `<p class="here"><i></i>${n > 1 ? `Hozir ${n} kishi onlayn` : 'Hozir onlaynda faqat siz'}<span data-server></span></p>
        <div class="row two"><button class="main" data-net="quick">Tez poyga</button><button data-net="open">Xona ochish</button></div>
        <p>Tez poygada raqib oʻzi topiladi, yoʻl va mashina hammaga bir xil. Xonaga doʻstlaringizni havola yoki kod bilan chaqirasiz.</p>
        <form><label for="room-code">Doʻstingiz bergan xona kodi</label>
          <div class="row"><input id="room-code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Masalan, K7MP" /><button>Kirish</button></div>
          <p class="wrong" role="alert">${WHY[online.refusal!] ?? ''}</p></form>
        <p class="alias"><span>Nomingiz: <b>${online.title}</b></span><button data-net="rename">Boshqa nom</button></p>
        <div class="row"><button data-net="close">Yopish</button></div>`)
    }
    const me = room.members.find((m) => m.id === link.id)
    const members = room.members.map((m) => {
      const said = online.said.get(m.id)
      const notes = [m.id === link.id ? 'siz' : '', m.host && !room.open ? 'xona egasi' : '', m.away ? 'aloqasi uzildi' : '', room.racing && m.racing ? 'poygada' : ''].filter(Boolean)
      const pal = online.pals?.list.some((f) => f.id === m.id)
      const add = !online.pals || m.id === link.id || !m.pal || pal ? '' : this.asked.has(m.id) ? '<small class="far">soʻrov yuborildi</small>' : `<button class="act" data-net="pal" data-n="${m.id}">Doʻst boʻlish</button>`
      if (pal) notes.unshift('doʻst')
      return `<li${m.away ? ' class="away"' : ''}><i style="background:${slotColor(m.slot)}"></i><span><b>${nameText(m.name)}</b><small>${[room.same || room.open ? '' : CARS[m.car].name, ...notes].filter(Boolean).join(', ')}</small></span>${add}${said && said.until > performance.now() ? `<q>${PHRASES[said.n]}</q>` : ''}</li>`
    }).join('')
    const list = `<ul class="crew">${members}</ul>`
    const talk = room.members.length > 1 ? `<div class="talk" role="group" aria-label="Tayyor iboralar">${PHRASES.map((p, i) => `<button data-net="say" data-n="${i}">${p}</button>`).join('')}</div>` : ''
    const wait = room.racing && !me?.racing ? '<p class="when">Poyga ketyapti, keyingisiga qoʻshilasiz.</p>' : room.racing ? '<p class="when">Qolganlar hali yoʻlda.</p>' : ''
    const lost = link.state === 'lost' ? '<p class="wrong" role="alert">Aloqa uzildi, qayta ulanmoqda…</p>' : ''
    if (room.open) {
      const alone = room.members.length < 2
      return box(alone ? 'Raqib kutilmoqda' : 'Poyga yigʻildi', `${lost}${wait || (alone ? '<p>Ikkinchi oʻyinchi kelishi bilan sanoq boshlanadi. Kutgingiz kelmasa, hozir kompyuter raqiblar bilan yuring.</p>' : '<p class="when" data-left></p>')}
        ${list}${talk}<div class="row">${online.mayStart ? '<button class="main" data-net="start">Kompyuter bilan boshlash</button>' : ''}<button data-net="leave">Chiqish</button></div>`)
    }
    const host = me?.host
    // Onlayn do'stlar shu yerning o'zidan chaqiriladi.
    const near = room.members.length < MAX_PLAYERS ? (online.pals?.list ?? []).filter((f) => f.state !== 'off' && f.state !== 'race' && !room.members.some((m) => m.id === f.id)) : []
    const pals = near.length ? `<div class="near"><h2>Onlayn doʻstlar</h2><div class="talk">${near.map((f) => `<button data-net="call" data-code="${f.code}"${online.calledTo.has(f.code) ? ' disabled' : ''}>${nameText(f.name)}<b>${online.calledTo.has(f.code) ? 'chaqirildi' : 'chaqirish'}</b></button>`).join('')}</div></div>` : ''
    const heard = online.palNote ? `<p class="said" role="status">${online.palNote}</p>` : ''
    const map = room.map === 'any' ? 'Tasodifiy xarita' : ROUTES.find((r) => r.id === room.map)!.name
    const rules = host
      ? `<div class="rules"><label>Xarita<select name="map"><option value="any">Tasodifiy</option>${ROUTES.map((r) => `<option value="${r.id}"${room.map === r.id ? ' selected' : ''}>${r.name}</option>`).join('')}</select></label>
          <label>Mashina<select name="same"><option value="1">Hammaga bir xil</option><option value="0"${room.same ? '' : ' selected'}>Har kim oʻzinikida</option></select></label>
          <label class="tick"><input type="checkbox" name="bots"${room.bots ? ' checked' : ''} />Boʻsh joylarga kompyuter raqib qoʻshilsin</label></div>`
      : `<p>${map}. ${room.same ? 'Mashina hammaga bir xil.' : 'Har kim oʻz mashinasida.'}${room.bots ? ' Boʻsh joylarga kompyuter raqib qoʻshiladi.' : ''}</p>`
    const start = host ? `<button class="main" data-net="start"${online.mayStart ? '' : ' disabled'}>Boshlash</button>` : ''
    return box(`Xona <span class="code" aria-label="${[...room.code].join(' ')}">${room.code}</span>`, `${lost}${wait}
      <div class="row invite"><button data-net="share">${this.shared ? 'Havola nusxalandi' : 'Havola yuborish'}</button></div><input class="link" readonly hidden value="${this.address}" aria-label="Xona havolasi" />
      ${list}${pals}${heard}${rules}${talk}${host || room.racing ? '' : '<p>Poygani xona egasi boshlaydi.</p>'}
      <div class="row">${start}<button data-net="leave">Chiqish</button></div>`)
  }
}
