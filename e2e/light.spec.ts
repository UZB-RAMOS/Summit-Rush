import { expect, test, type Page } from '@playwright/test'
import { open } from './helpers.ts'

interface Scene {
  debugCamera: unknown
  contact: { mesh: { visible: boolean } }
  car: { body: { traverse(f: (o: { castShadow: boolean }) => void): void } }
}

/** Pauzadagi kadrning o'rtacha yorug'ligi, 0…255: `box` — ekran ulushlarida. */
async function lightness(page: Page, box: [number, number, number, number]): Promise<number> {
  const shot = (await page.screenshot()).toString('base64')
  return page.evaluate(async ([src, [x, y, w, h]]) => {
    const img = new Image()
    img.src = `data:image/png;base64,${src}`
    await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 })
    const g = c.getContext('2d')!
    g.drawImage(img, x * img.width, y * img.height, w * img.width, h * img.height, 0, 0, 64, 64)
    const d = g.getImageData(0, 0, 64, 64).data
    let sum = 0
    for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722
    return sum / 4096
  }, [shot, box] as const)
}

for (const quality of ['high', 'low'])
  test(`mashina yerga soya tashlaydi: ${quality}`, async ({ page }) => {
    const problems = await open(page, `?drive&map=vodiy&q=${quality}`)
    await page.evaluate(() => {
      const view = (window.__game as unknown as { view: Scene }).view
      // Yuqoridan orqa tomondan: quyosh soyasi shu yoqqa tushadi.
      view.debugCamera = { from: [0.4, 6, -7], to: [0.4, -0.4, -1.4], fov: 34 }
    })
    await page.waitForTimeout(400)
    const under: [number, number, number, number] = [0.46, 0.385, 0.07, 0.025]
    const shaded = await lightness(page, under)
    await page.evaluate((high) => {
      const view = (window.__game as unknown as { view: Scene }).view
      if (high) view.car.body.traverse((o) => { o.castShadow = false })
      // Bu soya har kadrda yangilanadi, shuning uchun qayta yoqilmaydigan qilinadi.
      else Object.defineProperty(view.contact.mesh, 'visible', { get: () => false, set: () => {} })
    }, quality === 'high')
    await page.waitForTimeout(400)
    const bare = await lightness(page, under)
    expect(bare - shaded, `soya bilan ${shaded.toFixed(1)}, soyasiz ${bare.toFixed(1)}`).toBeGreaterThan(12)
    expect(problems).toEqual([])
  })
