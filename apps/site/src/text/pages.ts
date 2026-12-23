import { BRAND } from '@sr/content'
import type { Text } from '../lib/i18n.ts'
import { IS_LIVE, OWNER, SERVER_PLACE, TELEGRAM } from '../owner.ts'

export interface Section { h?: string; p?: string[]; list?: string[] }
export interface Doc { title: string; description: string; h1: string; lead: string; sections: Section[] }

const B = BRAND.name
const tg = `<a href="${TELEGRAM}" rel="me noopener">@${OWNER.telegram}</a>`
const place = (h: string, p: string): Section[] => (IS_LIVE ? [{ h, p: [p] }] : [])
export const UPDATED = '2026-12-23'
export const UPDATED_LABEL: Text = { uz: 'Oxirgi o‘zgarish:', ru: 'Последнее изменение:', en: 'Last updated:' }

export const ABOUT: Text<Doc> = {
  uz: {
    title: 'O‘yinni kim yasagan', description: `${B} o‘yinini kim va qanday yasayotgani, sun’iy intellekt qayerda yordam bergani va nimalar hali sinalmagani.`,
    h1: 'O‘yinni kim yasagan', lead: `${B} ustida bir kishi ishlaydi: ${OWNER.name}. G‘oya, talablar, sinov va qarorlar undan.`,
    sections: [
      { h: 'Sun’iy intellektning ulushi', p: ['Kod, kuzov shakllari, ovozlar va shu saytdagi matnlar Claude dasturlash agenti yordamida yozilgan. Buni yashirmaymiz: o‘yin qanday yasalganini bilish sizning haqingiz.', 'Har bir bosqichda natijani odam ko‘rib chiqadi va keyingisiga ruxsat beradi.'] },
      { h: 'Ishlash tartibi', list: ['Avval dizayn hujjati, keyin bitta mashina va bitta xaritali prototip.', 'Mashina, xarita va qoidalar shundan keyin, bittalab qo‘shiladi.', 'Fizika 28 mashinaning hammasi olti xaritaning hammasida marragacha yetishi bilan tekshiriladi. Bu sinovni dasturiy haydovchi o‘tkazadi.', 'Bir xil yurish har xil brauzerda bir xil natija berishi alohida sinovdan o‘tadi.'] },
      { h: 'Qo‘llanmadagi raqamlar qayerdan', p: ['Tezlanish, tormoz yo‘li, qiyalik foizi va xaritadagi vaqtlar o‘yinning o‘z fizikasida o‘lchangan. Mashinani odam emas, dastur haydagan: u ehtiyotkor, 76 km/soatdan keyin gazni qo‘yib yuboradi. Siz undan ancha tez yurishingiz mumkin.'] },
      { h: 'Hali tekshirilmagan narsalar', list: ['O‘yin haqiqiy telefonlarda hali keng sinalmagan, faqat ularning kompyuterdagi taqlidida.', 'Gamepad kodi yozilgan, lekin haqiqiy pultda sinalmagan.', 'Menyular faqat o‘zbek tilida.', 'Umumiy reyting jadvali yo‘q.'] },
    ],
  },
  ru: {
    title: 'Кто делает игру', description: `Кто и как делает ${B}, где помогал искусственный интеллект и что ещё не проверено.`,
    h1: 'Кто делает игру', lead: `Над ${B} работает один человек, ${OWNER.name}. Идея, требования, проверка и решения — его.`,
    sections: [
      { h: 'Что сделал искусственный интеллект', p: ['Код, формы кузовов, звуки и тексты этого сайта написаны с помощью Claude, агента для программирования. Мы этого не скрываем: вы вправе знать, как сделана игра.', 'После каждого этапа результат смотрит человек и решает, идти ли дальше.'] },
      { h: 'Как идёт работа', list: ['Сначала документ с замыслом, потом прототип с одной машиной и одной картой.', 'Машины, карты и правила добавлялись уже после него, по очереди.', 'Физика проверяется так: каждая из 28 машин должна доехать до финиша на каждой из шести карт. Ведёт их тестовая программа.', 'Отдельная проверка следит, чтобы один и тот же заезд в разных браузерах давал одинаковый результат.'] },
      { h: 'Откуда цифры в руководстве', p: ['Разгон, тормозной путь, процент подъёма и время на картах измерены в физике самой игры. За рулём был не человек, а программа: она осторожна и отпускает газ после 76 км/ч. Вы можете ехать намного быстрее.'] },
      { h: 'Что ещё не проверено', list: ['На настоящих телефонах игру ещё мало испытывали, в основном на их имитации в компьютере.', 'Геймпад поддерживается в коде, но с настоящим устройством не проверен.', 'Меню только на узбекском языке.', 'Общей таблицы рекордов пока нет.'] },
    ],
  },
  en: {
    title: 'Who makes the game', description: `Who is making ${B} and how, where AI helped, and what has not been tested yet.`,
    h1: 'Who makes the game', lead: `${B} is one person’s project: ${OWNER.name}. The idea, the requirements, the testing and the decisions are theirs.`,
    sections: [
      { h: 'What AI did', p: ['The code, body shapes, sounds and the text on this site were written with Claude, an AI coding agent. We say so openly, because you have a right to know how the game was made.', 'A person reviews the result after every stage and decides whether to go on.'] },
      { h: 'How the work goes', list: ['First a design document, then a prototype with one car and one map.', 'Cars, maps and rules came after that, one at a time.', 'The physics is checked by driving each of the 28 cars to the finish on each of the six maps. A test driver program does that.', 'A separate check makes sure the same run gives the same result in different browsers.'] },
      { h: 'Where the guide numbers come from', p: ['Acceleration, braking distance, climbable grade and map times were measured in the game’s own physics. The driver was a program, not a person. It is cautious and lifts off the gas above 76 km/h, so you can go a good deal faster.'] },
      { h: 'What is not tested yet', list: ['The game has had little testing on real phones so far, mostly on simulated ones.', 'Gamepad support is written but not tried with a physical controller.', 'The menus are in Uzbek only.', 'There is no global leaderboard yet.'] },
    ],
  },
}

