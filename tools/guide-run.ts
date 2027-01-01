/** Saytdagi qo'llanma uchun o'lchovlar: hammasi o'yinning o'z fizikasida, dasturiy haydovchi bilan. */
import { CARS, NO_UPGRADES, ROUTES, SURFACES, surfaceId, upgraded, type CarKey, type CarSpec, type Levels, type MapId, type SurfaceKey } from '@sr/content'
import { deckLine, botInput, flatTrack, generateTrack, Simulation, type Track } from '@sr/sim'

export { PHYSICS_VERSION } from '@sr/sim'

const FULL: Levels = [10, 10, 10, 10, 10]
const round = (v: number, digits = 0) => Number(v.toFixed(digits))

/** Tekis asfaltda to'liq gaz: 0–50 km/soat vaqti va shu tezlikdan tormoz yo'li. Eng sekin mashina 60 km/soatga chiqadi, shuning uchun 50 hammasiga yetarli. */
function sprint(car: CarSpec) {
  const sim = new Simulation({ track: flatTrack(2500), car })
  while (sim.state.speed < 50 / 3.6 && sim.state.time < 40) sim.step({ gas: true, brake: false })
  const to50 = sim.state.time
  const from = sim.state.chassis.x
  while (sim.state.speed > 0.3 && sim.state.time < 60) sim.step({ gas: false, brake: true })
  const stop = sim.state.chassis.x - from
  sim.free()
  return { to50: round(to50, 1), stop: round(stop, 1) }
}

function ramp(slope: number, surface: number): Track {
  const flat = flatTrack(160)
  const heightAt = (x: number) => Math.max(0, x - 4) * slope
  return { ...flat, ys: flat.xs.map(heightAt), surface: new Uint8Array(flat.xs.length).fill(surface), heightAt, slopeAt: (x) => (x > 4 ? slope : 0), surfaceAt: () => surface }
}

/** Joyidan qo'zg'alib, 60 metr chiqa oladigan eng tik qiyalik, foizda. */
function climb(car: CarSpec, key: SurfaceKey): number {
  let [ok, bad] = [0, 130]
  while (bad - ok > 1) {
    const at = (ok + bad) >> 1
    const sim = new Simulation({ track: ramp(at / 100, surfaceId(key)), car })
    while (sim.state.status === 'running' && sim.state.time < 25 && sim.state.chassis.x < 64) {
      // Old g'ildirak ko'tarilib ketsa, gaz qo'yib yuboriladi: odam ham shunday haydaydi.
      const lift = sim.state.chassis.angle - Math.atan(at / 100)
      // Bu yerda kuch va tishlashish o'lchanadi, bak hajmi emas.
      sim.vehicle.fuel = 1
      sim.step({ gas: lift < 0.12, brake: false })
    }
    if (sim.state.chassis.x >= 64) ok = at
    else bad = at
    sim.free()
  }
  return ok
}

export interface MapRun { time: number; fuel: number; low: number; coins: number; finished: boolean }
export interface CarGuide {
  stock: { to50: number; stop: number }
  full: { to50: number; stop: number }
  climb: Record<'asphalt' | 'mud' | 'snow', number>
  maps: Record<MapId, MapRun>
}

export function measure(key: CarKey): CarGuide {
  const car = upgraded(CARS[key], NO_UPGRADES)
  const maps = {} as CarGuide['maps']
  for (const r of ROUTES) {
    const sim = new Simulation({ track: generateTrack(r.seed, r.length, r.hard, r.id), car })
    let low = 1
    while (sim.state.status === 'running' && sim.state.time < 400) {
      sim.step(botInput(sim))
      low = Math.min(low, sim.state.fuel)
    }
    maps[r.id] = { time: round(sim.state.time, 1), fuel: round(sim.state.fuel, 2), low: round(low, 2), coins: sim.state.coins, finished: sim.state.status === 'finished' }
    sim.free()
  }
  return {
    stock: sprint(car),
    full: sprint(upgraded(CARS[key], FULL)),
    climb: { asphalt: climb(car, 'asphalt'), mud: climb(car, 'mud'), snow: climb(car, 'snow') },
    maps,
  }
}

export interface MapGuide {
  /** [metr, balandlik] — chizma uchun soddalashtirilgan kesim. */
  profile: [number, number][]
  /** Yo'lning haqiqiy qiyaligi 10 metrda o'lchanadi. */
  steepest: { up: number; down: number; at: number }
  climb: number
  lowest: number
  highest: number
  surfaces: { key: SurfaceKey; share: number }[]
  zones: { from: number; to: number; key: SurfaceKey }[]
  /** Tezlik bilan ustiga chiqiladigan baland ko'priklar. */
  decks: { from: number; to: number; speed: number }[]
  /** Jarlik ustidagi, sekinlagan mashina ostida sinadigan ko'priklar. */
  spans: { from: number; to: number }[]
  items: Record<string, number>
  /** Benzin kanistrlarining joyi, metr. */
  fuel: number[]
}

export function survey(id: MapId): MapGuide {
  const r = ROUTES.find((x) => x.id === id)!
  const t = generateTrack(r.seed, r.length, r.hard, r.id)
  const profile: [number, number][] = []
  for (let x = 0; x <= r.length; x += 10) profile.push([x, round(t.heightAt(x), 1)])
  // Tiklik va yer ulushi ko'prik ustidan yurgan mashina uchun hisoblanadi, jar tubidan emas.
  const over = (x: number) => t.spans.find((s) => x >= s.x0 && x <= s.x1)
  const road = (x: number) => { const s = over(x); return s ? deckLine(s, x) : t.heightAt(x) }
  const steepest = { up: 0, down: 0, at: 0 }
  let climbed = 0
  for (let x = 0; x < r.length - 10; x += 2) {
    const s = (road(x + 10) - road(x)) / 10
    if (s > steepest.up) { steepest.up = s; steepest.at = x }
    steepest.down = Math.max(steepest.down, -s)
    climbed += Math.max(0, road(x + 2) - road(x))
  }
  const zones: MapGuide['zones'] = []
  for (let x = 0; x < r.length; x++) {
    const key = SURFACES[t.surfaceAt(x)].key
    const last = zones[zones.length - 1]
    if (last?.key === key) last.to = x + 1
    else zones.push({ from: x, to: x + 1, key })
  }
  const share = new Map<SurfaceKey, number>()
  for (let x = 0; x < r.length; x++) {
    const key = over(x) ? 'boards' : SURFACES[t.surfaceAt(x)].key
    share.set(key, (share.get(key) ?? 0) + 1)
  }
  const items: Record<string, number> = {}
  for (const i of t.items) items[i.kind] = (items[i.kind] ?? 0) + 1
  const hs = profile.map((p) => p[1])
  return {
    profile, steepest: { up: round(steepest.up * 100), down: round(steepest.down * 100), at: steepest.at },
    climb: round(climbed), lowest: Math.min(...hs), highest: Math.max(...hs),
    surfaces: [...share].map(([key, m]) => ({ key, share: round((m / r.length) * 100) })).sort((a, b) => b.share - a.share),
    zones, decks: t.decks.map((d) => ({ from: round(d.x0), to: round(d.x1), speed: round(d.speed * 3.6) })),
    spans: t.spans.map((s) => ({ from: round(s.x0), to: round(s.x1) })), items,
    fuel: t.items.filter((i) => i.kind === 'fuel').map((i) => round(i.x)),
  }
}
