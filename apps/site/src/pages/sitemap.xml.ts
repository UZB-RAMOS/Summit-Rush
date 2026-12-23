import { CAR_KEYS, CARS, ROUTES } from '@sr/content'
import type { APIRoute } from 'astro'
import { href, LANGS, MAP_SLUG } from '../lib/i18n.ts'
import { POSTS } from '../text/devlog.ts'

const PAGES = [
  '', 'play', 'how-to-play', 'cars', ...CAR_KEYS.map((k) => `cars/${CARS[k].id}`), 'maps', ...ROUTES.map((r) => `maps/${MAP_SLUG[r.id]}`),
  'devlog', ...POSTS.map((p) => `devlog/${p.slug}`), 'about', 'contact', 'press', 'credits', 'privacy', 'terms',
]

export const GET: APIRoute = ({ site }) => {
  const url = (path: string) => new URL(path, site).href
  const body = PAGES.flatMap((page) => {
    const links = LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${url(href(l, page))}"/>`).join('')
    return LANGS.map((l) => `<url><loc>${url(href(l, page))}</loc>${links}</url>`)
  })
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body.join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } })
}
