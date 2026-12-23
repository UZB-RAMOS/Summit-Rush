import { carById, CARS, dailyCourse, dailyLeft, routeById, type CarKey } from '@sr/content'
import { nameText } from '@sr/net'
import { decodeReplay, type Replay } from '@sr/sim'
import { clock } from './hud.ts'
import { miniature, money, PICTURES } from './menu.ts'
import type { Online } from './online/online.ts'
import { DAILY_ID, store, type Save } from './save.ts'

export interface Challenge { replay: Replay; metres: number; /** Reytingdagi nom; bo'lmasa — do'st yuborgan. */ name?: string }

/** Reytingga yuborishga rozilik: o'yinchi o'zi yoqadi. */
export const sharing = () => store.get('board') === 'on'

/** Havola yoki yalang'och kod: ikkalasi ham ochiladi. */
export function readChallenge(text: string): Challenge | null {
  const code = /arvoh=([\w-]+)/.exec(text)?.[1] ?? text.trim().split(/\s+/).sort((a, b) => b.length - a.length)[0] ?? ''
  return decodeReplay(code)
}

/** Haydash havolasi. O'yin boshqa sahifa ichida ochilgan bo'lsa, manzil unikidir: faqat kod beriladi. */
export function challengeText(code: string): string {
  return window.top === window && location.protocol.startsWith('http') ? `${location.origin}${location.pathname}#arvoh=${code}` : code
}

const left = (ms: number) => {
  const m = Math.max(1, Math.ceil(ms / 60_000))
  return m < 60 ? `${m} daqiqa` : `${Math.floor(m / 60)} soat${m % 60 ? ` ${m % 60} daqiqa` : ''}`
}

/** Kunlik trassa va do'stning arvohi oynasi. */
export class Duel {
  private readonly root = document.createElement('section')
  challenge: Challenge | null = null

