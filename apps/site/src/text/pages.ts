import { BRAND } from '@sr/content'
import type { Text } from '../lib/i18n.ts'
import { IS_LIVE, OWNER, SERVER_PLACE, TELEGRAM } from '../owner.ts'

export interface Section { h?: string; p?: string[]; list?: string[] }
export interface Doc { title: string; description: string; h1: string; lead: string; sections: Section[] }

const B = BRAND.name
const tg = `<a href="${TELEGRAM}" rel="me noopener">@${OWNER.telegram}</a>`
const place = (h: string, p: string): Section[] => (IS_LIVE ? [{ h, p: [p] }] : [])
export const UPDATED = '2026-12-25'
export const UPDATED_LABEL: Text = { uz: 'Oxirgi o‘zgarish:', ru: 'Последнее изменение:', en: 'Last updated:' }

export const ABOUT: Text<Doc> = {
  uz: {
    title: 'O‘yinni kim yasagan', description: `${B} o‘yinini kim va qanday yasayotgani, sun’iy intellekt qayerda yordam bergani va nimalar hali sinalmagani.`,
    h1: 'O‘yinni kim yasagan', lead: `${B} ustida bir kishi ishlaydi: ${OWNER.name}. G‘oya, talablar, sinov va qarorlar undan.`,
    sections: [
      { h: 'Sun’iy intellektning ulushi', p: ['Kod, kuzov shakllari, ovozlar va shu saytdagi matnlar Claude dasturlash agenti yordamida yozilgan. Buni yashirmaymiz: o‘yin qanday yasalganini bilish sizning haqingiz.', 'Har bir bosqichda natijani odam ko‘rib chiqadi va keyingisiga ruxsat beradi.'] },
      { h: 'Ishlash tartibi', list: ['Avval dizayn hujjati, keyin bitta mashina va bitta xaritali prototip.', 'Mashina, xarita va qoidalar shundan keyin, bittalab qo‘shiladi.', 'Fizika 30 mashinaning hammasi sakkizta xaritaning hammasida marragacha yetishi bilan tekshiriladi. Bu sinovni dasturiy haydovchi o‘tkazadi.', 'Bir xil yurish har xil brauzerda bir xil natija berishi alohida sinovdan o‘tadi.'] },
      { h: 'Qo‘llanmadagi raqamlar qayerdan', p: ['Tezlanish, tormoz yo‘li, qiyalik foizi va xaritadagi vaqtlar o‘yinning o‘z fizikasida o‘lchangan. Mashinani odam emas, dastur haydagan: u ehtiyotkor, 76 km/soatdan keyin gazni qo‘yib yuboradi. Siz undan ancha tez yurishingiz mumkin.'] },
      { h: 'Hali tekshirilmagan narsalar', list: ['O‘yin haqiqiy telefonlarda hali keng sinalmagan, faqat ularning kompyuterdagi taqlidida.', 'Gamepad kodi yozilgan, lekin haqiqiy pultda sinalmagan.', 'Rus va ingliz tilidagi menyularni shu tilda gaplashadigan odam hali o‘qib chiqmagan.', 'Server yuzlab odam bir vaqtda kirganda sinalmagan.'] },
    ],
  },
  ru: {
    title: 'Кто делает игру', description: `Кто и как делает ${B}, где помогал искусственный интеллект и что ещё не проверено.`,
    h1: 'Кто делает игру', lead: `Над ${B} работает один человек, ${OWNER.name}. Идея, требования, проверка и решения — его.`,
    sections: [
      { h: 'Что сделал искусственный интеллект', p: ['Код, формы кузовов, звуки и тексты этого сайта написаны с помощью Claude, агента для программирования. Мы этого не скрываем: вы вправе знать, как сделана игра.', 'После каждого этапа результат смотрит человек и решает, идти ли дальше.'] },
      { h: 'Как идёт работа', list: ['Сначала документ с замыслом, потом прототип с одной машиной и одной картой.', 'Машины, карты и правила добавлялись уже после него, по очереди.', 'Физика проверяется так: каждая из 30 машин должна доехать до финиша на каждой из восьми карт. Ведёт их тестовая программа.', 'Отдельная проверка следит, чтобы один и тот же заезд в разных браузерах давал одинаковый результат.'] },
      { h: 'Откуда цифры в руководстве', p: ['Разгон, тормозной путь, процент подъёма и время на картах измерены в физике самой игры. За рулём был не человек, а программа: она осторожна и отпускает газ после 76 км/ч. Вы можете ехать намного быстрее.'] },
      { h: 'Что ещё не проверено', list: ['На настоящих телефонах игру ещё мало испытывали, в основном на их имитации в компьютере.', 'Геймпад поддерживается в коде, но с настоящим устройством не проверен.', 'Русские и английские меню ещё не вычитывал носитель языка.', 'Сервер не проверен под нагрузкой, когда заходят сотни людей сразу.'] },
    ],
  },
  en: {
    title: 'Who makes the game', description: `Who is making ${B} and how, where AI helped, and what has not been tested yet.`,
    h1: 'Who makes the game', lead: `${B} is one person’s project: ${OWNER.name}. The idea, the requirements, the testing and the decisions are theirs.`,
    sections: [
      { h: 'What AI did', p: ['The code, body shapes, sounds and the text on this site were written with Claude, an AI coding agent. We say so openly, because you have a right to know how the game was made.', 'A person reviews the result after every stage and decides whether to go on.'] },
      { h: 'How the work goes', list: ['First a design document, then a prototype with one car and one map.', 'Cars, maps and rules came after that, one at a time.', 'The physics is checked by driving each of the 30 cars to the finish on each of the eight maps. A test driver program does that.', 'A separate check makes sure the same run gives the same result in different browsers.'] },
      { h: 'Where the guide numbers come from', p: ['Acceleration, braking distance, climbable grade and map times were measured in the game’s own physics. The driver was a program, not a person. It is cautious and lifts off the gas above 76 km/h, so you can go a good deal faster.'] },
      { h: 'What is not tested yet', list: ['The game has had little testing on real phones so far, mostly on simulated ones.', 'Gamepad support is written but not tried with a physical controller.', 'No native speaker has proofread the Russian and English menus yet.', 'The server has not been tested with hundreds of people signing in at once.'] },
    ],
  },
}

