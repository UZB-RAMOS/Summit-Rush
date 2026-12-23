import { packFrame, PROTOCOL, readFrames, type ClientMessage, type Frame, type Name, type ServerMessage } from '@sr/net'
import { PHYSICS_VERSION } from '@sr/sim'

/** 'none' — bu sahifada onlayn ishlamaydi; 'off' — server javob bermadi; 'lost' — uzildi, qayta ulanyapti. */
export type LinkState = 'idle' | 'none' | 'connecting' | 'open' | 'lost' | 'off'

export interface LinkEvents {
  message(m: ServerMessage): void
  frames(list: { slot: number; frame: Frame }[]): void
  state(s: LinkState): void
}

/** Uzilgandan keyingi urinishlar oralig'i, ms. Server joyni 20 soniya saqlaydi. */
const RETRY = [200, 600, 1200, 2000, 3000]
const GIVE_UP_MS = 25_000
/** Shuncha vaqt hech narsa kelmasa, ulanish o'lik hisoblanadi: telefon Wi-Fi dan chiqib ketganda brauzer buni darrov bilmaydi. */
const SILENCE_MS = 9000
const PING_MS = 2500

/**
 * Server manzili. Odatda o'yin turgan sahifaning o'zi; boshqa joyda bo'lsa, yig'ishda VITE_ONLINE beriladi.
 * O'yin begona sahifa ichida ochilgan bo'lsa, u yerda server yo'q.
 */
function address(): string | null {
  const set = import.meta.env.VITE_ONLINE as string | undefined
  if (set) return set
  if (window.top !== window || !location.protocol.startsWith('http')) return null
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`
}

/** Server bilan bitta ulanish: uzilsa o'zi tiklanadi va server soatini ushlab turadi. */
export class Link {
  state: LinkState = 'idle'
  id = 0
  private key: string | undefined
  private ws: WebSocket | null = null
  private wanted = false
  private tries = 0
  private lostAt = 0
  private heardAt = 0
  private timer = 0
  private pinger = 0
  /** Server soati bilan farq: eng tez javobdagi o'lchov olinadi. */
  private offset = 0
  private samples: { rtt: number; offset: number }[] = []

  constructor(private readonly name: () => Name, private readonly events: LinkEvents) {
    // Tarmoq qaytganda kutib o'tirmaydi.
    window.addEventListener('online', () => { if (this.wanted && !this.ws) this.dial() })
  }

  /** Serverga borib kelish vaqti, ms: oxirgi o'lchovlarning o'rtasi. Hali o'lchanmagan bo'lsa — null. */
  get rtt(): number | null {
    const list = this.samples.map((s) => s.rtt).sort((a, b) => a - b)
    return list.length ? list[list.length >> 1] : null
  }

  /** Server soati, ms. */
  now(): number {
    return performance.now() + this.offset
  }

  open(): void {
    if (this.wanted && this.state !== 'off') return
    this.wanted = true
    this.tries = 0
    this.lostAt = performance.now()
    this.set('connecting')
    this.dial()
  }

  close(): void {
    this.wanted = false
    clearTimeout(this.timer)
    clearInterval(this.pinger)
    this.ws?.close()
    this.ws = null
    this.set('idle')
  }

  send(m: ClientMessage): boolean {
    if (this.state !== 'open' || this.ws?.readyState !== WebSocket.OPEN) return false
    this.ws.send(JSON.stringify(m))
    return true
  }

  frame(f: Frame): void {
    // Sekin tarmoqda joylar to'planib qolmaydi: keyingisi baribir yangiroq.
    if (this.state === 'open' && this.ws?.readyState === WebSocket.OPEN && this.ws.bufferedAmount < 2000) this.ws.send(packFrame(f))
  }

  private set(s: LinkState): void {
    if (s === this.state) return
    this.state = s
    this.events.state(s)
  }

  private dial(): void {
    clearTimeout(this.timer)
    const to = address()
    if (!to) { this.wanted = false; return this.set('none') }
    let ws: WebSocket
    try { ws = new WebSocket(to) } catch { this.wanted = false; return this.set('none') }
    this.ws = ws
    ws.binaryType = 'arraybuffer'
    const slow = window.setTimeout(() => ws.close(), 6000)
    ws.onopen = () => {
      this.heardAt = performance.now()
      ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, physics: PHYSICS_VERSION, name: this.name(), ...(this.key ? { key: this.key } : {}) } satisfies ClientMessage))
    }
    ws.onmessage = (e) => {
      if (this.ws !== ws) return
      this.heardAt = performance.now()
      if (typeof e.data === 'string') {
        clearTimeout(slow)
        this.read(JSON.parse(e.data) as ServerMessage)
      } else this.events.frames(readFrames(e.data as ArrayBuffer))
    }
    ws.onclose = () => {
      clearTimeout(slow)
      if (this.ws !== ws) return
      this.ws = null
      clearInterval(this.pinger)
      if (!this.wanted) return
      if (this.state === 'open') { this.lostAt = performance.now(); this.tries = 0; this.set('lost') }
      const never = this.state === 'connecting'
      if (never ? this.tries >= 2 : performance.now() - this.lostAt > GIVE_UP_MS) { this.wanted = false; return this.set('off') }
      this.timer = window.setTimeout(() => this.dial(), RETRY[Math.min(this.tries++, RETRY.length - 1)])
    }
  }

  private read(m: ServerMessage): void {
    if (m.t === 'welcome') {
      this.id = m.id
      this.key = m.key
      this.samples = []
      this.offset = m.now - performance.now()
      this.set('open')
      this.ping()
      clearInterval(this.pinger)
      let n = 0
      // Boshida tez-tez: soat birinchi soniyalardayoq aniq bo'lsin.
      this.pinger = window.setInterval(() => {
        if (performance.now() - this.heardAt > SILENCE_MS) this.ws?.close()
        else if (n++ < 5 || n % (PING_MS / 250) === 0) this.ping()
      }, 250)
    } else if (m.t === 'pong') {
      const rtt = performance.now() - m.at
      this.samples.push({ rtt, offset: m.now + rtt / 2 - performance.now() })
      if (this.samples.length > 12) this.samples.shift()
      this.offset = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a)).offset
    } else if (m.t === 'no' && m.why === 'old') this.wanted = false
    this.events.message(m)
  }

  private ping(): void {
    this.send({ t: 'ping', at: performance.now() })
  }
}
