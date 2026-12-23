import type { Air, Hour, Mood } from './world/theme.ts'
import { RATE, type Tape } from './tape.ts'
import { clock } from './hud.ts'
import { IN_APP } from './place.ts'

const SPEEDS = [1, 0.5, 0.25, 2, 4]
const HOURS: [Hour | '', string][] = [['', 'Oʻzi'], ['day', 'Kunduz'], ['gold', 'Shom'], ['night', 'Tun']]
const AIRS: [Air | '', string][] = [['', 'Oʻzi'], ['clear', 'Ochiq'], ['rain', 'Yomgʻir'], ['snow', 'Qor'], ['sand', 'Chang']]

const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const PLAY = icon('M8 5l11 7-11 7z')
const PAUSE = icon('M8 5v14M16 5v14')

export interface FilmEvents {
  close(): void
  mood(m: Mood): void
  spin(turn: number, lift: number, zoom: number): void
  follow(): void
  photo(): Promise<Blob>
}

/** Takror ko'rish va foto: lentani yurgizadi, kamerani aylantiradi, rasm oladi. */
export class Film {
  readonly root = document.createElement('section')
  /** Lentadagi o'rin, kadr. */
  at = 0
  playing = false
  private tape: Tape | null = null
  private speed = 1
  private mood: Mood = { hour: null, air: null }
  private url = ''
  private readonly $ = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!
  private readonly touches = new Map<number, { x: number; y: number }>()

