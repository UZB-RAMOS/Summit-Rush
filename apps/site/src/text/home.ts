import type { Text } from '../lib/i18n.ts'

export const HOME = {
  title: { uz: 'brauzerda o‘ynaladigan tepalik poygasi', ru: 'гонка по холмам прямо в браузере', en: 'a hill climb game in your browser' },
  description: {
    uz: '30 mashina, 6 xarita va haqiqiy hisoblangan fizika. Brauzerda ochiladi: o‘rnatish va reklama yo‘q, akkaunt ixtiyoriy. O‘zbek, rus va ingliz tilida.',
    ru: '30 машин, 6 карт и честно просчитанная физика. Открывается в браузере: без установки и рекламы, аккаунт по желанию. На узбекском, русском и английском.',
    en: '30 cars, 6 maps and properly simulated physics. Opens in the browser with no install and no ads. An account is optional. In Uzbek, Russian and English.',
  },
  h1: { uz: 'Gazni bosing, dovondan oshing', ru: 'Газ в пол — и через перевал', en: 'Hit the gas, get over the pass' },
  lead: {
    uz: 'Benzin tugamasdan tepadan oshing, havoda mashinani tekislang, tangaga kuchliroq mashina oling.',
    ru: 'Перевалите через вершину, пока есть бензин, выровняйте машину в воздухе и купите на монеты что-нибудь помощнее.',
    en: 'Crest the hill before the fuel runs out, level the car in mid-air, and spend your coins on something stronger.',
  },
  fact: {
    uz: 'Telefon va kompyuterda, taxminan {mb} MB. Bepul.',
    ru: 'На телефоне и компьютере, около {mb} МБ. Бесплатно.',
    en: 'On phones and computers, about {mb} MB. Free.',
  },
  roadTitle: { uz: 'Sizni kutayotgan yo‘l', ru: 'Дорога, которая вас ждёт', en: 'The road ahead of you' },
  roadText: {
    uz: 'Bu chizma emas, birinchi xaritaning haqiqiy balandlik kesimi (balandligi ko‘rinarli bo‘lishi uchun cho‘zilgan). Uch kilometr, to‘rtta sinadigan ko‘prik, eng tik joyi 2 542-metrda.',
    ru: 'Это не рисунок, а настоящий профиль высот первой карты (по вертикали растянут для наглядности). Три километра, четыре хрупких моста, самый крутой подъём — на 2 542-м метре.',
    en: 'This is not an illustration. It is the actual elevation profile of the first map, stretched vertically so you can read it. Three kilometres, four bridges that can break, and the steepest climb at 2,542 m.',
  },
  roadLink: { uz: 'Yashil vodiy haqida batafsil', ru: 'Подробнее о Зелёной долине', en: 'More about Green Valley' },
  gripTitle: { uz: 'Yer o‘zgarsa, mashina ham o‘zgaradi', ru: 'Меняется дорога — меняется машина', en: 'Change the ground and you change the car' },
  gripText: {
    uz: 'O‘yinda o‘n ikki xil yer bor va har birining tishlashishi boshqacha. Muzda u asfaltdagidan olti barobar kam: o‘sha mashina, o‘sha pedal, natija butunlay boshqa.',
    ru: 'В игре двенадцать покрытий, и у каждого своё сцепление. На льду оно в шесть раз ниже, чем на асфальте: та же машина, та же педаль, а результат совсем другой.',
    en: 'There are twelve kinds of ground and each one grips differently. Ice has a sixth of the grip of asphalt: same car, same pedal, a completely different result.',
  },
  gripLabel: { uz: 'Tishlashish, asfaltga nisbatan', ru: 'Сцепление относительно асфальта', en: 'Grip compared with asphalt' },
  gripLink: { uz: 'Fizika qanday ishlaydi', ru: 'Как работает физика', en: 'How the physics works' },
  carsTitle: { uz: '30 mashina, biri ikkinchisiga o‘xshamaydi', ru: '30 машин, и все ведут себя по-разному', en: '30 cars that all drive differently' },
  carsText: {
    uz: 'Massasi, og‘irlik markazi, yuritmasi va osmasi har birida o‘ziniki. Ko‘rinishi hayotdagi mashinalardan ilhomlangan, nomlari esa o‘zimizniki.',
    ru: 'У каждой своя масса, центр тяжести, привод и подвеска. Облик вдохновлён настоящими автомобилями, а названия наши собственные.',
    en: 'Each has its own mass, centre of gravity, drivetrain and suspension. Their looks are inspired by real cars, and the names are our own.',
  },
  carsLink: { uz: 'Hamma mashinalarni solishtirish', ru: 'Сравнить все машины', en: 'Compare all the cars' },
  mapsTitle: { uz: 'Sakkizta xarita, o‘zgarib turadigan ob-havo', ru: 'Восемь карт и переменчивая погода', en: 'Eight maps and changing weather' },
  raceTitle: { uz: 'Do‘stlaringiz bilan bitta yo‘lda', ru: 'С друзьями на одной дороге', en: 'You and your friends on one road' },
  raceText: {
    uz: ['Olti kishigacha bitta yo‘lda, bir vaqtda yuradi. Do‘stingiz bo‘lmasa, “Tez poyga” ochiq xona topadi, bo‘sh joylarga kompyuter o‘tiradi. Har kim o‘zi tanlagan mashinada chiqadi, hammaniki birdek ozgina sekinlashtiriladi.', 'Mashinalar bir-biriga urilmaydi, shuning uchun hech kim sizni yo‘ldan chiqarib yubora olmaydi. Tez poygada marraga yetganlarning yurishini server qayta haydab tekshiradi. Ism ham, iboralar ham tayyor: erkin yozishma yo‘q.'],
    ru: ['До шести человек едут одновременно по одной дороге. Если друзей рядом нет, быстрая гонка найдёт открытую комнату, а свободные места займёт компьютер. Каждый едет на своей машине, и у всех она одинаково чуть замедлена.', 'Машины не сталкиваются, так что вытолкнуть вас с дороги никто не сможет. В быстрой гонке сервер проверяет финишировавших: заново проезжает их заезд. Имена и фразы готовые, свободной переписки нет.'],
    en: ['Up to six people drive the same road at the same time. If no friends are around, a quick race finds an open room and the computer fills the empty seats. Everyone drives their own car, and all of them are slowed a touch by the same amount.', 'Cars pass through each other, so nobody can shove you off the road. In quick races the server checks finishers by driving their run again. Names and phrases are ready-made, and there is no free chat.'],
  } as Text<string[]>,
  palsTitle: { uz: 'Do‘stlar ro‘yxati garajning o‘zida', ru: 'Список друзей прямо в гараже', en: 'Your friends list lives in the garage' },
  palsText: {
    uz: ['Do‘stingizni kodi yoki havolasi bilan qo‘shasiz. Ro‘yxatda kim garajda turgani, kim yo‘lda yurgani ko‘rinadi, bitta tugma uni poygaga chaqiradi. Taklif u yakka yurayotgan bo‘lsa ham yetib boradi.', 'Kuniga bir marta har bir do‘stga 50 tanga sovg‘a yuborsangiz bo‘ladi. “Rekordlar” oynasi kim qaysi xaritada uzoqroq borganini solishtiradi. Telefon raqami ham, email ham so‘ralmaydi.'],
    ru: ['Друга добавляют по коду или ссылке. В списке видно, кто стоит в гараже, а кто уже в дороге, и одна кнопка зовёт его в гонку. Приглашение дойдёт, даже если он едет один.', 'Раз в день каждому другу можно подарить 50 монет. Вкладка «Рекорды» сравнивает, кто на какой карте уехал дальше. Ни номер телефона, ни почта не нужны.'],
    en: ['You add a friend by code or link. The list shows who is in the garage and who is out on the road, and one button calls them into a race. The invitation reaches them even in the middle of a solo run.', 'Once a day you can send each friend a gift of 50 coins. The “Records” tab compares who got further on each map. No phone number or email is needed.'],
  } as Text<string[]>,
  extraTitle: { uz: 'Yurish tugagach ham ish bor', ru: 'Когда заезд закончился', en: 'After the run is over' },
  extra: {
    uz: [
      ['Garajingiz qurilmaga bog‘lanib qolmaydi', 'Login va parol o‘ylab topsangiz, tanga va mashinalaringiz telefonda ham, kompyuterda ham bir xil turadi. Keyingi safar o‘yin shu qurilmadagi eng boy akkauntni o‘zi ochadi.'],
      ['Mashinani o‘zingizniki qiling', '23 xil bo‘lim: bo‘yoq va milliy naqsh, bamper, kapot, spoyler, tom yuki, disk va shina, neon, haydovchi do‘ppisi. Tuning faqat ko‘rinishni o‘zgartiradi, tezlikka ta’sir qilmaydi.'],
      ['O‘z arvohingiz bilan poyga', 'Eng yaxshi yurishingiz yoningizda shaffof mashina bo‘lib yuradi. Uni do‘stingizga havola qilib yuborsangiz, u siz bilan bellashadi.'],
      ['Har kuni yangi trassa', 'Kunlik trassada hamma bir xil mashinada, bir xil yo‘lda yuradi. Farqni faqat haydash qiladi. Kuniga besh marta urinish mumkin, yangisi Toshkent vaqti bilan yarim tunda chiqadi.'],
      ['Takror va foto', 'Yurishni istalgan burchakdan qayta ko‘ring, soat va ob-havoni almashtirib rasmga oling.'],
    ],
    ru: [
      ['Гараж не привязан к устройству', 'Придумайте логин и пароль, и монеты с машинами будут одинаковыми на телефоне и компьютере. В следующий раз игра сама откроет самый богатый аккаунт на этом устройстве.'],
      ['Сделайте машину своей', '23 раздела: краска и национальный узор, бамперы, капот, спойлер, багажник на крыше, диски и шины, неон, тюбетейка для водителя. Тюнинг меняет только внешний вид и не влияет на скорость.'],
      ['Гонка с собственным призраком', 'Ваш лучший заезд едет рядом прозрачной машиной. Отправьте его другу ссылкой, и он поедет против вас.'],
      ['Новая трасса каждый день', 'На трассе дня у всех одна машина и одна дорога. Разница только в том, кто как водит. В день даётся пять попыток, новая трасса появляется в полночь по ташкентскому времени.'],
      ['Повтор и фото', 'Пересмотрите заезд с любой стороны, смените время суток и погоду и сделайте снимок.'],
    ],
    en: [
      ['A garage that follows you', 'Make up a login and password, and your coins and cars are the same on your phone and your computer. Next time the game opens the richest account on that device by itself.'],
      ['Make the car yours', '23 kinds of parts: paint and Uzbek ikat patterns, bumpers, hoods, spoilers, roof loads, wheels and tyres, neon, even a doʻppi cap for the driver. Tuning changes how the car looks, never how fast it is.'],
      ['Race your own ghost', 'Your best run drives beside you as a transparent car. Send it to a friend as a link and they can race you.'],
      ['A new track every day', 'On the daily track everyone gets the same car and the same road. Driving is the only difference. You get five tries a day, and a new track comes at midnight, Tashkent time.'],
      ['Replay and photos', 'Watch the run back from any angle, change the hour and the weather, and take a picture.'],
    ],
  } as Text<[string, string][]>,
  photoAlt: { uz: 'O‘yindagi foto rejimi: qizil mashina shom yorug‘ida', ru: 'Фоторежим в игре: красная машина на закате', en: 'Photo mode in the game: a red car at sunset' },
  honestTitle: { uz: 'Nima bepul, nima pullik', ru: 'Что бесплатно, а что нет', en: 'What is free and what is not' },
  honestText: {
    uz: 'Hamma mashina va xarita bepul ochiladi: tanga va olmos yo‘lda yig‘iladi. Bitta pullik narsa bor: xohlagan odam oylik Premium oladi, u bezaklar, missiyalar, qo‘shimcha tanga va olmos beradi. Reklama hozircha yo‘q. Bu saytda o‘ylab topilgan baho, sharh yoki o‘yinchilar sonini ham ko‘rmaysiz.',
    ru: 'Все машины и карты открываются бесплатно: монеты и алмазы собираются на дороге. Платное здесь одно: месячный Премиум по желанию, он даёт украшения, миссии, дополнительные монеты и алмазы. Рекламы пока нет. На этом сайте вы не увидите и выдуманных оценок, отзывов или числа игроков.',
    en: 'Every car and map can be unlocked for free with the coins and diamonds you pick up on the road. One thing costs money: an optional monthly Premium with decorations, missions and extra coins and diamonds. There are no ads for now. You will not find invented ratings, reviews or player counts on this site either.',
  },
  heroAlt: { uz: 'Havorang Dashling yo‘ldan tepalikka chiqmoqda, orqada qorli tog‘lar', ru: 'Голубая Dashling поднимается в гору, позади заснеженные горы', en: 'A light blue Dashling climbing a hill road with snowy mountains behind' },
}
