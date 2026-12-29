import { t } from './lang/index.ts'
import { CAN_LOAD, download, installed, offerInstall, offlineSize, offlineState, onOffline, type Offline } from './offline.ts'
import { icon } from './symbols.ts'

const words = (s: Offline): string => s.step === 'loading' ? `${Math.floor(s.part * 100)}%`
  : t(s.step === 'ready' ? 'Yuklab olingan' : s.step === 'failed' ? 'Uzildi, davom etish' : s.step === 'full' ? 'Xotirada joy yetmadi' : 'Oʻyinni yuklab olish')
const line = (s: Offline): string => `${icon(s.step === 'ready' ? 'check' : 'load')}<span>${words(s)}</span>${s.step === 'none' && offlineSize() ? `<small>${offlineSize()} MB</small>` : ''}`

export const loadButton = (kind: string): string => CAN_LOAD ? `<button type="button" class="${kind} load-all" data-load>${line(offlineState())}</button>` : ''
/** Tugma o'zi yangilanadi: foiz, tayyor, uzildi. `say` — tayyor bo'lgandagi maslahat. */
export function onLoadButton(root: HTMLElement, say?: (text: string) => void): () => void {
  let started = false
  const stop = onOffline((s) => {
    const b = root.querySelector<HTMLElement>('[data-load]')
    if (b) {
      b.innerHTML = line(s)
      b.style.setProperty('--p', String(s.step === 'loading' ? s.part : 0))
      b.dataset.step = s.step
    }
    if (s.step !== 'ready' || !started) return
    started = false
    say?.(t('Tayyor: endi oʻyin internetsiz ham ochiladi.'))
  })
  root.addEventListener('click', (e) => {
    if (!(e.target as Element).closest('[data-load]')) return
    const { step } = offlineState()
    if (step === 'loading') return
    if (step !== 'ready') { started = true; return void download() }
    if (installed()) return say?.(t('Tayyor: endi oʻyin internetsiz ham ochiladi.'))
    if (!offerInstall()) say?.(t('Bosh ekranga qoʻyish: brauzer menyusi → “Bosh ekranga qoʻshish”.'))
  })
  return stop
}
