/**
 * Onlayn ism tayyor so'zlardan tuziladi: erkin matn yo'q, shuning uchun shaxsiy ma'lumot ham, haqoratli so'z ham tushmaydi.
 * Tarmoqda uchta son yuradi. Ro'yxatlarga faqat oxiridan qo'shiladi: tartib o'zgarsa, eski ismlar almashib ketadi.
 */
export const FIRST = ['Chaqqon', 'Botir', 'Quvnoq', 'Zukko', 'Tezkor', 'Dono', 'Jasur', 'Epchil', 'Sokin', 'Yorqin', 'Olmos', 'Kumush', 'Oltin', 'Moviy', 'Shoʻx', 'Uchqur', 'Sergak', 'Mard', 'Qorli', 'Baxtli', 'Sirli', 'Qirmizi', 'Yashil', 'Dovyurak']
export const SECOND = ['Burgut', 'Qoplon', 'Yoʻlbars', 'Lochin', 'Boʻri', 'Arslon', 'Kiyik', 'Tulki', 'Ohu', 'Qarchigʻay', 'Ayiq', 'Toychoq', 'Delfin', 'Laylak', 'Olmaxon', 'Silovsin', 'Qunduz', 'Jayron', 'Turna', 'Oqqush', 'Tipratikan', 'Kaptar', 'Qaldirgʻoch', 'Bulbul']

export type Name = [first: number, second: number, number: number]

export const nameText = ([a, b, n]: Name): string => `${FIRST[a]} ${SECOND[b]} ${n}`
/** Mashina ustidagi qisqa yozuv: "Burgut 482". */
export const shortName = ([, b, n]: Name): string => `${SECOND[b]} ${n}`

/** `pick(n)` — 0 dan n gacha (n kirmaydi) tasodifiy butun son. */
export const makeName = (pick: (n: number) => number): Name => [pick(FIRST.length), pick(SECOND.length), 10 + pick(990)]

export const isName = (v: unknown): v is Name =>
  Array.isArray(v) && v.length === 3 && v.every(Number.isInteger) && v[0] >= 0 && v[0] < FIRST.length && v[1] >= 0 && v[1] < SECOND.length && v[2] >= 10 && v[2] < 1000

/** Yozishmaning o'rniga: tayyor iboralar, tarmoqda faqat tartib raqami yuradi. */
export const PHRASES = ['Salom!', 'Omad!', 'Zoʻr yurdingiz!', 'Yana bir marta!', 'Sal qoldi-ya!', 'Rahmat!']
