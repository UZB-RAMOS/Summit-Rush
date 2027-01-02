import { FACTORY, SURFACES, type CarKey, type CarSpec, type Slot, type Style } from '@sr/content'
import { deckLine, DT, LANES, type RocketSpot, type SimEvent, type SimState, type Track } from '@sr/sim'
import * as THREE from 'three'
import { ContactShadow } from './car/contact.ts'
import { StripLights } from './car/strips.ts'
import { loadModel, modelOf } from './car/model.ts'
import { buildKey, createCar, INSIDE, type CarModel } from './carModel.ts'
import { Dust } from './dust.ts'
import { Flame } from './flame.ts'
import { Cockpit } from './car/cockpit.ts'
import type { GhostCar } from './ghostCar.ts'
import { heading } from './heading.ts'
import { Items } from './items.ts'
import { Rocketry, type Mark, type Shot } from './rocketry.ts'
import { NeonPool } from './neon.ts'
import { studioEnvironment } from './studio.ts'
import type { RivalCar } from './online/rivalCar.ts'
import { Party } from './party.ts'
import type { Stage } from './tape.ts'
import { Post } from './post.ts'
import { groundHeight, Terrain } from './terrain.ts'
import { SkyDome } from './world/backdrop.ts'
import { Climate, SLOW, type AirState, type Look } from './world/climate.ts'
import { EDGE, ROAD, type Tier } from './world/ground.ts'
import { SKIN } from './world/skin.ts'
import { THEMES, type Mood, type Theme, type Wish } from './world/theme.ts'
import { Splashes, WeatherField, type Falling } from './world/weather.ts'
import { Patter } from './world/patter.ts'
import { styleOf } from './world/styles.ts'
import { Beams } from './beams.ts'
import type { Crash } from './crash.ts'
import { HALLS, hallOf, INDOOR, neonTint, Room, type Hall } from './room.ts'
import { chipName, Meter } from './power.ts'
import { prepareWreck, rehearseWreck, wreckCar, wreckSamples, type Ruin } from './wreck.ts'

export type Quality = 'low' | 'medium' | 'high'
/** Yer bag'rlagan tuman quyuqligi («Qiyin»). */
const LOW_MIST: Partial<Record<Track['map'], number>> = { botqoq: 0.75, qor: 0.4, neft: 0.4, shahar: 0.3, vodiy: 0.12, samarqand: 0.12 }
/** Kunduzgi jaziramada uzoqdagi yo'l titraydi: ekranga nisbatan. */
const HEAT: Partial<Record<Track['map'], number>> = { qum: 0.0034, tuz: 0.002 }
/** Zim-ziyo xaritalarda tunda oy yorug'i shuncha barobar kuchli: daraxt va dala shakli ko'rinib turadi. */
const MOON: Partial<Record<Track['map'], number>> = { botqoq: 1.9, neft: 1.5, shahar: 1.15 }
const TIER: Record<Quality, Tier> = { low: 0, medium: 1, high: 2 }
/** phoneRatio — telefondagi rasm tiniqligi (ekran kichik, piksel zich, shuning uchun son kattaroq). */
export const QUALITY: Record<Quality, { label: string; pixelRatio: number; phoneRatio: number; shadow: number; /** Yo'lda soya maydonining yarim eni, metr. */ reach: number; reflection: number; weather: number; /** Osmon aksi eng kamida shuncha soniyada yangilanadi. */ sky: number }> = {
  low: { label: 'Yengil', pixelRatio: 0.8, phoneRatio: 1.15, shadow: 0, reach: 7, reflection: 0, weather: 0.25, sky: 1 },
  medium: { label: 'Oʻrtacha', pixelRatio: 1.25, phoneRatio: 1.75, shadow: 1024, reach: 14, reflection: 0.3, weather: 0.6, sky: 0.5 },
  high: { label: 'Qiyin', pixelRatio: 2, phoneRatio: 2.25, shadow: 4096, reach: 42, reflection: 0.75, weather: 1, sky: 0.16 },
}

/** Bitta fizika qadamidagi ko'rinadigan holat nusxasi (silliqlash uchun). */
export interface Pose { v: Float64Array }
/** Kuzov va ikki g'ildirak (x, y, burchak), keyin yonga siljish, rul va yonga burilish: har uchinchisi — burchak. */
export const POSE_SIZE = 12
export const createPose = (): Pose => ({ v: new Float64Array(POSE_SIZE) })
export function capture(pose: Pose, s: SimState): void {
  pose.v.set([s.chassis.x, s.chassis.y, s.chassis.angle, s.front.x, s.front.y, s.front.angle, s.rear.x, s.rear.y, s.rear.angle, s.z, s.steer, s.yaw])
}
const TAU = Math.PI * 2
/** Osma har metr siqilganda g'ildiraklar orasi shuncha ulushga torayadi. */
const TUCK = 1.4
/** Garajdan chiqqan mashina shuncha metr nariga ketadi; kirib kelish va chiqib ketish vaqti, soniya. */
const AWAY = 8.5
const IN_S = 0.85
const OUT_S = 1.1
/** Supa mashinani darvozaga yarim aylana burishga ketadigan vaqt, soniya. */
const ALIGN_S = 0.6
/** Garajda hech narsaga tegilmasa, supa shuncha soniyadan keyin o'zi aylana boshlaydi va bir aylanishni shuncha soniyada bosib o'tadi. */
const REST_S = 2.5
const LAP_S = 40
const isAngle = (i: number) => i % 3 === 2
const { clamp, lerp, smoothstep } = THREE.MathUtils

/** Mashina tagidagi soyaning kuchi. */
const SHADE = 0.86
/** Chiroq ustunlari va yon panellar oralig'i, metr. */
const GANTRY = 26
export const INTRO_S = 5.6
const SPLINTER = new THREE.Color(0xb98a52)
const TARMAC = new THREE.Color(0x3a3c3f)
/** Ho'l yo'ldan ko'tarilgan suv va qor changi. */
const SPRAY = new THREE.Color(0xa9b8c6)
const POWDER = new THREE.Color(0xe6eefb)
const TINT = new THREE.Color()
const STUDIO_KEY = new THREE.Vector3(-4, 26, 7)
const NO_MOOD: Mood = { hour: null, air: null }
/** Xotirada turadigan tayyor mashinalar soni. */
const KEEP = 4

/** Garajda mashina qaysi tomoni bilan burilib turadi: tanlangan qism ko'rinsin. */
const POSE: Partial<Record<Slot, number>> = {
  spoiler: 2.45, rear: 2.6, exhaust: 2.45, plate: 2.75, smoke: 2.1, lamps: -0.62, front: -0.6, hood: -0.42, skirts: 0.2, arches: 0.25,
  wheels: 0.3, rim: 0.3, caliper: 0.3, size: 0.3, tyre: 0.3, stance: 0.05, stripe: 0.12, ink: 0.12, roof: 0.2,
}

/** Yo'l kamerasi: 'seat' — haydovchi ko'zidan, salon ichidan; 'solid' — mashinaning orqa-yonidan, yo'l oldinga cho'ziladi; 'side' — yondan. */
export type Lens = 'seat' | 'solid' | 'side'
/** Rul oxirigacha burilganda old g'ildirak shuncha buriladi, rad. */
const WHEEL_TURN = 0.42
/** 3D kamera mashina ortida, yo'l ustida yuradi: necha radian orqaga burilgan, balandligi (masofaga nisbatan), ko'rish burchagi. */
const SOLID = { yaw: 1.3, high: 0.3, fov: 46 }

/** Erkin kamera: mashina atrofida burchaklar (rad) va masofa. */
export interface Orbit { yaw: number; pitch: number; dist: number }
const ORBIT = { yaw: 1.25, low: -0.02, high: 1.05, near: 3.6, far: 24 }

/** Garajda mashina uchun bo'sh joy, ekran ulushida. */
export interface Frame { x: number; y: number; w: number; h: number }

/** Garajda kamera turadigan joylar: odatdagi, yondan, orqadan, tepadan. */
const STANDS: [number, number, number][] = [[2.3, 0.75, 5.8], [0, 0.56, 6.2], [-4, 1.18, 4.95], [3.9, 3.5, 5.2]]

