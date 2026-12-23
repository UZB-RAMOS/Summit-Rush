import type { APIRoute } from 'astro'

/** `noindex` ni qidiruv tizimi ko'rishi uchun sahifalarni o'qishga ruxsat beriladi. */
export const GET: APIRoute = ({ site }) => new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', site).href}\n`)
