import type { CarKey, CarSpec, SurfaceKey } from '@sr/content'
import { SURFACES } from '@sr/content'
import type { SimEvent, SimState } from '@sr/sim'
import type { Stage } from '../tape.ts'
import type { Weather } from '../world/theme.ts'
import { RATE } from './dsp.ts'
import { EFFECTS, LOOPS, type EffectName, type LoopName } from './effects.ts'
import { engineSteps } from './engine.ts'
import { Maker } from './maker.ts'

type Roll = 'smooth' | 'gravel' | 'powder' | 'splash'
/** Shina ovozi: qaysi halqa, qanchalik baland. Muz va po'lat deyarli jim. */
const ROLL: Record<SurfaceKey, [loop: Roll, gain: number]> = {
  asphalt: ['smooth', 0.42], soil: ['gravel', 0.75], sand: ['powder', 0.7], hardpan: ['gravel', 0.6], snow: ['powder', 0.7], ice: ['smooth', 0.16],
  mud: ['powder', 0.95], boards: ['smooth', 0.2], wet: ['splash', 0.42], steel: ['smooth', 0.26], salt: ['gravel', 0.36], brine: ['splash', 0.95], bank: ['gravel', 0.7],
}
/** Chok oralig'i, metr: g'ildirak ustidan o'tganda «duk» etadi (rasmdagi choklar bilan mos). */
const JOINTS: Partial<Record<SurfaceKey, [every: number, sound: 'plank' | 'plate']>> = { boards: [2.88, 'plank'], steel: [6, 'plate'] }
const SKY: Partial<Record<Weather, [LoopName, number]>> = { rain: ['rain', 0.34], snow: ['gusts', 0.26], sand: ['gusts', 0.34] }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

interface EngineNode { rpm: number; load: boolean; source: AudioBufferSourceNode; gain: GainNode }

/**
 * O'yin ovozi. Brauzer ovozni birinchi bosishdan keyingina ochadi, shuning uchun hammasi unlock() dan boshlanadi.
 * Yozuvlar fayl emas: ular alohida oqimda yasaladi va yuklab olinmaydi.
 */
export class Sound {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private engineBus!: GainNode
  private maker: Maker | null = null
  private readonly waves = new Map<EffectName, Promise<Float32Array<ArrayBuffer>>>()
  private readonly buffers = new Map<EffectName, AudioBuffer>()
  private readonly loops = new Map<LoopName, { source: AudioBufferSourceNode; gain: GainNode }>()
  private engine: EngineNode[] = []
  private engineKey = ''
  private throttle = 0
  private rpm = 0
  /** Aylanish o'zgarmay turgan vaqtning ulushi, 0…1: uzoq bir tekis yurishda dvigatel fonga chekinadi. */
  private steady = 0
  private slowRpm = 0
  private air = 0
  private lastCoin = 0
  private coinTurn = 0
  private joints = [0, 0]
  private status: SimState['status'] = 'running'
  private weather: { kind: Weather }[] = []

