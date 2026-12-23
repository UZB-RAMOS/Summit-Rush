import { BRAND, CAR_KEYS, CARS, MAX_LEVEL, ROUTES, UPGRADES, upgradeCost, upgraded, type CarKey, type CarSpec } from '@sr/content'
import portraits from './assets/cars/index.json'
import type { Save } from './save.ts'
import type { Frame } from './view.ts'

/** Sayt ichida (/game/) ochilgan: nom bosh sahifaga olib boradi. */
const onSite = location.pathname.endsWith('/game/')

/** Hud bilan bir xil karnay belgisi (hud.ts bu fayldan import qiladi, teskarisi aylana bo'lardi). */
export const SPEAKER = '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path class="wave" d="M15.5 9a4.3 4.3 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11"/><path class="cross" d="M16 9.5l5 5M21 9.5l-5 5"/>'

export interface MenuEvents {
  /** Tugma ovozi: tanlash, sotib olish, qism o'rnatish. */
  sound(kind: 'pick' | 'buy' | 'upgrade'): void
  drive(): void
  /** Ko'rsatilayotgan mashina yoki uning darajasi o'zgardi. */
  show(key: CarKey): void
}

export const money = (n: number) => String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, ' ')
export const coin = '<svg class="coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5"/><circle cx="10" cy="10" r="5"/></svg>'

const lock = '<svg class="lock" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 7V5a4 4 0 0 1 8 0v2"/><rect x="3" y="7" width="10" height="7" rx="1.5"/></svg>'

const NAMES = ['Tezlik', 'Tezlanish', 'Tishlashish', 'Bak']
function measure(car: CarSpec): number[] {
  const power = Math.max(...car.engine.curve.map(([rpm, nm]) => rpm * nm)) * 0.1047
  return [Math.cbrt(power / (0.6 * car.dragArea)), Math.sqrt(power / car.mass), car.grip, car.tank]
}
const MEASURES = CAR_KEYS.map((k) => measure(CARS[k]))
const RANGE = NAMES.map((_, i) => [Math.min(...MEASURES.map((m) => m[i])), Math.max(...MEASURES.map((m) => m[i]))])

/** Solishtirish uchun ko'rsatkichlar, 0…1: eng kuchsiz mashina — 0,25, eng kuchlisi — 1. */
const stats = (car: CarSpec): [string, number][] =>
  measure(car).map((v, i) => [NAMES[i], 0.25 + (0.75 * (v - RANGE[i][0])) / (RANGE[i][1] - RANGE[i][0])])

export const PICTURES = import.meta.glob<string>('./assets/{cars,maps}/*.webp', { eager: true, query: '?url', import: 'default' })

/** Kichik mashina: o'yin modelidan olingan rasm (npm run portraits), hammasi bir xil masshtabda. */
export function miniature(key: CarKey): string {
  const { width, height } = portraits[key]
  return `<img src="${PICTURES[`./assets/cars/${key}.webp`]}" width="${width}" height="${height}" style="--w:${width}" alt="" draggable="false" />`
}

export class Menu {
  readonly root: HTMLElement
  private shown: CarKey
  private open = false
  /** Ustida boshqa oyna ochiq: klaviatura menyuga tegmaydi. */
  covered = false
  private readonly $ = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!

  constructor(parent: HTMLElement, private readonly save: Save, private readonly events: MenuEvents) {
    this.shown = save.data.car
    this.root = document.createElement('section')
    this.root.className = 'menu'
    this.root.hidden = true
    this.root.setAttribute('aria-label', 'Garaj')
    this.root.innerHTML = `
      <header><h1>${onSite ? `<a href="../">${BRAND.name}</a>` : BRAND.name}</h1><p class="purse">${coin}<b></b><span class="sr">tanga</span></p>
        <button data-a="duel" class="duel" aria-label="Kunlik trassa va doʻst bilan bellashish"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4m0 1h13l-3 4 3 4H5"/></svg><span>Kunlik trassa</span></button>
        <button data-a="mute" class="gear sound" aria-label="Ovoz" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true">${SPEAKER}</svg></button>
        <button data-a="tuning" class="gear" aria-label="Sozlash"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9m5 0h2M4 17h2m5 0h9M13 4v6M6 14v6"/></svg></button></header>
      <div class="spec"><h2></h2><p class="about"></p><p class="facts"></p><dl class="stats"></dl><div class="parts"></div></div>
      <div class="go"><div class="routes" role="radiogroup" aria-label="Xarita"></div><p class="trip"></p><button class="drive"></button><p class="short"></p></div>
      <div class="cars" role="radiogroup" aria-label="Mashinalar">${CAR_KEYS.map((k) => `<button role="radio" data-car="${k}">${miniature(k)}<span></span></button>`).join('')}</div>`
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button')
      if (!b) return
      if (b.dataset.car) this.select(b.dataset.car as CarKey)
      else if (b.dataset.part) this.upgrade(Number(b.dataset.part))
      else if (b.dataset.route) { this.save.chooseRoute(b.dataset.route); this.events.sound('pick'); this.paint() }
      else if (b.classList.contains('drive')) this.act()
    })
    window.addEventListener('keydown', (e) => {
      if (!this.open || this.covered || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).matches?.('input, select, textarea')) return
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
    this.events.sound('pick')
    this.save.select(key)
    this.paint()
    this.reveal()
    this.events.show(key)
  }

  private act(): void {
    if (this.save.owns(this.shown)) this.events.drive()
    else if (this.save.buy(this.shown)) { this.events.sound('buy'); this.paint() }
  }

  private upgrade(part: number): void {
    if (!this.save.upgrade(this.shown, part)) return
    this.events.sound('upgrade')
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
      return `<button role="radio" data-route="${r.id}" aria-checked="${r === route}" ${need ? 'disabled' : ''} style="background-image:url(${PICTURES[`./assets/maps/${r.id}.webp`]})"><span>${r.name}</span>${need ? `<small>${lock}<span class="sr">Yopiq. Oldingi xaritada </span>${money(need)} m<span class="sr"> yuring</span></small>` : ''}</button>`
    }).join('')
    const best = save.best(route.id)
    const next = ROUTES.find((r) => save.locked(r))
    // Tanlangan xarita haqida bir qator; hali rekord yo'q bo'lsa — keyingisini ochish sharti.
    this.$('.trip').innerHTML = `<span>${best ? `Rekord ${money(best)} / ${money(route.length)} m` : `Uzunligi ${money(route.length)} m`}</span>${route.bonus > 1 ? `<b>${coin}×${String(route.bonus).replace('.', ',')}<span class="sr"> tanga</span></b>` : ''}${next ? `<small>${lock}${next.name}: ${ROUTES[ROUTES.indexOf(next) - 1].name}da ${money(next.unlock)} m yuring</small>` : ''}`
    const drive = this.$<HTMLButtonElement>('.drive')
    const missing = base.price - coins
    drive.innerHTML = mine ? 'Haydash' : `Sotib olish ${coin}<span>${money(base.price)}</span>`
    drive.disabled = !mine && missing > 0
    this.$('.short').textContent = !mine && missing > 0 ? `Yana ${money(missing)} tanga yigʻing` : ''
  }
}
