import { DAILY_TRIES } from '@sr/content'
import { CHECKPOINT_M, type SimEvent, type SimState, type Tuning } from '@sr/sim'
import { Dial, DIAL } from './dial.ts'
import { decimal, money, t } from './lang/index.ts'
import { eyebrow, pageBar } from './logo.ts'
import { coin, gem, SPEAKER } from './menu.ts'
import { slotColor } from './online/lobby.ts'
import { icon, PLAY, type Sign } from './symbols.ts'
import { QUALITY, type Lens, type Quality } from './view.ts'
import type { Look } from './world/climate.ts'
import type { Spell, Wish } from './world/theme.ts'

export interface HudEvents {
  restart(): void
  garage(): void
  pause(): void
  resume(): void
  tune(tuning: Tuning): void
  quality(q: Quality | 'auto'): void
  mute(): void
  /** Tanlangan ob-havo va kun vaqti. */
  wish(w: Wish): void
  /** Yo'l kamerasi. */
  lens(l: Lens): void
  /** Dvigatel ovozining ulushi, 0…1. */
  engine(part: number): void
  music(part: number): void
  /** Birinchi yiqilishdan keyingi tekin imkoniyat. */
  revive(): void
  /** Ikkinchi va undan keyingi yiqilish: reklama evaziga davom etish. */
  ad(): void
  /** Takror va foto oynasi. */
  film(): void
  /** Kunlik trassa va do'st oynasi. */
  duel(): void
  /** Arvoh mashina ko'rinsinmi. */
  ghost(on: boolean): void
  /** Do'stga yuboriladigan matn: havola yoki kod. */
  challenge(): string
  /** Onlayn poyga oynasi. */
  online(): void
  /** Do'stlar oynasi. */
  friends(): void
  /** O'yin haqida: mashinalar, boshqaruv, qoidalar. */
  info(): void
  /** Akkaunt va til oynasi. */
  account(): void
  /** To'r raketasi shu raqibga uchadi. */
  fire(id: number): void
  /** Raketa tugmasi: nishon oynasini ochadi yoki yopadi. */
  aim(): void
  /** Onlayn poygadan keyin: xonaga qaytish yoki darrov yangi poyga. */
  again(): void
}

export interface RaceTable {
  title: string
  note: string
  rows: { place: number; name: string; slot: number; value: string; me: boolean }[]
  buttons: [string, string][]
}

export interface Result {
  longestAir: number
  /** Sarlavha ostidagi izoh. */
  note: string
  coins: number
  gems: number
  /** Davom etish yo'li: birinchi marta tekin, keyin reklama evaziga; null — yurish marrada tugagan. */
  chance: 'free' | 'ad' | null
  /** Davom etiladigan nazorat nuqtasi, metr; 0 — boshidan. */
  from: number
  /** Do'stga yuborish uchun yozuv bor. */
  share: boolean
  /** Kunlik trassada qolgan urinishlar; null — chegara yo'q. */
  tries: number | null
  /** Xaritadagi yulduzlar qatori (`stars.ts`); yulduzsiz yo'lda bo'sh. */
  goals: string
}

const SLIDERS: { key: keyof Tuning; label: string; min: number; max: number }[] = [
  { key: 'power', label: 'Dvigatel kuchi', min: 0.5, max: 2 },
  { key: 'grip', label: 'Tishlashish', min: 0.4, max: 1.8 },
  { key: 'stiffness', label: 'Osma qattiqligi', min: 0.4, max: 2.5 },
  { key: 'damping', label: 'Osma soʻndirishi', min: 0.3, max: 2.5 },
  { key: 'air', label: 'Havoda burilish', min: 0.3, max: 2.5 },
  { key: 'gravity', label: 'Tortishish kuchi', min: 0.5, max: 1.8 },
]

export const clock = (s: number) => `${Math.floor(s / 60)}:${decimal(s % 60, 1).padStart(4, '0')}`

/** Oynadagi har amalning belgisi: o'qiy olmaydigan bola ham adashmaydi. */
const SIGNS: Record<string, string> = {
  resume: PLAY, stay: PLAY, ad: icon('ad'), restart: icon('restart'), revive: icon('flag'), film: icon('film'), garage: icon('garage'), challenge: icon('send'), again: icon('restart'),
}
/** Yurish qanday tugagani. */
type End = 'won' | 'empty' | 'roof'
const END: Record<End, [string, Sign]> = { won: ['Marraga yetdingiz', 'finish'], empty: ['Benzin tugadi', 'fuel'], roof: ['Agʻdarildingiz', 'roof'] }
export const ending = (s: SimState): End => (s.status === 'finished' ? 'won' : s.status === 'empty' ? 'empty' : 'roof')
export const endTitle = (e: End): string => t(END[e][0])

