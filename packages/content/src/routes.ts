export interface Route {
  id: string
  name: string
  seed: number
  length: number
  /** 0 — oson, 1 — qiyin: tepaliklar tikroq, to'siqlar zichroq. */
  hard: number
  /** Tanga ko'paytirgichi. */
  bonus: number
  /** Oldingi yo'lda shuncha metr yurilgach ochiladi. */
  unlock: number
}
export const ROUTES: Route[] = [
  { id: 'qiyalik', name: 'Birinchi qiyalik', seed: 4, length: 3000, hard: 0, bonus: 1, unlock: 0 },
  { id: 'tizma', name: 'Uzun tizma', seed: 21, length: 4000, hard: 0.5, bonus: 1.5, unlock: 2000 },
  { id: 'dovon', name: 'Tik dovon', seed: 77, length: 5000, hard: 1, bonus: 2, unlock: 3000 },
]
