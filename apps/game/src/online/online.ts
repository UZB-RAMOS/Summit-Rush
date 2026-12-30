import { type CarKey } from '@sr/content'
import { cleanCode, cleanFriendCode, FRIEND_CODE_LENGTH, isName, makeName, type BoardRow, type ClientMessage, type Name, type Pals, type Refusal, type Ride, type RoomView, type ServerMessage, type WordName } from '@sr/net'
import { IN_APP, publicPlace } from '../place.ts'
import { t } from '../lang/index.ts'
import { nameText } from '../lang/names.ts'
import { store } from '../store.ts'
import { Link, type LinkState } from './link.ts'
import { NetRace } from './race.ts'

/** Shu qurilma uchun tasodifiy kalit; odam haqida hech narsa bildirmaydi. */
const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
const pick = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n

/** Nima uchun ulanib turibmiz. Hech biri kerak bo'lmasa, ulanish yopiladi: o'yin fonda tarmoqda turmaydi. */
type Need = 'lobby' | 'board' | 'submit' | 'friends'
export interface BoardView { day: number; total: number; rows: BoardRow[]; mine: BoardRow | null }

type About = Omit<Extract<ClientMessage, { t: 'about' }>, 't'>
const PAL_WHY: Partial<Record<Refusal, string>> = {
  'no-pal': 'Bunday kodli oʻyinchi topilmadi. Kodni tekshiring: doʻstingiz oʻz boʻlimini yoqqan boʻlishi kerak.',
  self: 'Bu sizning kodingiz. Doʻstingiznikini yozing.',
  many: 'Roʻyxat toʻlgan: avval kimnidir chiqaring yoki eski soʻrovni qaytarib oling.',
  busy: 'Juda tez-tez soʻralyapti, birozdan keyin urinib koʻring.',
  away: 'Doʻstingiz hozirgina oʻyindan chiqdi.',
}

export interface OnlineEvents {
  /** Garajda tanlangan mashina: poygada har kim o'zinikida yuradi. */
  ride(): Ride
  /** Xonaning o'zida boshqa mashina tanlandi. */
  choose(car: CarKey): void
  /** Akkaunt logini; akkauntsiz — bo'sh. */
  login(): string
  /** Login shu odamniki ekanini isbotlaydigan belgi. */
  ticket(): Promise<string | null>
  /** Do'stlarga ko'rinadigan holat: mashina, rekordlar, yakka yurishda ekani. */
  about(): About
  /** Do'stlardan kelgan sovg'a olindi. */
  gifts(count: number): void
  /** Do'st o'z xonasiga chaqiryapti. */
  called(name: string, room: string): void
  /** Poyga boshlanyapti: yo'l qurilib, o'yinchi startga olib chiqiladi. */
  enter(race: NetRace): void
  /** Jadval yoki aloqa holati o'zgardi. */
  race(): void
  /** Kimdir raketa otdi. */
  web(from: number, to: number): void
}

/** Server bilan butun muloqot: xona, poyga va kunlik reyting. Oynalar shu yerdagi holatni chizadi. */
export class Online {
  readonly link: Link
  room: RoomView | null = null
  /** Tez poyga yoki xona boshlanish vaqti (performance.now bo'yicha), ms. */
  startsAt: number | null = null
  race: NetRace | null = null
  count = 0
  /** Shu kompyuterning uy tarmog'idagi manzili. */
  lan = ''
  /** Server turgan shahar va davlat. O'z kompyuterida ishlaganda bo'sh. */
  place = ''
  refusal: Refusal | null = null
  readonly said = new Map<number, { n: number; until: number }>()
  board: BoardView | null = null
  /** Do'stlar bo'limi; null — hali kelmagan yoki yoqilmagan. */
  pals: Pals | null = null
  /** Do'stlar bo'limi yoqilgan: o'yin ochiq turganda server bilan aloqa saqlanadi. */
  friendly = store.get('me') !== null && store.get('me') !== ''
  palNote = ''
  /** Yaqinda chaqirilgan do'stlar: kod va shu yozuv ko'rinib turadigan vaqt. */
  readonly calledTo = new Map<string, number>()
  /** Tayyor ism: notanishlar shuni ko'radi. */
  name: WordName
  onchange: () => void = () => {}
  private readonly needs = new Set<Need>()
  private joining = ''
  private asking = ''
  private told = ''
  private day = 0
  private submitting: { day: number; code: string; done(text: string): void; timer: number } | null = null
  private ghostAsk: { place: number; done(g: { name: Name; code: string } | null): void } | null = null

