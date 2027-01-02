import { SOLO, soumOf } from './place.ts'
import { BRAND, CARS, MINT_STEPS, PASS_LEVELS, PASS_XP, passReward, PREMIUM_PRICE, PREMIUM_SELLER, ROAD_DAY, seasonById, SOUM, TUNING, weekAt, weekStart, WEEKS, missionText, type CarKey, type Reward, type Season, type Slot } from '@sr/content'
import { mint, redeem, signedIn } from './account/accounts.ts'
import winter from './assets/photo/qish.webp'
import { sample } from './icons.ts'
import { eyebrow, pageBar } from './logo.ts'
import { t } from './lang/index.ts'
import { coin, gem, money, TASK_SIGN } from './menu.ts'
import { passLevel, passXp, type Save } from './save.ts'
import { icon } from './symbols.ts'

export interface PremiumEvents {
  toggle(open: boolean): void
  sound(kind: 'pick' | 'buy'): void
  /** Hamyon yoki Premium holati o'zgardi. */
  changed(): void
  /** Mavsum qismi garajdagi mashinada sinab ko'riladi. */
  preview(slot: Slot, id: string): void
  account(): void
  /** Kod mashinani ochdi: garajda shu mashina tanlanadi. */
  car(key: CarKey): void
}
type Page = 'rewards' | 'missions' | 'buy' | 'codes' | 'car'

const HOUR = 3_600_000
/** Har oyning bezatilgan mashinasi: node tools/cards.ts seasons. */
const FACE = import.meta.glob<string>('./assets/passes/*.webp', { eager: true, query: '?url', import: 'default' })
/** Sotiladigan mashinalarning katta surati: node tools/cards.ts */
const SALE = import.meta.glob<string>('./assets/sale/*.webp', { eager: true, query: '?url', import: 'default' })
/** O'yin egasi bergan surat bor oylar: butun ekran foni bo'ladi. */
const PHOTO: Partial<Record<number, string>> = { 12: `${winter}` }
/** Mukofot qancha katta bo'lsa, uyumi ham shuncha baland. */
const pile = (one: string, n: number) => `<span class="pile">${one.repeat(n)}</span>`
/** Muddat: kun, oxirgi kuni soat. */
export const leftText = (ms: number): string => (ms > 48 * HOUR ? t('{n} kun qoldi', { n: Math.ceil(ms / 24 / HOUR) }) : t('{n} soat qoldi', { n: Math.max(1, Math.ceil(ms / HOUR)) }))
const partOf = (code: string) => {
  const [slot, id] = code.split(':') as [Slot, string]
  const list = TUNING.find((x) => x.slot === slot)!
  return { slot, id, list, part: list.parts.find((p) => p.id === id)! }
}
/** Mukofot rasmi va yozuvi. */
function prize(r: Reward): { art: string; text: string; name: string } {
  if ('coins' in r) return { art: pile(coin, r.coins < 700 ? 1 : r.coins < 2000 ? 2 : 3), text: money(r.coins), name: `${money(r.coins)} ${t('tanga')}` }
  if ('gems' in r) return { art: pile(gem, r.gems < 6 ? 1 : r.gems < 9 ? 2 : 3), text: String(r.gems), name: `${r.gems} ${t('olmos')}` }
  const { slot, list, part } = partOf(r.part)
  return { art: sample(slot, part, '#8d9299'), text: t(list.name), name: `${t(list.name)}: ${slot === 'plate' ? part.name : t(part.name)}` }
}
/** Premium qatoridagi hamma tanga va olmos. */
function total(month: number): { coins: number; gems: number; parts: number } {
  const all = { coins: 0, gems: 0, parts: 0 }
  for (let l = 1; l <= PASS_LEVELS; l++) {
    const r = passReward(month, l, true)!
    if ('coins' in r) all.coins += r.coins
    else if ('gems' in r) all.gems += r.gems
    else all.parts++
  }
  return all
}

