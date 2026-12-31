import { carById, CARS, DAILY_TRIES, dailyCourse, dailyLeft, routeById, type CarKey, type MapId } from '@sr/content'
import { decodeReplay, type Replay } from '@sr/sim'
import { clock } from './hud.ts'
import { money, t } from './lang/index.ts'
import { nameText } from './lang/names.ts'
import { eyebrow } from './logo.ts'
import { miniature, PICTURES, pips } from './menu.ts'
import type { Online } from './online/online.ts'
import { noServer, publicPlace } from './place.ts'
import { DAILY_ID, type Save } from './save.ts'
import { store } from './store.ts'
import { icon, PLAY } from './symbols.ts'

export interface Challenge { replay: Replay; metres: number; /** Reytingdagi nom; bo'lmasa — do'st yuborgan. */ name?: string }

/** Reytingga yuborishga rozilik: o'yinchi o'zi yoqadi. */
export const sharing = () => store.get('board') === 'on'

/** Havola yoki yalang'och kod: ikkalasi ham ochiladi. */
export function readChallenge(text: string): Challenge | null {
  const code = /arvoh=([\w-]+)/.exec(text)?.[1] ?? text.trim().split(/\s+/).sort((a, b) => b.length - a.length)[0] ?? ''
  return decodeReplay(code)
}

/** Yozuv shu yo'lnikimi: yo'l yangilangan bo'lsa, eski arvoh tepalik ichidan yurib qolardi. */
export const fits = (r: Replay, c: { map: MapId; seed: number; length: number; hard: number }) => r.seed === c.seed && r.length === c.length && Math.abs(r.hard - c.hard) < 0.001 && (r.map ?? 'vodiy') === c.map
/** Yozuv bugungi trassadanmi: mashinasi ham o'shaniki. U bilan bellashish ham bitta urinish. */
export function fromToday(r: Replay): boolean {
  const d = dailyCourse(Date.now())
  return fits(r, d) && r.car === CARS[d.car].id && String(r.levels) === String(d.levels)
}

/** Haydash havolasi. O'yin boshqa sahifa ichida ochilgan bo'lsa, manzil unikidir: faqat kod beriladi. */
export function challengeText(code: string): string {
  const place = publicPlace()
  return place ? `${place}#arvoh=${code}` : code
}

const left = (ms: number) => {
  const m = Math.max(1, Math.ceil(ms / 60_000))
  return m < 60 ? t('{m} daqiqa', { m }) : t('{h} soat {m} daqiqa', { h: Math.floor(m / 60), m: m % 60 })
}

/** Kunlik trassa va do'stning arvohi oynasi. */
export class Duel {
  private readonly root = document.createElement('section')
  challenge: Challenge | null = null

  constructor(parent: HTMLElement, private readonly save: Save, private readonly online: Online, private readonly events: { daily(): void; challenge(c: Challenge): void; toggle(open: boolean): void }) {
    this.root.className = 'sheet drawer duel'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', t('Kunlik trassa va doʻst arvohi'))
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
      this.note = t('Bugungi yurishingiz tekshirilmoqda…')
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
    if (!c) this.root.querySelector('.wrong')!.textContent = t('Kod ochilmadi: toʻliq nusxalanmagan yoki oʻyinning boshqa versiyasidan.')
  }

  show(): void {
    this.note = ''
    this.ranks(false)
    this.online.watch(dailyCourse(Date.now()).day)
    this.root.hidden = false
    this.paint()
    this.events.toggle(true)
    this.root.querySelector<HTMLButtonElement>('.row button:enabled')!.focus({ preventScroll: true })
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
    if (!c) { this.note = t('Arvoh ochilmadi, birozdan keyin urinib koʻring.'); return this.ladder() }
    this.close()
    this.events.challenge({ ...c, name: nameText(g.name) })
  }