/** Ob-havo nomlari va belgilari: foto rejimida va yo'lda. */
export const SPELL_NAMES: Record<Spell, string> = {
  clear: 'Ochiq', cloudy: 'Bulutli', rain: 'Yomgʻir', storm: 'Momaqaldiroq', rainbow: 'Kamalak', wind: 'Shamol', fog: 'Tuman', snow: 'Qor', blizzard: 'Qor boʻroni', hail: 'Doʻl', sand: 'Chang boʻroni',
}
export const SPELL_SIGNS: Record<Spell, Sign> = { clear: 'sun', cloudy: 'cloudy', rain: 'rain', storm: 'storm', rainbow: 'rainbow', wind: 'wind', fog: 'fog', snow: 'snow', blizzard: 'blizzard', hail: 'hail', sand: 'dust' }

/** Yo'lda turgan tugmalar: kamera va kun vaqti bosgan sari almashadi, ob-havoniki ro'yxat ochadi. */
const LENS_NAMES: Record<Lens, string> = { side: 'Yondan', solid: '3D', seat: 'Salondan' }
const HOURS: Record<Wish['hour'], [string, Sign]> = { turn: ['Almashib turadi', 'clock'], dawn: ['Tong', 'dawn'], day: ['Kunduz', 'sun'], gold: ['Quyosh botishi', 'dusk'], night: ['Tun', 'moon'] }
const AIRS: Record<Wish['air'], [string, Sign]> = { own: ['Xaritaning oʻzi', 'map'], turn: ['Almashib turadi', 'restart'], ...(Object.fromEntries(Object.entries(SPELL_NAMES).map(([k, name]) => [k, [name, SPELL_SIGNS[k as Spell]]])) as Record<Spell, [string, Sign]>) }
const after = <T extends string>(all: Record<T, unknown>, now: T): T => { const keys = Object.keys(all) as T[]; return keys[(keys.indexOf(now) + 1) % keys.length] }

/** Qayta start tugmasi. Kunlik trassada yonida qolgan urinishlar turadi, tugagan bo'lsa tugma yo'q. */
const restart = (tries: number | null) => (tries === 0 ? [] : [['restart', t('Qayta start') + (tries === null ? '' : ` <small>${tries}/${DAILY_TRIES}</small>`)]])

/** Olingan tanga: belgi va son. */
const plus = (n: number) => `<b>+${n}${coin}</b>`

export class Hud {
  readonly gas: HTMLElement
  readonly brake: HTMLElement
  readonly turbo: HTMLElement
  readonly left: HTMLElement
  readonly right: HTMLElement
  /** Reklama shu bo'sh joyda chiqadi (ads.ts). */
  readonly slot: HTMLElement
  private readonly root: HTMLElement
  private readonly $ = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!
  private readonly text = new Map<string, string>()
  private readonly dial: Dial
  private airTimer = 0
  private warned = false

