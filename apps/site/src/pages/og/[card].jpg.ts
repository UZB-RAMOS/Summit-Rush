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
  const image = sharp(await file(kind === 'map' ? `maps/${id}` : kind === 'car' ? `photo/cars/${id}` : 'photo/tog')).resize({ ...SIZE, position: kind === 'home' ? 'right' : 'centre' })
  return new Response(new Uint8Array(await image.jpeg({ quality: 82, mozjpeg: true }).toBuffer()), { headers: { 'Content-Type': 'image/jpeg' } })
}
