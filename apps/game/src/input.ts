import type { Input } from '@sr/sim'

const KEYS = { gas: ['KeyW', 'ArrowUp', 'ArrowRight'], brake: ['KeyS', 'ArrowDown', 'ArrowLeft'], left: ['KeyA'], right: ['KeyD'] }
const HELD = Object.values(KEYS).flat()
/** Turbo: bo'shliq tugmasi. Oynalarda u tanlangan tugmani bosadi, shuning uchun faqat yo'lda ushlanadi. */
const TURBO_KEY = 'Space'

export type Pedal = 'gas' | 'brake' | 'turbo' | 'left' | 'right'
const PEDALS: Pedal[] = ['gas', 'brake', 'turbo', 'left', 'right']

/** Ko'rinishni almashtiradigan klavishlar: kamera, ob-havo, kun vaqti (o'yindagi tugmalar bilan bir xil). */
const LOOKS: Record<string, 'lens' | 'air' | 'hour'> = { KeyC: 'lens', KeyO: 'air', KeyT: 'hour' }

/** fire — raketa oynasi; aim1…aim5 — undagi raqib. */
export type Action = 'restart' | 'pause' | 'mute' | 'fire' | 'lens' | 'air' | 'hour' | `aim${number}`

/** Klaviatura, sensor pedallar va gamepad bitta holatga yig'iladi. */
export class Controls {
  readonly input: Required<Input> = { gas: false, brake: false, turbo: false, left: false, right: false, web: false }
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
      } else if (HELD.includes(e.code)) {
        this.keys.add(e.code)
        e.preventDefault()
      } else if (!e.repeat && e.code === 'KeyR') onAction('restart')
      else if (!e.repeat && e.code === 'KeyQ') onAction('fire')
      else if (!e.repeat && /^(Digit|Numpad)[1-5]$/.test(e.code)) onAction(`aim${Number(e.code.at(-1))}`)
      else if (!e.repeat && LOOKS[e.code]) onAction(LOOKS[e.code])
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
    // Bosh barmoq chap va o'ng tugma orasida ko'tarilmasdan sirg'aladi.
    if (kind === 'left' || kind === 'right') el.addEventListener('pointermove', (e) => {
      const [l, r] = [this.pedals.left, this.pedals.right]
      if (!this.touches.has(e.pointerId) || !l || !r) return
      const to = e.clientX < (l.getBoundingClientRect().right + r.getBoundingClientRect().left) / 2 ? 'left' : 'right'
      if (this.touches.get(e.pointerId) === to) return
      this.touches.set(e.pointerId, to)
      this.paint()
    })
    el.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  /** Har kadrda chaqiriladi. */
  poll(): Required<Input> {
    const { input } = this
    const on = (keys: string[]) => keys.some((k) => this.keys.has(k))
    for (const kind of ['gas', 'brake', 'left', 'right'] as const) input[kind] = on(KEYS[kind])
    input.turbo = this.keys.has(TURBO_KEY)
    for (const kind of this.touches.values()) input[kind] = true
    const pressed = new Set<number>()
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad || pad.mapping !== 'standard') continue
      input.gas ||= (pad.buttons[7]?.value ?? 0) > 0.3
      input.brake ||= (pad.buttons[6]?.value ?? 0) > 0.3
      input.turbo ||= !!pad.buttons[0]?.pressed
      input.left ||= (pad.axes[0] ?? 0) < -0.35 || !!pad.buttons[14]?.pressed
      input.right ||= (pad.axes[0] ?? 0) > 0.35 || !!pad.buttons[15]?.pressed
      for (const b of [3, 9]) if (pad.buttons[b]?.pressed) pressed.add(b)
    }
    if (pressed.has(3) && !this.padButtons.has(3)) this.onAction('restart')
    if (pressed.has(9) && !this.padButtons.has(9)) this.onAction('pause')
    this.padButtons = pressed
    return input
  }

  private lift(id: number): void {
    if (this.touches.delete(id)) this.paint()
  }

  private paint(): void {
    const active = new Set(this.touches.values())
    for (const kind of PEDALS) this.pedals[kind]?.classList.toggle('on', active.has(kind))
  }
}