/** Premium oynasi: 50 daraja, ikki qator mukofot, missiyalar va kod bilan ochish. */
export class Premium {
  private readonly root = document.createElement('section')
  private page: Page = 'rewards'
  private codes: string[] = []
  private counts = ''
  /** Kod oynasidagi yozuv: hisob serverga saqlanganda oyna qayta chiziladi, xato va kod yo'qolmasin. */
  /** Sotuv oynasidagi mashina. */
  private car: CarKey = 'tovron'
  /** Ega nima uchun kod chiqaryapti: bo'sh — Premium, aks holda mashina. `made` — ekrandagi kodlarniki. */
  private item = ''
  private made = ''
  private typed = ''
  private wrong = ''

  constructor(parent: HTMLElement, private readonly save: Save, private readonly events: PremiumEvents) {
    this.root.className = 'sheet page pass'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', `${BRAND.name} Premium`)
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) return this.close()
      const b = (e.target as Element).closest<HTMLElement>('button')
      if (!b) return
      const { page, level, all, mint: count, word } = b.dataset
      if (b.dataset.close !== undefined) this.close()
      else if (page) { this.show(page as Page); if (word) this.root.querySelector<HTMLElement>('[name=code]')?.focus() }
      else if (level) this.press(Number(level), b.dataset.row !== 'free', b.dataset.row === 'show')
      else if (all) this.takeAll()
      else if (count) void this.mint(Number(count))
      else if (b.classList.contains('open-account')) { this.close(); this.events.account() }
      else if (b.classList.contains('copy')) void navigator.clipboard?.writeText(this.codes.join('\n')).then(() => { b.innerHTML = icon('check') + t('Nusxa olindi') }, () => {})
    })
    this.root.addEventListener('input', (e) => { const { name, value } = e.target as HTMLInputElement; if (name === 'code') this.typed = value.replace(/[^\w -]/g, ''); else this.item = value })
    this.root.addEventListener('submit', (e) => { e.preventDefault(); void this.redeem() })
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.root.hidden) this.close() })
  }

  get isOpen(): boolean { return !this.root.hidden }

  show(page: Page = 'rewards'): void {
    if (SOLO && page === 'buy') page = 'rewards'
    const first = this.root.hidden
    this.page = page
    this.root.hidden = false
    this.events.toggle(true)
    if (page === 'codes' && !this.counts) void this.mint(0)
    this.paint()
    if (page === 'rewards') this.root.querySelector(`[data-step="${Math.max(1, passLevel(this.save.data.pass))}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' })
    this.root.querySelector<HTMLElement>(first ? '.back' : `[data-page="${page}"]`)?.focus({ preventScroll: true })
  }

  /** Pulga sotiladigan mashina oynasi. */
  sell(key: CarKey): void {
    this.car = key
    this.typed = this.wrong = ''
    this.show('car')
  }

  close(): void {
    this.root.hidden = true
    this.events.toggle(false)
    this.codes = [] // kodlar ekranda qolib ketmasin
    this.counts = ''
    this.typed = this.wrong = ''
  }

  /** Bosilgan katak: tayyor bo'lsa olinadi, qism bo'lsa mashinada ko'rsatiladi. */
  private press(level: number, paid: boolean, show = false): void {
    const { save, events } = this
    if (!show && save.takePass(level, paid)) { events.sound('buy'); events.changed(); this.paint(); return }
    const reward = passReward(seasonById(save.pass().season).month, level, paid)
    if (!reward || !('part' in reward)) return
    const { slot, id } = partOf(reward.part)
    this.close()
    events.preview(slot, id)
  }

  private takeAll(): void {
    if (!this.save.takePassAll().length) return
    this.events.sound('buy')
    this.events.changed()
    this.paint()
  }

  private async redeem(): Promise<void> {
    const input = this.root.querySelector<HTMLInputElement>('input')!
    const say = (text: string, busy: boolean) => {
      this.wrong = text
      const [note, send] = [this.root.querySelector<HTMLElement>('form .wrong'), this.root.querySelector<HTMLButtonElement>('form button')]
      if (note) note.textContent = text
      if (send) send.disabled = busy
    }
    if (!input.value.trim()) return input.focus()
    say('', true)
    const got = await redeem(input.value)
    if (typeof got === 'object') {
      const key = got.car as CarKey
      this.save.collect()
      this.events.sound('buy')
      this.close()
      return this.events.car(key)
    }
    if (got === 'ok') { this.typed = ''; this.events.sound('buy'); this.events.changed(); return this.show('rewards') }
    say(got === 'code' ? t('Kod notoʻgʻri yoki ishlatilgan.') : got === 'had' && this.page === 'car' ? t('Bu mashina akkauntingizda bor.') : got === 'had' ? t('Premium allaqachon ochiq. Kodni keyingi oyga asrang.') : got === 'busy' ? t('Juda koʻp urinish. Birozdan keyin qayta urinib koʻring.') : t('Serverga ulanib boʻlmadi. Internetni tekshiring.'), false)
  }

  private async mint(count: number): Promise<void> {
    const got = await mint(count, this.item)
    if (got) { if (got.codes.length) { this.codes = got.codes; this.made = this.item } this.counts = t('Chiqarilgan: {made}, ishlatilgan: {used}', { made: got.made, used: got.used }) }
    else this.counts = t('Serverga ulanib boʻlmadi. Internetni tekshiring.')
    if (this.isOpen && this.page === 'codes') this.paint()
  }

  paint(): void {
    if (this.root.hidden) return
    const { save, page } = this
    if (page === 'car') return this.showroom()
    const pass = save.pass()
    const season = seasonById(pass.season)
    const [owned, xp, level] = [save.premium(season.id), passXp(pass), passLevel(pass)]
    const ready = save.passReady()
    const lane = this.root.querySelector('.lane')
    const at = lane?.scrollLeft ?? 0
    const { main, pair } = season.theme
    const tone = (n: number) => `#${n.toString(16).padStart(6, '0')}`
    const tab = (id: Page, name: string, count = 0) => `<button data-page="${id}" aria-pressed="${page === id}"><span>${name}</span>${count ? `<em>${count}</em>` : ''}</button>`
    const full = level >= PASS_LEVELS
    this.root.innerHTML = `${pageBar(t('Mavsum'), 'data-close')}<div style="--main:${tone(main)};--pair:${tone(pair)}">
      <button class="face photo" data-level="${PASS_LEVELS}" data-row="show" aria-label="${t('Mavsum boʻyogʻini mashinangizda koʻrish')}"><img src="${PHOTO[season.month] ?? FACE[`./assets/passes/oy${season.month}.webp`]}" alt="" draggable="false" /></button>
      <div class="poster"><div class="over">${eyebrow('Premium')}<i>${icon('clock')}${leftText(season.end - Date.now())}</i></div>
        <h1>${t(season.theme.name)}</h1>
        <div class="progress"><b>${t('{n}-daraja', { n: level })}</b><span>${full ? t('Eng yuqori daraja') : t('{n} / {all} ball', { n: xp % PASS_XP, all: PASS_XP })}</span><s aria-hidden="true"><i style="--v:${full ? 1 : (xp % PASS_XP) / PASS_XP}"></i></s></div>
        <div class="deeds">${owned ? `<p class="mine">${icon('crown')}${t('Premium ochiq')}</p>` : page === 'buy' ? '' : `<button class="get" data-page="buy"><span>${t('Premium olish')}</span>${icon('crown')}</button>${signedIn() ? `<button class="word" data-page="buy" data-word="1">${icon('key')}<span>${t('Kodni yozish')}</span></button>` : ''}`}${page === 'rewards' && ready.length ? `<button class="main" data-all="1"><span>${t('Hammasini olish')} · ${ready.length}</span>${icon('check')}</button>` : ''}</div>
      </div>
      <main><nav>${tab('rewards', t('Mukofotlar'), ready.length)}${tab('missions', t('Missiyalar'))}${owned ? '' : tab('buy', 'Premium')}${signedIn()?.owner ? tab('codes', t('Kodlar')) : ''}</nav>
      ${page === 'rewards' ? this.rewards(season, level, ready) : page === 'missions' ? this.missions(season, owned) : page === 'buy' ? this.buy(season, owned) : this.owner()}</main></div>`
    const now = this.root.querySelector('.lane')
    if (now) {
      now.scrollLeft = at
      now.addEventListener('wheel', (e) => { const w = e as WheelEvent; if (!w.deltaX) now.scrollLeft += w.deltaY }, { passive: true })
    }
  }

  private rewards(season: Season, level: number, ready: { level: number; paid: boolean }[]): string {
    const pass = this.save.data.pass
    const cell = (l: number, paid: boolean) => {
      const r = passReward(season.month, l, paid)
      if (!r) return '<span class="none" aria-hidden="true"></span>'
      const { art, text, name } = prize(r)
      const got = (paid ? pass.paid : pass.free).includes(l)
      const can = ready.some((x) => x.level === l && x.paid === paid)
      const state = got ? t('olingan') : can ? t('tayyor') : t('yopiq')
      return `<button data-level="${l}" data-row="${paid ? 'paid' : 'free'}" class="${got ? 'got' : can ? 'ready' : ''}${'part' in r ? ' part' : 'gems' in r ? ' gems' : ''}" ${!can && !('part' in r) ? 'aria-disabled="true"' : ''} aria-label="${t('{n}-daraja', { n: l })}, ${paid ? 'Premium' : t('Bepul')}: ${name}, ${state}"><span class="thing">${art}</span><span class="what">${text}</span>${got ? icon('check') : can ? '' : icon('lock')}</button>`
    }
    return `<div class="track"><p class="rows"><span>${icon('gift')}${t('Bepul')}</span><i></i><span>${icon('crown')}Premium</span></p>
      <ol class="lane" style="--at:${level}">${Array.from({ length: PASS_LEVELS }, (_, i) => i + 1).map((l) => `<li data-step="${l}" class="${l <= level ? 'past' : l === level + 1 ? 'next' : ''}${[true, false].some((p) => { const r = passReward(season.month, l, p); return r && 'part' in r }) ? ' big' : ''}">${cell(l, false)}<b><i>${l}</i></b>${cell(l, true)}</li>`).join('')}</ol></div>`
  }

  private missions(season: Season, owned: boolean): string {
    const now = Date.now()
    const list = this.save.missions(now)
    const week = weekAt(season, now)
    const row = (m: (typeof list)[number]) => {
      const { goal, unit } = missionText(m.stat)
      const text = t(goal, { n: money(m.goal) })
      return `<li class="${m.done ? 'done' : m.open ? '' : 'shut-in'}">${icon(m.open ? TASK_SIGN[m.stat] : 'crown')}<div><h3>${text}</h3><s aria-hidden="true"><i style="--v:${Math.min(1, m.now / m.goal).toFixed(3)}"></i></s></div><p>${m.done ? icon('check') : `${money(Math.floor(m.now * 10) / 10)} / ${money(m.goal)}${unit && m.stat !== 'speed' ? ` ${t(unit)}` : ''}`}</p><b>+${m.xp}</b></li>`
    }
    // Eng yangi hafta tepada; keyingisi qachon ochilishi ham aytiladi.
    const weeks = Array.from({ length: week + 1 }, (_, i) => week - i).map((w) => {
      const mine = list.filter((m) => m.week === w)
      return `<section><h2>${t('{n}-hafta', { n: w + 1 })}</h2><ul>${mine.filter((m) => !m.paid).map(row).join('')}</ul>
        <h3 class="gold">${icon('crown')}${t('Premium missiyalar')}</h3><ul>${mine.filter((m) => m.paid).map(row).join('')}</ul>${owned ? '' : `<button class="unlock" data-page="buy">${icon('crown')}${t('Premium olish')}</button>`}</section>`
    }).join('')
    const next = week + 1 < WEEKS ? `<p class="soon">${icon('calendar')}${t('Yangi missiyalar: {left}', { left: leftText(weekStart(season, week + 1) - now) })}</p>` : ''
    return `<div class="weeks"><p class="soon">${icon('road')}${t('Har 100 m yoʻl 1 ball beradi, kuniga {n} tagacha.', { n: ROAD_DAY })}</p>${next}${weeks}</div>`
  }

  private buy(season: Season, owned: boolean): string {
    if (owned) return `<p>${icon('check')}${t('Premium ochiq')}</p>`
    const { coins, gems, parts } = total(season.month)
    const looks = Array.from({ length: PASS_LEVELS }, (_, i) => i + 1).map((l) => {
      const r = passReward(season.month, l, true)!
      if (!('part' in r)) return ''
      const { art, text, name } = prize(r)
      return `<button class="part" data-level="${l}" data-row="show" aria-label="${name}. ${t('{n}-daraja', { n: l })}">${art}<span>${text}</span></button>`
    }).join('')
    return `<div class="offer"><ul>
        <li>${coin}<b>${money(coins)}</b><span>${t('tanga')}</span></li>
        <li>${gem}<b>${gems}</b><span>${t('olmos')}</span></li>
        <li>${icon('roller')}<b>${parts}</b><span>${t('mavsum qismi')}</span></li>
        <li>${icon('medal')}<b>${WEEKS * 4}</b><span>${t('missiya')}</span></li>
      </ul>
      ${this.deal(PREMIUM_PRICE, t('Premium akkauntga yoziladi: avval akkaunt oching.'), '')}<div class="gallery">${looks}</div><p class="soon">${icon('calendar')}${t('Oy oxirigacha ishlaydi. Oxirgi 7 kunda olinsa, keyingi oy ham ochiladi.')}</p></div>`
  }

  /** Sotib olish: kod Telegramda olinadi va shu yerda yoziladi. `what` — sotuvchiga yoziladigan birinchi xabar. */
  private deal(price: string | null, need: string, what: string): string {
    return `<div class="deal">${price ? `<p class="price">${price}</p>` : ''}
        ${!signedIn() ? `<p>${need}</p><div class="row"><button class="main open-account">${icon('person')}${t('Akkaunt ochish')}</button></div>` : `
        <p>${t('Kodni Telegram orqali olasiz.')}</p>
        <div class="row"><a class="main" href="https://t.me/${PREMIUM_SELLER}${what ? `?text=${encodeURIComponent(what)}` : ''}" target="_blank" rel="noopener noreferrer">${icon('send')}${t('Telegramda yozish')}</a></div>
        <form><div class="row"><input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" placeholder="${t('Kodni yozing')}" value="${this.typed}" aria-label="${t('Sotib olingan kod')}" /><button class="get">${icon('key')}${t('Ochish')}</button></div><p class="wrong" role="alert">${this.wrong}</p></form>`}</div>`
  }

  private showroom(): void {
    const car = CARS[this.car]
    const price = t('{n} soʻm', { n: money(soumOf(this.car)) })
    this.root.innerHTML = `${pageBar(t('Mashina'), 'data-close')}<div class="sale"><div class="face photo"><img src="${SALE[`./assets/sale/${this.car}.webp`]}" alt="" draggable="false" /></div>
      <div class="poster"><div class="over">${eyebrow(t(car.kind))}</div><h1>${car.name}</h1>
        <p class="facts"><span>${icon('speed')}${Math.round(car.top * 3.6)} ${t('km/soat')}</span><span>${icon('bolt')}${t('{n} ot kuchi', { n: money(car.horsepower) })}</span><span>${icon('check')}${t('Butunlay sizniki')}</span></p></div>
      <main>${this.save.owns(this.car) ? `<p class="mine">${icon('mark')}${t('Sizniki')}</p>` : this.deal(price, t('Mashina akkauntga yoziladi: avval akkaunt oching.'), t('Assalomu alaykum! {car} mashinasini olmoqchiman ({price}).', { car: car.name, price }))}</main></div>`
  }

  /** Faqat o'yin egasida: sotish uchun bir martalik kodlar. */
  private owner(): string {
    return `<div class="codes"><p>${t('Har kod bitta akkauntga bir marta ishlaydi. Toʻlov tushgach yuboring.')}</p>
      <div class="row"><select name="item" aria-label="${t('Nima uchun kod')}">${['', ...Object.keys(SOUM)].map((k) => `<option value="${k}" ${k === this.item ? 'selected' : ''}>${k ? `${CARS[k as CarKey].name}: ${t('{n} soʻm', { n: money(SOUM[k as CarKey]!) })}` : 'Premium'}</option>`).join('')}</select>${MINT_STEPS.map((n) => `<button data-mint="${n}">${icon('plus')}${t('{n} ta kod', { n })}</button>`).join('')}</div>
      ${this.codes.length ? `<h2>${this.made ? CARS[this.made as CarKey].name : 'Premium'}</h2><ul>${this.codes.map((c) => `<li>${c}</li>`).join('')}</ul><div class="row"><button class="copy">${icon('send')}${t('Nusxa olish')}</button></div><p>${t('Kodlar boshqa koʻrsatilmaydi: hozir saqlab oling.')}</p>` : ''}
      <p>${this.counts}</p></div>`
  }
}
