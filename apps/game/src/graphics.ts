import { t } from './lang/index.ts'
import { chipName, gauge, gaugeDesk } from './power.ts'
import { store } from './store.ts'
import { icon } from './symbols.ts'
import type { Quality } from './view.ts'

/** O'yinning o'zidan olingan suratlar (npm run levels). */
const FILES = import.meta.glob<string>('./assets/levels/*.webp', { eager: true, import: 'default', query: '?url' })
const touch = matchMedia('(pointer: coarse)').matches

/** Shu qurilmaga mos daraja. */
export function fitFor(gpu: string): Quality {
  const { deviceMemory: memory, hardwareConcurrency: cores } = navigator as Navigator & { deviceMemory?: number }
  return touch ? gauge({ gpu, memory, cores }) : gaugeDesk(gpu, memory)
}
function detect(): Quality {
  const gl = document.createElement('canvas').getContext('webgl2')
  const fit = gl ? fitFor(chipName(gl)) : 'low'
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return fit
}

/** Har daraja: chiziqchalar soni — og'irligi, nimasi borligi va qaysi qurilmaga mosligi. */
const levels = (): { id: Quality; name: string; look: string; fits: string }[] => [
  { id: 'low', name: t('Yengil'), look: t('Sodda chizilgan dunyo, soya va oʻtsiz.'), fits: touch ? t('Arzon va eski telefonlar, 3 GB gacha xotira') : t('Eski va videokartasiz kompyuterlar') },
  { id: 'medium', name: t('Oʻrtacha'), look: t('Haqiqiy daraxt va togʻlar, soyalar.'), fits: touch ? t('Oʻrta telefonlar, 4–6 GB xotira') : t('Oddiy noutbuklar (Intel, AMD ichki videokarta)') },
  { id: 'high', name: t('Qiyin'), look: t('Qalin oʻt, yoʻldagi aks, quyosh nuri. Juda ogʻir.'), fits: touch ? t('Kuchli telefonlar, 8 GB dan koʻp xotira') : t('Alohida videokartali kompyuterlar (RTX, GTX, RX)') },
]

/** Akkaunt ochilganda va akkauntga kirilganda: qurilma kuchiga mos grafika tanlanadi. Keyin sozlashda almashtirsa bo'ladi. */
export function chooseGraphics(): Promise<void> {
  const fit = detect()
  const now = store.get('quality')
  const at = now === 'low' || now === 'medium' || now === 'high' ? now : fit
  const root = document.createElement('section')
  root.id = 'graphics'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-labelledby', 'graphics-title')
  root.innerHTML = `<div><h1 id="graphics-title">${t('Grafikani tanlang')}</h1>
    <div class="levels">${levels().map(({ id, name, look, fits }, i) => `<button type="button" data-level="${id}" class="${id === fit ? 'best' : ''}">
      <img src="${FILES[`./assets/levels/${id}.webp`]}" alt="" width="560" height="252">
      <i class="bars" aria-hidden="true">${[0, 1, 2].map((n) => `<s class="${n <= i ? 'on' : ''}"></s>`).join('')}</i>
      <b>${name}</b><span>${look}</span><small>${icon(touch ? 'phone' : 'engine')}${fits}</small>${id === fit ? `<em>${icon('check')}${t('Qurilmangizga mos')}</em>` : ''}</button>`).join('')}</div>
    <p>${t('Keyin sozlashda almashtirsa boʻladi.')}</p></div>`
  document.body.append(root)
  root.querySelector<HTMLElement>(`[data-level="${at}"]`)!.focus({ preventScroll: true })
  return new Promise((done) => root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-level]')
    if (!b) return
    store.set('quality', b.dataset.level!)
    root.remove()
    done()
  }))
}