  constructor(parent: HTMLElement, canvas: HTMLCanvasElement, private readonly name: string, private readonly events: FilmEvents) {
    this.root.className = 'film'
    this.root.hidden = true
    this.root.setAttribute('aria-label', 'Takror koʻrish')
    const chips = (list: [string, string][], key: string) => list.map(([v, t]) => `<button role="radio" data-${key}="${v}" aria-checked="${v === ''}">${t}</button>`).join('')
    this.root.innerHTML = `
      <button data-film="close" class="back">${icon('M15 5l-7 7 7 7')}<span>Orqaga</span></button>
      <p class="tip">Kamerani aylantirish uchun ekranni suring</p>
      <div class="desk">
        <div class="scenes" hidden>
          <div role="radiogroup" aria-label="Soat"><b>Soat</b>${chips(HOURS, 'hour')}</div>
          <div role="radiogroup" aria-label="Ob-havo"><b>Ob-havo</b>${chips(AIRS, 'air')}</div>
        </div>
        <div class="reel">
          <button data-film="play" aria-label="Yurgizish">${PLAY}</button>
          <input type="range" min="0" step="1" aria-label="Lentadagi vaqt" />
          <output></output>
          <button data-film="speed" class="speed" aria-label="Tezlik">1×</button>
          <button data-film="follow" aria-label="Oddiy kamera">${icon('M4 8h11v9H4zM15 11l5-3v9l-5-3')}</button>
          <button data-film="scenes" aria-label="Soat va ob-havo" aria-expanded="false">${icon('M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5')}</button>
          <button data-film="photo" class="shot">Rasmga olish</button>
        </div>
      </div>
      <div class="print" hidden role="dialog" aria-label="Olingan rasm"><img alt="Olingan rasm" /><div class="row"><a class="main" download>Saqlash</a><button data-film="share" hidden>Ulashish</button><button data-film="drop">Yopish</button></div></div>`
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button')
      if (!b) return
      const { film, hour, air } = b.dataset
      if (hour !== undefined) this.paintMood({ ...this.mood, hour: (hour || null) as Hour | null })
      else if (air !== undefined) this.paintMood({ ...this.mood, air: (air || null) as Air | null })
      else if (film === 'close') this.close()
      else if (film === 'play') this.play(!this.playing)
      else if (film === 'speed') this.pace(SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length])
      else if (film === 'follow') events.follow()
      else if (film === 'scenes') this.scenes(Boolean(this.$('.scenes').hidden))
      else if (film === 'photo') void this.shoot()
      else if (film === 'share') void this.share()
      else if (film === 'drop') this.$('.print').hidden = true
    })
    this.$('input').addEventListener('input', (e) => {
      this.play(false)
      this.at = Number((e.target as HTMLInputElement).value)
    })
    window.addEventListener('keydown', (e) => {
      if (!this.tape || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Escape') this.$('.print').hidden ? this.close() : (this.$('.print').hidden = true)
      else if (e.code === 'Space') { e.preventDefault(); this.play(!this.playing) }
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); this.play(false); this.at = this.clamp(this.at + (e.code === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 1 : RATE / 2)) }
    })

    // Bir barmoq aylantiradi, ikki barmoq yoki g'ildirak yaqinlashtiradi.
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.tape) return
      canvas.setPointerCapture(e.pointerId)
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    })
    canvas.addEventListener('pointermove', (e) => {
      const old = this.touches.get(e.pointerId)
      if (!old || !this.tape) return
      const other = [...this.touches].find(([id]) => id !== e.pointerId)?.[1]
      if (other) {
        const gap = (p: { x: number; y: number }) => Math.max(20, Math.hypot(p.x - other.x, p.y - other.y))
        events.spin(0, 0, gap(old) / gap({ x: e.clientX, y: e.clientY }))
      } else events.spin((old.x - e.clientX) * 0.006, (e.clientY - old.y) * 0.005, 1)
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      this.$('.tip').classList.add('gone')
    })
    for (const type of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(type, (e) => this.touches.delete(e.pointerId))
    canvas.addEventListener('wheel', (e) => { if (this.tape) { e.preventDefault(); events.spin(0, 0, Math.exp(Math.sign(e.deltaY) * 0.1)) } }, { passive: false })
  }

  get open(): boolean {
    return this.tape !== null
  }

  /** atEnd — pauzadan: oxirgi kadrda, rasm olishga tayyor; aks holda boshidan yuradi. */
  show(tape: Tape, atEnd: boolean): void {
    this.tape = tape
    this.root.hidden = false
    const range = this.$<HTMLInputElement>('input')
    range.max = String(Math.max(1, tape.length - 1))
    this.at = this.seen = atEnd ? tape.length - 1 : 0
    this.pace(1)
    this.scenes(atEnd)
    this.play(!atEnd)
    this.$('.tip').classList.remove('gone')
    this.paint()
  }

  close(): void {
    if (!this.tape) return
    this.tape = null
    this.playing = false
    this.touches.clear()
    this.root.hidden = true
    this.$('.print').hidden = true
    this.paintMood({ hour: null, air: null })
    this.events.close()
  }

  private clamp(at: number): number {
    return Math.min(this.tape!.length - 1, Math.max(0, at))
  }

  private play(on: boolean): void {
    if (on && this.at >= this.tape!.length - 1) this.at = 0
    this.playing = on
    this.$('[data-film="play"]').innerHTML = on ? PAUSE : PLAY
    this.$('[data-film="play"]').setAttribute('aria-label', on ? 'Toʻxtatish' : 'Yurgizish')
  }

  private pace(speed: number): void {
    this.speed = speed
    this.$('.speed').textContent = `${String(speed).replace('.', ',')}×`
  }

  private scenes(open: boolean): void {
    this.$('.scenes').hidden = !open
    this.$('[data-film="scenes"]').setAttribute('aria-expanded', String(open))
  }

  private paintMood(mood: Mood): void {
    this.mood = mood
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-hour]')) b.setAttribute('aria-checked', String(b.dataset.hour === (mood.hour ?? '')))
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-air]')) b.setAttribute('aria-checked', String(b.dataset.air === (mood.air ?? '')))
    this.events.mood(mood)
  }

  /** Oxirgi chizilgan o'rin: qo'lda surilgan bo'lsa, kamera ham darhol o'sha joyga boradi. */
  private seen = 0

  /** Lentani suradi; qaytadi: shu kadrdagi dunyo vaqti (sekin yurishda chang ham sekin). */
  advance(dt: number): { from: number; dt: number; live: boolean; jump: boolean } {
    const from = Math.floor(this.at)
    const jump = Math.abs(this.at - this.seen) > 1
    const { playing } = this
    if (playing) {
      this.at = this.clamp(this.at + dt * RATE * this.speed)
      if (this.at >= this.tape!.length - 1) this.play(false)
    }
    this.seen = this.at
    return { from, dt: playing ? dt * this.speed : 0, live: playing && this.speed <= 2, jump }
  }

  paint(): void {
    this.$<HTMLInputElement>('input').value = String(Math.round(this.at))
    const text = `${clock(this.at / RATE)} / ${clock((this.tape!.length - 1) / RATE)}`
    const out = this.$('output')
    if (out.textContent !== text) out.textContent = text
  }

  private file: File | null = null

  private async shoot(): Promise<void> {
    this.play(false)
    const blob = await this.events.photo()
    const name = `${this.name.toLowerCase().replaceAll(' ', '-')}-${Date.now()}.jpg`
    this.file = new File([blob], name, { type: 'image/jpeg' })
    URL.revokeObjectURL(this.url)
    this.url = URL.createObjectURL(blob)
    this.$<HTMLImageElement>('.print img').src = this.url
    const save = this.$<HTMLAnchorElement>('.print a')
    save.href = this.url
    save.download = name
    save.hidden = IN_APP // ilovada fayl yuklab olinmaydi: rasm «Ulashish» orqali galereyaga yoki doʻstga ketadi
    this.$('[data-film="share"]').hidden = !navigator.canShare?.({ files: [this.file] })
    this.$('.print').hidden = false
    ;(IN_APP ? this.$('[data-film="share"]') : save).focus({ preventScroll: true })
  }

  private async share(): Promise<void> {
    try { await navigator.share({ files: [this.file!] }) } catch { /* foydalanuvchi bekor qildi */ }
  }
}