  constructor(private muted: boolean, private enginePart: number) {
    const open = () => this.unlock()
    // iOS qo'ng'iroqdan keyin ovozni to'xtatib qo'yadi: har bosishda tekshiriladi.
    for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) window.addEventListener(type, open, { capture: true, passive: true })
    document.addEventListener('visibilitychange', () => { if (this.ctx) void (document.hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}) })
  }

  private unlock(): void {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume().catch(() => {})
      return
    }
    if (typeof AudioContext === 'undefined') return
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }))
    this.master = ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 1
    // Bir vaqtda ko'p zarba bo'lsa ham ovoz «yorilmaydi».
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -10
    limit.ratio.value = 8
    limit.attack.value = 0.003
    limit.release.value = 0.2
    this.master.connect(limit).connect(ctx.destination)
    this.engineBus = ctx.createGain()
    this.engineBus.gain.value = this.enginePart
    this.engineBus.connect(this.master)
    void this.warm()
  }

  /** Menyu ochilgach chaqiriladi: birinchi bosishgacha ovozlar tayyor bo'ladi. */
  prepare(): void {
    const first: EffectName[] = ['tick', 'starter', 'coin0', 'coin1', 'coin2', 'land', 'coins']
    for (const name of [...first, ...(Object.keys(EFFECTS) as EffectName[]).filter((n) => !first.includes(n))]) void this.wave(name)
  }

  private wave(name: EffectName): Promise<Float32Array<ArrayBuffer>> {
    let w = this.waves.get(name)
    if (!w) this.waves.set(name, (w = (this.maker ??= new Maker()).make({ effect: name })))
    return w
  }

  private async warm(): Promise<void> {
    this.prepare()
    for (const name of Object.keys(EFFECTS) as EffectName[]) {
      await this.buffer(name)
      if ((LOOPS as readonly string[]).includes(name)) this.loop(name as LoopName)
    }
  }

  private wrap(x: Float32Array<ArrayBuffer>): AudioBuffer {
    const b = this.ctx!.createBuffer(1, x.length, RATE)
    b.copyToChannel(x, 0)
    return b
  }

  private async buffer(name: EffectName): Promise<AudioBuffer> {
    const x = await this.wave(name)
    let b = this.buffers.get(name)
    if (!b) this.buffers.set(name, (b = this.wrap(x)))
    return b
  }

  private spin(buffer: AudioBuffer, to: AudioNode): { source: AudioBufferSourceNode; gain: GainNode } {
    const source = this.ctx!.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const gain = this.ctx!.createGain()
    gain.gain.value = 0
    source.connect(gain).connect(to)
    source.start(0, Math.random() * buffer.duration)
    return { source, gain }
  }

  private loop(name: LoopName): void {
    if (!this.loops.has(name)) this.loops.set(name, this.spin(this.buffers.get(name)!, this.master))
  }

  play(name: EffectName, gain = 1, rate = 1, delay = 0): void {
    const { ctx } = this
    if (!ctx || this.muted || gain < 0.01) return
    const ready = this.buffers.get(name)
    if (!ready) {
      // Endi yasalyapti: tez tayyor bo'lsa chalinadi, kechiksa chalinmaydi (kadrdan ortda qolgan ovoz yomonroq).
      const asked = ctx.currentTime
      void this.buffer(name).then(() => { if (ctx.currentTime - asked < 0.25) this.play(name, gain, rate, delay) })
      return
    }
    const source = ctx.createBufferSource()
    source.buffer = ready
    source.playbackRate.value = rate
    const g = ctx.createGain()
    g.gain.value = gain
    source.connect(g).connect(this.master)
    source.start(ctx.currentTime + delay)
  }

  /** Yo'lga chiqishdan oldin mashinaning o'z dvigateli yasaladi. */
  async car(key: CarKey, spec: CarSpec): Promise<void> {
    if (!this.ctx || this.engineKey === key) return
    this.engineKey = key
    const old = this.engine
    this.engine = []
    for (const e of old) { e.source.stop(); e.gain.disconnect() }
    const { idle, redline } = spec.engine
    const maker = (this.maker ??= new Maker())
    // Sakkiz halqa birga qo'shiladi: yarim tayyor dvigatel noto'g'ri ohangda eshitilardi.
    const made = await Promise.all(engineSteps(idle, redline).flatMap((rpm) => [false, true].map(async (load) => ({ rpm, load, x: await maker.make({ car: key, rpm, load }) }))))
    if (this.engineKey !== key) return
    this.engine = made.map(({ rpm, load, x }) => ({ rpm, load, ...this.spin(this.wrap(x), this.engineBus) }))
  }

  setWeather(list: { kind: Weather }[]): void {
    this.weather = list
  }

  /** Ovoz ochilgan, lekin dvigatel hali yasalmagan. */
  get silent(): boolean {
    return this.ctx !== null && this.engineKey === ''
  }

  get on(): boolean {
    return !this.muted
  }

  mute(muted: boolean): void {
    this.muted = muted
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.03)
  }

  setEngine(part: number): void {
    this.enginePart = part
    if (this.ctx) this.engineBus.gain.setTargetAtTime(part, this.ctx.currentTime, 0.05)
  }

  event(e: SimEvent): void {
    if (e.kind === 'coin') {
      // Zich tangalar bir-birining ustiga chiqib shovqinga aylanmaydi.
      const now = this.ctx?.currentTime ?? 0
      if (now - this.lastCoin < 0.06) return
      this.lastCoin = now
      this.coinTurn = (this.coinTurn + 1) % 3
      this.play(`coin${this.coinTurn}` as EffectName, 0.2, 0.97 + Math.random() * 0.06)
    } else if (e.kind === 'gem') { this.play('coin1', 0.3, 1.32); this.play('coin2', 0.22, 1.6, 0.07) }
    else if (e.kind === 'fuel') this.play('can', 0.6)
    else if (e.kind === 'crack') this.play('crack', 0.3 + e.value * 0.4, 0.9 + Math.random() * 0.2)
    else if (e.kind === 'break') this.play('collapse', 0.85, 0.96 + Math.random() * 0.08)
    else if (e.kind === 'crossed') this.play('coin0', 0.24, 1.05)
    else if (e.kind === 'damage') this.play('crunch', clamp(e.value / 30, 0.12, 0.8), 0.9 + Math.random() * 0.2)
    else if (e.kind === 'checkpoint') this.play('coins', 0.45)
    else if (e.kind === 'trick') this.play('coins', 0.32, 1.06)
  }

  /** Yangi yurish: oldingi parvoz va halokat holati unutiladi. */
  reset(): void {
    this.air = 0
    this.throttle = 0
    this.rpm = 0
    this.status = 'running'
  }

  /** active: yo'ldamiz va pauza emas; aks holda hamma halqa jim. */
  update(sim: Stage, active: boolean, dt: number): void {
    const { ctx } = this
    if (!ctx || ctx.state !== 'running') return
    const s = sim.state
    const now = ctx.currentTime
    const set = (p: AudioParam, v: number, t = 0.05) => p.setTargetAtTime(v, now, t)
    const speed = Math.abs(s.speed)

    if (active && s.status !== this.status) {
      if (s.status === 'crashed') this.play('crash', 0.75)
      else if (s.status === 'finished') { this.play('coins', 0.6); this.play('coins', 0.45, 0.94, 0.45) }
      this.status = s.status
    }

    // Dvigatel: aylanishga eng yaqin ikki halqa aralashadi, gaz bilan «ochiq» ovozga o'tadi.
    const alive = active && (s.status === 'running' || s.status === 'finished')
    this.throttle += (s.throttle - this.throttle) * Math.min(1, dt * 14)
    this.rpm += (s.rpm - this.rpm) * Math.min(1, dt * 22)
    this.slowRpm += (this.rpm - this.slowRpm) * Math.min(1, dt * 1.6)
    const calm = Math.abs(this.rpm - this.slowRpm) < this.rpm * 0.035
    this.steady = clamp(this.steady + (calm ? dt / 2.5 : -dt / 0.25))
    // Haqiqiy dvigatel bir joyda qotib turmaydi: aylanish sal suzadi.
    const float = 1 + 0.006 * Math.sin(now * 2.3) + 0.004 * Math.sin(now * 5.9 + 1)
    const steps = this.engine.filter((e) => e.load).map((e) => e.rpm)
    let i = 0
    while (i < steps.length - 2 && this.rpm > steps[i + 1]) i++
    const w = steps.length > 1 ? clamp((this.rpm - steps[i]) / (steps[i + 1] - steps[i])) : 0
    const loud = alive ? (0.5 + 0.5 * this.throttle) * (1 - 0.55 * this.steady) : 0
    for (const e of this.engine) {
      const at = steps.indexOf(e.rpm)
      const near = at === i ? Math.cos(w * 1.5708) : at === i + 1 ? Math.sin(w * 1.5708) : 0
      set(e.gain.gain, near * loud * Math.sqrt(e.load ? this.throttle : 1 - this.throttle), alive ? 0.04 : 0.18)
      if (near > 0) set(e.source.playbackRate, clamp((this.rpm * float) / e.rpm, 0.5, 2), 0.03)
    }

    // Shina va yer.
    const wheels = [s.front, s.rear].filter((x) => x.contact)
    const level: Partial<Record<LoopName, number>> = {}
    if (active && wheels.length) {
      const surface = SURFACES[wheels[0].surface]
      const [name, gain] = ROLL[surface.key]
      const slip = Math.max(...wheels.map((x) => Math.abs(x.slip)))
      const slide = clamp((slip - 1.6) / 9)
      level[name] = gain * clamp(speed / 26) ** 1.2 + (surface.natural ? slide * 0.5 : 0)
      if (!surface.natural) level.scrub = slide * (name === 'splash' ? 0.12 : 0.34)
    }
    if (active) {
      level.wind = 0.5 * clamp(speed / 48) ** 2
      level.jet = 0.42 * s.boost
      for (const { kind } of this.weather) { const sky = SKY[kind]; if (sky) level[sky[0]] = sky[1] }
    }
    for (const [name, { source, gain }] of this.loops) {
      set(gain.gain, level[name] ?? 0, active ? 0.07 : 0.15)
      if (name === 'wind') set(source.playbackRate, 0.8 + Math.min(speed, 90) / 70, 0.2)
      else if (name === 'jet') set(source.playbackRate, 0.8 + 0.35 * s.boost + Math.min(speed, 90) / 300, 0.08)
      else if (name !== 'rain' && name !== 'gusts') set(source.playbackRate, 0.72 + Math.min(speed, 80) / 60, 0.1)
    }
    if (!active) return

    ;[s.front, s.rear].forEach((wheel, k) => {
      const joint = JOINTS[SURFACES[wheel.surface].key]
      const cell = joint ? Math.floor(wheel.x / joint[0]) : 0
      if (joint && wheel.contact && cell !== this.joints[k] && speed > 1) this.play(joint[1], clamp(0.08 + speed / 90, 0, 0.34), 0.92 + Math.random() * 0.16)
      this.joints[k] = cell
    })

    // Qo'nish: havoda qancha uzoq bo'lsa, zarba shuncha kuchli.
    if (s.airborne > 0) this.air = Math.max(this.air, s.airborne)
    else if (this.air > 0) {
      if (this.air > 0.22) this.play('land', clamp(0.14 + this.air * 0.4, 0, 0.85), clamp(1.12 - this.air * 0.12, 0.8, 1.1))
      this.air = 0
    }
  }

  /** Sinov uchun: tayyorlik va haqiqiy balandliklar. */
  get debug() {
    return { state: this.ctx?.state ?? 'yopiq', threaded: this.maker?.threaded ?? false, ctx: this.ctx, master: this.master as GainNode | undefined, engines: this.engine.length, engine: this.engine.reduce((m, e) => Math.max(m, e.gain.gain.value), 0), loops: Object.fromEntries([...this.loops].map(([k, l]) => [k, +l.gain.gain.value.toFixed(3)])) }
  }
}
