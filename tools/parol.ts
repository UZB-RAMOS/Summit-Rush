/** Doimiy Premium parolining izini chiqaradi (apps/server/src/seal.ts, MASTER). Parolning o'zi hech qayerga yozilmaydi: npm run parol -- "yangi parol" */
import { randomBytes } from 'node:crypto'
import { sealOf } from '../apps/server/src/seal.ts'

const word = process.argv[2] ?? ''
if (word.replace(/[^0-9A-Za-z]/g, '').length < 16) throw new Error('Parol kamida 16 ta harf va raqam boʻlsin')
const salt = randomBytes(16).toString('hex')
console.log(`export const MASTER: Seal = { salt: '${salt}', lock: '${await sealOf(word, salt)}' }`)
