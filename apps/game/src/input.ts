import type { Input } from '@sr/sim'

const GAS_KEYS = ['ArrowRight', 'KeyD', 'ArrowUp', 'KeyW']
const BRAKE_KEYS = ['ArrowLeft', 'KeyA', 'ArrowDown', 'KeyS']

export type Action = 'restart' | 'pause' | 'mute'

/** Klaviatura, sensor pedallar va gamepad bitta holatga yig'iladi. */
export class Controls {
  readonly input: Input = { gas: false, brake: false }
  private readonly keys = new Set<string>()
  private readonly touches = new Map<number, 'gas' | 'brake'>()
  private readonly pedals: Partial<Record<'gas' | 'brake', HTMLElement>> = {}
  private padButtons = new Set<number>()

  constructor(private readonly onAction: (a: Action) => void) {
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement
      if (typing && !['KeyR', 'Escape'].includes(e.code)) return
      if (GAS_KEYS.includes(e.code) || BRAKE_KEYS.includes(e.code)) {
        this.keys.add(e.code)
        e.preventDefault()
      } else if (!e.repeat && e.code === 'KeyR') onAction('restart')
      else if (!e.repeat && e.code === 'KeyM') onAction('mute')
      else if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) onAction('pause')
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    // Oyna fokusi yo'qolsa keyup kelmaydi: hamma tugma qo'yib yuboriladi.
    window.addEventListener('blur', () => this.release())
    document.addEventListener('visibilitychange', () => document.hidden && this.release())
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, (e) => this.lift(e.pointerId))
  }

  release(): void {
    this.keys.clear()
    this.touches.clear()
    this.paint()
  }

  bindPedal(el: HTMLElement, kind: 'gas' | 'brake'): void {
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
  poll(): Input {
    let gas = GAS_KEYS.some((k) => this.keys.has(k))
    let brake = BRAKE_KEYS.some((k) => this.keys.has(k))
    for (const kind of this.touches.values()) kind === 'gas' ? (gas = true) : (brake = true)
    const pressed = new Set<number>()
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad || pad.mapping !== 'standard') continue
      gas ||= (pad.buttons[7]?.value ?? 0) > 0.3
      brake ||= (pad.buttons[6]?.value ?? 0) > 0.3
      for (const b of [3, 9]) if (pad.buttons[b]?.pressed) pressed.add(b)
    }
    if (pressed.has(3) && !this.padButtons.has(3)) this.onAction('restart')
    if (pressed.has(9) && !this.padButtons.has(9)) this.onAction('pause')
    this.padButtons = pressed
    this.input.gas = gas
    this.input.brake = brake
    return this.input
  }

  private lift(id: number): void {
    if (this.touches.delete(id)) this.paint()
  }

  private paint(): void {
    const active = new Set(this.touches.values())
    for (const kind of ['gas', 'brake'] as const) this.pedals[kind]?.classList.toggle('on', active.has(kind))
  }
}
