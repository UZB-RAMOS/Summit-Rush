import type { CarKey } from '@sr/content'
import choqqi from '../assets/music/choqqi.mp3'
import galaba from '../assets/music/galaba.mp3'
import marra from '../assets/music/marra.mp3'
import neon from '../assets/music/neon.mp3'
import quyosh from '../assets/music/quyosh.mp3'
import tungi from '../assets/music/tungi.mp3'
import { store } from '../store.ts'

/** Kuylar o'yin uchun noldan yozilgan (tools/music). `loop` — bitta aylanish, soniya: fayl undan sal uzun, cheti eshitilmaydi. */
const TRACKS = {
  choqqi: { url: choqqi, loop: 50 }, tungi: { url: tungi, loop: 1996981 / 44100 }, quyosh: { url: quyosh, loop: 2116800 / 44100 }, marra: { url: marra, loop: 1984500 / 44100 }, neon: { url: neon, loop: 1924364 / 44100 }, galaba: { url: galaba, loop: 2016000 / 44100 },
}
type Track = keyof typeof TRACKS
/** Boshlanish menyusidagi kuy. */
export const OPENING: Track = 'choqqi'
/**
 * Har mashinaga o'ziga mos kuy: og'ir yo'ltanlamaslarga katta nog'orali orkestr, poyga va sport mashinalariga tez poyga kuyi,
 * hashamatlilarga tantanali kuy, tungi shaharda yuradigan sedanlarga sokin neon, oilaviy mashinalarga iliq pianino. Ro'yxatda yo'g'i — super va giperkar: tungi sintezator.
 */
const SUITS: Partial<Record<Track, CarKey[]>> = {
  choqqi: ['offroad', 'cruiser', 'escalade', 'karvon', 'monolit'],
  marra: ['camaro', 'supra', 'm8', 'sado', 'vetta', 'trassa'],
  galaba: ['regent', 'palladio', 'serenat'],
  neon: ['malibu', 'gentra', 'solenne', 'sedan'],
  quyosh: ['cityCoupe', 'nexia', 'cobalt'],
}
export const tuneOf = (key: CarKey): Track => (Object.keys(SUITS) as Track[]).find((t) => SUITS[t]!.includes(key)) ?? 'tungi'
/** Fayl boshidagi zaxira va aylanish boshlanadigan joy, soniya. */
const LEAD = 0.2
const FROM = 0.12
/** Bir kuydan ikkinchisiga o'tish, soniya. */
const FADE = 1.4

const saved = Number(store.get('music') ?? '')

/**
 * Menyu va garaj muzikasi; yo'lda jim turadi. Brauzer ovozni birinchi bosishdan keyingina ochadi, shungacha kuy tayyor bo'lib kutadi.
 * O'yindan alohida: boshlanish menyusi o'yin yuklanmasdan ochiladi.
 */
class Music {
  /** Sozlamadagi balandlik, 0…1. */
  part = store.get('music') !== null && saved >= 0 && saved <= 1 ? saved : 0.6
  private ctx: AudioContext | null = null
  private bus!: GainNode
  private meter!: AnalyserNode
  private readonly bins = new Uint8Array(256)
  private wish: Track | null = null
  private waiting = 0
  private muted = store.get('sound') === 'off'
  private quiet = 1
  private now: { track: Track; source: AudioBufferSourceNode; gain: GainNode } | null = null
  private loading: Track | null = null
  private readonly ready = new Map<Track, AudioBuffer>()
  private slow = 0
  private hit = 0

  /** Shu kuy chalinadi; null — jim. Har kadrda chaqirsa ham bo'ladi. Mashinalar tez almashtirilganda kuy har birida boshlanib-uzilmaydi. */
  go(track: Track | null): void {
    if (track === this.wish) return
    this.wish = track
    clearTimeout(this.waiting)
    if (track && this.now) this.waiting = window.setTimeout(() => this.sync(), 500)
    else this.sync()
  }

  mute(on: boolean): void {
    this.muted = on
    this.sync()
  }