export class View {
  readonly renderer: THREE.WebGLRenderer
  /** Sinov va suratlar uchun: berilsa, kamera shu joyda turadi (mashinaga nisbatan). */
  debugCamera: { from: [number, number, number]; to: [number, number, number]; fov?: number } | null = null
  private readonly scene = new THREE.Scene()
  private readonly mirrorScene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 700)
  private readonly key = new THREE.DirectionalLight()
  private readonly hemi = new THREE.HemisphereLight()
  private readonly fog = new THREE.Fog(0)
  private readonly dome: SkyDome
  private studio: THREE.Texture | null = null
  private theme: Theme | null = null
  /** Yo'ldagi osmon va ob-havo; garajda xaritaning o'z manzarasi qotib turadi. */
  private climate!: Climate
  private look0!: Look
  /** Har xaritada o'tgan vaqt: yangi yurish avvalgisi tugagan soat va ob-havodan davom etadi. */
  private readonly seasons = new Map<string, number>()
  private skyAt = 0
  private readonly soil = new THREE.Color()
  private mist: THREE.Color | null = null
  private weather: WeatherField[] = []
  private splashes: Splashes | null = null
  private readonly beams = new Beams()
  /** Momaqaldiroq: yaqinligi 0…1, necha soniyadan keyin eshitiladi. */
  onThunder: ((near: number, delay: number) => void) | null = null
  private dusts: THREE.Color[] = []
  private readonly air = new THREE.Color(1, 1, 1)
  private readonly contact = new ContactShadow()
  private readonly dust = new Dust()
  private readonly flame = new Flame()
  /** Ko'prik ustida kamera pastlab, tagidagi bo'shliqni ko'rsatadi: 0…1. */
  private under = 0
  private sink = 0
  private readonly lights = new StripLights()
  private car: CarModel
  private spec: CarSpec
  private model0: CarKey
  /** Harakat kamaytirilgan bo'lsa ekran silkinmaydi. */
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches
  private readonly models = new Map<string, CarModel>()
  private coming: Promise<unknown> | null = null
  private asked = 0
  private readonly pool = new NeonPool()
  readonly party = new Party()
  private readonly hue = new THREE.Color()
  private readonly puff = new THREE.Color()
  private showing: Slot | null = null
  /** Garajdagi aylanma supa: hozirgi va so'ralgan burchak, rad. */
  private turn = 0
  private wantedTurn = 0
  /** Mashinaning yo'ldagi yonlama joyi va burilishi (heading.ts). */
  private readonly table = new THREE.Matrix4()
  private side = 0
  /** Alanga va fara nuri: mashina bilan birga suriladi va buriladi. */
  private readonly rider = new THREE.Group()
  private readonly items: Items
  private frame: Frame = { x: 0, y: 0, w: 1, h: 1 }
  private readonly target: THREE.WebGLRenderTarget
  private readonly mirror = new THREE.Matrix4()
  private terrain: Terrain
  /** Garaj binosi (hallOf). Yo'lda null. */
  private hall: Hall | null = null
  private readonly rooms = new Map<Hall, Room>()
  /** Garajda turganda ko'rilgan binolarning olami saqlanadi: mashina almashganda qayta qurilmaydi. */
  private readonly worlds = new Map<Hall, Terrain>()
  /** Garajga kirib kelish yoki undan chiqib ketish: s — o'tgan vaqt, shift — joyidan siljishi (o'ngga), metr. */
  private trip: { out: boolean; s: number } | null = null
  private shift = 0
  /** Supa o'zi aylanishidan oldingi sukut, soniya. */
  private rest = 0
  /** Supaning mashinaga nisbatan burchagi: mashina almashganda supa sakrab ketmaydi. */
  private slew = 0
  /** Parda yopiq turganda kirib kelish boshlanmaydi. */
  held = false
  private quality: Quality
  /** Kadrlar soni yetmasa rasm shu ulushga xiralashadi (power.ts). */
  private scale = 1
  /** O'lcham o'zgardi. Yangisi kadr chizilishidan oldin qo'yiladi: avvalroq qo'yilsa, rasm tozalanib, bir lahza qora ekran chiqadi. */
  private stale = false
  private readonly now = new Float64Array(POSE_SIZE)
  private readonly look = { x: 0, y: 1, z: 0, ahead: 4, dist: 17 }
  private seen: Lens = 'solid'
  /** Salon: qaysi mashina uchun yig'ilgan. */
  private cabin: { car: CarModel; cockpit: Cockpit } | null = null
  private readonly nod = { angle: 0, x: 0, y: 0, speed: 0 }
  private readonly tall = new THREE.Vector3(0, 1, 0)
  /** 3D kamera yerga kirib ketmasligi uchun ko'tarilishi, silliqlangan. */
  private hoist = 0
  private readonly eye = new THREE.Vector3()
  private readonly aim = new THREE.Vector3()
  private readonly ro: ResizeObserver
  private track: Track
  private clock = 0
  private mood: Mood = { hour: null, air: null }
  /** O'yinchining sozlamadagi tanlovi; foto rejimidagi tanlov undan ustun. */
  private wish: Wish = { air: 'own', hour: 'turn' }
  private ghost: GhostCar | null = null
  private rivals: { car: RivalCar; contact: ContactShadow }[] = []
  /** Takror va foto rejimi: berilsa, kamera mashina atrofida shu joyda turadi. */
  orbit: Orbit | null = null

  /** touch: ekranda pedallar bor, shuning uchun mashina ulardan yuqoriroqda turadi. grade: videokarta nomiga qarab grafika darajasi. */
  constructor(private readonly canvas: HTMLCanvasElement, track: Track, key: CarKey, spec: CarSpec, private readonly touch: boolean, garage: boolean, grade: (gpu: string) => Quality, style: Style = FACTORY) {
    this.track = track
    this.spec = spec
    this.model0 = key
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' })
    this.quality = grade(chipName(this.renderer.getContext()))
    this.meter = touch ? null : new Meter(this.renderer.getContext() as WebGL2RenderingContext)
    // Neutral xarita qizil bo'yoqni to'q sariqqa burib yubormaydi.
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.type = THREE.PCFShadowMap

    this.scene.background = new THREE.Color(0x030304)
    this.scene.fog = this.fog
    this.dome = new SkyDome(this.renderer)
    this.scene.add(this.hemi, this.key, this.key.target, this.dust.points, this.rider)
    this.rider.add(this.flame.group, this.beams.mesh)
    this.rider.matrixAutoUpdate = false
    this.mirrorScene.add(new THREE.HemisphereLight(0x0c0a09, 0x9fb0c4, 0.5))
    this.mirrorScene.matrixWorldAutoUpdate = false
    this.key.shadow.normalBias = 0.025

    this.car = this.model(key, style)
    this.scene.add(this.car.root)
    this.items = new Items(track)
    this.scene.add(this.items.group)
    this.scene.add(this.contact.mesh, this.pool.mesh, this.party.group)
    // Kichraytirilgan nusxalari bilan: poldagi aks donador emas, silliq xiralashadi.
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })

    this.camera.layers.enable(INSIDE)
    this.terrain = this.build(track, garage ? hallOf(key) : null)
    this.ro = new ResizeObserver(() => { this.stale = true })
    this.ro.observe(canvas)
    this.resize()
  }

  /** Trassa va uning ko'rinishi: xaritaning o'z osmoni, yorug'ligi va ob-havosi. Yopiq binolarda (neon salon, angar) ularning o'rnida studiya. */
  private build(track: Track, hall: Hall | null): Terrain {
    this.hall = hall
    const theme = hall && hall !== 'tog' ? null : THEMES[track.map]
    this.theme = theme
    const { scene, mirrorScene, key, hemi, fog } = this
    if (theme) this.climate = new Climate(track.map)
    else {
      this.studio ??= studioEnvironment(this.renderer)
      scene.environment = mirrorScene.environment = this.studio
      scene.environmentIntensity = mirrorScene.environmentIntensity = 0.95
      fog.color.set(0x030304)
      ;[fog.near, fog.far] = [26, 88]
      key.color.set(0xf3f6ff)
      key.intensity = 1.5
      hemi.color.set(0xb4b6ba)
      hemi.groundColor.set(0x3a3b3e)
      hemi.intensity = 0.7
      this.lights.setSky(0x050506, 0x1a1c1f, 0x4a4d52, 1)
      this.items.light(1)
      this.air.setScalar(1)
      this.dust.setLight(this.air)
      SKIN.wet.value = SKIN.white.value = SKIN.pool.value = SKIN.night.value = 0
    }
    const t = (hall && this.worlds.get(hall)) || new Terrain(track, this.lights, theme, TIER[this.quality], !hall && this.seen !== 'side', !hall && this.seen !== 'side' && this.quality !== 'low', this.touch ? 1.5 : 1, hall || this.quality === 'low' ? null : styleOf(track.map))
    t.uniforms.carReflection.value = this.target.texture
    if (hall) this.worlds.set(hall, t)
    this.dusts = t.looks.map((l) => new THREE.Color(l.dust))
    scene.add(t.group)
    this.setWeather()
    this.furnish(track, t)
    if (theme) {
      this.soil.set(theme.verge[0]).lerp(TARMAC, 0.65)
      const mist = hall || this.quality === 'low' ? null : styleOf(track.map)?.mist
      this.mist = mist ? new THREE.Color(...mist) : null
      this.dome.prime(this.climate, this.soil, !!styleOf(track.map), track.map === 'shahar' ? 0 : 0.85)
      this.skyAt = this.season
      this.paintSky(this.weatherAt(hall ? 0 : this.season), t, 0)
    }
    return t
  }

  /** Shu xaritada oldingi yurishlarda o'tgan vaqt, soniya. */
  private get season(): number { return this.seasons.get(this.track.map) ?? 0 }
  /** Yurish tugadi: osmon shu soatdan davom etadi. */
  pass(map: string, seconds: number): void { this.seasons.set(map, (this.seasons.get(map) ?? 0) + seconds) }
  /** Hozirgi soat (0…24) va ob-havo: yo'ldagi belgi uchun. */
  get sky(): Look { return this.look0 }

  /** Osmon, yorug'lik, tuman va ho'l yerni shu lahzaga qo'yadi. dt = 0 — darrov, asta emas. */
  private paintSky(o: Look, terrain: Terrain, dt: number): void {
    this.look0 = o
    const { scene, mirrorScene, key, hemi, fog, air } = this
    fog.color.copy(o.horizon)
    // Ochiq havoda uzoq ham tiniq: tuman faqat eng narida boshlanadi. Yog'in va chang bo'lsa, o'z holicha.
    const clean = this.hall ? 0 : (this.quality === 'high' ? 1 : this.quality === 'medium' ? 0.45 : 0) * (1 - o.murk)
    // Uzoqdagi daraxt va uylar orqadagi yashil tog' etagiga singib ketadi, oq dog' bo'lib qolmaydi.
    if (this.mist) fog.color.multiply(TINT.setRGB(1, 1, 1).lerp(this.mist, 1 - Math.max(o.air.fog, o.air.rain * 0.5, o.air.snow)))
    fog.near = o.near * (1 + 1.1 * clean)
    fog.far = o.far * (1 + 0.25 * clean)
    key.color.copy(o.key)
    // «Qiyin»da quyosh kuchliroq, osmon nuri kamroq: yorug' va soya farqi chuqur.
    const deep = this.quality === 'high' && !this.hall
    const moon = this.hall || this.quality === 'low' ? 1 : 1 + ((MOON[this.track.map] ?? 1) - 1) * (1 - o.day)
    key.intensity = o.power * moon * (deep ? 1.5 : 1)
    hemi.color.copy(o.hemiSky)
    hemi.groundColor.copy(o.hemiGround)
    hemi.intensity = o.hemi * moon * (deep ? 1.35 - 0.6 * o.day : 1) + o.flash * 2.4
    scene.environment = mirrorScene.environment = this.dome.take(o, dt ? QUALITY[this.quality].sky : 0, dt)
    scene.environmentIntensity = mirrorScene.environmentIntensity = o.env * (1 + o.flash)
    this.lights.setSky(o.top, o.horizon, this.soil, 1.9 - 1.2 * o.day)
    this.items.light(o.day)
    // Chang va sachratqi o'zi nur sochmaydi: tunda atrof qanday yorug' bo'lsa, u ham shunday.
    air.copy(hemi.color).multiplyScalar(hemi.intensity).add(TINT.copy(key.color).multiplyScalar(key.intensity * 0.3))
    for (const c of ['r', 'g', 'b'] as const) air[c] = Math.min(1, air[c])
    this.dust.setLight(air)
    SKIN.wet.value = o.air.wet
    SKIN.white.value = o.air.white
    SKIN.pool.value = o.air.pool * (1 - o.air.white)
    SKIN.night.value = 1 - o.day
    SKIN.wetTime.value += dt
    SKIN.wind.value = this.still ? 0 : 0.1 + 0.9 * o.air.wind
    SKIN.windTime.value += dt * (0.7 + 0.9 * o.air.wind)
    // Bo'ronda qor, qum bo'ronida chang yer ustidan sudralib o'tadi.
    const [blow, sweep] = [clamp((o.air.snow - 0.75) * 2, 0, 1) * o.air.wind, clamp(o.air.dust * 1.3 - 0.25, 0, 1) * o.air.wind]
    SKIN.drift.value = Math.max(blow, sweep * 0.8)
    TINT.setHex(blow > sweep ? 0xe6edf7 : this.sand).toArray(SKIN.driftColor.value)
    terrain.apply(o, dt)
  }

  /** Zarralarning quyuqligi: gulchang va qo'ng'izlar faqat tinch havoda. */
  private density(kind: Falling, { air: a, day }: Look): number {
    if (kind === 'sand') return a.dust
    if (kind === 'pollen' || kind === 'petals' || kind === 'fireflies') {
      const calm = Math.max(0, 1 - a.rain * 0.5 - a.snow - a.hail - a.dust - a.fog * 0.4)
      return calm * (kind === 'petals' ? 0.55 + 0.45 * a.wind : kind === 'pollen' ? day * (1 - a.cover) : 1 - day)
    }
    return a[kind as keyof AirState]
  }

  /** Garaj binosini mashina ustiga qo'yadi, yo'lda olib tashlaydi. */
  private furnish(track: Track, t: Terrain): void {
    for (const room of this.rooms.values()) this.scene.remove(room.group)
    const { hall } = this
    if (!hall) return
    const x = track.startX
    t.shelter = hall === 'tog' ? [x + INDOOR.x0, x + INDOOR.x1, INDOOR.z0, INDOOR.z1] : null
    t.group.visible = hall === 'tog'
    const room = this.room(hall)
    room.mirror.resolution.value = t.uniforms.resolution.value
    room.place(x, track.heightAt(x))
    room.open(0)
    room.tint(neonTint(this.car.tone, this.car.trims))
    this.scene.add(room.group)
  }

  private room(hall: Hall): Room {
    let room = this.rooms.get(hall)
    if (!room) this.rooms.set(hall, (room = new Room(hall, { carReflection: { value: this.target.texture }, resolution: { value: new THREE.Vector2(1, 1) }, mirrorOn: { value: 0 } }, this.fancy ? 1024 : 512)))
    return room
  }

  /** Mashina garajga orqasi bilan kirib keladi. Harakat kamaytirilgan bo'lsa darrov joyida turadi. */
  arrive(): void {
    this.slew += this.turn
    this.turn = this.wantedTurn = this.rest = 0
    this.trip = this.still || !this.hall ? null : { out: false, s: 0 }
    this.shift = this.trip ? AWAY : 0
  }

  /** Mashina garajdan yo'lga chiqadi. Parda yopilguncha necha soniya kutish kerakligini qaytaradi. */
  leave(): number {
    if (this.still || !this.hall) return 0
    this.pose(null)
    // Avval supa mashinani darvozaga to'g'rilaydi.
    const wait = (Math.abs(this.wantedTurn - this.turn) / Math.PI) * ALIGN_S
    this.trip = { out: true, s: -wait }
    return wait + OUT_S * 0.72
  }

  get leaving(): boolean { return !!this.trip?.out }
  /** Hech narsa yuklanmayapti va mashina joyida: kadrlar soni qurilma kuchini bildiradi. */
  get settled(): boolean { return !this.trip && !this.coming }

  /** Kirib-chiqishning bir qadami: joyidan siljish, kuzovning og'ishi va tormoz chirog'i. */
  private roll(dt: number): { lean: number; braking: boolean } {
    const { trip } = this
    if (!trip || this.held) return { lean: 0, braking: false }
    trip.s += dt
    if (trip.out) {
      const k = Math.min(1.4, Math.max(0, trip.s - 0.12) / (OUT_S - 0.12))
      this.shift = AWAY * k * k
      if (this.hall) this.rooms.get(this.hall)?.open(smoothstep(trip.s, 0, 0.3))
      return { lean: 0.035 * smoothstep(trip.s, 0, 0.16), braking: trip.s < 0.1 }
    }
    const k = Math.min(1, trip.s / IN_S)
    this.shift = AWAY * (1 - k) ** 3
    if (k === 1) this.trip = null
    // Orqaga yurib to'xtaydi: tormozda dumi cho'kadi.
    return { lean: 0.03 * smoothstep(k, 0.25, 0.6) * (1 - smoothstep(k, 0.7, 1)), braking: k > 0.35 && k < 1 }
  }

  private patter: Patter | null = null
  /** Oyna tozalagichlar bosqichi: ovozi shundan. */
  get wiping(): number { return this.car.wipers.stage }
  private sand = 0xffffff
  private readonly rush = new THREE.Vector3()
  private setWeather(): void {
    for (const w of [...this.weather, ...(this.splashes ? [this.splashes] : []), ...(this.patter ? [this.patter] : [])]) { this.scene.remove(w.object); w.dispose() }
    this.weather = []
    this.splashes = this.patter = null
    const { theme } = this
    if (!theme) return
    const { weather: part } = QUALITY[this.quality]
    const dust = (this.sand = new THREE.Color(theme.verge[1]).lerp(new THREE.Color(0xffffff), 0.35).getHex())
    const kinds: Falling[] = ['rain', 'snow', 'hail', 'sand', 'leaves', ...(theme.life ? [theme.life] : [])]
    // «Qiyin»da yomg'ir va qor ikki barobar quyuq.
    const rich = this.quality === 'high' ? 2 : 1
    this.weather = kinds.map((k) => new WeatherField(k, part * (k === 'rain' || k === 'snow' ? rich : 1), k === 'sand' ? dust : undefined))
    this.splashes = new Splashes(part * rich)
    this.patter = new Patter(part * rich)
    for (const w of this.weather) if (this.hall) w.shelter(INDOOR.eaves)
    this.scene.add(...this.weather.map((w) => w.object), this.splashes.object, this.patter.object)
  }

  /** Shu soniyadagi osmon: garajda xaritaning o'z manzarasi, yo'lda tanlangan ob-havo. */
  private weatherAt(t: number): Look {
    const { mood, wish } = this
    if (this.hall) return this.climate.at(t, NO_MOOD, this.still)
    const { air, hour } = wish
    const o = this.climate.at(t, { hour: mood.hour ?? (hour === 'turn' ? null : hour), air: mood.air ?? (air === 'own' || air === 'turn' ? null : air) }, this.still, air === 'turn' ? SLOW : 0)
    // Quyosh yon kameraning qarshisiga qo'yilgan. Yo'l bo'ylab qaralganda u ham shu tomonga o'tadi, ufqqa yaqinroq turadi: haydovchi nurga qarab yuradi.
    if (this.seen !== 'side') o.sunDir.set(-o.sunDir.z, o.sunDir.y > 0 ? o.sunDir.y * 0.3 + 0.09 + 0.13 * (1 - o.day) : o.sunDir.y, o.sunDir.x * 0.45).normalize()
    return o
  }

  setWish(wish: Wish): void {
    this.wish = wish
    this.skyAt = -1e3
  }

  /** Foto rejimi: boshqa soat yoki ob-havo. */
  setMood(mood: Mood): void {
    this.mood = mood
    this.skyAt = -1e3 // osmon aksi ham darrov almashadi
  }

  private clear(): void {
    this.scene.remove(this.terrain.group)
    for (const t of new Set([this.terrain, ...this.worlds.values()])) t.dispose()
    this.worlds.clear()
  }

  /** garage — mashina garaj binosida turadi, tashqarida shu trassaning xaritasi. */
  setWorld(track: Track, garage: boolean): void {
    this.clear()
    this.track = track
    this.turn = this.wantedTurn = 0
    this.party.stop()
    this.trip = null
    this.shift = 0
    this.terrain = this.build(track, garage ? hallOf(this.model0) : null)
    this.items.setTrack(track)
    this.stale = true
  }

  get lens(): Lens { return this.seen }
  /** Yo'l bo'ylab qaralganda uning ikki tomoni ham kerak: olam qayta quriladi. */
  set lens(to: Lens) {
    const other = (to === 'side') !== (this.seen === 'side')
    this.seen = to
    if (other && !this.hall) this.setWorld(this.track, false)
  }

  private readonly rearEye = new THREE.PerspectiveCamera(24, 4, 0.3, 320)
  private behindAt = 0
  private readonly gaze = new THREE.Vector3()
  /** Salon hozir ekrandami: ovoz shunga qarab bo'g'iladi. */
  get seated(): boolean { return !!this.cabin?.cockpit.group.visible }

  /** Haydovchi o'rnidamizmi: avariyada, takrorda va tik ekranda kamera tashqarida. */
  private get inside(): boolean { return this.seen === 'seat' && !this.hall && !this.orbit && !this.ruin && !this.debugCamera && this.camera.aspect >= 1 }

  /** Salonni ko'rsatadi yoki yashiradi; kerak bo'lganda yig'adi. */
  private seat(on: boolean, garage: number, state: SimState, at: { x: number; y: number; angle: number }, dt: number): boolean {
    const { car } = this
    if (this.cabin && this.cabin.car !== car) { this.cabin.cockpit.group.removeFromParent(); this.cabin.cockpit.dispose(); this.cabin = null }
    if (on && !this.cabin) {
      this.cabin = { car, cockpit: new Cockpit(this.model0, car.fit, car.tone) }
      car.body.add(this.cabin.cockpit.group)
    }
    if (this.cabin) this.cabin.cockpit.group.visible = on
    for (const o of car.shell) o.visible = !on
    car.hollow(on)
    if (on) for (const o of car.crew) o.visible = false
    if (!on || !this.cabin || garage > 0) return on
    const { cockpit } = this.cabin
    const o = this.look0
    const bump = state.front.travel - state.rear.travel
    cockpit.update({ speed: state.speed, top: this.spec.top, rpm: state.rpm, redline: this.spec.engine.redline, gear: state.gear, fuel: state.fuel, nitro: state.nitro, boost: state.boost, hour: o.hour, km: Math.max(0, state.distance) / 1000 }, dt,
      { day: o.day, wet: Math.max(o.air.wet * Math.min(1, o.air.rain * 2), Math.min(1, o.air.rain + o.air.hail * 0.6 + o.air.snow * 0.7)), rain: o.air.rain, hail: o.air.hail, snow: o.air.snow, sway: clamp(bump * 1.6, -0.12, 0.12) + state.steer * 0.95, light: this.air, wipers: car.wipers })
    // Bosh tanadan sal kechikadi: tormozda oldinga, gazda orqaga siljiydi.
    const { nod } = this
    const k = (rate: number) => 1 - Math.exp(-rate * dt)
    const pull = dt > 0 ? clamp((state.speed - nod.speed) / Math.max(dt, 1 / 240), -14, 14) : 0
    nod.speed = state.speed
    let turn = at.angle - nod.angle
    turn -= TAU * Math.round(turn / TAU)
    nod.angle += turn * (this.still ? 1 : k(16))
    nod.x += ((this.still ? 0 : -pull * 0.0022) - nod.x) * k(5)
    nod.y += ((this.still ? 0 : clamp(-(state.front.travel + state.rear.travel) * 0.05, -0.02, 0.02)) - nod.y) * k(9)
    const [c, s] = [Math.cos(at.angle), Math.sin(at.angle)]
    const [ex, ey] = [cockpit.eye.x + nod.x, cockpit.eye.y + nod.y + car.lift]
    this.eye.set(at.x + ex * c - ey * s, at.y + ex * s + ey * c, cockpit.eye.z)
    const dip = nod.angle - 0.215
    this.aim.set(this.eye.x + Math.cos(dip), this.eye.y + Math.sin(dip), this.eye.z + 0.045)
    this.tall.set(-Math.sin(nod.angle), Math.cos(nod.angle), 0).transformDirection(this.table)
    this.eye.applyMatrix4(this.table)
    this.aim.applyMatrix4(this.table)
    return true
  }

  /** Garajda boshqa turdagi mashina tanlandi: o'z binosiga o'tadi. */
  private changeHall(hall: Hall): void {
    this.scene.remove(this.terrain.group)
    this.terrain = this.build(this.track, hall)
    this.stale = true
  }

  /** Yangi xaritaning shaderlari tayyor bo'lguncha kutadi: parda ochilganda tasvir qotib qolmaydi. */
  async ready(): Promise<void> {
    while (this.coming) await this.coming
    const { renderer, scene, mirrorScene, camera, car } = this
    this.terrain.update(this.look.x, this.clock)
    const jobs = [this.compile(scene), this.compile(this.samples, scene)]
    // Qolgan binolar ham tayyor tursin: boshqa turdagi mashina tanlanganda ekran qotmaydi.
    // Telefonda ular garaj ochilgach, birma-bir tayyorlanadi: o'yin tezroq ochiladi.
    if (this.hall && !this.touch) for (const h of HALLS) if (h !== this.hall) {
      this.prepare(h, jobs)
      await new Promise((r) => setTimeout(r))
    }
    this.primed = false
    this.primeAt = this.clock + 1.5
    if (QUALITY[this.quality].reflection > 0) {
      // Ko'zgudagi mashina boshqa materiallar bilan chiziladi.
      mirrorScene.add(car.root)
      car.reflect(true)
      renderer.setRenderTarget(this.target)
      jobs.push(renderer.compileAsync(mirrorScene, camera))
      renderer.setRenderTarget(null)
      car.reflect(false)
      scene.add(car.root)
    }
    // Yonida o'yinning yana bir oynasi ochiq bo'lsa, brauzer shaderlar tayyorligini umuman aytmasligi mumkin: cheksiz kutilmaydi, qolgani birinchi kadrda ulanadi.
    await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 8000))])
    // Avariya uchun mashinani parda ortida maydalab qo'yamiz: zarba lahzasida ekran qotmaydi.
    while (!this.ruin && !this.primed) { this.primed = prepareWreck(this.model0, this.car, this.rich); await new Promise((r) => setTimeout(r)) }
    if (!this.ruin && !this.rehearsed) { this.rehearsed = true; rehearseWreck(this.model0, this.car, this.rich) }
  }

  /** Shaderlarni kadr chiziladigan joy uchun tayyorlaydi: ishlovli va to'g'ridan-to'g'ri chizishda ular boshqacha. */
  private compile(what: THREE.Object3D, into: THREE.Scene | null = null): Promise<unknown> {
    const { renderer } = this
    const was = renderer.getRenderTarget()
    renderer.setRenderTarget(this.post?.frame ?? null)
    const job = renderer.compileAsync(what, this.camera, into)
    renderer.setRenderTarget(was)
    return job
  }

  private prepare(h: Hall, jobs: Promise<unknown>[]): void {
    this.room(h).warm(this.renderer)
    jobs.push(this.compile(this.room(h).group, this.scene))
  }

  /** Bo'sh paytda (garajda, mashina joyida turganda) navbatdagi binoni tayyorlaydi. */
  idle(): void {
    if (!this.touch || !this.hall || this.trip || this.held) return
    const next = HALLS.find((h) => !this.rooms.has(h))
    if (next) this.prepare(next, [])
  }

  private model(key: CarKey, style: Style): CarModel {
    const id = buildKey(key, style)
    let m = this.models.get(id)
    if (m) {
      this.models.delete(id)
      m.dress(style)
    } else m = createCar(key, this.spec, this.lights, this.fancy ? 1 : 0.7, style)
    this.models.set(id, m) // oxirgi ishlatilgan — ro'yxat oxirida
    return m
  }

  /** Garajda mashinani qo'l bilan aylantirish. */
  twist(by: number): void {
    this.rest = 0
    this.wantedTurn += by
  }

  /** Tuningda tanlangan qism ko'rinadigan burchak; null — odatdagi turish. Eng yaqin yo'ldan buriladi. */
  pose(slot: Slot | null): void {
    this.showing = slot
    this.rest = 0
    const to = (slot && POSE[slot]) ?? 0
    this.wantedTurn = to + TAU * Math.round((this.turn - to) / TAU)
  }

  /** Shu ish tugaguncha `ready` kutadi (raqiblar modeli va hokazo). */
  wait(job: Promise<unknown>): void {
    const all = Promise.all([this.coming, job]).then(() => { if (this.coming === all) this.coming = null }, console.error)
    this.coming = all
  }

  /** Modeli hali yuklanmagan mashina kelguncha oldingisi turadi. */
  setCar(key: CarKey, spec: CarSpec, style: Style): void {
    const turn = ++this.asked
    if (!modelOf(key)) return this.wait(loadModel(key).then(() => { if (turn === this.asked) this.put(key, spec, style) }))
    this.put(key, spec, style)
  }

  private put(key: CarKey, spec: CarSpec, style: Style): void {
    this.wreck(null, null as never)
    const other = key !== this.model0
    this.spec = spec
    this.model0 = key
    const next = this.model(key, style)
    if (next !== this.car) {
      this.scene.remove(this.car.root)
      this.car = next
      this.scene.add(next.root)
    }
    this.gloss(next)
    if (this.hall) {
      if (hallOf(key) !== this.hall) this.changeHall(hallOf(key))
      this.room(this.hall).tint(neonTint(next.tone, next.trims))
      if (other) this.arrive()
    }
    for (const [k, m] of this.models)
      if (this.models.size > KEEP && m !== next) { m.dispose(); this.models.delete(k) }
  }

  setGhost(ghost: GhostCar | null): void {
    if (this.ghost) { this.scene.remove(this.ghost.root); this.ghost.dispose() }
    this.ghost = ghost
    if (ghost) this.scene.add(ghost.root)
  }

  /** Arvohning joyi; ekrandan uzoqda chizilmaydi. */
  moveGhost(prev: Pose, next: Pose, alpha: number, power: number): void {
    this.ghost?.move(prev, next, alpha, Math.abs(next.v[0] - this.look.x) < (this.seen === 'side' ? 90 : 220) ? power : 0, this.now[0], this.now[9])
  }

  /** Onlayn poygadagi raqiblar; bo'sh ro'yxat hammasini olib tashlaydi. */
  setRivals(cars: RivalCar[]): void {
    for (const { car, contact } of this.rivals) {
      this.scene.remove(car.root, contact.mesh)
      car.dispose()
      contact.dispose()
    }
    this.rivals = cars.map((car) => {
      const contact = new ContactShadow()
      contact.fit(car.foot)
      this.scene.add(car.root, contact.mesh)
      return { car, contact }
    })
  }

  /** Poygadagi raketalar va to'rlar; null — yo'q. */
  private rocketry: Rocketry | null = null
  /** `me` — o'z mashinamizning raqami. */
  moveRockets(list: RocketSpot[] | null, took: Set<number>, shots: Shot[], me: number, dt: number): void {
    if (!list) {
      this.rocketry?.dispose()
      this.rocketry = null
      return
    }
    if (!this.rocketry) this.scene.add((this.rocketry = new Rocketry()).group)
    this.rocketry.spots(list, took, this.now[0], dt, this.seen !== 'side')
    const marks = new Map<number, Mark>([[me, this.car]])
    for (const { car } of this.rivals) if (car.root.visible) marks.set(car.rival.entry.id, car)
    this.rocketry.update(shots, marks, dt)
  }

  moveRivals(dt: number): void {
    // Bir joyga to'g'ri kelib qolgan mashinalar bir-biriga kirib ketmaydi: raqib eng yaqin bo'sh qatordan ko'rsatiladi.
    const placed: { x: number; z: number }[] = [{ x: this.now[0], z: this.now[9] }]
    for (const { car, contact } of this.rivals) {
      const { at } = car.rival
      const [x, y, own] = [at[0], at[1], at[7]]
      const free = (z: number) => !placed.some((p) => Math.abs(p.x - x) < 5.6 && Math.abs(p.z - z) < 2.2)
      const level = placed.slice(1).filter((p) => Math.abs(p.x - x) < 7).length
      car.goal = free(own) ? own : free(car.goal) ? car.goal : ([...LANES].sort((a, b) => Math.abs(a - own) - Math.abs(b - own)).find(free) ?? own)
      if (!car.root.visible) { car.z = car.goal; car.row = level }
      car.z += (car.goal - car.z) * (1 - Math.exp(-7 * dt))
      placed.push({ x, z: car.goal })
      car.level = level
      car.row += (level - car.row) * (1 - Math.exp(-5 * dt))
      car.move(Math.abs(x - this.look.x) < (this.seen === 'side' ? 70 : 220), 1.25)
      if (!car.root.visible) { contact.mesh.visible = false; continue }
      const span = this.track.spans.find((d) => x > d.x0 && x < d.x1 && y > deckLine(d, x))
      const floor = (to: number) => (span && to > span.x0 && to < span.x1 ? deckLine(span, to) : this.track.heightAt(to))
      contact.update(x, car.z, floor, y - floor(x) - car.radius, SHADE, -at[8])
    }
  }

  /** Barmoq yoki sichqoncha bilan aylantirish: `turn`, `lift` — radian, `zoom` — ko'paytirgich. */
  spin(turn: number, lift: number, zoom: number): void {
    const o = (this.orbit ??= { yaw: 0.05, pitch: 0.12, dist: clamp(this.look.dist, 8, 14) })
    o.yaw = clamp(o.yaw + turn, -ORBIT.yaw, ORBIT.yaw)
    o.pitch = clamp(o.pitch + lift, ORBIT.low, ORBIT.high)
    o.dist = clamp(o.dist * zoom, ORBIT.near, ORBIT.far)
  }

  /** Oxirgi kadrni katta o'lchamda qayta chizib, rasm qilib beradi. */
  async photo(draw: () => void, width = 1920): Promise<Blob> {
    const { renderer, canvas } = this
    const ratio = renderer.getPixelRatio()
    const [w, h] = [canvas.clientWidth || 1, canvas.clientHeight || 1]
    renderer.setPixelRatio(Math.max(ratio, Math.min(3, width / Math.max(w, h))))
    renderer.setSize(w, h, false)
    this.sizeTargets()
    draw()
    // Chizilgan kadr shu vazifa ichida nusxalanadi: keyin brauzer uni tozalab yuboradi.
    const done = new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('Rasm olinmadi'))), 'image/jpeg', 0.92))
    this.resize()
    draw()
    return done
  }

  /** Menyu mashinaga qoldirgan joy; o'zgarsa, kamera silliq ko'chadi. */
  setFrame(to: Frame, dt: number): void {
    const f = this.frame
    const k = f.w === 1 && f.h === 1 ? 1 : 1 - Math.exp(-7 * dt)
    this.frame = { x: lerp(f.x, to.x, k), y: lerp(f.y, to.y, k), w: lerp(f.w, to.w, k), h: lerp(f.h, to.h, k) }
  }

  /** Tanga, olmos, kanistr va ko'priklar uchun ko'rinish. */
  event(e: SimEvent): void {
    if (e.kind === 'coin' || e.kind === 'fuel' || e.kind === 'gem') this.items.pop(e.kind, e.x, e.y, e.z ?? this.side, e.value)
    else if (e.kind === 'crack') for (let i = 0; i < 5; i++) this.dust.emit(e.x + (Math.random() - 0.5) * 3, e.y - 0.1, 0, 0.3, SPLINTER, 1, this.side)
    else if (e.kind === 'break') for (let i = 0; i < 34; i++) this.dust.emit(e.x + (Math.random() - 0.5) * 9, e.y - Math.random() * 1.6, (Math.random() - 0.5) * 2, 0.8 + Math.random(), SPLINTER, 1, this.side + (Math.random() - 0.5) * 6)
  }

  /** scale — rasm tiniqligining ulushi; now — olam ham darrov qayta quriladi. Yo'lda o'zi pasayganda bu keyingi yurishga qoladi: kadr qotmaydi. */
  setQuality(q: Quality, scale = 1, now = true): void {
    this.stale ||= scale !== this.scale
    this.scale = scale
    if (q === this.quality && this.graded && !(now && this.old)) return
    this.graded = true
    const { rich } = this
    this.quality = q
    this.meter?.reset()
    if (this.rich !== rich) this.primed = false // avariya bo'laklari boshqa maydalikda kerak
    this.setWeather()
    const s = QUALITY[q]
    const on = s.shadow > 0
    this.finish()
    if (this.renderer.shadowMap.enabled !== on) {
      this.renderer.shadowMap.enabled = on
      this.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) m.needsUpdate = true
      })
      // Avariya materiallari hozir sahnada yo'q: ular ham yangi sozlamaga oldindan, orqa fonda moslanadi.
      this.samples.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).needsUpdate = true })
      void this.compile(this.samples, this.scene)
    }
    this.key.castShadow = on
    if (on && this.key.shadow.mapSize.x !== s.shadow) {
      this.key.shadow.mapSize.set(s.shadow, s.shadow)
      this.key.shadow.map?.dispose()
      this.key.shadow.map = null
    }
    this.gloss(this.car)
    if (now && this.old) {
      this.clear()
      this.terrain = this.build(this.track, this.hall)
    }
    this.stale = true
  }

  /** Olam hozirgi darajada emas, avvalgisida qurilgan. */
  private get old(): boolean { return this.terrain.tier !== TIER[this.quality] }

  /** «Yengil»da lak qatlami va studiya chiroqlari aksi hisoblanmaydi; bo'yoq rangi o'zgarmaydi. */
  private gloss(car: CarModel): void {
    const on = this.quality !== 'low'
    this.lights.uniforms.sheen.value = +on
    car.root.traverse((o) => {
      if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) if (m instanceof THREE.MeshPhysicalMaterial && (m.clearcoat > 0 || m.userData.coat)) {
        m.userData.coat ??= m.clearcoat
        if (m.clearcoat > 0 !== on) { m.clearcoat = on ? m.userData.coat : 0; m.needsUpdate = true }
      }
    })
  }

  private graded = false

  /** Oxirgi ishlov (rang, nur taralishi, tezlik). Yengil grafikada va o'rtacha telefonda yo'q: u yerda kadr to'g'ridan-to'g'ri ekranga chiziladi. */
  private post: Post | null = null
  private finish(): void {
    const on = this.rich
    if (on !== !!this.post) {
      this.post?.dispose()
      this.post = on ? new Post(this.renderer) : null
    }
    if (this.post) this.post.fine = this.quality === 'high'
  }

  /** Hozirgi avariya: yurish tugagan holatda ekrandagi mashina shunga qarab buziladi. */
  crash: Crash | null = null
  private ruin: Ruin | null = null
  private ruined: Crash | null = null
  private primed = false
  private rehearsed = false
  private readonly samples = wreckSamples()
  private primeAt = 0
  private jolt = 0
  private get rich(): boolean { return this.fancy && this.quality !== 'low' }
  /** Kompyuter yoki zo'r telefon: mayda qismlar va rasmlar to'liq. */
  private get fancy(): boolean { return this.touch ? this.quality === 'high' : this.quality !== 'low' }
  /** Holat orqaga qaytsa (qayta start, davom etish, lentani surish) mashina yana butun. */
  private wreck(want: Crash | null, stage: Stage): void {
    if (want === this.ruined) return
    this.car.hollow(false)
    this.ruin?.undo()
    this.ruin = null
    this.ruined = want
    if (!want) return
    const deckAt = (x: number) => { const d = stage.deckBelow(x, this.now[1] + 1); return d && x > d.x0 && x < d.x1 ? deckLine(d, x) : null }
    this.ruin = wreckCar(this.model0, this.car, want, this.scene, (x, z) => (Math.abs(z) < ROAD ? deckAt(x) : null) ?? groundHeight(this.track, x, z, true, this.terrain.round), this.rich)
    this.jolt = this.still ? 0 : { yengil: 0.05, pachaq: 0.14, bolak: 0.26, yongin: 0.24 }[want.kind]
  }

  /** Yangi yurish: kamera darhol startga keladi. */
  snap(pose: Pose): void {
    Object.assign(this.look, { x: pose.v[0], y: pose.v[1], z: this.hall ? 0 : pose.v[9], ahead: 4, dist: 17 })
    this.under = 0
  }

  private skyFrame(at: number, dt: number): void {
    const o = this.weatherAt(at)
    // Pauza yoki surilgan lenta: osmon aksi ham darrov yangilanadi.
    const jump = Math.abs(at - this.skyAt) > 3
    const near = dt > 0 && !jump ? this.climate.thunder(this.skyAt, at) : null
    if (near !== null) this.onThunder?.(near, 0.25 + (1 - near) * 2.4)
    this.skyAt = at
    this.paintSky(o, this.terrain, jump ? 0 : Math.max(dt, 1e-4))
  }

  /** intro: 0…1 — garajdagi ochilish sahnasi; garage: 1 — menyu, 0 — o'yin, oralig'i — kamera ko'chishi. */
  render(prev: Pose, next: Pose, alpha: number, stage: Stage, dt: number, intro: number, garage: number): void {
    if (this.stale) this.resize()
    this.meter?.begin()
    const { state } = stage
    if (this.theme) this.skyFrame(this.hall ? 0 : this.season + state.tick * DT, dt)
    const n = this.now
    for (let i = 0; i < POSE_SIZE; i++) {
      let d = next.v[i] - prev.v[i]
      if (isAngle(i)) d -= TAU * Math.round(d / TAU)
      n[i] = prev.v[i] + d * alpha
    }
    this.clock += dt
    const { car, look } = this
    const [x, y, angle] = n
    // Maydalash oldindan, bo'sh vaqtda: zarba lahzasida ekran qotmaydi.
    if (garage < 0.5 && !this.primed && this.clock > this.primeAt) { this.primed = prepareWreck(this.model0, car, this.rich); this.primeAt = this.clock + 0.12 }
    const sag = this.ruin?.tick(dt, this.dust.scale, state.front.contact || state.rear.contact) ?? 0
    car.body.position.set(x - Math.sin(angle) * car.lift, y + Math.cos(angle) * car.lift - sag, 0)
    car.body.rotation.z = angle
    for (const [g, hub, o] of [[car.front, car.frontHub, 3], [car.rear, car.rearHub, 6]] as const) {
      g.position.set(n[o], n[o + 1] - sag, 0)
      if (o === 3) { g.rotation.z = angle; car.steer(-n[10] * WHEEL_TURN, n[5] - angle) } else g.rotation.z = n[o + 2]
      hub.position.copy(g.position)
      hub.rotation.z = angle
      // Osma siqilganda g'ildiraklar biroz ichkariga kiradi, haqiqiy osmadagidek: shina qanotni teshib chiqmaydi.
      const travel = (n[o + 1] - y) * Math.cos(angle) - (n[o] - x) * Math.sin(angle)
      g.scale.z = hub.scale.z = 1 - clamp((travel - 0.03) * TUCK, 0, 0.12)
    }
    // Garaj supasi: butun mashina o'z o'rni atrofida aylanadi. Yo'lda burchak doim nol.
    if (this.hall && !this.trip && !this.showing && !this.still && intro === 1) {
      this.rest += dt
      this.wantedTurn += (TAU / LAP_S) * dt * smoothstep(this.rest, REST_S, REST_S + 1.5)
    }
    this.turn += (this.wantedTurn - this.turn) * (1 - Math.exp((this.trip?.out ? -8 : -5) * dt))
    const swing = this.hall ? this.turn : -n[11]
    this.side = this.hall ? 0 : n[9]
    // Burilganda kuzov tashqariga sal yotadi.
    car.body.rotation.x = this.hall ? 0 : -n[10] * Math.min(1, Math.abs(state.speed) / 14) * 0.028
    if (this.hall) this.rooms.get(this.hall)?.turn(swing + this.slew)
    const { lean: rock, braking } = this.roll(dt)
    if (this.hall && (this.shift || rock)) {
      car.body.rotation.z += rock
      const roll = this.shift / this.spec.wheel.radius
      car.rear.rotation.z -= roll
      car.steer(0, n[5] - angle - roll)
    }
    /** Mashina ekranda turgan joy: garajda kirib-chiqayotganda o'z o'rnidan siljigan. */
    const at = x + (this.hall ? this.shift : 0)
    heading(this.table, x, this.side, swing, at)
    this.rider.matrix.copy(this.table)
    this.rider.matrixWorldNeedsUpdate = true
    this.party.group.position.z = this.side
    car.root.matrixAutoUpdate = false
    car.root.matrix.copy(this.table)
    car.root.matrixWorldNeedsUpdate = true
    this.wreck(garage < 0.5 && state.status === 'crashed' ? this.crash : null, stage)
    // Chiroqlar birinchi yorug'lik chizig'i kapotdan o'tganda yonadi.
    const lit = smoothstep(intro, 0.2, 0.27)
    const glow = lit * (this.ruin?.glow ?? 1)
    car.headLamp.emissiveIntensity = glow * 4.5
    car.tailLamp.emissiveIntensity = glow * (state.braking || braking ? 6 : 1.7)
    for (const o of car.crew) o.visible = garage < 0.5 || car.capped
    const lean = clamp((state.front.travel - state.rear.travel) * 2.2, -0.25, 0.25)
    car.head.rotation.z += (lean - car.head.rotation.z) * Math.min(1, dt * 10)

    this.emitDust(state, Math.min(1, dt * 60), garage > 0.5)
    this.dust.update(dt)
    const [px, py, pz] = car.pipe
    const [ca, sa] = [Math.cos(angle), Math.sin(angle)]
    this.flame.set(garage > 0.5 ? 0 : Math.max(state.boost, state.dash ?? 0), this.clock, car.body.position.x + px * ca - py * sa, car.body.position.y + px * sa + py * ca, pz, angle)
    this.party.update(dt, state.chassis.x, state.chassis.y)
    this.items.update(stage, x, dt, this.seen !== 'side')
    this.terrain.spans?.update(stage.bridges, x, state.tick, [{ x: n[3], contact: state.front.contact }, { x: n[6], contact: state.rear.contact }], this.clock)

    const speed = Math.max(0, state.speed)
    const portrait = this.camera.aspect < 1
    const k = (rate: number) => 1 - Math.exp(-rate * dt)
    look.x += (x - look.x) * k(14)
    look.y += (y - look.y) * k(state.airborne > 0 ? 4 : 6.5)
    look.z += (this.side - look.z) * k(this.still ? 14 : 5.5)
    look.ahead += ((this.ruin ? 0.4 : portrait ? 1.3 : 3.1) + speed * (portrait || this.ruin ? 0.05 : 0.16) - look.ahead) * k(this.ruin ? 3 : 1.6)
    const height = y - this.track.heightAt(x)
    // Tik ekranda masofa kenglikka moslanadi: kvadratga yaqin oynada mashina maydalashib ketmaydi.
    const near = portrait ? clamp(12 / this.camera.aspect, 12.5, 20) : 11.5
    look.dist += ((this.ruin ? Math.min(near, 9.5) : near) + speed * 0.27 + Math.min(height, 20) - look.dist) * k(1.8)
    // Baland uchganda kamera pastroqqa qaraydi: qo'nadigan yo'l kadrdan chiqib ketmaydi.
    this.sink += ((state.airborne > 0.4 ? clamp(height - 3, 0, 18) * 0.44 : 0) - this.sink) * k(2.2)
    const cx = look.x + look.ahead
    const over = this.track.spans.some((s) => x > s.x0 - 9 - speed * 0.5 && x < s.x1 - 5) ? 1 : 0
    this.under += (over - this.under) * k(2.4)
    const dist = look.dist + this.under * 3.5
    this.eye.set(cx - 1.2, look.y + 1.9 + look.dist * 0.1 - this.under * 2.1 - this.sink, look.z + dist)
    // Zarba: kamera bir zum silkinadi.
    this.jolt *= Math.exp(-5.5 * dt)
    if (this.jolt > 0.004) { this.eye.x += Math.sin(this.clock * 71) * this.jolt; this.eye.y += Math.sin(this.clock * 97 + 1) * this.jolt }
    const drop = this.touch && !portrait ? 0.09 : 0
    this.eye.y -= look.dist * drop * 0.5
    this.aim.set(cx, look.y + 1.05 + look.dist * (0.035 - drop) - this.under * 2 - this.sink, look.z)
    let fov = portrait ? 44 : 32
    this.tall.set(0, 1, 0)
    // Salondan chiqilganda (avariya) kamera yo'lning o'zida, mashina orqasida turadi: yon tomonni daraxtlar to'sadi.
    const { yaw } = SOLID
    if (this.seen !== 'side' && !portrait) {
      const far = look.dist * 0.98 + this.under * 2.5
      const [ex, ez] = [look.x - Math.sin(yaw) * far, clamp(look.z * 0.9 + Math.cos(yaw) * far, -EDGE, EDGE)]
      const ey = look.y + 0.5 + far * SOLID.high - this.sink * 0.5
      // Tik pastlikda orqadagi yer baland: kamera uning ustida qoladi.
      const land = Math.max(groundHeight(this.track, ex, ez, true, this.terrain.round), this.track.heightAt(ex), this.track.heightAt((ex + look.x) / 2)) + 1.5
      this.hoist += (Math.max(0, land - ey) - this.hoist) * k(9)
      const [jx, jy] = this.jolt > 0.004 ? [Math.sin(this.clock * 71) * this.jolt, Math.sin(this.clock * 97 + 1) * this.jolt] : [0, 0]
      this.eye.set(ex + jx, Math.max(ey + this.hoist, land - 0.9) + jy, ez)
      this.aim.set(look.x + look.ahead * 1.25, look.y + 0.75 - look.dist * drop * 0.7 - this.sink * 1.1, look.z - 0.3)
      fov = SOLID.fov
    }
    if (garage > 0) {
      this.garageCamera(intro, x, y, 1 - (1 - garage) ** 2 * (1 + 2 * garage))
      fov = lerp(fov, 32, garage)
    } else if (this.camera.view) this.camera.clearViewOffset()
    if (this.orbit && garage === 0) {
      const { yaw, pitch, dist } = this.orbit
      const cos = Math.cos(pitch)
      this.aim.set(x, y + 0.35, this.side)
      this.eye.set(x + Math.sin(yaw) * cos * dist, y + 0.35 + Math.sin(pitch) * dist, this.side + Math.cos(yaw) * cos * dist)
      // Kamera yo'l ostiga tushib ketmaydi.
      this.eye.y = Math.max(this.eye.y, this.track.heightAt(this.eye.x) + (this.eye.z > ROAD ? -0.1 : 0.3))
      fov = 36
    }
    if (this.debugCamera) {
      const { from, to } = this.debugCamera
      this.eye.set(x + from[0], y + from[1], this.side + from[2])
      this.aim.set(x + to[0], y + to[1], this.side + to[2])
      fov = this.debugCamera.fov ?? 32
    }
    if (this.seat(this.inside && garage < 0.02, garage, state, { x, y: y - sag, angle }, dt) && !this.camera.view?.enabled) fov = 60
    const close = this.cabin?.cockpit.group.visible ? 0.04 : 0.1
    if (this.camera.near !== close) { this.camera.near = close; this.camera.updateProjectionMatrix() }
    this.camera.up.copy(this.tall)
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix() }
    this.camera.position.copy(this.eye)
    this.camera.lookAt(this.aim)

    const deck = stage.deckBelow(x, y)
    const ground = deck ? deckLine(deck, x) : this.track.heightAt(x)
    const tilt = deck ? (deck.y1 - deck.y0) / (deck.x1 - deck.x0) : this.track.slopeAt(x)
    const lift = y - ground - this.spec.wheel.radius
    this.aimSun(at, y)
    this.contact.fit(car.foot)
    this.contact.update(at, this.side, (to) => (deck && to > deck.x0 && to < deck.x1 ? deckLine(deck, to) : this.track.heightAt(to)), lift, SHADE, swing)
    if (car.rainbow) car.neon!.setHSL((this.clock * 0.09) % 1, 1, 0.55)
    else if (car.wave) car.neon!.lerpColors(...car.wave, 0.5 - 0.5 * Math.cos(this.clock * 1.5))
    this.pool.set(car.neon && this.hue.copy(car.neon), lit * clamp(1.05 - lift * 0.4, 0, 1) * (0.55 + (this.theme ? 0.05 * this.look0.day : 0)), car.half)
    this.pool.mesh.position.set(at, ground + 0.03, this.side)
    this.pool.mesh.rotation.set(0, swing, Math.atan(tilt))
    this.terrain.update(cx, this.clock)
    this.terrain.uniforms.car.value.set(at, y, this.side)
    this.terrain.uniforms.heading.value.set(Math.cos(angle), Math.sin(angle), this.hall ? 0 : Math.tan(n[11]))
    if (this.theme) {
      const o = this.look0
      // Chiziqlar cho'zilib ketmasin: tezlikning bir qismi olinadi.
      const go = dt > 0 && !this.ruin ? state.speed * (this.seen === 'side' ? 0.35 : 0.7) : 0
      this.rush.set(Math.cos(angle) * go, Math.sin(angle) * go, 0)
      for (const w of this.weather) w.update(cx, look.y, this.clock, dt, this.dust.scale, this.density(w.kind, o), o.air.wind, this.air, this.rush)
      const wetness = Math.max(o.air.rain * 0.8, o.air.hail)
      this.splashes?.update(cx, (to) => { const d = this.track.spans.find((s) => to > s.x0 && to < s.x1); return d ? deckLine(d, to) : this.track.heightAt(to) }, this.clock, this.dust.scale, this.hall ? 0 : wetness, o.air.hail > o.air.rain ? 1 : 0, this.air)
      if (wetness > 0.04) car.body.updateWorldMatrix(true, false) // tomchilar kuzovdan bir kadr ortda qolmasin
      this.patter?.update(this.renderer, this.hall || this.ruin || this.cabin?.cockpit.group.visible ? null : car.shape, car.body.matrixWorld, this.clock, this.dust.scale, wetness, o.air.hail > o.air.rain ? 1 : 0, state.speed, this.air)
    }
    this.beams.update(this.hall ? null : car, this.theme ? this.look0 : null, angle, this.ruin ? this.ruin.glow : 1, x, y, this.side, this.eye)
    const air = this.theme && !this.hall ? this.look0.air : null
    car.wipers.update(air && !this.ruin ? Math.max(air.rain, air.hail * 0.7, air.snow * 0.7) : 0, dt)

    this.moveLamps(x, ground, intro)
    this.renderReflection(x, ground, tilt, !deck)
    this.renderBehind(x, y, angle)
    this.lights.upload()
    this.present(state, car, dt)
    this.meter?.end()
  }

  /** Videokarta bir kadrga sarflagan vaqt, ms; telefonda o'lchanmaydi. */
  get cost(): number { return this.meter?.ms ?? Infinity }
  private readonly meter: Meter | null

  private reach = 0
  private readonly sunSide = new THREE.Vector3()
  private readonly sunUp = new THREE.Vector3()
  private readonly sunWay = new THREE.Vector3()
  /**
   * Quyoshni mashina ustiga qo'yadi. Yo'lda soya yo'l bo'yidagi daraxt va to'siqlarga ham yetadi: maydon kengroq va kamera qaragan tomonga surilgan.
   * Markaz soya rasmining butun pikseliga yaxlitlanadi, aks holda yurganda soyalar cheti jimirlaydi.
   */
  private aimSun(x: number, y: number): void {
    const { key, theme, hall, side, sunSide, sunUp, sunWay } = this
    const from = theme ? this.look0.keyFrom : STUDIO_KEY
    const wide = theme && !hall
    const reach = wide ? QUALITY[this.quality].reach : 7
    const { shadow } = key
    if (this.reach !== reach) {
      this.reach = reach
      const c = shadow.camera
      c.left = c.bottom = -reach
      c.right = c.top = reach
      c.far = wide ? 130 : 60
      shadow.bias = wide ? -0.0004 : -0.0006
      shadow.radius = wide ? 2.4 : 5
      c.updateProjectionMatrix()
    }
    if (!wide) {
      key.target.position.set(x, y, side)
      key.position.set(x + from.x, y + from.y, side + from.z)
      return
    }
    sunWay.copy(from)
    // «Qiyin»da quyosh pastroq turadi: daraxt soyasi yo'l ustiga cho'ziladi.
    if (this.quality === 'high') {
      sunWay.y *= 0.6
      // Orqa kamerada quyosh yondan tushadi: aks holda hamma soya daraxtning ortida qolib, ko'rinmaydi.
      if (this.seen !== 'side') sunWay.set(sunWay.x * 0.4, sunWay.y, Math.sign(sunWay.z) * (Math.abs(sunWay.z) + Math.abs(sunWay.x) * 0.8))
    }
    sunWay.normalize()
    sunSide.set(0, 1, 0).cross(sunWay).normalize()
    sunUp.copy(sunWay).cross(sunSide)
    const at = key.target.position.set(x + (this.seen === 'side' ? 0 : reach * 0.72), y, this.seen === 'side' ? -reach * 0.45 : side * 0.5)
    const step = (reach * 2) / Math.max(1, shadow.mapSize.x)
    const [a, b] = [at.dot(sunSide), at.dot(sunUp)]
    at.addScaledVector(sunSide, Math.round(a / step) * step - a).addScaledVector(sunUp, Math.round(b / step) * step - b)
    key.position.copy(at).addScaledVector(sunWay, 65)
  }

  private readonly beam = new THREE.Color()
  /** Quyosh nurlari: kechqurun va tongda kuchli, tunda oydan xira, bulutda yo'q. */
  private shine(post: Post): void {
    const { camera, gaze, beam, theme, hall } = this
    if (!theme || hall || this.still) return post.sun(0, 0, beam.setScalar(0))
    const o = this.look0
    const ahead = -(o.sunDir.x * camera.matrixWorld.elements[8] + o.sunDir.y * camera.matrixWorld.elements[9] + o.sunDir.z * camera.matrixWorld.elements[10])
    gaze.copy(camera.position).addScaledVector(o.sunDir, 200).project(camera)
    // Quyosh kadrdan uzoqda bo'lsa yoki ufqdan pastga tushsa, nurlar so'nadi.
    const off = Math.max(Math.abs(gaze.x), Math.abs(gaze.y))
    const power = ahead < 0.2 ? 0 : (1 - smoothstep(off, 1.05, 1.7)) * smoothstep(o.sunDir.y, -0.1, 0.04) * (0.24 + 0.4 * (1 - smoothstep(o.sunDir.y, 0.1, 0.22))) * (this.seated ? 0.55 : 1) * (0.12 + 0.88 * o.day) * (1 - 0.6 * o.air.dust)
    post.sun(gaze.x * 0.5 + 0.5, gaze.y * 0.5 + 0.5, beam.copy(o.sun).multiplyScalar(power))
  }

  /** Kadrni ekranga chizadi. */
  private present(state: SimState, car: CarModel, dt: number): void {
    const { renderer, scene, camera, post } = this
    if (!post) return renderer.render(scene, camera)
    renderer.setRenderTarget(post.frame)
    renderer.render(scene, camera)
    const { theme, hall } = this
    post.look(theme && hall !== 'neon' ? this.track.map : null, theme ? 1 - this.look0.day : 1, dt)
    // Havo pardasi faqat yo'lda; tuman va bo'ronda sahnaning o'z tumani yetarli.
    const o = theme && !hall ? this.look0 : null
    if (o) {
      const thin = LOW_MIST[this.track.map] ?? 0
      post.ground(Math.max(thin * (0.45 + 0.55 * (1 - o.day)), 0.35 * o.air.fog) , this.track.heightAt(car.body.position.x), 1.5 + 2 * o.air.fog, 0.95 + 0.7 * (1 - o.day), this.clock)
    }
    if (o) post.veil(0.22 * (1 - 0.7 * clamp(o.air.fog, 0, 1)), o.horizon, o.sun, o.sunDir, this.seated || this.orbit ? 0 : camera.position.distanceTo(this.gaze.setFromMatrixPosition(car.body.matrixWorld)))
    else post.unveil()
    if (o) {
      const { rain, snow, hail, dust } = o.air
      const wet = this.seated || this.still ? 0 : clamp(rain * 0.75 + snow * 0.16 + hail * 0.2, 0, 1) * (this.seen === 'side' ? 0.62 : 1) * (this.quality === 'high' ? 1 : 0.65)
      const hot = this.still ? 0 : (HEAT[this.track.map] ?? 0) * o.day * (1 - o.dusk) * (1 - clamp(rain + dust * 0.5 + o.air.wet, 0, 1))
      post.glass(wet, smoothstep(state.speed, 5, 45), hot, this.still || this.seated ? 0 : 0.35 + 0.65 * o.dusk, dt)
    }
    // Nitroda va juda katta tezlikda; salonda va harakat kamaytirilganda yo'q.
    const fast = hall || this.orbit || this.ruin || this.still || this.seated ? 0 : Math.max(state.boost, state.dash ?? 0, smoothstep(state.speed, this.spec.top * 0.8, this.spec.top * 1.1) * 0.3)
    const at = this.gaze.setFromMatrixPosition(car.body.matrixWorld).project(camera)
    post.rush(fast, at.x * 0.5 + 0.5, at.y * 0.5 + 0.5, this.seen === 'side', dt)
    this.shine(post)
    post.show(camera)
  }

  /** Garajdagi kamera joyi (menu.ts, katta ko'rinish) va kameraning hozir turgan joyi: biridan biriga silliq o'tadi. */
  shot = 0
  private stand: [number, number, number] = [...STANDS[0]]
  private stood = 0
  /** Yuqoridan tumshuq oldiga, eshik bo'ylab pastga, so'ng garaj turishiga. `weight` — o'yin kamerasi bilan aralashma. */
  private garageCamera(t: number, x: number, y: number, weight: number): void {
    const from: [number, number, number][] = [[4.7, 2.9, 1.5], [4.3, 2.5, 2.7], [3.0, 1.15, 4.6], [0.7, 0.12, 5.9], [-0.4, 0.12, 6.2], this.stand]
    const to: [number, number, number][] = [[0.7, 0.25, 0], [0.6, 0.25, 0], [0.35, 0.22, 0], [0, 0.22, 0], [0, 0.25, 0], [0, 0.28, 0]]
    const k = 1 - Math.exp(-4 * Math.max(0, this.clock - this.stood))
    this.stood = this.clock
    for (const i of [0, 1, 2]) this.stand[i] = lerp(this.stand[i], STANDS[this.shot][i], k)
    const at = (list: [number, number, number][], s: number, axis: number) => {
      const p = clamp(s, 0, 1) * (list.length - 1)
      const i = Math.min(Math.floor(p), list.length - 2)
      const f = p - i
      const g = (k: number) => list[clamp(k, 0, list.length - 1)][axis]
      const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]
      return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
    }
    const s = smoothstep(t, 0.02, 1)
    const settled = smoothstep(t, 0.8, 1)
    // Mashina bo'sh joyga sig'adigan masofa: eni va balandligi bo'yicha.
    const { frame, camera } = this
    const view = 2 * Math.tan((16 * Math.PI) / 180)
    const tall = 0.75 + this.reachTop
    const need = Math.max((this.car.half * 2.18) / (view * camera.aspect * frame.w), (tall * 1.25) / (view * frame.h))
    const zoom = Math.max(1, lerp(Math.min(need / 6.3, 1.35), need / 6.3, settled))
    const sway = Math.sin(this.clock * 0.22) * (this.shot ? 0.15 : 0.55) * settled
    const eye: [number, number, number] = [at(from, s, 0) * zoom + sway * zoom, at(from, s, 1) * zoom + sway * 0.08, at(from, s, 2) * zoom]
    const aim: [number, number, number] = [at(to, s, 0), at(to, s, 1) + (this.reachTop - 0.85) * 0.35, 0]
    // Mashina chiqayotganda kamera darvozaga buriladi.
    const look = this.trip?.out ? smoothstep(this.trip.s, 0, 0.55) : 0
    this.eye.set(lerp(this.eye.x, x + eye[0] - look * 1.6, weight), lerp(this.eye.y, y + eye[1], weight), lerp(this.eye.z, this.side + eye[2], weight))
    this.aim.set(lerp(this.aim.x, x + aim[0] + look * 4, weight), lerp(this.aim.y, y + aim[1], weight), lerp(this.aim.z, this.side, weight))
    this.eye.y = Math.max(this.eye.y, this.track.heightAt(this.eye.x) + 0.3)
    const w = this.canvas.clientWidth || 1
    const h = this.canvas.clientHeight || 1
    camera.setViewOffset(w, h, (0.5 - frame.x - frame.w / 2) * w * weight, (0.5 - frame.y - frame.h / 2) * h * weight, w, h)
  }

  /** Mashina tomining o'q ustidagi balandligi. */
  private get reachTop(): number {
    return Math.max(...this.spec.cabin.map((p) => p[1]))
  }

  private moveLamps(x: number, ground: number, intro: number): void {
    const L = this.lights
    // Tog' garajida kunduz ham kuzovda yorug'lik chizig'i yuradi: osma chiroqlardan.
    const theme = this.hall === 'tog' ? Math.max(0.8, this.look0.lamps) : this.theme ? this.look0.lamps : 1
    const on = smoothstep(intro, 0.22, 0.55) * theme
    const drift = Math.sin(this.clock * 0.35) * 0.9
    // 0 — yelka bo'ylab uzun chiziq, 1 — kapot va tom uchun orqa panel, 2 — tepa panel.
    L.set(0, [x + drift, ground + 6.2, 7.5], [10, 0, 0], [0, 0.42, -0.42], 1.2 * on)
    L.set(1, [x - drift, ground + 6.5, -17], [15, 0, 0], [0, 0.5, 0], 0.8 * on)
    L.set(2, [x + drift * 0.6, ground + 8, -1.5], [7, 0, 0], [0, 0, 0.35], 0.8 * on)
    if (!this.hall) {
      const first = Math.floor(x / GANTRY) * GANTRY
      for (let i = 0; i < 2; i++) {
        const a = first + i * GANTRY
        const top = this.track.heightAt(a)
        L.set(3 + i, [a, top + 7.5, 0], [0, 0, 10], [0.5, 0, 0], 1.1 * theme * (1 - smoothstep(Math.abs(a - x), 15, GANTRY)))
        const b = first + (i - 0.5) * GANTRY + (x - first > GANTRY / 2 ? GANTRY : 0)
        L.set(5 + i, [b, this.track.heightAt(b) + 1, 18], [0, 11, 0], [0.55, 0, 0], 0.62 * theme * (1 - smoothstep(Math.abs(b - x), 16, GANTRY)))
      }
      return
    }
    // Garaj: ko'ndalang chiziq kapotdan tomgacha yuradi. Eshik ro'parasida chiroq yo'q: u tekis yuzada katta oq dog' bo'lib ko'rinardi.
    let over: number
    let bright = 1.25
    if (intro < 1) {
      over = lerp(8.5, -5, smoothstep(intro, 0.02, 0.52))
      this.sweep = this.clock
    } else {
      const phase = (((this.clock - this.sweep) * this.car.strip) / 11) % 1
      const p = clamp(phase / 0.62, 0, 1)
      over = lerp(7.5, -7.5, p)
      bright *= smoothstep(p, 0, 0.12) * (1 - smoothstep(p, 0.88, 1))
    }
    L.set(3, [x + over, ground + 4.6, 0], [0, 0, 7], [0.34, 0, 0], bright * theme)
    L.set(4, [x, ground + 7, 0], [0, 0, 7], [0.4, 0, 0], 0)
    L.set(5, [x, ground + 1, 12], [0, 9, 0], [0.42, 0, 0], 0)
    L.set(6, [x, ground, 18], [0, 9, 0], [0.5, 0, 0], 0)
  }
  private sweep = 0

  /** Pol tekisligiga ko'zgu qilingan mashina alohida kichik rasmga chiziladi. */
  /** Orqa ko'rinish ko'zgusi: orqaga qaragan kichik kamera. Har kadrda shart emas, ko'zga bilinmaydi. */
  private renderBehind(x: number, y: number, angle: number): void {
    const cockpit = this.cabin?.cockpit
    if (!cockpit?.group.visible || (this.behindAt = (this.behindAt + 1) % (this.quality === 'high' ? 2 : this.quality === 'medium' ? 3 : 5))) return
    const { renderer, rearEye, car } = this
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    rearEye.position.set(x - 2.6 * c - 1.1 * s, y - 2.6 * s + 1.1 * c, 0)
    rearEye.up.set(-s, c, 0).transformDirection(this.table)
    this.gaze.set(rearEye.position.x - c, rearEye.position.y - s - 0.07, 0).applyMatrix4(this.table)
    rearEye.position.applyMatrix4(this.table)
    rearEye.lookAt(this.gaze)
    const shadows = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    car.root.visible = false
    renderer.setRenderTarget(cockpit.behind)
    renderer.clear()
    renderer.render(this.scene, rearEye)
    renderer.setRenderTarget(null)
    car.root.visible = true
    renderer.shadowMap.autoUpdate = shadows
  }

  private renderReflection(x: number, ground: number, slope: number, onRoad: boolean): void {
    const u = this.terrain.uniforms
    const { renderer, car } = this
    // Aks faqat jilolangan yoki ho'l yerda kerak: quruq xaritada ikkinchi chizish bo'lmaydi.
    const shiny = !!this.hall || onRoad && [x - 3, x, x + 3].some((at) => this.terrain.looks[this.track.surfaceAt(at)].gloss > 0.3 || SKIN.wet.value * (1 - SKIN.white.value) > 0.3)
    u.mirrorOn.value = QUALITY[this.quality].reflection > 0 && shiny ? 1 : 0
    // Xona materiallari oldindan yig'iladi, shuning uchun ularning o'z sozlamasi bor.
    if (this.hall) this.room(this.hall).mirror.mirrorOn.value = u.mirrorOn.value
    if (!u.mirrorOn.value) return
    const l = Math.hypot(slope, 1)
    const nx = -slope / l
    const ny = 1 / l
    const d = nx * x + ny * ground
    this.mirror.set(1 - 2 * nx * nx, -2 * nx * ny, 0, 2 * nx * d, -2 * nx * ny, 1 - 2 * ny * ny, 0, 2 * ny * d, 0, 0, 1, 0, 0, 0, 0, 1)
    this.lights.upload(this.mirror)
    const shadows = renderer.shadowMap.enabled
    this.mirrorScene.add(car.root)
    car.reflect(true)
    car.root.matrixAutoUpdate = false
    car.root.matrix.multiplyMatrices(this.mirror, this.table)
    car.root.updateMatrixWorld(true)
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(this.target)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    this.camera.layers.disable(INSIDE)
    renderer.render(this.mirrorScene, this.camera)
    this.camera.layers.enable(INSIDE)
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate = shadows
    this.scene.add(car.root)
    car.reflect(false)
    car.root.matrix.copy(this.table)
    car.root.updateMatrixWorld(true)
  }

  /** share — 1/60 soniyaga nisbatan kadr ulushi: pauzada chang chiqmaydi, sekin takrorda kam chiqadi. */
  private emitDust(s: SimState, share: number, parked: boolean): void {
    const { smoke } = this.car
    if (smoke === 'rainbow') this.puff.setHSL((this.clock * 0.35) % 1, 1, 0.6)
    else if (Array.isArray(smoke)) this.puff.lerpColors(...smoke, Math.random())
    else if (smoke) this.puff.copy(smoke)
    if (parked) {
      // Garajda tutun faqat uni tanlayotganda ko'rinadi.
      if (smoke && this.showing === 'smoke' && Math.random() < 0.55 * share) {
        const side = this.turn
        this.dust.emit(s.rear.x - Math.cos(side) * 0.2, s.rear.y - 0.26, -Math.cos(side) * 1.6, 0.7, this.puff, 1.6)
      }
      return
    }
    for (const w of [s.front, s.rear]) {
      if (!w.contact) continue
      // Yumshoq yer yurganda ham changiydi, ho'l yer sachraydi.
      const { natural } = SURFACES[w.surface]
      const snowy = SKIN.white.value > 0.5
      const wet = !snowy && !!this.theme && (this.terrain.looks[w.surface].gloss > 0.9 || SKIN.wet.value > 0.6)
      const slip = Math.abs(w.slip)
      const rate = Math.min(0.9, (slip > 1.2 ? slip * 0.12 : 0) + (wet ? Math.abs(s.speed) * 0.034 : natural || snowy ? Math.abs(s.speed) * 0.022 : 0))
      if (Math.random() < rate * share) this.dust.emit(w.x - 0.15, w.y - 0.28, s.speed * 0.25 - Math.sign(s.speed) * 0.8, wet ? 1.3 : 0.5, snowy ? POWDER : wet && SKIN.wet.value > 0.6 ? SPRAY : this.dusts[w.surface], 1, s.z)
      // Rangli tutun: g'ildirak sirpanganda quyuq, oddiy yurganda ingichka iz.
      if (smoke && w === s.rear && Math.random() < Math.min(0.9, 0.12 + slip * 0.3) * Math.min(1, Math.abs(s.speed) * 0.4 + slip) * share)
        this.dust.emit(w.x - 0.2, w.y - 0.26, s.speed * 0.2 - 0.6, 0.5, this.puff, 1.5, s.z)
    }
  }

  private resize(): void {
    this.stale = false
    const w = this.canvas.clientWidth || 1
    const h = this.canvas.clientHeight || 1
    const q = QUALITY[this.quality]
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.touch ? q.phoneRatio : q.pixelRatio) * this.scale)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.sizeTargets()
  }

  /** Aks va chang o'lchami rasm o'lchamiga bog'liq. */
  private sizeTargets(): void {
    const { reflection } = QUALITY[this.quality]
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    this.terrain.uniforms.resolution.value.copy(size)
    if (this.post) this.post.lean = this.scale < 1
    this.post?.resize(size.x, size.y)
    if (reflection > 0) this.target.setSize(Math.max(4, Math.round(size.x * reflection)), Math.max(4, Math.round(size.y * reflection)))
    this.dust.setScale(size.y, this.camera.aspect < 1 ? 44 : 32)
  }
}
