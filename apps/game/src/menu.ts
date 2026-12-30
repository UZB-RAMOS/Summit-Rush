import { BRAND, CAR_KEYS, CARS, DAILY_TRIES, dayOf, FACTORY, GEM_COINS, GIFTS, GROUPS, isRare, KITS, MAX_LEVEL, missionText, partSeason, PROVING, ROUTES, seasonById, TUNING, UPGRADES, upgradeCost, upgraded, type CarKey, type CarSpec, type Cost, type Group, type Levels, type Slot, type Stat, type Style } from '@sr/content'
import { accentOf, css, paintColor } from './accent.ts'
import portraits from './assets/cars/index.json'
import { DICE, kitSample, sample } from './icons.ts'
import { decimal, money, t } from './lang/index.ts'
import { passLevel, type Quote, type Save } from './save.ts'
import { loadButton, onLoadButton } from './offlineButton.ts'
import { icon, PLAY, type Sign } from './symbols.ts'
import type { Frame } from './view.ts'

/** Sayt ichida (/game/) ochilgan: nom bosh sahifaga olib boradi. */
export const onSite = location.pathname.endsWith('/game/')

/** Hud bilan bir xil karnay belgisi (hud.ts bu fayldan import qiladi, teskarisi aylana bo'lardi). */
export const SPEAKER = '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path class="wave" d="M15.5 9a4.3 4.3 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11"/><path class="cross" d="M16 9.5l5 5M21 9.5l-5 5"/>'

export interface MenuEvents {
  /** Tugma ovozi: tanlash, sotib olish, qism o'rnatish. */
  sound(kind: 'pick' | 'buy' | 'upgrade'): void
  drive(): void
  /** Ko'rsatilayotgan mashinaning dvigateli eshittiriladi. */
  listen(): void
  /** Ko'rsatilayotgan mashina yoki uning darajasi o'zgardi. */
  show(key: CarKey): void
  /** Mashinaning ko'rinishi o'zgardi yoki sinab ko'rilyapti. */
  dress(style: Style): void
  /** Mashina shu qismi ko'rinadigan qilib buriladi. */
  pose(slot: Slot | null): void
  /** Boshqa xarita tanlandi: garajdan tashqaridagi manzara almashadi. */
  route(): void
  /** Yangi mashina olindi. */
  bought(): void
  /** Premium oynasi. */
  premium(page?: 'missions' | 'buy'): void
  /** Tanga yetmadi, olmos bilan yetadi: o'yinchidan so'raladi. */
  swap(cost: Cost, quote: Quote, done: (yes: boolean) => void): void
}

export { money } from './lang/index.ts'
/** Tanga belgisi: ichida cho'qqi o'yilgan doira. */
export const coin = '<svg class="coin" viewBox="0 0 20 20" aria-hidden="true"><path fill-rule="evenodd" d="M10 .8a9.200 9.200 0 1 0 0 18.400A9.200 9.200 0 0 0 10 .8M4.300 13.800 10 5.600l5.700 8.200z"/></svg>'

/** Olmos belgisi: qirralari o'yilgan tosh. */
export const gem = '<svg class="gem" viewBox="0 0 20 20" aria-hidden="true"><path d="M5.500 2.800h9L19.200 8 10 18 .8 8z"/><path class="cut" d="M1 8h18M6.700 8 10 17.500 13.300 8 10 2.900z"/></svg>'

/** Tanga va son. */
const price = (n: number) => `<span class="sum">${coin}${money(n)}</span>`
/** Narx: tanga, olmos yoki ikkalasi. */
export const sum = ({ coins, gems }: Cost) =>
  `<span class="sum">${[coins || !gems ? `<span class="c">${coin}${money(coins)}</span>` : '', gems ? `${gem}${money(gems)}<span class="sr"> ${t('olmos')}</span>` : ''].filter(Boolean).join('<i>+</i>')}</span>`
const lock = '<svg class="lock" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 7V5a4 4 0 0 1 8 0v2"/><rect x="3" y="7" width="10" height="7" rx="1.5"/></svg>'

const NAMES: [string, Sign][] = [['Tezlik', 'speed'], ['Tezlanish', 'bolt'], ['Tishlashish', 'tyre'], ['Bak', 'fuel']]
function measure(car: CarSpec): number[] {
  const power = Math.max(...car.engine.curve.map(([rpm, nm]) => rpm * nm)) * 0.1047
  return [car.top, Math.sqrt(power / (car.mass * car.top)), car.grip, car.tank * car.top]
}
const MEASURES = CAR_KEYS.map((k) => measure(CARS[k]))
const RANGE = NAMES.map((_, i) => [Math.min(...MEASURES.map((m) => m[i])), Math.max(...MEASURES.map((m) => m[i]))])

/** Solishtirish uchun ko'rsatkichlar, 0…1: eng kuchsiz mashina — 0,25, eng kuchlisi — 1. */
const stats = (car: CarSpec): number[] =>
  measure(car).map((v, i) => 0.25 + (0.75 * (v - RANGE[i][0])) / (RANGE[i][1] - RANGE[i][0]))

export const PICTURES = import.meta.glob<string>('./assets/{cars,maps}/*.webp', { eager: true, query: '?url', import: 'default' })

/** Kichik mashina: o'yin modelidan olingan rasm (npm run portraits), hammasi bir xil masshtabda. */
export function miniature(key: CarKey): string {
  const { width, height } = portraits[key]
  return `<img src="${PICTURES[`./assets/cars/${key}.webp`]}" width="${width}" height="${height}" style="--w:${width}" alt="" draggable="false" />`
}