  constructor(private readonly events: OnlineEvents) {
    let saved: unknown
    try { saved = JSON.parse(store.get('name') ?? 'null') } catch { /* buzilgan yozuv: yangi ism */ }
    this.name = isName(saved) ? saved : makeName(pick)
    if (this.name !== saved) this.keep()
    this.link = new Link(() => this.name, {
      message: (m) => this.read(m),
      frames: (list) => this.race?.frames(list),
      state: (s) => this.changed(s),
    })
  }

  private keep(): void {
    store.set('name', JSON.stringify(this.name))
  }

  rename(): void {
    this.name = makeName(pick)
    this.keep()
    this.link.send({ t: 'name', name: this.name })
    this.onchange()
  }

  need(why: Need): void {
    this.needs.add(why)
    this.refusal = null
    this.link.open()
  }

  drop(why: Need): void {
    if (this.needs.delete(why) && !this.needs.size) this.link.close()
  }

  quick(): void { this.link.send({ t: 'quick' }) }
  open(): void { this.link.send({ t: 'open' }) }
  start(): void { this.link.send({ t: 'start' }) }
  fire(to: number): void { this.link.send({ t: 'fire', to }) }
  say(n: number): void { this.link.send({ t: 'say', n }) }
  setup(map: RoomView['map'], bots: boolean): void { this.link.send({ t: 'setup', map, bots }) }
  ride(car: CarKey): void {
    this.events.choose(car)
    this.link.send({ t: 'ride', ride: this.events.ride() })
  }

  /** Xonaga kod bilan kirish; hali ulanmagan bo'lsa, ulangach kiradi. */
  join(code: string): void {
    this.joining = cleanCode(code)
    this.refusal = null
    if (this.joining && this.link.send({ t: 'join', code: this.joining })) this.joining = ''
  }

  /** Xonadan va poygadan chiqish. */
  leave(): void {
    if (this.room) this.link.send({ t: 'leave' })
    this.room = this.race = this.startsAt = null
    this.said.clear()
  }

  /** Men xona egasimi (tez poygada — yolg'iz kutyapmanmi): poygani men boshlay olaman. */
  get mayStart(): boolean {
    const { room } = this
    if (!room || room.racing) return false
    return room.open ? room.members.length === 1 : room.members[0]?.id === this.link.id && (room.members.length > 1 || room.bots)
  }

  /** O'z yurishimiz tugadi: yozuv yuboriladi. Aloqa uzilgan bo'lsa, tiklangach qayta yuboriladi. */
  done(code: string): void {
    if (!this.race) return
    this.race.code = code
    this.link.send({ t: 'done', code })
  }

  /** O'yin turgan manzil. Shu kompyuterdan ochilgan bo'lsa, "localhost" boshqalarga ishlamaydi: uy tarmog'idagisi beriladi. */
  get base(): string {
    return /^(localhost|127\.|\[::1\])/.test(location.host) && !IN_APP && this.lan ? this.lan : publicPlace() ?? ''
  }

  /** Do'stlar bo'limini yoqadi: shu qurilma uchun tasodifiy kalit yaratiladi. */
  enableFriends(): void {
    if (!this.friendly) store.set('me', newKey())
    this.friendly = true
    this.need('friends')
    this.greet()
  }

  /** Akkaunt logini bilan ko'rinish: belgi olingach serverga beriladi. */
  private async sign(): Promise<void> {
    if (!this.login) return
    const { id } = this.link
    const ticket = await this.events.ticket()
    if (ticket && this.link.id === id) this.link.send({ t: 'sign', ticket })
  }