export const CONTACT: Text<Doc> = {
  uz: {
    title: 'Aloqa', description: 'Xato topdingizmi yoki taklifingiz bormi? Muallifga Telegram orqali yozing.', h1: 'Muallifga yozish',
    lead: `Telegram: ${tg}`,
    sections: [
      { h: 'Xato topsangiz', p: ['Shularni yozsangiz, tezroq tuzatiladi:'], list: ['qurilma va brauzer nomi (masalan, Redmi Note 12, Chrome);', 'qaysi mashina, qaysi xarita, necha metrda;', 'nima kutgandingiz va nima bo‘ldi;', 'ekran rasmi yoki video, iloji bo‘lsa.'] },
      { h: 'O‘yin sekin ishlasa', p: ['“Sozlash” oynasidagi FPS sonini ham yozing. O‘sha yerda grafikani “Past” qilib, yana bir marta sinab ko‘ring va ikkala sonni yuboring.'] },
      { h: 'Matbuot va blogerlar', p: ['Rasm, belgi va qisqa tavsif <a href="/uz/press/">matbuot uchun sahifada</a>. Ruxsat so‘rash shart emas.'] },
    ],
  },
  ru: {
    title: 'Связь', description: 'Нашли ошибку или есть предложение? Напишите автору в Telegram.', h1: 'Написать автору',
    lead: `Telegram: ${tg}`,
    sections: [
      { h: 'Если нашли ошибку', p: ['С этими сведениями исправим быстрее:'], list: ['устройство и браузер (например, Redmi Note 12, Chrome);', 'какая машина, какая карта, на каком метре;', 'чего вы ждали и что произошло;', 'снимок экрана или видео, если есть.'] },
      { h: 'Если игра тормозит', p: ['Напишите число FPS из окна «Настройки». Затем там же выберите графику «Низко», попробуйте ещё раз и пришлите оба числа.'] },
      { h: 'Прессе и блогерам', p: ['Изображения, логотип и краткое описание — <a href="/ru/press/">на странице для прессы</a>. Спрашивать разрешения не нужно.'] },
    ],
  },
  en: {
    title: 'Contact', description: 'Found a bug or have a suggestion? Write to the developer on Telegram.', h1: 'Write to the developer',
    lead: `Telegram: ${tg}`,
    sections: [
      { h: 'If you found a bug', p: ['It gets fixed faster if you include:'], list: ['your device and browser (for example Redmi Note 12, Chrome);', 'which car, which map and at what distance;', 'what you expected and what happened;', 'a screenshot or video if you have one.'] },
      { h: 'If the game runs slowly', p: ['Send the FPS number from the “Settings” panel. Then set graphics to “Low” there, try once more, and send both numbers.'] },
      { h: 'Press and creators', p: ['Pictures, the logo and a short description are on the <a href="/en/press/">press page</a>. You do not need to ask permission.'] },
    ],
  },
}