  constructor(parent: HTMLElement, private readonly save: Save, private readonly online: Online, private readonly events: { daily(): void; challenge(c: Challenge): void; toggle(open: boolean): void }) {
    this.root.className = 'sheet'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', 'Kunlik trassa va doʻst arvohi')
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const a = (e.target as Element).closest<HTMLElement>('[data-duel]')?.dataset.duel
      if (e.target === this.root || a === 'close') this.close()
      else if (a === 'daily') { this.close(); events.daily() }
      else if (a === 'go' && this.challenge) { const c = this.challenge; this.close(); events.challenge(c) }
      else if (a === 'refuse') { this.challenge = null; this.paint() }
      else if (a === 'leader') void this.leader()
      else if (a === 'ranks' || a === 'track') {
        this.ranks(a === 'ranks')
        this.root.querySelector<HTMLElement>(`[data-duel="${a === 'ranks' ? 'track' : 'ranks'}"]`)?.focus({ preventScroll: true })
      }
      else if (a === 'retry') online.watch(dailyCourse(Date.now()).day)
    })
    this.root.addEventListener('change', (e) => {
      const box = e.target as HTMLInputElement
      if (box.name !== 'share') return
      store.set('board', box.checked ? 'on' : 'off')
      // Yoqilganda bugungi eng yaxshi yurish darrov yuboriladi.
      const { day } = dailyCourse(Date.now())
      const code = box.checked ? this.save.ghost(DAILY_ID + day) : null
      if (!code || !this.save.best(DAILY_ID + day)) return
      this.note = 'Bugungi yurishingiz tekshirilmoqda…'
      this.ladder()
      void online.submit(day, code).then((text) => { this.note = text; this.ladder() })
    })
    this.root.addEventListener('submit', (e) => {
      e.preventDefault()
      this.accept(this.root.querySelector<HTMLInputElement>('#code')!.value)
    })
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.root.hidden) this.close() })
  }

  /** Kodni ochadi; yaroqsiz bo'lsa sababini aytadi. */
  accept(text: string): void {
    const c = readChallenge(text)
    if (c) this.challenge = c
    this.show()
    if (!c) this.root.querySelector('.wrong')!.textContent = 'Kod ochilmadi: toʻliq nusxalanmagan yoki oʻyinning boshqa versiyasidan.'
  }

  show(): void {
    this.note = ''
    this.ranks(false)
    this.online.watch(dailyCourse(Date.now()).day)
    this.root.hidden = false
    this.paint()
    this.events.toggle(true)
    this.root.querySelector<HTMLButtonElement>('.main')!.focus({ preventScroll: true })
  }

  close(): void {
    this.root.hidden = true
    this.events.toggle(false)
    this.online.drop('board')
  }

  private note = ''

  /** Kichik ekranda reyting trassa ma'lumotining o'rniga ochiladi; keng ekranda ikkalasi yonma-yon. */
  private ranks(on: boolean): void {
    this.root.classList.toggle('ranks', on)
  }

  /** Birinchi o'rindagining yozuvi olinadi va u bilan bellashiladi. */
  private async leader(): Promise<void> {
    const g = await this.online.ghost(1)
    const c = g && decodeReplay(g.code)
    if (this.root.hidden) return
    if (!c) { this.note = 'Arvoh ochilmadi, birozdan keyin urinib koʻring.'; return this.ladder() }
    this.close()
    this.events.challenge({ ...c, name: nameText(g.name) })
  }

  /** Umumiy reyting: server javobi kelganda faqat shu qism qayta chiziladi. */
  ladder(): void {
    const at = this.root.querySelector('.ladder')
    if (!at || this.root.hidden) return
    const { state } = this.online.link
    const b = this.online.board?.day === dailyCourse(Date.now()).day ? this.online.board : null
    const line = (r: NonNullable<typeof b>['rows'][number]) => `<li${r.place === b!.mine?.place ? ' class="mine"' : ''}><span>${r.place}</span><span>${nameText(r.name)}</span><span>${r.metres >= dailyCourse(Date.now()).length ? clock(r.ms / 1000) : `${money(r.metres)} m`}</span></li>`
    const list = b ? (b.rows.length ? `<ol>${b.rows.map(line).join('')}${b.mine && b.mine.place > b.rows.length ? line(b.mine) : ''}</ol>` : '<p>Bugun hali hech kim natija yubormagan.</p>')
      : state === 'none' ? '<p>Reyting oʻyinning oʻz manzilida ishlaydi: bu yerda u boshqa sahifa ichida ochilgan.</p>'
        : state === 'off' ? '<p>Reyting ochilmadi: server javob bermadi.</p><div class="row"><button data-duel="retry">Qayta urinish</button></div>' : '<p>Reyting ochilmoqda…</p>'
    const held = at.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null
    const focus = held && (held.dataset.duel ? `[data-duel="${held.dataset.duel}"]` : '[name=share]')
    at.innerHTML = `<h2>Umumiy reyting${b && b.total > b.rows.length ? `, ${b.total} kishi` : ''}</h2><div>${list}</div><div>
      ${this.note ? `<p role="status">${this.note}</p>` : ''}
      ${b?.rows.length && b.mine?.place !== 1 ? '<div class="row"><button data-duel="leader">Birinchi oʻrin arvohi bilan bellashish</button></div>' : ''}
      ${state === 'none' ? '' : `<label class="tick"><input type="checkbox" name="share"${sharing() ? ' checked' : ''} />Natijam reytingga yuborilsin</label>
      <small>Reytingda ${this.online.title} nomi bilan chiqasiz. Haqiqiy ismingiz soʻralmaydi, natija 7 kundan keyin oʻchadi.</small>`}
      <div class="row narrow"><button data-duel="track">Orqaga</button></div></div>`
    if (focus) at.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true })
  }

  private paint(): void {
    const card = (map: string, car: CarKey) => `<div class="card" style="background-image:url(${PICTURES[`./assets/maps/${map}.webp`]})">${miniature(car)}</div>`
    const c = this.challenge
    this.root.classList.toggle('wide', !c)
    if (c) {
      const { replay: r, metres } = c
      const car = carById(r.car)!
      const key = (Object.keys(CARS) as CarKey[]).find((k) => CARS[k] === car)!
      this.root.innerHTML = `<div><h1>Doʻstingiz sizni chaqirdi</h1><div>${card(r.map ?? 'vodiy', key)}</div>
        <div><p>${routeById(r.map ?? 'vodiy').name}, ${money(r.length)} m. Doʻstingiz ${car.name} bilan ${money(metres)} m yurgan. Uning mashinasi yoʻlda siz bilan birga yuradi, siz garajda tanlangan mashinada haydaysiz.</p>
        <div class="row"><button class="main" data-duel="go">Bellashish</button><button data-duel="refuse">Rad etish</button></div></div></div>`
      return
    }
    const d = dailyCourse(Date.now())
    const best = this.save.best(DAILY_ID + d.day)
    this.root.innerHTML = `<div><h1>Bugungi trassa</h1><div>${card(d.map, d.car)}
      <p>${routeById(d.map).name}, ${money(d.length)} m. Bugun hammada bir xil mashina: ${CARS[d.car].name}, qismlari 5-darajada. Tanga ikki barobar.</p></div>
      <div><dl><div><dt>Bugungi natijangiz</dt><dd>${best ? `${money(best)} m` : 'hali yoʻq'}</dd></div><div><dt>Yangi trassagacha</dt><dd>${left(dailyLeft(Date.now()))}</dd></div><div class="narrow"><dt>Umumiy reyting</dt><dd><button data-duel="ranks">Koʻrish</button></dd></div></dl>
      <div class="row"><button class="main" data-duel="daily">Trassaga chiqish</button><button data-duel="close">Yopish</button></div></div>
      <div class="ladder"></div><div>
      <form><label for="code">Doʻstingiz yuborgan havola yoki kod</label>
        <div class="row"><input id="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Shu yerga qoʻying" /><button>Ochish</button></div><p class="wrong" role="alert"></p></form></div></div>`
    this.ladder()
  }
}