/** Menyudagi tartib: avval boshidan ochiq xaritalar, keyin yo'l yurib ochiladiganlari. */
const SHOWN = [...ROUTES.filter((r) => !r.unlock), ...ROUTES.filter((r) => r.unlock)]
/** Yaqinda qo'shilgan xaritalar: hali yurilmagan bo'lsa, «Yangi» belgisi turadi. */
const FRESH = new Set<string>(['samarqand', 'shahar'])

/** Tuning tokchalari: tayyor to'plamlar va qism guruhlari. */
const SHELVES = [['kits', 'Toʻplam'], ...GROUPS] as const
const TABS = [
  ['cars', 'Mashinalar', 'car'], ['parts', 'Kuchaytirish', 'wrench'], ['looks', 'Tuning', 'roller'], ['routes', 'Xaritalar', 'map'], ['tasks', 'Vazifalar', 'medal'],
] as const
/** Harfsiz ham tanilsin: har yaxshilash va har vazifaning o'z belgisi bor. */
const PART_SIGN: Sign[] = ['engine', 'tyre', 'spring', 'fuel', 'wind']
export const TASK_SIGN: Record<Stat, Sign> = {
  metres: 'road', finishes: 'finish', flips: 'flip', clean: 'check', air: 'jump', speed: 'speed', cans: 'fuel', bridges: 'bridge',
  coins: 'wallet', daily: 'calendar', cars: 'car', maps: 'map', upgrades: 'wrench', styled: 'roller', races: 'globe', wins: 'crown',
}
/** Kartadagi qisqa nom; to'liq maqsadi ekran o'quvchisiga va ustiga borilganda aytiladi. */
export const TASK_NAME: Record<Stat, string> = {
  metres: 'Yurish', finishes: 'Marra', flips: 'Aylanish', clean: 'Toza qoʻnish', air: 'Parvoz', speed: 'Tezlik', cans: 'Benzin', bridges: 'Koʻprik',
  coins: 'Tanga', daily: 'Kunlik trassa', cars: 'Mashina', maps: 'Xarita', upgrades: 'Kuchaytirish', styled: 'Tuning', races: 'Poyga', wins: 'Gʻalaba',
}
/** Birdan ko'rinadigan vazifalar: tayyorlari hammasi, qolgani eng yaqin turganlari. */
const TASKS_SHOWN = 6
/** Kuchaytirish kartasidagi foyda: nima o'zgaradi va belgisi. Dvigatelda — haqiqiy ot kuchi, qolganida — zavod holatidan necha foiz ortiq. */
const GAINS: [unit: string, sign: string][] = [['Ot kuchi', ''], ['Ushlash', '+'], ['Qoʻnish', '+'], ['Bak hajmi', '+'], ['Yoʻlga yopishish', '+']]
function gain(car: CarSpec, levels: Levels, part: number): string {
  const now = upgraded(car, levels)
  const more = (v: number, from: number) => `${Math.round((v / from - 1) * 100)}%`
  if (part === 0) return money(now.horsepower)
  if (part === 1) return more(now.grip, car.grip)
  if (part === 2) return more(now.suspension.bump * now.suspension.damping, car.suspension.bump * car.suspension.damping)
  if (part === 3) return more(now.tank, car.tank)
  return more(1 + now.downforceArea, 1 + car.downforceArea)
}

/** Garajdagi tartib: oddiy ranglar, mat, sadaf, oxirida olmoslilari. */
const order = (p: { gems?: number; season?: number; finish?: string }): number => (p.season ? -1 : p.gems ? 9 : p.finish === 'pearl' ? 2 : p.finish === 'matte' ? 1 : 0)

const GROUP_SIGN: Record<Group | 'kits', Sign> = { kits: 'dice', rang: 'roller', kuzov: 'car', gildirak: 'tyre', nur: 'lamp' }
export type Tab = (typeof TABS)[number][0]

/** Vazifadagi son: 1000 km, 2,5 s. */
const amount = (v: number) => (v < 100 && v % 1 ? decimal(Math.floor(v * 10) / 10, 1) : money(v))
const today = () => dayOf(Date.now())
/** Kunlik trassada qolgan urinishlar: beshta belgi, ishlatilgani xira. */
export const pips = (left: number) => Array.from({ length: DAILY_TRIES }, (_, i) => `<i${i < left ? ' class="on"' : ''}></i>`).join('')

/**
 * Garaj. Mashina butun ekranda turadi, pastda bitta stol: besh bo'lim shu yerda almashadi.
 * Urg'u rangi — mashinaning o'z bo'yog'i.
 */
export class Menu {
  readonly root: HTMLElement
  private shown: CarKey
  private open = false
  private tab: Tab = 'cars'
  /** Tuning guruhi; 'kits' — tayyor to'plamlar. */
  private group: Group | 'kits' = 'rang'
  private slot: Slot = 'paint'
  /** Ko'rib turilgan, hali o'rnatilmagan qismlar: bir nechtasini birga sinab, birga olish mumkin. */
  private trying: Partial<Style> = {}
  /** Tanlangan tayyor to'plam; 'dice' — tasodifiy ko'rinish, 'mix:3' — o'yinchining o'z to'plami. */
  private kit = ''
  /** Ustida boshqa oyna ochiq: klaviatura menyuga tegmaydi. */
  covered = false
  private pouring = 0
  /** Dvigatel eshittirilayotganda tugma yonib turadi. */
  playing(on: boolean): void { this.$('.listen').classList.toggle('on', on) }

  private readonly $ = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!

