import type { SimState, Tuning } from '@sr/sim'
import { QUALITY, type Quality } from './view.ts'

export interface HudEvents {
  restart(): void
  nextTrack(): void
  pause(): void
  resume(): void
  tune(tuning: Tuning): void
  quality(q: Quality | 'auto'): void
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

  constructor(root: HTMLElement, private readonly events: HudEvents, trackLength: number, tuning: Tuning) {
    this.root = root
    root.innerHTML = `
      <div class="top">
        <div class="score"><b data-t="distance">0</b><span>m</span><i data-t="best"></i></div>
        <div class="route" aria-hidden="true"><i></i></div>
        <div class="tools">
          <span class="fps" title="Kadr soni"><b data-t="fps">–</b> FPS</span>
          <button data-a="tuning" aria-label="Sozlash" aria-expanded="false">${icon('M4 7h9m5 0h2M4 17h2m5 0h9M13 4v6M6 14v6')}</button>
          <button data-a="restart" aria-label="Qayta start">${icon('M19 12a7 7 0 1 1-2.2-5.1M19 3v5h-5')}</button>
          <button data-a="pause" aria-label="Pauza">${icon('M8 5v14M16 5v14')}</button>
        </div>
      </div>
      <div class="air" aria-live="off"></div>
      <div class="pedal brake" role="button" aria-label="Tormoz"><span>Tormoz</span></div>
      <div class="dash">
        <svg viewBox="0 0 120 66" aria-hidden="true"><path class="bg" d="M12 60a48 48 0 0 1 96 0"/><path class="rpm" pathLength="100" d="M12 60a48 48 0 0 1 96 0"/></svg>
        <b data-t="speed">0</b><span>km/soat</span><em data-t="gear">1</em>
      </div>
      <div class="pedal gas" role="button" aria-label="Gaz"><span>Gaz</span></div>
      <div class="hint">→ gaz &nbsp; ← tormoz &nbsp; havoda ular mashinani buradi &nbsp; R qayta start</div>
      <aside class="tuning" hidden>
        <header><h2>Sozlash</h2><button data-a="tuning-close" aria-label="Yopish">${icon('M6 6l12 12M18 6 6 18')}</button></header>
        <p>Suring va darhol haydab koʻring. Yoqqan holatni nusxalab, menga yuboring.</p>
        ${SLIDERS.map((s) => `<label><span>${s.label}</span><output data-o="${s.key}"></output>
          <input type="range" min="${s.min}" max="${s.max}" step="0.05" data-k="${s.key}" value="${tuning[s.key]}"><small>${s.hint}</small></label>`).join('')}
        <label class="q"><span>Grafika</span><select data-q><option value="auto">Avtomatik</option>${Object.entries(QUALITY).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
        <textarea class="manual" rows="6" readonly hidden aria-label="Nusxalash uchun matn"></textarea>
        <footer><button data-a="copy">Nusxa olish</button><button data-a="reset">Asl holat</button></footer>
      </aside>
      <div class="modal" hidden role="dialog" aria-modal="true"><div>
        <h1></h1><p></p><dl></dl><div class="row"></div></div></div>
      <div class="skip">Oʻtkazish uchun gazni bosing</div>
      <div class="rotate">Telefonni yotqizing: yoʻl koʻproq koʻrinadi</div>`
    this.gas = this.$('.gas')
    this.brake = this.$('.brake')
    this.length = trackLength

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
      if ((e.target as HTMLElement).matches('[data-q]')) events.quality((e.target as HTMLSelectElement).value as Quality)
    })
    // Slayder strelka tugmalarini o'ziga olib qo'ymasin.
    root.addEventListener('change', (e) => (e.target as HTMLElement).blur())
    read()
  }

  private readonly length: number
  private readonly readTuning: () => Tuning

  setQualityChoice(q: string): void {
    this.$<HTMLSelectElement>('[data-q]').value = q
  }

  private action(a: string): void {
    if (a === 'restart') this.events.restart()
    else if (a === 'next') this.events.nextTrack()
    else if (a === 'pause') this.events.pause()
    else if (a === 'resume') this.events.resume()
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
    const button = this.$('[data-a="copy"]')
    try {
      await navigator.clipboard.writeText(text)
      button.textContent = 'Nusxalandi'
    } catch {
      // Wi-Fi orqali ochilgan http manzilda bufer yopiq boʻladi: matn qoʻlda nusxalanadi.
      const field = this.$<HTMLTextAreaElement>('.manual')
      field.hidden = false
      field.value = text
      field.focus()
      field.select()
    }
    setTimeout(() => (button.textContent = 'Nusxa olish'), 1600)
  }

  private set(key: string, value: string): void {
    if (this.text.get(key) === value) return
    this.text.set(key, value)
    this.$(`[data-t="${key}"]`).textContent = value
  }

  update(s: SimState, best: number, redline: number, dt: number): void {
    this.set('distance', String(Math.floor(s.distance)))
    this.set('best', best > 0 ? `rekord ${Math.floor(best)} m` : '')
    this.set('speed', String(Math.round(Math.abs(s.speed) * 3.6)))
    this.set('gear', s.gear === -1 ? 'R' : String(s.gear))
    this.$('.rpm').style.strokeDashoffset = String(100 - Math.min(100, (s.rpm / redline) * 100))
    this.$('.route i').style.transform = `scaleX(${Math.min(1, s.distance / this.length)})`
    this.airTimer -= dt
    const air = this.$('.air')
    if (s.airborne > 0.5) {
      air.textContent = `Havoda ${uz(s.airborne, 1)} s`
      this.airTimer = 0.7
    }
    air.classList.toggle('on', this.airTimer > 0)
  }

  fps(value: number): void {
    this.set('fps', String(Math.round(value)))
  }

  /** Kirish sahnasi paytida ko'rsatkichlar yashirinadi. */
  intro(on: boolean): void {
    this.root.classList.toggle('intro', on)
  }

  /** Birinchi gazdan keyin yo'riqnoma yo'qoladi. */
  started(): void {
    this.root.classList.add('driving')
  }

  showPause(): void {
    this.modal('Pauza', '', [], [['resume', 'Davom etish'], ['restart', 'Qayta start']])
  }

  showResult(s: SimState, info: { longestAir: number; record: boolean; tuned: boolean }): void {
    const won = s.status === 'finished'
    this.modal(
      won ? 'Marraga yetdingiz!' : 'Agʻdarildingiz',
      info.tuned ? 'Sozlama oʻzgartirilgan: rekordga yozilmadi.' : info.record ? 'Yangi rekord.' : won ? '' : 'Choʻqqida gazni qoʻyib yuboring, havoda mashinani yerga parallel tuting.',
      [['Masofa', `${Math.floor(s.distance)} m`], ['Vaqt', clock(s.time)], ['Eng uzun parvoz', `${uz(info.longestAir, 1)} s`]],
      [['restart', 'Qayta start'], ['next', 'Boshqa trassa']],
    )
  }

  hideModal(): void {
    this.$('.modal').hidden = true
  }

  private modal(title: string, text: string, rows: string[][], buttons: string[][]): void {
    this.$('.modal h1').textContent = title
    this.$('.modal p').textContent = text
    this.$('.modal p').hidden = !text
    this.$('.modal dl').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    this.$('.modal .row').innerHTML = buttons.map(([a, t], i) => `<button data-a="${a}" class="${i ? '' : 'main'}">${t}</button>`).join('')
    this.$('.modal').hidden = false
    this.$<HTMLButtonElement>('.modal .main').focus({ preventScroll: true })
  }
}
