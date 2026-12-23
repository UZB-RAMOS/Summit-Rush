import { BRAND, CARS, CAR_KEYS, routeById, upgraded, type CarKey, type CarSpec, type MapId } from '@sr/content'
import { botInput, DEFAULT_TUNING, DT, generateTrack, Recorder, Simulation, type Replay, type Tuning } from '@sr/sim'
import { Hud } from './hud.ts'
import { Controls } from './input.ts'
import { Menu } from './menu.ts'
import { Save, store } from './save.ts'
import { Sound } from './sound/sound.ts'
import { THEMES } from './world/theme.ts'
import { capture, createPose, INTRO_S, View, type Quality } from './view.ts'

/** Xaritaga chiqqanda kameraning orqaga chekinishi: garage 0,45 dan 0 gacha, soniya. */
const LEAVE_S = 1.8
/** Qora pardaning yopilishi, ms (style.css dagi bilan bir xil). */
const CURTAIN_MS = 220

interface Course { id: string; map: MapId; seed: number; length: number; hard: number; bonus: number }

export async function startGame(): Promise<void> {
  document.title = BRAND.name
  const params = new URLSearchParams(location.search)
  const save = new Save()
  const bot = params.has('bot')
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
  let car: CarSpec = upgraded(CARS[key], save.levels(key))
  let tuning: Tuning = { ...DEFAULT_TUNING }
  let sim = new Simulation({ track, car, tuning })
  let recorder = new Recorder(track, CARS[key], save.levels(key))
  let paused = false
  let reported = false
  let tuned = false
  let banked = 0
  let longestAir = 0
  let hold = 0
  let accumulator = 0

  const prev = createPose()
  const next = createPose()
  const canvas = document.getElementById('view') as HTMLCanvasElement
  const coarse = matchMedia('(pointer: coarse)').matches
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  // Garaj 1 dan 0 gacha: kamera menyudan yo'lga ko'chadi. intro — birinchi ochilishdagi chiroq sahnasi.
  let inMenu = !bot && params.get('drive') === null
  const view = new View(canvas, track, key, car, coarse, inMenu)
  let garage = inMenu ? 1 : 0
  let intro = calm || !inMenu || params.get('intro') === '0' ? 1 : 0

  const isTuned = (t: Tuning) => Object.values(t).some((v) => Math.abs(v - 1) > 0.001)
  /** Yig'ilgan tangani hamyonga o'tkazadi. Sozlangan mashina va bot tanga yig'maydi. */
  const earned = () => (tuned || bot ? 0 : Math.floor(sim.state.coins * course.bonus))
  const bank = () => {
    const total = earned()
    if (total > banked) save.earn(total - banked)
    banked = Math.max(banked, total)
  }
  const restart = () => {
    bank()
    sim.free()
    sim = new Simulation({ track, car, tuning })
    recorder = new Recorder(track, CARS[key], save.levels(key))
    paused = reported = false
    tuned = isTuned(tuning)
    longestAir = hold = accumulator = banked = 0
    capture(prev, sim.state)
    capture(next, sim.state)
    view.snap(next)
    sound.reset()
    hud.hideModal()
    hud.reset(course.length)
  }
  const loadCar = (k: CarKey) => {
    key = k
    car = upgraded(CARS[k], save.levels(k))
    view.setCar(k, car)
    restart()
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
  const drive = () => {
    if (!inMenu) return
    menu.hide()
    sound.play('starter', 0.5)
    void sound.car(key, car)
    void travel(() => {
      inMenu = false
      const to = chosen()
      if (to.id !== course.id) {
        course = to
        track = build(course)
      }
      restart()
      view.setWorld(track, false)
      sound.setWeather(THEMES[track.map].weather)
      intro = 1
      garage = calm ? 0 : 0.45
      hud.menu(false)
    })
  }
  const toMenu = () => {
    bank() // parda yopilguncha sahifa yopilsa ham tanga hamyonda
    void travel(() => {
      restart()
      view.setWorld(track, true)
      inMenu = true
      garage = intro = 1
      hud.menu(true)
      if (!forced && key !== save.data.car) loadCar(save.data.car)
      menu.show()
    })
  }
  const pause = () => {
    if (paused || reported || inMenu || moving) return
    paused = true
    hud.showPause(earned())
  }
  const resume = () => {
    paused = false
    accumulator = 0
    hud.hideModal()
  }

  // Grafika darajasi: avtomatik rejimda FPS tushsa pastga tushadi.
  const levels: Quality[] = ['low', 'medium', 'high']
  let choice = (params.get('q') ?? store.get('quality') ?? 'auto') as Quality | 'auto'
  if (choice !== 'auto' && !levels.includes(choice)) choice = 'auto'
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
    restart, pause, resume, garage: toMenu,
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
  }, tuning)
  hud.setQualityChoice(choice)
  view.setQuality(level)
  const menu = new Menu(ui, save, {
    drive, show: loadCar,
    sound(kind) {
      if (kind === 'pick') sound.play('tick', 0.5)
      else if (kind === 'buy') sound.play('coins', 0.6)
      else sound.play('ratchet', 0.5)
    },
  })
  hud.setSound(sound.on)
  hud.setEngine(loudness)
  setTimeout(() => sound.prepare(), 800) // ochilish sahnasiga xalaqit bermay, birinchi bosishgacha tayyorlanadi

  const controls = new Controls((a) => {
    if (a === 'mute') return toggleSound()
    if (inMenu || moving) return
    if (a === 'restart') restart()
    else if (paused) resume()
    else pause()
  })
  controls.bindPedal(hud.gas, 'gas')
  controls.bindPedal(hud.brake, 'brake')
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    bank() // brauzer yopilsa ham yig'ilgan tanga qoladi
    pause()
  })
  window.addEventListener('pagehide', bank)
  window.addEventListener('blur', () => { if (!bot) pause() })
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause() })

  let last = performance.now()
  let frames = 0
  let fpsTime = 0
  let slow = 0
  let fps = 0

  const frame = (time: number) => {
    requestAnimationFrame(frame)
    const dt = Math.min(0.1, Math.max(0, (time - last) / 1000)) // uzoq to'xtashdan keyin sakrab ketmaydi
    last = time

    const input = controls.poll()
    if (inMenu) {
      intro = Math.min(1, intro + dt / INTRO_S)
      view.setFrame(menu.frame())
    } else if (garage > 0 && !paused && !moving) garage = Math.max(0, garage - (dt * 0.45) / LEAVE_S)
    if (!paused && !inMenu && !moving) {
      accumulator += dt
      while (accumulator >= DT) {
        accumulator -= DT
        const running = sim.state.status === 'running'
        const command = bot ? botInput(sim) : input
        if (running) recorder.push(command)
        capture(prev, sim.state)
        sim.step(command)
        capture(next, sim.state)
        longestAir = Math.max(longestAir, running ? sim.state.airborne : 0)
        for (const e of sim.events) { view.event(e); hud.event(e); sound.event(e, sim) }
        sim.events.length = 0
      }
      if (input.gas || bot) hud.started()
    }
    if (sim.state.status !== 'running' && !reported) {
      hold += dt
      if (hold > (sim.state.status === 'finished' ? 1.1 : 0.45)) {
        reported = true
        bank()
        const record = !tuned && !bot && save.record(course.id, sim.state.distance)
        hud.showResult(sim.state, { longestAir, record, tuned, coins: earned(), bonus: course.bonus, total: save.data.coins })
      }
    }

    if (!inMenu && sound.silent) void sound.car(key, car) // garajsiz ochilganda birinchi bosishdan keyin
    sound.update(sim, !inMenu && !moving && !paused && !reported, dt)
    view.render(prev, next, accumulator / DT, sim, paused ? 0 : dt, intro, garage)
    if (!inMenu) hud.update(sim.state, save.best(course.id), car.engine.redline, dt)

    frames++
    fpsTime += (time - fpsMark) / 1000
    fpsMark = time
    if (fpsTime >= 0.5) {
      fps = frames / fpsTime
      hud.fps(fps)
      // Uch soniya davomida 54 dan past bo'lsa, grafika bir pog'ona tushadi.
      slow = !paused && !document.hidden && fps < 54 ? slow + fpsTime : 0
      if (slow > 3 && choice === 'auto' && level !== 'low') {
        level = levels[levels.indexOf(level) - 1]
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
  last = fpsMark = performance.now()
  requestAnimationFrame(frame)

  // Sinovlar va nosozlik qidirish uchun.
  Object.assign(window, {
    __game: {
      get sim() { return sim },
      get intro() { return intro },
      set intro(v: number) { intro = v },
      view, save, sound,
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
