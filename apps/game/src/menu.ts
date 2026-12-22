import { BRAND, CAR_KEYS, CARS, MAX_LEVEL, ROUTES, UPGRADES, upgradeCost, upgraded, type CarKey, type CarSpec } from '@sr/content'
import { lofts } from './car/body.ts'
import type { V3 } from './car/loft.ts'
import { SHAPES } from './car/shapes.ts'
import type { Save } from './save.ts'
import type { Frame } from './view.ts'

export interface MenuEvents {
  drive(): void
  /** Ko'rsatilayotgan mashina yoki uning darajasi o'zgardi. */
  show(key: CarKey): void
}

export const money = (n: number) => String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, ' ')
export const coin = '<svg class="coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5"/><circle cx="10" cy="10" r="5"/></svg>'

/** Solishtirish uchun ko'rsatkichlar, 0…1. */
function stats(car: CarSpec): [string, number][] {
  const power = Math.max(...car.engine.curve.map(([rpm, nm]) => rpm * nm)) * 0.1047
  const top = Math.cbrt(power / (0.6 * car.dragArea))
  return [
    ['Tezlik', Math.min(1, top / 130)],
    ['Tezlanish', Math.min(1, Math.sqrt(power / car.mass / 560))],
    ['Tishlashish', Math.min(1, (car.grip - 0.7) / 0.9)],
    ['Bak', Math.min(1, car.tank / 60)],
  ]
}

/** Yon siluet: 3D kuzovning o'zidan olinadi, hamma mashina bir xil masshtabda. */
function silhouette(key: CarKey): string {
  const shape = SHAPES[key]
  const { body, cabin } = lofts(shape)
  const r = CARS[key].wheel.radius
  const S = 26 // 1 metr
  const at = ([x, y]: V3) => `${(x * S).toFixed(1)} ${(-y * S).toFixed(1)}`
  const run = (f: (t: number) => V3, n: number) => Array.from({ length: n + 1 }, (_, i) => at(f(i / n)))
  const outline = (l: typeof body) => 'M' + [
    ...run((t) => l.point(l.uMax * t, 0), 14), ...run((t) => l.point(l.uMax, l.vMax * t), 8),
    ...run((t) => l.point(l.uMax * (1 - t), l.vMax), 40), ...run((t) => l.point(0, l.vMax * (1 - t)), 8),
  ].join('L') + 'Z'
  const wheels = shape.axles.map((x) => `<circle class="well" cx="${x * S}" cy="0" r="${shape.arch * S}"/><circle class="tyre" cx="${x * S}" cy="0" r="${r * S - 1}"/>`).join('')
  const half = Math.max(...shape.body.map((b) => Math.abs(b[0]))) * S + 4
  const top = 1.62 * S
  return `<svg viewBox="${-half} ${-top} ${half * 2} ${top + r * S}" style="width:${half * 2}px" aria-hidden="true"><path d="${outline(cabin)}"/><path d="${outline(body)}"/>${wheels}</svg>`
}

export class Menu {
  readonly root: HTMLElement
  private shown: CarKey
  private open = false
  private readonly $ = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!

