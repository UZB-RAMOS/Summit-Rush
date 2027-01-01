import { ROUTES, starCoins, CARS, DAILY_TRIES, GIFTS, isPeak, isRare, KITS, LADDERS, levelCoins, levelCost, levelGems, missionsOf, NO_UPGRADES, partGems, partPrice, passReward, PEAKS, ROAD_DAY, seasonById, SOUM, STATS, upgradeCost, type CarKey, type Cost, type Levels, type Slot } from '@sr/content'
import type { Entries } from '@sr/net'
import { mixesOf, newPass, parse, read, textOf, type Data, type Pass } from './save.ts'

/** Ikkala qurilmada ham olingan qismlarning narxi. Noyob to'plam bilan sovg'a kelgan qismga tanga to'lanmagan, demak qaytmaydi ham. */
function doubled(mine: string[], theirs: string[], base: string[]): Cost {
  const shared = mine.filter((g) => theirs.includes(g))
  const gifts = KITS.filter(isRare).map((k) => Object.entries(k.style).map((p) => p.join(':'))).filter((list) => list.every((g) => shared.includes(g))).flat()
  const cost = { coins: 0, gems: 0 }
  for (const g of shared) {
    if (base.includes(g)) continue
    const [slot, id] = g.split(':') as [Slot, string]
    cost.gems += partGems(slot, id)
    if (!gifts.includes(g)) cost.coins += partPrice(slot, id) ?? 0
  }
  return cost
}

/** Mavsum: ikkala qurilmadagi ball va missiyalar qo'shiladi, olingan mukofotlar birlashadi. */
function mergePass(base: Pass | undefined, a: Pass, b: Pass): { pass: Pass; coins: number; gems: number } {
  if (a.season !== b.season) return { pass: a.season > b.season ? a : b, coins: 0, gems: 0 }
  const o = base?.season === a.season ? base : null
  const from = o ?? newPass(a.season)
  const sum = (x: number, y: number, z: number) => (o || !base ? Math.max(x, y, o ? x + y - z : 0) : x + y)
  const day = Math.max(a.day, b.day)
  const [p, q, r] = [a, b, from].map((d) => (d.day === day ? d.today : 0))
  const tasks: Pass['tasks'] = {}
  for (const m of a.season ? missionsOf(a.season) : []) {
    const [x, y, z] = [a, b, from].map((d) => d.tasks[m.id] ?? 0)
    const v = isPeak(m.stat) ? Math.max(x, y) : Math.min(m.goal, sum(x, y, z))
    if (v > 0) tasks[m.id] = v
  }
  // Ikkala qurilmada ham olingan daraja: ikkinchi mukofoti qaytarib olinadi.
  let [coins, gems] = [0, 0]
  const both = (paid: boolean) => {
    const [x, y, z] = [a, b, from].map((d) => (paid ? d.paid : d.free))
    for (const l of x) {
      if (!y.includes(l) || z.includes(l)) continue
      const reward = passReward(seasonById(a.season).month, l, paid)
      if (reward && 'coins' in reward) coins += reward.coins
      if (reward && 'gems' in reward) gems += reward.gems
    }
    return [...new Set([...x, ...y])].sort((n, m) => n - m)
  }
  return { pass: { season: a.season, road: sum(a.road, b.road, from.road), day, today: Math.min(ROAD_DAY, sum(p, q, r)), tasks, free: both(false), paid: both(true) }, coins, gems }
}

/**
 * Bitta akkaunt ikki qurilmada o'ynalgan: ikkalasining yutug'i ham qoladi.
 * `base` — oxirgi marta bir xil bo'lgan holat. U yo'q bo'lsa, tanga qo'shilmaydi, kattasi olinadi.
 */
