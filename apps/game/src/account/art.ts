import { BRAND } from '@sr/content'
import far from '../assets/start/fon.webp'
import logo from '../assets/start/logo.webp'
import near from '../assets/start/oldi.webp'

/** Boshlanish rasmi: orqada cho'qqi va ikki mashina, oldida alohida qatlamda bosh mashina. Ikkalasi o'yinning o'z modellaridan chizilgan (tools/start). */
export const art = (): string => `<div class="art"><img class="far" src="${far}" alt="" draggable="false" />
  <div class="hero"><img src="${near}" alt="" draggable="false" /><i class="beam"></i><i class="beam"></i></div></div>
  <div class="sparks" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="left:${(i * 37 + 11) % 100}%;animation-duration:${6 + ((i * 7) % 5)}s;animation-delay:-${(i * 13) % 11}s;scale:${0.6 + ((i * 5) % 4) * 0.25}"></i>`).join('')}</div>`
export const title = (): string => `<h1 class="logo"><img src="${logo}" alt="${BRAND.name}" draggable="false" /></h1>`