export const CONTACT: Text<Doc> = {
  uz: {
    title: 'Aloqa', description: 'Xato topdingizmi yoki taklifingiz bormi? Muallifga Telegram orqali yozing.', h1: 'Muallifga yozish',
    lead: `Telegram: ${tg}`,
    sections: [
      { h: 'Xato topsangiz', p: ['Shularni yozsangiz, tezroq tuzatiladi:'], list: ['qurilma va brauzer nomi (masalan, Redmi Note 12, Chrome);', 'qaysi mashina, qaysi xarita, necha metrda;', 'nima kutgandingiz va nima bo‘ldi;', 'ekran rasmi yoki video, iloji bo‘lsa.'] },
      { h: 'O‘yin sekin ishlasa', p: ['Yuqoridagi FPS sonini ham yozing. “Sozlash” oynasida grafikani “Past” qilib, yana bir marta sinab ko‘ring va ikkala sonni yuboring.'] },
      { h: 'Matbuot va blogerlar', p: ['Rasm, belgi va qisqa tavsif <a href="/uz/press/">matbuot uchun sahifada</a>. Ruxsat so‘rash shart emas.'] },
    ],
  },
  ru: {
    title: 'Связь', description: 'Нашли ошибку или есть предложение? Напишите автору в Telegram.', h1: 'Написать автору',
    lead: `Telegram: ${tg}`,
    sections: [
      { h: 'Если нашли ошибку', p: ['С этими сведениями исправим быстрее:'], list: ['устройство и браузер (например, Redmi Note 12, Chrome);', 'какая машина, какая карта, на каком метре;', 'чего вы ждали и что произошло;', 'снимок экрана или видео, если есть.'] },
      { h: 'Если игра тормозит', p: ['Напишите число FPS сверху экрана. Затем в окне «Sozlash» выберите графику «Past» (низкая), попробуйте ещё раз и пришлите оба числа.'] },
      { h: 'Прессе и блогерам', p: ['Изображения, логотип и краткое описание — <a href="/ru/press/">на странице для прессы</a>. Спрашивать разрешения не нужно.'] },
    ],
  },
  en: {
    title: 'Contact', description: 'Found a bug or have a suggestion? Write to the developer on Telegram.', h1: 'Write to the developer',
    lead: `Telegram: ${tg}`,
    sections: [
      { h: 'If you found a bug', p: ['It gets fixed faster if you include:'], list: ['your device and browser (for example Redmi Note 12, Chrome);', 'which car, which map and at what distance;', 'what you expected and what happened;', 'a screenshot or video if you have one.'] },
      { h: 'If the game runs slowly', p: ['Send the FPS number at the top of the screen. Then set graphics to “Past” (low) in the “Sozlash” panel, try once more, and send both numbers.'] },
      { h: 'Press and creators', p: ['Pictures, the logo and a short description are on the <a href="/en/press/">press page</a>. You do not need to ask permission.'] },
    ],
  },
}

