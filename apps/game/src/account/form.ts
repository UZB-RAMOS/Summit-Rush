import { PASSWORD_MAX, PASSWORD_MIN } from '@sr/net'
import { chooseLang, LANG, LANG_NAME, LANGS, t, type Lang } from '../lang/index.ts'
import { icon, PLAY } from '../symbols.ts'
import { loginIdea, passwordIdea } from './ideas.ts'
import type { Entered, Why } from './accounts.ts'

const WHY: Record<Why, string> = {
  login: 'Login 3–16 belgi boʻlsin: lotin harflari, raqam yoki pastki chiziq.',
  password: 'Parol kamida 6 belgi boʻlsin.',
  weak: 'Bu parolni topish oson. Boshqasini yozing yoki tavsiyani oling.',
  taken: 'Bu login band. Oʻzingizniki boʻlsa, paroli notoʻgʻri; boʻlmasa, boshqa login yozing.',
  wrong: 'Parol notoʻgʻri. Koʻzcha belgisini bosib, yozganingizni tekshiring.',
  nobody: 'Bunday login yoʻq. Yozilishini tekshiring yoki yangi akkaunt oching.',
  code: 'Kod notoʻgʻri yoki eskirgan. Narigi qurilmada yangisini oching.',
  busy: 'Juda koʻp urinildi. 15 daqiqadan keyin qayta urinib koʻring.',
  offline: 'Server javob bermadi. Internetni tekshirib, qayta urinib koʻring.',
  full: 'Brauzer xotirasi toʻlgan yoki yopiq. Maxfiy rejimdan chiqib koʻring.',
  fresh: 'Bu Google hisobiga akkaunt ochilmagan. Yangi akkaunt oching.',
  google: 'Google bilan kirib boʻlmadi. Qayta urinib koʻring.',
}
export const reason = (r: Entered): string => (r.ok ? '' : t(WHY[r.why]))

const star = (x: number, y: number, r = 1.35): string => `M${Array.from({ length: 10 }, (_, i) => { const [a, k] = [(i * Math.PI) / 5, i % 2 ? r * 0.4 : r]; return `${(x + Math.sin(a) * k).toFixed(2)} ${(y - Math.cos(a) * k).toFixed(2)}` }).join('L')}z`
/** O'zbekiston bayrog'idagi 12 yulduz: 3, 4 va 5 tadan uch qator. */
const STARS = [3, 4, 5].flatMap((n, row) => Array.from({ length: n }, (_, i) => star(34.2 - i * 3.95, 2.6 + row * 3.8))).join('')
/** Bayroqlar: o'qiy olmagan odam ham o'z tilini topadi. Uchalasi rasmiy tartib va ranglarda, 60×40 maydonda. */
const FLAGS: Record<Lang, string> = {
  uz: `<path fill="#0099b5" d="M0 0h60v13H0z"/><path fill="#fff" d="M0 13h60v14H0z"/><path fill="#1eb53a" d="M0 27h60v13H0z"/><path fill="#ce1126" d="M0 12.800h60v1.200H0zM0 26h60v1.200H0z"/><circle cx="11.600" cy="6.400" r="4.700" fill="#fff"/><circle cx="13.400" cy="6.400" r="4.700" fill="#0099b5"/><path fill="#fff" d="${STARS}"/>`,
  ru: '<path fill="#fff" d="M0 0h60v13.400H0z"/><path fill="#0039a6" d="M0 13.330h60v13.400H0z"/><path fill="#d52b1e" d="M0 26.670h60V40H0z"/>',
  // Qizil qiya chiziqlar oq chiziqning o'rtasida emas, har qanotda bir tomonga surilgan: asl bayroqda shunday.
  en: '<path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="M0 0l60 40M60 0L0 40"/><path fill="#c8102e" d="M0 0l30 20h-4.800L0 3.200zM60 40L30 20h4.800L60 36.800zM60 0L30 20v-3.200L55.200 0zM0 40l30-20v3.200L4.800 40z"/><path stroke="#fff" stroke-width="13.300" d="M30 0v40M0 20h60"/><path stroke="#c8102e" stroke-width="8" d="M30 0v40M0 20h60"/>',
}
export const langRow = (): string => `<div class="langs" role="radiogroup" aria-label="${t('Til')}">${LANGS.map((l) => `<button type="button" role="radio" aria-checked="${l === LANG}" data-lang="${l}" lang="${l}"><i class="flag" aria-hidden="true"><svg viewBox="0 0 60 40">${FLAGS[l]}</svg></i><span>${LANG_NAME[l]}</span></button>`).join('')}</div>`
export function onLang(root: HTMLElement): void {
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-lang]')
    if (b) chooseLang(b.dataset.lang!)
  })
}

