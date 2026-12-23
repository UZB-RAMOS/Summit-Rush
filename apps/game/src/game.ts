import { BRAND, CARS, CAR_KEYS, dailyCourse, routeById, ROUTES, upgraded, type CarKey, type CarSpec, type Levels, type MapId, type Stat, type Style } from '@sr/content'
import { cleanFriendCode, FRAME_HZ, FRIEND_GIFT, PRIZES, type Frame, type Row } from '@sr/net'
import { botInput, decodeReplay, DEFAULT_TUNING, DT, encodeReplay, generateTrack, Recorder, ReplayRun, Simulation, type Replay, type SimState, type Tuning } from '@sr/sim'
import { challengeText, Duel, sharing, type Challenge } from './duel.ts'
import { Film } from './film.ts'
import { GhostCar } from './ghostCar.ts'
import { clock, Hud } from './hud.ts'
import { Info } from './info.ts'
import { Controls } from './input.ts'
import { Menu, money } from './menu.ts'
import { Call, FriendsSheet } from './online/friends.ts'
import { Lobby } from './online/lobby.ts'
import { Online } from './online/online.ts'
import type { NetRace } from './online/race.ts'
import { RivalCar } from './online/rivalCar.ts'
import { DAILY_ID, Save, store } from './save.ts'
import { Sound } from './sound/sound.ts'
import { Tape } from './tape.ts'
import { THEMES } from './world/theme.ts'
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

/** Yozuv shu yo'lnikimi: yo'l yangilangan bo'lsa, eski arvoh tepalik ichidan yurib qolardi. */
const fits = (r: Replay, c: Course) => r.seed === c.seed && r.length === c.length && Math.abs(r.hard - c.hard) < 0.001 && (r.map ?? 'vodiy') === c.map
/** Onlayn poygada bir kadrda ko'pi bilan shuncha qadam: sahifa orqada qolgan bo'lsa, vaqt bir necha kadrda quvib yetiladi. */
const CATCH_UP = 600
/** Poygada shuncha yurmagan o'yinchiga mukofot berilmaydi. */
const PRIZE_M = 100
/** Serverga yuboriladigan joy: kuzov va ikki g'ildirak. */
const placeOf = ({ chassis: c, front: f, rear: r }: SimState): Frame['v'] => [c.x, c.y, c.angle, f.x, f.y, r.x, r.y]
/** Arvoh yo'li tugagach shuncha soniyada so'nadi. */
const FADE_S = 1.2

