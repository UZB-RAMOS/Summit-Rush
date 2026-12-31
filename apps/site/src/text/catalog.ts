import type { Text } from '../lib/i18n.ts'

export const CARS_PAGE = {
  title: { uz: 'Mashinalar: 30 tasini solishtirish', ru: 'Машины: сравнение всех 30', en: 'Cars: all 30 compared' },
  description: {
    uz: 'Har mashinaning tezlanishi, tormoz yo‘li, qiyalikka chiqishi va narxi. Raqamlar o‘yin fizikasida o‘lchangan.',
    ru: 'Разгон, тормозной путь, крутизна подъёма и цена каждой машины. Цифры измерены в физике самой игры.',
    en: 'Acceleration, braking distance, climbing ability and price of every car, measured in the game’s own physics.',
  },
  h1: { uz: '30 mashina', ru: '30 машин', en: '30 cars' },
  lead: {
    uz: 'Dashling boshidan sizniki. Qolganlari tangaga olinadi, eng arzoni bilan eng qimmati orasida farq katta, lekin qimmati har doim ham tepaga yaxshiroq chiqmaydi.',
    ru: 'Dashling ваша с самого начала. Остальные покупаются за монеты, но дорогая машина не всегда лучше едет в гору.',
    en: 'The Dashling is yours from the start. The rest cost coins, though the dearer car is not always the better climber.',
  },
  table: { uz: 'Raqamlarda', ru: 'В цифрах', en: 'By the numbers' },
  note: {
    uz: 'Mashinalar yaxshilanmagan holda, dasturiy haydovchi bilan o‘lchangan. Qiyalik — asfalt, loy va qorda joyidan qo‘zg‘alib 60 metr chiqa olgan eng tik ko‘tarilish.',
    ru: 'Измерено тестовой программой на машинах без улучшений. Подъём — самый крутой уклон, который машина берёт с места на 60 метров по асфальту, грязи и снегу.',
    en: 'Measured by a test program on cars without upgrades. Climb is the steepest grade the car can take for 60 metres from a standstill on asphalt, mud and snow.',
  },
  cols: {
    uz: ['Mashina', 'Narxi', 'Yuritma', 'Tezligi, km/soat', '0–50, s', '50–0, m', 'Asfaltda', 'Loyda', 'Qorda'],
    ru: ['Машина', 'Цена', 'Привод', 'Скорость, км/ч', '0–50, с', '50–0, м', 'Асфальт', 'Грязь', 'Снег'],
    en: ['Car', 'Price', 'Drive', 'Top speed, km/h', '0–50, s', '50–0, m', 'Asphalt', 'Mud', 'Snow'],
  } as Text<string[]>,
  climb: { uz: 'Qiyalikka chiqishi', ru: 'Берёт подъём', en: 'Climbs grades of' },
}

