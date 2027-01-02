import { scrypt } from 'node:crypto'

/**
 * Egasining doimiy Premium paroli: bir necha marta va har akkauntda ishlaydi. Repo ochiq, shuning uchun bu yerda parolning o'zi emas, sekin hisoblanadigan izi turadi.
 * Almashtirish: `npm run parol -- "yangi parol"` chiqargan qatorni shu yerga qo'ying.
 */
export const MASTER: Seal = { salt: 'a16b9d3aa20936752f1fe4a7cffacbc7', lock: '6f395ad3e9aef3c8d5e953c3850d840f5494b63d7cb50a902c32972476f6572b' }
export interface Seal { salt: string; lock: string }
/** Shundan qisqa yozuv parol bo'lolmaydi: oddiy kodlar uchun og'ir hisob qilinmaydi. */
export const MASTER_MIN = 16
export const plain = (code: string) => code.toUpperCase().replace(/[^0-9A-Z]/g, '')
export const sealOf = (code: string, salt: string) => new Promise<string>((ok, no) => scrypt(plain(code), salt, 32, { N: 65536, r: 8, p: 1, maxmem: 2 ** 27 }, (e, key) => (e ? no(e) : ok(key.toString('hex')))))
