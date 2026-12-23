import { CHECKPOINT_M, type SimEvent, type SimState, type Tuning } from '@sr/sim'
import { coin, money, SPEAKER } from './menu.ts'
import { slotColor } from './online/lobby.ts'
import { QUALITY, type Quality } from './view.ts'

export interface HudEvents {
  restart(): void
  garage(): void
  pause(): void
  resume(): void
  tune(tuning: Tuning): void
  quality(q: Quality | 'auto'): void
  mute(): void
  /** Dvigatel ovozining ulushi, 0…1. */
  engine(part: number): void
  /** Oxirgi nazorat nuqtasidan davom etish. */
  revive(): void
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
  /** Sarlavha ostidagi izoh; bo'lmasa — maslahat. */
  note: string
  coins: number
  bonus: number
  total: number
  /** Davom etish mumkin bo'lgan nazorat nuqtasi, metr; 0 — mumkin emas. */
  from: number
  /** Do'stga yuborish uchun yozuv bor. */
  share: boolean
}

const SLIDERS: { key: keyof Tuning; label: string; hint: string; min: number; max: number }[] = [
  { key: 'power', label: 'Dvigatel kuchi', hint: 'tezlanish', min: 0.5, max: 2 },
  { key: 'grip', label: 'Tishlashish', hint: 'shina yerni qanchalik ushlaydi', min: 0.4, max: 1.8 },
  { key: 'stiffness', label: 'Osma qattiqligi', hint: 'past — yumshoq va chayqaluvchan', min: 0.4, max: 2.5 },
  { key: 'damping', label: 'Osma soʻndirishi', hint: 'past — qoʻngandan keyin sakraydi', min: 0.3, max: 2.5 },
  { key: 'air', label: 'Havoda burilish', hint: 'gaz va tormozning havodagi kuchi', min: 0.3, max: 2.5 },
  { key: 'gravity', label: 'Tortishish kuchi', hint: 'past — uzoq sakrash', min: 0.5, max: 1.8 },
]

const uz = (v: number, digits = 0) => v.toFixed(digits).replace('.', ',')
export const clock = (s: number) => `${Math.floor(s / 60)}:${uz(s % 60, 1).padStart(4, '0')}`