export interface Fields { login?: string; fixed?: boolean; fresh?: boolean; old?: boolean; /** Parolsiz: Google orqali ochilgan akkaunt. */ only?: boolean; /** Boshqa qurilmadan olingan kod. */ code?: boolean; go: string; note?: string }
/** Login va parol maydonlari. Yozuv yonida belgisi, xato maydonning ostida chiqadi. */
export function fields({ login = '', fixed, fresh, old, only, code, go, note }: Fields): string {
  const pass = (name: string, label: string, kind: string) => `<label class="field">${icon('key')}<span class="sr">${label}</span>
      <input name="${name}" type="password" required minlength="${kind === 'new-password' ? PASSWORD_MIN : 1}" maxlength="${PASSWORD_MAX}" autocomplete="${kind}" placeholder="${label}" />
      <button type="button" data-eye aria-label="${t('Parolni koʻrsatish')}" aria-pressed="false">${icon('closed', 'shut')}${icon('eye', 'open')}</button></label>`
  return `<form class="entry" novalidate>
    ${code ? `<label class="field">${icon('phone')}<span class="sr">${t('Kod bilan kirish')}</span>
      <input name="code" required maxlength="12" autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="${t('Masalan, {code}', { code: 'K7M PQ4' })}" /></label>` : fixed ? `<input type="hidden" name="login" value="${login}" />` : `<label class="field">${icon('person')}<span class="sr">${t('Login')}</span>
      <input name="login" value="${login}" required minlength="3" maxlength="16" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next" placeholder="${t('Login')}" /></label>`}
    ${old ? pass('old', t('Hozirgi parol'), 'current-password') : ''}
    ${only || code ? '' : pass('password', t(old ? 'Yangi parol' : 'Parol'), fresh ? 'new-password' : 'current-password')}
    ${fresh && !only ? `<button type="button" class="idea" data-idea>${icon('dice')}<span>${t(fixed ? 'Kuchli parol tavsiya qilish' : 'Kuchli login va parol tavsiya qilish')}</span></button><p class="keep" hidden>${icon('photo')}${t('Yozib oling yoki rasmga tushiring.')}</p>` : ''}
    <p class="wrong" role="alert"></p>
    ${note ? `<p class="fine">${note}</p>` : ''}
    <button class="enter">${PLAY}<span>${go}</span></button></form>`
}

/** Ko'zcha tugmasi va yuborish: ishlayotgan paytda tugma band turadi, xato maydon ostida chiqadi. */
export function onEntry(root: HTMLElement, send: (v: { login: string; password: string; old: string; code: string }) => Promise<Entered>, done: (r: Entered) => void): void {
  root.addEventListener('click', (e) => {
    const idea = (e.target as Element).closest('[data-idea]')
    if (idea) {
      const form = idea.closest('form')!
      const login = form.querySelector<HTMLInputElement>('input[name=login]:not([type=hidden])')
      // Odam o'zi yozgan loginga tegilmaydi, band chiqqaniga esa yangisi beriladi.
      if (login && (!login.value.trim() || login.dataset.offered === login.value || form.querySelector('.wrong')!.textContent)) login.value = login.dataset.offered = loginIdea()
      const password = form.querySelector<HTMLInputElement>('input[name=password]')!
      password.value = passwordIdea()
      password.type = 'text'
      password.parentElement!.querySelector('[data-eye]')!.setAttribute('aria-pressed', 'true')
      form.querySelector('.wrong')!.textContent = ''
      form.querySelector<HTMLElement>('.keep')!.hidden = false
      return
    }
    const eye = (e.target as Element).closest<HTMLElement>('[data-eye]')
    if (!eye) return
    e.preventDefault()
    const input = eye.parentElement!.querySelector('input')!
    const open = input.type === 'password'
    input.type = open ? 'text' : 'password'
    eye.setAttribute('aria-pressed', String(open))
  })
  root.addEventListener('submit', (e) => {
    const form = e.target as HTMLFormElement
    if (!form.matches('.entry')) return
    e.preventDefault()
    if (form.classList.contains('busy')) return
    const get = (name: string) => form.querySelector<HTMLInputElement>(`[name=${name}]`)?.value ?? ''
    form.classList.add('busy')
    const wrong = form.querySelector('.wrong')!
    wrong.textContent = ''
    // Bepul server uxlab qolgan bo'lsa, uyg'onguncha odam nima bo'layotganini bilib turadi.
    const slow = setTimeout(() => { wrong.classList.add('wait'); wrong.textContent = t('Server uygʻonmoqda, bir daqiqagacha kuting.') }, 5000)
    void send({ login: get('login').trim(), password: get('password'), old: get('old'), code: get('code') }).then((r) => {
      clearTimeout(slow)
      wrong.textContent = ''
      wrong.classList.remove('wait')
      form.classList.remove('busy')
      if (r.ok) return done(r)
      wrong.textContent = reason(r)
      const at = form.querySelector<HTMLInputElement>(r.why === 'code' ? 'input[name=code]' : r.why === 'login' || r.why === 'taken' || r.why === 'nobody' ? 'input[name=login]' : 'input[name=password]')
      if (at?.type !== 'hidden') at?.focus()
    })
  })
}
