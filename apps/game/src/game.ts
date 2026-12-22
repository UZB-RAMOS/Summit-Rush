import { BRAND, CARS, CAR_KEYS, upgraded, type CarKey, type CarSpec } from '@sr/content'
import { botInput, DEFAULT_TUNING, DT, generateTrack, Recorder, Simulation, type Replay, type Tuning } from '@sr/sim'
import { Hud } from './hud.ts'
import { Controls } from './input.ts'
import { Menu } from './menu.ts'
import { Save, store } from './save.ts'
import { capture, createPose, INTRO_S, View, type Quality } from './view.ts'

/** Garajdan o'yin kamerasiga ko'chish, soniya. */
const LEAVE_S = 1.1

interface Course { id: string; seed: number; length: number; hard: number; bonus: number }

export function startGame(): void {
  document.title = BRAND.name
  const params = new URLSearchParams(location.search)
  const save = new Save()
  const bot = params.has('bot')
  // Manzildagi urug' — sinov trassasi: rekordi alohida, yangi yo'l ochmaydi.
  const wanted = Number(params.get('seed'))
  const custom: Course | null = Number.isInteger(wanted) && wanted > 0 && wanted < 2 ** 31
    ? { id: `seed:${wanted}`, seed: wanted, length: 3000, hard: 0, bonus: 1 } : null
  const forced = import.meta.env.DEV && CAR_KEYS.includes(params.get('car') as CarKey) ? (params.get('car') as CarKey) : null

  let course: Course = custom ?? save.route
  let track = generateTrack(course.seed, course.length, course.hard)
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
  const view = new View(canvas, track, key, car, coarse)
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  // Garaj 1 dan 0 gacha: kamera menyudan yo'lga ko'chadi. intro — birinchi ochilishdagi chiroq sahnasi.
  let inMenu = !bot && params.get('drive') === null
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
    hud.hideModal()
    hud.reset(course.length)
  }
  const loadCar = (k: CarKey) => {
    key = k
    car = upgraded(CARS[k], save.levels(k))
    view.setCar(k, car)
    restart()
  }
  const drive = () => {
    if (!inMenu) return
    inMenu = false
    menu.hide()
    const to = custom ?? save.route
    if (to.id !== course.id) {
      course = to
      track = generateTrack(course.seed, course.length, course.hard)
      view.setTrack(track)
    }
    restart()
    intro = 1
    if (calm) garage = 0
    hud.menu(false)
  }
  const toMenu = () => {
    restart()
    inMenu = true
    garage = intro = 1
    hud.menu(true)
    if (!forced && key !== save.data.car) loadCar(save.data.car)
    menu.show()
  }
  const pause = () => {
    if (paused || reported || inMenu) return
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
  }, tuning)
  hud.setQualityChoice(choice)
  view.setQuality(level)
  const menu = new Menu(ui, save, { drive, show: loadCar })

  const controls = new Controls((a) => {
    if (inMenu) return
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
    } else if (garage > 0 && !paused) garage = Math.max(0, garage - dt / LEAVE_S)
    if (!paused && !inMenu && garage < 0.6) {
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
        for (const e of sim.events) { view.event(e); hud.event(e) }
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
  if (inMenu) menu.show()
  requestAnimationFrame(frame)

  // Sinovlar va nosozlik qidirish uchun.
  Object.assign(window, {
    __game: {
      get sim() { return sim },
      get intro() { return intro },
      set intro(v: number) { intro = v },
      view, save,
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