  setPart(part: number): void {
    this.part = part
    if (this.ctx) this.bus.gain.setTargetAtTime(this.loud, this.ctx.currentTime, 0.05)
    this.sync()
  }

  /** Garajda dvigatel tinglanayotganda kuy pasayadi. */
  duck(on: boolean): void {
    const quiet = on ? 0.22 : 1
    if (quiet === this.quiet) return
    this.quiet = quiet
    if (this.ctx) this.bus.gain.setTargetAtTime(this.loud, this.ctx.currentTime, 0.25)
  }

  /** Kuy zarbi, 0…1: menyudagi chiroqlar shunga qarab yonadi. Kadrda bir marta so'raladi. */
  beat(dt: number): number {
    let bass = 0
    if (this.now && this.ctx?.state === 'running') {
      this.meter.getByteFrequencyData(this.bins)
      for (let i = 1; i < 5; i++) bass += this.bins[i] / 1020
    }
    if (bass - this.slow > 0.06) this.hit = Math.min(1, this.hit + (bass - this.slow) * 2.2)
    this.slow += (bass - this.slow) * Math.min(1, dt * 2.5)
    return (this.hit *= Math.exp(-dt * 6))
  }

  /** Hozir chalinayotgan kuy; jim bo'lsa null. */
  get playing(): Track | null {
    return this.now && this.ctx?.state === 'running' ? this.now.track : null
  }

  private get loud(): number {
    return this.part ** 1.6 * 0.8 * this.quiet
  }

  private open(): AudioContext {
    if (this.ctx) return this.ctx
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'playback' }))
    this.bus = ctx.createGain()
    this.bus.gain.value = this.loud
    this.meter = ctx.createAnalyser()
    this.meter.fftSize = 512
    this.meter.smoothingTimeConstant = 0.5
    this.meter.connect(this.bus).connect(ctx.destination)
    const wake = () => { if (ctx.state !== 'running' && !document.hidden && this.now) void ctx.resume().catch(() => {}) }
    for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) window.addEventListener(type, wake, { capture: true, passive: true })
    document.addEventListener('visibilitychange', () => { if (document.hidden) void ctx.suspend().catch(() => {}); else wake() })
    return ctx
  }

  private sync(): void {
    const want = !this.muted && this.part > 0 ? this.wish : null
    if (this.now && this.now.track !== want) {
      const { source, gain } = this.now
      const { currentTime } = this.ctx!
      gain.gain.cancelScheduledValues(currentTime)
      gain.gain.setTargetAtTime(0, currentTime, FADE / 4)
      source.stop(currentTime + FADE * 1.5)
      this.now = null
    }
    if (!want || this.now || typeof AudioContext === 'undefined') return
    const buffer = this.ready.get(want)
    if (buffer) return this.start(want, buffer)
    if (this.loading === want) return
    this.loading = want
    void this.load(want).then(() => { if (this.loading === want) this.loading = null; this.sync() }, () => { if (this.loading === want) this.loading = null })
  }

  private async load(track: Track): Promise<void> {
    const file = await fetch(TRACKS[track].url)
    if (!file.ok) throw new Error(`muzika: ${file.status}`)
    const buffer = await this.open().decodeAudioData(await file.arrayBuffer())
    // Ochilgan kuy xotirada ~17 MB: faqat oxirgi ikkitasi saqlanadi.
    if (this.ready.size > 1) this.ready.delete([...this.ready.keys()].find((k) => k !== this.now?.track)!)
    this.ready.set(track, buffer)
  }

  private start(track: Track, buffer: AudioBuffer): void {
    const ctx = this.open()
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = FROM
    source.loopEnd = FROM + TRACKS[track].loop
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + (this.slow > 0.05 ? FADE : 0.15))
    source.connect(gain).connect(this.meter)
    source.start(0, LEAD)
    this.now = { track, source, gain }
    if (ctx.state !== 'running' && !document.hidden) void ctx.resume().catch(() => {})
  }
}
export const music = new Music()
