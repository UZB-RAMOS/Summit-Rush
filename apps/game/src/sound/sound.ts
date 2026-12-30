import type { CarKey, CarSpec, SurfaceKey } from '@sr/content'
import { SURFACES } from '@sr/content'
import type { SimEvent, SimState } from '@sr/sim'
import type { Stage } from '../tape.ts'
import type { Look } from '../world/climate.ts'
import { RATE } from './dsp.ts'
import { EFFECTS, LOOPS, type EffectName, type LoopName } from './effects.ts'
import { engineSteps, VOICES, type Voice } from './engine.ts'
import { Maker } from './maker.ts'

type Roll = 'smooth' | 'gravel' | 'powder' | 'splash'
/** Shina ovozi: qaysi halqa, qanchalik baland. Muz va po'lat deyarli jim. */
const ROLL: Record<SurfaceKey, [loop: Roll, gain: number]> = {
  asphalt: ['smooth', 0.42], soil: ['gravel', 0.75], sand: ['powder', 0.7], hardpan: ['gravel', 0.6], snow: ['powder', 0.7], ice: ['smooth', 0.16],
  mud: ['powder', 0.95], boards: ['smooth', 0.2], wet: ['splash', 0.42], steel: ['smooth', 0.26], salt: ['gravel', 0.36], brine: ['splash', 0.95], bank: ['gravel', 0.7],
}
/** Chok oralig'i, metr: g'ildirak ustidan o'tganda «duk» etadi (rasmdagi choklar bilan mos). */
const JOINTS: Partial<Record<SurfaceKey, [every: number, sound: 'plank' | 'plate']>> = { boards: [2.88, 'plank'], steel: [6, 'plate'] }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

interface EngineNode { rpm: number; load: boolean; source: AudioBufferSourceNode; gain: GainNode }

/** Kuzovning o'zida paydo bo'ladigan ovozlar: ularni oyna to'smaydi. */
const OWN = new Set<LoopName>(['drum', 'drips', 'knock', 'grit'])

/** Ob-havo halqalarining balandligi. inside — haydovchi salonda; speed — m/s. */
export function airLevels({ air, day }: Pick<Look, 'air' | 'day'>, inside: boolean, speed: number): Partial<Record<LoopName, number>> {
  const { rain, hail, wind, snow, dust, cover } = air
  const wet = clamp(rain, 0, 1.3)
  // Tez yurganda tomchi va qum old oynaga kuchliroq uriladi.
  const rush = clamp(Math.abs(speed) / 40)
  const gale = clamp(Math.max(wind - 0.6, 0) * 2.5) * clamp(Math.max(snow - 0.6, dust * 0.8, air.storm * 0.55))
  // Kuchli yomg'ir gumburlashga aylanadi, mayda yomg'irda faqat yakka tomchilar eshitiladi.
  const heavy = clamp((wet - 0.15) / 0.75, 0, 1.2)
  return {
    // Ko'chadagi shuvullash: salonda oyna ortida qoladi (filtr), shuning uchun u yerda pastroq.
    rain: (inside ? 0.3 : 0.36) * wet,
    pelt: (inside ? 0.26 : 0.4) * hail,
    drum: inside ? 0.5 * heavy * (0.8 + 0.35 * rush) : 0,
    drips: (inside ? 0.56 : 0.13) * Math.sqrt(clamp(wet)) * (1 - 0.35 * clamp(heavy)) * (0.75 + 0.5 * rush),
    knock: (inside ? 0.58 : 0.16) * hail,
    grit: (inside ? 0.17 : 0.14) * clamp(Math.max(dust, (snow - 0.8) * 0.9)) * (0.55 + 0.6 * rush),
    howl: (inside ? 0.5 : 0.34) * gale,
    gusts: 0.36 * clamp(Math.max(wind - 0.25, dust * 0.8, snow * 0.35)),
    // Chigirtkalar faqat tinch tunda, sekin yurganda eshitiladi.
    crickets: 0.12 * clamp(1 - day * 1.6) * clamp(1 - rain * 2 - snow * 2 - hail - dust - wind * 0.8 - cover * 0.3) * (1 - 0.7 * clamp(speed / 30)),
  }
}