  constructor(parent: HTMLElement, private readonly save: Save, private readonly events: MenuEvents) {
    this.shown = save.data.car
    this.root = document.createElement('section')
    this.root.className = 'menu'
    this.root.hidden = true
    this.root.setAttribute('aria-label', t('Garaj'))
    this.root.innerHTML = `
      <header><h1>${onSite ? `<a href="../">${BRAND.name}</a>` : BRAND.name}</h1>
        <button class="rank"><b></b></button>
        <button class="crown">${icon('crown')}<b></b><em hidden></em></button>
        <p class="purse">${coin}<b></b><span class="sr">${t('tanga')}</span>${gem}<b class="gems"></b><span class="sr">${t('olmos')}</span></p>
        <button class="gear burger" aria-label="${t('Menyu')}" aria-expanded="false" aria-controls="more">${icon('grid')}<em hidden></em></button></header>
      <nav class="more" id="more" aria-label="${t('Menyu')}" hidden>
        <button data-a="friends" class="pal" aria-label="${t('Doʻstlar')}">${icon('people')}<span>${t('Doʻstlar')}</span><em hidden></em></button>
        <button data-a="online" aria-label="${t('Onlayn poyga')}">${icon('globe')}<span>${t('Onlayn')}</span></button>
        <button data-a="duel" class="today">${icon('calendar')}<span>${t('Kunlik trassa')}</span><s class="tries" aria-hidden="true"></s></button>
        <button data-a="account" class="who" aria-label="${t('Akkaunt va til')}">${icon('person')}<span>${t('Akkaunt')}</span><em hidden>!</em></button>
        <button data-a="mute" class="sound" aria-label="${t('Ovoz')}" aria-pressed="true"><svg viewBox="0 0 24 24" class="ico" aria-hidden="true">${SPEAKER}</svg><span>${t('Ovoz')}</span></button>
        <button data-a="tuning" aria-label="${t('Sozlash')}">${icon('sliders')}<span>${t('Sozlash')}</span></button>
        <button data-a="info" aria-label="${t('Oʻyin haqida')}">${icon('info')}<span>${t('Maʼlumot')}</span></button>
        ${loadButton('')}
      </nav>
      <p class="hello" role="status" hidden></p>
      <div class="spec"><h2></h2><p class="kind"></p><dl class="stats"></dl><div class="ask"><button class="why" aria-label="${t('Mashina haqida')}" aria-expanded="false">${icon('info')}</button><button class="listen" aria-label="${t('Ovozini eshitish')}" title="${t('Ovozini eshitish')}"><svg viewBox="0 0 24 24" class="ico" aria-hidden="true">${SPEAKER}</svg></button></div><div class="story" hidden><p class="facts"></p><p class="about"></p></div></div>
      <div class="go">
        <p class="short"></p>
        <button class="drive"></button><i class="finger" aria-hidden="true">${icon('hand')}</i>
        <button class="ticket"><i></i><span><b></b><small></small></span></button>
      </div>
      <div class="dock">
        <div class="tabs" role="tablist" aria-label="${t('Garaj boʻlimlari')}">${TABS.map(([id, name, sign]) => `<button role="tab" id="tab-${id}" data-tab="${id}" aria-controls="panel-${id}">${icon(sign)}<span>${t(name)}</span><em hidden></em></button>`).join('')}</div>
        <div class="panel cars" role="tabpanel" id="panel-cars" aria-labelledby="tab-cars"><div class="lane" role="radiogroup" aria-label="${t('Mashinalar')}">${CAR_KEYS.map((k) => `<button role="radio" data-car="${k}">${miniature(k)}<span></span></button>`).join('')}</div></div>
        <div class="panel parts" role="tabpanel" id="panel-parts" aria-labelledby="tab-parts"></div>
        <div class="panel looks" role="tabpanel" id="panel-looks" aria-labelledby="tab-looks"><div class="groups" role="radiogroup" aria-label="${t('Tuning guruhi')}">${SHELVES.map(([id, name]) => `<button role="radio" data-group="${id}">${icon(GROUP_SIGN[id])}<span>${t(name)}</span></button>`).join('')}</div><div class="slots" role="radiogroup" aria-label="${t('Qaysi qism')}"></div><div class="choices" role="radiogroup" aria-label="${t('Tanlov')}"></div><div class="till"><button class="undo" aria-label="${t('Tanlanganlarni bekor qilish')}">${icon('cross')}</button><button class="fit"></button></div></div>
        <div class="panel routes" role="tabpanel" id="panel-routes" aria-labelledby="tab-routes"><div class="lane" role="radiogroup" aria-label="${t('Xarita')}"></div></div>
        <div class="panel tasks" role="tabpanel" id="panel-tasks" aria-labelledby="tab-tasks"><div class="lane"></div></div>
      </div>`
    parent.append(this.root)
    onLoadButton(this.root, (text) => { this.unfold(false); this.hello(text) })
    this.root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button')
      const burger = !!b?.classList.contains('burger')
      if (b?.dataset.a !== 'mute' && b?.dataset.load === undefined) this.unfold(burger && !!this.$('.more').hidden)
      if (!b || burger || b.dataset.load !== undefined) return
      const { car, part, route, tab, group, slot, look, kit, claim } = b.dataset
      if (car) this.select(car as CarKey)
      else if (part) this.upgrade(Number(part))
      else if (route) { this.save.chooseRoute(route); this.events.sound('pick'); this.paint(); this.events.route() }
      else if (tab) this.go(tab as Tab)
      else if (group) this.pickGroup(group as Group | 'kits')
      else if (slot) this.pickSlot(slot as Slot)
      else if (kit) this.pickKit(kit)
      else if (look !== undefined) this.pickLook(look)
      else if (claim) this.claim(claim)
      else if (b.classList.contains('fit')) this.fit()
      else if (b.classList.contains('undo')) { this.untry(); this.events.sound('pick'); this.paint() }
      else if (b.classList.contains('ticket')) this.go('routes')
      else if (b.classList.contains('rank')) { this.go('tasks'); this.$('.tasks .lane').scrollLeft = 0 }
      else if (b.classList.contains('crown')) this.events.premium()
      else if (b.dataset.pass) this.events.premium(b.dataset.pass as 'missions' | 'buy')
      else if (b.classList.contains('raise')) this.raise()
      else if (b.classList.contains('why')) this.explain(!!this.$('.story').hidden)
      else if (b.classList.contains('listen')) this.events.listen()
      else if (b.classList.contains('drive')) this.act()
    })
    // Sichqoncha g'ildiragi qatorni yon tomonga suradi.
    for (const lane of this.root.querySelectorAll<HTMLElement>('.lane, .slots, .choices')) lane.addEventListener('wheel', (e) => { if (!e.deltaX) lane.scrollLeft += e.deltaY }, { passive: true })
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.$('.more').hidden) { this.unfold(false); this.$('.burger').focus({ preventScroll: true }) }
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

  /** Bitta belgi ostidagi hamma oynalar. */
  private unfold(on: boolean): void {
    this.$('.more').hidden = !on
    this.$('.burger').setAttribute('aria-expanded', String(on))
    if (!on) return
    const left = this.save.tries(today())
    this.$('.today .tries').innerHTML = pips(left)
    this.$('.today').setAttribute('aria-label', `${t('Kunlik trassa va doʻst bilan bellashish')}, ${t('Bugungi urinishlar')}: ${left}/${DAILY_TRIES}`)
    this.$<HTMLButtonElement>('.more button').focus({ preventScroll: true })
  }

  /** Mashina haqidagi matn faqat so'ralganda ochiladi. */
  private explain(on: boolean): void {
    this.$('.story').hidden = !on
    this.$('.why').setAttribute('aria-expanded', String(on))
  }

  /** Keyingi daraja: olmos va tanga sovg'a qilinadi. */
  private raise(): void {
    const before = this.save.data.coins
    if (!this.save.levelUp()) return
    this.events.sound('buy')
    this.events.bought()
    this.paint()
    this.refocus('.raise')
    this.pour(before)
  }

  /** Menyu belgisidagi nuqta: ichida e'tibor kutayotgan narsa bor. */
  private alert(): void {
    this.$('.burger em').hidden = [...this.root.querySelectorAll<HTMLElement>('.more em')].every((x) => x.hidden || x.classList.contains('here'))
  }

  show(): void {
    this.open = true
    this.root.hidden = false
    this.shown = this.save.data.car
    this.untry()
    this.paint()
    this.reveal()
  }

  /** Do'stlar tugmasidagi son: javob kutayotgan so'rov va sovg'alar, bo'lmasa — hozir onlayn do'stlar. */
  friends(news: number, here: number): void {
    const badge = this.$('.pal em')
    badge.hidden = !(news || here)
    badge.textContent = String(news || here)
    badge.classList.toggle('here', !news)
    this.alert()
    this.$('.pal').setAttribute('aria-label', [t('Doʻstlar'), news ? t('yangilik: {n}', { n: news }) : '', here ? t('onlayn: {n}', { n: here }) : ''].filter(Boolean).join(', '))
  }

  /** Kim o'ynayapti; `alert` — akkauntga e'tibor kerak (login band yoki parol almashgan). */
  account(login: string, alert: boolean): void {
    const b = this.$('.who')
    b.querySelector('span')!.textContent = login || t('Akkaunt')
    b.querySelector('em')!.hidden = !alert
    this.alert()
    b.setAttribute('aria-label', [t('Akkaunt va til'), login].filter(Boolean).join(': '))
  }

  /** Qisqa salom: qurilma o'zi tanlagan akkaunt. */
  hello(text: string): void {
    const el = this.$('.hello')
    el.innerHTML = `${icon('person')}<span>${text}</span>`
    el.hidden = false
    setTimeout(() => { el.hidden = true }, 3600)
  }

  /** Tanga menyudan tashqarida qo'shildi. */
  refresh(): void {
    if (this.open) this.paint()
  }

  hide(): void {
    this.open = false
    this.root.hidden = true
    this.unfold(false)
    this.explain(false)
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
    this.events.pose(this.posing)
    this.paint()
    this.reveal()
  }

  private get posing(): Slot | null {
    return this.tab === 'looks' && this.group !== 'kits' ? this.slot : null
  }

  /** Ko'rilgan, lekin olinmagan qismlar mashinadan yechiladi. */
  private untry(): void {
    this.kit = ''
    if (!Object.keys(this.trying).length) return
    this.trying = {}
    this.events.dress(this.save.style(this.shown))
  }

  private select(key: CarKey): void {
    if (key === this.shown) return
    this.shown = key
    this.trying = {}
    this.kit = ''
    this.events.sound('pick')
    this.save.select(key)
    this.paint()
    this.reveal()
    this.events.show(key)
  }

  private act(): void {
    if (this.save.owns(this.shown)) return this.events.drive()
    this.deal({ coins: CARS[this.shown].price, gems: 0 }, '.drive', (swap) => {
      if (!this.save.buy(this.shown, swap)) return
      this.events.sound('buy')
      this.events.bought()
      this.paint()
    })
  }

  private upgrade(part: number): void {
    this.deal({ coins: upgradeCost(CARS[this.shown], this.save.levels(this.shown)[part]), gems: 0 }, `[data-part="${part}"]`, (swap) => {
      if (!this.save.upgrade(this.shown, part, swap)) return
      this.events.sound('upgrade')
      this.paint()
      this.events.show(this.shown)
    })
  }

  /** Xarid. Tanga yetmay olmos qo'shiladigan bo'lsa, avval so'raladi: olmos bexosdan ketib qolmaydi. */
  private deal(cost: Cost, focus: string, buy: (swap: boolean) => void): void {
    const quote = this.save.quote(cost)
    if (!quote.ok) return
    if (quote.swap) return this.events.swap(cost, quote, (yes) => {
      // Oyna ochiq turganda hamyon boshqa qurilmadan o'zgargan bo'lsa, ko'rsatilganidan ko'p olmos olinmaydi.
      if (yes && this.save.quote(cost).gems <= quote.gems) buy(true)
      this.refocus(focus)
    })
    buy(false)
    this.refocus(focus)
  }

  private pickGroup(group: Group | 'kits'): void {
    this.group = group
    if (group !== 'kits') this.slot = TUNING.find((t) => t.group === group)!.slot
    this.events.sound('pick')
    this.events.pose(this.posing)
    this.paint()
    this.refocus(`[data-group="${group}"]`)
    this.reveal()
  }

  private pickSlot(slot: Slot): void {
    this.slot = slot
    this.events.sound('pick')
    this.events.pose(slot)
    this.paint()
    this.refocus(`[data-slot="${slot}"]`)
    this.reveal()
  }

  /** Bosilgan qism darhol mashinada ko'rinadi; olingan bo'lsa, shu zahoti o'rnatiladi. */
  private pickLook(id: string): void {
    const { [this.slot]: _, ...rest } = this.trying
    this.trying = rest
    this.kit = ''
    if (this.save.hasPart(this.shown, this.slot, id) && this.save.owns(this.shown)) this.save.fit(this.shown, this.slot, id)
    else this.trying = { ...rest, [this.slot]: id }
    this.events.sound('pick')
    this.events.dress(this.look)
    this.paint()
    this.refocus(`[data-look="${id}"]`)
  }

  /** Butun ko'rinish birdan: tayyor to'plam yoki tasodifiy tanlov. */
  private pickKit(id: string): void {
    const any = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]
    this.kit = id
    this.trying = id === 'dice'
      ? Object.fromEntries(TUNING.map((t) => [t.slot, t.slot === 'paint' || Math.random() < 0.45 ? any(t.parts.filter((p) => !p.gems && !p.season)).id : ''])) as Style
      : { ...FACTORY, ...(id.startsWith('mix:') ? this.save.data.mixes[+id.slice(4)] : KITS.find((k) => k.id === id)!.style) }
    this.events.sound('pick')
    this.events.dress(this.look)
    this.paint()
    this.refocus(`[data-kit="${id}"]`)
  }

  /** Premium oynasidan: mavsum qismi shu yerda sinab ko'riladi. */
  tryPart(slot: Slot, id: string): void {
    this.go('looks')
    this.pickGroup(TUNING.find((x) => x.slot === slot)!.group)
    this.pickSlot(slot)
    this.pickLook(id)
    this.reveal()
  }

  /** Sinab ko'rilayotganlar ichida hali berilmagan mavsum qismi bor. */
  private get sealed(): boolean {
    return (Object.entries(this.trying) as [Slot, string][]).some(([slot, id]) => partSeason(slot, id) > 0 && !this.save.hasPart(this.shown, slot, id))
  }

  private fit(): void {
    if (this.sealed) return this.events.premium()
    const cost = this.save.costOf(this.shown, this.trying)
    this.deal(cost, this.group === 'kits' ? '[data-kit][aria-checked="true"]' : '[data-look][aria-checked="true"]', (swap) => {
      const kit = this.group === 'kits' && this.kit !== ''
      if (!(kit ? this.save.fitKit(this.shown, this.trying, this.kit === 'dice', swap) : this.save.fitAll(this.shown, this.trying, swap))) return
      // Hozirgina olingan tasodifiy to'plam endi ro'yxatda turadi.
      if (this.kit === 'dice') this.kit = `mix:${this.save.data.mixes.length - 1}`
      this.trying = {}
      this.events.sound(cost.gems ? 'buy' : 'upgrade')
      this.events.dress(this.save.style(this.shown))
      this.paint()
    })
  }

  private claim(what: string): void {
    const before = this.save.data.coins
    const got = what === 'all' ? this.save.claimAll(today()) : what === 'gift' ? this.save.takeGift(today()) : this.save.claim(what as Stat)
    if (!got) return
    this.events.sound('buy')
    this.paint()
    this.refocus('.tasks :is([data-claim], .raise)')
    this.pour(before)
  }

  /** Hamyondagi son eski qiymatdan yangisiga sanab chiqadi. */
  private pour(from: number): void {
    const purse = this.$('.purse b')
    const start = performance.now()
    const tick = (now: number) => {
      const to = this.save.data.coins
      const k = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, (now - start) / 700)
      purse.textContent = money(from + (to - from) * (1 - (1 - k) ** 3))
      if (k < 1) this.pouring = requestAnimationFrame(tick)
    }
    cancelAnimationFrame(this.pouring)
    this.pouring = requestAnimationFrame(tick)
  }

  /** Ekrandagi ko'rinish: o'rnatilgani, ustiga sinab ko'rilayotgan qismlar. */
  private get look(): Style {
    return { ...this.save.style(this.shown), ...this.trying }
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
    this.root.classList.toggle('fresh', !Object.keys(save.data.best).length)
    this.root.dataset.on = this.tab
    cancelAnimationFrame(this.pouring)
    this.root.style.setProperty('--accent', css(accentOf(paintColor(shown, this.look))))
    this.$('.purse b').textContent = money(coins)
    this.$('.purse .gems').textContent = money(save.data.gems)
    const next = save.next()
    const rank = this.$('.rank')
    rank.querySelector('b')!.textContent = String(save.data.level)
    rank.style.setProperty('--v', String(next ? next.have / next.cost : 1))
    rank.classList.toggle('ready', !!next?.ready)
    rank.setAttribute('aria-label', next ? t('{n}-daraja, olmos {have} / {need}', { n: save.data.level, have: next.have, need: next.cost }) : t('{n}-daraja', { n: save.data.level }))
    // Chiziqchali so'z (old-orqa kabi) ikki qatorga bo'linmasin.
    this.$('.spec h2').innerHTML = base.name.split(' ').map((w) => `<span>${w}</span>`).join(' ') + ` <small>${base.version}</small>`
    this.$('.kind').textContent = t(base.kind)
    this.$('.about').textContent = t(base.about)
    const { front, rear } = base.drive
    const now = upgraded(base, save.levels(shown))
    this.$('.facts').textContent = [t('{n} ot kuchi', { n: money(now.horsepower) }), t('{n} kg', { n: money(base.mass) }), t(front > 0 && rear > 0 ? 'toʻliq yuritma' : front > 0 ? 'old yuritma' : 'orqa yuritma')].join(', ')
this.$('.stats').innerHTML = this.compare(now)

    for (const [id] of TABS) {
      const b = this.$(`[data-tab="${id}"]`)
      b.setAttribute('aria-selected', String(id === this.tab))
      b.tabIndex = id === this.tab ? 0 : -1
      this.$(`#panel-${id}`).hidden = id !== this.tab
    }
    const tasks = save.tasks()
    const waiting = tasks.filter((t) => t.ready).length + +save.gift(today()).ready + +!!next?.ready
    const badge = this.$('[data-tab="tasks"] em')
    badge.hidden = !waiting
    badge.innerHTML = `${waiting}<span class="sr">, ${t('tayyor mukofotlar')}</span>`

    const pass = save.pass()
    const level = passLevel(pass)
    const crown = this.$('.crown')
    crown.querySelector('b')!.textContent = String(level)
    crown.classList.toggle('mine', save.premium(pass.season))
    crown.setAttribute('aria-label', `${BRAND.name} Premium, ${t('{n}-daraja', { n: level })}`)
    const prizes = save.passReady().length
    crown.querySelector('em')!.hidden = !prizes
    crown.querySelector('em')!.textContent = String(prizes)

    if (this.tab === 'cars') this.paintCars()
    else if (this.tab === 'parts') this.paintParts()
    else if (this.tab === 'looks') this.paintLooks()
    else if (this.tab === 'routes') this.paintRoutes()
    else this.paintTasks(tasks)

    const route = save.proving ? PROVING : save.route
    const best = save.best(route.id)
    this.$('.ticket i').style.backgroundImage = `url(${PICTURES[`./assets/maps/${route.id}.webp`]})`
    this.$('.ticket b').textContent = t(route.name)
    this.$('.ticket small').textContent = best ? t('Rekord {n} / {all} m', { n: money(best), all: money(route.length) }) : t('Uzunligi {n} m', { n: money(route.length) })
    const drive = this.$<HTMLButtonElement>('.drive')
    const quote = save.quote({ coins: base.price, gems: 0 })
    drive.innerHTML = mine ? `${PLAY}<span>${t('Haydash')}</span>` : `${icon('cart')}<span>${t('Sotib olish')}</span><small>${coin}${money(base.price)}</small>`
    drive.disabled = !mine && !quote.ok
    drive.style.setProperty('--have', String(mine ? 1 : Math.min(1, (coins + save.data.gems * GEM_COINS) / base.price)))
    // Olmos yetadigan bo'lsa, nechta olmos ketishi oldindan ko'rinib turadi.
    this.$('.short').innerHTML = mine ? '' : !quote.ok ? t('Yana {n} kerak', { n: sum(quote.lack) }) : quote.swap ? sum(quote) : ''
  }

  /** To'rt ko'rsatkich nomi va soni bilan. Olinmagan mashina hozirgi mashina bilan solishtiriladi: yashil — ortiq, qizil — kam. */
  private compare(now: CarSpec): string {
    const { save, shown } = this
    const mine = save.data.car
    const values = (car: CarSpec) => stats(car).map((v, i) => (i ? Math.round(v * 100) : Math.round(car.top * 3.6)))
    const ours = shown === mine ? null : values(upgraded(CARS[mine], save.levels(mine)))
    return stats(now).map((v, i) => {
      const [name, sign] = NAMES[i]
      const value = values(now)[i]
      const more = ours ? value - ours[i] : 0
      const unit = i ? '<span class="sr"> / 100</span>' : `<small>${t('km/soat')}</small>`
      return `<div><dt>${icon(sign)}<span>${t(name)}</span></dt><b>${more ? `<i class="${more > 0 ? 'up' : 'down'}">${more > 0 ? '+' : '−'}${Math.abs(more)}</i>` : ''}${value}${unit}</b><dd style="--v:${v.toFixed(3)}"></dd></div>`
    }).join('')
  }

  private paintCars(): void {
    const { save, shown } = this
    for (const k of CAR_KEYS) {
      const b = this.$<HTMLButtonElement>(`[data-car="${k}"]`)
      const has = save.owns(k)
      b.setAttribute('aria-checked', String(k === shown))
      b.classList.toggle('mine', has)
      b.classList.toggle('near', !has && save.quote({ coins: CARS[k].price, gems: 0 }).ok)
      b.setAttribute('aria-label', `${CARS[k].name} ${CARS[k].version}, ${has ? t('sizniki') : t('{n} tanga', { n: money(CARS[k].price) })}`)
      b.querySelector('span')!.innerHTML = has ? icon('check') : coin + money(CARS[k].price)
    }
  }

  private paintParts(): void {
    const { save, shown } = this
    const levels = save.levels(shown)
    this.$('.parts').innerHTML = !save.owns(shown) ? `<p class="empty">${icon('cart')}${t('Avval mashinani sotib oling, keyin uni kuchaytirasiz.')}</p>` : UPGRADES.map((u, i) => {
      const full = levels[i] >= MAX_LEVEL
      const cost = upgradeCost(CARS[shown], levels[i])
      const quote = save.quote({ coins: cost, gems: 0 })
      const next = [...levels] as typeof levels
      if (!full) next[i]++
      const [a, b] = [gain(CARS[shown], levels, i), gain(CARS[shown], next, i)]
      const [unit, sign] = GAINS[i]
      return `<button data-part="${i}" class="${full ? 'full' : ''}" ${full || !quote.ok ? 'disabled' : ''}><span>${icon(PART_SIGN[i])}${t(u.name)}</span><em>${t('{n}-daraja / {all}', { n: levels[i], all: MAX_LEVEL })}</em><p>${t(unit)} <strong>${sign}${a}</strong>${full ? '' : `${icon('right')}<strong class="up">${sign}${b}</strong>`}</p><i style="--n:${levels[i]}"></i><b>${full ? icon('check') + t('toʻla') : icon('up') + (quote.ok && quote.swap ? sum(quote) : coin + money(cost))}</b><span class="sr">${t('{n} / {all} daraja', { n: levels[i], all: MAX_LEVEL })}</span></button>`
    }).join('')
  }

  private paintLooks(): void {
    const { save, shown, slot, group, trying } = this
    const mine = save.owns(shown)
    const kits = group === 'kits'
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-group]')) b.setAttribute('aria-checked', String(b.dataset.group === group))
    const slots = this.$('.slots')
    slots.classList.toggle('note', kits)
    const along = slots.scrollLeft
    slots.innerHTML = kits ? `<p>${t('Bir bosishda butun koʻrinish')}</p>` : TUNING.filter((x) => x.group === group).map((x) => `<button role="radio" data-slot="${x.slot}" aria-checked="${x.slot === slot}">${t(x.name)}${trying[x.slot] === undefined ? '' : `<i><span class="sr">, ${t('sinab koʻrilyapti')}</span></i>`}</button>`).join('')
    slots.scrollLeft = along
    const stock = css(paintColor(shown, { ...save.style(shown), paint: '' }))
    const choices = this.$('.choices')
    const at = choices.scrollLeft
    if (kits) {
      const card = (id: string, name: string, art: string, note: string, rare = false) => `<button role="radio" data-kit="${id}" ${rare ? 'class="rare"' : ''} aria-checked="${id === this.kit}">${art}<span>${name}</span><small>${note}</small></button>`
      choices.innerHTML = card('dice', t('Tasodifiy'), DICE, '') + save.data.mixes.map((style, i) => {
        const cost = save.costOf(shown, style)
        return card(`mix:${i}`, t('Oʻzimniki {n}', { n: i + 1 }), kitSample(style), mine && !cost.coins && !cost.gems ? '' : sum(cost))
      }).reverse().join('') + KITS.map((k) => {
        const cost = save.costOf(shown, k.style)
        return card(k.id, t(k.name), kitSample(k.style), mine && !cost.coins && !cost.gems ? '' : sum(cost), isRare(k))
      }).join('')
    } else {
      const { parts, stock: plain } = TUNING.find((x) => x.slot === slot)!
      const on = this.look[slot]
      // Mavsum qismlaridan olinganlari va shu oynikigina ko'rinadi.
      const { month } = seasonById(save.pass().season)
      // Noyoblari doim oxirida, yangi oddiy ranglar esa o'z qatorida.
      choices.innerHTML = [null, ...parts.filter((p) => !p.season || p.season === month || save.hasPart(shown, slot, p.id)).sort((a, b) => order(a) - order(b))].map((p) => {
        const id = p?.id ?? ''
        const has = mine && save.hasPart(shown, slot, id)
        return `<button role="radio" data-look="${id}" ${p?.gems ? 'class="rare"' : p?.season ? 'class="royal"' : ''} aria-checked="${id === on}">${sample(slot, p, slot === 'paint' ? stock : 'linear-gradient(140deg, #8d9299, #3c4046)')}<span>${slot === 'plate' && p ? p.name : t(p?.name ?? plain)}</span><small>${!p ? '' : has ? `${icon('check')}${t('Sizniki')}` : p.season ? `${icon('crown')}Premium` : sum({ coins: p.price, gems: p.gems ?? 0 })}</small></button>`
      }).join('')
    }
    choices.scrollLeft = at
    const fit = this.$<HTMLButtonElement>('.fit')
    const count = Object.keys(trying).length
    const cost = save.costOf(shown, trying)
    const quote = save.quote(cost)
    fit.disabled = !mine || !count || !quote.ok
    fit.classList.toggle('royal', this.sealed)
    fit.innerHTML = !mine ? icon('cart') + t('Avval mashinani oling') : !count ? icon('check') + t('Oʻrnatilgan') : this.sealed ? `${icon('crown')}Premium` : !quote.ok ? t('Yana {n} kerak', { n: sum(quote.lack) }) : icon('check') + t('Oʻrnatish') + (cost.coins || cost.gems ? sum(quote) : '')
    this.$('.undo').hidden = !count
  }

  private paintRoutes(): void {
    const { save } = this
    const current = save.route
    const flat = `<button role="radio" class="proving" data-route="${PROVING.id}" aria-checked="${save.proving}" style="background-image:url(${PICTURES[`./assets/maps/${PROVING.id}.webp`]})">${icon('speed')}<span>${t(PROVING.name)}</span><small>${t('Tezlik va kuch')}</small></button>`
    this.$('.routes .lane').innerHTML = flat + SHOWN.map((r) => {
      const need = save.locked(r)
      const best = save.best(r.id)
      const note = need ? `<span class="sr">${t('Yopiq.')} </span>${t('{map}: {n} m yuring', { map: t(ROUTES[ROUTES.indexOf(r) - 1].name), n: money(need) }).replace(/(\d) /g, '$1\u00a0')}` : best ? `${money(best)} / ${money(r.length)} ${t('m')}` : `${money(r.length)} ${t('m')}`
      return `<button role="radio" data-route="${r.id}" aria-checked="${r === current && !save.proving}" ${need ? 'disabled' : ''} style="background-image:url(${PICTURES[`./assets/maps/${r.id}.webp`]})">${need ? lock : FRESH.has(r.id) && !best ? `<em>${t('Yangi')}</em>` : ''}<span${t(r.name).length > 13 ? ' class="long"' : ''}>${t(r.name)}</span><small>${note}</small>${r.bonus > 1 ? `<b>${coin}×${decimal(r.bonus, r.bonus * 10 % 1 ? 2 : 1)}<span class="sr"> ${t('tanga')}</span></b>` : ''}<i style="--v:${Math.min(1, best / r.length).toFixed(3)}"></i></button>`
    }).join('')
  }

  /** Vazifalar: bitta qatorda kichik kartalar. Daraja va kunlik sovg'a oldinda, keyin tayyorlari va eng yaqinlari. */
  private paintTasks(tasks: ReturnType<Save['tasks']>): void {
    const { save } = this
    const { ready, step } = save.gift(today())
    const waiting = tasks.filter((x) => x.ready).length
    const next = save.next()
    const { level } = save.data
    const card = (cls: string, sign: string, name: string, full: string, now: string, body: string, foot: string) =>
      `<li class="${cls}" title="${full}">${sign}<h3>${name}<span class="sr">. ${full}</span></h3><p>${now}</p>${body}<div>${foot}</div></li>`
    const bar = (v: number) => `<s aria-hidden="true"><i style="--v:${Math.min(1, v).toFixed(3)}"></i></s>`
    const take = (what: string, n: number) => `<button data-claim="${what}">${t('Olish')} ${price(n)}</button>`
    const prize = next && `${gem}+${next.gems} ${next.map ? icon('map') + t(next.map.name) : coin + money(next.coins)}`
    const list = tasks.slice(0, Math.max(TASKS_SHOWN, waiting)).map((x) => {
      const { stat } = x.ladder
      const unit = stat === 'speed' ? '' : x.ladder.unit // to'liq yozuvi title va ekran o'quvchisida bor
      const goal = t(x.ladder.goal, { n: money(x.goal) })
      return card(x.ready ? 'ready' : '', icon(TASK_SIGN[stat]), t(TASK_NAME[stat]), goal, `<b>${amount(Math.min(x.now, x.goal))}</b> / ${money(x.goal)}${unit && ` ${t(unit)}`}`, bar(x.now / x.goal), x.ready ? take(stat, x.reward) : coin + money(x.reward))
    })
    // Shu oylik missiyalar: Premium olinmaguncha faqat oddiylari, keyin Premiumnikilar ham.
    const missions = save.missions()
    // Bir xil turdagi missiyadan faqat eng yaqini chiqadi.
    const pick = (paid: boolean) => missions.filter((m) => m.paid === paid && !m.done).sort((a, b) => b.now / b.goal - a.now / a.goal).filter((m, i, all) => all.findIndex((x) => x.stat === m.stat) === i).slice(0, 3)
    const month = [...pick(false), ...(missions.some((m) => m.open && m.paid) ? pick(true) : [])].map((m) => {
      const { goal, unit } = missionText(m.stat)
      const tail = unit && m.stat !== 'speed' ? ` ${t(unit)}` : ''
      return card(m.paid ? 'royal' : 'month', icon(TASK_SIGN[m.stat]), t(TASK_NAME[m.stat]), t(goal, { n: money(m.goal) }), `<b>${amount(m.now)}</b> / ${money(m.goal)}${tail}`, bar(m.now / m.goal), `${icon('crown')}+${m.xp}`)
    })
    month.push(save.premium(save.data.pass.season)
      ? `<li class="all royal"><button data-pass="missions">${icon('crown')}<span>${t('Hamma missiyalar')}</span></button></li>`
      : `<li class="all royal"><button data-pass="buy">${icon('crown')}<span>${t('Premium missiyalar')}</span></button></li>`)
    const lane = this.$('.tasks .lane')
    const at = lane.scrollLeft
    lane.innerHTML = `<ul>
      ${waiting + +ready > 1 ? `<li class="all"><button data-claim="all">${icon('check')}<span>${t('Hammasini olish')}</span></button></li>` : ''}
      ${next ? card(`level${next.ready ? ' ready' : ''}`, `<i class="star">${icon('star')}</i>`, t('{n}-daraja', { n: next.level }), next.map ? t('{n} olmos yigʻing: {map} ochiladi, {gems} olmos va {coins} tanga sovgʻa', { n: next.cost, gems: next.gems, map: t(next.map.name), coins: money(next.coins) }) : t('{n} olmos yigʻing: {gems} olmos va {coins} tanga sovgʻa', { n: next.cost, gems: next.gems, coins: money(next.coins) }),
        `${gem}<b>${next.have}</b> / ${next.cost}`, bar(next.have / next.cost), next.ready ? `<button class="raise">${icon('up')}${prize}</button>` : prize!)
        : card('level', `<i class="star">${icon('star')}</i>`, t('{n}-daraja', { n: level }), t('Eng yuqori daraja'), icon('check'), bar(1), '')}
      ${card(`gift${ready ? ' ready' : ''}`, icon('gift'), t('Sovgʻa'), t('Kunlik mukofot'), t(ready ? 'Bugun' : 'Ertaga'), `<s class="days" aria-hidden="true">${GIFTS.map((_, i) => `<i style="--v:${+(i < step || (i === step && ready))}"></i>`).join('')}</s>`, ready ? take('gift', GIFTS[step]) : coin + money(GIFTS[step]))}
      ${list.slice(0, waiting).join('')}${month.join('')}${list.slice(waiting).join('')}</ul>`
    lane.scrollLeft = at
  }
}