export async function startGame(): Promise<void> {
  document.title = BRAND.name
  const params = new URLSearchParams(location.search)
  const save = new Save()
  let bot = params.has('bot')
  // Manzildagi urug' — sinov trassasi: rekordi alohida, yangi yo'l ochmaydi.
  const wanted = Number(params.get('seed'))
  const map = routeById(params.get('map') ?? '')
  const custom: Course | null = Number.isInteger(wanted) && wanted > 0 && wanted < 2 ** 31
    ? { id: `seed:${wanted}`, map: map.id, seed: wanted, length: map.length, hard: map.hard, bonus: 1 } : null
  const chosen = (): Course => custom ?? { ...save.route, map: save.route.id }
  const build = (c: Course) => generateTrack(c.seed, c.length, c.hard, c.map)
  const forced = import.meta.env.DEV && CAR_KEYS.includes(params.get('car') as CarKey) ? (params.get('car') as CarKey) : null

  let course = chosen()
  let track = build(course)
  let key: CarKey = forced ?? save.data.car
  let levels = save.levels(key)
  let car: CarSpec = upgraded(CARS[key], levels)
  let tuning: Tuning = { ...DEFAULT_TUNING }
  let sim = new Simulation({ track, car, tuning })
  let recorder = new Recorder(track, CARS[key], levels)
  let tape = new Tape(track, sim)
  let paused = false
  let reported = false
  let tuned = false
  /** Bu yurishda nazorat nuqtasidan davom etilgan. */
  let revived = false
  let banked = 0
  let longestAir = 0
  let hold = 0
  let accumulator = 0
  /** Onlayn poyga; null — yakka yurish. */
  let race: NetRace | null = null
  /** Poyga boshidan o'tgan fizika qadamlari: yurish tugagach ham sanaladi. */
  let raceTicks = 0
  let sentAt = 0

  const prev = createPose()
  const next = createPose()
  const canvas = document.getElementById('view') as HTMLCanvasElement
  const coarse = matchMedia('(pointer: coarse)').matches
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  // Garaj 1 dan 0 gacha: kamera menyudan yo'lga ko'chadi. intro — birinchi ochilishdagi chiroq sahnasi.
  let inMenu = !bot && params.get('drive') === null
  const view = new View(canvas, track, key, car, coarse, inMenu, save.style(key))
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
    view.setGhost(new GhostCar(CAR_KEYS.find((k) => CARS[k].id === ghostModel)!, run.sim.vehicle.car))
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
  const earned = () => (tuned || bot ? 0 : Math.floor(sim.state.coins * course.bonus))
  const bank = () => {
    const total = earned()
    if (total > banked) save.earn(total - banked)
    if (!tuned && !bot && sim.state.time > 0) {
      const metres = Math.floor(Math.min(sim.state.distance, course.length))
      if (metres > counted) plus('metres', metres - counted)
      if (total > banked) plus('coins', total - banked)
      counted = Math.max(counted, metres)
      if (Object.keys(tally).length) save.count(tally)
      tally = {}
    }
    banked = Math.max(banked, total)
  }
  const restart = () => {
    bank()
    sim.free()
    sim = new Simulation({ track, car, tuning: race ? { ...DEFAULT_TUNING } : tuning })
    recorder = new Recorder(track, CARS[key], levels)
    tape = new Tape(track, sim)
    paused = reported = revived = false
    tuned = !race && isTuned(tuning)
    raceTicks = 0
    longestAir = hold = accumulator = banked = counted = 0
    tally = {}
    view.party.stop()
    capture(prev, sim.state)
    capture(next, sim.state)
    view.snap(next)
    setGhost()
    sound.reset()
    hud.hideModal()
    hud.reset(course.length)
  }
  const setCar = (k: CarKey, to: Levels, style: Style = save.style(k)) => {
    key = k
    levels = [...to]
    car = upgraded(CARS[k], levels)
    view.setCar(k, car, style)
  }
  const loadCar = (k: CarKey) => {
    setCar(k, save.levels(k))
    restart()
  }
  /** Oxirgi nazorat nuqtasidan davom etish: yurishda bir marta. Rekord birinchi halokatgacha hisoblanadi. */
  const revive = () => {
    if (revived || !reported || sim.checkpointAt === 0) return
    const old = sim
    sim = old.resume()
    old.free()
    recorder.resume()
    tape.cut(sim)
    revived = true
    paused = reported = false
    hold = accumulator = 0
    capture(prev, sim.state)
    capture(next, sim.state)
    view.snap(next)
    sound.reset()
    hud.hideModal()
  }
  // Garaj va xarita — ikki xil dunyo: almashish qora parda ortida bo'ladi.
  const curtain = document.getElementById('curtain')!
  let moving = false
  const travel = async (change: () => void) => {
    if (moving) return
    moving = true
    curtain.classList.add('on')
    await new Promise((done) => setTimeout(done, CURTAIN_MS))
    change()
    await view.ready().catch(console.error)
    moving = false
    curtain.classList.remove('on')
  }
  /** Yo'lga chiqish: trassa, mashina va kamera. Qora parda ortida chaqiriladi. */
  const setOff = (to: Course, ride: { car: CarKey; levels: Levels; style?: Style }) => {
    inMenu = false
    if (to.map !== course.map || to.seed !== course.seed || to.length !== course.length || to.hard !== course.hard) track = build(to)
    course = to
    setCar(ride.car, ride.levels, ride.style)
    restart()
    view.setWorld(track, false)
    for (const r of race?.rivals ?? []) {
      const at = new Simulation({ track, car: upgraded(CARS[r.entry.car], r.entry.levels) })
      r.place(placeOf(at.state))
      at.free()
    }
    view.setRivals(race ? race.rivals.map((r) => new RivalCar(r, race!.same)) : [])
    sound.setWeather(THEMES[track.map].weather)
    intro = 1
    garage = calm ? 0 : 0.45
    hud.menu(false)
    hud.race(race && [...race.rivals.map((r) => r.entry.slot), race.me.slot])
  }
  const drive = (to: Course = chosen()) => {
    if (!inMenu || moving) return
    menu.hide()
    sound.play('starter', 0.5)
    const ride = to.ride ?? { car: key, levels: save.levels(key) }
    void sound.car(ride.car, upgraded(CARS[ride.car], ride.levels))
    void travel(() => setOff(to, ride))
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
    })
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
      hud.race(null)
      if (!forced) setCar(save.data.car, save.levels(save.data.car))
      restart()
      view.setWorld(track, true)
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
    hud.showPause(earned())
  }
  const resume = () => {
    paused = false
    accumulator = 0
    hud.hideModal()
  }

  /** Do'stning yurishi: yo'l bizda ochiq bo'lsa, rekord ham yoziladi; bugungi trassa bo'lsa, mashina ham o'shaniki. */
  const against = (rival: Challenge): Course => {
    const { replay: r } = rival
    const today = daily()
    if (fits(r, today) && r.car === CARS[today.ride!.car].id && String(r.levels) === String(today.ride!.levels)) return { ...today, rival }
    const route = ROUTES.find((x) => fits(r, { ...x, map: x.id }) && !save.locked(x))
    return route ? { ...route, map: route.id, rival } : { id: '', map: r.map ?? 'vodiy', seed: r.seed, length: r.length, hard: r.hard, bonus: 1, rival }
  }
  /** Jadvaldagi natija ustuni. */
  const outcome = (r: Row) => {
    const at = `${money(r.metres)} m`
    return r.result === 'finished' ? clock(r.ms / 1000) : r.result === 'crashed' ? `${at}, agʻdarildi` : r.result === 'empty' ? `${at}, toʻxtadi` : r.result === 'left' ? 'chiqib ketdi' : r.result === 'out' ? 'hisoblanmadi' : `${at}, yoʻlda`
  }
  /** Poyga jadvali: o'z yurishimiz tugagach ochiladi va qolganlar kelgani sari yangilanadi. */
  const showRace = () => {
    if (!race || !reported) return
    const s = sim.state
    const won = s.status === 'finished'
    const { rows, final, dead } = race
    const place = rows.findIndex((r) => r.id === race!.me.id) + 1
    const mine = rows[place - 1]
    const notes: string[] = []
    if (dead) notes.push('Server bilan aloqa uzildi, bu poyga hisoblanmadi. Yoʻlda yigʻgan tangangiz hamyonda.')
    else if (online.link.state === 'lost') notes.push('Aloqa uzildi, qayta ulanmoqda…')
    else if (final && mine) {
      if (!race.paid && mine.metres >= PRIZE_M && mine.result !== 'out') {
        race.paid = true
        const prize = Math.round(PRIZES[place - 1] * (race.humans > 1 ? 1 : 0.5))
        save.earn(prize)
        save.count({ races: 1, wins: place === 1 ? 1 : 0 })
        prized = prize
        if (place === 1 && !calm) view.party.start(s.chassis.x, s.chassis.y, 4)
      }
      if (mine.result === 'out') notes.push('Yurish server tekshiruvidan oʻtmadi, shuning uchun hisoblanmadi.')
      if (race.paid) notes.push(`Mukofot ${money(prized)} tanga${earned() ? `, yoʻldan ${money(earned())}` : ''}.`)
    } else notes.push('Qolganlar hali yoʻlda.')
    const left = online.startsAt === null ? 0 : Math.ceil((online.startsAt - performance.now()) / 1000)
    if (final && left > 0) notes.push(`Keyingi poyga ${left} soniyadan keyin.`)
    const title = final && mine && !dead ? `${place}-oʻrin` : won ? 'Marraga yetdingiz!' : s.status === 'empty' ? 'Benzin tugadi' : s.cabin <= 0 ? 'Kabina sindi' : 'Agʻdarildingiz'
    hud.showRace({
      title, note: notes.join(' '),
      rows: rows.map((r, i) => ({ place: i + 1, name: race!.label(r.id), slot: r.slot, value: outcome(r), me: r.id === race!.me.id })),
      buttons: [...(online.room && !dead ? [['again', online.mayStart ? 'Yana poyga' : 'Xonaga qaytish'] as [string, string]] : []), ['garage', 'Garaj']],
    })
  }
  let prized = 0
  /** Yurish tugadi: rekord va arvoh yoziladi, oynadagi izoh tayyorlanadi. */
  const report = () => {
    reported = true
    const before = new Set(save.tasks().filter((t) => t.ready).map((t) => t.ladder.stat))
    if (sim.state.status === 'finished') plus('finishes')
    if (course.id.startsWith(DAILY_ID)) plus('daily')
    bank()
    if (race) return showRace()
    const s = sim.state
    const won = s.status === 'finished'
    const clean = !tuned && !bot && !revived && course.id !== ''
    const record = clean && save.record(course.id, s.distance)
    const replay = recorder.finish()
    const metres = Math.floor(Math.min(s.distance, course.length))
    const mine = own(course)
    const faster = clean && (!mine || metres > mine.metres || (metres === mine.metres && replay.ticks < mine.replay.ticks))
    if (faster) save.keepGhost(course.id, encodeReplay(replay, metres))
    const notes: string[] = []
    if (tuned) notes.push('Sozlama oʻzgartirilgan: tanga va rekord yozilmadi.')
    else if (revived) notes.push('Davom etilgan yurish: tanga qoʻshildi, rekord birinchi toʻxtashgacha hisoblandi.')
    else if (course.rival) {
      const { metres: theirs, replay: r } = course.rival
      const lead = metres - Math.min(theirs, course.length)
      const time = r.ticks * DT - s.time
      const they = course.rival.name ?? 'Doʻstingiz'
      const from = course.rival.name ? `${they} dan` : 'Doʻstingizdan'
      if (lead) notes.push(lead > 0 ? `${from} ${money(lead)} m uzoqroq yurdingiz.` : `${they} sizdan ${money(-lead)} m uzoqroq yurgan.`)
      else if (won) notes.push(time > 0 ? `${from} ${clock(time)} tez yetdingiz.` : `${they} sizdan ${clock(-time)} tezroq yetgan.`)
      else notes.push(`${they} bilan teng masofa.`)
    } else if (record) notes.push('Yangi rekord.')
    else if (faster && won && mine) notes.push('Marraga eng tez yetishingiz.')
    // Bu yurish to'ldirgan vazifalar: mukofoti garajda olinadi.
    const fresh = tuned || bot ? [] : save.tasks().filter((t) => t.ready && !before.has(t.ladder.stat))
    if (fresh.length) notes.push(`Vazifa bajarildi: ${fresh.map((t) => t.ladder.goal.replace('{n}', money(t.goal)).toLowerCase()).join(', ')}. Mukofoti garajda.`)
    hud.showResult(s, {
      longestAir, note: notes.join(' '), coins: earned(), bonus: course.bonus, total: save.data.coins,
      from: won || revived ? 0 : sim.checkpointAt, share: !tuned && !bot && own(course) !== null,
    })
    // Kunlik trassa: o'yinchi rozi bo'lgan bo'lsa, yaxshilangan natija umumiy reytingga ketadi.
    if (faster && course.id.startsWith(DAILY_ID) && sharing()) {
      const run = sim
      void online.submit(Number(course.id.slice(DAILY_ID.length)), encodeReplay(replay, metres)).then((text) => { if (sim === run && reported) hud.addNote(text) })
    }
  }

  // Grafika darajasi: avtomatik rejimda FPS tushsa pastga tushadi.
  const grades: Quality[] = ['low', 'medium', 'high']
  let choice = (params.get('q') ?? store.get('quality') ?? 'auto') as Quality | 'auto'
  if (choice !== 'auto' && !grades.includes(choice)) choice = 'auto'
  let level: Quality = choice === 'auto' ? (coarse ? 'medium' : 'high') : choice

  const part = Number(store.get('engine') ?? '')
  const loudness = store.get('engine') !== null && part >= 0 && part <= 1 ? part : 0.55
  const sound = new Sound(store.get('sound') === 'off', loudness)
  sound.setWeather(THEMES[track.map].weather)
  const toggleSound = () => {
    sound.mute(sound.on)
    store.set('sound', sound.on ? 'on' : 'off')
    hud.setSound(sound.on)
    sound.play('tick', 0.5)
  }

  const ui = document.getElementById('ui')!
  const hud = new Hud(ui, {
    restart, pause, resume, garage: () => toMenu(),
    online: () => lobby.show(),
    friends: () => friends.show(),
    info: () => info.show(),
    again() {
      if (online.mayStart) online.start()
      else toMenu(true)
    },
    tune(t) {
      tuning = t
      if (isTuned(t)) tuned = true
      Object.assign(sim.vehicle.tuning, t)
      sim.vehicle.applyTuning()
    },
    quality(q) {
      choice = q
      store.set('quality', q)
      level = q === 'auto' ? (coarse ? 'medium' : 'high') : q
      view.setQuality(level)
    },
    mute: toggleSound,
    engine(part) {
      store.set('engine', String(part))
      sound.setEngine(part)
    },
    revive,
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
  hud.setQualityChoice(choice)
  view.setQuality(level)
  const film = new Film(ui, canvas, BRAND.name, {
    close() {
      view.orbit = null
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
    enter: (to) => void enter(to),
    race: showRace,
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
  const lobby = new Lobby(ui, online, cover)
  const info = new Info(ui, cover)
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
  const duel = new Duel(ui, save, online, {
    daily: () => drive(daily()),
    challenge: (c) => drive(against(c)),
    toggle(open) { menu.covered = open },
  })
  const menu = new Menu(ui, save, {
    drive: () => drive(), show: loadCar,
    sound(kind) {
      if (kind === 'pick') sound.play('tick', 0.5)
      else if (kind === 'buy') sound.play('coins', 0.6)
      else sound.play('ratchet', 0.5)
    },
    dress: (style) => view.setCar(key, car, style),
    pose: (slot) => view.pose(slot),
    bought: () => { if (!calm) view.party.start(sim.state.chassis.x, sim.state.chassis.y, 0) },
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
  setTimeout(() => sound.prepare(), 800) // ochilish sahnasiga xalaqit bermay, birinchi bosishgacha tayyorlanadi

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

  const controls = new Controls((a) => {
    if (a === 'mute') return toggleSound()
    if (inMenu || moving || film.open) return
    if (a === 'restart') { if (!race) restart() }
    else if (paused) resume()
    else pause()
  })
  controls.bindPedal(hud.gas, 'gas')
  controls.bindPedal(hud.brake, 'brake')
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    bank() // brauzer yopilsa ham yig'ilgan tanga qoladi
    if (!race) pause()
  })
  window.addEventListener('pagehide', bank)
  window.addEventListener('blur', () => { if (!bot && !race) pause() })
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause() })

  /** Bitta fizika qadami: yozuv, arvoh, vazifalar hisobi va hodisalar. */
  const step = (command: { gas: boolean; brake: boolean }) => {
    const running = sim.state.status === 'running'
    if (running) { recorder.push(command); stepGhost() }
    capture(prev, sim.state)
    sim.step(command)
    capture(next, sim.state)
    longestAir = Math.max(longestAir, running ? sim.state.airborne : 0)
    if (running) {
      tally.air = Math.max(tally.air ?? 0, sim.state.airborne)
      tally.speed = Math.max(tally.speed ?? 0, sim.state.speed * 3.6)
      for (const e of sim.events) {
        if (e.kind === 'trick') { plus('flips', e.flips); if (e.clean) plus('clean') }
        else if (e.kind === 'fuel') plus('cans')
        else if (e.kind === 'crossed') plus('bridges')
      }
      if (sim.state.status === 'finished' && !calm) view.party.start(sim.state.chassis.x, sim.state.chassis.y, 5)
    }
    if (!reported) tape.record(sim, sim.events)
    for (const e of sim.events) { view.event(e); hud.event(e); sound.event(e) }
    sim.events.length = 0
  }
  /** Onlayn poyganing bir kadri: qadamlar server soatiga ergashadi, joyimiz yuboriladi, sanoq ko'rsatiladi. */
  const raceFrame = (r: NetRace, input: { gas: boolean; brake: boolean }, dt: number) => {
    const { time } = r
    if (time < 0) {
      const n = Math.ceil(-time)
      hud.count(n <= 3 ? String(n) : `${routeById(track.map).name}, ${money(track.length)} m`)
      if (n <= 3 && n !== counting) sound.play('tick', 0.7)
      counting = n
    } else {
      if (counting) { counting = 0; sound.play('ratchet', 0.6) }
      hud.count(time < 0.9 ? 'Ketdik!' : '')
      const due = Math.floor(time / DT)
      for (let n = 0; n < CATCH_UP && raceTicks < due; n++) {
        const before = sim.state.status
        step(bot ? botInput(sim) : input)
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
  }
  let counting = 0
  const sendFrame = () => {
    if (!raceTicks) return
    sentAt = performance.now()
    const { distance, status } = sim.state
    online.link.frame({ tick: raceTicks, metres: Math.min(distance, course.length), state: status, v: placeOf(sim.state) })
  }

  let last = performance.now()
  let frames = 0
  let fpsTime = 0
  let slow = 0
  let fps = 0
  let tabled = 0

  const frame = (time: number) => {
    requestAnimationFrame(frame)
    const dt = Math.min(0.1, Math.max(0, (time - last) / 1000)) // uzoq to'xtashdan keyin sakrab ketmaydi
    last = time

    const input = controls.poll()
    if (inMenu) {
      intro = Math.min(1, intro + dt / INTRO_S)
      view.setFrame(menu.frame(), dt)
    } else if (garage > 0 && !paused && !moving) garage = Math.max(0, garage - (dt * 0.45) / LEAVE_S)
    if (race && !inMenu && !moving) {
      raceFrame(race, input, dt)
      if (input.gas || bot) hud.started()
    } else if (!paused && !inMenu && !moving && !film.open) {
      accumulator += dt
      while (accumulator >= DT) {
        accumulator -= DT
        step(bot ? botInput(sim) : input)
      }
      if (ghost && !ghost.live) ghost.power = Math.max(0, ghost.power - dt / FADE_S)
      if (input.gas || bot) hud.started()
    }
    if (sim.state.status !== 'running' && !reported) {
      hold += dt
      if (hold > (sim.state.status === 'finished' ? 2 : 0.45)) report()
    }

    if (!inMenu && sound.silent) void sound.car(key, car) // garajsiz ochilganda birinchi bosishdan keyin
    if (film.open) {
      const play = film.advance(dt)
      tape.seek(film.at)
      if (play.jump) view.snap(tape.next)
      for (const e of tape.between(play.from, Math.floor(film.at))) { view.event(e); if (play.live) sound.event(e) }
      sound.update(tape, play.live, dt)
      view.moveGhost(tape.prev, tape.next, 0, 0)
      view.render(tape.prev, tape.next, tape.alpha, tape, play.dt, 1, 0)
      film.paint()
    } else {
      sound.update(sim, !inMenu && !moving && !paused && !reported, dt)
      if (ghost) view.moveGhost(ghost.prev, ghost.next, ghost.live ? accumulator / DT : 1, ghost.power)
      view.render(prev, next, accumulator / DT, sim, paused ? 0 : dt, intro, garage)
      if (race && !inMenu) {
        const metres = Math.min(sim.state.distance, course.length)
        const { place, total, next: near, gap } = race.standing(metres)
        const m = Math.round(gap)
        const live = race.time > 0 && !reported
        hud.update(sim.state, car.engine.redline, dt, live ? `${place}-oʻrin / ${total}` : '', live && near ? (m === 0 ? `${near.short} bilan teng` : `${near.short} dan ${money(Math.abs(m))} m ${m > 0 ? 'oldinda' : 'orqada'}`) : '')
        hud.dots([...race.rivals.map((r) => r.metres()), metres])
        // Natija oynasidagi "keyingi poyga" sanog'i.
        if (reported && time - tabled > 500) { tabled = time; showRace() }
      } else if (!inMenu) {
        const best = save.best(course.id)
        const m = ghost && ghost.power > 0 ? Math.round(sim.state.chassis.x - ghost.next.v[0]) : null
        hud.update(sim.state, car.engine.redline, dt, best > 0 ? `rekord ${Math.floor(best)} m` : '', m === null ? '' : m === 0 ? 'arvoh bilan teng' : `arvohdan ${Math.abs(m)} m ${m > 0 ? 'oldinda' : 'orqada'}`)
      }
    }

    frames++
    fpsTime += (time - fpsMark) / 1000
    fpsMark = time
    if (fpsTime >= 0.5) {
      fps = frames / fpsTime
      hud.fps(fps)
      online.tell()
      // Uch soniya davomida 54 dan past bo'lsa, grafika bir pog'ona tushadi.
      slow = !paused && !document.hidden && fps < 54 ? slow + fpsTime : 0
      if (slow > 3 && choice === 'auto' && level !== 'low') {
        level = grades[grades.indexOf(level) - 1]
        view.setQuality(level)
        slow = 0
      }
      frames = 0
      fpsTime = 0
    }
  }
  let fpsMark = last

  restart()
  hud.menu(inMenu)
  await view.ready().catch(console.error)
  if (inMenu) menu.show()
  // Do'st yuborgan havola (#arvoh=..., #xona=... yoki #dost=...): bir marta ochiladi, qayta yuklashda chiqmaydi.
  const invited = () => {
    const { hash } = location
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
  if (import.meta.env.VITE_APP) {
    const { wire } = await import('@sr/mobile')
    wire(() => {
      if (inMenu && !moving && !ui.querySelector('.sheet:not([hidden])')) return false
      if (reported && !film.open) toMenu()
      else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }))
      return true
    })
  }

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
      get level() { return level },
      get fps() { return fps },
      get input() { return { ...controls.input } },
      get info() { return view.renderer.info.render },
      replay: (): Replay => recorder.finish(),
      hash: () => sim.hash(),
    },
  })
}