export const CAR_PAGE = {
  title: { uz: '{car}: tezlanish, tormoz va qiyalik', ru: '{car}: разгон, торможение и подъём', en: '{car}: acceleration, braking and climbing' },
  climb: { uz: 'Qanday qiyalikka chiqadi', ru: 'Какой подъём берёт', en: 'How steep it climbs' },
  climbText: {
    uz: 'Yaxshilanmagan mashina joyidan qo‘zg‘alib chiqa olgan eng tik ko‘tarilish. Tezlik bilan kelsangiz, bundan tikrog‘idan ham oshasiz.',
    ru: 'Самый крутой уклон, который машина без улучшений берёт с места. С разгона можно перевалить и через более крутой.',
    en: 'The steepest grade the car takes from a standstill without upgrades. Arrive with speed and you will get over steeper ones.',
  },
  tip: { uz: 'Qanday haydash kerak', ru: 'Как на ней ездить', en: 'How to drive it' },
  numbers: { uz: 'Raqamlarda', ru: 'В цифрах', en: 'By the numbers' },
  stock: { uz: 'Zavod holati', ru: 'Без улучшений', en: 'Stock' },
  full: { uz: 'Hamma qism 10-darajada', ru: 'Все узлы 10 уровня', en: 'All parts at level 10' },
  to50: { uz: '0–50 km/soat', ru: 'Разгон 0–50 км/ч', en: '0–50 km/h' },
  stop: { uz: '50 km/soatdan to‘xtash', ru: 'Торможение с 50 км/ч', en: 'Stopping from 50 km/h' },
  top: { uz: 'Eng yuqori tezligi', ru: 'Наибольшая скорость', en: 'Top speed' },
  mass: { uz: 'Og‘irligi', ru: 'Масса', en: 'Mass' },
  power: { uz: 'Kuchi', ru: 'Мощность', en: 'Power' },
  drive: { uz: 'Yuritma', ru: 'Привод', en: 'Drivetrain' },
  tank: { uz: 'Bak, to‘liq gazda', ru: 'Бак, на полном газу', en: 'Tank at full throttle' },
  runs: { uz: 'Sakkizta xaritadagi sinov yurishlari', ru: 'Тестовые заезды на восьми картах', en: 'Test runs on the eight maps' },
  runsNote: {
    uz: 'Yaxshilanmagan mashinani dasturiy haydovchi haydagan. U ehtiyotkor: 76 km/soatdan keyin gazni qo‘yib yuboradi, shuning uchun vaqtlar bir-biriga yaqin. Tanga ko‘paytirgichsiz ko‘rsatilgan.',
    ru: 'Машину без улучшений вела тестовая программа. Она осторожна и отпускает газ после 76 км/ч, поэтому результаты близки. Монеты указаны без коэффициента карты.',
    en: 'Driven without upgrades by a test program. It is cautious and lifts off above 76 km/h, so the times are close together. Coins are shown before the map bonus.',
  },
  source: { uz: 'Raqamlar qanday olingan', ru: 'Откуда эти цифры', en: 'Where these numbers come from' },
  runCols: { uz: ['Xarita', 'Vaqt', '30 tadan o‘rni', 'Marrada benzin', 'Tanga'], ru: ['Карта', 'Время', 'Место из 30', 'Бензин на финише', 'Монеты'], en: ['Map', 'Time', 'Place of 30', 'Fuel at the finish', 'Coins'] } as Text<string[]>,
  others: { uz: 'Narxi yaqin mashinalar', ru: 'Машины близкой цены', en: 'Cars at a similar price' },
}

export const MAPS_PAGE = {
  title: { uz: 'Xaritalar: sakkizta yo‘lning balandlik kesimi', ru: 'Карты: профили высот восьми дорог', en: 'Maps: elevation profiles of all eight roads' },
  description: {
    uz: 'Har xaritaning uzunligi, yer turlari, eng tik joyi, ko‘priklari va benzin kanistrlari.',
    ru: 'Длина, покрытия, самый крутой подъём, мосты и канистры на каждой карте.',
    en: 'Length, ground types, steepest climb, bridges and fuel cans on every map.',
  },
  h1: { uz: '8 ta xarita', ru: '8 карт', en: '8 maps' },
  lead: {
    uz: 'Har biri oldingisidan uzunroq yoki qiyinroq va tangani ko‘proq ko‘paytiradi. Keyingisi oldingi xaritada yetarlicha uzoqqa borganingizda yoki olmoslar bilan kerakli darajaga chiqqaningizda ochiladi.',
    ru: 'Каждая длиннее или сложнее предыдущей и сильнее умножает монеты. Следующая открывается, когда вы проедете достаточно по предыдущей или доберётесь с алмазами до нужного уровня.',
    en: 'Each is longer or harder than the last and multiplies your coins by more. The next one opens once you get far enough on the one before, or reach the right level with diamonds.',
  },
}

