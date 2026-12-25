/**
 * Reklama joyi. Hozir hech qanday reklama tarmog'i ulanmagan: joy bo'sh turadi va tugma ishlamaydi.
 * Tarmoq topilganda `setAds` ga shu shakldagi obyekt beriladi, boshqa joyga tegilmaydi:
 * reklama oxirigacha ko'rilsa ('watched'), yurish davom etadi.
 */
export type AdResult = 'watched' | 'closed' | 'none'
export interface AdProvider {
  /** Reklamani `slot` ichida ko'rsatadi va natijasini qaytaradi. */
  show(slot: HTMLElement): Promise<AdResult>
}

let provider: AdProvider | null = null
export const setAds = (to: AdProvider | null): void => { provider = to }

export async function showAd(slot: HTMLElement): Promise<AdResult> {
  try { return provider ? await provider.show(slot) : 'none' } catch { return 'none' }
}
