import { SOLO, soumOf } from './place.ts'
import { BRAND, CAR_KEYS, CARS, DAILY_TRIES, dayOf, FACTORY, GIFTS, GROUPS, isRare, KITS, MAX_LEVEL, missionText, partSeason, PROVING, ROUTES, seasonById, TUNING, UPGRADES, upgradeCost, upgraded, type CarKey, type CarSpec, type Cost, type Group, type Levels, type Route, type Slot, type Stat, type Style } from '@sr/content'
import { css, paintColor } from './accent.ts'
import portraits from './assets/cars/index.json'
import { DICE, kitSample, sample } from './icons.ts'
import { decimal, money, t } from './lang/index.ts'
import { passLevel, type Quote, type Save } from './save.ts'
import { loadButton, onLoadButton } from './offlineButton.ts'
import { eyebrow, LOGO } from './logo.ts'
import { goals, starRow } from './stars.ts'
import { icon, type Sign } from './symbols.ts'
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
  /** Mashina yarim aylana buriladi. */
  turn(): void
  /** Katta ko'rinishda kamera joyi: 0 odatdagi, 1 yondan, 2 orqadan, 3 tepadan. */
  lens(id: number): void
  /** Boshqa xarita tanlandi: garajdan tashqaridagi manzara almashadi. */
  route(): void
  /** Yangi mashina olindi. */
  bought(): void
  /** Premium oynasi. */
  premium(page?: 'rewards' | 'missions' | 'buy'): void
  /** Pulga sotiladigan mashina oynasi. */
  sell(key: CarKey): void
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

const NAMES: [string, Sign][] = [['Tezlik', 'speed'], ['Tezlanish', 'bolt'], ['Tishlashish', 'tyre'], ['Bak hajmi', 'fuel']]
function measure(car: CarSpec): number[] {
  const power = Math.max(...car.engine.curve.map(([rpm, nm]) => rpm * nm)) * 0.1047
  return [car.top, Math.sqrt(power / (car.mass * car.top)), car.grip, car.tank * car.top]
}
const MEASURES = CAR_KEYS.map((k) => measure(CARS[k]))
const RANGE = NAMES.map((_, i) => [Math.min(...MEASURES.map((m) => m[i])), Math.max(...MEASURES.map((m) => m[i]))])

/** Solishtirish uchun ko'rsatkichlar, 0…1: eng kuchsiz mashina — 0,25, eng kuchlisi — 1. */
const stats = (car: CarSpec): number[] =>
  measure(car).map((v, i) => 0.25 + (0.75 * (v - RANGE[i][0])) / (RANGE[i][1] - RANGE[i][0]))

export const PICTURES = import.meta.glob<string>('./assets/{cars,cards,maps}/*.webp', { eager: true, query: '?url', import: 'default' })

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
  ['cars', 'Mashinalar', 'car'], ['parts', 'Kuchaytirish', 'wrench'], ['looks', 'Tuning', 'roller'], ['routes', 'Xaritalar', 'map'], ['tasks', 'Vazifalar', 'trophy'],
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
const GAINS: [unit: string, sign: string][] = [['Ot kuchi', ''], ['Tishlashish', '+'], ['Qoʻnish', '+'], ['Sigʻim', '+'], ['Yoʻlga yopishish', '+']]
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

const GROUP_SIGN: Record<Group | 'kits', Sign> = { kits: 'layers', rang: 'palette', kuzov: 'car', gildirak: 'tyre', nur: 'lamp', odam: 'person' }
/** Xarita kartasidagi qisqa tavsif. */
const MAP_WORD: Record<string, string> = { vodiy: 'Ochiq osmon', samarqand: 'Iliq oqshom', shahar: 'Tungi yomgʻir', qum: 'Changli shamol', qor: 'Qor va muz', botqoq: 'Nam oʻrmon', neft: 'Kechki shafaq', tuz: 'Shoʻr tekislik' }
/** Yaxshilash nimani oshiradi: tanlangan qism ostidagi gap. */
const PART_WORD = ['Dvigatel kuchliroq tortadi.', 'Shina yoʻlni qattiqroq ushlaydi.', 'Mashina sakrashdan yumshoq qoʻnadi.', 'Bak kattalashadi, uzoqroq yurasiz.', 'Havo mashinani yoʻlga bosib turadi.']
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
/** Katta ko'rinishdagi kamera joylari soni. */
const LENSES = 4

