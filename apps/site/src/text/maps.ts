import type { MapId } from '@sr/content'
import type { Text } from '../lib/i18n.ts'

interface MapText { name: Text; about: Text; look: Text; tips: Text<string[]> }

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
      uz: ['Tuproqda tishlashish asfaltdagidan beshdan bir kam. Tuproqli tepalikdan oldin tezlikni asfaltda yig‘ib oling.', 'Birinchi yog‘och ko‘prik 493-metrda: ustida to‘xtamang, sinadi. Birinchi baland ko‘prik 824-metrda. Sakratgichga 51 km/soatdan tez kirsangiz, ustidagi qimmat tangalarga chiqasiz.', 'Ikki kilometrdan o‘tsangiz, keyingi xarita, Qizil qum ochiladi.'],
      ru: ['На грунте сцепление на пятую часть ниже, чем на асфальте. Набирайте скорость на асфальте, до грунтового подъёма.', 'Первый деревянный мост — на 493-м метре: не останавливайтесь на нём, сломается. Первый высокий — на 824-м. Если влететь на трамплин быстрее 51 км/ч, попадёте наверх, к дорогим монетам.', 'Проедете два километра — откроется следующая карта, Красные пески.'],
      en: ['Dirt has a fifth less grip than asphalt. Build your speed on the asphalt, before the dirt climb.', 'The first wooden bridge is at 493 m. Do not stop on it or it will break. The first high bridge is at 824 m: hit the ramp above 51 km/h and you land on top, where the valuable coins are.', 'Get past two kilometres to unlock the next map, Red Sands.'],
    },
  },
  qum: {
    name: { uz: 'Qizil qum', ru: 'Красные пески', en: 'Red Sands' },
    about: {
      uz: 'Qatlamli qoyalar orasidagi cho‘l. Yo‘lning deyarli yarmi qum: g‘ildirak botadi, mashina sekinlashadi.',
      ru: 'Пустыня среди слоистых скал. Почти половина дороги — песок: колёса вязнут, машина теряет ход.',
      en: 'Desert between layered cliffs. Almost half of the road is sand, which drags at the wheels and eats your speed.',
    },
    look: { uz: 'Kunduz, chang ko‘tarilgan', ru: 'День, в воздухе пыль', en: 'Daytime, dust in the air' },
    tips: {
      uz: ['Qumda to‘xtab qolmang. Yurishga qarshilik asfaltdagidan uch barobardan ortiq, qayta qo‘zg‘alish qiyin.', 'Tushishlar ko‘tarilishdan tikroq, 35% gacha. Pastda qum boshlansa, mashina birdan sekinlashadi: gazni oldinroq bosing.', 'Qotgan yer deyarli asfaltdek ushlaydi. Tezlikni o‘sha joylarda yig‘ing.'],
      ru: ['Не останавливайтесь на песке. Сопротивление качению более чем втрое выше, чем на асфальте, и тронуться снова трудно.', 'Спуски круче подъёмов, до 35%. Если внизу начинается песок, машину резко тормозит: нажимайте газ заранее.', 'Плотный грунт держит почти как асфальт. Набирайте скорость на нём.'],
      en: ['Do not stop on sand. Rolling resistance is more than three times that of asphalt and getting going again is hard.', 'The descents are steeper than the climbs, up to 35%. If sand starts at the bottom it slows you sharply, so get back on the gas early.', 'Hardpan grips almost like asphalt. That is where to build speed.'],
    },
  },
  qor: {
    name: { uz: 'Oq dovon', ru: 'Белый перевал', en: 'White Pass' },
    about: {
      uz: 'Oydin tunda qorli dovon. Yo‘lning oltidan bir qismi muz: u yerda na gaz, na tormoz yaxshi ishlaydi.',
      ru: 'Заснеженный перевал в лунную ночь. Шестая часть дороги — лёд, где плохо работают и газ, и тормоз.',
      en: 'A snowbound pass on a moonlit night. A sixth of the road is ice, where neither gas nor brake does much.',
    },
    look: { uz: 'Tun, qor yog‘moqda', ru: 'Ночь, идёт снег', en: 'Night, falling snow' },
    tips: {
      uz: ['Muzda tishlashish asfaltdagidan olti barobar kam. Muzga kirishdan oldin tezlikni to‘g‘rilab oling, ustida esa pedallarga tegmang.', 'To‘liq yuritma bu yerda eng ko‘p foyda beradi. Sinovda eng tez uchta mashinaning hammasi to‘liq yuritmali edi.', 'Tushishlar 35% gacha. Qorda tormoz yo‘li uzun: cho‘qqidan sekin oshing.'],
      ru: ['На льду сцепление в шесть раз ниже, чем на асфальте. Выберите скорость до льда, а на нём не трогайте педали.', 'Полный привод здесь полезнее всего. В тестах три самые быстрые машины — все полноприводные.', 'Спуски до 35%. На снегу тормозной путь длинный: переваливайте вершину медленно.'],
      en: ['Ice has a sixth of the grip of asphalt. Settle your speed before it and leave the pedals alone while you are on it.', 'All-wheel drive helps most here. The three quickest cars in our test runs all have it.', 'Descents reach 35%. Braking on snow takes a long way, so go over the crest slowly.'],
    },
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
      uz: ['Loy eng ko‘p qarshilik beradigan yer. Gazni bosib turing, lekin g‘ildirak bo‘sh aylansa, bir lahza qo‘yib yuboring.', 'Taxtada tezlik yig‘ing: tishlashish loydagidan bir yarim barobar ko‘p.', 'Old yuritmali mashina loyda 17–19% qiyalikdan nariga chiqmaydi. Bu xaritaga to‘liq yuritma bilan keling.'],
      ru: ['Грязь сопротивляется сильнее всех покрытий. Держите газ, но если колёса буксуют, на миг отпустите.', 'Набирайте скорость на досках: сцепление там в полтора раза выше, чем в грязи.', 'Передний привод в грязи берёт с места не больше 17–19%. Приезжайте сюда на полном приводе.'],
      en: ['Mud drags harder than any other surface. Stay on the gas, but lift for a moment if the wheels just spin.', 'Build speed on the planks: they have one and a half times the grip of mud.', 'From a standstill, front-wheel drive gives up at 17–19% in mud. Come here with all-wheel drive.'],
    },
  },
  neft: {
    name: { uz: 'Neft shahri', ru: 'Нефтяной город', en: 'Oil City' },
    about: {
      uz: 'Mash’alalar yonib turgan sanoat shahri. Ho‘l asfalt, po‘lat plitalar va sinadigan ko‘priklar shu yerda.',
      ru: 'Промышленный город с горящими факелами. Мокрый асфальт, стальные плиты и хрупкие мосты.',
      en: 'An industrial city lit by gas flares. Wet asphalt, steel plates and breakable bridges.',
    },
    look: { uz: 'Tun, mayda yomg‘ir', ru: 'Ночь, морось', en: 'Night, drizzle' },
    tips: {
      uz: ['Yo‘lda 6 ta sinadigan ko‘prik bor. Ko‘prikdan oldingi tushishda tormoz bosmang: tezlik kamaysa, taxtalar yoriladi.', 'Po‘lat plitada tishlashish ho‘l asfaltdagidan ham kam. Tormozni plitaga chiqmasdan oldin bosing.', 'Eng tik ko‘tarilish oxirgi kilometrda, 3 760-metrda. Benzinni o‘shanga asrab qo‘ying.'],
      ru: ['На дороге 6 хрупких мостов. Не тормозите на спуске перед мостом: стоит потерять скорость, и доски начнут трещать.', 'На стальной плите сцепление ещё ниже, чем на мокром асфальте. Тормозите до неё.', 'Самый крутой подъём — на последнем километре, на 3 760-м метре. Приберегите для него бензин.'],
      en: ['There are 6 breakable bridges on this road. Do not brake on the way down to one: lose your speed and the planks start to crack.', 'Steel plate grips even less than wet asphalt. Do your braking before you reach it.', 'The steepest climb comes in the last kilometre, at 3,760 m. Save some fuel for it.'],
    },
  },
  tuz: {
    name: { uz: 'Tuz ko‘li', ru: 'Солёное озеро', en: 'Salt Lake' },
    about: {
      uz: 'Eng uzun va eng tez xarita: besh kilometr oq tuz va orada sho‘r suv ko‘lmaklari. To‘lqinlari baland, tezligi katta.',
      ru: 'Самая длинная и быстрая карта: пять километров белой соли с лужами рассола. Волны высокие, скорость большая.',
      en: 'The longest and fastest map: five kilometres of white salt broken by pools of brine. Tall waves and plenty of speed.',
    },
    look: { uz: 'Tong, iliq yorug‘lik', ru: 'Рассвет, тёплый свет', en: 'Dawn, warm light' },
    tips: {
      uz: ['Tuz qattiq va tekis, lekin sho‘r suvda tishlashish uchdan biriga kamayadi. Ko‘lmakni to‘g‘ri va gazsiz o‘ting.', 'Marraga yetgan sinov yurishlarida tanga eng ko‘p shu xaritada yig‘ildi, ustiga ko‘paytirgichi ham eng kattasi: ×1,45.', 'Uzoq uchishda old va orqa g‘ildirakni yerga parallel tuting: toza qo‘nish mukofotni 25% oshiradi.'],
      ru: ['Соль твёрдая и ровная, но в рассоле сцепление падает на треть. Проезжайте лужу прямо и без газа.', 'В тестовых заездах до финиша больше всего монет собиралось здесь, и множитель здесь тоже самый большой: ×1,45.', 'В долгом полёте держите машину параллельно земле: чистое приземление увеличивает награду на 25%.'],
      en: ['Salt is hard and smooth, but brine has a third less grip. Cross each pool straight and off the gas.', 'Our finishing test runs collected the most coins here, and this map also has the highest multiplier, ×1.45.', 'On long jumps keep the car parallel to the ground: a clean landing adds 25% to the reward.'],
    },
  },
  samarqand: {
    name: { uz: 'Qadimiy Samarqand', ru: 'Древний Самарканд', en: 'Ancient Samarkand' },
    about: {
      uz: 'Moviy gumbazlar, koshinli peshtoqlar va bozor rastalari oldidan o‘tadigan g‘isht yo‘l. Boshidan ochiq, yangi o‘yinchiga ham qulay.',
      ru: 'Кирпичная дорога мимо голубых куполов, изразцовых порталов и базарных рядов. Открыта с самого начала и подходит новичкам.',
      en: 'A brick road past blue domes, tiled portals and bazaar stalls. It is open from the start and friendly to new drivers.',
    },
    look: { uz: 'Tushdan keyin, iliq quyosh', ru: 'После полудня, тёплое солнце', en: 'Afternoon, warm sun' },
    tips: {
      uz: ['G‘isht yo‘l asfaltdek ushlaydi, tuproq esa sal kamroq. Tezlikni g‘ishtda yig‘ing.', 'Birinchi yog‘och ko‘prik 404-metrda, birinchi baland ko‘prik 884-metrda. Uning ustiga chiqish uchun sakratgichga 52 km/soatdan tez kiring.', 'Eng tik ko‘tarilish marra oldida, 3 448-metrda. Unga tezlik bilan kiring.'],
      ru: ['Кирпич держит как асфальт, а грунт чуть слабее. Набирайте скорость на кирпиче.', 'Первый деревянный мост — на 404-м метре, первый высокий — на 884-м. Чтобы попасть на него, влетайте на трамплин быстрее 52 км/ч.', 'Самый крутой подъём перед самым финишем, на 3 448-м метре. Подходите к нему на скорости.'],
      en: ['Brick grips like asphalt and dirt a little less, so build your speed on the brick.', 'The first wooden bridge is at 404 m and the first high one at 884 m. Hit the ramp above 52 km/h to land on it.', 'The steepest climb is just before the finish, at 3,448 m. Carry speed into it.'],
    },
  },
  shahar: {
    name: { uz: 'Tungi shahar', ru: 'Ночной город', en: 'Night City' },
    about: {
      uz: 'Osmono‘par uylar, neon belgilar va ho‘l asfaltdagi akslar. Tepaliklari baland, yo‘li tez.',
      ru: 'Небоскрёбы, неоновые вывески и отражения на мокром асфальте. Высокие холмы и быстрая дорога.',
      en: 'Skyscrapers, neon signs and reflections on wet asphalt. Tall hills and a fast road.',
    },
    look: { uz: 'Kech, neon chiroqlar', ru: 'Вечер, неоновые огни', en: 'Evening, neon lights' },
    tips: {
      uz: ['Ho‘l asfaltda tishlashish beshdan bir kam. Tormozni odatdagidan oldinroq bosing.', 'Chetdagi chiziq rangi yer turini bildiradi: moviy — ho‘l, pushti — quruq asfalt.', 'Eng tik ko‘tarilish 3 352-metrda. Benzinni o‘shanga asrang va nitroni bosib chiqing.'],
      ru: ['На мокром асфальте сцепление на пятую часть ниже. Тормозите раньше обычного.', 'Цвет линии по краю подсказывает покрытие: голубой — мокро, розовый — сухой асфальт.', 'Самый крутой подъём — на 3 352-м метре. Приберегите для него бензин и жмите нитро.'],
      en: ['Wet asphalt has a fifth less grip, so brake earlier than usual.', 'The colour of the edge line tells you the surface: blue is wet, pink is dry asphalt.', 'The steepest climb is at 3,352 m. Save some fuel for it and use nitro on the way up.'],
    },
  },
}

/** Kartadagi ikki so'z: o'yindagi xarita kartasi bilan bir xil. */
export const MOOD: Record<MapId, Text> = {
  vodiy: { uz: 'Ochiq osmon', ru: 'Ясное небо', en: 'Clear sky' },
  samarqand: { uz: 'Iliq oqshom', ru: 'Тёплый вечер', en: 'Warm evening' },
  shahar: { uz: 'Tungi yomg‘ir', ru: 'Ночной дождь', en: 'Night rain' },
  qum: { uz: 'Changli shamol', ru: 'Пыльный ветер', en: 'Dusty wind' },
  qor: { uz: 'Qor va muz', ru: 'Снег и лёд', en: 'Snow and ice' },
  botqoq: { uz: 'Nam o‘rmon', ru: 'Влажный лес', en: 'Wet forest' },
  neft: { uz: 'Kechki shafaq', ru: 'Закат', en: 'Late sunset' },
  tuz: { uz: 'Sho‘r tekislik', ru: 'Солончак', en: 'Salt flat' },
}