export const MAP_PAGE = {
  inCar: { uz: 'O‘yindagi ko‘rinish: mashina ichidan', ru: 'Вид в игре: из салона', en: 'In the game: the view from inside the car' },
  title: { uz: '{map}: yo‘l, ko‘priklar va maslahatlar', ru: '{map}: дорога, мосты и советы', en: '{map}: road, bridges and tips' },
  inGame: { uz: '', ru: 'В игре она называется «{map}».', en: 'In the game it is called “{map}”.' },
  profile: { uz: 'Yo‘lning kesimi', ru: 'Профиль дороги', en: 'The road in profile' },
  profileNote: {
    uz: 'Ko‘k belgidagi raqam baland ko‘prikka chiqish uchun kerakli tezlik, jigarrang chiziqchalar sinadigan yog‘och ko‘priklar. Balandlik ko‘rinarli bo‘lishi uchun cho‘zilgan.',
    ru: 'Число на синем знаке — скорость, нужная, чтобы попасть на высокий мост, коричневые чёрточки — хрупкие деревянные мосты. По вертикали профиль растянут.',
    en: 'The number on a blue sign is the speed you need to get onto that high bridge, and the brown dashes are wooden bridges that break. Heights are stretched so you can read them.',
  },
  facts: { uz: 'Asosiy raqamlar', ru: 'Основные цифры', en: 'Key figures' },
  length: { uz: 'Uzunligi', ru: 'Длина', en: 'Length' },
  steep: { uz: 'Eng tik ko‘tarilish va tushish', ru: 'Самый крутой подъём и спуск', en: 'Steepest climb and descent' },
  climb: { uz: 'Jami ko‘tarilish', ru: 'Суммарный набор высоты', en: 'Total climb' },
  bridges: { uz: 'Baland ko‘priklar', ru: 'Высокие мосты', en: 'High bridges' },
  wooden: { uz: 'Sinadigan yog‘och ko‘priklar', ru: 'Хрупкие деревянные мосты', en: 'Breakable wooden bridges' },
  cans: { uz: 'Benzin kanistrlari', ru: 'Канистры с бензином', en: 'Fuel cans' },
  bonus: { uz: 'Tanga ko‘paytirgichi', ru: 'Множитель монет', en: 'Coin multiplier' },
  unlock: { uz: 'Ochilishi', ru: 'Открывается', en: 'Unlocks' },
  open: { uz: 'boshidan ochiq', ru: 'сразу', en: 'open from the start' },
  after: { uz: '{map}da {m} m yurilgach yoki {level}-darajada', ru: 'после {m} м на карте «{map}» или на уровне {level}', en: 'after {m} m on {map}, or at level {level}' },
  tips: { uz: 'Maslahatlar', ru: 'Советы', en: 'Tips' },
  best: { uz: 'Sinovda eng tez mashinalar', ru: 'Самые быстрые в тестах', en: 'Quickest in our test runs' },
  bestNote: {
    uz: 'Yaxshilanmagan 30 mashinani dasturiy haydovchi haydagan. U ehtiyotkor yuradi, shuning uchun farqlar kichik.',
    ru: 'Все 30 машин без улучшений вела тестовая программа. Она ездит осторожно, поэтому разница невелика.',
    en: 'A test program drove all 30 cars without upgrades. It drives cautiously, so the gaps are small.',
  },
  next: { uz: 'Boshqa xaritalar', ru: 'Другие карты', en: 'Other maps' },
}

export const DEVLOG = {
  title: { uz: 'Ishlab chiqish kundaligi', ru: 'Дневник разработки', en: 'Development log' },
  description: { uz: 'O‘yin qanday yasalayotgani, nima xato ketgani va uni qanday tuzatganimiz.', ru: 'Как делается игра, что пошло не так и как мы это исправили.', en: 'How the game is being made, what went wrong and how we fixed it.' },
  lead: { uz: 'Nima qildik, nima xato ketdi va undan nimani o‘rgandik.', ru: 'Что мы сделали, что пошло не так и чему это нас научило.', en: 'What we did, what went wrong and what we learned from it.' },
  more: { uz: 'Boshqa yozuvlar', ru: 'Другие записи', en: 'More posts' },
}
