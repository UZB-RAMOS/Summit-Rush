import { CARS, type CarKey } from '@sr/content'
import type { Text } from '../lib/i18n.ts'

/** Tavsifning o'zbekchasi o'yinning o'zidan olinadi (packages/content), tarjimasi shu yerda. */
const about = (key: CarKey, ru: string, en: string): Text => ({ uz: CARS[key].about, ru, en })

export const CAR_TEXT: Record<CarKey, { about: Text; tip: Text }> = {
  cityCoupe: {
    about: about('cityCoupe', 'Лёгкая и прощает ошибки. Первая машина.', 'Light and forgiving. Your first car.'),
    tip: {
      uz: 'Old g‘ildiraklari tortadi, shuning uchun tik joyda oldi yengillashsa, kuch yo‘qoladi. Tepalikka to‘xtamasdan, tezlik bilan chiqing. Birinchi tangalarni dvigatel va shinaga sarflang.',
      ru: 'Тянут передние колёса, поэтому на крутом подъёме, когда нос разгружается, тяга пропадает. Заезжайте в гору с разгона, не останавливаясь. Первые монеты тратьте на двигатель и шины.',
      en: 'The front wheels do the pulling, so on a steep climb you lose drive as the nose goes light. Take hills at speed and do not stop halfway. Spend your first coins on the engine and tyres.',
    },
  },
  qadam: {
    about: about('qadam', 'Старый, лёгкий и экономный седан. Небыстрый, но на одном баке уезжает далеко.', 'An old, light and thrifty saloon. Slow, but it goes a long way on one tank.'),
    tip: {
      uz: 'Dvigateli kuchsiz, shuning uchun tepalikdan oldin tezlik yig‘ing. Baki City Coupe’nikidan ancha katta: benzin tugab qolayotgan bo‘lsa, eng arzon yechim shu.',
      ru: 'Мотор слабый, поэтому набирайте скорость ещё до подъёма. Зато бак заметно больше, чем у City Coupe: если вам не хватает бензина, это самое дешёвое решение.',
      en: 'The engine is weak, so build up speed before the climb begins. The tank is much bigger than the City Coupe’s, which makes this the cheapest cure for running dry.',
    },
  },
  bekat: {
    about: about('bekat', 'Высокая посадка и мягкая подвеска. Ямы почти не чувствуются.', 'You sit high and the suspension is soft. Potholes barely register.'),
    tip: {
      uz: 'Yumshoq osmasi qo‘nishni kechiradi, lekin baland kuzovi havoda sekinroq to‘g‘rilanadi. Sakrashdan oldin gazni sal erta qo‘yib yuboring.',
      ru: 'Мягкая подвеска прощает жёсткие приземления, но высокий кузов в воздухе выравнивается медленнее. Перед прыжком отпускайте газ чуть раньше.',
      en: 'The soft suspension forgives hard landings, but the tall body is slower to level out in the air. Ease off the gas a little early before a jump.',
    },
  },
  sedan: {
    about: about('sedan', 'Экономная и устойчивая. На одном баке уезжает далеко.', 'Economical and steady. Goes a long way on one tank.'),
    tip: {
      uz: 'City Coupe bilan deyarli bir xil tepalikka chiqadi, lekin baki ancha katta. Benzin yetmay to‘xtab qolayotgan bo‘lsangiz, birinchi xarid shu bo‘lsin.',
      ru: 'Берёт почти такие же подъёмы, что и City Coupe, зато бак заметно больше. Если вы чаще всего останавливаетесь без бензина, купите её первой.',
      en: 'It climbs about the same grades as the City Coupe but carries a much bigger tank. If running dry is what usually stops you, make this your first purchase.',
    },
  },
  oqshom: {
    about: about('oqshom', 'Чёрный округлый седан с турбомотором. Хорошо тянет уже с низких оборотов.', 'A black, rounded saloon with a turbo engine. Pulls well from low revs.'),
    tip: {
      uz: 'Past aylanishda ham tortgani uchun tepalikda sekinlashib qolsangiz ham chiqib ketadi. Oldi tortadi: qorda gazni oxirigacha bosmang.',
      ru: 'Тянет с низких оборотов, поэтому выбирается, даже если на подъёме вы потеряли скорость. Привод передний: на снегу не давите газ до упора.',
      en: 'It pulls from low revs, so it keeps climbing even after you lose speed on a hill. It is front-wheel drive: on snow, do not floor it.',
    },
  },
  offroad: {
    about: about('offroad', 'Высокий пикап. Не замечает камней и грунта, на асфальте неспешен.', 'A tall pickup. Shrugs off rocks and dirt, takes its time on asphalt.'),
    tip: {
      uz: 'Arzon mashinalar ichida loy va qorda eng ishonchlisi: to‘rttala g‘ildiragi tortadi. Og‘irligi baland, shuning uchun havoda uni sekin va oldindan to‘g‘rilang.',
      ru: 'Самая надёжная из недорогих машин на грязи и снегу: тянут все четыре колеса. Центр тяжести высоко, поэтому в воздухе выравнивайте её заранее и плавно.',
      en: 'The most dependable of the cheaper cars on mud and snow, because all four wheels pull. Its weight sits high, so level it early and gently in the air.',
    },
  },
  sarbon: {
    about: about('sarbon', 'Длинный полноприводный седан. Спокойно тянет и на скользком.', 'A long all-wheel-drive saloon. Stays calm on slippery ground.'),
    tip: {
      uz: 'Sirpanchiq xaritalarga chiqishdan oldin olishga arziydi: loy va qorda narxi yaqin orqa yuritmali mashinalardan ancha tikroq joyga chiqadi. Uzun bo‘lgani uchun o‘tkir cho‘qqida qornini urib olmang.',
      ru: 'Стоит купить перед скользкими картами: в грязи и на снегу берёт подъёмы заметно круче, чем заднеприводные машины близкой цены. Машина длинная, поэтому на острых вершинах берегите днище.',
      en: 'Worth buying before the slippery maps: on mud and snow it climbs noticeably steeper grades than rear-drive cars at a similar price. It is long, so watch the belly on sharp crests.',
    },
  },
  drift: {
    about: about('drift', 'Широкое купе с задним приводом. Резко нажмёте газ — корму поведёт.', 'A wide rear-drive coupe. Stamp on the gas and the tail will slide.'),
    tip: {
      uz: 'Asfaltda juda tez, muz va loyda esa sabr talab qiladi. Gazni qisqa-qisqa bosing: g‘ildirak aylanib ketsa, tortish kamayadi.',
      ru: 'На асфальте очень быстрая, на льду и в грязи требует терпения. Нажимайте газ короткими порциями: когда колёса буксуют, тяга падает.',
      en: 'Very quick on asphalt, but ice and mud ask for patience. Feed the gas in short presses: once the wheels spin, you lose pull.',
    },
  },
  arslon: {
    about: about('arslon', 'Мускулистое купе. Мотор мощный, тяжёлый капот на подъёме прижимает нос к земле.', 'A muscle coupe. Strong engine, and the heavy nose stays down on climbs.'),
    tip: {
      uz: 'Kuchi asfaltda ishlaydi, loyda esa g‘ildirak aylanib qoladi. Birinchi navbatda shinani yaxshilang, dvigatelga keyin o‘ting.',
      ru: 'Мощность работает на асфальте, а в грязи колёса буксуют. Сначала улучшайте шины, двигатель потом.',
      en: 'The power works on asphalt, but in mud the wheels just spin. Upgrade the tyres first and leave the engine for later.',
    },
  },
  solenne: {
    about: about('solenne', 'Длинная дуга и четыре двери. Быстро и плавно на дальние расстояния.', 'Four doors under one long arc. Fast and smooth over distance.'),
    tip: {
      uz: 'Deyarli hamma xaritada yaxshi natija beradi: tez, to‘liq yuritmali va baki katta. Bitta mashina olib, uni oxirigacha yaxshilamoqchi bo‘lsangiz, shuni tanlang.',
      ru: 'Хороша почти на любой карте: быстрая, полный привод, большой бак. Если хотите купить одну машину и довести её до предела, берите эту.',
      en: 'Good on nearly every map: quick, all-wheel drive, big tank. If you want to buy one car and take it all the way, buy this one.',
    },
  },
  karvon: {
    about: about('karvon', 'Большой внедорожник с тремя рядами окон. Большой бак, длинный ход подвески, проедет везде.', 'A big off-roader with three rows of windows. Large tank, long suspension travel, at home anywhere.'),
    tip: {
      uz: 'Sinov haydovchisi vodiy, qum va qorda deyarli hammadan oldin yetgan. Og‘ir, shuning uchun tushishda tormozni kech bosmang.',
      ru: 'У тестового водителя в долине, на песке и на снегу почти всех опережает. Машина тяжёлая, поэтому на спуске тормозите заранее.',
      en: 'Our test driver beat almost everything with it in the valley, on sand and on snow. It is heavy, so brake early on the way down.',
    },
  },
  regent: {
    about: about('regent', 'Длинный тяжёлый лимузин. Мягко глотает неровности, на спуске тормозит неохотно.', 'A long, heavy limousine. Soaks up rough ground, slow to stop downhill.'),
    tip: {
      uz: 'Og‘irligi tushishda uni o‘zi tezlashtiradi. Cho‘qqidan o‘tishingiz bilan gazni qo‘yib yuboring: ham benzin tejaladi, ham pastda tormoz yetadi.',
      ru: 'На спуске вес разгоняет её сам. Отпускайте газ сразу за вершиной: и бензин сбережёте, и внизу хватит тормозов.',
      en: 'Its weight does the accelerating on the way down. Lift off as soon as you crest the hill: you save fuel and still have brakes at the bottom.',
    },
  },
  chaqmoq: {
    about: about('chaqmoq', 'Короткое спортивное купе. Послушно в поворотах, быстро вращается в воздухе.', 'A short sports coupe. Eager to turn and quick to rotate in the air.'),
    tip: {
      uz: 'Qisqa kuzovi havoda tez aylanadi: tangali trik qilish uchun qulay. Shu sababli gazni uzoq bosib tursangiz, orqasiga ag‘darilib ketadi.',
      ru: 'Короткий кузов быстро вращается в воздухе, удобно зарабатывать на трюках. По той же причине с долго зажатым газом она опрокидывается назад.',
      en: 'The short body rotates quickly in the air, which makes it a good car for trick coins. For the same reason, holding the gas too long will flip it over backwards.',
    },
  },
  monolit: {
    about: about('monolit', 'Угловатый тяжёлый внедорожник. Проедет везде, но бензина не жалеет.', 'A heavy, boxy off-roader. Gets through anything and drinks fuel doing it.'),
    tip: {
      uz: 'Botqoq o‘rmon va Oq dovonda sinov haydovchisi marraga eng tez yetgan mashinalardan biri. Baki kichik, shuning uchun qizil kanistrlarni o‘tkazib yubormang.',
      ru: 'В Болотном лесу и на Белом перевале это одна из самых быстрых машин у нашего тестового водителя. Бак небольшой, поэтому не пропускайте красные канистры.',
      en: 'One of the quickest cars in our test runs through Swamp Forest and White Pass. The tank is small, so never drive past a red can.',
    },
  },
  sado: {
    about: about('sado', 'Купе с длинным капотом. Мотор любит высокие обороты, управление мягкое.', 'A long-bonnet coupe. The engine loves revs, the handling is gentle.'),
    tip: {
      uz: 'Dvigateli yuqori aylanishda ochiladi: tepalik oldidan gazni ertaroq bosing. Loyda orqa g‘ildiraklar yolg‘iz qoladi, tezlikni yo‘qotmang.',
      ru: 'Двигатель раскрывается на высоких оборотах: перед подъёмом нажимайте газ раньше. В грязи тянут только задние колёса, поэтому не теряйте скорость.',
      en: 'The engine wakes up at high revs, so get on the gas well before the hill. In mud only the rear wheels are pulling: keep your momentum.',
    },
  },
  hyper: {
    about: about('hyper', 'Низкий клиновидный гиперкар. Полный привод, очень быстрый, но не любит высоких камней.', 'A low wedge of a hypercar. All-wheel drive and very fast, but no friend of tall rocks.'),
    tip: {
      uz: 'Joyidan qo‘zg‘alib eng tik qiyaliklarga chiqadiganlardan biri. Tagi past: tosh va xodalarga sekin kiring yoki ustidan sakrab o‘ting.',
      ru: 'С места берёт одни из самых крутых подъёмов. Клиренс маленький: на камни и брёвна заезжайте медленно или перепрыгивайте их.',
      en: 'From a standstill it climbs some of the steepest grades in the garage. It sits low, so creep over rocks and logs or jump them.',
    },
  },
  palladio: {
    about: about('palladio', 'Тяжёлое и мощное купе. Тянут все четыре колеса, бак большой.', 'A heavy, powerful coupe. All four wheels pull and the tank is big.'),
    tip: {
      uz: 'Uzun xaritalar uchun: og‘ir, lekin to‘liq yuritmasi va katta baki marragacha yetkazadi. Sho‘r suv va ho‘l asfaltda ham o‘zini yo‘qotmaydi.',
      ru: 'Машина для длинных карт: тяжёлая, но полный привод и большой бак довозят до финиша. Не теряется ни в рассоле, ни на мокром асфальте.',
      en: 'One for the long maps: heavy, but all-wheel drive and a big tank see it to the finish. Brine and wet asphalt do not upset it.',
    },
  },
  fiamma: {
    about: about('fiamma', 'Лёгкая и проворная. Быстрее всех вращается в воздухе, создана для трюков.', 'Light and agile. The fastest spinner in the air, built for tricks.'),
    tip: {
      uz: 'Aylanish uchun gazni havoga chiqqandan keyin bosib turing va yerga yaqinlashganda qo‘yib yuboring. Bitta to‘liq aylanish 200 tanga, ikkinchisi yana 500.',
      ru: 'Чтобы сделать сальто, держите газ после отрыва и отпустите перед землёй. Один полный оборот даёт 200 монет, второй — ещё 500.',
      en: 'To flip, hold the gas once you are airborne and let go as the ground comes up. One full turn pays 200 coins, a second adds 500 more.',
    },
  },
  vetta: {
    about: about('vetta', 'Компактное трековое купе. Большое крыло прижимает его в поворотах и на подъёмах.', 'A compact track coupe. The big wing presses it down on bends and climbs.'),
    tip: {
      uz: 'Qanot tezlikda ishlaydi: qancha tez bo‘lsangiz, shina shuncha qattiq ushlaydi. Tormoz yo‘li qisqa, shuning uchun ko‘prik oldida tezlikni oxirigacha ushlash mumkin.',
      ru: 'Крыло работает на скорости: чем быстрее едете, тем цепче шины. Тормозной путь короткий, так что скорость перед мостом можно держать до последнего.',
      en: 'The wing works with speed: the faster you go, the harder the tyres bite. It stops short, so you can carry pace right up to a bridge.',
    },
  },
  serenat: {
    about: about('serenat', 'Огромное тихое купе. Самая мягкая подвеска, на спусках вес не чувствуется.', 'A vast, quiet coupe. The softest suspension here, and it hides its weight downhill.'),
    tip: {
      uz: 'Garajdagi eng katta bak shunda. Sinovda oltita xaritaning uchtasida marraga eng ko‘p benzin bilan yetgan. Sakrashdan keyin yumshoq qo‘nadi.',
      ru: 'Самый большой бак в гараже. В тестовых заездах на трёх картах из шести она финишировала с самым большим остатком бензина. После прыжка приземляется мягко.',
      en: 'It has the biggest tank in the garage. On three of the six maps it crossed the line with more fuel left than any other car. It lands softly after a jump.',
    },
  },
  piuma: {
    about: about('piuma', 'Лёгкий гиперкар. На скорости прилипает к дороге.', 'A light hypercar that sticks to the road at speed.'),
    tip: {
      uz: 'Yengil va orqa yuritmali: loy va qorda sekin boshlaydi, tezlashgach esa qanoti yordam beradi. Asfalt va tuz kabi qattiq yo‘lda haydash osonroq.',
      ru: 'Лёгкая и заднеприводная: на грязи и снегу трогается неохотно, но на скорости помогает прижимная сила. Легче всего с ней на твёрдой дороге: на асфальте и соли.',
      en: 'Light and rear-driven: slow to get going on mud and snow, but downforce helps once it is moving. Easiest to drive on hard ground such as asphalt and salt.',
    },
  },
  vespero: {
    about: about('vespero', 'Полноприводный гиперкар. Срывается с места, а управляется мягко.', 'An all-wheel-drive hypercar. Leaps off the line, stays gentle to steer.'),
    tip: {
      uz: 'Yuzga 2,4 soniyada yetadi. Shu kuch sakratgich oldida xalaqit berishi mumkin: gazni to‘liq bosmasdan kiring, aks holda oldi ko‘tarilib ketadi.',
      ru: 'До сотни — 2,4 секунды. Перед трамплином эта сила может помешать: заезжайте не на полном газу, иначе задерёт нос.',
      en: 'It reaches 100 km/h in 2.4 seconds. That much shove can hurt on a ramp: ease off the gas as you go up or the nose will lift.',
    },
  },
  zarba: {
    about: about('zarba', 'Угловатая и шумная. Сил много, бензин кончается быстро.', 'Angular and loud. Plenty of power, and the fuel goes quickly.'),
    tip: {
      uz: 'Joyidan qo‘zg‘alib eng tik asfaltga aynan shu chiqadi. Baki garajdagi eng kichigi, shuning uchun birinchi navbatda bakni yaxshilang.',
      ru: 'Именно она с места берёт самый крутой асфальтовый подъём. Бак — самый маленький в гараже, поэтому сначала улучшайте его.',
      en: 'From a standstill it climbs the steepest asphalt of any car here. It also has the smallest tank, so upgrade that first.',
    },
  },
  tovron: {
    about: about('tovron', 'Тяжёлый гиперкар с шестнадцатью цилиндрами. Один из самых быстрых до сотни, тормозной путь длинный.', 'A heavy sixteen-cylinder hypercar. Among the quickest to 100 km/h, and slow to stop.'),
    tip: {
      uz: 'Ikki tonnaga yaqin og‘irlik bilan 100 km/soatdan to‘xtash 43 metr oladi. Tepalikdan keyin nima borligini bilmasangiz, tormozni oldinroq bosing.',
      ru: 'При весе около двух тонн торможение со 100 км/ч занимает 43 метра. Если не знаете, что за вершиной, тормозите заранее.',
      en: 'At nearly two tonnes it needs 43 metres to stop from 100 km/h. If you do not know what is over the crest, brake early.',
    },
  },
  trassa: {
    about: about('trassa', 'Только для гонок. Лёгкая, жёсткая, с крыльями, которые прижимают сильнее почти всех.', 'For racing only. Light, stiff, with wings that press harder than almost any other.'),
    tip: {
      uz: 'Kunlik trassa kabi qisqa va tez yo‘llar uchun. Osmasi qattiq: baland sakrashdan keyin ikkala g‘ildirakka teng qo‘nmasangiz, sakrab ketadi.',
      ru: 'Для коротких быстрых дорог, например для трассы дня. Подвеска жёсткая: если после прыжка приземлиться не на обе оси, машина отскочит.',
      en: 'Made for short, fast roads such as the daily track. The suspension is stiff: land on one axle after a big jump and it will bounce.',
    },
  },
  impuls: {
    about: about('impuls', 'Ровная тяга и точное управление. Тяжёлая, но тянут все четыре колеса.', 'Seamless pull and precise handling. Heavy, but all four wheels are strong.'),
    tip: {
      uz: 'Sinov haydovchisi qor, loy va tuzda aynan shu mashinada eng yaxshi vaqtlarni ko‘rsatgan. Kuchi bir tekis keladi, shuning uchun muzda ham boshqarish oson.',
      ru: 'На снегу, в грязи и на соли тестовый водитель показал на ней одни из лучших результатов. Тяга ровная, поэтому она послушна даже на льду.',
      en: 'It set some of the best test times on snow, mud and salt. The power comes in evenly, which keeps it manageable even on ice.',
    },
  },
  libellula: {
    about: about('libellula', 'Лёгкая, как стрекоза. На скорости прилипает к дороге, на малом ходу скользит.', 'Light as a dragonfly. Glued down at speed, slippery when slow.'),
    tip: {
      uz: '100 km/soatdan 32 metrda to‘xtaydi, bu garajdagi eng yaxshi natija. Lekin sekin yursangiz qanotlari ishlamaydi: loyda to‘xtab qolmang.',
      ru: 'Со 100 км/ч останавливается за 32 метра, это лучший результат в гараже. Но на малой скорости крылья не работают: не останавливайтесь в грязи.',
      en: 'It stops from 100 km/h in 32 metres, the best figure in the garage. At low speed the wings do nothing, so do not come to a halt in mud.',
    },
  },
  parsek: {
    about: about('parsek', 'Самая дорогая машина в гараже. Длинный хвост, тянут только задние колёса.', 'The most expensive car in the garage. Long tail, rear-wheel drive only.'),
    tip: {
      uz: 'Narxi eng baland, lekin hamma narsada birinchi emas: joyidan faqat 70% gacha qiyalikka chiqadi. Tepalikni sekin emas, tezlik bilan oling.',
      ru: 'Самая дорогая, но не лучшая во всём: с места берёт подъём только до 70%. Заезжайте в гору с разгона, а не на малом ходу.',
      en: 'The highest price does not make it best at everything: from a standstill it manages grades up to 70% only. Take hills with speed, not at a crawl.',
    },
  },
}
