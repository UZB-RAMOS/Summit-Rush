/** Havola ulashilganda chiqadigan rasmlar, 1200×630. Yozuvsiz: uch til uchun bitta rasm yetadi. */
import { readFile } from 'node:fs/promises'
import { CAR_KEYS, ROUTES } from '@sr/content'
import type { APIRoute } from 'astro'
import sharp from 'sharp'

const file = (name: string) => readFile(`${process.cwd().replaceAll('\\', '/').replace(/\/apps\/site$/, '')}/apps/site/src/assets/${name}.webp`)
const SIZE = { width: 1200, height: 630 }

export const getStaticPaths = () => ['home', ...CAR_KEYS.map((k) => `car-${k}`), ...ROUTES.map((r) => `map-${r.id}`)].map((card) => ({ params: { card } }))

export const GET: APIRoute = async ({ params }) => {
  const [kind, id] = params.card!.split('-')
  let image = sharp(await file(kind === 'map' ? `maps/${id}` : 'hero')).resize({ ...SIZE, position: kind === 'home' ? 'bottom' : 'centre' })
  if (kind === 'car') {
    const car = await sharp(await file(`cars/${id}`)).resize({ width: 1000, height: 420, fit: 'inside' }).toBuffer({ resolveWithObject: true })
    const road = { create: { width: 1200, height: 118, channels: 3 as const, background: '#3c464b' } }
    image = sharp({ create: { ...SIZE, channels: 3, background: '#cfe1ea' } }).composite([
      { input: road, left: 0, top: 512 },
      { input: car.data, left: Math.round((1200 - car.info.width) / 2), top: 560 - car.info.height },
    ])
  }
  return new Response(new Uint8Array(await image.jpeg({ quality: 82, mozjpeg: true }).toBuffer()), { headers: { 'Content-Type': 'image/jpeg' } })
}
