import { loadBuilt } from './world/blender.ts'
import { SOLO } from './place.ts'
import { BRAND, CARS, CAR_KEYS, dailyCourse, PROVING, routeById, raceTrim, ROUTES, RUN_LIMIT, STAR, STAR_COINS, starCoins, starsFor, runCoins, upgraded, type CarKey, type CarSpec, type Levels, type MapId, type Stat, type Style } from '@sr/content'
import { cleanFriendCode, FRAME_HZ, FRIEND_GIFT, PRIZES, type Frame, type Row } from '@sr/net'
import { botInput, decodeReplay, DEFAULT_TUNING, DT, encodeReplay, generateTrack, grabs, placeRockets, provingTrack, Recorder, ReplayRun, Simulation, type RocketSpot, type Input, type Replay, type SimState, type Tuning } from '@sr/sim'
import { showAd } from './ads.ts'
import { challengeText, Duel, fits, fromToday, sharing, type Challenge } from './duel.ts'
import { CrashWatch, type Crash } from './crash.ts'
import { Film } from './film.ts'
import { parseWish } from './world/climate.ts'
import { loadModel } from './car/model.ts'
import { GhostCar } from './ghostCar.ts'
import { clock, ending, endTitle, Hud } from './hud.ts'
import { Info } from './info.ts'
import { Controls } from './input.ts'
import { decimal, money, t } from './lang/index.ts'
import { Menu } from './menu.ts'
import { Call, FriendsSheet } from './online/friends.ts'
import { Lobby } from './online/lobby.ts'
import { Online } from './online/online.ts'
import type { NetRace } from './online/race.ts'
import { RivalCar } from './online/rivalCar.ts'
import { DAILY_ID, Save } from './save.ts'
import { music, tuneOf } from './sound/music.ts'
import { Sound } from './sound/sound.ts'
import { Sync } from './account/sync.ts'
import { onlineTicket, signedIn } from './account/accounts.ts'
import { AccountSheet } from './account/sheet.ts'
import { awake, buzz, fill, isUpright, keepStore, onUpright } from './handset.ts'
import { goals } from './stars.ts'
import { store } from './store.ts'
import { Premium } from './premium.ts'
import { Swap } from './swap.ts'
import { Tape } from './tape.ts'
import { gauge, gaugeDesk, Pacer } from './power.ts'
import { capture, createPose, INTRO_S, View, type Pose, type Quality } from './view.ts'

/** Xaritaga chiqqanda kameraning orqaga chekinishi: garage 0,45 dan 0 gacha, soniya. */
const LEAVE_S = 1.8
/** Qora pardaning yopilishi, ms (style.css dagi bilan bir xil). */
const CURTAIN_MS = 220

interface Course {
  /** Rekord shu nom bilan yoziladi; bo'sh — yozilmaydi. */
  id: string
  map: MapId
  seed: number
  length: number
  hard: number
  bonus: number
  /** Kunlik trassada mashina hammaga bir xil. */
  ride?: { car: CarKey; levels: Levels }
  /** Do'stning yozuvi: o'z arvohimiz o'rnida u yuradi. */
  rival?: Challenge
}

const daily = (): Course => {
  const d = dailyCourse(Date.now())
  return { ...d, id: DAILY_ID + d.day, ride: { car: d.car, levels: d.levels } }
}

/** Kunlik trassa qaysi kunniki; boshqa yo'llarda — null. */
const dayOfCourse = (c: Course) => (c.id.startsWith(DAILY_ID) ? Number(c.id.slice(DAILY_ID.length)) : null)
/** Onlayn poygada bir kadrda ko'pi bilan shuncha qadam: sahifa orqada qolgan bo'lsa, vaqt bir necha kadrda quvib yetiladi. */
const CATCH_UP = 600
/** Poygada shuncha yurmagan o'yinchiga mukofot berilmaydi. */
const PRIZE_M = 100
/** Raqibdan yoki arvohdan necha metr oldinda (+) yoki orqada (−). */
const ahead = (m: number) => `${m > 0 ? '+' : m < 0 ? '−' : ''}${money(Math.abs(m))} ${t('m')}`
/** Serverga yuboriladigan joy: kuzov va ikki g'ildirak. */
const placeOf = ({ chassis: c, front: f, rear: r, z, yaw }: SimState): Frame['v'] => [c.x, c.y, c.angle, f.x, f.y, r.x, r.y, z, yaw]
/** Arvoh yo'li tugagach shuncha soniyada so'nadi. */
const FADE_S = 1.2

