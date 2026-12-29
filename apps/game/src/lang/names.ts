import { FIRST, SECOND, type Name } from '@sr/net'
import { LANG, type Lang } from './index.ts'

/** Onlayn ismlarning tarjimasi: tarmoqda faqat uchta son yuradi, har kim ismni o'z tilida ko'radi. Tartib @sr/net dagi bilan bir xil. */
export const NAME_WORDS: Record<Lang, readonly [readonly string[], readonly string[]]> = {
  uz: [FIRST, SECOND],
  ru: [
    ['Проворный', 'Отважный', 'Весёлый', 'Смышлёный', 'Быстрый', 'Мудрый', 'Храбрый', 'Ловкий', 'Спокойный', 'Яркий', 'Алмазный', 'Серебряный', 'Золотой', 'Синий', 'Озорной', 'Летучий', 'Чуткий', 'Стойкий', 'Снежный', 'Счастливый', 'Таинственный', 'Алый', 'Зелёный', 'Бесстрашный'],
    ['Беркут', 'Леопард', 'Тигр', 'Сокол', 'Волк', 'Лев', 'Олень', 'Лис', 'Сайгак', 'Ястреб', 'Медведь', 'Жеребёнок', 'Дельфин', 'Аист', 'Бельчонок', 'Рысёнок', 'Бобр', 'Джейран', 'Журавль', 'Лебедь', 'Ёжик', 'Голубь', 'Стриж', 'Соловей'],
  ],
  en: [
    ['Nimble', 'Bold', 'Cheerful', 'Clever', 'Swift', 'Wise', 'Brave', 'Agile', 'Calm', 'Bright', 'Diamond', 'Silver', 'Golden', 'Blue', 'Playful', 'Flying', 'Alert', 'Steady', 'Snowy', 'Lucky', 'Secret', 'Scarlet', 'Green', 'Fearless'],
    ['Eagle', 'Leopard', 'Tiger', 'Falcon', 'Wolf', 'Lion', 'Deer', 'Fox', 'Antelope', 'Hawk', 'Bear', 'Foal', 'Dolphin', 'Stork', 'Squirrel', 'Lynx', 'Beaver', 'Gazelle', 'Crane', 'Swan', 'Hedgehog', 'Dove', 'Swallow', 'Nightingale'],
  ],
}

const [first, second] = NAME_WORDS[LANG]
/** Akkaunt logini tarjima qilinmaydi. */
export const nameText = (name: Name): string => (typeof name === 'string' ? name : `${first[name[0]]} ${second[name[1]]} ${name[2]}`)
/** Mashina ustidagi qisqa yozuv: "Burgut 482". */
export const shortName = (name: Name): string => (typeof name === 'string' ? name : `${second[name[1]]} ${name[2]}`)
