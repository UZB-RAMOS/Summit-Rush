import { FIRST, SECOND } from '@sr/net'
import { LANG } from '../lang/index.ts'

/** Tasodifiy son 0…n−1: kriptografik, shuning uchun parolni taxmin qilib bo'lmaydi. */
export function pick(n: number): number {
  const top = Math.floor(2 ** 32 / n) * n
  const box = new Uint32Array(1)
  do crypto.getRandomValues(box); while (box[0] >= top)
  return box[0] % n
}
const any = <T>(list: readonly T[]): T => list[pick(list.length)]
const plain = (word: string) => word.replace(/[^A-Za-z]/g, '')

/** Sodda, bir o'qishda esda qoladigan so'zlar: sifat va narsa. Har ro'yxatda 64 tadan. */
const UZ = [
  'Katta Kichik Issiq Sovuq Shirin Achchiq Baland Past Tez Sekin Yangi Eski Qizil Yashil Sariq Moviy Oppoq Qora Kumush Oltin Temir Yogoch Kulgan Uxlagan Uchgan Suzgan Yugurgan Sakragan Raqsli Jasur Dono Shox Aqlli Mehribon Quvnoq Sokin Yorqin Tungi Kechki Bahorgi Yozgi Kuzgi Qishki Togli Dengizli Qorli Yomgirli Shamolli Quyoshli Yulduzli Oyli Gulli Mevali Yashirin Sirli Ulkan Mitti Uzun Yumaloq Yumshoq Qattiq Toza Tekin Sehrli',
  'Burgut Sher Ayiq Tulki Quyon Kiyik Ot Tuya Mushuk Kuchuk Baliq Kit Olma Anor Uzum Qovun Tarvuz Shaftoli Orik Yongoq Non Choy Asal Palov Somsa Qozon Piyola Gilam Doppi Kitob Qalam Daftar Soat Kalit Eshik Deraza Uy Kopik Tog Daryo Dengiz Orol Qum Tosh Bulut Quyosh Oy Yulduz Yomgir Shamol Gul Daraxt Barg Bog Yol Mashina Poyezd Kema Raketa Velosiped Koptok Gitara Nogora Bayroq',
].map((s) => s.split(' '))
const EN = [
  'Big Tiny Hot Cold Sweet Sour Tall Short Fast Slow New Old Red Green Yellow Blue White Black Silver Golden Iron Wooden Laughing Sleepy Flying Swimming Running Jumping Dancing Brave Wise Cheeky Clever Kind Happy Quiet Bright Midnight Evening Spring Summer Autumn Winter Mountain Ocean Snowy Rainy Windy Sunny Starry Lunar Flowery Fruity Hidden Secret Giant Little Long Round Soft Hard Clean Free Magic',
  'Eagle Lion Bear Fox Rabbit Deer Horse Camel Cat Dog Fish Whale Apple Cherry Grape Melon Banana Peach Lemon Walnut Bread Tea Honey Pizza Pancake Kettle Teacup Carpet Hat Book Pencil Notebook Clock Key Door Window House Bridge Hill River Ocean Island Sand Stone Cloud Sun Moon Star Rain Wind Flower Tree Leaf Garden Road Car Train Ship Rocket Bicycle Ball Guitar Drum Flag',
].map((s) => s.split(' '))
export const WORDS = { uz: UZ, en: EN }

/** Login: "MoviyBurgut472". Boshqa odamnikiga tushib qolsa, server aytadi va yangisi taklif qilinadi. */
export function loginIdea(): string {
  const [a, b] = LANG === 'uz' ? [FIRST.map(plain), SECOND.map(plain)] : EN
  for (;;) {
    const name = any(a) + any(b)
    if (name.length <= 13) return name + (100 + pick(900))
  }
}
/** Parol: ikki kulgili juftlik va son, "UchganTuya-ShirinRaketa-472". 15 milliarddan ortiq xil: takrorlanmaydi, lekin ko'z oldiga keladi. */
export function passwordIdea(): string {
  const [a, b] = LANG === 'uz' ? UZ : EN
  return `${any(a)}${any(b)}-${any(a)}${any(b)}-${100 + pick(900)}`
}

const COMMON = /^(\d{1,7}|1234567890?|qwerty.*|parol\d*|password\d*|admin\d*|salom\d*|iloveyou|(.)\2+)$/i
/** Bir urinishda topiladigan parol: hamma ishlatadigani yoki loginning o'zi. */
export const weak = (login: string, password: string): boolean => COMMON.test(password) || password.toLowerCase().replace(/\d+$/, '') === login.toLowerCase().replace(/\d+$/, '') || password.toLowerCase() === login.toLowerCase()