/** Salon ichida va tashqarida eshitiladigan eng baland chastota, Hz. */
const MUFFLE = 1500
const OPEN = 20000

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
  private voice: Voice | null = null
  private throttle = 0
  /** Turbina bosimi, 0…1; undagi eng katta gaz va gaz qo'yilgandan beri o'tgan vaqt: qarsillash va klapan shundan. */
  private pressure = 0
  private push = 0
  private gear = 0
  private boost = 0
  /** Uzatma almashganda dvigatel bir lahza «uziladi». */
  private cut = 0
  private backfires = 0
  private rpm = 0
  /** Aylanish o'zgarmay turgan vaqtning ulushi, 0…1: uzoq bir tekis yurishda dvigatel fonga chekinadi. */
  private steady = 0
  private slowRpm = 0
  private air = 0
  private lastCoin = 0
  private coinTurn = 0
  private joints = [0, 0]
  private status: SimState['status'] = 'running'
  /** Yo'ldagi osmon: yomg'ir, shamol va tun ovozi shunga qarab o'zgaradi. Garajda null. */
  sky: Look | null = null

  /** Tozalagichlar bosqichi (view'dan): har yarim aylanishda rezina oynada suriladi. 0 — o'chiq. */
  wipers = 0
  private stroke = 0

  private outside!: BiquadFilterNode
  private inside = false

  constructor(private muted: boolean, private enginePart: number) {
    const open = () => this.unlock()
    // iOS qo'ng'iroqdan keyin ovozni to'xtatib qo'yadi: har bosishda tekshiriladi.
    for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) window.addEventListener(type, open, { capture: true, passive: true })
    document.addEventListener('visibilitychange', () => { if (this.ctx) void (document.hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}) })
  }

  /** Haydovchi salonda o'tiribdimi. */
  setInside(on: boolean): void {
    if (on === this.inside) return
    this.inside = on
    if (this.ctx) this.outside.frequency.setTargetAtTime(on ? MUFFLE : OPEN, this.ctx.currentTime, 0.08)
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
    // Tashqaridagi ovozlar shu filtrdan o'tadi: salon ichida oyna yopiq, motor bo'g'iq eshitiladi.
    this.outside = ctx.createBiquadFilter()
    this.outside.type = 'lowpass'
    this.outside.Q.value = 0.4
    this.outside.frequency.value = this.inside ? MUFFLE : OPEN
    this.outside.connect(this.master)
    this.engineBus.connect(this.outside)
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
    if (!this.loops.has(name)) this.loops.set(name, this.spin(this.buffers.get(name)!, OWN.has(name) ? this.master : this.outside))
  }

  /** far — tashqaridagi ovoz: salonda oyna ortidan bo'g'iq eshitiladi. */
  play(name: EffectName, gain = 1, rate = 1, delay = 0, far = false): void {
    const { ctx } = this
    if (!ctx || this.muted || gain < 0.01) return
    const ready = this.buffers.get(name)
    if (!ready) {
      // Endi yasalyapti: tez tayyor bo'lsa chalinadi, kechiksa chalinmaydi (kadrdan ortda qolgan ovoz yomonroq).
      const asked = ctx.currentTime
      void this.buffer(name).then(() => { if (ctx.currentTime - asked < 0.25) this.play(name, gain, rate, delay, far) })
      return
    }
    const source = ctx.createBufferSource()
    source.buffer = ready
    source.playbackRate.value = rate
    const g = ctx.createGain()
    g.gain.value = gain
    source.connect(g).connect(far ? this.outside : this.master)
    source.start(ctx.currentTime + delay)
  }

  /** Garajda tinglash: ikki marta gaz berib, keyin oxirigacha aylantiradi. Lahza (soniya) uchun gaz va aylanish ulushi; tugasa null. */
  static rev(t: number): { throttle: number; rev: number; boost: number } | null {
    const plan: [at: number, throttle: number, rev: number][] = [[0, 0, 0], [0.45, 1, 0.02], [0.75, 0, 0.5], [1.25, 0, 0.12], [1.35, 1, 0.12], [1.68, 0, 0.62], [2.25, 0, 0.14], [2.35, 1, 0.14], [3.5, 1, 0.98], [3.9, 0, 0.98], [5.2, 0, 0]]
    if (t > 5.4) return null
    let i = 0
    while (i < plan.length - 2 && t >= plan[i + 1][0]) i++
    const [a, b] = [plan[i], plan[i + 1]]
    const k = clamp((t - a[0]) / (b[0] - a[0]))
    return { throttle: a[1], rev: a[2] + (b[2] - a[2]) * k * (2 - k), boost: 0 }
  }

  /** Yo'lga chiqishdan oldin mashinaning o'z dvigateli yasaladi. */
  async car(key: CarKey, spec: CarSpec): Promise<void> {
    if (!this.ctx || this.engineKey === key) return
    this.engineKey = key
    this.voice = VOICES[key]
    this.pressure = this.push = this.gear = 0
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

  /** Momaqaldiroq: yaqin bo'lsa qarsillaydi, uzoqda gumburlaydi. */
  thunder(near: number, delay: number): void {
    this.play(near > 0.72 ? 'thunder' : 'rumble', (0.35 + 0.55 * near) * (this.inside ? 1.25 : 1), 0.88 + Math.random() * 0.24, delay, true)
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
    else if (e.kind === 'smooth') this.play('purge', 0.3, 1 + e.value * 0.07)
    else if (e.kind === 'trick') this.play('coins', 0.32, 1.06)
  }

  /** Yangi yurish: oldingi parvoz va halokat holati unutiladi. */
  reset(): void {
    this.air = 0
    this.throttle = this.pressure = this.push = this.gear = this.boost = this.cut = 0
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
    if (alive) this.breathe(s, dt)
    // Haqiqiy dvigatel bir joyda qotib turmaydi: aylanish sal suzadi.
    const float = 1 + 0.006 * Math.sin(now * 2.3) + 0.004 * Math.sin(now * 5.9 + 1)
    const steps = this.engine.filter((e) => e.load).map((e) => e.rpm)
    let i = 0
    while (i < steps.length - 2 && this.rpm > steps[i + 1]) i++
    const w = steps.length > 1 ? clamp((this.rpm - steps[i]) / (steps[i + 1] - steps[i])) : 0
    const loud = alive ? (0.5 + 0.5 * this.throttle) * (1 - 0.55 * this.steady) * (1 - 0.75 * this.cut) : 0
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
      // Ho'l yo'lda shina ostidan suv sachraydi.
      const soaked = this.sky ? clamp(this.sky.air.wet * Math.min(1, this.sky.air.rain * 3 + 0.35)) : 0
      if (soaked && name !== 'splash') level.splash = (surface.natural ? 0.16 : 0.34) * soaked * clamp(speed / 26) ** 1.2
      if (!surface.natural) level.scrub = slide * (name === 'splash' ? 0.12 : 0.34)
    }
    if (active) {
      level.wind = 0.5 * clamp(speed / 48) ** 2
      level.jet = 0.5 * s.boost
      if (alive && this.voice?.turbo) level.spool = this.voice.turbo.whistle * 0.2 * this.pressure ** 1.6 * this.enginePart
      const { sky } = this
      if (sky) Object.assign(level, airLevels(sky, this.inside, speed))
      this.wiped(this.wipers)
    }
    for (const [name, { source, gain }] of this.loops) {
      set(gain.gain, level[name] ?? 0, active ? 0.07 : 0.15)
      if (name === 'wind') set(source.playbackRate, 0.8 + Math.min(speed, 90) / 70, 0.2)
      else if (name === 'jet') set(source.playbackRate, 0.8 + 0.35 * s.boost + Math.min(speed, 90) / 300, 0.08)
      else if (name === 'spool') set(source.playbackRate, 0.45 + 0.95 * this.pressure, 0.06)
      else if (name === 'drips' || name === 'knock') set(source.playbackRate, 0.94 + 0.16 * clamp(speed / 40), 0.4)
      else if (name === 'howl') set(source.playbackRate, 0.86 + 0.3 * clamp(speed / 45), 0.6)
      else if (name === 'gusts') set(source.playbackRate, 0.85 + 0.35 * (this.sky?.air.wind ?? 0), 0.4)
      else if (name !== 'rain' && name !== 'pelt' && name !== 'drum' && name !== 'grit' && name !== 'crickets') set(source.playbackRate, 0.72 + Math.min(speed, 80) / 60, 0.1)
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

  private wiped(stage: number): void {
    const half = stage > 0 ? Math.floor(stage * 2) : -1
    if (half !== this.stroke && half >= 0 && stage > 0) this.play('wipe', this.inside ? 0.2 : 0.03, half % 2 ? 0.92 : 1.04)
    this.stroke = half
  }

  /** Dvigatel atrofidagi ovozlar: turbina, klapan, quvurdagi qarsillash, uzatma va nitro. */
  private breathe(s: SimState, dt: number): void {
    const v = this.voice
    if (!v) return
    const part = this.enginePart / 0.55 // sozlamadagi «dvigatel ovozi» bularga ham tegishli
    const high = clamp(this.rpm / 7000, 0, 1.2)
    if (v.turbo) {
      const want = s.throttle * clamp(high * 1.5 + s.boost * 0.4)
      this.pressure += (want - this.pressure) * Math.min(1, dt / (want > this.pressure ? v.turbo.lag : 0.16))
    }
    this.push = Math.max(this.push - dt * 1.4, s.throttle * high)
    const lifted = s.throttle < 0.15 && this.push > 0.42
    if (lifted) {
      if (v.turbo && this.pressure > 0.3) this.play(v.turbo.valve, clamp(this.pressure * v.turbo.whistle * 0.75) * part * 0.7, 0.88 + Math.random() * 0.24)
      if (Math.random() < v.pops * 1.3) this.crackle(1 + Math.round(v.pops * 4 * Math.random() * high), 0.3 * v.pops * part, 0.05)
      this.push = 0
    }
    // Uzatma yuqoriga o'tdi: kuchli mashinalarda qisqa zarba eshitiladi.
    if (s.gear > this.gear && this.gear > 0 && s.throttle > 0.5) {
      this.cut = 1
      if (v.turbo && this.pressure > 0.55) this.play(v.turbo.valve, 0.22 * v.turbo.whistle * part, 1.15)
      if (v.pops > 0.4) this.crackle(1, 0.34 * v.pops * part, 0.03)
    }
    this.gear = s.gear
    this.cut = Math.max(0, this.cut - dt / 0.11)
    if (s.boost > 0.15 && this.boost <= 0.15) this.play('ignite', 0.62, 0.92 + Math.random() * 0.16)
    if (s.boost < 0.15 && this.boost >= 0.15) this.play('purge', 0.4, 0.95 + Math.random() * 0.1)
    this.boost = s.boost
  }

  private crackle(count: number, gain: number, delay: number): void {
    for (let i = 0; i < count; i++) {
      this.backfires++
      this.play(`pop${Math.floor(Math.random() * 3)}` as EffectName, gain * (0.55 + 0.6 * Math.random()), 0.85 + Math.random() * 0.35, delay)
      delay += 0.05 + Math.random() * 0.12
    }
  }

  /** Sinov uchun: tayyorlik va haqiqiy balandliklar. */
  get debug() {
    return { state: this.ctx?.state ?? 'yopiq', threaded: this.maker?.threaded ?? false, ctx: this.ctx, master: this.master as GainNode | undefined, engines: this.engine.length, pressure: +this.pressure.toFixed(2), backfires: this.backfires, engine: this.engine.reduce((m, e) => Math.max(m, e.gain.gain.value), 0), loops: Object.fromEntries([...this.loops].map(([k, l]) => [k, +l.gain.gain.value.toFixed(3)])) }
  }
}
