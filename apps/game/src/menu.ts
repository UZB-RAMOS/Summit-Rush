import { BRAND, CAR_KEYS, CARS, GIFTS, MAX_LEVEL, partPrice, ROUTES, TUNING, UPGRADES, upgradeCost, upgraded, type CarKey, type CarSpec, type Slot, type Stat, type Style } from '@sr/content'
import { accentOf, css, paintColor } from './accent.ts'
import portraits from './assets/cars/index.json'
import { sample } from './icons.ts'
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
  /** Mashinaning ko'rinishi o'zgardi yoki sinab ko'rilyapti. */
  dress(style: Style): void
  /** Mashina shu qismi ko'rinadigan qilib buriladi. */
  pose(slot: Slot | null): void
  /** Yangi mashina olindi. */
  bought(): void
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

const TABS = [
  ['cars', 'Mashinalar'], ['parts', 'Kuchaytirish'], ['looks', 'Tuning'], ['routes', 'Xaritalar'], ['tasks', 'Vazifalar'],
] as const
export type Tab = (typeof TABS)[number][0]

/** Vazifadagi son: 1000 km, 2,5 s. */
const amount = (v: number) => (v < 100 && v % 1 ? (Math.floor(v * 10) / 10).toFixed(1).replace('.', ',') : money(v))
/** UTC kun raqami: kunlik sovg'a va kunlik trassa birga almashadi. */
const today = () => Math.floor(Date.now() / 86_400_000)

/**
 * Garaj. Mashina butun ekranda turadi, pastda bitta stol: besh bo'lim shu yerda almashadi.
 * Urg'u rangi — mashinaning o'z bo'yog'i.
 */