export class Menu {
  readonly root: HTMLElement
  private shown: CarKey
  private open = false
  private tab: Tab = 'cars'
  /** Tuning guruhi; 'kits' — tayyor to'plamlar. */
  private group: Group | 'kits' = 'rang'
  private slot: Slot = 'paint'
  /** Kuchaytirishda tanlangan qism. */
  private part = 0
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
    const tile = (attrs: string, sign: Sign, name: string, rest = '') => `<button ${attrs}>${icon(sign)}<span>${name}</span>${rest}</button>`
    this.root.innerHTML = `
      <header>
        <button class="back" aria-label="${t('Garajga qaytish')}">${icon('left')}</button>
        <h1>${onSite ? `<a href="../" aria-label="${BRAND.name}">${LOGO}</a>` : LOGO}</h1><h2 class="where"></h2>
        <button class="rank"><i><b></b></i><span class="nick"></span></button>
        <button class="crown">${icon('crown')}<b></b><em hidden></em></button>
        <div class="purse"><button class="coins" data-earn title="${t('Koʻproq yigʻish')}" aria-label="${t('Tangalar')}">${coin}<b></b></button><button class="jewels" data-earn title="${t('Koʻproq yigʻish')}" aria-label="${t('Olmoslar')}">${gem}<b class="gems"></b>${icon('plus')}</button></div>
        <button class="gear burger" aria-label="${t('Menyu')}" aria-expanded="false" aria-controls="more">${icon('grid')}<em hidden></em></button></header>
      <nav class="more" id="more" aria-label="${t('Menyu')}" hidden><div>
        <h2>${t('Menyu')}</h2><button class="shut" aria-label="${t('Yopish')}">${icon('cross')}</button>
        ${tile(`data-a="friends" class="pal" aria-label="${t('Doʻstlar')}"`, 'people', t('Doʻstlar'), '<small class="here"></small><em hidden></em>')}
        ${tile(`data-a="online" class="net" aria-label="${t('Onlayn poyga')}"`, 'globe', t('Onlayn poyga'))}
        ${tile('data-a="duel" class="today"', 'calendar', t('Kunlik trassa'), '<s aria-hidden="true"></s>')}
        ${tile(`data-a="account" class="who" aria-label="${t('Akkaunt va til')}"`, 'person', t('Profil'), '<em hidden>!</em>')}
        ${tile(`data-a="mute" class="sound" aria-label="${t('Ovoz')}" aria-pressed="true"`, 'info', t('Ovoz')).replace(/<path.*?>/, SPEAKER)}
        ${tile(`data-a="tuning" aria-label="${t('Sozlash')}"`, 'sliders', t('Sozlamalar'))}
        ${tile(`data-a="info" aria-label="${t('Oʻyin haqida')}"`, 'info', t('Maʼlumot'))}
        ${tile('data-pass="rewards" class="season"', 'crown', '')}
        ${loadButton('')}
      </div></nav>
      <p class="hello" role="status" hidden></p>
      <div class="spec"><p class="kind brow"></p><h2></h2><dl class="stats"></dl>
        <div class="ask"><p class="short"></p><button class="why" aria-label="${t('Mashina haqida')}" aria-expanded="false">${icon('info')}</button><button class="listen" aria-label="${t('Ovozini eshitish')}" title="${t('Ovozini eshitish')}"><svg viewBox="0 0 24 24" class="ico" aria-hidden="true">${SPEAKER}</svg></button></div><div class="story" hidden><p class="facts"></p><p class="about"></p></div></div>
      <button class="turn" aria-label="${t('Mashinani aylantirish')}" title="${t('Mashinani aylantirish')}">${icon('turn')}</button>
      <button class="expand" aria-label="${t('Katta koʻrish')}" title="${t('Katta koʻrish')}">${icon('expand')}</button>
      <div class="viewer"><button data-step="-1" aria-label="${t('Oldingi mashina')}">${icon('left')}</button><b></b><button data-step="1" aria-label="${t('Keyingi mashina')}">${icon('left')}</button><button class="lens">${icon('photo')}<b></b></button></div>
      <div class="dock">
        <div class="panel cars" role="tabpanel" id="panel-cars" aria-labelledby="tab-cars"><div class="lane" role="radiogroup" aria-label="${t('Mashinalar')}">${CAR_KEYS.map((k) => `<button role="radio" data-car="${k}"><img src="${PICTURES[`./assets/cards/${k}.webp`] ?? ''}" alt="" loading="lazy" draggable="false" /><span>${CARS[k].name}</span><small></small></button>`).join('')}</div></div>
        <div class="panel parts" role="tabpanel" id="panel-parts" aria-labelledby="tab-parts"></div>
        <div class="panel looks" role="tabpanel" id="panel-looks" aria-labelledby="tab-looks">
          <div class="groups" role="radiogroup" aria-label="${t('Tuning guruhi')}">${SHELVES.map(([id, name]) => `<button role="radio" data-group="${id}">${icon(GROUP_SIGN[id])}<span>${t(name)}</span></button>`).join('')}</div>
          <div class="rack"><p class="brow"></p><h2></h2><div class="slots" role="radiogroup" aria-label="${t('Qaysi qism')}"></div><div class="choices" role="radiogroup" aria-label="${t('Tanlov')}"></div></div>
          <div class="pane"><p>${icon('eye')}${t('Koʻrib chiqish')}</p></div>
          <div class="till"><small>${t('Tanlangan')}</small><b></b><span class="cost"></span><p></p><button class="undo" aria-label="${t('Tanlanganlarni bekor qilish')}">${icon('cross')}</button><button class="fit"></button></div></div>
        <div class="panel routes" role="tabpanel" id="panel-routes" aria-labelledby="tab-routes">${eyebrow(t('Trassani tanlang'))}<h2>${t('Qayerga boramiz?')}</h2><div class="lane" role="radiogroup" aria-label="${t('Xarita')}"></div></div>
        <div class="panel tasks" role="tabpanel" id="panel-tasks" aria-labelledby="tab-tasks"></div>
        <div class="go"><button class="ticket"><i></i><b></b><small></small><span class="aims"></span></button><div class="cash"><small>${t('Narx')}</small><b></b></div>
          <i class="finger" aria-hidden="true">${icon('hand')}</i><button class="drive"></button></div>
        <div class="tabs" role="tablist" aria-label="${t('Garaj boʻlimlari')}">${TABS.map(([id, name, sign]) => `<button role="tab" id="tab-${id}" data-tab="${id}" aria-controls="panel-${id}">${icon(sign)}<span>${t(name)}</span><em hidden></em></button>`).join('')}</div>
      </div>`
    parent.append(this.root)
    onLoadButton(this.root, (text) => { this.unfold(false); this.hello(text) })
    this.root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button')
      const burger = !!b?.classList.contains('burger')
      const inside = (e.target as Element).closest('.more > div')
      if (b ? b.dataset.a !== 'mute' && b.dataset.load === undefined : !inside) this.unfold(burger && !!this.$('.more').hidden)
      if (!b || burger || b.dataset.load !== undefined) return
      const { car, part, route, tab, group, slot, look, kit, claim } = b.dataset
      if (car) this.select(car as CarKey)
      else if (part) this.pickPart(Number(part))
      else if (b.classList.contains('boost')) this.upgrade(this.part)
      else if (b.classList.contains('back')) this.go('cars', true)
      else if (b.classList.contains('turn')) this.events.turn()
      else if (b.classList.contains('expand')) this.widen(!this.wide)
      else if (b.classList.contains('lens')) this.aim((this.lens + 1) % LENSES)
      else if (b.dataset.step) this.select(CAR_KEYS[(CAR_KEYS.indexOf(this.shown) + Number(b.dataset.step) + CAR_KEYS.length) % CAR_KEYS.length])
      else if (route) { this.save.chooseRoute(route); this.events.sound('pick'); this.paint(); this.events.route() }
      else if (tab) tab === 'cars' && this.tab === 'cars' ? this.fold(!this.folded) : this.go(tab as Tab)
      else if (group) this.pickGroup(group as Group | 'kits')
      else if (slot) this.pickSlot(slot as Slot)
      else if (kit) this.pickKit(kit)
      else if (look !== undefined) this.pickLook(look)
      else if (claim) this.claim(claim)
      else if (b.classList.contains('fit')) this.fit()
      else if (b.classList.contains('undo')) { this.untry(); this.events.sound('pick'); this.paint() }
      else if (b.classList.contains('ticket')) this.go('routes')
      else if (b.classList.contains('rank') && !this.save.next()?.ready && !SOLO) this.$('.who').click()
      else if (b.classList.contains('rank') || b.dataset.earn !== undefined) { this.go('tasks'); this.$('.tasks').scrollTop = 0 }
      else if (b.classList.contains('crown')) this.events.premium()
      else if (b.dataset.pass) this.events.premium(b.dataset.pass as 'rewards' | 'missions' | 'buy')
      else if (b.classList.contains('raise')) this.raise()
      else if (b.classList.contains('why')) this.explain(!!this.$('.story').hidden)
      else if (b.classList.contains('listen')) this.events.listen()
      else if (b.classList.contains('drive')) this.act()
    })
    // Sichqoncha g'ildiragi qatorni yon tomonga suradi.
    for (const lane of this.root.querySelectorAll<HTMLElement>('.cars .lane, .slots, .groups')) lane.addEventListener('wheel', (e) => { if (!e.deltaX) lane.scrollLeft += e.deltaY }, { passive: true })
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.$('.more').hidden) { this.unfold(false); this.$('.burger').focus({ preventScroll: true }) }
      else if (e.key === 'Escape' && this.wide && !this.covered) return this.widen(false)
      else if (e.key === 'Escape' && this.open && !this.covered && this.tab === 'cars' && !this.folded) return this.fold(true)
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

  /** Garajga kirganda faqat mashina va pastki menyu ko'rinadi: ro'yxat va ko'rsatkichlar «Mashinalar» bosilganda ochiladi. */
  private folded = true
  private fold(on: boolean): void {
    this.folded = on
    this.explain(false)
    this.events.sound('pick')
    this.paint()
    if (!on) this.reveal()
  }

  private get wide(): boolean { return this.root.classList.contains('wide') }
  private lens = 0
  /** Katta ko'rinish: panellar yig'iladi, mashina butun ekranda turadi. */
  private widen(on: boolean): void {
    if (on === this.wide) return
    this.explain(false)
    this.root.classList.toggle('wide', on)
    const b = this.$('.expand')
    b.innerHTML = icon(on ? 'cross' : 'expand')
    b.title = t(on ? 'Garajga qaytish' : 'Katta koʻrish')
    b.setAttribute('aria-label', b.title)
    this.aim(0)
    this.events.sound('pick')
  }
  private aim(id: number): void {
    this.lens = id
    this.$('.lens b').textContent = `${id + 1}/${LENSES}`
    this.$('.lens').setAttribute('aria-label', `${t('Kamera')} ${id + 1}/${LENSES}`)
    this.events.lens(id)
  }

  /** Bitta belgi ostidagi hamma oynalar. */
  private unfold(on: boolean): void {
    this.$('.more').hidden = !on
    this.root.classList.toggle('unfolded', on)
    this.$('.burger').setAttribute('aria-expanded', String(on))
    if (!on) return
    this.tick()
    this.$<HTMLButtonElement>('.more .shut').focus({ preventScroll: true })
  }

  /** Kunlik trassa: bugun qolgan urinishlar. */
  private tick(): void {
    const left = this.save.tries(today())
    this.$('.today s').innerHTML = pips(left)
    this.$('.today').setAttribute('aria-label', `${t('Kunlik trassa va doʻst bilan bellashish')}, ${t('Bugungi urinishlar')}: ${left}/${DAILY_TRIES}`)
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
    this.$('.burger em').hidden = [...this.root.querySelectorAll<HTMLElement>('.more em')].every((x) => x.hidden)
  }

  show(): void {
    this.open = true
    this.root.hidden = false
    this.shown = this.save.data.car
    if (this.tab === 'cars') this.folded = true
    this.untry()
    this.paint()
    this.reveal()
  }

  /** Do'stlar: javob kutayotgan so'rov va sovg'alar, yonida hozir onlayn do'stlar soni. */
  friends(news: number, here: number): void {
    const badge = this.$('.pal em')
    badge.hidden = !news
    badge.textContent = String(news)
    this.$('.pal .here').textContent = here ? String(here) : ''
    this.alert()
    this.$('.pal').setAttribute('aria-label', [t('Doʻstlar'), news ? t('yangilik: {n}', { n: news }) : '', here ? t('onlayn: {n}', { n: here }) : ''].filter(Boolean).join(', '))
  }

  /** Kim o'ynayapti; `alert` — akkauntga e'tibor kerak (login band yoki parol almashgan). */
  account(login: string, alert: boolean): void {
    const b = this.$('.who')
    b.querySelector('span')!.textContent = login || t('Profil')
    this.$('.nick').textContent = login || t(SOLO ? 'Vazifalar' : 'Profil')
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
    this.widen(false)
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
    // Yon oyna yoki sozlamalar ochiq: mashina qolgan joyga suriladi.
    const drawer = document.querySelector('#ui > .drawer:not([hidden]) > div')
    const panel = drawer ? null : document.querySelector('#ui > .tuning:not([hidden]) > div')
    if (w > h && drawer) { const end = drawer.getBoundingClientRect().left / w; if (end > 0.2) return { x: 0, y: 0.1, w: end, h: 0.62 } }
    if (w > h && panel) { const from = panel.getBoundingClientRect().right / w; if (from < 0.8) return { x: from, y: 0.12, w: 1 - from, h: 0.75 } }
    if (this.wide) return { x: 0.03, y: 0.12, w: 0.94, h: Math.max(0.3, box('.viewer').top / h - 0.14) }
    if (this.tab === 'looks') { const p = box('.pane'); return { x: p.left / w, y: p.top / h, w: p.width / w, h: p.height / h } }
    const top = box('header').bottom
    if (this.tab === 'parts') {
      const [list, foot] = [box('.parts ul'), box('.parts .foot')]
      return w < h ? { x: 0, y: top / h, w: 1, h: Math.max(0.15, (box('.parts h2').top - top) / h) } : { x: list.right / w, y: top / h, w: 1 - list.right / w, h: (foot.top - top) / h }
    }
    const [spec, desk] = [box('.spec'), box('.dock').top]
    if (this.folded && w >= h) return { x: 0, y: top / h, w: 1, h: (desk - top) / h }
    // Tik ekranda nom tepada, mashina o'rtada butun enida turadi.
    if (w < h) return { x: 0, y: spec.bottom / h, w: 1, h: Math.max(0.15, (desk - spec.bottom) / h) }
    return { x: spec.right / w, y: top / h, w: 1 - spec.right / w, h: (desk - top) / h }
  }

  private go(tab: Tab, folded = false): void {
    this.widen(false)
    if (tab === this.tab) return
    this.folded = tab === 'cars' && folded
    this.explain(false)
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

  /** Kod bilan ochilgan mashina tanlanadi. */
  pick(key: CarKey): void {
    this.shown = key
    this.save.select(key)
    this.paint()
    this.reveal()
    this.events.show(key)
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
    if (soumOf(this.shown)) return this.events.sell(this.shown)
    this.deal({ coins: CARS[this.shown].price, gems: 0 }, '.drive', (swap) => {
      if (!this.save.buy(this.shown, swap)) return
      this.events.sound('buy')
      this.events.bought()
      this.paint()
    })
  }

  private pickPart(part: number): void {
    this.part = part
    this.events.sound('pick')
    this.paint()
    this.refocus(`[data-part="${part}"]`)
  }

  private upgrade(part: number): void {
    this.deal({ coins: upgradeCost(CARS[this.shown], this.save.levels(this.shown)[part]), gems: 0 }, '.boost', (swap) => {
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
    const mine = save.owns(shown) || this.tab === 'routes'
    this.root.classList.toggle('mine', mine)
    this.root.classList.toggle('fresh', !Object.keys(save.data.best).length)
    this.root.dataset.on = this.tab
    const bare = this.tab === 'cars' && this.folded
    this.root.classList.toggle('bare', bare)
    this.$('[data-tab="cars"]').setAttribute('aria-expanded', String(this.tab === 'cars' && !bare))
    cancelAnimationFrame(this.pouring)
    this.$('.where').textContent = this.tab === 'cars' ? '' : t(TABS.find(([id]) => id === this.tab)![1])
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
    this.$('.viewer b').textContent = `${CAR_KEYS.indexOf(shown) + 1} / ${CAR_KEYS.length}`

    for (const [id] of TABS) {
      const b = this.$(`[data-tab="${id}"]`)
      b.setAttribute('aria-selected', String(id === this.tab && !bare))
      b.tabIndex = id === this.tab ? 0 : -1
      this.$(`#panel-${id}`).hidden = id !== this.tab || bare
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
    this.$('.season span').textContent = t(seasonById(pass.season).theme.name)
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
    const { style } = this.$('.ticket > i')
    style.backgroundImage = `url(${PICTURES[`./assets/maps/${route.id}.webp`]})`
    this.$('.ticket b').textContent = t(route.name)
    this.$('.ticket small').innerHTML = `${icon('trophy')}<span>${best ? t('Rekord {n} / {all} m', { n: money(best), all: money(route.length) }) : t('Uzunligi {n} m', { n: money(route.length) })}</span>`
    this.$('.ticket .aims').innerHTML = route.id === PROVING.id ? '' : goals(route as Route, save.stars(route.id))
    const drive = this.$<HTMLButtonElement>('.drive')
    const quote = save.quote({ coins: base.price, gems: 0 })
    const soum = soumOf(shown)
    // Xaritalar bo'limida ham tugma sotib olinmagan mashinani emas, o'yinchinikini haydaydi.
    drive.innerHTML = mine ? `<span>${t('Haydash')}</span>${icon('go')}` : `<span>${t('Sotib olish')}</span>${soum || quote.ok ? icon('cart') : lock}`
    drive.disabled = !mine && !soum && !quote.ok
    this.$('.cash b').innerHTML = soum ? t('{n} soʻm', { n: money(soum) }) : coin + money(base.price)
    // Olmos yetadigan bo'lsa, nechta olmos ketishi oldindan ko'rinib turadi.
    const short = this.$('.short')
    short.className = `short ${mine ? 'have' : soum ? 'royal' : quote.ok ? 'can' : 'lack'}`
    short.innerHTML = mine ? icon('mark') + t(shown === save.data.car ? 'Tanlangan' : 'Sizniki') : soum ? icon('crown') + 'Premium' : !quote.ok ? lock + `<span>${t('Yana {n} kerak', { n: sum(quote.lack) })}</span>` : quote.swap ? sum(quote) : icon('mark') + t('Mablagʻ yetarli')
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
      const soum = soumOf(k)
      b.setAttribute('aria-checked', String(k === shown))
      b.classList.toggle('mine', has)
      b.classList.toggle('near', !has && !soum && save.quote({ coins: CARS[k].price, gems: 0 }).ok)
      b.setAttribute('aria-label', `${CARS[k].name} ${CARS[k].version}, ${has ? t('sizniki') : soum ? t('{n} soʻm', { n: money(soum) }) : t('{n} tanga', { n: money(CARS[k].price) })}`)
      b.querySelector('small')!.innerHTML = has ? '' : soum ? `${icon('crown')}${t('{n} soʻm', { n: money(soum) })}` : `${lock}${coin}${money(CARS[k].price)}`
    }
  }

  private paintParts(): void {
    const { save, shown } = this
    const levels = save.levels(shown)
    const base = CARS[shown]
    const mine = save.owns(shown)
    const rows = UPGRADES.map((u, i) => {
      const full = levels[i] >= MAX_LEVEL
      const quote = save.quote({ coins: upgradeCost(base, levels[i]), gems: 0 })
      const next = [...levels] as typeof levels
      if (!full) next[i]++
      const [unit, sign] = GAINS[i]
      const [a, b] = [levels, next].map((l) => sign + gain(base, l, i))
      return { full, quote, name: t(u.name), html: `<li><button data-part="${i}" aria-pressed="${i === this.part}" class="${full ? 'full' : ''}">${icon(PART_SIGN[i])}<span>${t(u.name)}</span><small>${t(unit)}</small><s aria-hidden="true" style="--n:${levels[i]}"></s><em>${levels[i]}/${MAX_LEVEL}</em><p>${full ? t('Maksimal') : `${a}${icon('right')}${b}`}</p><b>${full ? icon('mark') : quote.ok && quote.swap ? sum(quote) : coin + money(upgradeCost(base, levels[i]))}</b></button></li>` }
    })
    const on = rows[this.part]
    const level = t('{n}-daraja', { n: levels[this.part] })
    const word = !mine ? t('Avval mashinani sotib oling, keyin uni kuchaytirasiz.') : on.full ? t('Bu qism eng yuqori darajada.') : !on.quote.ok ? t('Yana {n} kerak', { n: sum(on.quote.lack) }) : t(PART_WORD[this.part])
    this.$('.parts').innerHTML = `<div>${eyebrow(`${base.name} ${base.version}`)}<h2>${t('Qismlar')}</h2><ul>${rows.map((x) => x.html).join('')}</ul></div>
      <div class="foot"><p><small>${on.name} / ${level}</small><span>${word}</span></p><button class="boost" ${!mine || on.full || !on.quote.ok ? 'disabled' : ''}><span>${t('Kuchaytirish')}</span>${icon('up')}</button></div>`
  }

  private paintLooks(): void {
    const { save, shown, slot, group, trying } = this
    const mine = save.owns(shown)
    const kits = group === 'kits'
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-group]')) b.setAttribute('aria-checked', String(b.dataset.group === group))
    this.$('.rack .brow').textContent = `${CARS[shown].name} ${CARS[shown].version}`
    this.$('.rack h2').textContent = t(kits ? 'Toʻplam' : TUNING.find((x) => x.slot === slot)!.name)
    const slots = this.$('.slots')
    slots.classList.toggle('note', kits)
    const along = slots.scrollLeft
    slots.innerHTML = kits ? `<p>${t('Bir bosishda butun koʻrinish')}</p>` : TUNING.filter((x) => x.group === group).map((x) => `<button role="radio" data-slot="${x.slot}" aria-checked="${x.slot === slot}">${t(x.name)}${trying[x.slot] === undefined ? '' : `<i><span class="sr">, ${t('sinab koʻrilyapti')}</span></i>`}</button>`).join('')
    slots.scrollLeft = along
    const stock = css(paintColor(shown, { ...save.style(shown), paint: '' }))
    const choices = this.$('.choices')
    const at = choices.scrollTop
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
        return `<button role="radio" data-look="${id}" ${p?.gems ? 'class="rare"' : p?.season ? 'class="royal"' : ''} aria-checked="${id === on}">${sample(slot, p, slot === 'paint' ? stock : 'linear-gradient(140deg, #8d9299, #3c4046)')}<span>${slot === 'plate' && p ? p.name : t(p?.name ?? plain)}${p?.season && id.endsWith('-b') ? ' II' : ''}</span><small>${!p ? '' : has ? `${icon('check')}${t('Sizniki')}` : p.season ? `${icon('crown')}Premium` : sum({ coins: p.price, gems: p.gems ?? 0 })}</small></button>`
      }).join('')
    }
    choices.scrollTop = at
    const fit = this.$<HTMLButtonElement>('.fit')
    const count = Object.keys(trying).length
    const cost = save.costOf(shown, trying)
    const quote = save.quote(cost)
    fit.disabled = !mine || !count || !quote.ok
    fit.classList.toggle('royal', this.sealed)
    fit.innerHTML = !mine ? `<span>${t('Oʻrnatish')}</span>${lock}` : !count ? `<span>${t('Oʻrnatilgan')}</span>${icon('check')}` : this.sealed ? `<span>Premium</span>${icon('crown')}` : `<span>${t('Oʻrnatish')}</span>${icon('check')}`
    this.$('.undo').hidden = !count
    const picked = choices.querySelector('[aria-checked="true"] span')?.textContent ?? ''
    this.$('.till b').textContent = kits && !count ? '' : picked
    this.$('.till .cost').innerHTML = count && !this.sealed && (cost.coins || cost.gems) ? sum(quote.ok ? quote : cost) : ''
    this.$('.till p').innerHTML = !mine ? icon('info') + `<span>${t('Tuning uchun avval mashinani sotib oling.')}</span>` : count && !this.sealed && !quote.ok ? lock + `<span>${t('Yana {n} kerak', { n: sum(quote.lack) })}</span>` : ''
  }

  private paintRoutes(): void {
    const { save } = this
    const current = save.route
    const flat = `<button role="radio" class="proving" data-route="${PROVING.id}" aria-checked="${save.proving}"><span>${t(PROVING.name)}</span>${icon('flag')}</button>`
    this.$('.routes .lane').innerHTML = flat + SHOWN.map((r) => {
      const need = save.locked(r)
      const best = save.best(r.id)
      const on = r === current && !save.proving
      const note = need ? `<span class="sr">${t('Yopiq.')} </span>${t('{map}: {n} m yuring', { map: t(ROUTES[ROUTES.indexOf(r) - 1].name), n: money(need) }).replace(/(\d) /g, '$1\u00a0')}` : best ? `${money(best)} / ${money(r.length)} ${t('m')}`.replace(/ /g, '\u00a0') : `${money(r.length)} ${t('m')}`
      return `<button role="radio" data-route="${r.id}" aria-checked="${on}" ${need ? 'disabled' : ''} style="background-image:url(${PICTURES[`./assets/maps/${r.id}.webp`]})"><b>${coin}×${decimal(r.bonus, 2)}<span class="sr"> ${t('tanga')}</span>${best ? starRow(save.stars(r.id)) : ''}</b>${need ? lock : on ? icon('check', 'tick') : FRESH.has(r.id) && !best ? `<em>${t('Yangi')}</em>` : ''}<span${t(r.name).length > 13 ? ' class="long"' : ''}>${t(r.name)}</span><small>${note}</small>${need ? '' : `<q>${t(MAP_WORD[r.id])}</q>`}</button>`
    }).join('')
  }

  /** Vazifalar: tepada daraja, kunlik sovg'a va shu haftaning missiyalari, ostida yutuqlar. */
  private paintTasks(tasks: ReturnType<Save['tasks']>): void {
    const { save } = this
    const { ready, step } = save.gift(today())
    const waiting = tasks.filter((x) => x.ready).length
    const next = save.next()
    const { level } = save.data
    const part = (v: number) => `${Math.floor(Math.min(1, v) * 100)}%`
    const card = (cls: string, sign: string, name: string, full: string, foot: string, now: string, v: number, bar = '') =>
      `<li class="${cls}" title="${full}">${sign}<h3>${name}<span class="sr">. ${full}</span></h3><div>${foot}</div>${bar || `<s aria-hidden="true"><i style="--v:${Math.min(1, v).toFixed(3)}"></i></s>`}<p>${now}</p><small>${bar ? '' : part(v)}</small></li>`
    const take = (what: string, n: number) => `<button data-claim="${what}">${t('Olish')} ${price(n)}</button>`
    const prize = next && `${gem}+${next.gems} ${next.map ? icon('map') + t(next.map.name) : coin + money(next.coins)}`
    const list = tasks.slice(0, Math.max(TASKS_SHOWN, waiting)).map((x) => {
      const { stat } = x.ladder
      const unit = stat === 'speed' ? '' : x.ladder.unit // to'liq yozuvi title va ekran o'quvchisida bor
      return card(x.ready ? 'ready' : '', icon(TASK_SIGN[stat]), t(TASK_NAME[stat]), t(x.ladder.goal, { n: money(x.goal) }), x.ready ? take(stat, x.reward) : coin + money(x.reward), `${amount(Math.min(x.now, x.goal))} / ${money(x.goal)}${unit && ` ${t(unit)}`}`, x.now / x.goal)
    })
    // Shu oylik missiyalardan ikkitasi: eng yaqin turganlari. Qolgani Premium oynasida.
    const owned = save.premium(save.data.pass.season)
    const month = save.missions().filter((m) => !m.done && m.open).sort((a, b) => b.now / b.goal - a.now / a.goal).filter((m, i, all) => all.findIndex((x) => x.stat === m.stat) === i).slice(0, 2).map((m) => {
      const { goal, unit } = missionText(m.stat)
      return card(m.paid ? 'month royal' : 'month', icon(TASK_SIGN[m.stat]), t(TASK_NAME[m.stat]), t(goal, { n: money(m.goal) }), `${icon('crown')}+${m.xp}`, `${amount(m.now)} / ${money(m.goal)}${unit && m.stat !== 'speed' ? ` ${t(unit)}` : ''}`, m.now / m.goal)
    })
    const root = this.$('.tasks')
    const at = root.scrollTop
    root.innerHTML = `<div class="head"><h2>${t('Daraja va missiyalar')}</h2>${waiting + +ready > 1 ? `<button class="all" data-claim="all"><span>${t('Hammasini olish')}</span>${icon('check')}</button>` : ''}<button class="royal" data-pass="${owned ? 'missions' : 'buy'}">${icon('crown')}<span>${t(owned ? 'Hamma missiyalar' : 'Premium missiyalar')}</span></button></div>
      <ul class="now">
      ${next ? card(`level${next.ready ? ' ready' : ''}`, icon('gem'), t('{n}-daraja', { n: next.level }), next.map ? t('{n} olmos yigʻing: {map} ochiladi, {gems} olmos va {coins} tanga sovgʻa', { n: next.cost, gems: next.gems, map: t(next.map.name), coins: money(next.coins) }) : t('{n} olmos yigʻing: {gems} olmos va {coins} tanga sovgʻa', { n: next.cost, gems: next.gems, coins: money(next.coins) }),
        next.ready ? `<button class="raise">${t('Olish')} ${gem}${next.gems}</button>` : prize!, `${next.have} / ${next.cost}`, next.have / next.cost)
        : card('level', icon('gem'), t('{n}-daraja', { n: level }), t('Eng yuqori daraja'), icon('check'), t('Eng yuqori daraja'), 1)}
      ${card(`gift${ready ? ' ready' : ''}`, icon('gift'), t('Sovgʻa'), t('Kunlik mukofot'), ready ? take('gift', GIFTS[step]) : coin + money(GIFTS[step]), t(ready ? 'Bugun' : 'Ertaga'), 0, `<s class="days" aria-hidden="true">${GIFTS.map((_, i) => `<i style="--v:${+(i < step || (i === step && ready))}"></i>`).join('')}</s>`)}
      ${month.join('')}</ul>
      <h2>${t('Yutuqlar')}</h2><ul class="deeds">${list.join('')}</ul>`
    root.scrollTop = at
  }
}
