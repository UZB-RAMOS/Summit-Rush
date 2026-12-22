import { BRAND, CARS } from '@sr/content'
import { botInput, DEFAULT_TUNING, DT, generateTrack, Recorder, Simulation, type Replay, type Tuning } from '@sr/sim'
import { Hud } from './hud.ts'
import { Controls } from './input.ts'
import { capture, createPose, INTRO_S, View, type Quality } from './view.ts'

const LENGTH = 3000
const FIRST_SEED = 4
const car = CARS.cityCoupe

const store = {
  get(key: string): string | null {
    try { return localStorage.getItem('sr:' + key) } catch { return null }
  },
  set(key: string, value: string): void {
    try { localStorage.setItem('sr:' + key, value) } catch { /* maxfiy rejimda saqlash yopiq */ }
  },
}

export function startGame(): void {
  document.title = `${BRAND.name} — prototip`
  const params = new URLSearchParams(location.search)
  const wanted = Number(params.get('seed'))
  let seed = Number.isInteger(wanted) && wanted > 0 && wanted < 2 ** 31 ? wanted : FIRST_SEED
  const bot = params.has('bot')

  let track = generateTrack(seed, LENGTH)
  let tuning: Tuning = { ...DEFAULT_TUNING }
  let sim = new Simulation({ track, car, tuning })
  let recorder = new Recorder(seed, LENGTH)
  let best = Number(store.get(`best:${seed}`)) || 0
  let paused = false
  let reported = false
  let tuned = false
  let longestAir = 0
  let hold = 0

  const prev = createPose()
  const next = createPose()
  const canvas = document.getElementById('view') as HTMLCanvasElement
  const coarse = matchMedia('(pointer: coarse)').matches
  const view = new View(canvas, track, car, coarse)
  // Kirish sahnasi faqat birinchi ochilishda; istalgan tugma uni o'tkazib yuboradi.
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  let intro = bot || calm || params.get('intro') === '0' ? 1 : 0

  const isTuned = (t: Tuning) => Object.values(t).some((v) => Math.abs(v - 1) > 0.001)
  const restart = () => {
    sim.free()
    sim = new Simulation({ track, car, tuning })
    recorder = new Recorder(seed, LENGTH)
    best = Number(store.get(`best:${seed}`)) || 0
    paused = reported = false
    tuned = isTuned(tuning)
    longestAir = hold = accumulator = 0
    capture(prev, sim.state)
    capture(next, sim.state)
    view.snap(next)
    hud.hideModal()
  }
  const pause = () => {
    if (paused || reported) return
    paused = true
    hud.showPause()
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

  const hud = new Hud(document.getElementById('ui')!, {
    restart, pause, resume,
    nextTrack() {
      seed += 1
      track = generateTrack(seed, LENGTH)
      view.setTrack(track)
      restart()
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
  }, LENGTH, tuning)
  hud.setQualityChoice(choice)
  view.setQuality(level)

  const controls = new Controls((a) => {
    if (a === 'restart') { intro = 1; restart() }
    else if (paused) resume()
    else pause()
  })
  controls.bindPedal(hud.gas, 'gas')
  controls.bindPedal(hud.brake, 'brake')
  document.addEventListener('visibilitychange', () => document.hidden && pause())
  window.addEventListener('blur', () => { if (!bot) pause() })
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause() })

  let skipping = false
  let accumulator = 0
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
    if (intro < 1 && !paused) {
      // Tugma bosilsa sahna keskin uzilmaydi, tez yakunlanadi. Yurish vaqti hali boshlanmagan.
      const skip = input.gas || input.brake || skipping
      if (skip) { skipping = true; intro = Math.max(intro, 0.8) }
      intro = Math.min(1, intro + (dt / INTRO_S) * (skip ? 2.6 : 1))
      hud.intro(intro < 0.82)
    }
    if (!paused && (intro >= 1 || skipping)) {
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
      }
      if (input.gas || bot) hud.started()
    }
    if (sim.state.status !== 'running' && !reported) {
      hold += dt
      if (hold > (sim.state.status === 'finished' ? 1.1 : 0.35)) {
        reported = true
        const record = !tuned && !bot && sim.state.distance > best
        if (record) {
          best = sim.state.distance
          store.set(`best:${seed}`, String(best))
        }
        hud.showResult(sim.state, { longestAir, record, tuned })
      }
    }

    view.render(prev, next, accumulator / DT, sim.state, paused ? 0 : dt, intro)
    hud.update(sim.state, best, car.engine.redline, dt)

    frames++
    fpsTime += (time - fpsMark) / 1000
    fpsMark = time
    if (fpsTime >= 0.5) {
      fps = frames / fpsTime
      hud.fps(fps)
      // Uch soniya davomida 50 dan past bo'lsa, grafika bir pog'ona tushadi.
      slow = !paused && !document.hidden && fps < 50 ? slow + fpsTime : 0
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
  hud.intro(intro < 0.82)
  requestAnimationFrame(frame)

  // Sinovlar va nosozlik qidirish uchun.
  Object.assign(window, {
    __game: {
      get sim() { return sim },
      get intro() { return intro },
      set intro(v: number) { intro = v },
      view,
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
