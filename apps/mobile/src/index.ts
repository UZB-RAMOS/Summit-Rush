/**
 * Android ilovasi bilan o'yin orasidagi ko'prik. Brauzer uchun yig'ilganda bu fayl umuman kirmaydi (VITE_APP).
 */
import { App } from '@capacitor/app'
import { SystemBars } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

const base64 = (file: Blob) => new Promise<string>((done, fail) => {
  const reader = new FileReader()
  reader.onload = () => done((reader.result as string).split(',')[1])
  reader.onerror = () => fail(reader.error)
  reader.readAsDataURL(file)
})

/** Ilova ichidagi brauzerda navigator.share yo'q: o'rniga Android'ning o'z «Ulashish» oynasi ochiladi. */
async function share(data: ShareData = {}): Promise<void> {
  const files: string[] = []
  for (const file of data.files ?? []) {
    const { uri } = await Filesystem.writeFile({ path: file.name, data: await base64(file), directory: Directory.Cache })
    files.push(uri)
  }
  try {
    await Share.share({ title: data.title, text: data.text, url: data.url, ...(files.length ? { files } : {}) })
  } catch (e) {
    // Oyna yopilsa, brauzerdagidek AbortError: o'yin buni xato deb bilmaydi.
    if (/cancel/i.test((e as Error).message)) throw new DOMException('Bekor qilindi', 'AbortError')
    throw e
  }
}

/** `back` — «orqaga» bosildi; false qaytsa, yopadigan narsa qolmagan. */
export function wire(back: () => boolean): void {
  Object.defineProperties(navigator, {
    share: { value: share, configurable: true },
    canShare: { value: () => true, configurable: true },
  })
  void App.addListener('backButton', () => { if (!back()) void App.minimizeApp() })
  // Klaviatura yoki boshqa ilovadan keyin tizim tasmalari qaytib chiqadi: yana yashiriladi.
  void App.addListener('resume', () => { void SystemBars.hide() })
  void SystemBars.hide()
}