/** `greet` — ochilgan akkaunt: garajda qisqa salom chiqadi. `said` — salom o'rniga aytiladigan gap. */
export async function startGame(greet = '', said = ''): Promise<void> {
  document.title = BRAND.name
  const params = new URLSearchParams(location.search)
  const save = new Save()
  save.premium = (season) => !!signedIn()?.pass?.includes(season)
  save.given = () => signedIn()?.cars ?? []
  save.collect()
  let bot = params.has('bot')
  // Manzildagi urug' — sinov trassasi: rekordi alohida, yangi yo'l ochmaydi.
  const wanted = Number(params.get('seed'))
  const map = routeById(params.get('map') ?? '')
  const custom: Course | null = Number.isInteger(wanted) && wanted > 0 && wanted < 2 ** 31
    ? { id: `seed:${wanted}`, map: map.id, seed: wanted, length: map.length, hard: map.hard, bonus: 1 } : null
  const flat = params.get('map') === PROVING.id
  const chosen = (): Course => flat || (save.proving && !custom) ? { ...PROVING, seed: 0, hard: 0, bonus: 1 } : custom ?? { ...save.route, map: save.route.id }
  const build = (c: Course) => c.id === PROVING.id ? provingTrack(c.length) : generateTrack(c.seed, c.length, c.hard, c.map)
  const forced = import.meta.env.DEV && CAR_KEYS.includes(params.get('car') as CarKey) ? (params.get('car') as CarKey) : null

  await loadBuilt((params.get('q') ?? store.get('quality')) === 'low')
  let course = chosen()
  let track = build(course)
  let key: CarKey = forced ?? save.data.car
  /** Sozlamadagi muzika balandligini eshitib ko'rish uchun qolgan vaqt, soniya. */
  let sample = 0
  let levels = save.levels(key)
  /** Onlayn poygada hammaning mashinasi birdek pasaytirilgan. */
  const spec = (k: CarKey, l: Levels): CarSpec => (race ? raceTrim(upgraded(CARS[k], l)) : upgraded(CARS[k], l))
  let car: CarSpec = upgraded(CARS[key], levels)
  let tuning: Tuning = { ...DEFAULT_TUNING }
  let sim = new Simulation({ track, car, tuning })
  let recorder = new Recorder(track, CARS[key], levels)
  let tape = new Tape(track, sim)
  let paused = false
  let reported = false
  /** Shu yurishdagi avariyalar: takror ko'rishda ham o'sha lahzada, o'shanday buziladi. */
  let crashes: { tick: number; how: Crash }[] = []
  const watch = new CrashWatch()
  let tuned = false
  /** Bu yurishda necha marta davom etilgan: birinchisi tekin, keyingilari reklama evaziga. */
  let revivals = 0
  let banked = 0
  let bankedGems = 0
  let longestAir = 0
  /** Kuzov yerga oxirgi tekkan paytdagi havo hisobi: parvoz shundan keyin sanaladi. */
  let touched = 0
  const flight = () => sim.state.airborne - touched
  let hold = 0
  let accumulator = 0
  /** Onlayn poyga; null — yakka yurish. */
  let race: NetRace | null = null
  /** Poyga boshidan o'tgan fizika qadamlari: yurish tugagach ham sanaladi. */
  let raceTicks = 0
  let sentAt = 0
  /** Poyga yo'lidagi to'r raketalari. */
  let rockets: RocketSpot[] = []
  let aiming = false
  /** Sinov yo'lidagi o'lchov: mashina qo'zg'algan payt va belgilarga yetgan vaqti, soniya. */
  let trial = { from: -1, top: 0, at: new Map<string, number>() }
  const MARKS: [name: string, done: (s: SimState) => boolean][] = [
    ['0–100', (s) => s.speed >= 100 / 3.6], ['0–200', (s) => s.speed >= 200 / 3.6], [`0–300`, (s) => s.speed >= 300 / 3.6], ['400', (s) => s.distance >= 400], ['1000', (s) => s.distance >= 1000],
  ]
  const trialRows = (all = false): [string, string][] => [
    [t('Eng yuqori'), `${Math.round(trial.top)} ${t('km/soat')}`],
    ...MARKS.filter(([name]) => all || trial.at.has(name) || name === '0–100').map(([name]): [string, string] => [`${name} ${t(name.includes('–') ? 'km/soat' : 'm')}`, trial.at.has(name) ? t('{n} s', { n: decimal(trial.at.get(name)!, 2) }) : '–']),
  ]

  const prev = createPose()
  const next = createPose()
  const canvas = document.getElementById('view') as HTMLCanvasElement
  const coarse = matchMedia('(pointer: coarse)').matches
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  // Garaj 1 dan 0 gacha: kamera menyudan yo'lga ko'chadi. intro — birinchi ochilishdagi chiroq sahnasi.
  let inMenu = !bot && params.get('drive') === null
  await loadModel(key)
  // Grafika darajasi: avtomatik rejimda telefon kuchiga qarab tanlanadi, yo'lda esa kadrlar soniga moslanadi.
  const grades: Quality[] = ['low', 'medium', 'high']
  let choice = (params.get('q') ?? store.get('quality') ?? 'auto') as Quality | 'auto'
  if (choice !== 'auto' && !grades.includes(choice)) choice = 'auto'
  let pacer = new Pacer('high', 'high', 1)
  /** Tanlangan daraja o'zgarmaydi, qurilma ulgurmasa faqat tiniqlik pasayadi. */
  let keeper = new Pacer('high', 'high', undefined, true)
  const auto = (gpu: string) => {
    const { deviceMemory: memory, hardwareConcurrency: cores } = navigator as Navigator & { deviceMemory?: number }
    return coarse ? Pacer.parse(store.get('power'), gauge({ gpu, memory, cores })) : new Pacer(gaugeDesk(gpu, memory), 'high', 1)
  }
  const view = new View(canvas, track, key, car, coarse, inMenu, (gpu) => { pacer = auto(gpu); return choice === 'auto' ? pacer.level : choice }, save.style(key))
  /** Hozirgi sozlamani ko'rinishga va sozlash oynasiga qo'yadi. */
  const regrade = (now = true) => {
    if (choice === 'auto') view.setQuality(pacer.level, pacer.scale, now)
    else view.setQuality(choice, keeper.scale)
    hud.setQualityChoice(choice, coarse ? pacer.level : null)
    if (coarse) store.set('power', String(pacer))
  }
  let garage = inMenu ? 1 : 0
  let intro = calm || !inMenu || params.get('intro') === '0' ? 1 : 0

  // Arvoh: rekord yoki do'st yozuvi ikkinchi dunyoda biz bilan bir qadamda qayta haydaladi.
  let ghostOn = store.get('ghost') !== 'off'
  let ghost: { run: ReplayRun; prev: Pose; next: Pose; power: number; live: boolean } | null = null
  let ghostModel = ''
  const own = (c: Course): Challenge | null => {
    const saved = c.id ? decodeReplay(save.ghost(c.id) ?? '') : null
    return saved && fits(saved.replay, c) ? saved : null
  }
  const setGhost = () => {
    ghost?.run.sim.free()
    ghost = null
    const from = course.rival ?? (bot ? null : own(course))
    if (!ghostOn || inMenu || !from) { view.setGhost(null); ghostModel = ''; return }
    const run = new ReplayRun(from.replay, track)
    ghost = { run, prev: createPose(), next: createPose(), power: 1, live: true }
    capture(ghost.prev, run.sim.state)
    capture(ghost.next, run.sim.state)
    if (ghostModel === from.replay.car) return
    ghostModel = from.replay.car
    const who = CAR_KEYS.find((k) => CARS[k].id === ghostModel)!
    const spec = run.sim.vehicle.car
    view.setGhost(null)
    view.wait(loadModel(who).then(() => { if (ghostModel === CARS[who].id) view.setGhost(new GhostCar(who, spec)) }))
  }
  const stepGhost = () => {
    if (!ghost?.live) return
    capture(ghost.prev, ghost.run.sim.state)
    ghost.live = ghost.run.step()
    ghost.run.sim.events.length = 0
    capture(ghost.next, ghost.run.sim.state)
  }

  const isTuned = (t: Tuning) => Object.values(t).some((v) => Math.abs(v - 1) > 0.001)
  /** Vazifalar hisobi: yurish davomida yig'iladi, tanga bilan birga yoziladi. */
  let tally: Partial<Record<Stat, number>> = {}
  let counted = 0
  const plus = (k: Stat, v = 1) => { tally[k] = (tally[k] ?? 0) + v }
  /** Yig'ilgan tangani hamyonga o'tkazadi. Sozlangan mashina va bot tanga yig'maydi. */
  const earned = () => (tuned || bot ? 0 : runCoins(sim.state.coins, course.bonus))
  const gems = () => (tuned || bot ? 0 : sim.state.gems)
  /** Shu yurishda bajarilgan missiyalarning bali. */
  let scored = 0
  const bank = () => {
    const total = earned()
    if (total > banked || gems() > bankedGems) save.earn(Math.max(0, total - banked), Math.max(0, gems() - bankedGems))
    bankedGems = Math.max(bankedGems, gems())
    if (!tuned && !bot && !track.proving && sim.state.time > 0) {
      const metres = Math.floor(Math.min(sim.state.distance, course.length))
      if (metres > counted) plus('metres', metres - counted)
      if (total > banked) plus('coins', total - banked)
      counted = Math.max(counted, metres)
      if (Object.keys(tally).length) {
        save.count(tally)
        scored += save.progress(tally).done.reduce((n, m) => n + m.xp, 0)
      }
      tally = {}
    }
    banked = Math.max(banked, total)
  }
  const restart = () => {
    bank()
    scored = 0
    view.pass(tape.track.map, sim.state.tick * DT) // osmon to'xtagan soatidan davom etadi
    sim.free()
    sim = new Simulation({ track, car, tuning: race ? { ...DEFAULT_TUNING } : tuning })
    recorder = new Recorder(track, CARS[key], levels, race !== null)
    tape = new Tape(track, sim)
    paused = reported = false
    revivals = 0
    tuned = !race && isTuned(tuning)
    raceTicks = 0
    trial = { from: -1, top: 0, at: new Map() }
    aiming = false
    hauled = false
    purse = 0
    longestAir = touched = hold = accumulator = banked = bankedGems = counted = 0
    crashes = []
    watch.reset()
    view.crash = null
    tally = {}
    view.party.stop()
    capture(prev, sim.state)
    capture(next, sim.state)
    view.snap(next)
    setGhost()
    sound.reset()
    hud.hideModal()
    hud.reset(course.length, car.top * 3.6)
  }
  /** Yo'lga chiqishga ruxsat: kunlik trassada har start bitta urinish oladi. */
  const admit = (c: Course) => { const day = dayOfCourse(c); return day === null || save.enter(day) }
  /** Kunlik trassada qolgan urinishlar; boshqa yo'llarda — null, chegara yo'q. */
  const tries = () => { const day = dayOfCourse(course); return day === null ? null : save.tries(day) }
  /** Yulduz beriladigan yurishmi: xaritaning o'z yo'li, sozlanmagan mashina, yakka haydash. */
  const starry = () => (tuned || bot || race ? undefined : ROUTES.find((r) => r.id === course.id))
  const goalRow = (fresh = 0) => { const r = starry(); return r ? goals(r, save.stars(r.id), fresh) : '' }
  /** Tanga yulduzi yo'lda ham aytiladi: bir marta, chegaradan o'tilganda. */
  let hauled = false
  let purse = 0
  const watchHaul = () => {
    if (hauled || sim.state.coins === purse) return
    purse = sim.state.coins
    const r = starry()
    if (!r || save.stars(r.id) & STAR.coins || sim.haul() < STAR_COINS) return
    hauled = true
    hud.tell('wallet', t('Tanga yulduzi: endi marraga yeting'), 'good')
  }
  /** O'yinchi bosgan qayta start. */
  const retry = () => { if (!moving && admit(course)) restart() }
  const setCar = (k: CarKey, to: Levels, style: Style = save.style(k)) => {
    key = k
    levels = [...to]
    car = spec(k, levels)
    view.setCar(k, car, style)
  }
  const loadCar = (k: CarKey) => {
    setCar(k, save.levels(k))
    restart()
  }
  /** Oxirgi nazorat nuqtasidan (u bo'lmasa, boshidan) davom etish. Rekordga hisoblanadi, arvoh va kunlik reytingga esa faqat uzluksiz yurish kiradi. */
  const revive = () => {
    if (track.proving) return retry()
    if (!reported || race || sim.state.status === 'finished') return
    const old = sim
    sim = old.resume()
    old.free()
    recorder.resume()
    tape.cut(sim)
    revivals++
    paused = reported = false
    hold = accumulator = 0
    watch.reset()
    capture(prev, sim.state)
    capture(next, sim.state)
    view.snap(next)
    sound.reset()
    hud.hideModal()
  }
  // Garaj va xarita — ikki xil dunyo: almashish qora parda ortida bo'ladi.
  const curtain = document.getElementById('curtain')!
  let moving = false
  /** wait — parda yopilguncha, soniya: mashina garajdan chiqib ulgursin. behind — parda tugmalar ortida, menyu ko'rinib turadi. */
  const travel = async (change: () => void, wait = 0, behind = false) => {
    if (moving) return
    moving = true
    if (wait) await new Promise((done) => setTimeout(done, wait * 1000))
    curtain.classList.toggle('behind', behind)
    curtain.classList.add('on')
    await new Promise((done) => setTimeout(done, CURTAIN_MS))
    change()
    view.held = true
    await view.ready().catch(console.error)
    moving = view.held = false
    curtain.classList.remove('on')
    outside()
  }
  /** Garajdan tashqarida menyuda tanlangan xarita turadi. O'zgargan bo'lsa, manzara parda ortida almashadi. */
  const outside = () => {
    if (!inMenu || moving) return
    const to = chosen()
    const next = queued
    queued = null
    if (sameRoad(to, course)) { if (next) drive(next); return }
    queued = next
    void travel(settle, 0, true)
  }
  const sameRoad = (a: Course, b: Course) => a.map === b.map && a.seed === b.seed && a.length === b.length && a.hard === b.hard
  /** Garajdagi trassa — menyuda tanlangani. */
  const settle = () => {
    const to = chosen()
    if (!sameRoad(to, course)) track = build(to)
    course = to
    restart()
    view.setWorld(track, true)
  }
  /** Manzara almashayotganda bosilgan «Haydash»: tugashi bilan bajariladi. */
  let queued: Course | null = null
  /** Yo'lga chiqish: trassa, mashina va kamera. Qora parda ortida chaqiriladi. */
  const setOff = (to: Course, ride: { car: CarKey; levels: Levels; style?: Style }) => {
    inMenu = false
    if (!sameRoad(to, course)) track = build(to)
    course = to
    setCar(ride.car, ride.levels, ride.style)
    restart()
    view.setWorld(track, false)
    for (const r of race?.rivals ?? []) {
      const at = new Simulation({ track, car: spec(r.entry.car, r.entry.levels) })
      r.place(placeOf(at.state))
      at.free()
    }
    view.setRivals([])
    const now = race
    if (now) view.wait(Promise.all(now.rivals.map((r) => loadModel(r.entry.car))).then(() => { if (race === now) view.setRivals(now.rivals.map((r) => new RivalCar(r, now.twin(r.entry)))) }))
    intro = 1
    garage = calm ? 0 : 0.45
    hud.menu(false)
    hud.teach(!Object.keys(save.data.best).length)
    rockets = race ? placeRockets(track) : []
    view.moveRockets(null, new Set(), [], 0, 0)
    hud.race(race && [...race.rivals.map((r) => r.entry.slot), race.me.slot])
  }
  const drive = (to: Course = chosen()) => {
    if (inMenu && moving && !view.leaving) { queued = to; return }
    if (!inMenu || moving || !admit(to)) return
    fill()
    menu.hide()
    sound.play('starter', 0.5)
    const ride = to.ride ?? { car: key, levels: save.levels(key) }
    void sound.car(ride.car, upgraded(CARS[ride.car], ride.levels))
    void travel(() => setOff(to, ride), view.leave())
  }
  /** Onlayn poyga boshlanyapti: garajdan ham, oldingi poyganing natija oynasidan ham shu yerga kelinadi. */
  const enter = async (to: NetRace) => {
    while (moving) await new Promise((done) => setTimeout(done, 40))
    if (online.race !== to) return
    lobby.hide()
    menu.hide()
    sound.play('starter', 0.5)
    const { car: k, levels: l } = to.ride
    void sound.car(k, upgraded(CARS[k], l))
    await travel(() => {
      bank()
      race = to
      setOff({ id: '', ...to.course }, to.ride)
    }, inMenu ? view.leave() : 0)
  }
  /** `room` — do'st chaqirgan xona: garajga qaytib, darrov shu xonaga kiriladi. */
  const toMenu = (stay = false, room = '') => {
    if (moving) return
    bank() // parda yopilguncha sahifa yopilsa ham tanga hamyonda
    if (!stay) { online.leave(); online.drop('lobby') }
    void travel(() => {
      inMenu = true
      bank()
      race = null
      online.race = null
      view.setRivals([])
      view.moveRockets(null, new Set(), [], 0, 0)
      hud.rockets(0)
      hud.targets(null)
      hud.caught(0)
      hud.trial(null)
      hud.race(null)
      if (!forced) setCar(save.data.car, save.levels(save.data.car))
      settle()
      if (choice === 'auto' && coarse && pacer.climb()) regrade()
      view.arrive()
      garage = intro = 1
      hud.menu(true)
      menu.show()
      if (room) lobby.show(room)
      else if (stay) lobby.show()
    })
  }
  const pause = () => {
    if (paused || reported || inMenu || moving) return
    if (race) return hud.asking ? hud.hideModal() : hud.showLeave() // poyga to'xtamaydi, faqat so'raydi
    paused = true
    hud.showPause(tries(), goalRow())
  }
  const resume = () => {
    paused = false
    accumulator = 0
    hud.hideModal()
  }

  /** Do'stning yurishi: yo'l bizda ochiq bo'lsa, rekord ham yoziladi; bugungi trassa bo'lsa, mashina ham o'shaniki. */
  const against = (rival: Challenge): Course => {
    const { replay: r } = rival
    if (fromToday(r)) return { ...daily(), rival }
    const route = ROUTES.find((x) => fits(r, { ...x, map: x.id }) && !save.locked(x))
    return route ? { ...route, map: route.id, rival } : { id: '', map: r.map ?? 'vodiy', seed: r.seed, length: r.length, hard: r.hard, bonus: 1, rival }
  }
  /** Jadvaldagi natija ustuni. */
  const outcome = (r: Row) => {
    const at = t('{n} m', { n: money(r.metres) })
    return r.result === 'finished' ? clock(r.ms / 1000) : r.result === 'crashed' ? `${at}, ${t('agʻdarildi')}` : r.result === 'empty' ? `${at}, ${t('toʻxtadi')}` : r.result === 'left' ? t('chiqib ketdi') : r.result === 'out' ? t('hisoblanmadi') : `${at}, ${t('yoʻlda')}`
  }
  /** Poyga jadvali: o'z yurishimiz tugagach ochiladi va qolganlar kelgani sari yangilanadi. */
  const showRace = () => {
    if (!race || !reported) return
    const s = sim.state
    const { rows, final, dead } = race
    const place = rows.findIndex((r) => r.id === race!.me.id) + 1
    const mine = rows[place - 1]
    const notes: string[] = []
    if (dead) notes.push(t('Server bilan aloqa uzildi, bu poyga hisoblanmadi. Yoʻlda yigʻgan tangangiz hamyonda.'))
    else if (online.link.state === 'lost') notes.push(t('Aloqa uzildi, qayta ulanmoqda…'))
    else if (final && mine) {
      if (!race.paid && mine.metres >= PRIZE_M && mine.result !== 'out') {
        race.paid = true
        const prize = Math.min(RUN_LIMIT - earned(), Math.round(PRIZES[place - 1] * (race.humans > 1 ? 1 : 0.5)))
        save.earn(prize)
        save.count({ races: 1, wins: place === 1 ? 1 : 0 })
        prized = prize
        if (place === 1 && !calm) view.party.start(s.chassis.x, s.chassis.y, 4)
      }
      if (mine.result === 'out') notes.push(t('Yurish server tekshiruvidan oʻtmadi, shuning uchun hisoblanmadi.'))
      if (race.paid) notes.push(earned() ? t('Mukofot {n} tanga, yoʻldan {m}.', { n: money(prized), m: money(earned()) }) : t('Mukofot {n} tanga.', { n: money(prized) }))
    } else notes.push(t('Qolganlar hali yoʻlda.'))
    const left = online.startsAt === null ? 0 : Math.ceil((online.startsAt - performance.now()) / 1000)
    if (final && left > 0) notes.push(t('Keyingi poyga {n} soniyadan keyin.', { n: left }))
    const title = final && mine && !dead ? t('{n}-oʻrin', { n: place }) : endTitle(ending(s))
    hud.showRace({
      title, note: notes.join(' '),
      rows: rows.map((r, i) => ({ place: i + 1, name: race!.label(r.id), slot: r.slot, value: outcome(r), me: r.id === race!.me.id })),
      buttons: [...(online.room && !dead ? [['again', t(online.mayStart ? 'Yana poyga' : 'Xonaga qaytish')] as [string, string]] : []), ['garage', t('Garaj')]],
    })
  }
  let prized = 0
  /** Yurish tugadi: rekord va arvoh yoziladi, oynadagi izoh tayyorlanadi. */
  const report = () => {
    reported = true
    const before = new Set(save.tasks().filter((x) => x.ready).map((x) => x.ladder.stat))
    if (sim.state.status === 'finished' && !track.proving) plus('finishes')
    if (dayOfCourse(course) !== null) plus('daily')
    bank()
    if (race) return showRace()
    const s = sim.state
    if (track.proving) return hud.showTrial(trialRows(true))
    const won = s.status === 'finished'
    const counts = !tuned && !bot && course.id !== ''
    const clean = counts && !revivals
    const metres = Math.floor(Math.min(s.distance, course.length))
    const record = counts && save.record(course.id, metres)
    const replay = recorder.finish()
    const mine = own(course)
    const faster = clean && (!mine || metres > mine.metres || (metres === mine.metres && replay.ticks < mine.replay.ticks))
    if (faster) save.keepGhost(course.id, encodeReplay(replay, metres))
    const notes: string[] = []
    if (tuned) notes.push(t('Sozlama oʻzgartirilgan: tanga va rekord yozilmadi.'))
    else if (revivals) {
      if (record) notes.push(t('Yangi rekord.'))
      if (course.rival) notes.push(t('Davom etilgan yurish doʻst bilan solishtirilmaydi.'))
      else if (dayOfCourse(course) !== null) notes.push(t('Davom etilgan yurish kunlik reytingga yuborilmaydi.'))
    }
    else if (course.rival) {
      const { metres: theirs, replay: r } = course.rival
      const lead = metres - Math.min(theirs, course.length)
      const time = r.ticks * DT - s.time
      const name = course.rival.name ?? t('Doʻstingiz')
      if (lead) notes.push(lead > 0 ? t('Siz {n} m uzoqroq yurdingiz (raqib: {name}).', { n: money(lead), name }) : t('{name} sizdan {n} m uzoqroq yurgan.', { n: money(-lead), name }))
      else if (won) notes.push(time > 0 ? t('Siz {time} tezroq yetdingiz (raqib: {name}).', { time: clock(time), name }) : t('{name} sizdan {time} tezroq yetgan.', { time: clock(-time), name }))
      else notes.push(t('{name} bilan teng masofa.', { name }))
    } else if (record) notes.push(t('Yangi rekord.'))
    else if (faster && won && mine) notes.push(t('Marraga eng tez yetishingiz.'))
    const starred = won ? starry() : undefined
    const won3 = starred ? save.award(starred, starsFor(starred, s.time, sim.haul())) : 0
    if (won3) notes.push(t('Yulduz mukofoti: +{n} tanga.', { n: money(starCoins(starred!, won3)) }))
    // Bu yurish to'ldirgan vazifalar: mukofoti garajda olinadi.
    const fresh = tuned || bot ? [] : save.tasks().filter((x) => x.ready && !before.has(x.ladder.stat))
    if (fresh.length) notes.push(t('Vazifa bajarildi, mukofoti garajda.'))
    if (scored) notes.push(t('Missiya bajarildi: +{n} ball.', { n: scored }))
    if (tries() === 0) notes.push(t('Bugungi urinishlar tugadi, yangi trassa ertaga.'))
    hud.showResult(s, {
      longestAir, note: notes.join(' '), coins: earned(), gems: gems(),
      chance: won ? null : revivals ? 'ad' : 'free', from: sim.checkpointAt, share: !tuned && !bot && own(course) !== null, tries: tries(), goals: goalRow(won3),
    })
    // Kunlik trassa: o'yinchi rozi bo'lgan bo'lsa, yaxshilangan natija umumiy reytingga ketadi.
    const day = dayOfCourse(course)
    if (faster && day !== null && sharing()) {
      const run = sim
      void online.submit(day, encodeReplay(replay, metres)).then((text) => { if (sim === run && reported) hud.addNote(text) })
    }
  }

  const part = Number(store.get('engine') ?? '')
  const loudness = store.get('engine') !== null && part >= 0 && part <= 1 ? part : 0.55
  const sound = new Sound(store.get('sound') === 'off', loudness)
  const toggleSound = () => {
    sound.mute(sound.on)
    store.set('sound', sound.on ? 'on' : 'off')
    music.mute(!sound.on)
    hud.setSound(sound.on)
    sound.play('tick', 0.5)
  }

  const ui = document.getElementById('ui')!
  const hud = new Hud(ui, {
    restart: retry, pause, resume, garage: () => toMenu(),
    online: () => lobby.show(),
    friends: () => friends.show(),
    info: () => info.show(),
    account: () => account.show(),
    aim: () => aim(!aiming),
    fire: (id) => shoot(id),
    again() {
      if (online.mayStart) online.start()
      else toMenu(true)
    },
    tune(to) {
      tuning = to
      if (isTuned(to)) tuned = true
      Object.assign(sim.vehicle.tuning, to)
      sim.vehicle.applyTuning()
    },
    quality(q) {
      choice = q
      keeper = new Pacer('high', 'high', undefined, true)
      store.set('quality', q)
      pacer.rest()
      regrade()
    },
    mute: toggleSound,
    lens(l) {
      store.set('camera', l)
      view.lens = l
      hud.setLens(l)
    },
    wish(w) {
      store.set('weather', `${w.air} ${w.hour}`)
      view.setWish(w)
    },
    engine(part) {
      store.set('engine', String(part))
      sound.setEngine(part)
    },
    music(part) {
      store.set('music', String(part))
      music.setPart(part)
      sample = 4
    },
    revive() { if (!revivals) revive() },
    ad() {
      const run = sim
      void showAd(hud.slot).then((end) => {
        if (sim !== run || !reported) return
        if (end === 'watched') revive()
        else if (end === 'none') hud.noAd()
      })
    },
    film() {
      if (!paused && !reported) return
      hud.filming(true)
      film.show(tape, !reported)
      if (reported) { tape.seek(0); view.snap(tape.next) }
      sound.reset()
    },
    duel: () => duel.show(),
    ghost(on) {
      ghostOn = on
      store.set('ghost', on ? 'on' : 'off')
      if (!on) setGhost() // yoqilganda keyingi startdan chiqadi: yarim yo'lda birdan paydo bo'lmaydi
    },
    challenge: () => challengeText(save.ghost(course.id) ?? ''),
  }, tuning)
  hud.setGhost(ghostOn)
  const wish = parseWish(store.get('weather'))
  hud.setWish(wish)
  view.setWish(wish)
  const lens = store.get('camera')
  // O'zi tanlamagan bo'lsa — yondan: sakrashda mashinaning qiyshaygani va qo'nadigan joyi faqat shu yerdan aniq ko'rinadi.
  view.lens = lens === 'seat' || lens === 'solid' ? lens : 'side'
  hud.setLens(view.lens)
  regrade()
  const film = new Film(ui, canvas, BRAND.name, {
    close() {
      view.orbit = null
      view.crash = crashes.at(-1)?.how ?? null
      view.snap(next)
      sound.reset()
      hud.filming(false)
    },
    mood: (m) => view.setMood(m),
    spin: (turn, lift, zoom) => view.spin(turn, lift, zoom),
    follow() {
      view.orbit = null
      view.snap(tape.next)
    },
    photo: () => view.photo(() => view.render(tape.prev, tape.next, tape.alpha, tape, 0, 1, 0)),
  })
  const online = new Online({
    ride: () => ({ car: save.data.car, levels: save.levels(save.data.car), style: save.style(save.data.car) }),
    choose(k) {
      if (!save.owns(k)) return
      save.select(k)
      menu.refresh()
    if (inMenu && !moving) loadCar(k)
    },
    login: () => signedIn()?.login ?? '',
    ticket: onlineTicket,
    enter: (to) => void enter(to),
    race: showRace,
    web(from, to) {
      if (!race || inMenu) return
      const me = race.me.id
      const near = from === me || to === me
      sound.play('purge', near ? 0.7 : 0.2, 0.62)
      sound.play('firework', near ? 0.35 : 0.08, 1.5)
      if (to === me) { hud.tell('rocket', t('{name} raketa otdi!', { name: race.label(from) }), 'bad'); buzz(90) }
      else if (from === me) hud.tell('rocket', race.label(to), 'good')
    },
    about: () => ({ car: save.data.car, best: ROUTES.map((r) => Math.min(r.length, Math.floor(save.best(r.id)))), solo: !inMenu && !race }),
    gifts(count) {
      save.earn(count * FRIEND_GIFT)
      sound.play('coins', 0.6)
      menu.refresh()
    },
    called(name, room) {
      if (race || online.room?.code === room) return // poygadagi odam chalg'itilmaydi
      call.show(name, room)
      sound.play('tick', 0.5)
    },
  })
  const cover = (open: boolean) => { menu.covered = open }
  const lobby = new Lobby(ui, online, cover, () => CAR_KEYS.filter((k) => save.owns(k)))
  const info = new Info(ui, cover)
  const swap = new Swap(ui, cover)
  const premium = new Premium(ui, save, {
    toggle: cover,
    sound: (kind) => sound.play(kind === 'buy' ? 'coins' : 'tick', 0.55),
    changed: () => { menu.refresh(); if (!calm) view.party.start(sim.state.chassis.x, sim.state.chassis.y, 0) },
    preview: (slot, id) => menu.tryPart(slot, id),
    account: () => account.show(),
    car: (k) => { menu.pick(k); if (!calm) view.party.start(sim.state.chassis.x, sim.state.chassis.y, 0) },
  })
  const friends = new FriendsSheet(ui, online, {
    toggle: cover,
    room(act) { lobby.show(); act() },
    best: () => ROUTES.map((r) => Math.floor(save.best(r.id))),
  })
  const call = new Call(ui, (room) => {
    friends.close()
    if (inMenu && !moving) return lobby.show(room)
    if (race || moving) return
    if (film.open) film.close()
    toMenu(false, room) // yakka yurish shu yerda tugaydi, yig'ilgan tanga hamyonga tushadi
  })
  const account = new AccountSheet(ui, () => sync, cover, () => { if (online.friendly) online.forget() }, () => save.data.level, () => save.data.gems)
  const duel = new Duel(ui, save, online, {
    daily: () => drive(daily()),
    challenge: (c) => drive(against(c)),
    toggle(open) { menu.covered = open },
  })
  const menu = new Menu(ui, save, {
    drive: () => drive(), show: (k) => { solo = -1; menu.playing(false); loadCar(k) },
    listen() {
      if (solo >= 0) { solo = -1; return menu.playing(false) }
      if (!sound.on) toggleSound()
      const k = key
      menu.playing(true)
      sound.play('starter', 0.5)
      void sound.car(k, car).then(() => { if (key === k && inMenu) solo = 0 })
    },
    sound(kind) {
      if (kind === 'pick') sound.play('tick', 0.5)
      else if (kind === 'buy') sound.play('coins', 0.6)
      else sound.play('ratchet', 0.5)
    },
    dress: (style) => view.setCar(key, car, style),
    pose: (slot) => view.pose(slot),
    turn: () => view.twist(2.4),
    lens: (id) => { view.shot = id },
    route: () => outside(),
    bought: () => { if (!calm) view.party.start(sim.state.chassis.x, sim.state.chassis.y, 0) },
    premium: (page) => premium.show(page),
    sell: (k) => premium.sell(k),
    swap: (cost, quote, done) => swap.show(cost, quote, save.data.gems, done),
  })
  // Akkaunt: har yozuvdan keyin serverga ketadi, boshqa qurilmadagi yutuq shu yerga keladi.
  const owner = signedIn()
  let warned = false
  const tell = () => {
    save.collect()
    account.paint()
    premium.paint()
    const alert = sync?.state === 'taken' || sync?.state === 'stranger'
    menu.account(owner?.login ?? '', alert)
    // Akkaunt serverga ulanmay qolgan: qaysi tugmani bosishni qidirib yurmasin, parol darrov so'raladi.
    if (alert && !warned && inMenu && !moving && !ui.querySelector('.sheet:not([hidden])')) {
      warned = true
      account.show(owner?.bare ? 'home' : 'again')
    }
    if (!inMenu || moving) return
    menu.refresh()
    if (key !== save.data.car || String(levels) !== String(save.levels(save.data.car))) loadCar(save.data.car)
    outside()
  }
  const sync = owner ? new Sync(owner.id, save, () => tell()) : null
  save.onwrite = () => sync?.soon()
  window.addEventListener('storage', (e) => {
    if (!e.key?.endsWith(':save') || e.key !== (owner ? `sr:u:${owner.id}:save` : 'sr:save')) return
    save.reload()
    tell()
  })
  online.onchange = () => {
    lobby.paint()
    duel.ladder()
    friends.paint()
    const { pals } = online
    menu.friends(pals ? pals.asks.length + (pals.gifts ? 1 : 0) : 0, pals ? pals.list.filter((f) => f.state !== 'off').length : 0)
  }
  hud.setSound(sound.on)
  hud.setEngine(loudness)
  hud.setMusic(music.part)
  setTimeout(() => sound.prepare(), 800) // ochilish sahnasiga xalaqit bermay, birinchi bosishgacha tayyorlanadi

  view.onThunder = (near, delay) => sound.thunder(near, delay)
  view.party.onShell = () => sound.play('firework', 0.4, 0.9 + Math.random() * 0.25)
  // Garajda mashinani barmoq yoki sichqoncha bilan aylantirish.
  let held: { id: number; x: number } | null = null
  canvas.addEventListener('pointerdown', (e) => {
    if (!inMenu || held) return
    held = { id: e.pointerId, x: e.clientX }
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (held?.id !== e.pointerId || !inMenu) return
    view.twist(((e.clientX - held.x) / innerWidth) * 5)
    held.x = e.clientX
  })
  for (const type of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(type, (e) => { if (held?.id === e.pointerId) held = null })

  /** Nishon tanlash oynasi: poyga to'xtamaydi. */
  const aim = (on: boolean) => {
    aiming = on && !!race && race.stock > 0 && race.time > 0 && !reported && !hud.asking
    if (on && race && !aiming && !reported && race.time > 0) hud.tell('rocket', t('Raketa yoʻq: yoʻldan oling'))
    hud.targets(aiming ? race!.targets(sim.state.distance) : null)
  }
  const shoot = (id: number) => {
    if (!race || !race.stock) return
    online.fire(id)
    aim(false)
  }
  const controls = new Controls((a) => {
    if (a.startsWith('aim')) {
      const one = aiming ? race?.targets(sim.state.distance)[Number(a.slice(3)) - 1] : null
      if (one && !one.held) shoot(one.id)
      return
    }
    if (a === 'fire') return aim(!aiming)
    if (a === 'pause' && aiming) return aim(false)
    if (a === 'mute') return toggleSound()
    if (inMenu || moving || film.open) return
    if (a === 'lens' || a === 'air' || a === 'hour') { if (!paused && !reported) hud.look(a); return }
    // Kunlik trassada tasodifan bosilgan R urinishni yemaydi: avval pauza ochiladi, qolgani o'sha yerda yozilgan.
    if (a === 'restart') { if (tries() !== null && !paused && !reported) pause(); else if (!race) retry() }
    else if (paused) resume()
    else pause()
  }, () => !inMenu && !paused && !reported && !film.open)
  controls.bindPedal(hud.gas, 'gas')
  controls.bindPedal(hud.brake, 'brake')
  controls.bindPedal(hud.turbo, 'turbo')
  controls.bindPedal(hud.left, 'left')
  controls.bindPedal(hud.right, 'right')
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    bank() // brauzer yopilsa ham yig'ilgan tanga qoladi
    if (!race) pause()
  })
  window.addEventListener('pagehide', bank)
  onUpright(() => { if (!inMenu && !race) pause() })
  window.addEventListener('blur', () => { if (!bot && !race) pause() })
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause() })

  /** Bitta fizika qadami: yozuv, arvoh, vazifalar hisobi va hodisalar. */
  const step = (command: Input) => {
    const running = sim.state.status === 'running'
    if (running) { recorder.push(command); stepGhost() }
    capture(prev, sim.state)
    const v = sim.vehicle.chassis.linvel()
    if (running) watch.watch(v.x, v.y, sim.state.boost, DT)
    sim.step(command)
    capture(next, sim.state)
    if (track.proving && running) {
      const { state: s } = sim
      if (trial.from < 0 && s.speed > 0.2) trial.from = s.time - DT
      trial.top = Math.max(trial.top, s.speed * 3.6)
      if (trial.from >= 0) for (const [name, done] of MARKS) if (!trial.at.has(name) && done(s)) trial.at.set(name, s.time - trial.from)
    }
    if (running && sim.state.status === 'crashed') {
      view.crash = watch.crash(v.x, v.y)
      crashes.push({ tick: sim.state.tick, how: view.crash })
      const { kind } = view.crash
      buzz({ yengil: 60, pachaq: 120, bolak: 220, yongin: 260 }[kind])
      // Kuchli zarbada ustiga yana bir ovoz: yonganda yo'g'on portlash, bo'laklanganda sochilgan temir.
      if (kind === 'yongin') sound.play('crash', 0.7, 0.55, 0.04)
      else if (kind === 'bolak') sound.play('crash', 0.4, 1.3, 0.32)
    }
    // Tomda yoki yonboshda yotgan vaqt parvoz emas: hisob kuzov yerdan uzilgandan boshlanadi.
    if (sim.vehicle.bodyContact || sim.state.airborne === 0) touched = sim.state.airborne
    longestAir = Math.max(longestAir, running ? flight() : 0)
    if (running && !track.proving) {
      tally.air = Math.max(tally.air ?? 0, flight())
      tally.speed = Math.max(tally.speed ?? 0, sim.state.speed * 3.6)
      for (const e of sim.events) {
        if (e.kind === 'trick') { plus('flips', e.flips); if (e.clean) plus('clean') }
        else if (e.kind === 'fuel') plus('cans')
        else if (e.kind === 'crossed') plus('bridges')
      }
      if (sim.state.status === 'finished' && !calm) view.party.start(sim.state.chassis.x, sim.state.chassis.y, 5)
    }
    if (!reported) tape.record(sim, sim.events)
    for (const e of sim.events) {
      view.event(e)
      hud.event(e)
      sound.event(e)
      if (e.kind === 'damage' && e.value > 8) buzz(60)
      else if (e.kind === 'break') buzz(90)
      else if (e.kind === 'fuel' || e.kind === 'gem' || e.kind === 'trick' || e.kind === 'checkpoint') buzz(18)
    }
    sim.events.length = 0
  }
  /** Yo'ldagi raketani olish: har fizika qadamida tekshiriladi, sekin qurilmada ham ustidan o'tib ketilmaydi. */
  const pickRocket = (r: NetRace) => {
    if (sim.state.status !== 'running') return
    const { chassis: c, z } = sim.state
    for (let i = 0; i < rockets.length; i++) {
      if (r.took.has(i) || !grabs(rockets[i], c.x, c.y, z)) continue
      r.grab(i)
      sound.play('ratchet', 0.55, 1.25)
      buzz(18)
      hud.tell('rocket', t('Toʻr raketasi'), 'good')
    }
  }
  /** Onlayn poyganing bir kadri: qadamlar server soatiga ergashadi, joyimiz yuboriladi, sanoq ko'rsatiladi. */
  const raceFrame = (r: NetRace, input: Input, dt: number) => {
    const { time } = r
    if (time < 0) {
      const n = Math.ceil(-time)
      hud.count(n <= 3 ? String(n) : `${t(routeById(track.map).name)}, ${t('{n} m', { n: money(track.length) })}`)
      if (n <= 3 && n !== counting) sound.play('tick', 0.7)
      counting = n
    } else {
      if (counting) { counting = 0; sound.play('ratchet', 0.6) }
      hud.count(time < 0.9 ? t('Ketdik!') : '')
      const due = Math.floor(time / DT)
      for (let n = 0; n < CATCH_UP && raceTicks < due; n++) {
        const before = sim.state.status
        const web = r.webbed(raceTicks)
        step({ ...(bot ? botInput(sim) : input), web })
        pickRocket(r)
        if (web !== tangled) {
          tangled = web
          if (web) { sound.play('crunch', 0.3, 1.7); buzz(120) }
        }
        raceTicks++
        if (before === 'running' && sim.state.status !== 'running') {
          sendFrame()
          online.done(encodeReplay(recorder.finish(), Math.floor(Math.min(sim.state.distance, course.length))))
        }
      }
      accumulator = Math.min(DT, Math.max(0, time - raceTicks * DT))
      if (sim.state.status === 'running' && performance.now() - sentAt >= 1000 / FRAME_HZ - 4) sendFrame()
    }
    for (const rival of r.rivals) rival.update(time, dt)
    view.moveRivals(dt)
    const live = sim.state.status === 'running'
    view.moveRockets(rockets, r.took, r.flying(), r.me.id, dt)
    hud.rockets(live && !r.dead ? r.stock : 0)
    hud.caught(tangled && live ? r.left(raceTicks) : 0)
    if (aiming) { if (!live || !r.stock) aim(false); else hud.targets(r.targets(sim.state.distance)) }
  }
  let tangled = false
  let counting = 0
  let revs = 0
  const sendFrame = () => {
    if (!raceTicks) return
    sentAt = performance.now()
    const { distance, status } = sim.state
    online.link.frame({ tick: raceTicks, metres: Math.min(distance, course.length), state: status, v: placeOf(sim.state) })
  }

  /** Garajda dvigatelni tinglash: boshlanganidan beri o'tgan vaqt, soniya; −1 — jim. */
  let solo = -1
  let last = performance.now()
  let frames = 0
  let fpsTime = 0
  let fps = 0
  /** Oxirgi kadrlarda o'yinning o'z hisobiga ketgan vaqt, ms. */
  let work = 0
  /** Garajda bo'sh turgan vaqt: qolgan binolar shu paytda tayyorlanadi. */
  let idle = 0
  window.addEventListener('pointerdown', () => { idle = 0 })
  let tabled = 0

  const frame = (time: number) => {
    requestAnimationFrame(frame)
    // 120 Hz li oddiy telefon 60 kadrda tekisroq yuradi va qizimaydi. Zo'r telefon ekran berganicha chizadi.
    if (coarse && pacer.level !== 'high' && choice !== 'high' && time - last < 10) return
    const dt = Math.min(0.1, Math.max(0, (time - last) / 1000)) // uzoq to'xtashdan keyin sakrab ketmaydi
    last = time
    const began = performance.now()

    const input = controls.poll()
    awake(!inMenu && !paused && !film.open && !document.hidden)
    if (inMenu) {
      intro = Math.min(1, intro + dt / INTRO_S)
      if (!view.leaving) view.setFrame(menu.frame(), dt)
    } else if (garage > 0 && !paused && !moving) garage = Math.max(0, garage - (dt * 0.45) / LEAVE_S)
    if (race && !inMenu && !moving) {
      raceFrame(race, input, dt)
      if (input.gas || input.turbo || bot) hud.started()
    } else if (!paused && !inMenu && !moving && !film.open) {
      accumulator += dt
      while (accumulator >= DT) {
        accumulator -= DT
        step(bot ? botInput(sim) : input)
      }
      watchHaul()
      if (ghost && !ghost.live) ghost.power = Math.max(0, ghost.power - dt / FADE_S)
      if (input.gas || input.turbo || bot) hud.started()
    }
    if (sim.state.status !== 'running' && !reported) {
      hold += dt
      // Avariya ko'rinib ulgursin: bo'laklar yerga tushgach natija chiqadi.
      if (hold > (sim.state.status === 'finished' ? 2 : sim.state.status === 'crashed' ? 2.1 : 0.45)) report()
    }

    // Muzika garajda chalinadi, yo'lda motor eshitiladi. Yo'lda balandligi surilsa, bir necha soniya chalib ko'rsatiladi.
    sample = Math.max(0, sample - dt)
    music.go((inMenu && !view.leaving) || sample > 0 ? tuneOf(key) : null)
    music.duck(inMenu && solo >= 0)
    sound.sky = inMenu ? null : view.sky
    sound.setInside(!inMenu && view.seated)
    sound.wipers = view.wiping
    if (solo >= 0 && (!inMenu || view.leaving)) { solo = -1; menu.playing(false) }
    if (!inMenu) hud.sky(view.sky)
    if (!inMenu && sound.silent) void sound.car(key, car) // garajsiz ochilganda birinchi bosishdan keyin
    if (film.open) {
      const play = film.advance(dt)
      tape.seek(film.at)
      view.crash = crashes.findLast((c) => c.tick <= tape.state.tick)?.how ?? null
      if (play.jump) view.snap(tape.next)
      for (const e of tape.between(play.from, Math.floor(film.at))) { view.event(e); if (play.live) sound.event(e) }
      sound.update(tape, play.live, dt)
      view.moveGhost(tape.prev, tape.next, 0, 0)
      view.render(tape.prev, tape.next, tape.alpha, tape, play.dt, 1, 0)
      film.paint()
    } else {
      // Garajdan chiqayotgan mashina gaz beradi.
      if (view.leaving) {
        revs = Math.min(1, revs + dt / 0.7)
        const { idle, redline } = car.engine
        sound.update(Object.create(sim, { state: { value: { ...sim.state, throttle: 1, rpm: idle + (redline * 0.8 - idle) * revs } } }), true, dt)
      } else if (inMenu && solo >= 0) {
        solo += dt
        const at = Sound.rev(solo)
        if (!at) { solo = -1; menu.playing(false) }
        const { idle, redline } = car.engine
        sound.update(Object.create(sim, { state: { value: { ...sim.state, status: 'running', speed: 0, airborne: 0, boost: 0, throttle: at?.throttle ?? 0, rpm: idle + (redline - idle) * (at?.rev ?? 0) } } }), at !== null, dt)
      } else { revs = 0; sound.update(sim, !inMenu && !moving && !paused && !reported, dt) }
      if (ghost) view.moveGhost(ghost.prev, ghost.next, ghost.live ? accumulator / DT : 1, ghost.power)
      view.render(prev, next, accumulator / DT, sim, paused ? 0 : dt, intro, garage)
      if (race && !inMenu) {
        const metres = Math.min(sim.state.distance, course.length)
        const { place, total, next: near, gap } = race.standing(metres)
        const m = Math.round(gap)
        const live = race.time > 0 && !reported
        hud.update(sim.state, car.engine.redline, dt, live ? t('{n}-oʻrin / {all}', { n: place, all: total }) : '', live && near ? `${near.short} ${ahead(m)}` : '', flight())
        hud.dots([...race.rivals.map((r) => r.metres()), metres])
        // Natija oynasidagi "keyingi poyga" sanog'i.
        if (reported && time - tabled > 500) { tabled = time; showRace() }
      } else if (!inMenu) {
        // Rekorddan o'tib ketilgan zahoti yonidagi son ham o'sadi: eski rekord ekranda qolib ketmaydi.
        const old = save.best(course.id)
        const best = old > 0 && !tuned && !bot ? Math.max(old, Math.min(sim.state.distance, course.length)) : old
        const m = ghost && ghost.power > 0 ? Math.round(sim.state.chassis.x - ghost.next.v[0]) : null
        if (track.proving) hud.trial(trialRows())
        hud.update(sim.state, car.engine.redline, dt, best > 0 ? money(best) : '', m === null ? '' : ahead(m), flight())
      }
    }

    frames++
    work += performance.now() - began
    fpsTime += (time - fpsMark) / 1000
    fpsMark = time
    if (fpsTime >= 0.5) {
      fps = frames / fpsTime
      hud.fps(fps)
      online.tell()
      // Yuklash, parda va orqa fonda kadrlar soni telefon kuchini bildirmaydi.
      if (paused || moving || film.open || document.hidden || isUpright() || !view.settled) { pacer.rest(); keeper.rest() }
      else if ((choice === 'auto' ? pacer : keeper).sample(fps, fpsTime, !inMenu, Math.max(view.cost, work / frames))) regrade(inMenu)
      idle = inMenu && !moving && !document.hidden && intro === 1 ? idle + fpsTime : 0
      if (idle > 1.5) { idle = 0.5; view.idle() }
      frames = 0
      work = 0
      fpsTime = 0
    }
  }
  let fpsMark = last

  restart()
  hud.menu(inMenu)
  await view.ready().catch(console.error)
  if (inMenu) menu.show()
  if (owner) keepStore()
  tell()
  if (inMenu && (said || greet)) menu.hello(said || t('Xush kelibsiz, {name}!', { name: greet }))
  // Do'st yuborgan havola (#arvoh=..., #xona=... yoki #dost=...): bir marta ochiladi, qayta yuklashda chiqmaydi.
  const invited = () => {
    const { hash } = location
    // Saytdagi «Xona ochish» va «Mukofotlar» tugmalari.
    const want = new URLSearchParams(location.search)
    const page = want.has('online') ? 'online' : want.has('premium') ? 'premium' : ''
    if (page && inMenu) {
      want.delete(page)
      history.replaceState(null, '', `${location.pathname}?${want}${hash}`)
      if (page === 'online') lobby.show()
      else premium.show('rewards')
    }
    if (hash.startsWith('#kirish=')) return location.reload()
    if (!/^#(arvoh|xona|dost)=/.test(hash) || !inMenu) return
    history.replaceState(null, '', location.pathname + location.search)
    if (hash.startsWith('#xona=')) lobby.show(hash.slice(6))
    else if (hash.startsWith('#dost=')) friends.show(cleanFriendCode(hash.slice(6)))
    else duel.accept(hash)
  }
  window.addEventListener('hashchange', invited)
  if (online.friendly) online.need('friends')
  invited()
  last = fpsMark = performance.now()
  requestAnimationFrame(frame)

  // Telefonning «orqaga» tugmasi (Android ilovasi): Escape bilan bir xil, garajda yopadigan narsa qolmasa ilova yigʻiladi.
  const back = () => {
    if (inMenu && !moving && !ui.querySelector('.sheet:not([hidden]), .menu.wide, .more:not([hidden])')) return false
    if (reported && !film.open) toMenu()
    else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }))
    return true
  }
  if (import.meta.env.VITE_APP) (await import('@sr/mobile')).wire(back)
  else if (SOLO) Object.assign(window, { srBack: back }) // do'kon paketi: nashr dagi MainActivity shuni chaqiradi

  // Sinovlar va nosozlik qidirish uchun.
  Object.assign(window, {
    __game: {
      get sim() { return sim },
      get intro() { return intro },
      set intro(v: number) { intro = v },
      view, save, sound, film, online,
      get race() { return race },
      set auto(on: boolean) { bot = on },
      get tape() { return tape },
      get ghost() { return ghost },
      get course() { return course },
      get garage() { return garage },
      get inMenu() { return inMenu },
      get car() { return key },
      get state() { return sim.state },
      get paused() { return paused },
      get level() { return choice === 'auto' ? pacer.level : choice },
      get pacer() { return pacer },
      get fps() { return fps },
      get input() { return { ...controls.input } },
      get info() { return view.renderer.info.render },
      replay: (): Replay => recorder.finish(),
      hash: () => sim.hash(),
    },
  })
}