export class Menu {
  readonly root: HTMLElement
  private shown: CarKey
  private open = false
  private tab: Tab = 'cars'
  private slot: Slot = 'paint'
  /** Ko'rib turilgan, hali o'rnatilmagan qism. */
  private trying: string | null = null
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
      <header><h1>${onSite ? `<a href="../">${BRAND.name}</a>` : BRAND.name}</h1>
        <button data-a="online" class="duel" aria-label="Onlayn poyga"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17"/></svg><span>Onlayn</span></button>
        <button data-a="duel" class="duel" aria-label="Kunlik trassa va doʻst bilan bellashish"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4m0 1h13l-3 4 3 4H5"/></svg><span>Kunlik trassa</span></button>
        <p class="purse">${coin}<b></b><span class="sr">tanga</span></p>
        <button data-a="mute" class="gear sound" aria-label="Ovoz" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true">${SPEAKER}</svg></button>
        <button data-a="tuning" class="gear" aria-label="Sozlash"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9m5 0h2M4 17h2m5 0h9M13 4v6M6 14v6"/></svg></button></header>
      <div class="spec"><h2></h2><p class="facts"></p><p class="about"></p><dl class="stats"></dl></div>
      <div class="go">
        <p class="short"></p>
        <button class="drive"></button>
        <button class="ticket"><i></i><span><b></b><small></small></span></button>
      </div>
      <div class="dock">
        <div class="tabs" role="tablist" aria-label="Garaj boʻlimlari">${TABS.map(([id, name]) => `<button role="tab" id="tab-${id}" data-tab="${id}" aria-controls="panel-${id}">${name}<em hidden></em></button>`).join('')}</div>
        <div class="panel cars" role="tabpanel" id="panel-cars" aria-labelledby="tab-cars"><div class="lane" role="radiogroup" aria-label="Mashinalar">${CAR_KEYS.map((k) => `<button role="radio" data-car="${k}">${miniature(k)}<span></span></button>`).join('')}</div></div>
        <div class="panel parts" role="tabpanel" id="panel-parts" aria-labelledby="tab-parts"></div>
        <div class="panel looks" role="tabpanel" id="panel-looks" aria-labelledby="tab-looks"><div class="slots" role="radiogroup" aria-label="Qaysi qism"></div><div class="choices" role="radiogroup" aria-label="Tanlov"></div><button class="fit"></button></div>
        <div class="panel routes" role="tabpanel" id="panel-routes" aria-labelledby="tab-routes"><div class="lane" role="radiogroup" aria-label="Xarita"></div></div>
        <div class="panel tasks" role="tabpanel" id="panel-tasks" aria-labelledby="tab-tasks"></div>
      </div>`
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button')
      if (!b) return
      const { car, part, route, tab, slot, look, claim } = b.dataset
      if (car) this.select(car as CarKey)
      else if (part) this.upgrade(Number(part))
      else if (route) { this.save.chooseRoute(route); this.events.sound('pick'); this.paint() }
      else if (tab) this.go(tab as Tab)
      else if (slot) this.pickSlot(slot as Slot)
      else if (look !== undefined) this.pickLook(look)
      else if (claim) this.claim(claim)
      else if (b.classList.contains('fit')) this.fit(this.trying ?? '')
      else if (b.classList.contains('ticket')) this.go('routes')
      else if (b.classList.contains('drive')) this.act()
    })
    // Sichqoncha g'ildiragi qatorni yon tomonga suradi.
    for (const lane of this.root.querySelectorAll<HTMLElement>('.lane, .choices, .tasks')) lane.addEventListener('wheel', (e) => { if (!e.deltaX) lane.scrollLeft += e.deltaY }, { passive: true })
    window.addEventListener('keydown', (e) => {
      if (!this.open || this.covered || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).matches?.('input, select, textarea')) return
      if (e.code === 'Enter' && document.activeElement === document.body && this.save.owns(this.shown)) return this.events.drive()
      const step = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0
      if (!step) return
      if ((e.target as Element).closest?.('.tabs')) {
        const i = TABS.findIndex(([id]) => id === this.tab)
        this.go(TABS[(i + step + TABS.length) % TABS.length][0])
        this.$(`[data-tab="${this.tab}"]`).focus()
      } else this.select(CAR_KEYS[Math.min(CAR_KEYS.length - 1, Math.max(0, CAR_KEYS.indexOf(this.shown) + step))])
    })
  }

  show(): void {
    this.open = true
    this.root.hidden = false
    this.shown = this.save.data.car
    this.trying = null
    this.paint()
    this.reveal()
  }

  hide(): void {
    this.open = false
    this.root.hidden = true
    this.untry()
  }

  /** Mashina uchun bo'sh qolgan joy: panellarning haqiqiy o'rnidan hisoblanadi. */
  frame(): Frame {
    const [w, h] = [innerWidth, innerHeight]
    const box = (sel: string) => this.$(sel).getBoundingClientRect()
    const top = box('header').bottom
    const spec = box('.spec')
    const desk = box('.dock').top
    // Tik ekranda nom tepada, tugma pastda, mashina o'rtada butun enida turadi.
    if (w < h) return { x: 0, y: spec.bottom / h, w: 1, h: Math.max(0.15, (box('.go').top - spec.bottom) / h) }
    const left = Math.min(spec.right, w * 0.36)
    const right = box('.drive').left
    return { x: left / w, y: top / h, w: Math.max(0.3, (right - left) / w), h: (desk - top) / h }
  }

  private go(tab: Tab): void {
    if (tab === this.tab) return
    this.untry()
    this.tab = tab
    this.events.sound('pick')
    this.events.pose(tab === 'looks' ? this.slot : null)
    this.paint()
    this.reveal()
  }

  /** Ko'rilgan, lekin olinmagan qism mashinadan yechiladi. */
  private untry(): void {
    if (this.trying === null) return
    this.trying = null
    this.events.dress(this.save.style(this.shown))
  }

  private select(key: CarKey): void {
    if (key === this.shown) return
    this.shown = key
    this.trying = null
    this.events.sound('pick')
    this.save.select(key)
    this.paint()
    this.reveal()
    this.events.show(key)
  }

  private act(): void {
    if (this.save.owns(this.shown)) this.events.drive()
    else if (this.save.buy(this.shown)) { this.events.sound('buy'); this.events.bought(); this.paint() }
  }

  private upgrade(part: number): void {
    if (!this.save.upgrade(this.shown, part)) return
    this.events.sound('upgrade')
    this.paint()
    this.events.show(this.shown)
    this.refocus(`[data-part="${part}"]`)
  }

  private pickSlot(slot: Slot): void {
    this.untry()
    this.slot = slot
    this.events.sound('pick')
    this.events.pose(slot)
    this.paint()
    this.refocus(`[data-slot="${slot}"]`)
    this.reveal()
  }

  /** Bosilgan qism darhol mashinada ko'rinadi; olingan bo'lsa, shu zahoti o'rnatiladi. */
  private pickLook(id: string): void {
    if (this.save.hasPart(this.shown, this.slot, id) && this.save.owns(this.shown)) this.fit(id)
    else {
      this.trying = id
      this.events.sound('pick')
      this.events.dress(this.look)
      this.paint()
    }
    this.refocus(`[data-look="${id}"]`)
  }

  private fit(id: string): void {
    const had = this.save.hasPart(this.shown, this.slot, id)
    if (!this.save.fit(this.shown, this.slot, id)) return
    this.trying = null
    this.events.sound(had ? 'pick' : 'upgrade')
    this.events.dress(this.save.style(this.shown))
    this.paint()
    this.refocus(`[data-look="${id}"]`)
  }

  private claim(what: string): void {
    const got = what === 'gift' ? this.save.takeGift(today()) : this.save.claim(what as Stat)
    if (!got) return
    this.events.sound('buy')
    this.paint()
    const purse = this.$('.purse')
    purse.classList.remove('up')
    void purse.offsetWidth // animatsiya qayta boshlansin
    purse.classList.add('up')
    this.$('.tasks').scrollLeft = 0
  }

  /** Ekrandagi ko'rinish: o'rnatilgani, ustiga sinab ko'rilayotgan qism. */
  private get look(): Style {
    const style = this.save.style(this.shown)
    return this.trying === null ? style : { ...style, [this.slot]: this.trying }
  }

  private refocus(sel: string): void {
    this.root.querySelector<HTMLButtonElement>(sel)?.focus({ preventScroll: true })
  }

  private reveal(): void {
    for (const b of this.root.querySelectorAll('.panel:not([hidden]) [aria-checked="true"]')) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' })
  }

  private paint(): void {
    const { save, shown } = this
    const { coins } = save.data
    const base = CARS[shown]
    const mine = save.owns(shown)
    this.root.classList.toggle('mine', mine)
    this.root.style.setProperty('--accent', css(accentOf(paintColor(shown, this.look))))
    this.$('.purse b').textContent = money(coins)
    this.$('.spec h2').textContent = base.name
    this.$('.about').textContent = base.about
    const { front, rear } = base.drive
    this.$('.facts').textContent = `${base.horsepower} ot kuchi, ${money(base.mass)} kg, ${front > 0 && rear > 0 ? 'toʻliq' : front > 0 ? 'old' : 'orqa'} yuritma`
    this.$('.stats').innerHTML = stats(upgraded(base, save.levels(shown))).map(([name, v]) => `<div><dt>${name}</dt><dd style="--v:${v.toFixed(3)}"><span class="sr">${Math.round(v * 100)} / 100</span></dd></div>`).join('')

    for (const [id] of TABS) {
      const b = this.$(`[data-tab="${id}"]`)
      b.setAttribute('aria-selected', String(id === this.tab))
      b.tabIndex = id === this.tab ? 0 : -1
      this.$(`#panel-${id}`).hidden = id !== this.tab
    }
    const tasks = save.tasks()
    const waiting = tasks.filter((t) => t.ready).length + +save.gift(today()).ready
    const badge = this.$('[data-tab="tasks"] em')
    badge.hidden = !waiting
    badge.innerHTML = `${waiting}<span class="sr"> ta mukofot tayyor</span>`

    if (this.tab === 'cars') this.paintCars()
    else if (this.tab === 'parts') this.paintParts()
    else if (this.tab === 'looks') this.paintLooks()
    else if (this.tab === 'routes') this.paintRoutes()
    else this.paintTasks(tasks)

    const { route } = save
    const best = save.best(route.id)
    this.$('.ticket i').style.backgroundImage = `url(${PICTURES[`./assets/maps/${route.id}.webp`]})`
    this.$('.ticket b').textContent = route.name
    this.$('.ticket small').textContent = best ? `Rekord ${money(best)} / ${money(route.length)} m` : `Uzunligi ${money(route.length)} m`
    const drive = this.$<HTMLButtonElement>('.drive')
    const missing = base.price - coins
    drive.innerHTML = mine ? '<span>Haydash</span>' : `<span>Sotib olish</span><small>${coin}${money(base.price)}</small>`
    drive.disabled = !mine && missing > 0
    this.$('.short').textContent = !mine && missing > 0 ? `Yana ${money(missing)} tanga yigʻing` : ''
  }

  private paintCars(): void {
    const { save, shown } = this
    for (const k of CAR_KEYS) {
      const b = this.$<HTMLButtonElement>(`[data-car="${k}"]`)
      const has = save.owns(k)
      b.setAttribute('aria-checked', String(k === shown))
      b.classList.toggle('mine', has)
      b.classList.toggle('near', !has && save.data.coins >= CARS[k].price)
      b.setAttribute('aria-label', `${CARS[k].name}, ${has ? 'sizniki' : money(CARS[k].price) + ' tanga'}`)
      b.querySelector('span')!.innerHTML = has ? '' : coin + money(CARS[k].price)
    }
  }

  private paintParts(): void {
    const { save, shown } = this
    const levels = save.levels(shown)
    this.$('.parts').innerHTML = !save.owns(shown) ? '<p class="empty">Avval mashinani sotib oling, keyin uni kuchaytirasiz.</p>' : UPGRADES.map((u, i) => {
      const full = levels[i] >= MAX_LEVEL
      const cost = upgradeCost(CARS[shown], levels[i])
      return `<button data-part="${i}" ${full || save.data.coins < cost ? 'disabled' : ''}><span>${u.name}</span><small>${u.hint}</small><i style="--n:${levels[i]}"></i><b>${full ? 'toʻla' : coin + money(cost)}</b><span class="sr">${levels[i]} / ${MAX_LEVEL} daraja</span></button>`
    }).join('')
  }

  private paintLooks(): void {
    const { save, shown, slot } = this
    const group = TUNING.find((t) => t.slot === slot)!
    const on = this.look[slot]
    const mine = save.owns(shown)
    this.$('.slots').innerHTML = TUNING.map((t) => `<button role="radio" data-slot="${t.slot}" aria-checked="${t.slot === slot}">${t.name}</button>`).join('')
    const stock = css(paintColor(shown, { ...save.style(shown), paint: '' }))
    const at = this.$('.choices').scrollLeft
    this.$('.choices').innerHTML = [null, ...group.parts].map((p) => {
      const id = p?.id ?? ''
      const has = mine && save.hasPart(shown, slot, id)
      return `<button role="radio" data-look="${id}" aria-checked="${id === on}">${sample(slot, p, slot === 'paint' ? stock : 'linear-gradient(140deg, #8d9299, #3c4046)')}<span>${p?.name ?? group.stock}</span><small>${has || !p ? '' : coin + money(p.price)}</small></button>`
    }).join('')
    this.$('.choices').scrollLeft = at
    const fit = this.$<HTMLButtonElement>('.fit')
    const price = this.trying === null ? 0 : partPrice(slot, this.trying)!
    const lack = price - save.data.coins
    fit.disabled = !mine || this.trying === null || lack > 0
    fit.innerHTML = !mine ? 'Avval mashinani oling' : this.trying === null ? 'Oʻrnatilgan' : lack > 0 ? `Yana ${coin}${money(lack)}` : `Oʻrnatish ${coin}${money(price)}`
  }

  private paintRoutes(): void {
    const { save } = this
    const current = save.route
    this.$('.routes .lane').innerHTML = ROUTES.map((r, i) => {
      const need = save.locked(r)
      const best = save.best(r.id)
      const note = need ? `<span class="sr">Yopiq. </span>${ROUTES[i - 1].name}da ${money(need).replace(/\s/g, '\u00a0')}\u00a0m` : best ? `${money(best)} / ${money(r.length)} m` : `${money(r.length)} m`
      return `<button role="radio" data-route="${r.id}" aria-checked="${r === current}" ${need ? 'disabled' : ''} style="background-image:url(${PICTURES[`./assets/maps/${r.id}.webp`]})">${need ? lock : ''}<span>${r.name}</span><small>${note}</small>${r.bonus > 1 ? `<b>${coin}×${String(r.bonus).replace('.', ',')}<span class="sr"> tanga</span></b>` : ''}<i style="--v:${Math.min(1, best / r.length).toFixed(3)}"></i></button>`
    }).join('')
  }

  private paintTasks(tasks: ReturnType<Save['tasks']>): void {
    const { ready, step } = this.save.gift(today())
    const gift = `<div class="gift ${ready ? 'ready' : ''}"><h3>Kunlik sovgʻa</h3><ol>${GIFTS.map((g, i) => `<li class="${i < step ? 'got' : i === step ? 'now' : ''}"><span class="sr">${i + 1}-kun: ${money(g)} tanga</span></li>`).join('')}</ol>${ready
      ? `<button data-claim="gift">Olish ${coin}${money(GIFTS[step])}</button>` : `<p>Ertaga ${coin}${money(GIFTS[step])}</p>`}</div>`
    const card = ({ ladder, goal, reward, now, ready: ok }: (typeof tasks)[number]) => `<div class="task ${ok ? 'ready' : ''}"><h3>${ladder.goal.replace('{n}', money(goal))}</h3><s style="--v:${Math.min(1, now / goal).toFixed(3)}"></s>${ok
      ? `<button data-claim="${ladder.stat}">Olish ${coin}${money(reward)}</button>` : `<p>${amount(now)} / ${money(goal)}${ladder.unit && ` ${ladder.unit}`}<b>${coin}${money(reward)}</b></p>`}</div>`
    this.$('.tasks').innerHTML = gift + tasks.map(card).join('')
  }
}