  /** Umumiy reyting: server javobi kelganda faqat shu qism qayta chiziladi. */
  ladder(): void {
    const at = this.root.querySelector('.ladder')
    if (!at || this.root.hidden) return
    const { state } = this.online.link
    const b = this.online.board?.day === dailyCourse(Date.now()).day ? this.online.board : null
    const line = (r: NonNullable<typeof b>['rows'][number]) => `<li${r.place === b!.mine?.place ? ' class="mine"' : ''}><span>${r.place}</span><span>${nameText(r.name)}</span><span>${r.metres >= dailyCourse(Date.now()).length ? clock(r.ms / 1000) : t('{n} m', { n: money(r.metres) })}</span></li>`
    const list = b ? (b.rows.length ? `<ol>${b.rows.map(line).join('')}${b.mine && b.mine.place > b.rows.length ? line(b.mine) : ''}</ol>` : `<p>${t('Bugun hali hech kim natija yubormagan.')}</p>`)
      : state === 'none' ? `<p>${noServer(t('Kunlik reyting'))}</p>`
        : state === 'off' ? `<p>${t('Reyting ochilmadi: server javob bermadi.')}</p><div class="row"><button data-duel="retry">${icon('restart')}${t('Qayta urinish')}</button></div>` : `<p>${t('Reyting ochilmoqda…')}</p>`
    const held = at.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null
    const focus = held && (held.dataset.duel ? `[data-duel="${held.dataset.duel}"]` : '[name=share]')
    at.innerHTML = `<h2>${icon('trophy')}${t('Umumiy reyting')}${b && b.total > b.rows.length ? ` (${b.total})` : ''}</h2><div>${list}</div><div>
      ${this.note ? `<p role="status">${this.note}</p>` : ''}
      ${b?.rows.length && b.mine?.place !== 1 ? `<div class="row"><button data-duel="leader"${this.tries ? '' : ' disabled'}>${icon('crown')}${t('Birinchi oʻrin arvohi bilan bellashish')}</button></div>` : ''}
      ${state === 'none' ? '' : `<label class="tick"><input type="checkbox" name="share"${sharing() ? ' checked' : ''} />${t('Natijam reytingga yuborilsin')}</label>
      <small>${t('Reytingda {name} nomi bilan chiqasiz. Haqiqiy ismingiz soʻralmaydi, natija 7 kundan keyin oʻchadi.', { name: this.online.title })}</small>`}
      <div class="row narrow"><button data-duel="track">${icon('back')}${t('Orqaga')}</button></div></div>`
    if (focus) at.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true })
  }

  private get tries(): number {
    return this.save.tries(dailyCourse(Date.now()).day)
  }

  private paint(): void {
    const card = (map: string, car: CarKey) => `<div class="card" style="background-image:url(${PICTURES[`./assets/maps/${map}.webp`]})">${miniature(car)}</div>`
    const c = this.challenge
    this.root.classList.toggle('wide', !c)
    const open = this.tries > 0 || (c && !fromToday(c.replay))
    const closed = `<button class="main" disabled>${icon('clock')}${t('Ertaga ochiladi')}</button>`
    if (c) {
      const { replay: r, metres } = c
      const car = carById(r.car)!
      const key = (Object.keys(CARS) as CarKey[]).find((k) => CARS[k] === car)!
      this.root.innerHTML = `<div><button class="shut" data-duel="close" aria-label="${t('Yopish')}">${icon('cross')}</button>${eyebrow(t('Bellashuv'))}<h1>${t('Doʻstingiz sizni chaqirdi')}</h1><div>${card(r.map ?? 'vodiy', key)}</div>
        <div><p>${t('{map}, {length} m. Doʻstingiz {car} bilan {n} m yurgan. Uning mashinasi yoʻlda siz bilan birga yuradi, siz garajda tanlangan mashinada haydaysiz.', { map: t(routeById(r.map ?? 'vodiy').name), length: money(r.length), car: car.name, n: money(metres) })}</p>
        <div class="row">${open ? `<button class="main" data-duel="go">${PLAY}${t('Bellashish')}</button>` : closed}<button data-duel="refuse">${icon('cross')}${t('Rad etish')}</button></div></div></div>`
      return
    }
    const d = dailyCourse(Date.now())
    const best = this.save.best(DAILY_ID + d.day)
    this.root.innerHTML = `<div><button class="shut" data-duel="close" aria-label="${t('Yopish')}">${icon('cross')}</button>${eyebrow(t('Kunlik trassa'))}<h1>${t('Bugungi trassa')}</h1><div>${card(d.map, d.car)}
      <p>${t('{map}, {n} m. Bugun hammada bir xil mashina: {car}, qismlari 5-darajada. Tanga ikki barobar.', { map: t(routeById(d.map).name), n: money(d.length), car: CARS[d.car].name })}</p></div>
      <div><dl><div><dt>${icon('flag')}${t('Bugungi urinishlar')}</dt><dd><s class="tries" aria-hidden="true">${pips(this.tries)}</s>${this.tries}/${DAILY_TRIES}</dd></div><div><dt>${icon('trophy')}${t('Bugungi natijangiz')}</dt><dd>${best ? t('{n} m', { n: money(best) }) : t('hali yoʻq')}</dd></div><div><dt>${icon('clock')}${t('Yangi trassagacha')}</dt><dd>${left(dailyLeft(Date.now()))}</dd></div><div class="narrow"><dt>${t('Umumiy reyting')}</dt><dd><button data-duel="ranks">${t('Koʻrish')}</button></dd></div></dl>
      <div class="row">${open ? `<button class="main" data-duel="daily">${PLAY}${t('Trassaga chiqish')}</button>` : closed}</div></div>
      <div class="ladder"></div><div>
      <form><label for="code">${t('Doʻstingiz yuborgan havola yoki kod')}</label>
        <div class="row"><input id="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${t('Shu yerga qoʻying')}" /><button>${t('Ochish')}</button></div><p class="wrong" role="alert"></p></form></div></div>`
    this.ladder()
  }
}
