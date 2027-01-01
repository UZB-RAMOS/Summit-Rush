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
  sedan: {
    about: about('sedan', 'Экономная и устойчивая. На одном баке уезжает далеко.', 'Economical and steady. Goes a long way on one tank.'),
    tip: {
      uz: 'Dashling bilan bir xil tepalikka chiqadi, lekin undan ancha tez va baki kattaroq. Benzin yetmay to‘xtab qolayotgan bo‘lsangiz, shuni oling.',
      ru: 'Берёт такие же подъёмы, что и Dashling, зато заметно быстрее, и бак у неё больше. Если вы чаще всего останавливаетесь без бензина, берите её.',
      en: 'It climbs the same grades as the Dashling but is a good deal faster and carries a bigger tank. If running dry is what usually stops you, this is the one to buy.',
    },
  },
  offroad: {
    about: about('offroad', 'Высокий пикап. Надёжен в грязи и на снегу, на асфальте неспешен.', 'A tall pickup. Dependable on mud and snow, takes its time on asphalt.'),
    tip: {
      uz: 'Arzon mashinalar ichida loy va qorda eng ishonchlisi: to‘rttala g‘ildiragi tortadi. Og‘irligi baland, shuning uchun havoda uni sekin va oldindan to‘g‘rilang.',
      ru: 'Самая надёжная из недорогих машин на грязи и снегу: тянут все четыре колеса. Центр тяжести высоко, поэтому в воздухе выравнивайте её заранее и плавно.',
      en: 'The most dependable of the cheaper cars on mud and snow, because all four wheels pull. Its weight sits high, so level it early and gently in the air.',
    },
  },
  solenne: {
    about: about('solenne', 'Длинная дуга и четыре двери. Быстро и плавно на дальние расстояния.', 'Four doors under one long arc. Fast and smooth over distance.'),
    tip: {
      uz: 'Deyarli hamma xaritada yaxshi natija beradi: tez, to‘liq yuritmali, baki ham shuncha tez mashinalar ichida kattalaridan. Bitta mashina olib, uni oxirigacha yaxshilamoqchi bo‘lsangiz, shuni tanlang.',
      ru: 'Хороша почти на любой карте: быстрая, полный привод, и бак среди таких быстрых машин один из самых больших. Если хотите купить одну машину и довести её до предела, берите эту.',
      en: 'Good on nearly every map: quick, all-wheel drive, and one of the bigger tanks among cars this fast. If you want to buy one car and take it all the way, buy this one.',
    },
  },
  karvon: {
    about: about('karvon', 'Большой внедорожник с тремя рядами окон. Большой бак, длинный ход подвески, проедет везде.', 'A big off-roader with three rows of windows. Large tank, long suspension travel, at home anywhere.'),
    tip: {
      uz: 'Loy va qorda joyidan 50% qiyalikka chiqadi, baki ham garajdagi eng kattalaridan. Tez emas va og‘ir, shuning uchun tushishda tormozni kech bosmang.',
      ru: 'В грязи и на снегу берёт с места подъём в 50%, а бак — один из самых больших в гараже. Она не быстрая и тяжёлая, поэтому на спуске тормозите заранее.',
      en: 'It climbs 50% grades from a standstill in mud and snow, and its tank is among the biggest here. It is heavy and not fast, so brake early on the way down.',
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
  monolit: {
    about: about('monolit', 'Угловатый тяжёлый внедорожник. Проедет везде, но бензина не жалеет.', 'A heavy, boxy off-roader. Gets through anything and drinks fuel doing it.'),
    tip: {
      uz: 'Sinovda Oq dovon marrasiga eng tez yetgan uch mashinaning biri. Baki kichik, shuning uchun qizil kanistrlarni o‘tkazib yubormang.',
      ru: 'Одна из трёх самых быстрых машин в тестовых заездах через Белый перевал. Бак небольшой, поэтому не пропускайте красные канистры.',
      en: 'One of the three quickest cars in our test runs over White Pass. The tank is small, so never drive past a red can.',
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
    about: about('hyper', 'Низкий клиновидный гиперкар. Полный привод, очень быстрый, не боится самых крутых подъёмов.', 'A low wedge of a hypercar. All-wheel drive, very fast, and happy on the steepest climbs.'),
    tip: {
      uz: 'Joyidan qo‘zg‘alib 100% dan tik asfaltga ham chiqadi, bunga garajdagi mashinalarning yarmidan kami qodir. Baki kichik, shuning uchun qiyalikdan oshgach gazni qo‘yib yuboring.',
      ru: 'С места берёт асфальтовый подъём круче 100%, на это способна меньше половины машин в гараже. Бак небольшой, поэтому за вершиной отпускайте газ.',
      en: 'From a standstill it climbs asphalt steeper than 100%, which fewer than half the cars here can do. The tank is small, so lift off once you are over the top.',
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
      uz: 'Garajdagi eng tejamkor mashina: sinovda sakkizta xaritaning hammasida marraga bakining kamida 63 foizi bilan yetgan. Sakrashdan keyin yumshoq qo‘nadi.',
      ru: 'Самая экономная машина в гараже: в тестовых заездах на всех восьми картах она финишировала, сохранив не меньше 63% бака. После прыжка приземляется мягко.',
      en: 'The thriftiest car in the garage: on all eight maps it crossed the line in our test runs with at least 63% of its fuel left. It lands softly after a jump.',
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
      uz: '50 km/soatga 1,4 soniyada yetadi. Shu kuch sakratgich oldida xalaqit berishi mumkin: gazni to‘liq bosmasdan kiring, aks holda oldi ko‘tarilib ketadi.',
      ru: 'До 50 км/ч — 1,4 секунды. Перед трамплином эта сила может помешать: заезжайте не на полном газу, иначе задерёт нос.',
      en: 'It reaches 50 km/h in 1.4 seconds. That much shove can hurt on a ramp: ease off the gas as you go up or the nose will lift.',
    },
  },
  zarba: {
    about: about('zarba', 'Угловатая и шумная. Сил много, бензин кончается быстро.', 'Angular and loud. Plenty of power, and the fuel goes quickly.'),
    tip: {
      uz: 'Sinovda vodiyda eng tez mashinadan bir soniyacha orqada qolgan. Baki garajdagi eng kichigi, shuning uchun birinchi navbatda bakni yaxshilang.',
      ru: 'В тестовом заезде по долине уступила самой быстрой машине около секунды. Бак — самый маленький в гараже, поэтому сначала улучшайте его.',
      en: 'In our valley test run it finished about a second behind the fastest car. It also has the smallest tank, so upgrade that first.',
    },
  },
  tovron: {
    about: about('tovron', 'Самая дорогая машина в гараже. Шестнадцать цилиндров, большой вес и длинный тормозной путь.', 'The most expensive car in the garage. Sixteen cylinders, a lot of weight and a long way to stop.'),
    tip: {
      uz: 'Ikki tonnaga yaqin og‘irlik bilan 50 km/soatdan to‘xtash 12,4 metr oladi, tezligi esa 500 km/soatgacha boradi. Tepalikdan keyin nima borligini bilmasangiz, tormozni oldinroq bosing.',
      ru: 'При весе около двух тонн торможение с 50 км/ч занимает 12,4 метра, а разгоняется она до 500 км/ч. Если не знаете, что за вершиной, тормозите заранее.',
      en: 'At nearly two tonnes it needs 12.4 metres to stop from 50 km/h, and it can reach 500 km/h. If you do not know what is over the crest, brake early.',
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
      uz: 'Sinovda qum va tuzda eng tez mashinadan 3 soniyaga ham orqada qolmagan. Kuchi bir tekis keladi, shuning uchun muzda ham boshqarish oson.',
      ru: 'В тестовых заездах по песку и соли она уступила самой быстрой машине меньше 3 секунд. Тяга ровная, поэтому она послушна даже на льду.',
      en: 'In our test runs on sand and salt it finished within 3 seconds of the fastest car. The power comes in evenly, which keeps it manageable even on ice.',
    },
  },
  libellula: {
    about: about('libellula', 'Очень лёгкая. На скорости прилипает к дороге, на малом ходу скользит.', 'Very light. Glued down at speed, slippery when slow.'),
    tip: {
      uz: '50 km/soatdan 9,1 metrda to‘xtaydi, bu garajdagi eng yaxshi natija. Lekin sekin yursangiz qanotlari ishlamaydi: loyda to‘xtab qolmang.',
      ru: 'С 50 км/ч останавливается за 9,1 метра, это лучший результат в гараже. Но на малой скорости крылья не работают: не останавливайтесь в грязи.',
      en: 'It stops from 50 km/h in 9.1 metres, the best figure in the garage. At low speed the wings do nothing, so do not come to a halt in mud.',
    },
  },
  parsek: {
    about: about('parsek', 'Длинный хвост, воздух её почти не держит. Тянут только задние колёса.', 'A long tail that slips through the air. Rear-wheel drive only.'),
    tip: {
      uz: 'Eng qimmat mashinalardan biri, lekin hamma narsada birinchi emas: asfaltda joyidan 113% qiyalikka chiqadi, qorda esa atigi 34%. Qorli tepalikni sekin emas, tezlik bilan oling.',
      ru: 'Одна из самых дорогих, но не лучшая во всём: на асфальте с места берёт подъём до 113%, а на снегу всего 34%. В снежную гору заезжайте с разгона.',
      en: 'One of the dearest cars here, yet not best at everything: from a standstill it climbs 113% on asphalt but just 34% on snow. Take snowy hills with speed, not at a crawl.',
    },
  },
  nexia: {
    about: about('nexia', 'Самая дешёвая покупка. Лёгкая, экономная, к ней легко привыкнуть.', 'The cheapest car to buy. Light, frugal and easy to get used to.'),
    tip: {
      uz: 'Birinchi yurishlardan yig‘ilgan tanga shunga yetadi. Baki Dashlingnikidan kattaroq, lekin old yuritmali: tik joyga tezlik bilan kiring.',
      ru: 'Монет с первых заездов на неё хватит. Бак больше, чем у Dashling, но привод передний: в крутую гору заезжайте с разгона.',
      en: 'The coins from your first few runs will buy it. The tank is bigger than the Dashling’s, but it is front-wheel drive, so take steep hills with speed.',
    },
  },
  gentra: {
    about: about('gentra', 'Седан с мягкой подвеской. Большой бак и спокойный ход.', 'A softly sprung sedan with a big tank and calm manners.'),
    tip: {
      uz: 'Arzon mashinalar ichida baki kattasi. Yumshoq osmasi qo‘nishda yaxshi, lekin tormozni keskin bossangiz oldi cho‘kadi: gazni oldindan qo‘yib yuboring.',
      ru: 'У неё один из самых больших баков среди дешёвых машин. Мягкая подвеска хороша на приземлении, но при резком торможении нос клюёт: отпускайте газ заранее.',
      en: 'One of the bigger tanks among the cheap cars. The soft suspension helps on landing, but brake hard and the nose dives, so lift off early.',
    },
  },
  cobalt: {
    about: about('cobalt', 'Седан с просторным багажником. Ход подвески большой, на ухабах мягко.', 'A sedan with a roomy boot. Long suspension travel keeps it smooth over rough ground.'),
    tip: {
      uz: 'Osmasining yo‘li uzun: Qizil qum va Oq dovondagi do‘nglardan keyin yumshoq qo‘nadi. Kuchi oddiy, shuning uchun avval dvigatelni yaxshilang.',
      ru: 'Ход подвески большой: после холмов Красных песков и Белого перевала она приземляется мягко. Мотор скромный, поэтому сначала улучшайте двигатель.',
      en: 'Its suspension has plenty of travel, so it lands softly after the humps of Red Sands and White Pass. Power is modest: upgrade the engine first.',
    },
  },
  malibu: {
    about: about('malibu', 'Семейный седан с турбомотором. Тянет уже с низких оборотов.', 'A family sedan with a turbo engine that pulls from low revs.'),
    tip: {
      uz: 'Turbo dvigatel past aylanishdayoq tortadi, shuning uchun tepalikda gazni bir tekis ushlab turing. Old yuritmali: loy va qorda keskin gaz g‘ildirakni bo‘sh aylantiradi.',
      ru: 'Турбомотор тянет с самых низов, поэтому в гору держите газ ровно. Привод передний: на грязи и снегу резкий газ просто крутит колёса.',
      en: 'The turbo engine pulls from low down, so hold a steady throttle uphill. It is front-wheel drive: stab the gas on mud or snow and the wheels just spin.',
    },
  },
  camaro: {
    about: about('camaro', 'Американское купе с задним приводом. Силы много, в грязи скользит.', 'An American coupe driven by its rear wheels. Lots of power, and it slides in mud.'),
    tip: {
      uz: 'Shu narxdagi mashinalardan ancha kuchli, lekin faqat orqa g‘ildiraklari tortadi. Asfaltda bemalol bosing, qor va loyda gazni sekin oching.',
      ru: 'Заметно мощнее соседей по цене, но тянут только задние колёса. На асфальте жмите смело, на снегу и в грязи открывайте газ плавно.',
      en: 'Far more powerful than its neighbours on price, but only the rear wheels pull. Go hard on asphalt and feed the gas in gently on snow and mud.',
    },
  },
  supra: {
    about: about('supra', 'Короткое шустрое купе. В воздухе быстро поворачивается.', 'A short, nimble coupe that turns quickly in the air.'),
    tip: {
      uz: 'Kalta va yengil, shuning uchun havoda aylanishi oson: trik tangasi uchun yaxshi tanlov. Aylanishni erta to‘xtating, aks holda oldi bilan qo‘nadi.',
      ru: 'Короткая и лёгкая, поэтому легко крутится в воздухе: хороший выбор ради монет за трюки. Останавливайте вращение заранее, иначе приземлитесь на нос.',
      en: 'Short and light, so it rotates easily in the air: a good pick if you are after trick coins. Stop the spin early or you will land on the nose.',
    },
  },
  cruiser: {
    about: about('cruiser', 'Высокий выносливый внедорожник. Одинаково надёжен в грязи, на снегу и песке.', 'A tall, tough off-roader. Equally dependable on mud, snow and sand.'),
    tip: {
      uz: 'Kuchi to‘rttala g‘ildirakka teng bo‘linadi, osmasining yo‘li uzun va baki katta: qiyin xaritalarni shu bilan boshlash oson. Baland, shuning uchun havoda uni oldindan to‘g‘rilang.',
      ru: 'Тяга делится между всеми колёсами поровну, ход подвески длинный, бак большой: с ней проще начинать сложные карты. Машина высокая, поэтому в воздухе выравнивайте её заранее.',
      en: 'Its power is split evenly between all four wheels, the suspension travel is long and the tank is big, which makes it a good way into the harder maps. It is tall, so level it early in the air.',
    },
  },
  escalade: {
    about: about('escalade', 'Огромный роскошный внедорожник. Большой бак и мягкая подвеска.', 'A huge, luxurious off-roader with a big tank and soft suspension.'),
    tip: {
      uz: 'Garajdagi eng og‘ir mashinalardan biri: ko‘prikda to‘xtasangiz, taxta tezroq sinadi. Tushishda gazni ertaroq qo‘yib yuboring, og‘irligi o‘zi tortadi.',
      ru: 'Одна из самых тяжёлых машин в гараже: если встать на мосту, доски сломаются быстрее. На спуске отпускайте газ раньше, вес разгонит её сам.',
      en: 'One of the heaviest cars in the garage, so bridge boards give way sooner if you stop on them. Lift off early going downhill and let the weight do the work.',
    },
  },
  m8: {
    about: about('m8', 'Тяжёлое мощное купе. Полный привод тянет и на снегу, и на мокрой дороге.', 'A heavy, powerful coupe. All-wheel drive keeps it pulling on snow and wet roads.'),
    tip: {
      uz: 'Kuchining ko‘p qismi orqaga ketadi, lekin old g‘ildiraklari ham yordam beradi: tepalikda sirpansa, gazni biroz kamaytiring, o‘zi ilashadi.',
      ru: 'Большая часть тяги идёт назад, но помогают и передние колёса: если на подъёме начала буксовать, чуть сбросьте газ, и она зацепится.',
      en: 'Most of the drive goes to the rear, but the front wheels help too: if it starts to slip on a climb, ease off a little and it will grip again.',
    },
  },
  aventador: {
    about: about('aventador', 'Клин с двенадцатью цилиндрами. Огромное крыло прижимает его к дороге на скорости.', 'A twelve-cylinder wedge. The huge wing presses it onto the road at speed.'),
    tip: {
      uz: 'Qanoti tez yurganda ishlaydi, shuning uchun uzun tekis joylarda gazni ayamang. Baki kichik: qizil kanistrlarni o‘tkazib yubormang.',
      ru: 'Крыло работает на скорости, поэтому на длинных ровных участках не жалейте газа. Бак маленький: не пропускайте красные канистры.',
      en: 'The wing works with speed, so do not spare the gas on long flat stretches. The tank is small: never drive past a red can.',
    },
  },
}
