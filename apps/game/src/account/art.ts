import { BRAND } from '@sr/content'
import photo from '../assets/start/tog.webp'
import { LOGO } from '../logo.ts'

/** Yuklanish va boshlanish ekranining surati. */
export const art = (): string => `<div class="art"><img src="${photo}" alt="" draggable="false" /></div>`
export const title = (): string => `<h1 aria-label="${BRAND.name}">${LOGO}</h1>`
