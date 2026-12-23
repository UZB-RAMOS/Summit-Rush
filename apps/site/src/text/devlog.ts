import type { Text } from '../lib/i18n.ts'

export interface Post { slug: string; date: string; title: Text; lead: Text; body: Text<string[]>; picture: 'cars' | 'map' | 'photo' | 'drive' | 'tuning' }

/** Eng yangisi tepada. "## " bilan boshlangan qator — kichik sarlavha. */
export const POSTS: Post[] = [
  {
    slug: 'seven-cars-and-tuning', date: '2026-12-23', picture: 'tuning',
    title: { uz: '7 yangi mashina, tuning va xodaga tiqilgan sedan', ru: '7 новых машин, тюнинг и седан, застрявший на бревне', en: '7 new cars, tuning, and a sedan stuck on a log' },
    lead: {
      uz: 'Garajda endi 28 mashina bor, ularni bo‘yash va bezash mumkin. Yangilarining eng arzoni esa botqoqdagi xodadan o‘ta olmay, bizni ancha ushlab qoldi.',
      ru: 'В гараже теперь 28 машин, их можно красить и украшать. А самая дешёвая из новых не смогла переехать бревно на болоте.',
      en: 'The garage now holds 28 cars, and you can paint and dress them up. The cheapest of the new ones could not get over a log in the swamp.',
    },
    body: {
      uz: [
        'Yangi mashinalar asosan arzon va o‘rta narxda: ilgari City Coupe’dan keyin uzoq tanga yig‘ish kerak edi, endi birinchi yangi mashina 3 000 tangadan boshlanadi.',
        '## Xoda',
        'Har bir mashinani dasturiy haydovchi olti xaritaning hammasida marragacha haydaydi. Velkor Qadam botqoq o‘rmonning 1 090-metrida yotgan xodaga tiqilib qoldi. G‘ildirak radiusini 31 dan 32 santimetrga oshirib, og‘irlik markazini 3 santimetr pasaytirdik. Shundan keyin u uch xil massa bilan olti xaritani to‘xtamay o‘tdi.',
        '## Tuning tezlik bermaydi',
        'Bo‘yoq, oyna, disk, spoyler, neon, chiroq va kaliper rangi tangaga olinadi, lekin fizikaga tegmaydi. Buni alohida sinov tekshiradi: baland qanotli mashina bilan qanotsizining hisobi bir xil bo‘lishi shart. Aks holda do‘stingiz bilan bellashuv adolatsiz bo‘lardi.',
        'Garaj ham yangilandi: tugma va chiziqlar rangini endi mashinangizning bo‘yog‘i belgilaydi.',
      ],
      ru: [
        'Новые машины в основном недорогие: раньше после City Coupe приходилось долго копить, теперь первая новинка стоит 3 000 монет.',
        '## Бревно',
        'Каждую машину тестовая программа доводит до финиша на всех шести картах. Velkor Qadam застрял на бревне в болотном лесу, на 1 090-м метре. Мы увеличили радиус колеса с 31 до 32 сантиметров и опустили центр тяжести на 3 сантиметра. После этого он прошёл все шесть карт с тремя вариантами массы.',
        '## Тюнинг не делает быстрее',
        'Краска, стёкла, диски, спойлер, неон, фары и цвет суппортов покупаются за монеты, но физику не трогают. За этим следит отдельная проверка: расчёт машины с высоким антикрылом и без него должен совпадать. Иначе гонка с другом была бы нечестной.',
        'Гараж тоже новый: цвет кнопок и линий теперь задаёт краска вашей машины.',
      ],
      en: [
        'Most of the new cars are cheap or mid-priced. There used to be a long wait for coins after the City Coupe. Now the first new car costs 3,000.',
        '## The log',
        'A test program drives every car to the finish on all six maps. The Velkor Qadam got stuck on a log in the swamp forest, 1,090 metres in. We raised the wheel radius from 31 to 32 centimetres and lowered the centre of gravity by 3 centimetres. After that it finished all six maps with three different masses.',
        '## Tuning does not make you faster',
        'Paint, glass, wheels, spoiler, neon, lamps and caliper colour cost coins but never touch the physics. A separate test checks it: the car with the tall wing and the car without one must be simulated identically. Otherwise racing a friend would not be fair.',
        'The garage is new as well. Your car’s paint now sets the colour of its buttons and lines.',
      ],
    },
  },
  {
    slug: 'body-dents', date: '2026-12-23', picture: 'cars',
    title: { uz: 'Kuzovdagi pachoqni qanday topdik', ru: 'Как мы нашли вмятины на кузовах', en: 'How we found the dents in the bodywork' },
    lead: {
      uz: 'Ayrim mashinalarning kapoti pachoqlangandek ko‘rinardi. Ko‘z bilan qidirish yordam bermadi, shuning uchun silliqlikni o‘lchadik.',
      ru: 'Капоты некоторых машин выглядели помятыми. Искать на глаз было бесполезно, поэтому мы стали измерять гладкость.',
      en: 'Some of the bonnets looked dented. Hunting for it by eye got us nowhere, so we started measuring smoothness.',
    },
    body: {
      uz: [
        'Kuzovlar bizda rasm emas, kod: bir nechta kesim chizig‘i beriladi, ular orasidan silliq yuza tortiladi. Bitta kesim yarim santimetrga xato tursa, yorug‘lik o‘sha joyda sinadi va ko‘z buni pachoq deb o‘qiydi.',
        '## O‘lchagich: kapot ustidagi tarang ip',
        'Kapotning old o‘qdan burnigacha bo‘lgan qismini uzunasiga kesamiz va ustidan xayolan ip tortamiz. Sog‘lom kapotda ip yuzaga tegib turadi. Pachoq bo‘lsa, orada tirqish qoladi. O‘sha tirqishning chuqurligi — pachoqning o‘lchami.',
        'Eng yomon mashinada u 108 mm chiqdi. Sababi kapot bilan qanot turli formula bilan yasalgani edi: chegarada zina hosil bo‘lgan.',
        '## Natija',
        'Endi kapot va qanot bitta yuzadan olinadi, bezak qirralari yumshatildi, eshikdagi botiq va tomdagi chuqurcha olib tashlandi. 21 mashinaning hammasida kapotdagi og‘ish 3 mm dan kam. Shu o‘lchov avtomatik sinovga aylandi: keyingi o‘zgarish kuzovni buzsa, darrov bilinadi.',
      ],
      ru: [
        'Кузова у нас не картинки, а код: задаётся несколько сечений, и между ними натягивается гладкая поверхность. Стоит одному сечению сместиться на полсантиметра, и свет в этом месте ломается, а глаз видит вмятину.',
        '## Прибор: натянутая нить над капотом',
        'Мы разрезаем капот вдоль, от передней оси до носа, и мысленно натягиваем сверху нить. На ровном капоте она лежит на поверхности. Если есть вмятина, остаётся зазор. Его глубина и есть размер вмятины.',
        'У худшей машины вышло 108 мм. Причина в том, что капот и крыло строились по разным формулам: на границе получалась ступенька.',
        '## Что получилось',
        'Теперь капот и крыло берутся с одной поверхности, декоративные рёбра смягчены, впадина на двери и ямка на крыше убраны. У всех 21 машины отклонение на капоте меньше 3 мм. Измерение стало автоматической проверкой: если следующее изменение испортит кузов, мы узнаем сразу.',
      ],
      en: [
        'Our bodies are code, not pictures: we give a handful of cross-sections and a smooth surface is stretched between them. If one section is off by half a centimetre, light breaks at that spot and the eye reads it as a dent.',
        '## The gauge: a taut string over the bonnet',
        'We slice the bonnet lengthwise from the front axle to the nose and imagine a string pulled tight over the top. On a sound bonnet the string lies on the surface. A dent leaves a gap. The depth of that gap is the size of the dent.',
        'On the worst car it came to 108 mm. The bonnet and the wing were built by different formulas, which left a step where they met.',
        '## The result',
        'Bonnet and wing now come from one surface, the decorative creases are softer, and the hollow in the door and the dimple in the roof are gone. On all 21 cars the bonnet is within 3 mm. The measurement is now an automatic test, so if a later change spoils a body we will know at once.',
      ],
    },
  },
  {
    slug: 'ghosts', date: '2026-12-23', picture: 'drive',
    title: { uz: 'Arvoh video emas, pedal yozuvi', ru: 'Призрак — это не видео, а запись педалей', en: 'A ghost is not a video, it is a pedal log' },
    lead: {
      uz: 'Uch kilometrlik yurish 1 831 ta belgiga sig‘adi. Shuning uchun uni do‘stingizga oddiy havola qilib yuborish mumkin.',
      ru: 'Заезд на три километра умещается в 1 831 символ. Поэтому его можно отправить другу обычной ссылкой.',
      en: 'A three-kilometre run fits into 1,831 characters. That is why you can send it to a friend as an ordinary link.',
    },
    body: {
      uz: [
        'O‘yin fizikasi har safar bir xil ishlaydi: bir xil mashina, bir xil yo‘l va bir xil pedal bosishlar har doim bir xil yurishni beradi. Demak, yurishni saqlash uchun mashinaning har lahzadagi joyini yozish shart emas. Pedal qachon bosilgani va qachon qo‘yib yuborilgani yetarli.',
        'Sinov yurishida mashina 3 000 metrni 2 daqiqa 37 soniyada o‘tdi, pedallar holati 1 221 marta o‘zgardi. Hammasi siqilgach 1 831 belgi bo‘ldi.',
        '## Nega bu qiyin',
        'Kompyuterlar kasr sonlarni har xil yaxlitlashi mumkin. Farq juda kichik, lekin soniyasiga 120 marta takrorlansa, yarim daqiqadan keyin arvoh boshqa joyda ag‘darilib yotadi. Shuning uchun fizika kutubxonasining hamma joyda bir xil hisoblaydigan nusxasini ishlatamiz va buni alohida sinov bilan tekshiramiz.',
        '## Cheklov',
        'Mashina yoki yo‘l qoidasi o‘zgarsa, eski yozuv boshqa natija beradi. Shuning uchun har yozuvda fizika raqami bor: mos kelmasa, o‘yin arvohni noto‘g‘ri ko‘rsatgandan ko‘ra, ochmaydi.',
      ],
      ru: [
        'Физика в игре всегда работает одинаково: та же машина, та же дорога и те же нажатия дают тот же заезд. Значит, чтобы его сохранить, не нужно записывать положение машины в каждый миг. Достаточно знать, когда нажали и отпустили педаль.',
        'В тестовом заезде машина прошла 3 000 метров за 2 минуты 37 секунд, состояние педалей менялось 1 221 раз. После сжатия всё это заняло 1 831 символ.',
        '## В чём трудность',
        'Компьютеры могут по-разному округлять дробные числа. Разница крошечная, но если повторять её 120 раз в секунду, через полминуты призрак будет лежать на крыше совсем в другом месте. Поэтому мы используем версию физической библиотеки, которая везде считает одинаково, и проверяем это отдельным тестом.',
        '## Ограничение',
        'Если меняются правила машины или дороги, старая запись даст другой результат. Поэтому в каждой записи есть номер физики: если он не совпал, игра не откроет призрака, вместо того чтобы показать его неправильно.',
      ],
      en: [
        'The game’s physics always behaves the same way: the same car, road and pedal presses give the same run every time. So to save a run we do not need to record where the car was at each instant. Knowing when each pedal went down and up is enough.',
        'In a test run the car covered 3,000 metres in 2 minutes 37 seconds and the pedals changed state 1,221 times. Compressed, that came to 1,831 characters.',
        '## Why it is hard',
        'Computers can round fractions differently. The difference is tiny, but repeat it 120 times a second and half a minute later the ghost is on its roof somewhere else entirely. So we use a build of the physics library that calculates the same way everywhere, and a separate test checks that it does.',
        '## The catch',
        'If the rules for a car or a road change, an old recording gives a different result. Every recording therefore carries a physics number. When it does not match, the game declines to open the ghost instead of showing it wrongly.',
      ],
    },
  },
  {
    slug: 'bridges', date: '2026-12-23', picture: 'map',
    title: { uz: 'Ko‘priklar: tezlik uchun mukofot, xato uchun jazo emas', ru: 'Мосты: награда за скорость без наказания за ошибку', en: 'Bridges: a reward for speed, not a penalty for missing' },
    lead: {
      uz: 'Har xaritaga ayri yo‘l qo‘shdik. Tezligi yetgan ustidan o‘tadi, yetmagani tagidan, va ikkalasi ham davom etadi.',
      ru: 'На каждой карте появилась развилка. Кому хватило скорости, едет поверху, кому нет — понизу, и оба едут дальше.',
      en: 'Every map now has forks in the road. With enough speed you go over, without it you go under, and either way you keep going.',
    },
    body: {
      uz: [
        'Eng oson yechim jarlik va ustida ko‘prik bo‘lardi. Lekin jarlikka tushgan o‘yinchining yurishi tugaydi, demak ko‘prik mukofot emas, tuzoq bo‘lib qoladi. Shuning uchun pastda jarlik o‘rniga oddiy yo‘l bor.',
        '## Belgidagi raqam qayerdan',
        'Kerakli tezlik sakrash balandligidan hisoblanadi: yuqoriga chiqish uchun qancha energiya kerak bo‘lsa, shuncha tezlik. Sakratgich burchagini ham qo‘shsak, 56 dan 61 km/soatgacha chiqadi. Belgiga aynan shu raqam yoziladi.',
        '## Kanistr qayerda turadi',
        'Kanistr pastda tursa, ko‘prikni tanlagan o‘yinchi benzinsiz qolardi, ustida tursa, sekin mashina jazolanardi. Shuning uchun u ikki yo‘l qo‘shilgan joydan keyin turadi: qaysi yo‘ldan borsangiz ham, uni olasiz.',
      ],
      ru: [
        'Проще всего было бы сделать пропасть и мост над ней. Но кто упал в пропасть, тот закончил заезд, и мост превращается из награды в ловушку. Поэтому внизу не пропасть, а обычная дорога.',
        '## Откуда число на знаке',
        'Нужная скорость считается из высоты прыжка: сколько энергии требуется, чтобы подняться, столько и скорости. С учётом угла трамплина выходит от 56 до 61 км/ч. Именно это число и написано на знаке.',
        '## Где стоит канистра',
        'Если поставить канистру внизу, без бензина останется тот, кто выбрал мост, а если наверху — тот, у кого медленная машина. Поэтому она стоит после места, где дороги сходятся, и достанется вам в любом случае.',
      ],
      en: [
        'The easy option would have been a gap with a bridge over it. But a player who falls into the gap is out of the run, which turns the bridge from a reward into a trap. So there is an ordinary road underneath instead.',
        '## Where the number on the sign comes from',
        'The speed you need follows from the height of the jump: as much speed as it takes energy to climb that high. Allowing for the angle of the ramp, it works out at 56 to 61 km/h. That is the number on the sign.',
        '## Where the fuel can stands',
        'Put the can below and whoever takes the bridge runs dry. Put it on top and you punish slower cars. So it stands past the point where the two roads meet, and you get it whichever way you went.',
      ],
    },
  },
  {
    slug: 'cars-from-code', date: '2026-12-23', picture: 'cars',
    title: { uz: '21 mashinani chizmasdan, yozib yasadik', ru: '21 машина, которую не рисовали, а написали', en: '21 cars that were written, not drawn' },
    lead: {
      uz: 'O‘yinda bitta ham tayyor 3D model yo‘q. Kuzov, g‘ildirak, chiroq va salon raqamlardan yig‘iladi.',
      ru: 'В игре нет ни одной готовой 3D-модели. Кузов, колёса, фары и салон собираются из чисел.',
      en: 'There is not one ready-made 3D model in the game. Bodies, wheels, lights and interiors are assembled from numbers.',
    },
    body: {
      uz: [
        'Har mashina — bitta jadval: uzunligi, tomi qayerda ko‘tariladi, kapoti qancha egiladi, o‘qlari qayerda. Dastur shu raqamlardan yuza tortadi va o‘yin ochilganda kuzovni qurilmangizning o‘zida yasaydi.',
        '## Nega shunday',
        'Birinchidan, huquq toza: birovning modeli, chizmasi yoki skani ishlatilmagan, brendlar ham o‘ylab topilgan. Ikkinchidan, hajm kichik. Tayyor model bir necha megabayt bo‘ladi, bizda esa bitta mashinaning jadvali ikki-uch kilobayt.',
        '## Nimasi yomon',
        'Raqamni o‘zgartirib natijani darrov ko‘rmaysiz, shuning uchun xato yashirin qoladi. Kuzovdagi pachoqlar ham shundan chiqqan edi. Endi har kuzov silliqlik va g‘ildirak joyi bo‘yicha avtomatik tekshiriladi.',
      ],
      ru: [
        'Каждая машина — это таблица: длина, где поднимается крыша, как изгибается капот, где стоят оси. Программа натягивает по этим числам поверхность и собирает кузов прямо на вашем устройстве, когда открывается игра.',
        '## Почему так',
        'Во-первых, чисто с правами: чужих моделей, чертежей и сканов здесь нет, марки тоже придуманы. Во-вторых, это мало весит. Готовая модель весит несколько мегабайт, а таблица одной машины — два-три килобайта.',
        '## Что в этом плохого',
        'Меняешь число и не сразу видишь результат, поэтому ошибки прячутся. Так появились и вмятины на кузовах. Теперь каждый кузов автоматически проверяется на гладкость и на место для колёс.',
      ],
      en: [
        'Each car is a table: how long it is, where the roof rises, how far the bonnet curves, where the axles sit. The program stretches a surface over those numbers and builds the body on your own device when the game opens.',
        '## Why do it this way',
        'First, the rights are clean: nobody else’s models, drawings or scans are used, and the brands are invented too. Second, it is small. A ready-made model runs to several megabytes, while the table for one car is two or three kilobytes.',
        '## The downside',
        'You change a number and do not see the result straight away, so mistakes stay hidden. That is how the dents in the bodywork came about. Every body is now checked automatically for smoothness and wheel clearance.',
      ],
    },
  },
]