export const PRIVACY: Text<Doc> = {
  uz: {
    title: 'Maxfiylik siyosati', description: 'Qanday ma’lumot saqlanadi, qayerda turadi va uni qanday o‘chirish mumkin.', h1: 'Maxfiylik siyosati',
    lead: 'Qisqasi: akkaunt, reklama, statistika va kuzatuv cookie’lari yo‘q. Serverga faqat onlayn poyga va o‘zingiz yoqsangiz umumiy reyting uchun kerakli narsa boradi.',
    sections: [
      { h: 'Brauzeringizda nima saqlanadi', p: ['O‘yin quyidagilarni brauzeringizning mahalliy xotirasiga (localStorage) yozadi. Yolg‘iz o‘ynaganda ular qurilmangizdan chiqmaydi:'], list: ['tangalar, mashinalar, yaxshilash darajalari, tuning va tanlangan xarita;', 'vazifalar uchun hisob (jami masofa, sakrashlar, eng katta tezlik kabi) va oxirgi kunlik sovg‘a olingan kun;', 'har xaritadagi rekord masofa va o‘sha yurishning tugma bosishlar yozuvi (arvoh);', 'ovoz, grafika va arvoh sozlamalari;', 'onlayn ismingiz, reytingga rozi yoki yo‘qligingiz va reytingdagi natijangizni yangilash uchun tasodifiy kalit.'] },
      { p: ['Bu ma’lumot o‘yin ishlashi uchun zarur, shuning uchun alohida rozilik so‘ralmaydi.'] },
      { h: 'Do‘stni chaqirish havolasi', p: ['Havola ichida faqat yurish yozuvi bo‘ladi: xarita, mashina, qism darajalari, masofa va pedal bosilgan vaqtlar. Ismingiz yoki qurilmangiz haqida hech narsa yo‘q. Uni kimga yuborishni o‘zingiz tanlaysiz.'] },
      { h: 'Onlayn poyga', p: ['O‘yin serverga faqat “Onlayn” yoki “Kunlik trassa” oynasini ochganingizda va reytingga natija yuborganda ulanadi. Poyga paytida serverga quyidagilar boradi, xonadagilar ularning ko‘rinadigan qismini ko‘radi:'], list: ['o‘yin tayyor so‘zlardan tuzgan ism (masalan, “Quvnoq Lochin 456”): haqiqiy ism yozib bo‘lmaydi;', 'mashinangiz, uning darajalari va tuningi;', 'mashinaning yo‘ldagi joyi, soniyasiga 20 marta;', 'marrada pedal bosishlar yozuvi: tez poygada server natijani shu bilan tekshiradi;', 'olti tayyor iboradan qaysi birini bosganingiz.'] },
      { p: ['Bular server xotirasida faqat xona ochiq turganda bo‘ladi va diskka yozilmaydi. IP manzilingiz ulanish davomida bitta joydan juda ko‘p ulanishni to‘xtatish uchun ishlatiladi, u ham saqlanmaydi.'] },
      { h: 'Kunlik trassaning umumiy reytingi', p: ['Natijangiz reytingga faqat “Natijam reytingga yuborilsin” belgisini o‘zingiz qo‘ysangiz yuboriladi. Unda onlayn ismingiz, masofa, vaqt va yurish yozuvi turadi; boshqalar shu yozuv bilan bellasha oladi. Tasodifiy kalitingizning o‘zi emas, undan hisoblangan iz saqlanadi. Hammasi 7 kundan keyin o‘chadi.', `Belgini olib tashlasangiz, keyingi natijalar yuborilmaydi. Yuborilganini muddatidan oldin o‘chirish uchun reytingdagi ismingizni yozib yuboring: ${tg}.`] },
      ...place('Server qayerda', `Sayt, o‘yin va onlayn server bitta joyda turadi: ${SERVER_PLACE.uz}.`),
      { h: 'Server jurnali', p: ['Saytni tarqatadigan xosting xizmati, boshqa har qanday saytdagi kabi, texnik jurnal yuritishi mumkin: IP manzil, vaqt, ochilgan sahifa va brauzer turi. Bu hujumlardan himoya uchun kerak. Biz undan odamlarni kuzatish uchun foydalanmaymiz.'] },
      { h: 'Uchinchi tomonlar', p: ['Sahifalar boshqa serverlardan hech narsa yuklamaydi: shrift, rasm va kod shu saytning o‘zida. Telegram havolasini bossangiz, u yerda Telegram qoidalari ishlaydi.'] },
      { h: 'Bolalar', p: ['O‘yinni bolalar ham o‘ynashi mumkin. Shuning uchun ism, yosh yoki manzil so‘ralmaydi, xarid yo‘q, onlayn poygada esa erkin matn yozib bo‘lmaydi: faqat tayyor ism va tayyor iboralar.'] },
      { h: 'Qanday o‘chiriladi', p: ['Brauzer sozlamalarida shu sayt ma’lumotini tozalang. Hamma yutuq o‘chadi va uni qayta tiklab bo‘lmaydi. Reytingga yuborilgan natija serverda qoladi va 7 kundan keyin o‘zi o‘chadi.'] },
      { h: 'O‘zgarishlar', p: [`2026-yil 23-dekabrda onlayn poyga va umumiy reyting haqidagi bo‘limlar qo‘shildi. Statistika yoki yangi ma’lumot kerak bo‘lsa, avval shu sahifa yangilanadi, zarur bo‘lsa sizdan rozilik so‘raladi. Savollar: ${tg}.`] },
    ],
  },
  ru: {
    title: 'Политика конфиденциальности', description: 'Какие данные сохраняются, где они лежат и как их удалить.', h1: 'Политика конфиденциаль\u00adности',
    lead: 'Коротко: нет аккаунтов, рекламы, статистики и отслеживающих cookie. На сервер уходит только то, что нужно для онлайн-гонки и, если вы сами включите, для общей таблицы.',
    sections: [
      { h: 'Что хранится в вашем браузере', p: ['Игра записывает в локальное хранилище браузера (localStorage) следующее. Пока вы играете в одиночку, эти данные не покидают ваше устройство:'], list: ['монеты, машины, уровни улучшений, тюнинг и выбранную карту;', 'счётчики для заданий (общий путь, прыжки, наибольшая скорость и подобное) и день последнего подарка;', 'рекорд на каждой карте и запись нажатий педалей того заезда (призрак);', 'настройки звука, графики и призрака;', 'ваше имя для онлайна, согласие на участие в таблице и случайный ключ, чтобы обновлять ваш результат в ней.'] },
      { p: ['Без этого игра не работает, поэтому отдельное согласие не запрашивается.'] },
      { h: 'Ссылка-вызов другу', p: ['В ссылке только запись заезда: карта, машина, уровни деталей, расстояние и моменты нажатия педалей. Ни имени, ни сведений об устройстве там нет. Кому её отправить, решаете вы.'] },
      { h: 'Онлайн-гонка', p: ['Игра подключается к серверу, только когда вы открываете окно «Onlayn» (онлайн) или «Kunlik trassa» (трасса дня) и когда отправляет результат в таблицу. Во время гонки на сервер уходит следующее, а видимую часть видят участники комнаты:'], list: ['имя, которое игра составила из готовых слов (например, «Quvnoq Lochin 456»): вписать настоящее нельзя;', 'ваша машина, уровни её деталей и тюнинг;', 'положение машины на дороге, 20 раз в секунду;', 'на финише — запись нажатий педалей: в быстрой гонке сервер проверяет по ней результат;', 'какую из шести готовых фраз вы нажали.'] },
      { p: ['Всё это находится в памяти сервера, только пока открыта комната, и на диск не записывается. Ваш IP-адрес используется во время соединения, чтобы остановить слишком большое число подключений из одного места, и тоже не сохраняется.'] },
      { h: 'Общая таблица трассы дня', p: ['Результат отправляется в таблицу, только если вы сами поставите галочку «Natijam reytingga yuborilsin» (отправлять мой результат). В таблице хранятся ваше имя для онлайна, расстояние, время и запись заезда; другие игроки могут соревноваться с этой записью. Вместо самого случайного ключа хранится вычисленный из него отпечаток. Через 7 дней всё удаляется.', `Снимите галочку, и новые результаты отправляться не будут. Чтобы удалить отправленный результат раньше срока, напишите нам своё имя из таблицы: ${tg}.`] },
      ...place('Где находится сервер', `Сайт, игра и онлайн-сервер работают в одном месте: ${SERVER_PLACE.ru}.`),
      { h: 'Журнал сервера', p: ['Хостинг, который раздаёт сайт, может вести технический журнал, как и у любого другого сайта: IP-адрес, время, открытая страница и тип браузера. Это нужно для защиты от атак. Для слежки за людьми мы его не используем.'] },
      { h: 'Третьи стороны', p: ['Страницы ничего не загружают с чужих серверов: шрифты, изображения и код лежат на этом же сайте. Если вы перейдёте по ссылке в Telegram, там действуют правила Telegram.'] },
      { h: 'Дети', p: ['В игру могут играть и дети. Поэтому мы не спрашиваем имя, возраст или адрес, покупок в игре нет, а в онлайн-гонке нельзя писать свободный текст: только готовые имена и готовые фразы.'] },
      { h: 'Как удалить данные', p: ['Очистите данные этого сайта в настройках браузера. Все достижения исчезнут, восстановить их нельзя. Результат, отправленный в таблицу, останется на сервере и сам удалится через 7 дней.'] },
      { h: 'Изменения', p: [`23 декабря 2026 года добавлены разделы об онлайн-гонке и общей таблице. Если понадобятся статистика или новые данные, сначала обновится эта страница, а при необходимости мы спросим вашего согласия. Вопросы: ${tg}.`] },
    ],
  },
  en: {
    title: 'Privacy policy', description: 'What is stored, where it lives and how to delete it.', h1: 'Privacy policy',
    lead: 'In short: there are no accounts, ads, analytics or tracking cookies. The server receives only what an online race needs and, if you switch it on yourself, what the shared leaderboard needs.',
    sections: [
      { h: 'What is kept in your browser', p: ['The game writes the following to your browser’s local storage. While you play alone, it never leaves your device:'], list: ['coins, cars, upgrade levels, tuning and the chosen map;', 'counters for tasks (total distance, jumps, top speed and the like) and the day of your last daily gift;', 'your record on each map, with a recording of the pedal presses from that run (the ghost);', 'sound, graphics and ghost settings;', 'your online name, whether you agreed to appear on the leaderboard, and a random key used to update your result there.'] },
      { p: ['The game cannot work without this, so we do not ask for separate consent.'] },
      { h: 'Challenge links', p: ['A link holds only the recording of a run: map, car, part levels, distance and when the pedals were pressed. It says nothing about your name or device. You choose who gets it.'] },
      { h: 'Online races', p: ['The game connects to the server only when you open the “Onlayn” (online) or “Kunlik trassa” (daily track) window, and when it sends a result to the leaderboard. During a race the server receives the following, and the others in the room see the visible part of it:'], list: ['a name the game puts together from ready-made words (for example “Quvnoq Lochin 456”): you cannot type a real one;', 'your car, its part levels and its tuning;', 'where the car is on the road, 20 times a second;', 'at the finish, a recording of your pedal presses, which the server uses to check the result in quick races;', 'which of the six ready-made phrases you tapped.'] },
      { p: ['The server holds this in memory only while the room is open and never writes it to disk. Your IP address is used during the connection to stop too many connections from one place. It is not stored either.'] },
      { h: 'The shared daily leaderboard', p: ['Your result is sent only if you tick “Natijam reytingga yuborilsin” (send my result) yourself. The leaderboard keeps your online name, distance, time and the recording of the run, and other players can race against that recording. We store a fingerprint computed from your random key, not the key itself. Everything is deleted after 7 days.', `Untick the box and no further results are sent. To have a result removed sooner, tell us the name it appears under: ${tg}.`] },
      ...place('Where the server is', `The site, the game and the online server all run in one place: ${SERVER_PLACE.en}.`),
      { h: 'Server logs', p: ['The hosting service that delivers this site may keep a technical log, as with any website: IP address, time, page opened and browser type. It is there to protect against attacks. We do not use it to follow people.'] },
      { h: 'Third parties', p: ['Pages load nothing from other servers: fonts, pictures and code are all on this site. If you follow the Telegram link, Telegram’s own rules apply there.'] },
      { h: 'Children', p: ['Children may play this game. That is why we never ask for a name, age or address, why there are no purchases, and why nobody can type free text in an online race: only ready-made names and phrases.'] },
      { h: 'How to delete it', p: ['Clear this site’s data in your browser settings. All progress is erased and cannot be recovered. A result already sent to the leaderboard stays on the server and is deleted after 7 days.'] },
      { h: 'Changes', p: [`On 23 December 2026 we added the sections on online races and the leaderboard. If we ever need analytics or any new data, this page will be updated first and we will ask for consent where it is needed. Questions: ${tg}.`] },
    ],
  },
}

