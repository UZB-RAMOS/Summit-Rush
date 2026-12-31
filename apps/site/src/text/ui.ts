import type { SurfaceKey } from '@sr/content'
import type { Text } from '../lib/i18n.ts'

export const UI = {
  play: { uz: 'O‘ynash', ru: 'Играть', en: 'Play' },
  how: { uz: 'Qanday o‘ynaladi', ru: 'Как играть', en: 'How to play' },
  cars: { uz: 'Mashinalar', ru: 'Машины', en: 'Cars' },
  maps: { uz: 'Xaritalar', ru: 'Карты', en: 'Maps' },
  devlog: { uz: 'Kundalik', ru: 'Дневник', en: 'Devlog' },
  about: { uz: 'Muallif', ru: 'Автор', en: 'Developer' },
  contact: { uz: 'Aloqa', ru: 'Связь', en: 'Contact' },
  privacy: { uz: 'Maxfiylik', ru: 'Конфиденциальность', en: 'Privacy' },
  terms: { uz: 'Shartlar', ru: 'Условия', en: 'Terms' },
  credits: { uz: 'Kreditlar', ru: 'Благодарности', en: 'Credits' },
  press: { uz: 'Matbuot uchun', ru: 'Для прессы', en: 'Press kit' },
  start: { uz: 'O‘yin haqida', ru: 'Об игре', en: 'About the game' },
  home: { uz: 'Bosh sahifa', ru: 'Главная', en: 'Home' },
  menu: { uz: 'Menyu', ru: 'Меню', en: 'Menu' },
  skip: { uz: 'Asosiy matnga o‘tish', ru: 'Перейти к содержанию', en: 'Skip to content' },
  language: { uz: 'Til', ru: 'Язык', en: 'Language' },
  nav: { uz: 'Asosiy bo‘limlar', ru: 'Основные разделы', en: 'Main sections' },
  path: { uz: 'Sahifa yo‘li', ru: 'Путь к странице', en: 'Breadcrumb' },
  coins: { uz: 'tanga', ru: 'монет', en: 'coins' },
  soum: { uz: 'so‘m', ru: 'сум', en: 'so‘m' },
  free: { uz: 'Boshidan ochiq', ru: 'Открыта сразу', en: 'Yours from the start' },
  metres: { uz: 'm', ru: 'м', en: 'm' },
  seconds: { uz: 's', ru: 'с', en: 's' },
  kmh: { uz: 'km/soat', ru: 'км/ч', en: 'km/h' },
  kg: { uz: 'kg', ru: 'кг', en: 'kg' },
  hp: { uz: 'ot kuchi', ru: 'л. с.', en: 'hp' },
} satisfies Record<string, Text>

export const DRIVE: Record<'front' | 'rear' | 'all', Text> = {
  front: { uz: 'old yuritma', ru: 'передний привод', en: 'front-wheel drive' },
  rear: { uz: 'orqa yuritma', ru: 'задний привод', en: 'rear-wheel drive' },
  all: { uz: 'to‘liq yuritma', ru: 'полный привод', en: 'all-wheel drive' },
}
/** Jadvalda, 'Yuritma' ustunida. */
export const DRIVE_SHORT: Record<keyof typeof DRIVE, Text> = {
  front: { uz: 'old', ru: 'передний', en: 'front' },
  rear: { uz: 'orqa', ru: 'задний', en: 'rear' },
  all: { uz: 'to‘liq', ru: 'полный', en: 'all' },
}
export const driveOf = (d: { front: number; rear: number }) => (d.front && d.rear ? 'all' : d.front ? 'front' : 'rear') as keyof typeof DRIVE

export const GROUND: Record<SurfaceKey, Text> = {
  asphalt: { uz: 'asfalt', ru: 'асфальт', en: 'asphalt' },
  soil: { uz: 'tuproq', ru: 'грунт', en: 'dirt' },
  sand: { uz: 'qum', ru: 'песок', en: 'sand' },
  hardpan: { uz: 'qotgan yer', ru: 'плотный грунт', en: 'hardpan' },
  snow: { uz: 'qor', ru: 'снег', en: 'snow' },
  ice: { uz: 'muz', ru: 'лёд', en: 'ice' },
  mud: { uz: 'loy', ru: 'грязь', en: 'mud' },
  boards: { uz: 'taxta', ru: 'доски', en: 'planks' },
  wet: { uz: 'ho‘l asfalt', ru: 'мокрый асфальт', en: 'wet asphalt' },
  steel: { uz: 'po‘lat', ru: 'сталь', en: 'steel plate' },
  salt: { uz: 'tuz', ru: 'соль', en: 'salt' },
  brine: { uz: 'sho‘r suv', ru: 'рассол', en: 'brine' },
  bank: { uz: 'jar qirg‘og‘i', ru: 'склон оврага', en: 'gully bank' },
}
/** Kesim chizmasidagi ranglar. */
export const GROUND_COLOR: Record<SurfaceKey, string> = {
  asphalt: '#5cf2be', soil: '#f4a66a', sand: '#ffd98a', hardpan: '#e8825a', snow: '#e6f1fa', ice: '#4aa3ff', mud: '#b98a5a', boards: '#8bd0ff',
  wet: '#7f9fc9', steel: '#ffd923', salt: '#f0dfe4', brine: '#b9a6f0', bank: '#a98a6a',
}