export const PRIVACY: Text<Doc> = {
  uz: {
    title: 'Maxfiylik siyosati', description: 'Qanday ma’lumot saqlanadi, qayerda turadi va uni qanday o‘chirish mumkin.', h1: 'Maxfiylik siyosati',
    lead: 'Qisqasi: reklama, statistika va kuzatuv cookie’lari yo‘q. Akkaunt ixtiyoriy: u uchun faqat login va parol kerak, telefon raqami ham, email ham so‘ralmaydi. Serverga faqat o‘zingiz foydalangan narsa uchun kerakli ma’lumot boradi.',
    sections: [
      { h: 'Brauzeringizda nima saqlanadi', p: ['O‘yin quyidagilarni brauzeringizning mahalliy xotirasiga (localStorage) yozadi. Akkauntsiz va yolg‘iz o‘ynaganda ular qurilmangizdan chiqmaydi:'], list: ['tangalar, olmoslar va darajangiz, mashinalar, yaxshilash darajalari, tuning va tanlangan xarita;', 'vazifalar uchun hisob (jami masofa, sakrashlar, eng katta tezlik kabi), oxirgi kunlik sovg‘a olingan kun va kunlik trassadagi urinishlaringiz soni;', 'har xaritadagi rekord masofa va o‘sha yurishning tugma bosishlar yozuvi (arvoh);', 'ovoz, grafika va arvoh sozlamalari;', 'onlayn ismingiz, reytingga rozi yoki yo‘qligingiz va reytingdagi natijangizni yangilash uchun tasodifiy kalit;', 'tanlangan til va shu qurilmada ochilgan akkauntlar: logini va paroldan hisoblangan iz (parolning o‘zi emas);', 'do‘stlar bo‘limini yoqqan bo‘lsangiz, uning alohida tasodifiy kaliti.'] },
      { p: ['Bu ma’lumot o‘yin ishlashi uchun zarur, shuning uchun alohida rozilik so‘ralmaydi.'] },
      { h: 'Akkaunt', p: ['Akkauntsiz ham o‘ynash mumkin. Akkaunt ochsangiz, tanga va mashinalaringiz boshqa qurilmada ham chiqishi uchun serverda quyidagilar saqlanadi:'], list: ['login: uni o‘zingiz o‘ylab topasiz va u boshqa hech kimda bo‘lmaydi. Do‘stlaringiz va siz kod bilan kirgan xonadagilar uni ko‘radi, shuning uchun ism-familiyangizni yozmang;', 'paroldan hisoblangan iz: parolning o‘zi qurilmangizdan chiqmaydi, uni biz ham bilmaymiz;', 'yutuqlaringiz: tanga, mashina, tuning, rekordlar, eng yaxshi yurish yozuvlari, onlayn ismingiz va do‘stlar bo‘limining kaliti (do‘stlaringiz boshqa qurilmada ham chiqishi uchun);', 'akkauntga kirilgan qurilmalarning tasodifiy belgisidan hisoblangan iz va oxirgi kirgan kuningiz.'] },
      { p: ['Qurilma qayta kirganda uni tanish uchun server brauzerga bitta cookie qo‘yadi. Unda faqat tasodifiy belgi bor, u boshqa saytlarda ishlamaydi va sizni kuzatmaydi. O‘yinning GitHub Pages’dagi nusxasida shu belgi cookie emas, brauzer xotirasida turadi. IP manzil parolni terib topishga urinishlarni to‘xtatish uchun xotirada qisqa vaqt turadi, diskka yozilmaydi.', 'Parolni unutsangiz, uni tiklab bera olmaymiz: email yoki telefon yo‘q, shuning uchun egasini tekshirib ham bo‘lmaydi. “Akkauntni o‘chirish” tugmasi yozuvni serverdan darhol o‘chiradi. Serverda faqat uning tasodifiy raqami qoladi: boshqa qurilmangizdagi nusxa akkauntni qayta ochib yubormasligi uchun. Ikki yil kirmasangiz, akkaunt o‘zi ham o‘chadi.', 'Server yozuvni yo‘qotib qo‘ysa, akkaunt o‘yinni o‘sha qurilmada keyingi ochganingizda undagi nusxadan o‘zi tiklanadi.'] },
      { h: 'Do‘stni chaqirish havolasi', p: ['Havola ichida faqat yurish yozuvi bo‘ladi: xarita, mashina, qism darajalari, masofa va pedal bosilgan vaqtlar. Ismingiz yoki qurilmangiz haqida hech narsa yo‘q. Uni kimga yuborishni o‘zingiz tanlaysiz.'] },
      { h: 'Onlayn poyga', p: ['Akkauntdan tashqari, o‘yin serverga faqat “Onlayn” yoki “Kunlik trassa” oynasini ochganingizda, reytingga natija yuborganda va do‘stlar bo‘limi yoqilgan bo‘lsa, o‘yin ochiq turganda ulanadi. Poyga paytida serverga quyidagilar boradi, xonadagilar ularning ko‘rinadigan qismini ko‘radi:'], list: ['o‘yin tayyor so‘zlardan tuzgan ism (masalan, “Quvnoq Lochin 456”): haqiqiy ism yozib bo‘lmaydi;', 'mashinangiz, uning darajalari va tuningi;', 'mashinaning yo‘ldagi joyi, soniyasiga 20 marta;', 'marrada pedal bosishlar yozuvi: tez poygada server natijani shu bilan tekshiradi;', 'olti tayyor iboradan qaysi birini bosganingiz.'] },
      { p: ['Bular server xotirasida faqat xona ochiq turganda bo‘ladi va diskka yozilmaydi. IP manzilingiz ulanish davomida bitta joydan juda ko‘p ulanishni to‘xtatish uchun ishlatiladi, u ham saqlanmaydi.'] },
      { h: 'Kunlik trassaning umumiy reytingi', p: ['Natijangiz reytingga faqat “Natijam reytingga yuborilsin” belgisini o‘zingiz qo‘ysangiz yuboriladi. Unda onlayn ismingiz, masofa, vaqt va yurish yozuvi turadi; boshqalar shu yozuv bilan bellasha oladi. Tasodifiy kalitingizning o‘zi emas, undan hisoblangan iz saqlanadi. Hammasi 7 kundan keyin o‘chadi.', `Belgini olib tashlasangiz, keyingi natijalar yuborilmaydi. Yuborilganini muddatidan oldin o‘chirish uchun reytingdagi ismingizni yozib yuboring: ${tg}.`] },
      { h: 'Do‘stlar bo‘limi', p: ['Bu bo‘limni o‘zingiz yoqmaguningizcha u haqida serverga hech narsa yozilmaydi. Yoqsangiz, serverda quyidagilar saqlanadi:'], list: ['sizga berilgan olti belgili kod, onlayn ismingiz, akkauntingiz bo‘lsa logini va qurilmangizdagi kalitdan hisoblangan iz (kalitning o‘zi emas);', 'tanlangan mashinangiz, xaritalardagi rekord masofalaringiz va oxirgi kirgan kuningiz;', 'do‘stlaringiz ro‘yxati, ular bilan poygalar hisobi, yuborilgan va olingan sovg‘alar;', 'javob kutayotgan va rad etilgan so‘rovlar.'] },
      { p: ['Do‘stlaringiz loginingiz (akkauntsiz bo‘lsangiz, onlayn ismingiz), kodingiz, mashinangiz, rekordlaringiz, oxirgi kirgan kuningiz va hozir garajda, yo‘lda yoki poygada ekaningizni ko‘radi. Boshqalar ko‘rmaydi: ro‘yxatga faqat ikki tomon rozi bo‘lsa qo‘shiladi. “Bo‘limni o‘chirish” tugmasi bularning hammasini serverdan va do‘stlaringiz ro‘yxatidan darhol o‘chiradi. 180 kun kirmasangiz, o‘zi ham o‘chadi.'] },
      ...place('Server qayerda', `Sayt, o‘yin va onlayn server bitta joyda turadi: ${SERVER_PLACE.uz}.`),
      { h: 'Server jurnali', p: ['Saytni tarqatadigan xosting xizmati, boshqa har qanday saytdagi kabi, texnik jurnal yuritishi mumkin: IP manzil, vaqt, ochilgan sahifa va brauzer turi. Bu hujumlardan himoya uchun kerak. Biz undan odamlarni kuzatish uchun foydalanmaymiz.'] },
      { h: 'Uchinchi tomonlar', p: ['Sahifalar boshqa serverlardan hech narsa yuklamaydi: shrift, rasm va kod shu saytning o‘zida. Telegram havolasini bossangiz, u yerda Telegram qoidalari ishlaydi.'] },
      { h: 'Bolalar', p: ['O‘yinni bolalar ham o‘ynashi mumkin. Shuning uchun ism, yosh, manzil, telefon yoki email so‘ralmaydi, loginni faqat do‘stlar va kod bilan ochilgan xonadagilar ko‘radi, notanishlar poygasi va reytingda esa u chiqmaydi, onlayn poygada esa erkin matn yozib bo‘lmaydi: faqat tayyor ism va tayyor iboralar. Do‘stlar bo‘limida ham yozishma yo‘q, notanish odam esa kodingizni bilmasa yoki siz bilan bitta xonada bo‘lmasa, so‘rov yubora olmaydi.', 'Pullik Premium va beshta pullik mashina o‘yin ichida karta bilan sotilmaydi: kod muallifdan Telegram orqali olinadi. Bolalar ularni faqat ota-onasi ruxsati bilan olsin. Serverda akkaunt yonida faqat Premium ochilgan oylar va olingan mashinalar nomi saqlanadi, to‘lov ma’lumoti saqlanmaydi.'] },
      { h: 'Qanday o‘chiriladi', p: ['Akkauntni o‘yindagi “Akkaunt” oynasidan o‘chiring. Akkauntsiz o‘ynagan bo‘lsangiz, brauzer sozlamalarida shu sayt ma’lumotini tozalang: hamma yutuq o‘chadi va uni qayta tiklab bo‘lmaydi. Reytingga yuborilgan natija serverda qoladi va 7 kundan keyin o‘zi o‘chadi. Do‘stlar bo‘limini esa avval o‘yinning o‘zida o‘chiring: brauzer tozalangach kalit yo‘qoladi va yozuv 180 kungacha serverda qoladi.'] },
      { h: 'O‘zgarishlar', p: [`2026-yil 23-dekabrda onlayn poyga, umumiy reyting va do‘stlar, 24-dekabrda akkaunt haqidagi bo‘limlar qo‘shildi. 25-dekabrda akkauntning tiklanishi va loginni kimlar ko‘rishi yozildi. Statistika yoki yangi ma’lumot kerak bo‘lsa, avval shu sahifa yangilanadi, zarur bo‘lsa sizdan rozilik so‘raladi. Savollar: ${tg}.`] },
    ],
  },
  ru: {
    title: 'Политика конфиденциальности', description: 'Какие данные сохраняются, где они лежат и как их удалить.', h1: 'Политика конфиденциаль\u00adности',
    lead: 'Коротко: нет рекламы, статистики и отслеживающих cookie. Аккаунт необязателен: для него нужны только логин и пароль, ни телефон, ни почту мы не спрашиваем. На сервер уходит лишь то, что нужно для функций, которыми вы пользуетесь.',
    sections: [
      { h: 'Что хранится в вашем браузере', p: ['Игра записывает в локальное хранилище браузера (localStorage) следующее. Пока вы играете без аккаунта и в одиночку, эти данные не покидают ваше устройство:'], list: ['монеты, алмазы и ваш уровень, машины, уровни улучшений, тюнинг и выбранную карту;', 'счётчики для заданий (общий путь, прыжки, наибольшая скорость и подобное), день последнего подарка и число попыток на трассе дня;', 'рекорд на каждой карте и запись нажатий педалей того заезда (призрак);', 'настройки звука, графики и призрака;', 'ваше имя для онлайна, согласие на участие в таблице и случайный ключ, чтобы обновлять ваш результат в ней;', 'выбранный язык и аккаунты этого устройства: логин и вычисленный из пароля отпечаток (не сам пароль);', 'если вы включили раздел друзей — его отдельный случайный ключ.'] },
      { p: ['Без этого игра не работает, поэтому отдельное согласие не запрашивается.'] },
      { h: 'Аккаунт', p: ['Играть можно и без него. Если вы создаёте аккаунт, чтобы монеты и машины были и на другом устройстве, на сервере хранятся:'], list: ['логин: вы придумываете его сами, и второго такого ни у кого нет. Его видят ваши друзья и участники комнаты, куда вы вошли по коду, поэтому не пишите туда имя и фамилию;', 'отпечаток, вычисленный из пароля: сам пароль не покидает ваше устройство, и мы его не знаем;', 'ваши достижения: монеты, машины, тюнинг, рекорды, записи лучших заездов, имя для онлайна и ключ раздела друзей (чтобы друзья были и на другом устройстве);', 'отпечаток случайной метки каждого устройства, с которого входили в аккаунт, и день последнего входа.'] },
      { p: ['Чтобы узнать устройство в следующий раз, сервер ставит в браузере один cookie. В нём только случайная метка, на других сайтах она не работает и за вами не следит. В копии игры на GitHub Pages эта метка лежит не в cookie, а в памяти браузера. IP-адрес недолго хранится в памяти, чтобы остановить подбор паролей, и на диск не записывается.', 'Если вы забудете пароль, восстановить его мы не сможем: у нас нет ни почты, ни телефона, и проверить владельца нечем. Кнопка «Удалить аккаунт» сразу стирает запись с сервера. Остаётся только её случайный номер, чтобы копия на другом вашем устройстве не открыла аккаунт заново. Если не заходить два года, аккаунт удалится сам.', 'Если сервер потеряет запись, аккаунт сам восстановится из копии на вашем устройстве, когда вы в следующий раз откроете на нём игру.'] },
      { h: 'Ссылка-вызов другу', p: ['В ссылке только запись заезда: карта, машина, уровни деталей, расстояние и моменты нажатия педалей. Ни имени, ни сведений об устройстве там нет. Кому её отправить, решаете вы.'] },
      { h: 'Онлайн-гонка', p: ['Кроме аккаунта, игра подключается к серверу, только когда вы открываете окно «Онлайн» или «Трасса дня», когда отправляет результат в таблицу и, если включён раздел друзей, пока игра открыта. Во время гонки на сервер уходит следующее, а видимую часть видят участники комнаты:'], list: ['имя, которое игра составила из готовых слов (например, «Quvnoq Lochin 456»): вписать настоящее нельзя;', 'ваша машина, уровни её деталей и тюнинг;', 'положение машины на дороге, 20 раз в секунду;', 'на финише — запись нажатий педалей: в быстрой гонке сервер проверяет по ней результат;', 'какую из шести готовых фраз вы нажали.'] },
      { p: ['Всё это находится в памяти сервера, только пока открыта комната, и на диск не записывается. Ваш IP-адрес используется во время соединения, чтобы остановить слишком большое число подключений из одного места, и тоже не сохраняется.'] },
      { h: 'Общая таблица трассы дня', p: ['Результат отправляется в таблицу, только если вы сами поставите галочку «Отправлять мой результат в рейтинг». В таблице хранятся ваше имя для онлайна, расстояние, время и запись заезда; другие игроки могут соревноваться с этой записью. Вместо самого случайного ключа хранится вычисленный из него отпечаток. Через 7 дней всё удаляется.', `Снимите галочку, и новые результаты отправляться не будут. Чтобы удалить отправленный результат раньше срока, напишите нам своё имя из таблицы: ${tg}.`] },
      { h: 'Раздел друзей', p: ['Пока вы сами не включите раздел «Друзья», на сервер для него ничего не записывается. После включения там хранятся:'], list: ['выданный вам код из шести знаков, имя для онлайна, логин, если есть аккаунт, и отпечаток, вычисленный из ключа на вашем устройстве (не сам ключ);', 'выбранная машина, рекорды на картах и день последнего визита;', 'список друзей, счёт гонок с ними, отправленные и полученные подарки;', 'запросы, которые ждут ответа, и отклонённые.'] },
      { p: ['Друзья видят ваш логин (без аккаунта — имя для онлайна), код, машину, рекорды, день последнего визита и то, где вы сейчас: в гараже, на дороге или в гонке. Остальные этого не видят: в список попадают, только если согласны оба. Кнопка «Удалить раздел» сразу стирает всё это с сервера и из списков друзей. Если не заходить 180 дней, запись удалится сама.'] },
      ...place('Где находится сервер', `Сайт, игра и онлайн-сервер работают в одном месте: ${SERVER_PLACE.ru}.`),
      { h: 'Журнал сервера', p: ['Хостинг, который раздаёт сайт, может вести технический журнал, как и у любого другого сайта: IP-адрес, время, открытая страница и тип браузера. Это нужно для защиты от атак. Для слежки за людьми мы его не используем.'] },
      { h: 'Третьи стороны', p: ['Страницы ничего не загружают с чужих серверов: шрифты, изображения и код лежат на этом же сайте. Если вы перейдёте по ссылке в Telegram, там действуют правила Telegram.'] },
      { h: 'Дети', p: ['В игру могут играть и дети. Поэтому мы не спрашиваем имя, возраст, адрес, телефон или почту, логин видят только друзья и участники комнаты по коду, а в гонке с незнакомыми и в таблице он не показывается, а в онлайн-гонке нельзя писать свободный текст: только готовые имена и готовые фразы. В разделе друзей переписки тоже нет, а незнакомец не сможет отправить запрос, если не знает ваш код и не был с вами в одной комнате.', 'Платный Премиум и пять платных машин не продаются по карте внутри игры: код выдаёт автор через Telegram. Детям их можно брать только с разрешения родителей. На сервере рядом с аккаунтом хранятся только месяцы, на которые открыт Премиум, и названия купленных машин, платёжных данных там нет.'] },
      { h: 'Как удалить данные', p: ['Аккаунт удаляется в самой игре, в окне «Аккаунт». Если вы играли без него, очистите данные этого сайта в настройках браузера: все достижения исчезнут, восстановить их нельзя. Результат, отправленный в таблицу, останется на сервере и сам удалится через 7 дней. Раздел друзей сначала удалите в самой игре: после очистки браузера ключ пропадёт, и запись останется на сервере до 180 дней.'] },
      { h: 'Изменения', p: [`23 декабря 2026 года добавлены разделы об онлайн-гонке, общей таблице и друзьях, 24 декабря — об аккаунте, 25 декабря — о восстановлении аккаунта и о том, кто видит логин. Если понадобятся статистика или новые данные, сначала обновится эта страница, а при необходимости мы спросим вашего согласия. Вопросы: ${tg}.`] },
    ],
  },
  en: {
    title: 'Privacy policy', description: 'What is stored, where it lives and how to delete it.', h1: 'Privacy policy',
    lead: 'In short: there are no ads, analytics or tracking cookies. An account is optional and takes only a login and a password: we never ask for a phone number or email. The server receives only what the features you use need.',
    sections: [
      { h: 'What is kept in your browser', p: ['The game writes the following to your browser’s local storage. While you play alone and without an account, it never leaves your device:'], list: ['coins, diamonds and your level, cars, upgrade levels, tuning and the chosen map;', 'counters for tasks (total distance, jumps, top speed and the like), the day of your last daily gift and how many times you have tried the daily track;', 'your record on each map, with a recording of the pedal presses from that run (the ghost);', 'sound, graphics and ghost settings;', 'your online name, whether you agreed to appear on the leaderboard, and a random key used to update your result there;', 'your chosen language and the accounts on this device: the login and a fingerprint computed from the password (not the password itself);', 'a separate random key for the friends section, if you have switched it on.'] },
      { p: ['The game cannot work without this, so we do not ask for separate consent.'] },
      { h: 'Accounts', p: ['You can play without one. If you create an account so that your coins and cars show up on another device, the server keeps:'], list: ['your login: you make it up yourself and nobody else can have the same one. Your friends and the people in a room you joined by code can see it, so please do not use your real name;', 'a fingerprint computed from your password: the password itself never leaves your device and we do not know it;', 'your progress: coins, cars, tuning, records, recordings of your best runs, your online name and the key of the friends section (so your friends show up on the other device too);', 'a fingerprint of the random mark of each device that signed in, and the day of your last visit.'] },
      { p: ['To recognise your device next time, the server sets one cookie in your browser. It holds nothing but a random mark, does not work on other sites and does not track you. In the copy of the game on GitHub Pages the mark sits in browser storage instead of a cookie. Your IP address stays in memory for a short while to stop password guessing and is never written to disk.', 'If you forget your password we cannot restore it: with no email or phone number there is no way to check who the owner is. The “Delete account” button removes the record from the server at once. Only its random number is kept, so that a copy on another device of yours does not open the account again. An account nobody signs in to for two years is deleted automatically.', 'If the server ever loses the record, the account is restored from the copy on your device the next time you open the game there.'] },
      { h: 'Challenge links', p: ['A link holds only the recording of a run: map, car, part levels, distance and when the pedals were pressed. It says nothing about your name or device. You choose who gets it.'] },
      { h: 'Online races', p: ['Apart from your account, the game connects to the server only when you open the “Online” or “Daily track” window, when it sends a result to the leaderboard and, if the friends section is on, while the game is open. During a race the server receives the following, and the others in the room see the visible part of it:'], list: ['a name the game puts together from ready-made words (for example “Quvnoq Lochin 456”): you cannot type a real one;', 'your car, its part levels and its tuning;', 'where the car is on the road, 20 times a second;', 'at the finish, a recording of your pedal presses, which the server uses to check the result in quick races;', 'which of the six ready-made phrases you tapped.'] },
      { p: ['The server holds this in memory only while the room is open and never writes it to disk. Your IP address is used during the connection to stop too many connections from one place. It is not stored either.'] },
      { h: 'The shared daily leaderboard', p: ['Your result is sent only if you tick “Send my result to the ranking” yourself. The leaderboard keeps your online name, distance, time and the recording of the run, and other players can race against that recording. We store a fingerprint computed from your random key, not the key itself. Everything is deleted after 7 days.', `Untick the box and no further results are sent. To have a result removed sooner, tell us the name it appears under: ${tg}.`] },
      { h: 'The friends section', p: ['Until you switch on “Friends” yourself, nothing is written to the server for it. Once it is on, the server keeps:'], list: ['the six-character code you were given, your online name, your login if you have an account, and a fingerprint computed from the key on your device (not the key itself);', 'your chosen car, your best distance on each map and the day of your last visit;', 'your list of friends, the race score between you, and gifts sent and received;', 'requests waiting for an answer and those that were declined.'] },
      { p: ['Friends see your login (or your online name if you have no account), code, car, records, the day of your last visit and whether you are in the garage, on the road or in a race. Nobody else does: a person joins the list only when both sides agree. The “Delete this section” button removes all of it at once, from the server and from your friends’ lists. If you do not visit for 180 days it is deleted automatically.'] },
      ...place('Where the server is', `The site, the game and the online server all run in one place: ${SERVER_PLACE.en}.`),
      { h: 'Server logs', p: ['The hosting service that delivers this site may keep a technical log, as with any website: IP address, time, page opened and browser type. It is there to protect against attacks. We do not use it to follow people.'] },
      { h: 'Third parties', p: ['Pages load nothing from other servers: fonts, pictures and code are all on this site. If you follow the Telegram link, Telegram’s own rules apply there.'] },
      { h: 'Children', p: ['Children may play this game. That is why we never ask for a name, age, address, phone number or email, why only friends and people in a room opened by code see your login, never strangers in a quick race or on the leaderboard, and why nobody can type free text in an online race: only ready-made names and phrases. The friends section has no messages either, and a stranger cannot send you a request without knowing your code or having been in the same room.', 'The paid Premium and the five paid cars are not sold by card inside the game: the author gives out a code through Telegram. Children should get them only with a parent’s permission. Next to the account the server keeps only the months Premium is open for and the cars you bought, and no payment details.'] },
      { h: 'How to delete it', p: ['Delete an account inside the game, in the “Account” window. If you played without one, clear this site’s data in your browser settings: all progress is erased and cannot be recovered. A result already sent to the leaderboard stays on the server and is deleted after 7 days. Delete the friends section inside the game first: once the browser is cleared the key is gone, and the entry stays on the server for up to 180 days.'] },
      { h: 'Changes', p: [`On 23 December 2026 we added the sections on online races, the leaderboard and friends, on 24 December the one on accounts, and on 25 December the notes on restoring an account and on who sees your login. If we ever need analytics or any new data, this page will be updated first and we will ask for consent where it is needed. Questions: ${tg}.`] },
    ],
  },
}