export const TERMS: Text<Doc> = {
  uz: {
    title: 'Foydalanish shartlari', description: 'O‘yindan foydalanish qoidalari, qisqa va oddiy tilda.', h1: 'Foydalanish shartlari', lead: `${B} bepul. Uni ochib o‘ynasangiz, quyidagi shartlarga rozi bo‘lasiz.`,
    sections: [
      { h: 'Nimaga ruxsat bor', list: ['O‘yinni shaxsiy maqsadda, istalgancha va bepul o‘ynash.', 'O‘yindan rasm va video olib, istalgan joyda chiqarish, shu jumladan reklama daromadi bor kanallarda.', 'Maqola va sharhda matbuot uchun sahifadagi rasmlardan foydalanish.'] },
      { h: 'Nimaga ruxsat yo‘q', list: ['O‘yinni yoki uning qismlarini ko‘chirib, o‘z nomingizdan chiqarish yoki sotish.', 'Mashina, xarita, ovoz va belgilarni yozma ruxsatsiz boshqa mahsulotda ishlatish.', 'Sayt ishiga ataylab xalaqit berish.'] },
      { h: 'Kafolat', p: ['O‘yin hozir ishlab chiqilmoqda va qanday bo‘lsa, shundayligicha beriladi. Yutuqlar brauzeringizda saqlangani uchun ular yo‘qolsa, tiklab berolmaymiz. Yangilanish mashina xususiyatlari va narxlarini o‘zgartirishi mumkin.'] },
      { h: 'Ochiq kodli qismlar', p: ['O‘yin ichidagi uchinchi tomon kutubxonalari o‘z litsenziyasi bilan qoladi. Ro‘yxati <a href="/uz/credits/">kreditlar sahifasida</a>.'] },
      { h: 'O‘zgarishlar va savollar', p: [`Shartlar o‘zgarsa, shu sahifadagi sana yangilanadi. Savollar: ${tg}.`] },
    ],
  },
  ru: {
    title: 'Условия использования', description: 'Правила пользования игрой, коротко и простыми словами.', h1: 'Условия использования', lead: `${B} — бесплатная игра. Открывая её, вы соглашаетесь с условиями ниже.`,
    sections: [
      { h: 'Что можно', list: ['Играть для себя, сколько угодно и бесплатно.', 'Снимать игру и публиковать снимки и видео где угодно, в том числе на каналах с доходом от рекламы.', 'Использовать изображения со страницы для прессы в статьях и обзорах.'] },
      { h: 'Чего нельзя', list: ['Копировать игру или её части и выпускать или продавать под своим именем.', 'Использовать машины, карты, звуки и логотип в другом продукте без письменного разрешения.', 'Намеренно мешать работе сайта.'] },
      { h: 'Гарантии', p: ['Игра ещё в разработке и предоставляется как есть. Достижения хранятся в вашем браузере, поэтому восстановить их после потери мы не сможем. Обновления могут менять характеристики машин и цены.'] },
      { h: 'Открытые компоненты', p: ['Сторонние библиотеки внутри игры остаются под своими лицензиями. Их список — <a href="/ru/credits/">на странице благодарностей</a>.'] },
      { h: 'Изменения и вопросы', p: [`Если условия изменятся, обновится дата на этой странице. Вопросы: ${tg}.`] },
    ],
  },
  en: {
    title: 'Terms of use', description: 'The rules for using the game, short and in plain words.', h1: 'Terms of use', lead: `${B} is free. By opening and playing it you accept the terms below.`,
    sections: [
      { h: 'What you may do', list: ['Play for yourself, as much as you like, for free.', 'Record the game and publish pictures and videos anywhere, including on channels that earn ad revenue.', 'Use the pictures from the press page in articles and reviews.'] },
      { h: 'What you may not do', list: ['Copy the game or parts of it and release or sell it as your own.', 'Use the cars, maps, sounds or logo in another product without written permission.', 'Deliberately interfere with the site.'] },
      { h: 'Warranty', p: ['The game is still in development and is provided as is. Progress is stored in your browser, so we cannot restore it if it is lost. Updates may change how cars behave and what they cost.'] },
      { h: 'Open source parts', p: ['Third-party libraries inside the game keep their own licences. They are listed on the <a href="/en/credits/">credits page</a>.'] },
      { h: 'Changes and questions', p: [`If the terms change, the date on this page changes too. Questions: ${tg}.`] },
    ],
  },
}

