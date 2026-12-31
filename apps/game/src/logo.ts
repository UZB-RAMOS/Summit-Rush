import { BRAND } from '@sr/content'
import { t } from './lang/index.ts'
import { icon } from './symbols.ts'

/** Nishon: sariq cho'qqi, chapida oq chiziq. Fayl emas, chizma: har o'lchamda tiniq. */
const MARK = '<svg viewBox="0 0 148 88" class="mark" aria-hidden="true"><path d="M0 88L75 0h31l42 88h-41L83 36 40 88z" fill="#ffd923"/><path d="M59 88l24-29 14 29z" fill="#ffd923"/><path d="M34 9h20L20 50H1z" fill="#fff"/></svg>'
/** O'yin logotipi: nishon va ikki rangli nom. */
export const LOGO = `<span class="logo">${MARK}<span>${BRAND.name.split(' ').map((w, i) => (i ? `<i>${w}</i>` : w)).join(' ')}</span></span>`
/** To'liq ekranli oynaning tepasi: orqaga tugmasi va nomi. `attr` — yopish tugmasining belgisi. */
export const pageBar = (title: string, attr: string): string => `<div class="page-bar"><button class="back" ${attr} aria-label="${t('Yopish')}">${icon('left')}</button><b>${title}</b></div>`
/** Kichik sarlavha: oldida uchta qiya chiziq. */
export const eyebrow = (text: string): string => `<div class="brow">${text}</div>`