const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`

export class Hud {
  readonly gas: HTMLElement
  readonly brake: HTMLElement
  private readonly root: HTMLElement
  private readonly $ = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!
  private readonly text = new Map<string, string>()
  private airTimer = 0
  private warned = false

  constructor(root: HTMLElement, private readonly events: HudEvents, tuning: Tuning) {
    this.root = root
    root.innerHTML = `
      <div class="top">
        <div class="score"><b data-t="distance">0</b><span>m</span><i data-t="best"></i><i class="gap" data-t="gap"></i></div>
        <div class="gauges">
          <div class="route" aria-hidden="true"><i></i></div><div class="dots" aria-hidden="true"></div>
          <div class="fuel" role="meter" aria-label="Benzin" aria-valuemin="0" aria-valuemax="100"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M3.5 20h12M7.5 7.5h4v3.5h-4zM14 11h2a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 0 3 0V9l-3-3"/></svg><s><i></i></s></div>
          <div class="cabin" role="meter" aria-label="Kabina mustahkamligi" aria-valuemin="0" aria-valuemax="100"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16l4-8h9l5 8zM12 8v8"/></svg><s><i></i></s></div>
        </div>
        <div class="gain">${coin}<b data-t="coins">0</b></div>
        <div class="tools">
          <span class="fps" title="Kadr soni"><b data-t="fps">–</b> FPS</span>
          <button data-a="tuning" aria-label="Sozlash" aria-expanded="false">${icon('M4 7h9m5 0h2M4 17h2m5 0h9M13 4v6M6 14v6')}</button>
          <button data-a="mute" class="sound" aria-label="Ovoz" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true">${SPEAKER}</svg></button>
          <button data-a="restart" aria-label="Qayta start">${icon('M19 12a7 7 0 1 1-2.2-5.1M19 3v5h-5')}</button>
          <button data-a="pause" aria-label="Pauza">${icon('M8 5v14M16 5v14')}</button>
        </div>
      </div>
      <div class="air" aria-live="off"></div>
      <div class="count" aria-live="off"></div>
      <div class="pedal brake" role="button" aria-label="Tormoz"><span>Tormoz</span></div>
      <div class="dash">
        <svg viewBox="0 0 120 66" aria-hidden="true"><path class="bg" d="M12 60a48 48 0 0 1 96 0"/><path class="rpm" pathLength="100" d="M12 60a48 48 0 0 1 96 0"/></svg>
        <b data-t="speed">0</b><span>km/soat</span><em data-t="gear">1</em>
      </div>
      <div class="pedal gas" role="button" aria-label="Gaz"><span>Gaz</span></div>
      <div class="hint">→ gaz &nbsp; ← tormoz &nbsp; havoda ular mashinani buradi &nbsp; qizil kanistr — benzin &nbsp; koʻprikda toʻxtamang</div>
      <aside class="tuning" hidden>
        <header><h2>Sozlash</h2><button data-a="tuning-close" aria-label="Yopish">${icon('M6 6l12 12M18 6 6 18')}</button></header>
        <p>Suring va darhol haydab koʻring. Yoqqan holatni nusxalab, menga yuboring.</p>
        ${SLIDERS.map((s) => `<label><span>${s.label}</span><output data-o="${s.key}"></output>
          <input type="range" min="${s.min}" max="${s.max}" step="0.05" data-k="${s.key}" value="${tuning[s.key]}"><small>${s.hint}</small></label>`).join('')}
        <label><span>Dvigatel ovozi</span><output data-o="engine"></output>
          <input type="range" min="0" max="100" step="5" data-engine></label>
        <label class="q"><span>Arvoh mashina</span><input type="checkbox" data-ghost></label>
        <label class="q"><span>Grafika</span><select data-q><option value="auto">Avtomatik</option>${Object.entries(QUALITY).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
        <textarea class="manual" rows="6" readonly hidden aria-label="Nusxalash uchun matn"></textarea>
        <footer><button data-a="copy">Nusxa olish</button><button data-a="reset">Asl holat</button></footer>
      </aside>
      <div class="modal" hidden role="dialog" aria-modal="true"><div>
        <h1></h1><p></p><dl></dl><div class="row"></div><textarea class="manual" rows="3" readonly hidden aria-label="Nusxalash uchun matn"></textarea></div></div>
      <div class="rotate">Telefonni yotqizing: yoʻl koʻproq koʻrinadi</div>`
    this.gas = this.$('.gas')
    this.brake = this.$('.brake')

    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLElement>('[data-a]')
      if (!button) return
      button.blur()
      this.action(button.dataset.a!)
    })
    const read = () => {
      const t = {} as Tuning
      for (const s of SLIDERS) {
        const input = this.$<HTMLInputElement>(`[data-k="${s.key}"]`)
        t[s.key] = Number(input.value)
        this.$(`[data-o="${s.key}"]`).textContent = `×${uz(t[s.key], 2)}`
      }
      return t
    }
    this.readTuning = read
    root.addEventListener('input', (e) => {
      if ((e.target as HTMLElement).matches('[data-k]')) events.tune(read())
      if ((e.target as HTMLElement).matches('[data-engine]')) {
        const part = Number((e.target as HTMLInputElement).value) / 100
        this.setEngine(part)
        events.engine(part)
      }
      if ((e.target as HTMLElement).matches('[data-ghost]')) events.ghost((e.target as HTMLInputElement).checked)
      if ((e.target as HTMLElement).matches('[data-q]')) events.quality((e.target as HTMLSelectElement).value as Quality)
    })
    // Slayder strelka tugmalarini o'ziga olib qo'ymasin.
    root.addEventListener('change', (e) => (e.target as HTMLElement).blur())
    read()
  }

  private length = 1
  private readonly readTuning: () => Tuning

  setQualityChoice(q: string): void {
    this.$<HTMLSelectElement>('[data-q]').value = q
  }

  setGhost(on: boolean): void {
    this.$<HTMLInputElement>('[data-ghost]').checked = on
  }

  /** Ovoz yoqilganmi: o'yindagi va garajdagi tugma birga o'zgaradi. */
  setSound(on: boolean): void {
    for (const b of this.root.querySelectorAll('[data-a="mute"]')) b.setAttribute('aria-pressed', String(on))
  }

  setEngine(part: number): void {
    this.$<HTMLInputElement>('[data-engine]').value = String(Math.round(part * 100))
    this.$('[data-o="engine"]').textContent = `${Math.round(part * 100)}%`
  }

  private action(a: string): void {
    if (a === 'restart') this.events.restart()
    else if (a === 'mute') this.events.mute()
    else if (a === 'garage') this.events.garage()
    else if (a === 'pause') this.events.pause()
    else if (a === 'resume') this.events.resume()
    else if (a === 'revive') this.events.revive()
    else if (a === 'film') this.events.film()
    else if (a === 'duel') this.events.duel()
    else if (a === 'online') this.events.online()
    else if (a === 'friends') this.events.friends()
    else if (a === 'info') this.events.info()
    else if (a === 'again') this.events.again()
    else if (a === 'stay') this.hideModal()
    else if (a === 'challenge') void this.give(this.events.challenge(), this.$('[data-a="challenge"]'), this.$('.modal .manual'), true)
    else if (a === 'tuning' || a === 'tuning-close') {
      const panel = this.$('.tuning')
      panel.hidden = a === 'tuning-close' || !panel.hidden
      this.$('[data-a="tuning"]').setAttribute('aria-expanded', String(!panel.hidden))
    } else if (a === 'reset') {
      for (const s of SLIDERS) this.$<HTMLInputElement>(`[data-k="${s.key}"]`).value = '1'
      this.events.tune(this.readTuning())
    } else if (a === 'copy') void this.copy()
  }

  private async copy(): Promise<void> {
    const t = this.readTuning()
    const text = SLIDERS.map((s) => `${s.label}: ×${uz(t[s.key], 2)}`).join('\n')
    await this.give(text, this.$('[data-a="copy"]'), this.$('.tuning .manual'), false)
  }

  /** Matnni uzatadi: telefonda «Ulashish» oynasi, aks holda bufer, u ham yopiq bo'lsa — qo'lda nusxalash. */
  private async give(text: string, button: HTMLElement, field: HTMLTextAreaElement, share: boolean): Promise<void> {
    const name = button.textContent
    if (share && navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { return await navigator.share({ text }) } catch (e) { if ((e as Error).name === 'AbortError') return }
    }
    try {
      await navigator.clipboard.writeText(text)
      button.textContent = 'Nusxalandi'
      setTimeout(() => (button.textContent = name), 1600)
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
  update(s: SimState, redline: number, dt: number, best: string, gap: string): void {
    this.set('gap', gap)
    this.set('distance', String(Math.floor(s.distance)))
    this.set('best', best)
    this.set('speed', String(Math.round(Math.abs(s.speed) * 3.6)))
    this.set('gear', s.gear === -1 ? 'R' : String(s.gear))
    this.$('.rpm').style.strokeDashoffset = String(100 - Math.min(100, (s.rpm / redline) * 100))
    this.$('.route i').style.transform = `scaleX(${Math.min(1, s.distance / this.length)})`
    this.set('coins', money(s.coins))
    const fuel = this.$('.fuel')
    fuel.style.setProperty('--v', s.fuel.toFixed(3))
    fuel.setAttribute('aria-valuenow', String(Math.round(s.fuel * 100)))
    fuel.classList.toggle('low', s.fuel < 0.25)
    if (s.fuel < 0.25 && !this.warned) this.say(s.fuel > 0 ? 'Benzin kam' : 'Benzin tugadi')
    this.warned = s.fuel < 0.25 && (this.warned || s.fuel > 0)
    const cabin = this.$('.cabin')
    cabin.classList.toggle('on', s.cabin < 100)
    cabin.style.setProperty('--v', (s.cabin / 100).toFixed(3))
    cabin.setAttribute('aria-valuenow', String(Math.round(s.cabin)))
    this.airTimer -= dt
    if (s.airborne > 0.8 && this.airTimer < 0.75) this.say(`Havoda ${uz(s.airborne, 1)} s`, 0.7)
    this.$('.air').classList.toggle('on', this.airTimer > 0)
  }

  /** Onlayn poyga: tuning va qayta start yo'q, raqiblar yo'l chizig'ida nuqta bo'lib turadi. */
  race(slots: number[] | null): void {
    this.root.classList.toggle('racing', slots !== null)
    this.$('.dots').innerHTML = (slots ?? []).map((s) => `<i style="background:${slotColor(s)}"></i>`).join('')
    this.count('')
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

  private say(text: string, seconds = 1.4): void {
    this.$('.air').textContent = text
    this.airTimer = seconds
  }

  /** Yurishdagi hodisalar: trik, nazorat nuqtasi, zarba. */
  event(e: SimEvent): void {
    if (e.kind === 'trick') {
      const what = e.flips > 1 ? `${e.flips} marta aylanish` : e.flips === 1 ? 'Toʻliq aylanish' : `${uz(e.air, 1)} s parvoz`
      this.say(`${what}${e.clean ? ', toza qoʻnish' : ''} +${e.value}`, 1.8)
    } else if (e.kind === 'checkpoint') this.say(`${e.metres} m, benzin qoʻshildi +${e.value}`, 1.8)
    else if (e.kind === 'crossed') this.say(`Koʻprikdan oʻtdingiz +${e.value}`, 1.1)
    else if (e.kind === 'crack') this.say('Koʻprik sinyapti, gaz bering!', 1)
    else if (e.kind === 'break') this.say('Koʻprik quladi', 1.4)
    else if (e.kind === 'damage' && e.value > 8) this.say('Kabinaga zarba')
  }

  /** Yangi yurish. */
  reset(length: number): void {
    this.length = length
    this.warned = false
    this.airTimer = 0
    // Nazorat nuqtalari yo'l chizig'ida belgilanadi.
    this.$('.route').style.setProperty('--step', `${(CHECKPOINT_M / length) * 100}%`)
  }

  /** Garajda yurish ko'rsatkichlari yashirinadi. */
  menu(on: boolean): void {
    this.root.classList.toggle('garage', on)
    if (on) this.root.classList.remove('driving')
    this.hideModal()
    this.$('.tuning').hidden = true
  }

  /** Birinchi gazdan keyin yo'riqnoma yo'qoladi. */
  started(): void {
    this.root.classList.add('driving')
  }

  showPause(coins: number): void {
    this.modal('Pauza', '', coins ? [['Tanga', money(coins)]] : [], [['resume', 'Davom etish'], ['restart', 'Qayta start'], ['film', 'Foto va takror'], ['garage', 'Garaj']])
  }

  /** Takror va foto paytida yurish ko'rsatkichlari yo'qoladi, oyna esa keyin o'z joyiga qaytadi. */
  filming(on: boolean): void {
    this.root.classList.toggle('filming', on)
    this.$('.modal').hidden = on
    if (!on) this.$<HTMLButtonElement>('.modal .main').focus({ preventScroll: true })
  }

  showResult(s: SimState, info: Result): void {
    const won = s.status === 'finished'
    const title = won ? 'Marraga yetdingiz!' : s.status === 'empty' ? 'Benzin tugadi' : s.cabin <= 0 ? 'Kabina sindi' : 'Agʻdarildingiz'
    const tip = won ? '' : s.status === 'empty' ? 'Tushishda gazni qoʻyib yuboring va qizil kanistrlarni oʻtkazib yubormang.' : 'Choʻqqida gazni qoʻyib yuboring, havoda mashinani yerga parallel tuting.'
    this.modal(
      title,
      info.note || tip,
      [['Masofa', `${Math.floor(s.distance)} m`], [info.bonus > 1 ? `Tanga (×${uz(info.bonus, 1)})` : 'Tanga', `+${money(info.coins)}`], ['Hamyonda', money(info.total)], ['Vaqt', clock(s.time)], ['Eng uzun parvoz', `${uz(info.longestAir, 1)} s`]],
      [
        ...(info.from ? [['revive', `${money(info.from)} m dan davom etish`]] : []),
        ['restart', 'Qayta start'], ['film', 'Takror koʻrish'],
        ...(info.share ? [['challenge', 'Doʻstni chaqirish']] : []),
        ['garage', 'Garaj'],
      ],
    )
  }

  /** Poyga jadvali: qolganlar yetib kelgani sari o'sha oynaning o'zida yangilanadi. */
  showRace(t: RaceTable): void {
    const row = this.$('.modal .row')
    const buttons = JSON.stringify(t.buttons)
    const fresh = this.$('.modal').hidden || row.dataset.for !== buttons
    if (fresh) this.modal(t.title, t.note, [], t.buttons)
    row.dataset.for = buttons
    this.$('.modal h1').textContent = t.title
    this.$('.modal p').textContent = t.note
    this.$('.modal p').hidden = !t.note
    const dl = this.$('.modal dl')
    dl.className = 'finish'
    const html = t.rows.map((r) => `<div${r.me ? ' class="me"' : ''}><dt><b>${r.place}</b><i style="background:${slotColor(r.slot)}"></i><span>${r.name}</span></dt><dd>${r.value}</dd></div>`).join('')
    if (dl.innerHTML !== html) dl.innerHTML = html
  }

  showLeave(): void {
    this.modal('Poygadan chiqasizmi?', 'Raqiblar kutmaydi: mashinangiz hozir ham yoʻlda. Chiqsangiz, bu poyga hisoblanmaydi.', [], [['stay', 'Davom etish'], ['garage', 'Chiqish']])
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

  hideModal(): void {
    this.$('.modal').hidden = true
  }

  private modal(title: string, text: string, rows: string[][], buttons: string[][]): void {
    this.$('.modal h1').textContent = title
    this.$('.modal p').textContent = text
    this.$('.modal p').hidden = !text
    this.$('.modal dl').className = ''
    delete this.$('.modal .row').dataset.for
    this.$('.modal dl').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    this.$('.modal .manual').hidden = true
    this.$('.modal .row').innerHTML = buttons.map(([a, t], i) => `<button data-a="${a}" class="${i ? '' : 'main'}">${t}</button>`).join('')
    this.$('.modal').hidden = false
    this.$<HTMLButtonElement>('.modal .main').focus({ preventScroll: true })
  }
}
