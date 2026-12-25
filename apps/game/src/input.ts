import type { Input } from '@sr/sim'

const GAS_KEYS = ['ArrowRight', 'KeyD', 'ArrowUp', 'KeyW']
const BRAKE_KEYS = ['ArrowLeft', 'KeyA', 'ArrowDown', 'KeyS']
/** Turbo: bo'shliq tugmasi. Oynalarda u tanlangan tugmani bosadi, shuning uchun faqat yo'lda ushlanadi. */
const TURBO_KEY = 'Space'

export type Pedal = 'gas' | 'brake' | 'turbo'
const PEDALS: Pedal[] = ['gas', 'brake', 'turbo']

export type Action = 'restart' | 'pause' | 'mute'

/** Klaviatura, sensor pedallar va gamepad bitta holatga yig'iladi. */
export class Controls {
  readonly input: Required<Input> = { gas: false, brake: false, turbo: false }
  private readonly keys = new Set<string>()
  private readonly touches = new Map<number, Pedal>()
  private readonly pedals: Partial<Record<Pedal, HTMLElement>> = {}
  private padButtons = new Set<number>()
  /** Bo'shliq yo'lda bosilgan va hali qo'yib yuborilmagan. */
  private held = false

  /** `driving` — hozir yo'ldami: garajda, pauzada va natija oynasida yo'q. */
  constructor(private readonly onAction: (a: Action) => void, private readonly driving: () => boolean) {
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement
      if (typing && !['KeyR', 'Escape'].includes(e.code)) return
      if (e.code === TURBO_KEY) {
        // Turboni bosib turganda oyna chiqsa (ag'darildi, pauza), undagi tugma o'zi bosilib ketmaydi.
        if (this.driving()) this.held = true
        else if (!this.held) return
        this.keys.add(e.code)
        e.preventDefault()
      } else if (GAS_KEYS.includes(e.code) || BRAKE_KEYS.includes(e.code)) {
        this.keys.add(e.code)
        e.preventDefault()
      } else if (!e.repeat && e.code === 'KeyR') onAction('restart')
      else if (!e.repeat && e.code === 'KeyM') onAction('mute')
      else if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) onAction('pause')
    })
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code)
      if (e.code !== TURBO_KEY || !this.held) return
      this.held = false
      e.preventDefault()
    })
    // Oyna fokusi yo'qolsa keyup kelmaydi: hamma tugma qo'yib yuboriladi.
    window.addEventListener('blur', () => this.release())
    document.addEventListener('visibilitychange', () => document.hidden && this.release())
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, (e) => this.lift(e.pointerId))
  }

  release(): void {
    this.held = false
    this.keys.clear()
    this.touches.clear()
    this.paint()
  }

  bindPedal(el: HTMLElement, kind: Pedal): void {
    this.pedals[kind] = el
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      el.setPointerCapture(e.pointerId) // barmoq pedaldan sirg'alsa ham bosilgan holat saqlanadi
      this.touches.set(e.pointerId, kind)
      this.paint()
    })
    el.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  /** Har kadrda chaqiriladi. */
  poll(): Required<Input> {
    let gas = GAS_KEYS.some((k) => this.keys.has(k))
    let brake = BRAKE_KEYS.some((k) => this.keys.has(k))
    let turbo = this.keys.has(TURBO_KEY)
    for (const kind of this.touches.values()) if (kind === 'gas') gas = true; else if (kind === 'brake') brake = true; else turbo = true
    const pressed = new Set<number>()
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad || pad.mapping !== 'standard') continue
      gas ||= (pad.buttons[7]?.value ?? 0) > 0.3
      brake ||= (pad.buttons[6]?.value ?? 0) > 0.3
      turbo ||= !!pad.buttons[0]?.pressed
      for (const b of [3, 9]) if (pad.buttons[b]?.pressed) pressed.add(b)
    }
    if (pressed.has(3) && !this.padButtons.has(3)) this.onAction('restart')
    if (pressed.has(9) && !this.padButtons.has(9)) this.onAction('pause')
    this.padButtons = pressed
    this.input.gas = gas
    this.input.brake = brake
    this.input.turbo = turbo
    return this.input
  }

  private lift(id: number): void {
    if (this.touches.delete(id)) this.paint()
  }

  private paint(): void {
    const active = new Set(this.touches.values())
    for (const kind of PEDALS) this.pedals[kind]?.classList.toggle('on', active.has(kind))
  }
}
