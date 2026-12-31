import { t } from '../lang/index.ts'
import { apiPlace, IN_APP, noServer, publicPlace } from '../place.ts'
import { icon, type Sign } from '../symbols.ts'
import { changePassword, create, deviceCode, enter, enterByCode, erase, known, leave, ranked, relogin, resume, signedIn, summary, type Entered } from './accounts.ts'
import { chooseGraphics } from '../graphics.ts'
import { fields, langRow, onEntry, onLang } from './form.ts'
import { eyebrow } from '../logo.ts'
import { coin, gem, money, PICTURES } from '../menu.ts'
import { card } from './gate.ts'
import { goGoogle, googleButton, googleId, googleReady } from './google.ts'
import { qrSvg } from './qr.ts'
import type { Sync, SyncState } from './sync.ts'

const STATE: Record<SyncState, [string, Sign]> = {
  saved: ['Serverda saqlangan', 'cloud'], saving: ['Saqlanmoqda…', 'up'], waiting: ['Shu qurilmada saqlangan, internet kelgach serverga ham yuboriladi', 'phone'],
  local: ['Shu qurilmada saqlangan, internet kelgach serverga ham yuboriladi', 'phone'], taken: ['Serverda shu login bilan akkaunt bor. Parolini yozsangiz, bu yerdagi yutuq ham unga qoʻshiladi.', 'key'], stranger: ['Server bu qurilmani tanimadi. Parolni qayta kiriting.', 'key'],
}
const SHUT = (): string => `<button class="shut" data-acc="close" aria-label="${t('Yopish')}">${icon('cross')}</button>`
type Page = 'home' | 'new' | 'in' | 'pass' | 'erase' | 'again' | 'rename' | 'link' | 'code'

/** Akkaunt oynasi: kim o'ynayapti, almashtirish, parol, chiqish va til. */
export class AccountSheet {
  private readonly root = document.createElement('section')
  private page: Page = 'home'
  private painted = ''

