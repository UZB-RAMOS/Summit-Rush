import { PASSWORD_MAX, PASSWORD_MIN } from '@sr/net'
import { chooseLang, LANG, LANG_NAME, LANGS, t, type Lang } from '../lang/index.ts'
import { icon, PLAY } from '../symbols.ts'
import type { Entered, Why } from './accounts.ts'

const WHY: Record<Why, string> = {
  login: 'Login 3–16 belgi boʻlsin: lotin harflari, raqam yoki pastki chiziq.',
  password: 'Parol kamida 6 belgi boʻlsin.',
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

/** Bayroqlar: o'qiy olmagan odam ham o'z tilini topadi. */
const FLAGS: Record<Lang, string> = {
  uz: '<rect width="30" height="20" fill="#fff"/><rect width="30" height="6.200" fill="#1eb6e7"/><rect y="13.800" width="30" height="6.200" fill="#1eb53a"/><path d="M0 6.500h30M0 13.500h30" stroke="#ce1126" stroke-width=".7"/><circle cx="5" cy="3.100" r="2" fill="#fff"/><circle cx="5.900" cy="3.100" r="1.700" fill="#1eb6e7"/>',
  ru: '<rect width="30" height="20" fill="#fff"/><rect y="6.670" width="30" height="13.330" fill="#0039a6"/><rect y="13.330" width="30" height="6.670" fill="#d52b1e"/>',
  en: '<rect width="30" height="20" fill="#012169"/><path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0l30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.600"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6.600"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="4"/>',
}
export const langRow = (): string => `<div class="langs" role="radiogroup" aria-label="${t('Til')}">${LANGS.map((l) => `<button type="button" role="radio" aria-checked="${l === LANG}" data-lang="${l}" lang="${l}"><svg class="flag" viewBox="0 0 30 20" aria-hidden="true">${FLAGS[l]}</svg><span>${LANG_NAME[l]}</span></button>`).join('')}</div>`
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
    <p class="wrong" role="alert"></p>
    ${note ? `<p class="fine">${note}</p>` : ''}
    <button class="enter">${PLAY}<span>${go}</span></button></form>`
}

/** Ko'zcha tugmasi va yuborish: ishlayotgan paytda tugma band turadi, xato maydon ostida chiqadi. */
export function onEntry(root: HTMLElement, send: (v: { login: string; password: string; old: string; code: string }) => Promise<Entered>, done: (r: Entered) => void): void {
  root.addEventListener('click', (e) => {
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