export const TERMS: Text<Doc> = {
  uz: {
    title: 'Foydalanish shartlari', description: 'O‘yindan foydalanish qoidalari, qisqa va oddiy tilda.', h1: 'Foydalanish shartlari', lead: `${B} bepul. Uni ochib o‘ynasangiz, quyidagi shartlarga rozi bo‘lasiz.`,
    sections: [
      { h: 'Nimaga ruxsat bor', list: ['O‘yinni shaxsiy maqsadda, istalgancha va bepul o‘ynash.', 'O‘yindan rasm va video olib, istalgan joyda chiqarish, shu jumladan reklama daromadi bor kanallarda.', 'Maqola va sharhda matbuot uchun sahifadagi rasmlardan foydalanish.'] },
      { h: 'Nimaga ruxsat yo‘q', list: ['O‘yinni yoki uning qismlarini ko‘chirib, o‘z nomingizdan chiqarish yoki sotish.', 'Mashina, xarita, ovoz va belgilarni yozma ruxsatsiz boshqa mahsulotda ishlatish.', 'Sayt ishiga ataylab xalaqit berish.'] },
      { h: 'Kafolat', p: ['O‘yin hozir ishlab chiqilmoqda va qanday bo‘lsa, shundayligicha beriladi. Akkauntsiz yutuqlar faqat brauzeringizda turadi, unutilgan parolni esa tiklab bo‘lmaydi: ikkala holda ham yo‘qolgan yutuqni qaytarib berolmaymiz. Yangilanish mashina xususiyatlari va narxlarini o‘zgartirishi mumkin.'] },
      { h: 'Ochiq kodli qismlar', p: ['O‘yin ichidagi uchinchi tomon kutubxonalari o‘z litsenziyasi bilan qoladi. Ro‘yxati <a href="/uz/credits/">kreditlar sahifasida</a>.'] },
      { h: 'O‘zgarishlar va savollar', p: [`Shartlar o‘zgarsa, shu sahifadagi sana yangilanadi. Savollar: ${tg}.`] },
    ],
  },
  ru: {
    title: 'Условия использования', description: 'Правила пользования игрой, коротко и простыми словами.', h1: 'Условия использования', lead: `${B} — бесплатная игра. Открывая её, вы соглашаетесь с условиями ниже.`,
    sections: [
      { h: 'Что можно', list: ['Играть для себя, сколько угодно и бесплатно.', 'Снимать игру и публиковать снимки и видео где угодно, в том числе на каналах с доходом от рекламы.', 'Использовать изображения со страницы для прессы в статьях и обзорах.'] },
      { h: 'Чего нельзя', list: ['Копировать игру или её части и выпускать или продавать под своим именем.', 'Использовать машины, карты, звуки и логотип в другом продукте без письменного разрешения.', 'Намеренно мешать работе сайта.'] },
      { h: 'Гарантии', p: ['Игра ещё в разработке и предоставляется как есть. Без аккаунта достижения хранятся только в вашем браузере, а забытый пароль восстановить нельзя: ни в том, ни в другом случае вернуть потерянное мы не сможем. Обновления могут менять характеристики машин и цены.'] },
      { h: 'Открытые компоненты', p: ['Сторонние библиотеки внутри игры остаются под своими лицензиями. Их список — <a href="/ru/credits/">на странице благодарностей</a>.'] },
      { h: 'Изменения и вопросы', p: [`Если условия изменятся, обновится дата на этой странице. Вопросы: ${tg}.`] },
    ],
  },
  en: {
    title: 'Terms of use', description: 'The rules for using the game, short and in plain words.', h1: 'Terms of use', lead: `${B} is free. By opening and playing it you accept the terms below.`,
    sections: [
      { h: 'What you may do', list: ['Play for yourself, as much as you like, for free.', 'Record the game and publish pictures and videos anywhere, including on channels that earn ad revenue.', 'Use the pictures from the press page in articles and reviews.'] },
      { h: 'What you may not do', list: ['Copy the game or parts of it and release or sell it as your own.', 'Use the cars, maps, sounds or logo in another product without written permission.', 'Deliberately interfere with the site.'] },
      { h: 'Warranty', p: ['The game is still in development and is provided as is. Without an account your progress lives only in your browser, and a forgotten password cannot be reset, so in either case we cannot bring lost progress back. Updates may change how cars behave and what they cost.'] },
      { h: 'Open source parts', p: ['Third-party libraries inside the game keep their own licences. They are listed on the <a href="/en/credits/">credits page</a>.'] },
      { h: 'Changes and questions', p: [`If the terms change, the date on this page changes too. Questions: ${tg}.`] },
    ],
  },
}