  constructor(parent: HTMLElement, private readonly save: Save, private readonly events: MenuEvents) {
    this.shown = save.data.car
    this.root = document.createElement('section')
    this.root.className = 'menu'
    this.root.hidden = true
    this.root.setAttribute('aria-label', 'Garaj')
    this.root.innerHTML = `
      <header><h1>${BRAND.name}</h1><p class="purse">${coin}<b></b><span class="sr">tanga</span></p>
        <button data-a="tuning" class="gear" aria-label="Sozlash"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9m5 0h2M4 17h2m5 0h9M13 4v6M6 14v6"/></svg></button></header>
      <div class="spec"><h2></h2><p class="about"></p><p class="facts"></p><dl class="stats"></dl><div class="parts"></div></div>
      <div class="go"><div class="routes" role="radiogroup" aria-label="Yoʻl"></div><button class="drive"></button><p class="short"></p></div>
      <div class="cars" role="radiogroup" aria-label="Mashinalar">${CAR_KEYS.map((k) => `<button role="radio" data-car="${k}">${silhouette(k)}<span></span></button>`).join('')}</div>`
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button')
      if (!b) return
      if (b.dataset.car) this.select(b.dataset.car as CarKey)
      else if (b.dataset.part) this.upgrade(Number(b.dataset.part))
      else if (b.dataset.route) { this.save.chooseRoute(b.dataset.route); this.paint() }
      else if (b.classList.contains('drive')) this.act()
    })
    window.addEventListener('keydown', (e) => {
      if (!this.open || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).matches?.('input, select, textarea')) return
      if (e.code === 'Enter' && document.activeElement === document.body && this.save.owns(this.shown)) return this.events.drive()
      const step = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0
      if (step) this.select(CAR_KEYS[Math.min(CAR_KEYS.length - 1, Math.max(0, CAR_KEYS.indexOf(this.shown) + step))])
    })
  }

  show(): void {
    this.open = true
    this.root.hidden = false
    this.shown = this.save.data.car
    this.paint()
    this.reveal()
  }

  hide(): void {
    this.open = false
    this.root.hidden = true
  }

  /** Mashina uchun bo'sh qolgan joy: panellarning haqiqiy o'rnidan hisoblanadi. */
  frame(): Frame {
    const [w, h] = [innerWidth, innerHeight]
    const box = (sel: string) => this.$(sel).getBoundingClientRect()
    const top = box('header').bottom
    const spec = box('.spec')
    const go = box('.go')
    // Tik ekranda matn pastda, mashina uning tepasida turadi.
    if (spec.top - top > h * 0.12) return { x: 0, y: top / h, w: 1, h: Math.max(0.15, (spec.top - top) / h) }
    const left = spec.right
    return { x: left / w, y: top / h, w: (go.left - left) / w, h: (box('.cars').top - top) / h }
  }

  private select(key: CarKey): void {
    if (key === this.shown) return
    this.shown = key
    this.save.select(key)
    this.paint()
    this.reveal()
    this.events.show(key)
  }

  private act(): void {
    if (this.save.owns(this.shown)) this.events.drive()
    else if (this.save.buy(this.shown)) this.paint()
  }

  private upgrade(part: number): void {
    if (!this.save.upgrade(this.shown, part)) return
    this.paint()
    this.events.show(this.shown)
    this.root.querySelector<HTMLButtonElement>(`[data-part="${part}"]`)?.focus({ preventScroll: true })
  }

  private reveal(): void {
    this.root.querySelector(`[data-car="${this.shown}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' })
  }

  private paint(): void {
    const { save, shown } = this
    const { coins } = save.data
    const base = CARS[shown]
    const levels = save.levels(shown)
    const car = upgraded(base, levels)
    const mine = save.owns(shown)
    this.root.classList.toggle('mine', mine)
    this.$('.purse b').textContent = money(coins)
    this.$('.spec h2').textContent = base.name
    this.$('.about').textContent = base.about
    const { front, rear } = base.drive
    this.$('.facts').textContent = `${base.horsepower} ot kuchi, ${money(base.mass)} kg, ${front > 0 && rear > 0 ? 'toʻliq' : front > 0 ? 'old' : 'orqa'} yuritma`
    this.$('.stats').innerHTML = stats(car).map(([name, v]) => `<div><dt>${name}</dt><dd style="--v:${v.toFixed(3)}"><span class="sr">${Math.round(v * 100)} / 100</span></dd></div>`).join('')
    this.$('.parts').innerHTML = !mine ? '' : UPGRADES.map((u, i) => {
      const full = levels[i] >= MAX_LEVEL
      const cost = upgradeCost(base, levels[i])
      return `<button data-part="${i}" ${full || coins < cost ? 'disabled' : ''} title="${u.hint}"><span>${u.name}</span><i style="--n:${levels[i]}"></i><b>${full ? 'toʻla' : coin + money(cost)}</b><span class="sr">${levels[i]} / ${MAX_LEVEL} daraja</span></button>`
    }).join('')
    for (const k of CAR_KEYS) {
      const b = this.$<HTMLButtonElement>(`[data-car="${k}"]`)
      const has = save.owns(k)
      b.setAttribute('aria-checked', String(k === shown))
      b.classList.toggle('mine', has)
      b.classList.toggle('near', !has && coins >= CARS[k].price)
      b.setAttribute('aria-label', `${CARS[k].name}, ${has ? 'sizniki' : money(CARS[k].price) + ' tanga'}`)
      b.querySelector('span')!.innerHTML = has ? '' : coin + money(CARS[k].price)
    }
    const route = save.route
    this.$('.routes').innerHTML = ROUTES.map((r) => {
      const need = save.locked(r)
      const best = save.best(r.id)
      const note = need ? `oldingisida ${money(need)} m yuring` : best ? `rekord ${money(best)} m` : `${money(r.length)} m`
      return `<button role="radio" data-route="${r.id}" aria-checked="${r === route}" ${need ? 'disabled' : ''}><span>${r.name}</span><small>${note}</small>${r.bonus > 1 ? `<em>${coin}×${String(r.bonus).replace('.', ',')}<span class="sr"> tanga</span></em>` : ''}</button>`
    }).join('')
    const drive = this.$<HTMLButtonElement>('.drive')
    const missing = base.price - coins
    drive.innerHTML = mine ? 'Haydash' : `Sotib olish ${coin}<span>${money(base.price)}</span>`
    drive.disabled = !mine && missing > 0
    this.$('.short').textContent = !mine && missing > 0 ? `Yana ${money(missing)} tanga yigʻing` : ''
  }
}