  constructor(parent: HTMLElement, private readonly sync: () => Sync | null, private readonly toggle: (open: boolean) => void, private readonly forget: () => void, private readonly level: () => number, private readonly gems: () => number) {
    this.root.className = 'sheet drawer account'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-modal', 'true')
    this.root.setAttribute('aria-label', t('Akkaunt'))
    parent.append(this.root)
    onLang(this.root)
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) return this.close()
      if ((e.target as Element).closest('[data-google]')) return void this.link()
      const b = (e.target as Element).closest<HTMLElement>('[data-acc]')
      const a = b?.dataset.acc
      if (!a) return
      if (a === 'close') this.close()
      else if (a === 'out') void this.out()
      else if (a === 'link') void this.share()
      else if (a === 'pick') { if (resume(b!.dataset.id!)) location.reload(); else this.open('in', b!.dataset.login) }
      else this.open(a as Page)
    })
    onEntry(this.root, ({ login, password, old, code }) => (this.page === 'code' ? enterByCode(code) : this.send(login, password, old)), () => (this.page === 'pass' ? this.open('home') : ['new', 'in', 'code'].includes(this.page) ? void chooseGraphics().then(() => location.reload()) : location.reload()))
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.root.hidden) this.close() })
  }

  private async send(login: string, password: string, old: string): Promise<Entered> {
    const me = signedIn()
    if (this.page === 'new') return create(login, password)
    if (this.page === 'pass') return changePassword(me!.id, old, password)
    if (this.page === 'rename') return relogin(me!.id, login, password)
    if (this.page === 'erase') {
      const r = await erase(me!.id, password)
      if (r.ok) this.forget() // do'stlar bo'limidagi yozuv ham serverda qolmaydi
      return r
    }
    const r = await enter(login, password)
    // Paroli shu yerda to'g'ri, serverda esa boshqa: login endi boshqa odamniki.
    return r.ok && me && known(me.id)?.state === 'taken' && signedIn()?.id === me.id ? { ok: false, why: 'taken' } : r
  }

  /** Sahifadan chiqib ketishdan oldin oxirgi yutuq serverga yuboriladi. */
  private readonly push = () => Promise.race([this.sync()?.push(), new Promise((ok) => setTimeout(ok, 3000))])
  private async link(): Promise<void> {
    await this.push()
    goGoogle(signedIn()?.id)
  }
  private async out(): Promise<void> {
    const me = signedIn()
    if (!me) return
    await this.push()
    leave(me.id)
    location.reload()
  }

  /** Boshqa qurilmada ochish: QR rasm va kod. Rasm ichida bir martalik havola turadi. */
  private async share(): Promise<void> {
    const me = signedIn()!
    this.open('link')
    await this.push() // telefon eng oxirgi yutuqni oladi
    const got = await deviceCode(me.id)
    if (this.page !== 'link') return
    const place = got?.lan ?? publicPlace()
    const box = this.root.querySelector('.link')!
    if (!got) { box.innerHTML = `<p class="wrong" role="alert">${t('Server javob bermadi. Internetni tekshirib, qayta urinib koʻring.')}</p>`; return }
    box.innerHTML = `${place ? qrSvg(`${place}#kirish=${got.code}`, t('QR kod')) : ''}<div>${place ? `<p>${t('Telefon kamerasini rasmga tuting va chiqqan havolani oching: akkaunt parolsiz ochiladi.')}</p>` : ''}
      <p>${t('Yoki u yerda “Kod bilan kirish”ni bosib, shuni yozing:')}</p><b class="big" aria-label="${[...got.code].join(' ')}">${got.code.slice(0, 3)} ${got.code.slice(3)}</b>
      <p class="fine">${t('Kod bir marta va {n} daqiqa ishlaydi. Uni boshqalarga bermang.', { n: Math.round(got.ms / 60_000) })}</p></div>`
  }

  /** `page` — oyna shu bo'limida ochiladi. */
  show(page: 'home' | 'again' = 'home'): void {
    this.root.hidden = false
    this.toggle(true)
    this.open(page)
    void googleId().then(() => this.paint())
  }

  close(): void {
    if (this.root.hidden) return
    this.root.hidden = true
    this.toggle(false)
  }

  /** Saqlash holati o'zgardi: yozilayotgan maydonlarga tegilmaydi. */
  paint(): void {
    if (this.root.hidden || this.page !== 'home') return
    const html = this.home()
    if (html === this.painted) return
    this.painted = html
    this.root.innerHTML = html
  }

  private open(page: Page, login = ''): void {
    this.page = page
    this.painted = ''
    if (page === 'home') { this.paint(); this.root.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }); return }
    const me = signedIn()
    const back = `<div class="row"><button data-acc="home">${icon('back')}${t('Orqaga')}</button></div>`
    const box = (title: string, body: string) => `<div>${SHUT()}${eyebrow(t('Haydovchi profili'))}<h1>${title}</h1>${body}${back}</div>`
    this.root.innerHTML = page === 'link' ? box(t('Boshqa qurilmada ochish'), `<div class="link"><p>${t('Yuklanmoqda…')}</p></div>`)
      : page === 'code' ? box(t('Kod bilan kirish'), fields({ code: true, go: t('Kirish va oʻynash'), note: t('Akkaunt ochiq turgan qurilmada “Akkaunt” → “Boshqa qurilmada ochish” tugmasini bosing.') }))
      : page === 'again' ? box(t('Kirish'), `<p>${t(STATE[me!.state === 'taken' ? 'taken' : 'stranger'][0])}</p>${fields({ login: me!.login, fixed: true, go: t('Kirish va oʻynash') })}${me!.state === 'taken' ? `<div class="row"><button data-acc="rename">${icon('person')}${t('Yangi login')}</button></div>` : ''}`)
      : page === 'new' ? box(t('Yangi akkaunt'), fields({ fresh: true, go: t('Ochish va oʻynash'), note: t('Parolni eslab qoling: uni tiklab boʻlmaydi. Login takrorlanmaydi, uni doʻstlaringiz koʻradi.') }))
      : page === 'pass' ? box(t(me!.bare ? 'Parol qoʻyish' : 'Parolni almashtirish'), fields({ login: me!.login, fixed: true, fresh: true, old: !me!.bare, go: t(me!.bare ? 'Saqlash' : 'Almashtirish'), note: t(me!.bare ? 'Parolni eslab qoling: uni tiklab boʻlmaydi.' : 'Boshqa qurilmalarda yangi parol bilan qaytadan kiriladi.') }))
      : page === 'rename' ? box(t('Yangi login'), fields({ fresh: true, go: t('Saqlash') }))
      : page === 'erase' ? box(t('Akkauntni oʻchirish'), `<p>${t('{name}: tanga, mashinalar va rekordlar butunlay oʻchadi. Qaytarib boʻlmaydi.', { name: `<b>${me!.login}</b>` })}</p>${fields({ login: me!.login, fixed: true, only: me!.bare, go: t('Oʻchirish') })}`)
      : box(t('Kirish'), `${fields({ login, go: t('Kirish va oʻynash') })}<div class="row"><button data-acc="code">${icon('phone')}${t('Kod bilan kirish')}</button></div>`)
    this.root.querySelector<HTMLElement>(page === 'link' ? '[data-acc=home]' : page === 'code' ? '[name=code]' : page === 'erase' && me!.bare ? '[data-acc=home]' : login || page === 'again' || page === 'erase' || (page === 'pass' && me!.bare) ? '[name=password]' : page === 'pass' ? '[name=old]' : '[name=login]')!.focus()
  }

  private home(): string {
    const me = signedIn()
    const others = ranked().filter((a) => a.id !== me?.id).slice(0, 6)
    const now = summary(me?.id ?? '')
    const state = this.sync()?.state ?? 'local'
    const act = (id: Page | 'out', sign: Sign, name: string) => `<button data-acc="${id}">${icon(sign)}<span>${name}</span>${icon('chevron', 'next')}</button>`
    // Server yo'q joyda (boshqa sahifa ichida) login va parol so'ralmaydi.
    const closed = !me && !IN_APP && !apiPlace()
    const lost = state === 'stranger' && !!me
    const said = closed ? `<p>${noServer(t('Akkaunt'))}</p>` : me ? `<p class="kept ${state}">${icon(STATE[state][1])}<span>${t(lost && me.bare ? 'Server bu qurilmani tanimadi. Google bilan qayta kiring.' : STATE[state][0])}</span></p>${me.google && !lost ? `<p class="kept saved">${icon('check')}<span>${t('Google ulangan')}</span></p>` : ''}` : `<p>${t('Akkaunt ochsangiz, tanga va mashinalaringiz boshqa telefon yoki kompyuterda ham chiqadi.')}</p>`
    return `<div>${SHUT()}${eyebrow(t('Haydovchi profili'))}<h1>${me ? me.login : t('Akkauntsiz')}</h1>
      <div class="me"><img src="${PICTURES[`./assets/cards/${now.car}.webp`]}" alt="" draggable="false" /><small>${t('{n}-daraja', { n: this.level() })}</small><b>${t('Mashinalar: {n}', { n: now.cars })}</b><span>${coin}${money(now.coins)}${gem}${money(this.gems())}</span></div>${said}
      ${state === 'taken' && me ? `<div class="row">${act('again', 'key', t('Parolni yozish'))}${act('rename', 'person', t('Yangi login'))}</div>` : lost && !me.bare ? `<div class="row">${act('again', 'key', t('Kirish'))}</div>` : ''}
      ${googleReady() && !closed && (lost || (state !== 'taken' && !me?.google)) ? googleButton(me && !lost ? t('Google’ga ulash') : undefined) : ''}
      ${others.length ? `<h2>${t('Shu qurilmadagi akkauntlar')}</h2><div class="faces">${others.map((a) => card(a, `data-acc="pick" data-id="${a.id}" data-login="${a.login}"`)).join('')}</div>` : ''}
      ${me && !closed && (state === 'saved' || state === 'saving' || state === 'waiting') ? `<div class="acts">${act('link', 'phone', t('Boshqa qurilmada ochish'))}</div>` : ''}
      <div class="acts">${me ? act('pass', 'key', t(me.bare ? 'Parol qoʻyish' : 'Parolni almashtirish')) : ''}${closed ? '' : act('in', 'enter', t('Boshqasiga kirish'))}${closed ? '' : act('new', 'person', t('Yangi akkaunt'))}${me ? act('out', 'out', t('Chiqish')) : ''}</div>
      <h2>${t('Til')}</h2>${langRow()}
      ${me ? `<button class="erase" data-acc="erase">${icon('trash')}${t('Akkauntni oʻchirish')}</button>` : ''}</div>`
  }
}
