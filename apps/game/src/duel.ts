import { carById, CARS, dailyCourse, dailyLeft, routeById, type CarKey } from '@sr/content'
import { decodeReplay, type Replay } from '@sr/sim'
import { miniature, money, PICTURES } from './menu.ts'
import { DAILY_ID, type Save } from './save.ts'

export interface Challenge { replay: Replay; metres: number }

/** Havola yoki yalang'och kod: ikkalasi ham ochiladi. */
export function readChallenge(text: string): Challenge | null {
  const code = /arvoh=([\w-]+)/.exec(text)?.[1] ?? text.trim().split(/\s+/).sort((a, b) => b.length - a.length)[0] ?? ''
  return decodeReplay(code)
}

/** Haydash havolasi. O'yin boshqa sahifa ichida ochilgan bo'lsa, manzil unikidir: faqat kod beriladi. */
export function challengeText(code: string): string {
  return window.top === window && location.protocol.startsWith('http') ? `${location.origin}${location.pathname}#arvoh=${code}` : code
}

const left = (ms: number) => {
  const m = Math.max(1, Math.ceil(ms / 60_000))
  return m < 60 ? `${m} daqiqa` : `${Math.floor(m / 60)} soat${m % 60 ? ` ${m % 60} daqiqa` : ''}`
}

/** Kunlik trassa va do'stning arvohi oynasi. */
export class Duel {
  private readonly root = document.createElement('section')
  challenge: Challenge | null = null

  constructor(parent: HTMLElement, private readonly save: Save, private readonly events: { daily(): void; challenge(c: Challenge): void; toggle(open: boolean): void }) {
    this.root.className = 'sheet'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', 'Kunlik trassa va doʻst arvohi')
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const a = (e.target as Element).closest<HTMLElement>('[data-duel]')?.dataset.duel
      if (e.target === this.root || a === 'close') this.close()
      else if (a === 'daily') { this.close(); events.daily() }
      else if (a === 'go' && this.challenge) { const c = this.challenge; this.close(); events.challenge(c) }
      else if (a === 'refuse') { this.challenge = null; this.paint() }
    })
    this.root.addEventListener('submit', (e) => {
      e.preventDefault()
      this.accept(this.root.querySelector('input')!.value)
    })
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.root.hidden) this.close() })
  }

  /** Kodni ochadi; yaroqsiz bo'lsa sababini aytadi. */
  accept(text: string): void {
    const c = readChallenge(text)
    if (c) this.challenge = c
    this.show()
    if (!c) this.root.querySelector('.wrong')!.textContent = 'Kod ochilmadi: toʻliq nusxalanmagan yoki oʻyinning boshqa versiyasidan.'
  }

  show(): void {
    this.paint()
    this.root.hidden = false
    this.events.toggle(true)
    this.root.querySelector<HTMLButtonElement>('.main')!.focus({ preventScroll: true })
  }

  close(): void {
    this.root.hidden = true
    this.events.toggle(false)
  }

  private paint(): void {
    const card = (map: string, car: CarKey) => `<div class="card" style="background-image:url(${PICTURES[`./assets/maps/${map}.webp`]})">${miniature(car)}</div>`
    const c = this.challenge
    if (c) {
      const { replay: r, metres } = c
      const car = carById(r.car)!
      const key = (Object.keys(CARS) as CarKey[]).find((k) => CARS[k] === car)!
      this.root.innerHTML = `<div><h1>Doʻstingiz sizni chaqirdi</h1><div>${card(r.map ?? 'vodiy', key)}</div>
        <div><p>${routeById(r.map ?? 'vodiy').name}, ${money(r.length)} m. Doʻstingiz ${car.name} bilan ${money(metres)} m yurgan. Uning mashinasi yoʻlda siz bilan birga yuradi, siz garajda tanlangan mashinada haydaysiz.</p>
        <div class="row"><button class="main" data-duel="go">Bellashish</button><button data-duel="refuse">Rad etish</button></div></div></div>`
      return
    }
    const d = dailyCourse(Date.now())
    const best = this.save.best(DAILY_ID + d.day)
    this.root.innerHTML = `<div><h1>Bugungi trassa</h1><div>${card(d.map, d.car)}
      <p>${routeById(d.map).name}, ${money(d.length)} m. Bugun hammada bir xil mashina: ${CARS[d.car].name}, qismlari 5-darajada. Tanga ikki barobar.</p></div>
      <div><dl><div><dt>Bugungi natijangiz</dt><dd>${best ? `${money(best)} m` : 'hali yoʻq'}</dd></div><div><dt>Yangi trassagacha</dt><dd>${left(dailyLeft(Date.now()))}</dd></div></dl>
      <div class="row"><button class="main" data-duel="daily">Trassaga chiqish</button><button data-duel="close">Yopish</button></div>
      <form><label for="code">Doʻstingiz yuborgan havola yoki kod</label>
        <div class="row"><input id="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Shu yerga qoʻying" /><button>Ochish</button></div><p class="wrong" role="alert"></p></form></div></div>`
  }
}