export const CREDITS: Text<Doc> = {
  uz: {
    title: 'Kreditlar va litsenziyalar', description: 'O‘yin va saytda ishlatilgan kutubxonalar, shriftlar va o‘z ishlarimiz.', h1: 'Kreditlar', lead: 'Mashina, xarita, ovoz va rasmlar shu o‘yin uchun yasalgan. Haqiqiy avtomobil chizmasi, 3D skan yoki yozib olingan ovoz ishlatilmagan. Mashina nomlari shu o‘yin uchun o‘ylab topilgan, o‘yin hech bir avtomobil ishlab chiqaruvchisi bilan bog‘liq emas.',
    sections: [
      { h: 'O‘zimizniki', list: ['30 mashina kuzovi: o‘z skriptlarimiz bilan Blender’da yasalgan modellar.', 'Osmon, tog‘, daraxt, yo‘l va buyumlar: kod bilan yasalgan.', 'Dvigatel, shina va ob-havo ovozlari: kod bilan hisoblangan.', 'Saytdagi hamma rasm va video: o‘yinning o‘zidan olingan.'] },
      { h: 'Boshqalarning ishi', p: ['Bu loyihalarsiz o‘yin bo‘lmasdi. Mualliflariga rahmat.'] },
    ],
  },
  ru: {
    title: 'Благодарности и лицензии', description: 'Библиотеки, шрифты и собственные материалы игры и сайта.', h1: 'Благодарности', lead: 'Машины, карты, звуки и изображения сделаны для этой игры. Чертежи настоящих автомобилей, 3D-сканы и записанные звуки не использовались. Названия машин придуманы для этой игры, и она не связана ни с одним автопроизводителем.',
    sections: [
      { h: 'Наше', list: ['Кузова 30 машин: модели, собранные в Blender нашими скриптами.', 'Небо, горы, деревья, дорога и предметы: построены кодом.', 'Звуки двигателя, шин и погоды: рассчитаны кодом.', 'Все изображения и видео на сайте сняты в самой игре.'] },
      { h: 'Работа других людей', p: ['Без этих проектов игры бы не было. Спасибо их авторам.'] },
    ],
  },
  en: {
    title: 'Credits and licences', description: 'Libraries, fonts and our own work behind the game and this site.', h1: 'Credits', lead: 'The cars, maps, sounds and pictures were made for this game. No real car blueprints, 3D scans or recorded sounds were used. The car names were made up for this game, and it is not connected with any car manufacturer.',
    sections: [
      { h: 'Our own work', list: ['Bodies of all 30 cars: models built in Blender by our own scripts.', 'Sky, mountains, trees, road and objects: built by code.', 'Engine, tyre and weather sounds: computed by code.', 'Every picture and video on this site was taken in the game itself.'] },
      { h: 'Other people’s work', p: ['The game would not exist without these projects. Thank you to their authors.'] },
    ],
  },
}
export const LIBRARIES = [
  { name: 'three.js', url: 'https://github.com/mrdoob/three.js', licence: 'MIT', use: { uz: '3D grafika', ru: '3D-графика', en: '3D graphics' } },
  { name: 'Rapier', url: 'https://github.com/dimforge/rapier.js', licence: 'Apache-2.0', use: { uz: 'fizika', ru: 'физика', en: 'physics' } },
  { name: 'Astro', url: 'https://github.com/withastro/astro', licence: 'MIT', use: { uz: 'sayt sahifalari', ru: 'страницы сайта', en: 'site pages' } },
  { name: 'Sofia Sans', url: 'https://github.com/lettersoup/Sofia-Sans', licence: 'OFL-1.1', use: { uz: 'sayt va o‘yindagi shrift', ru: 'шрифт сайта и игры', en: 'typeface of the site and the game' } },
]