  private greet(): void {
    const key = this.friendly && store.get('me')
    if (!key || !this.link.send({ t: 'me', key })) return
    this.told = ''
    this.tell()
    if (this.asking) this.ask(this.asking)
  }

  /** Holat o'zgargan bo'lsa, do'stlarga bildiriladi. */
  tell(): void {
    if (!this.friendly) return
    const about = this.events.about()
    const text = JSON.stringify(about)
    if (text !== this.told && this.link.send({ t: 'about', ...about })) this.told = text
  }

  ask(code: string | number): void {
    this.palNote = ''
    if (typeof code === 'number') { this.link.send({ t: 'ask', id: code }); return }
    this.asking = cleanFriendCode(code)
    if (this.asking.length !== FRIEND_CODE_LENGTH) {
      this.asking = ''
      this.palNote = t('Kod {n} belgidan iborat, masalan K7M PQ4.', { n: FRIEND_CODE_LENGTH })
      return this.onchange()
    }
    if (this.asking && this.link.send({ t: 'ask', code: this.asking })) this.asking = ''
  }
  answer(code: string, yes: boolean): void { this.link.send({ t: 'answer', code, yes }) }
  part(code: string): void { this.link.send({ t: 'unfriend', code }) }
  gift(code: string): void { this.link.send({ t: 'gift', code }) }
  takeGifts(): void { this.link.send({ t: 'gifts' }) }
  invite(code: string): void { this.link.send({ t: 'invite', code }) }
  follow(code: string): void { this.refusal = null; this.link.send({ t: 'follow', code }) }

  /** Bo'lim o'chiriladi: serverdagi yozuv ham, qurilmadagi kalit ham. */
  forget(): void {
    if (!this.link.send({ t: 'forget' })) { this.palNote = t('Server bilan aloqa yoʻq, hali oʻchirilmadi. Ulangach qayta urinib koʻring.'); return this.onchange() }
    store.set('me', '')
    this.friendly = false
    this.pals = null
    this.drop('friends')
  }

  watch(day: number): void {
    this.day = day
    this.need('board')
    this.askBoard()
  }

  private askBoard(): void {
    const who = store.get('who')
    if (this.needs.has('board')) this.link.send({ t: 'board', day: this.day, ...(who ? { who } : {}) })
  }

  ghost(place: number): Promise<{ name: Name; code: string } | null> {
    return new Promise((done) => {
      this.ghostAsk = { place, done }
      if (!this.link.send({ t: 'ghost', day: this.day, place })) { this.ghostAsk = null; done(null) }
    })
  }

  /** Kunlik natijani umumiy reytingga yuboradi; natija oynasi uchun bitta jumla qaytaradi. */
  submit(day: number, code: string): Promise<string> {
    return new Promise((done) => {
      const end = (text: string) => {
        if (this.submitting?.done !== end) return
        clearTimeout(this.submitting.timer)
        this.submitting = null
        this.drop('submit')
        done(text)
      }
      this.submitting?.done('')
      this.submitting = { day, code, done: end, timer: window.setTimeout(() => end(t('Reytingga yuborilmadi: server javob bermadi.')), 20_000) }
      this.need('submit')
      if (this.link.state === 'open') this.sendRun()
    })
  }

  private sendRun(): void {
    const s = this.submitting
    if (!s) return
    let who = store.get('who')
    if (!who) {
      who = newKey() // faqat shu qurilmaning natijasini yangilash uchun
      store.set('who', who)
    }
    this.link.send({ t: 'submit', day: s.day, who, code: s.code })
  }

  private changed(s: LinkState): void {
    if (s === 'off' || s === 'none' || s === 'idle') {
      this.room = this.startsAt = null
      if (this.race && !this.race.final) { this.race.dead = true; this.events.race() }
      this.submitting?.done(t('Reytingga yuborilmadi: server javob bermadi.'))
      this.ghostAsk?.done(null)
      this.ghostAsk = null
    }
    if (s === 'lost' && this.race) this.events.race()
    // Server uzoq javob bermasa ham do'stlar ro'yxati keyinroq o'zi tiklanadi.
    if (s === 'off' && this.needs.has('friends')) setTimeout(() => { if (this.link.state === 'off' && this.needs.has('friends')) this.link.open() }, 60_000)
    this.onchange()
  }