export const CREDITS: Text<Doc> = {
  uz: {
    title: 'Kreditlar va litsenziyalar', description: 'O‘yin va saytda ishlatilgan kutubxonalar, shriftlar va o‘z ishlarimiz.', h1: 'Kreditlar', lead: 'Mashina, xarita, ovoz va rasmlar shu o‘yin uchun yasalgan. Haqiqiy avtomobil chizmasi, 3D skan yoki yozib olingan ovoz ishlatilmagan.',
    sections: [
      { h: 'O‘zimizniki', list: ['28 mashina kuzovi: kod bilan chizilgan silliq yuzalar.', 'Osmon, tog‘, daraxt, yo‘l va buyumlar: kod bilan yasalgan.', 'Dvigatel, shina va ob-havo ovozlari: kod bilan hisoblangan.', 'Saytdagi hamma rasm va video: o‘yinning o‘zidan olingan.'] },
      { h: 'Boshqalarning ishi', p: ['Bu loyihalarsiz o‘yin bo‘lmasdi. Mualliflariga rahmat.'] },
    ],
  },
  ru: {
    title: 'Благодарности и лицензии', description: 'Библиотеки, шрифты и собственные материалы игры и сайта.', h1: 'Благодарности', lead: 'Машины, карты, звуки и изображения сделаны для этой игры. Чертежи настоящих автомобилей, 3D-сканы и записанные звуки не использовались.',
    sections: [
      { h: 'Наше', list: ['Кузова 28 машин: гладкие поверхности, построенные кодом.', 'Небо, горы, деревья, дорога и предметы: построены кодом.', 'Звуки двигателя, шин и погоды: рассчитаны кодом.', 'Все изображения и видео на сайте сняты в самой игре.'] },
      { h: 'Работа других людей', p: ['Без этих проектов игры бы не было. Спасибо их авторам.'] },
    ],
  },
  en: {
    title: 'Credits and licences', description: 'Libraries, fonts and our own work behind the game and this site.', h1: 'Credits', lead: 'The cars, maps, sounds and pictures were made for this game. No real car blueprints, 3D scans or recorded sounds were used.',
    sections: [
      { h: 'Our own work', list: ['Bodies of all 28 cars: smooth surfaces built by code.', 'Sky, mountains, trees, road and objects: built by code.', 'Engine, tyre and weather sounds: computed by code.', 'Every picture and video on this site was taken in the game itself.'] },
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
    uz: [['Nomi', B], ['Janri', 'tepalik poygasi, 2.5D fizika'], ['Qurilma', 'telefon va kompyuter brauzeri'], ['Narxi', 'bepul, reklama va xaridsiz'], ['O‘yin tili', 'o‘zbek'], ['Tarkibi', '28 mashina, 6 xarita, tuning, onlayn poyga (6 kishigacha), kunlik trassa'], ['Holati', 'ishlab chiqilmoqda'], ['Muallif', OWNER.name]],
    ru: [['Название', B], ['Жанр', 'гонка по холмам, физика 2.5D'], ['Устройства', 'браузер телефона и компьютера'], ['Цена', 'бесплатно, без рекламы и покупок'], ['Язык игры', 'узбекский'], ['Состав', '28 машин, 6 карт, тюнинг, онлайн-гонки (до 6 игроков), трасса дня'], ['Статус', 'в разработке'], ['Автор', OWNER.name]],
    en: [['Name', B], ['Genre', 'hill climb racing with 2.5D physics'], ['Platform', 'phone and desktop browsers'], ['Price', 'free, no ads or purchases'], ['Game language', 'Uzbek'], ['Content', '28 cars, 6 maps, tuning, online races for up to 6 players, a daily track'], ['Status', 'in development'], ['Developer', OWNER.name]],
  } as Text<[string, string][]>,
  shortTitle: { uz: 'Qisqa tavsif', ru: 'Краткое описание', en: 'Short description' },
  short: {
    uz: `${B} — brauzerda o‘ynaladigan bepul tepalik poygasi. O‘yinchi gaz va tormoz bilan mashinani muvozanatda tutadi, benzin tugaguncha uzoqroqqa boradi va yig‘ilgan tangaga kuchliroq mashina oladi. 28 mashinaning har biri o‘z massasi, yuritmasi va osmasi bilan hisoblanadi, olti xaritada o‘n ikki xil yer bor.`,
    ru: `${B} — бесплатная гонка по холмам, которая идёт прямо в браузере. Игрок удерживает машину в равновесии газом и тормозом, старается уехать как можно дальше на одном запасе бензина и покупает на монеты машины помощнее. У каждой из 28 машин своя масса, привод и подвеска, а на шести картах двенадцать видов покрытия.`,
    en: `${B} is a free hill climb game that runs in the browser. You balance the car with gas and brake, get as far as the fuel allows, and spend the coins you collect on something stronger. Each of the 28 cars is simulated with its own mass, drivetrain and suspension, and the six maps have twelve kinds of ground between them.`,
  },
  shots: { uz: 'Rasmlar', ru: 'Изображения', en: 'Pictures' },
  shotsNote: { uz: 'Rasmni bossangiz, to‘liq o‘lchamda ochiladi.', ru: 'Нажмите на изображение, чтобы открыть полный размер.', en: 'Select a picture to open it at full size.' },
  tuningAlt: { uz: 'Garajdagi tuning oynasi: qanotli, neonli kupe va ehtiyot qismlar', ru: 'Тюнинг в гараже: купе с антикрылом и неоном, рядом детали', en: 'Tuning in the garage: a coupe with a wing and neon, with parts to choose from' },
  raceAlt: { uz: 'Onlayn poyga starti: to‘rt mashina yonma-yon, raqiblar ustida ism yozilgan', ru: 'Старт онлайн-гонки: четыре машины рядом, над соперниками подписаны имена', en: 'The start of an online race: four cars side by side, with names above the rivals' },
  logo: { uz: 'Belgi (SVG)', ru: 'Логотип (SVG)', en: 'Logo (SVG)' },
}

export const LOST = {
  title: { uz: 'Sahifa topilmadi', ru: 'Страница не найдена', en: 'Page not found' },
  text: { uz: 'Bu yo‘l hech qayerga olib bormaydi. Bosh sahifadan boshlang.', ru: 'Эта дорога никуда не ведёт. Начните с главной страницы.', en: 'This road leads nowhere. Start again from the home page.' },
}