export const PRESS = {
  title: { uz: 'Matbuot uchun', ru: 'Для прессы', en: 'Press kit' },
  description: { uz: `${B} haqida qisqa ma’lumot, rasmlar va belgi.`, ru: `Краткие сведения о ${B}, изображения и логотип.`, en: `Quick facts about ${B}, pictures and the logo.` },
  lead: { uz: 'Rasm va matnlarni maqola, sharh va videoda ruxsat so‘ramasdan ishlatishingiz mumkin.', ru: 'Изображения и тексты можно использовать в статьях, обзорах и видео без запроса.', en: 'You can use these pictures and texts in articles, reviews and videos without asking.' },
  factsTitle: { uz: 'Asosiy ma’lumot', ru: 'Основные сведения', en: 'Quick facts' },
  facts: {
    uz: [['Nomi', B], ['Janri', 'tepalik poygasi, 2.5D fizika'], ['Qurilma', 'telefon, planshet va kompyuter brauzeri'], ['Narxi', 'bepul, reklamasiz; ixtiyoriy oylik Premium va 5 ta mashina pullik'], ['O‘yin tili', 'o‘zbek, rus, ingliz'], ['Tarkibi', '30 mashina, 8 xarita, tuning, do‘stlar, onlayn poyga (6 kishigacha), kunlik trassa'], ['Holati', 'ishlab chiqilmoqda'], ['Muallif', OWNER.name]],
    ru: [['Название', B], ['Жанр', 'гонка по холмам, физика 2.5D'], ['Устройства', 'браузер телефона, планшета и компьютера'], ['Цена', 'бесплатно, без рекламы; по желанию платные: месячный Премиум и 5 машин'], ['Языки игры', 'узбекский, русский, английский'], ['Состав', '30 машин, 8 карт, тюнинг, друзья, онлайн-гонки (до 6 игроков), трасса дня'], ['Статус', 'в разработке'], ['Автор', OWNER.name]],
    en: [['Name', B], ['Genre', 'hill climb racing with 2.5D physics'], ['Platform', 'phone, tablet and desktop browsers'], ['Price', 'free, no ads; optional paid monthly Premium and 5 paid cars'], ['Game languages', 'Uzbek, Russian, English'], ['Content', '30 cars, 8 maps, tuning, friends, online races for up to 6 players, a daily track'], ['Status', 'in development'], ['Developer', OWNER.name]],
  } as Text<[string, string][]>,
  shortTitle: { uz: 'Qisqa tavsif', ru: 'Краткое описание', en: 'Short description' },
  short: {
    uz: `${B} — brauzerda o‘ynaladigan bepul tepalik poygasi. O‘yinchi gaz va tormoz bilan mashinani muvozanatda tutadi, benzin tugaguncha uzoqroqqa boradi va yig‘ilgan tangaga kuchliroq mashina oladi. 30 mashinaning har biri o‘z massasi, yuritmasi va osmasi bilan hisoblanadi, sakkizta xaritada o‘n ikki xil yo‘l bor.`,
    ru: `${B} — бесплатная гонка по холмам, которая идёт прямо в браузере. Игрок удерживает машину в равновесии газом и тормозом, старается уехать как можно дальше на одном запасе бензина и покупает на монеты машины помощнее. У каждой из 30 машин своя масса, привод и подвеска, а на восьми картах двенадцать видов покрытия.`,
    en: `${B} is a free hill climb game that runs in the browser. You balance the car with gas and brake, get as far as the fuel allows, and spend the coins you collect on something stronger. Each of the 30 cars is simulated with its own mass, drivetrain and suspension, and the eight maps have twelve kinds of ground between them.`,
  },
  shots: { uz: 'Rasmlar', ru: 'Изображения', en: 'Pictures' },
  shotsNote: { uz: 'Rasmni bossangiz, to‘liq o‘lchamda ochiladi.', ru: 'Нажмите на изображение, чтобы открыть полный размер.', en: 'Select a picture to open it at full size.' },
  tuningAlt: { uz: 'Garajdagi tuning oynasi: poyga chiziqli, baland qanotli kupe va kuzov qismlari', ru: 'Тюнинг в гараже: купе с гоночными полосами и высоким антикрылом, рядом детали кузова', en: 'Tuning in the garage: a coupe with racing stripes and a tall wing, with body parts to choose from' },
  palsAlt: { uz: 'Do‘stlar oynasi: o‘yinchining kodi, kelgan sovg‘a va onlayn ikki do‘st', ru: 'Окно друзей: код игрока, полученный подарок и двое друзей в сети', en: 'The friends window: the player’s code, a gift that has arrived and two friends online' },
  raceAlt: { uz: 'Onlayn poyga starti: to‘rt mashina yonma-yon, raqiblar ustida ism yozilgan', ru: 'Старт онлайн-гонки: четыре машины рядом, над соперниками подписаны имена', en: 'The start of an online race: four cars side by side, with names above the rivals' },
  logo: { uz: 'Logotip (PNG)', ru: 'Логотип (PNG)', en: 'Logo (PNG)' },
}

export const LOST = {
  title: { uz: 'Sahifa topilmadi', ru: 'Страница не найдена', en: 'Page not found' },
  text: { uz: 'Bu yo‘l hech qayerga olib bormaydi. Bosh sahifadan boshlang.', ru: 'Эта дорога никуда не ведёт. Начните с главной страницы.', en: 'This road leads nowhere. Start again from the home page.' },
}