  private read(m: ServerMessage): void {
    switch (m.t) {
      case 'welcome':
        this.count = m.online
        this.lan = m.lan ?? ''
        this.place = m.place ?? ''
        this.link.send({ t: 'ride', ride: this.events.ride() })
        // Server qayta yoqilgan bo'lsa, bizni tanimaydi: eski poyga endi yo'q.
        if (this.race && !this.race.final && this.race.me.id !== m.id) { this.race.dead = true; this.room = null; this.events.race() }
        this.greet()
        void this.sign()
        if (this.joining) this.join(this.joining)
        this.askBoard()
        this.sendRun()
        break
      case 'named': this.name = m.name; this.keep(); break
      case 'pong': if (this.count === m.online) return; this.count = m.online; break
      case 'room':
        this.room = m.room
        this.startsAt = m.room.startsIn === null ? null : performance.now() + m.room.startsIn
        if (this.race) this.events.race()
        break
      case 'left':
        this.room = this.startsAt = null
        if (this.race && !this.race.final) { this.race.dead = true; this.events.race() }
        break
      case 'go':
        if (!m.cars.some((c) => c.id === this.link.id)) return
        this.race = new NetRace(m, this.link.id, () => this.link.now())
        this.events.enter(this.race)
        break
      case 'table':
        if (!this.race) return
        this.race.table(m.rows, m.final)
        // Yozuv uzilish paytida yo'qolgan bo'lsa, qayta yuboriladi.
        if (this.race.code && this.race.mine?.result === 'racing' && !m.final) this.link.send({ t: 'done', code: this.race.code })
        this.events.race()
        break
      case 'web': this.race?.web(m); this.events.web(m.from, m.to); return
      case 'said': this.said.set(m.id, { n: m.n, until: performance.now() + 3500 }); setTimeout(() => this.onchange(), 3600); break
      case 'board':
        this.board = { day: m.day, total: m.total, rows: m.rows, mine: m.mine }
        if (this.submitting?.day === m.day && m.mine) this.submitting.done(t('Umumiy reytingda {n}-oʻrin, jami {all} kishi.', { n: m.mine.place, all: m.total }))
        break
      case 'ghost': this.ghostAsk?.done({ name: m.name, code: m.code }); this.ghostAsk = null; break
      case 'pals': this.pals = m.pals; break
      case 'asked':
        this.palNote = t(m.friend ? '{name} endi doʻstingiz.' : 'Soʻrov yuborildi: {name}. Qabul qilsa, roʻyxatda koʻrinadi.', { name: nameText(m.name) })
        break
      case 'invitation': {
        this.calledTo.set(m.code, performance.now() + 8000)
        setTimeout(() => { this.calledTo.delete(m.code); this.onchange() }, 8000)
        break
      }
      case 'invited': this.events.called(nameText(m.name), m.room); break
      case 'got': this.events.gifts(m.count); break
      case 'no':
        if (PAL_WHY[m.why] && !(m.why === 'busy' && this.submitting)) this.palNote = t(PAL_WHY[m.why]!)
        else if (m.why === 'no-ghost') { this.ghostAsk?.done(null); this.ghostAsk = null }
        else if (['bad-run', 'late', 'busy'].includes(m.why)) this.submitting?.done(t(m.why === 'late' ? 'Reytingga yuborilmadi: bu trassaning kuni tugagan.' : m.why === 'busy' ? 'Reyting hozir band, natija yuborilmadi.' : 'Reyting bu yurishni qabul qilmadi.'))
        else this.refusal = m.why
    }
    this.onchange()
  }

  get login(): string {
    return this.events.login()
  }

  /** Do'stlarga ko'rinadigan nomim. */
  get title(): string {
    return this.login || this.alias
  }

  /** Notanishlarga ko'rinadigan nomim. */
  get alias(): string {
    return nameText(this.name)
  }
}
