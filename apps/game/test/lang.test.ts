import { expect, test } from 'vitest'
import { FIRST, SECOND } from '@sr/net'
import en from '../src/lang/en.ts'
import { detect } from '../src/lang/index.ts'
import { NAME_WORDS } from '../src/lang/names.ts'
import ru from '../src/lang/ru.ts'
import { gameWords } from '../../../tools/words.ts'

const marks = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join()

test.each([['ruscha', ru], ['inglizcha', en]])('%s lugʻat: hamma matn bor, ortiqchasi yoʻq, oʻrin belgilari mos', (_, words) => {
  const all = gameWords()
  expect(all.size).toBeGreaterThan(550)
  expect([...all].filter((w) => !words[w])).toEqual([])
  expect(Object.keys(words).filter((w) => !all.has(w))).toEqual([])
  expect(Object.entries(words).filter(([k, v]) => marks(k) !== marks(v))).toEqual([])
})
test('ruscha matnda oʻzbekcha harf, inglizchada kirill qolmagan', () => {
  expect(Object.values(ru).filter((v) => /[ʻ’‘]/.test(v))).toEqual([])
  expect(Object.values(en).filter((v) => /[а-яё]/i.test(v))).toEqual([])
})
test('oʻyinchi nomlari uch tilda bir xil sonda', () => {
  for (const l of ['uz', 'ru', 'en'] as const) expect(NAME_WORDS[l].map((x) => x.length)).toEqual([FIRST.length, SECOND.length])
})
test('til: tanlangani, keyin qurilmaniki; Oʻzbekistondagi inglizcha telefon oʻzbekcha ochiladi', () => {
  expect(detect('ru', null, ['uz'], '', false)).toBe('ru')
  expect(detect('ru', 'en', ['uz'], '', false)).toBe('en')
  expect(detect(null, null, ['en-US'], 'Asia/Tashkent', false)).toBe('uz')
  expect(detect(null, null, ['en-US', 'ru'], 'Asia/Samarkand', false)).toBe('ru')
  expect(detect(null, null, ['en-US'], 'Europe/London', false)).toBe('en')
  expect(detect(null, null, ['kk-KZ'], 'Asia/Almaty', false)).toBe('ru')
  expect(detect(null, null, ['ru'], '', true)).toBe('uz')
  expect(detect('fr', null, ['de-DE'], 'Europe/Berlin', false)).toBe('en')
  expect(detect('en', null, ['ru'], 'Asia/Tashkent', true)).toBe('en')
})