  constructor(root: HTMLElement, private readonly events: HudEvents, tuning: Tuning) {
    this.root = root
    root.innerHTML = `
      <div class="top">
        <div class="score"><b data-t="distance">0</b><span>${t('m')}</span><i class="best" hidden>${icon('trophy')}<span class="sr">${t('Rekord')}</span><span data-t="best"></span></i><i class="gap" hidden>${icon('ghost')}<span data-t="gap"></span></i></div>
        <div class="gauges">
          <div class="route" aria-hidden="true"><i></i></div><div class="dots" aria-hidden="true"></div>
          <div class="fuel" role="meter" aria-label="${t('Benzin')}" aria-valuemin="0" aria-valuemax="100"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M3.5 20h12M7.5 7.5h4v3.5h-4zM14 11h2a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 0 3 0V9l-3-3"/></svg><s><i></i></s></div>
          <div class="sky" role="img"><span></span><b data-t="hour"></b></div>
        </div>
        <div class="gain">${coin}<b data-t="coins">0</b>${gem}<b data-t="gems">0</b></div>
        <button class="halt" data-a="pause" aria-label="${t('Pauza')}">${icon('pause')}</button>
      </div>
      <div class="eyes"><button data-look="lens" title="${t('Kamera')} (C)">${icon('camera')}</button><button data-look="air" aria-expanded="false" title="${t('Ob-havo')} (O)"></button><button data-look="hour" title="${t('Kun vaqti')} (T)"></button>
        <output aria-live="polite"></output>
        <div class="airs" role="radiogroup" aria-label="${t('Ob-havo')}" hidden>${Object.entries(AIRS).map(([k, [name, sign]]) => `<button role="radio" data-sky="${k}" aria-label="${t(name)}" title="${t(name)}">${icon(sign)}</button>`).join('')}</div></div>
      <div class="air" aria-live="off"></div>
      <div class="count" aria-live="off"></div>
      <div class="caught" hidden>${icon('web')}<b></b></div>
      <dl class="trial" hidden></dl>
      <div class="aim" role="group" aria-label="${t('Kimga otamiz?')}" hidden><h2>${icon('rocket')}<span>${t('Kimga otamiz?')}</span></h2><div></div></div>
      <button class="shoot" data-a="aim" aria-label="${t('Toʻr raketasi')}" hidden>${icon('rocket')}<b></b><kbd>Q</kbd></button>
      <div class="pedal left" role="button" aria-label="${t('Chapga')}">${icon('left')}</div>
      <div class="pedal right" role="button" aria-label="${t('Oʻngga')}">${icon('right')}</div>
      <div class="pedal brake" role="button" aria-label="${t('Tormoz')}">${icon('down')}</div>
      ${DIAL}
      <div class="pedal turbo" role="button" aria-label="${t('Nitro')}">${icon('flame')}</div>
      <div class="pedal gas" role="button" aria-label="${t('Gaz')}">${icon('up')}</div>
      <ul class="hint"><li><kbd>W</kbd>${t('gaz')}</li><li><kbd>S</kbd>${t('tormoz')}</li><li><kbd>A</kbd><kbd>D</kbd>${t('burilish')}</li><li><kbd class="wide" aria-label="Space">${icon('space')}</kbd>${t('nitro')}</li></ul>
      <div class="finger" aria-hidden="true">${icon('hand')}</div>
      <aside class="tuning" hidden>${pageBar(t('Sozlamalar'), 'data-a="tuning-close"')}<span class="fps">${icon('signal')}<b data-t="fps">–</b> FPS</span>
        <div>${eyebrow(t('Oʻyin sozlamalari'))}<h2>${t('Ovoz va tasvir')}</h2>
        <label class="r">${icon('speed')}<span>${t('Dvigatel ovozi')}</span><input type="range" min="0" max="100" step="5" data-engine><output data-o="engine"></output></label>
        <label class="r">${icon('music')}<span>${t('Muzika')}</span><input type="range" min="0" max="100" step="5" data-music><output data-o="music"></output></label>
        <hr>
        <label class="q">${icon('ghost')}<span>${t('Arvoh mashina')}</span><input type="checkbox" data-ghost></label>
        <label class="q">${icon('screen')}<span>${t('Grafika')}</span><select data-q><option value="auto">${t('Avtomatik')}</option>${Object.entries(QUALITY).map(([k, v]) => `<option value="${k}">${t(v.label)}</option>`).join('')}</select></label>
        <div class="end"><button class="save" data-a="tuning-close"><span>${t('Saqlash')}</span>${icon('check')}</button>
        <details><summary>${t('Sinov sozlamasi')}${icon('wrench')}</summary><div>
          <p>${t('Oʻzgartirilgan mashina tanga yigʻmaydi.')}</p>
          ${SLIDERS.map((s) => `<label class="r"><span>${t(s.label)}</span><input type="range" min="${s.min}" max="${s.max}" step="0.05" data-k="${s.key}" value="${tuning[s.key]}"><output data-o="${s.key}"></output></label>`).join('')}
          <button data-a="reset">${icon('restart')}${t('Asl holat')}</button></div></details></div></div>
      </aside>
      <div class="modal" hidden role="dialog" aria-modal="true"><div>
        <h1></h1><p></p><dl></dl><div class="slot" role="region" aria-label="${t('Reklama')}" hidden></div><div class="row"></div><div class="quick"><button data-a="mute" class="sound" aria-label="${t('Ovoz')}" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true">${SPEAKER}</svg></button><button data-a="tuning" aria-label="${t('Sozlash')}">${icon('sliders')}</button></div><textarea class="manual" rows="3" readonly hidden aria-label="${t('Nusxalash uchun matn')}"></textarea></div></div>`
    this.gas = this.$('.gas')
    this.brake = this.$('.brake')
    this.turbo = this.$('.pedal.turbo')
    this.left = this.$('.pedal.left')
    this.right = this.$('.pedal.right')
    this.slot = this.$('.slot')
    this.dial = new Dial(this.$('.dash'))

    this.$('.aim').addEventListener('pointerdown', (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('[data-to]')
      if (b && !b.disabled) events.fire(Number(b.dataset.to))
    })
    // Gazni bosib turgan barmoq yonida ikkinchi barmoqning «click»i kelmaydi: shuning uchun bosilgan zahoti ishlaydi.
    const eyes = this.$('.eyes')
    const press = (e: Event) => {
      const b = (e.target as Element).closest<HTMLElement>('button')
      if (b?.dataset.look) this.look(b.dataset.look as 'lens' | 'air' | 'hour')
      else if (b) { this.airs(false); this.choose({ ...this.wish, air: b.dataset.sky as Wish['air'] }); this.name(t(AIRS[this.wish.air][0])) }
    }
    eyes.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); press(e) })
    eyes.addEventListener('click', (e) => { if (!e.detail) press(e) }) // klaviaturadan
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLElement>('[data-a]')
      if (!button) return
      button.blur()
      this.action(button.dataset.a!)
    })
    // Slayderning o'tilgan qismi yalpiz rangda: brauzerlarda bir xil ko'rinsin.
    this.fill = (e) => e.style.setProperty('--v', String((Number(e.value) - Number(e.min)) / (Number(e.max) - Number(e.min))))
    const read = () => {
      const now = {} as Tuning
      for (const s of SLIDERS) {
        const input = this.$<HTMLInputElement>(`[data-k="${s.key}"]`)
        now[s.key] = Number(input.value)
        this.fill(input)
        this.$(`[data-o="${s.key}"]`).textContent = `×${decimal(now[s.key], 2)}`
      }
      return now
    }
    this.readTuning = read
    root.addEventListener('input', (e) => {
      if ((e.target as HTMLElement).matches('[data-k]')) events.tune(read())
      if ((e.target as HTMLElement).matches('[data-engine]')) {
        const part = Number((e.target as HTMLInputElement).value) / 100
        this.setEngine(part)
        events.engine(part)
      }
      if ((e.target as HTMLElement).matches('[data-music]')) {
        const part = Number((e.target as HTMLInputElement).value) / 100
        this.setMusic(part)
        events.music(part)
      }
      if ((e.target as HTMLElement).matches('[data-ghost]')) events.ghost((e.target as HTMLInputElement).checked)
      if ((e.target as HTMLElement).matches('[data-q]')) events.quality((e.target as HTMLSelectElement).value as Quality)
    })
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.$('.tuning').hidden) { e.stopImmediatePropagation(); this.closeTuning() } }, true)
    // Slayder strelka tugmalarini o'ziga olib qo'ymasin.
    root.addEventListener('change', (e) => (e.target as HTMLElement).blur())
    read()
  }

  private readonly fill: (e: HTMLInputElement) => void
  private length = 1
  private readonly readTuning: () => Tuning

  /** found — avtomatik rejim telefonni qaysi turga qo'shgani. */
  setQualityChoice(q: string, found: Quality | null): void {
    const list = this.$<HTMLSelectElement>('[data-q]')
    if (found) list.options[0].textContent = `${t('Avtomatik')}: ${t(QUALITY[found].label).toLowerCase()}`
    list.value = q
  }

  private seen: Lens = 'side'
  private wish: Wish = { air: 'own', hour: 'turn' }
  private nameTimer = 0

  /** Ko'rinish tugmasi yoki klavishi: kamera va kun vaqti keyingisiga o'tadi, ob-havo ro'yxati ochiladi yoki yopiladi. */
  look(what: 'lens' | 'air' | 'hour'): void {
    if (what === 'air') return this.airs(!!this.$('.airs').hidden)
    this.airs(false)
    if (what === 'lens') {
      this.events.lens(after(LENS_NAMES, this.seen))
      this.name(t(LENS_NAMES[this.seen]))
    } else {
      this.choose({ ...this.wish, hour: after(HOURS, this.wish.hour) })
      this.name(t(HOURS[this.wish.hour][0]))
    }
  }

  private airs(open: boolean): void {
    this.$('.airs').hidden = !open
    this.$('[data-look="air"]').setAttribute('aria-expanded', String(open))
    if (open) this.$('.eyes output').classList.remove('on')
  }

  private choose(w: Wish): void {
    this.setWish(w)
    this.events.wish(w)
  }

  /** Tanlangan narsaning nomi tugmalar ostida bir lahza turadi. */
  private name(text: string): void {
    const o = this.$('.eyes output')
    o.textContent = text
    o.classList.add('on')
    clearTimeout(this.nameTimer)
    this.nameTimer = window.setTimeout(() => o.classList.remove('on'), 1500)
  }

  setLens(l: Lens): void {
    this.seen = l
    this.$('[data-look="lens"]').setAttribute('aria-label', `${t('Kamera')}: ${t(LENS_NAMES[l])}`)
    this.root.classList.toggle('seated', l === 'seat') // salonning o'z asboblari bor
  }

  setWish(w: Wish): void {
    this.wish = w
    const [[air, airSign], [hour, hourSign]] = [AIRS[w.air], HOURS[w.hour]]
    const put = (what: string, sign: Sign, label: string) => { const b = this.$(`[data-look="${what}"]`); b.innerHTML = icon(sign); b.setAttribute('aria-label', label) }
    put('air', w.air === 'own' || w.air === 'turn' ? 'cloudy' : airSign, `${t('Ob-havo')}: ${t(air)}`)
    put('hour', hourSign, `${t('Kun vaqti')}: ${t(hour)}`)
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-sky]')) b.setAttribute('aria-checked', String(b.dataset.sky === w.air))
  }

  setGhost(on: boolean): void {
    this.$<HTMLInputElement>('[data-ghost]').checked = on
  }

  /** Ovoz yoqilganmi: o'yindagi va garajdagi tugma birga o'zgaradi. */
  setSound(on: boolean): void {
    for (const b of this.root.querySelectorAll('[data-a="mute"]')) b.setAttribute('aria-pressed', String(on))
  }

  setEngine(part: number): void {
    const e = this.$<HTMLInputElement>('[data-engine]')
    e.value = String(Math.round(part * 100))
    this.fill(e)
    this.$('[data-o="engine"]').textContent = `${Math.round(part * 100)}%`
  }

  setMusic(part: number): void {
    const e = this.$<HTMLInputElement>('[data-music]')
    e.value = String(Math.round(part * 100))
    this.fill(e)
    this.$('[data-o="music"]').textContent = `${Math.round(part * 100)}%`
  }

  private action(a: string): void {
    if (a === 'restart') this.events.restart()
    else if (a === 'mute') this.events.mute()
    else if (a === 'garage') this.events.garage()
    else if (a === 'pause') { this.airs(false); this.events.pause() }
    else if (a === 'resume') this.events.resume()
    else if (a === 'revive') this.events.revive()
    else if (a === 'ad') this.events.ad()
    else if (a === 'film') this.events.film()
    else if (a === 'duel') this.events.duel()
    else if (a === 'online') this.events.online()
    else if (a === 'friends') this.events.friends()
    else if (a === 'info') this.events.info()
    else if (a === 'account') this.events.account()
    else if (a === 'again') this.events.again()
    else if (a === 'aim') this.events.aim()
    else if (a === 'stay') this.hideModal()
    else if (a === 'challenge') void this.give(this.events.challenge(), this.$('[data-a="challenge"]'), this.$('.modal .manual'), true)
    else if (a === 'tuning' || a === 'tuning-close') {
      const panel = this.$('.tuning')
      panel.hidden = a === 'tuning-close' || !panel.hidden
    } else if (a === 'reset') {
      for (const s of SLIDERS) this.$<HTMLInputElement>(`[data-k="${s.key}"]`).value = '1'
      this.events.tune(this.readTuning())
    }
  }

  /** Matnni uzatadi: telefonda «Ulashish» oynasi, aks holda bufer, u ham yopiq bo'lsa — qo'lda nusxalash. */
  private async give(text: string, button: HTMLElement, field: HTMLTextAreaElement, share: boolean): Promise<void> {
    const name = button.innerHTML
    if (share && navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { return await navigator.share({ text }) } catch (e) { if ((e as Error).name === 'AbortError') return }
    }
    try {
      await navigator.clipboard.writeText(text)
      button.innerHTML = icon('check') + t('Nusxalandi')
      setTimeout(() => (button.innerHTML = name), 1600)
    } catch {
      // Wi-Fi orqali ochilgan http manzilda bufer yopiq boʻladi: matn qoʻlda nusxalanadi.
      field.hidden = false
      field.value = text
      field.focus()
      field.select()
    }
  }

  private set(key: string, value: string): void {
    if (this.text.get(key) === value) return
    this.text.set(key, value)
    this.$(`[data-t="${key}"]`).textContent = value
  }

  /** `best` va `gap` — masofa ostidagi ikki qator: rekord va arvoh yoki o'rin va raqib. */
  update(s: SimState, redline: number, dt: number, best: string, gap: string, flight: number): void {
    this.set('gap', gap)
    this.$('.gap').hidden = !gap
    this.$('.best').hidden = !best
    this.set('distance', String(Math.floor(s.distance)))
    this.set('best', best)
    const kmh = Math.abs(s.speed) * 3.6
    this.set('speed', String(Math.round(kmh)))
    this.dial.update(kmh, s.rpm / redline, s.boost, s.nitro)
    this.set('gear', s.gear === -1 ? 'R' : String(s.gear))
    this.$('.route i').style.transform = `scaleX(${Math.min(1, s.distance / this.length)})`
    this.set('coins', money(s.coins))
    this.set('gems', String(s.gems))
    const fuel = this.$('.fuel')
    fuel.style.setProperty('--v', s.fuel.toFixed(3))
    fuel.setAttribute('aria-valuenow', String(Math.round(s.fuel * 100)))
    fuel.classList.toggle('low', s.fuel < 0.25)
    if (s.fuel < 0.25 && !this.warned) this.say('fuel', t(s.fuel > 0 ? 'Benzin kam' : 'Benzin tugadi'), 1.4, 'bad')
    this.warned = s.fuel < 0.25 && (this.warned || s.fuel > 0)
    this.airTimer -= dt
    if (flight > 0.8 && this.airTimer < 0.75) this.say('jump', t('{n} s', { n: decimal(flight, 1) }), 0.7)
    // Pedalni bosib turib ag'darilayotgan yangi o'yinchiga: qo'yib yuborsa, mashina o'zi tekislanadi.
    if (this.hints > 0 && s.airborne > 0.3 && (s.throttle > 0.5 || s.braking) && Math.cos(s.chassis.angle) < 0.7 && !this.hinted) { this.hinted = true; this.hints--; this.say('flip', t('Qoʻyib yuboring!'), 1.2, 'bad') }
    if (s.airborne === 0) this.hinted = false
    this.$('.air').classList.toggle('on', this.airTimer > 0)
  }

  private hints = 3
  private hinted = false
  private spell = ''
  /** O'yindagi soat va ob-havo belgisi. Tunda ochiq havo — oy. */
  sky(o: Look): void {
    const minutes = Math.floor((o.hour * 60) / 10) * 10
    this.set('hour', `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`)
    const sign = o.spell === 'clear' && o.day < 0.5 ? 'moon' : SPELL_SIGNS[o.spell]
    if (sign + o.spell === this.spell) return
    this.spell = sign + o.spell
    const el = this.$('.sky')
    el.querySelector('span')!.innerHTML = icon(sign)
    el.setAttribute('aria-label', t(SPELL_NAMES[o.spell]))
  }

  /** Onlayn poyga: tuning va qayta start yo'q, raqiblar yo'l chizig'ida nuqta bo'lib turadi. */
  race(slots: number[] | null): void {
    this.root.classList.toggle('racing', slots !== null)
    this.$('.dots').innerHTML = (slots ?? []).map((s) => `<i style="background:${slotColor(s)}"></i>`).join('')
    this.count('')
  }

  /** Qo'ldagi raketalar soni; 0 — tugma yo'q. */
  rockets(n: number): void {
    const b = this.$('.shoot')
    if (b.dataset.n === String(n)) return
    b.dataset.n = String(n)
    b.hidden = n === 0
    b.querySelector('b')!.textContent = String(n)
  }

  /** Nishon tanlash oynasi; null — yopiq. To'rda turgan raqib tanlanmaydi. */
  targets(list: { id: number; slot: number; name: string; gap: number; held: boolean }[] | null): void {
    const el = this.$('.aim')
    el.hidden = !list?.length
    if (!list?.length) return
    const box = el.querySelector('div')!
    // Tugmalar qayta yaratilmaydi: barmoq ostida almashib ketmasin.
    const ids = list.map((x) => x.id).join()
    if (box.dataset.ids !== ids) {
      box.dataset.ids = ids
      box.innerHTML = list.map((x, i) => `<button data-to="${x.id}" style="--c:${slotColor(x.slot)}"><kbd>${i + 1}</kbd><i></i><span>${x.name}</span><small></small></button>`).join('')
    }
    list.forEach((x, i) => {
      const b = box.children[i] as HTMLButtonElement
      b.disabled = x.held
      const text = x.held ? t('Himoyada') : `${x.gap > 0 ? '+' : x.gap < 0 ? '−' : ''}${money(Math.abs(x.gap))} ${t('m')}`
      const small = b.querySelector('small')!
      if (small.textContent !== text) small.textContent = text
    })
  }

  /** O'zimiz to'rda: yana necha soniya; 0 — ozod. */
  caught(left: number): void {
    this.$('.caught').hidden = left <= 0
    if (left > 0) this.$('.caught b').textContent = String(Math.ceil(left))
  }

  /** Raketa haqidagi qisqa xabar. */
  tell(sign: Sign, text: string, mood: '' | 'good' | 'bad' = ''): void {
    this.say(sign, text, 1.6, mood)
  }

  /** Sinov yo'li: o'lchangan vaqtlar; null — oddiy yo'l. */
  trial(rows: [string, string][] | null): void {
    const el = this.$('.trial')
    el.hidden = !rows
    const html = (rows ?? []).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    if (el.dataset.now === html) return
    el.dataset.now = html
    el.innerHTML = html
  }

  showTrial(rows: [string, string][]): void {
    this.modal(t('Sinov tugadi'), '', rows, [['restart', t('Qayta start')], ['film', t('Takror koʻrish')], ['garage', t('Garaj')]], 'speed')
  }

  dots(metres: number[]): void {
    const list = this.$('.dots').children
    metres.forEach((m, i) => { (list[i] as HTMLElement).style.left = `${Math.min(100, (m / this.length) * 100)}%` })
  }

  /** Start sanog'i: raqam yirik, so'z kichikroq. */
  count(text: string): void {
    const el = this.$('.count')
    if (el.textContent === text) return
    el.textContent = text
    el.classList.toggle('words', !/^\d$/.test(text))
  }

  fps(value: number): void {
    this.set('fps', String(Math.round(value)))
  }

  private say(sign: Sign, text: string, seconds = 1.4, mood: '' | 'good' | 'bad' | 'ice' = ''): void {
    const el = this.$('.air')
    el.innerHTML = `${icon(sign)}<span>${text}</span>`
    el.classList.toggle('good', mood === 'good')
    el.classList.toggle('bad', mood === 'bad')
    el.classList.toggle('ice', mood === 'ice')
    this.airTimer = seconds
  }

  /** Yurishdagi hodisalar: trik, nazorat nuqtasi, zarba. */
  event(e: SimEvent): void {
    if (e.kind === 'trick') this.hints -= e.flips ? 9 : 0
    if (e.kind === 'smooth') { if (e.value > 1) this.say('flame', `${t('Silliq')} ×${e.value}`, 0.9, 'ice') }
    else if (e.kind === 'trick') this.say(e.flips ? 'flip' : 'jump', `${e.flips ? `×${e.flips}` : t('{n} s', { n: decimal(e.air, 1) })} ${plus(e.value)}`, 1.5, 'good')
    else if (e.kind === 'checkpoint') this.say('flag', `${t('{n} m', { n: money(e.metres) })} ${plus(e.value)}`, 1.6, 'good')
    else if (e.kind === 'gem') this.say('gem', '+1', 0.9, 'ice')
    else if (e.kind === 'fuel') this.say('fuel', '+', 0.9, 'good')
    else if (e.kind === 'crossed') this.say('bridge', plus(e.value), 1.1, 'good')
    else if (e.kind === 'crack') this.say('broken', t('Gaz bering!'), 1, 'bad')
    else if (e.kind === 'break') this.say('broken', '', 1.2, 'bad')
  }

  /** Yangi yurish: yo'l uzunligi va mashinaning eng yuqori tezligi (km/soat). */
  reset(length: number, kmh: number): void {
    this.length = length
    this.dial.car(kmh)
    this.warned = false
    this.airTimer = 0
    this.hinted = false
    this.hints = Math.min(this.hints, 2) + (this.hints > 0 ? 1 : 0)
    // Nazorat nuqtalari yo'l chizig'ida belgilanadi.
    this.$('.route').style.setProperty('--step', `${(CHECKPOINT_M / length) * 100}%`)
  }

  /** Garajda yurish ko'rsatkichlari yashirinadi. */
  menu(on: boolean): void {
    this.root.classList.toggle('garage', on)
    if (on) this.root.classList.remove('driving')
    this.hideModal()
  }

  /** Hali bir marta ham yurmagan odam: barmoq nimani bosishni ko'rsatadi. */
  teach(on: boolean): void {
    this.root.classList.toggle('fresh', on)
  }

  /** Birinchi gazdan keyin yo'riqnoma yo'qoladi. */
  started(): void {
    this.root.classList.add('driving')
  }

  showPause(tries: number | null, goals = ''): void {
    this.modal(t('Pauza'), '', goals ? [['', goals]] : [], [['resume', t('Davom etish')], ...restart(tries), ['film', t('Foto va takror')], ['garage', t('Garaj')]], 'pause')
  }

  /** Takror va foto paytida yurish ko'rsatkichlari yo'qoladi, oyna esa keyin o'z joyiga qaytadi. */
  filming(on: boolean): void {
    this.root.classList.toggle('filming', on)
    this.$('.modal').hidden = on
    if (!on) this.$<HTMLButtonElement>('.modal .main').focus({ preventScroll: true })
  }

  showResult(s: SimState, info: Result): void {
    const end = ending(s)
    // Belgi va son: nima ekani ekran o'quvchisi uchun yashirin yoziladi.
    const row = (sign: string, name: string, value: string) => [`${sign}<span class="sr">${name}</span>`, value]
    const { chance, from } = info
    this.modal(
      endTitle(end), info.note,
      [
        row(icon('road'), t('Masofa'), `${money(s.distance)}<small>${t('m')}</small>`),
        row(coin, t('Tanga'), `+${money(info.coins)}`), row(gem, t('Olmos'), `+${info.gems}`),
        row(icon('clock'), t('Vaqt'), clock(s.time)), row(icon('jump'), t('Eng uzun parvoz'), t('{n} s', { n: decimal(info.longestAir, 1) })),
        ...(info.goals ? [['', info.goals]] : []),
      ],
      [
        ...(chance === 'free' ? [['revive', from ? t('{n} m dan davom etish', { n: money(from) }) : t('Davom etish')]] : chance === 'ad' ? [['ad', t('Reklama')]] : []),
        ...restart(info.tries), ['film', t('Takror koʻrish')],
        ...(info.share ? [['challenge', t('Doʻstni chaqirish')]] : []),
        ['garage', t('Garaj')],
      ].sort((a, b) => (chance || info.tries !== 0 ? 0 : +(b[0] === 'garage') - +(a[0] === 'garage'))), // qayta yurib bo'lmasa, asosiy tugma — garaj
      END[end][1],
    )
    this.$('.modal dl').className = 'result'
    this.slot.hidden = chance !== 'ad'
    this.slot.textContent = ''
  }

  /** Reklama chiqmadi: joyi bo'sh qoladi, sababi yoziladi. */
  noAd(): void {
    this.slot.innerHTML = `<p role="status">${icon('ad')}${t('Hozircha reklama yoʻq')}</p>`
  }

  /** Poyga jadvali: qolganlar yetib kelgani sari o'sha oynaning o'zida yangilanadi. */
  showRace(table: RaceTable): void {
    const row = this.$('.modal .row')
    const buttons = JSON.stringify(table.buttons)
    const fresh = this.$('.modal').hidden || row.dataset.for !== buttons
    if (fresh) this.modal(table.title, table.note, [], table.buttons, 'trophy')
    row.dataset.for = buttons
    this.$('.modal h1 span').textContent = table.title
    this.$('.modal p').textContent = table.note
    this.$('.modal p').hidden = !table.note
    const dl = this.$('.modal dl')
    dl.className = 'finish'
    const html = table.rows.map((r) => `<div${r.me ? ' class="me"' : ''}><dt><b>${r.place}</b><i style="background:${slotColor(r.slot)}"></i><span>${r.name}</span></dt><dd>${r.value}</dd></div>`).join('')
    if (dl.innerHTML !== html) dl.innerHTML = html
  }

  showLeave(): void {
    this.modal(t('Poygadan chiqasizmi?'), t('Raqiblar kutmaydi: mashinangiz hozir ham yoʻlda. Chiqsangiz, bu poyga hisoblanmaydi.'), [], [['stay', t('Davom etish')], ['garage', t('Chiqish')]], 'door')
  }

  get asking(): boolean {
    return !this.$('.modal').hidden
  }

  /** Ochiq natija oynasidagi izohga jumla qo'shadi. */
  addNote(text: string): void {
    const p = this.$('.modal p')
    if (this.$('.modal').hidden || !text) return
    p.textContent = `${p.textContent} ${text}`.trim()
    p.hidden = false
  }

  private closeTuning(): void {
    this.$('.tuning').hidden = true
  }

  hideModal(): void {
    this.$('.modal').hidden = true
    this.closeTuning()
  }

  private modal(title: string, text: string, rows: string[][], buttons: string[][], sign: Sign): void {
    // Ochiq qolgan sozlash oynasi bu oynaning tugmalarini yopib qo'yardi.
    this.closeTuning()
    this.$('.quick').hidden = sign !== 'pause' && sign !== 'door'
    this.slot.hidden = true
    this.$('.modal h1').innerHTML = `${icon(sign)}<span>${title}</span>`
    this.$('.modal p').textContent = text
    this.$('.modal p').hidden = !text
    this.$('.modal dl').className = ''
    delete this.$('.modal .row').dataset.for
    this.$('.modal dl').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    this.$('.modal .manual').hidden = true
    this.$('.modal .row').innerHTML = buttons.map(([a, name], i) => `<button data-a="${a}" class="${i ? '' : 'main'}">${SIGNS[a] ?? ''}<span>${name}</span></button>`).join('')
    this.$('.modal').hidden = false
    this.$<HTMLButtonElement>('.modal .main').focus({ preventScroll: true })
  }
}