export function merge(base: Data | null, mine: Data, theirs: Data): Data {
  const cars: Data['cars'] = {}
  const styles: Data['styles'] = {}
  // Ikkala qurilmada ham bir xil narsa olingan bo'lsa, bittasining puli qaytadi.
  let twice = 0
  let again = 0 // xuddi shunday qaytadigan olmos
  for (const k of new Set([...Object.keys(mine.cars), ...Object.keys(theirs.cars)]) as Set<CarKey>) {
    const [a, b, o] = [mine, theirs, base].map((d) => d?.cars[k])
    // Pulga olingan mashina tanga emas: ikkala qurilmada chiqqani uchun hech narsa qaytmaydi.
    if (a && b && !o && !SOUM[k]) twice += CARS[k].price
    cars[k] = NO_UPGRADES.map((_, i) => {
      const from = o?.[i] ?? 0
      if (a && b) for (let l = from; l < Math.min(a[i], b[i]); l++) twice += upgradeCost(CARS[k], l)
      return Math.max(a?.[i] ?? 0, b?.[i] ?? 0)
    }) as Levels
    const [x, y, z] = [mine, theirs, base].map((d) => d?.styles[k])
    if (!x && !y) continue
    const paid = doubled(x?.got ?? [], y?.got ?? [], z?.got ?? [])
    twice += paid.coins
    again += paid.gems
    styles[k] = { on: { ...(x ?? y)!.on }, got: [...new Set([...(x?.got ?? []), ...(y?.got ?? [])])] }
  }
  const stats: Data['stats'] = {}
  const done: Data['done'] = {}
  for (const s of STATS) {
    const [a, b, o] = [mine, theirs, base].map((d) => d?.stats[s] ?? 0)
    stats[s] = PEAKS.includes(s) || !base ? Math.max(a, b) : Math.max(a, b, a + b - o)
    const [p, q, r] = [mine, theirs, base].map((d) => d?.done[s] ?? 0)
    done[s] = Math.max(p, q)
    // Bir mukofot ikki marta olinmaydi.
    const { steps } = LADDERS.find((l) => l.stat === s)!
    for (let i = r; i < Math.min(p, q); i++) twice -= steps[i][1]
  }
  if (mine.gift.day === theirs.gift.day && mine.gift.day !== base?.gift.day) twice -= GIFTS[(base?.gift.step ?? 0) % GIFTS.length]
  // Ikkala qurilmada ham olingan daraja: hisobdan ikki marta ketgani qaytadi, ikkinchi mukofoti esa olinadi.
  let climbed = 0
  for (let l = base?.level ?? 1; l < Math.min(mine.level, theirs.level); l++) { climbed += levelCost(l); again -= levelGems(l + 1); twice -= levelCoins(l + 1) }
  const season = mergePass(base?.pass, mine.pass, theirs.pass)
  twice -= season.coins
  again -= season.gems
  const grown = base ? theirs.grown + mine.grown - base.grown + climbed - season.gems : Math.max(mine.grown, theirs.grown)
  const gems = base ? theirs.gems + mine.gems - base.gems + again : Math.max(mine.gems, theirs.gems)
  // Kunlik trassa: ikkala qurilmadagi urinishlar qo'shiladi.
  const day = Math.max(mine.daily.day, theirs.daily.day)
  const [runs, others, before] = [mine, theirs, base].map((d) => (d?.daily.day === day ? d.daily.runs : 0))
  const best: Record<string, number> = { ...theirs.best }
  for (const [k, v] of Object.entries(mine.best)) best[k] = Math.max(best[k] ?? 0, v)
  const stars: Data['stars'] = {}
  for (const r of ROUTES) {
    const [a, b, o] = [mine, theirs, base].map((d) => d?.stars[r.id] ?? 0)
    if (a | b) stars[r.id] = a | b
    twice -= starCoins(r, a & b & ~o) // bitta yulduzning mukofoti ikki marta olinmaydi
  }
  const coins = base ? theirs.coins + mine.coins - base.coins + twice : Math.max(mine.coins, theirs.coins)
  return {
    coins: Math.min(1e9, Math.max(0, coins)), gems: Math.min(1e6, Math.max(0, gems)), grown: Math.min(1e6, Math.max(0, grown)), level: Math.max(mine.level, theirs.level), cars, styles, stats, done, best, stars, car: mine.car, route: mine.route,
    gift: { day: Math.max(mine.gift.day, theirs.gift.day), step: Math.max(mine.gift.step, theirs.gift.step) },
    daily: { day, runs: Math.min(DAILY_TRIES, base ? runs + others - before : Math.max(runs, others)) },
    skins: [...new Set([...theirs.skins, ...mine.skins])], mixes: mixesOf([...theirs.mixes, ...mine.mixes]), pass: season.pass,
  }
}

/** Akkauntning hamma yozuvi: progress birlashadi, arvohlardan uzoqroq yurgani, kalitlardan serverdagisi qoladi. */
export function mergeEntries(base: Entries | null, mine: Entries, theirs: Entries): Entries {
  const out: Entries = { ...mine, ...theirs }
  for (const [k, v] of Object.entries(mine)) if (base && theirs[k] === base[k]) out[k] = v // faqat biz o'zgartirganmiz
  const [b, m, o] = [base?.save, mine.save, theirs.save].map((x) => (x === undefined ? null : parse(x)))
  if (!m || !o) return out
  if (mine.save !== base?.save && theirs.save !== base?.save) out.save = textOf(merge(b && read(b), read(m), read(o)), { ...m, ...o })
  const [x, y] = [read(m).best, read(o).best]
  for (const k of Object.keys(mine)) {
    if (!k.startsWith('ghost:') || k === 'ghost:kun') continue
    const map = k.slice(6)
    if ((x[map] ?? 0) > (y[map] ?? 0)) out[k] = mine[k]
  }
  return out
}
