import type { MapId } from '@sr/content'
import type { Text } from '../lib/i18n.ts'

interface MapText { name: Text; about: Text; look: Text; tips: Text<string[]>; sky: string; ground: string; night: boolean }

/** name: o'yinda o'zbekcha turadi, ru va en — tarjimasi. */
export const MAP_TEXT: Record<MapId, MapText> = {
  vodiy: {
    name: { uz: 'Yashil vodiy', ru: 'Зелёная долина', en: 'Green Valley' },
    about: {
      uz: 'Birinchi xarita. Asfalt va tuproq navbat bilan almashadi, tepaliklari yumshoq. Haydashni shu yerda o‘rganasiz.',
      ru: 'Первая карта. Асфальт чередуется с грунтом, холмы пологие. Здесь учатся водить.',
      en: 'The first map. Asphalt alternates with dirt and the hills are gentle. This is where you learn to drive.',
    },
    look: { uz: 'Kunduz, ochiq osmon', ru: 'День, ясное небо', en: 'Daytime, clear sky' },
    tips: {
      uz: ['Tuproqda tishlashish asfaltdagidan beshdan bir kam. Tuproqli tepalikdan oldin tezlikni asfaltda yig‘ib oling.', 'Birinchi yog‘och ko‘prik 226-metrda: ustida to‘xtamang, sinadi. Birinchi baland ko‘prik 574-metrda. Sakratgichga 56 km/soatdan tez kirsangiz, ustidagi qimmat tangalarga chiqasiz.', 'Ikki kilometrdan o‘tsangiz, keyingi xarita, Qizil qum ochiladi.'],
      ru: ['На грунте сцепление на пятую часть ниже, чем на асфальте. Набирайте скорость на асфальте, до грунтового подъёма.', 'Первый деревянный мост — на 226-м метре: не останавливайтесь на нём, сломается. Первый высокий — на 574-м. Если влететь на трамплин быстрее 56 км/ч, попадёте наверх, к дорогим монетам.', 'Проедете два километра — откроется следующая карта, Красные пески.'],
      en: ['Dirt has a fifth less grip than asphalt. Build your speed on the asphalt, before the dirt climb.', 'The first wooden bridge is at 226 m. Do not stop on it or it will break. The first high bridge is at 574 m: hit the ramp above 56 km/h and you land on top, where the valuable coins are.', 'Get past two kilometres to unlock the next map, Red Sands.'],
    },
    sky: '#c9dfe9', ground: '#4d6b33', night: false,
  },
  qum: {
    name: { uz: 'Qizil qum', ru: 'Красные пески', en: 'Red Sands' },
    about: {
      uz: 'Qatlamli qoyalar orasidagi cho‘l. Yo‘lning beshdan ikki qismi qum: g‘ildirak botadi, mashina sekinlashadi.',
      ru: 'Пустыня среди слоистых скал. Две пятых дороги — песок: колёса вязнут, машина теряет ход.',
      en: 'Desert between layered cliffs. Two fifths of the road is sand, which drags at the wheels and eats your speed.',
    },
    look: { uz: 'Kunduz, chang ko‘tarilgan', ru: 'День, в воздухе пыль', en: 'Daytime, dust in the air' },
    tips: {
      uz: ['Qumda to‘xtab qolmang. Yurishga qarshilik asfaltdagidan uch barobardan ortiq, qayta qo‘zg‘alish qiyin.', 'Tushishlar ko‘tarilishdan tikroq, 31% gacha. Pastda qum boshlansa, mashina birdan sekinlashadi: gazni oldinroq bosing.', 'Qotgan yer deyarli asfaltdek ushlaydi. Tezlikni o‘sha joylarda yig‘ing.'],
      ru: ['Не останавливайтесь на песке. Сопротивление качению более чем втрое выше, чем на асфальте, и тронуться снова трудно.', 'Спуски круче подъёмов, до 31%. Если внизу начинается песок, машину резко тормозит: нажимайте газ заранее.', 'Плотный грунт держит почти как асфальт. Набирайте скорость на нём.'],
      en: ['Do not stop on sand. Rolling resistance is more than three times that of asphalt and getting going again is hard.', 'The descents are steeper than the climbs, up to 31%. If sand starts at the bottom it slows you sharply, so get back on the gas early.', 'Hardpan grips almost like asphalt. That is where to build speed.'],
    },
    sky: '#f3d9b3', ground: '#a4552f', night: false,
  },
  qor: {
    name: { uz: 'Oq dovon', ru: 'Белый перевал', en: 'White Pass' },
    about: {
      uz: 'Oydin tunda qorli dovon. Yo‘lning beshdan bir qismi muz: u yerda na gaz, na tormoz yaxshi ishlaydi.',
      ru: 'Заснеженный перевал в лунную ночь. Пятая часть дороги — лёд, где плохо работают и газ, и тормоз.',
      en: 'A snowbound pass on a moonlit night. A fifth of the road is ice, where neither gas nor brake does much.',
    },
    look: { uz: 'Tun, qor yog‘moqda', ru: 'Ночь, идёт снег', en: 'Night, falling snow' },
    tips: {
      uz: ['Muzda tishlashish asfaltdagidan olti barobar kam. Muzga kirishdan oldin tezlikni to‘g‘rilab oling, ustida esa pedallarga tegmang.', 'To‘liq yuritma bu yerda eng ko‘p foyda beradi. Sinovda eng tez uchta mashinaning hammasi to‘liq yuritmali edi.', 'Tushishlar 31% gacha. Qorda tormoz yo‘li uzun: cho‘qqidan sekin oshing.'],
      ru: ['На льду сцепление в шесть раз ниже, чем на асфальте. Выберите скорость до льда, а на нём не трогайте педали.', 'Полный привод здесь полезнее всего. В тестах три самые быстрые машины — все полноприводные.', 'Спуски до 31%. На снегу тормозной путь длинный: переваливайте вершину медленно.'],
      en: ['Ice has a sixth of the grip of asphalt. Settle your speed before it and leave the pedals alone while you are on it.', 'All-wheel drive helps most here. The three quickest cars in our test runs all have it.', 'Descents reach 31%. Braking on snow takes a long way, so go over the crest slowly.'],
    },
    sky: '#22314e', ground: '#6f82a3', night: true,
  },
  botqoq: {
    name: { uz: 'Botqoq o‘rmon', ru: 'Болотный лес', en: 'Swamp Forest' },
    about: {
      uz: 'Yomg‘irli o‘rmon, loy va taxta yo‘llar. Loyda deyarli hamma mashina qiynaladi, taxta esa dam beradi.',
      ru: 'Дождливый лес, грязь и дощатые настилы. В грязи тяжело почти всем, на досках можно перевести дух.',
      en: 'Rainy forest, mud and plank roads. Mud is hard work for almost every car, and the planks are where you catch your breath.',
    },
    look: { uz: 'Tun, yomg‘ir', ru: 'Ночь, дождь', en: 'Night, rain' },
    tips: {
      uz: ['Loy eng ko‘p qarshilik beradigan yer. Gazni bosib turing, lekin g‘ildirak bo‘sh aylansa, bir lahza qo‘yib yuboring.', 'Taxtada tezlik yig‘ing: tishlashish loydagidan bir yarim barobar ko‘p.', 'Old yuritmali mashina loyda 23–24% qiyalikdan nariga chiqmaydi. Bu xaritaga to‘liq yuritma bilan keling.'],
      ru: ['Грязь сопротивляется сильнее всех покрытий. Держите газ, но если колёса буксуют, на миг отпустите.', 'Набирайте скорость на досках: сцепление там в полтора раза выше, чем в грязи.', 'Передний привод в грязи берёт с места не больше 23–24%. Приезжайте сюда на полном приводе.'],
      en: ['Mud drags harder than any other surface. Stay on the gas, but lift for a moment if the wheels just spin.', 'Build speed on the planks: they have one and a half times the grip of mud.', 'From a standstill, front-wheel drive gives up at 23–24% in mud. Come here with all-wheel drive.'],
    },
    sky: '#123a2d', ground: '#2f4a25', night: true,
  },
  neft: {
    name: { uz: 'Neft shahri', ru: 'Нефтяной город', en: 'Oil City' },
    about: {
      uz: 'Mash’alalar yonib turgan sanoat shahri. Ho‘l asfalt, po‘lat plitalar va eng ko‘p sinadigan ko‘prik shu yerda.',
      ru: 'Промышленный город с горящими факелами. Мокрый асфальт, стальные плиты и больше всего хрупких мостов.',
      en: 'An industrial city lit by gas flares. Wet asphalt, steel plates and more breakable bridges than any other map.',
    },
    look: { uz: 'Tun, mayda yomg‘ir', ru: 'Ночь, морось', en: 'Night, drizzle' },
    tips: {
      uz: ['Yo‘lda 18 ta sinadigan ko‘prik bor. Ko‘prikdan oldingi tushishda tormoz bosmang: tezlik kamaysa, taxtalar yoriladi.', 'Po‘lat plitada tishlashish ho‘l asfaltdagidan ham kam. Tormozni plitaga chiqmasdan oldin bosing.', 'Eng tik ko‘tarilish oxirida, marraga yaqin joyda. Benzinni o‘shanga asrab qo‘ying.'],
      ru: ['На дороге 18 хрупких мостов. Не тормозите на спуске перед мостом: стоит потерять скорость, и доски начнут трещать.', 'На стальной плите сцепление ещё ниже, чем на мокром асфальте. Тормозите до неё.', 'Самый крутой подъём — в конце, у самого финиша. Приберегите для него бензин.'],
      en: ['There are 18 breakable bridges on this road. Do not brake on the way down to one: lose your speed and the planks start to crack.', 'Steel plate grips even less than wet asphalt. Do your braking before you reach it.', 'The steepest climb is right at the end, just before the finish. Save some fuel for it.'],
    },
    sky: '#4a2a10', ground: '#2c2218', night: true,
  },
  tuz: {
    name: { uz: 'Tuz ko‘li', ru: 'Солёное озеро', en: 'Salt Lake' },
    about: {
      uz: 'Eng uzun va eng tez xarita: besh kilometr oq tuz va orada sho‘r suv ko‘lmaklari. To‘lqinlari baland, uchishlari uzoq.',
      ru: 'Самая длинная и быстрая карта: пять километров белой соли с лужами рассола. Волны высокие, прыжки долгие.',
      en: 'The longest and fastest map: five kilometres of white salt broken by pools of brine. Tall waves, long jumps.',
    },
    look: { uz: 'Tong, iliq yorug‘lik', ru: 'Рассвет, тёплый свет', en: 'Dawn, warm light' },
    tips: {
      uz: ['Tuz qattiq va tekis, lekin sho‘r suvda tishlashish uchdan biriga kamayadi. Ko‘lmakni to‘g‘ri va gazsiz o‘ting.', 'Marraga yetgan sinov yurishlarida tanga eng ko‘p shu xaritada yig‘ildi, ustiga u uch barobar hisoblanadi.', 'Uzoq uchishda old va orqa g‘ildirakni yerga parallel tuting: toza qo‘nish mukofotni 25% oshiradi.'],
      ru: ['Соль твёрдая и ровная, но в рассоле сцепление падает на треть. Проезжайте лужу прямо и без газа.', 'В тестовых заездах до финиша больше всего монет собиралось здесь, и к тому же они умножаются на три.', 'В долгом полёте держите машину параллельно земле: чистое приземление увеличивает награду на 25%.'],
      en: ['Salt is hard and smooth, but brine has a third less grip. Cross each pool straight and off the gas.', 'Our finishing test runs collected the most coins here, and on this map they count three times over.', 'On long jumps keep the car parallel to the ground: a clean landing adds 25% to the reward.'],
    },
    sky: '#f3cdb2', ground: '#a98f8c', night: false,
  },
}
