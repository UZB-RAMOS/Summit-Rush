import type { Text } from '../lib/i18n.ts'

export const HOME = {
  title: { uz: 'brauzerda o‘ynaladigan tepalik poygasi', ru: 'гонка по холмам прямо в браузере', en: 'a hill climb game in your browser' },
  description: {
    uz: '28 mashina, 6 xarita va haqiqiy hisoblangan fizika. Brauzerda ochiladi: o‘rnatish, ro‘yxatdan o‘tish va reklama yo‘q.',
    ru: '28 машин, 6 карт и честно просчитанная физика. Открывается в браузере: без установки, регистрации и рекламы.',
    en: '28 cars, 6 maps and properly simulated physics. Opens in the browser with no install, no sign-up and no ads.',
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
    uz: 'Bu chizma emas, birinchi xaritaning haqiqiy balandlik kesimi (balandligi ko‘rinarli bo‘lishi uchun cho‘zilgan). Uch kilometr, uchta ko‘prik, eng tik joyi 1 740-metrda.',
    ru: 'Это не рисунок, а настоящий профиль высот первой карты (по вертикали растянут для наглядности). Три километра, три моста, самый крутой подъём — на 1 740-м метре.',
    en: 'This is not an illustration. It is the actual elevation profile of the first map, stretched vertically so you can read it. Three kilometres, three bridges, and the steepest climb at 1,740 m.',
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
  carsTitle: { uz: '28 mashina, biri ikkinchisiga o‘xshamaydi', ru: '28 машин, и все ведут себя по-разному', en: '28 cars that all drive differently' },
  carsText: {
    uz: 'Massasi, og‘irlik markazi, yuritmasi va osmasi har birida o‘ziniki. Hamma brend va shakl shu o‘yin uchun o‘ylab topilgan.',
    ru: 'У каждой своя масса, центр тяжести, привод и подвеска. Все марки и формы придуманы для этой игры.',
    en: 'Each has its own mass, centre of gravity, drivetrain and suspension. Every brand and body shape was made up for this game.',
  },
  carsLink: { uz: 'Hamma mashinalarni solishtirish', ru: 'Сравнить все машины', en: 'Compare all the cars' },
  mapsTitle: { uz: 'Olti xarita, olti xil ob-havo', ru: 'Шесть карт, шесть погод', en: 'Six maps, six kinds of weather' },
  raceTitle: { uz: 'Do‘stlaringiz bilan bitta yo‘lda', ru: 'С друзьями на одной дороге', en: 'You and your friends on one road' },
  raceText: {
    uz: ['Xona oching va havolani yuboring: olti kishigacha bitta yo‘lda, bir vaqtda yuradi. Do‘stingiz bo‘lmasa, “Tez poyga” ochiq xona topadi, bo‘sh joylarga kompyuter o‘tiradi.', 'Mashinalar bir-biriga urilmaydi, shuning uchun hech kim sizni yo‘ldan chiqarib yubora olmaydi. Tez poygada marraga yetganlarning yurishini server qayta haydab tekshiradi. Ism ham, iboralar ham tayyor: erkin yozishma yo‘q.'],
    ru: ['Откройте комнату и отправьте ссылку: до шести человек едут одновременно по одной дороге. Если друзей рядом нет, быстрая гонка найдёт открытую комнату, а свободные места займёт компьютер.', 'Машины не сталкиваются, так что вытолкнуть вас с дороги никто не сможет. В быстрой гонке сервер проверяет финишировавших: заново проезжает их заезд. Имена и фразы готовые, свободной переписки нет.'],
    en: ['Open a room and send the link: up to six people drive the same road at the same time. If no friends are around, a quick race finds an open room and the computer fills the empty seats.', 'Cars pass through each other, so nobody can shove you off the road. In quick races the server checks finishers by driving their run again. Names and phrases are ready-made, and there is no free chat.'],
  } as Text<string[]>,
  extraTitle: { uz: 'Yurish tugagach ham ish bor', ru: 'Когда заезд закончился', en: 'After the run is over' },
  extra: {
    uz: [
      ['Mashinani o‘zingizniki qiling', 'Bo‘yoq, oyna pardasi, disk, spoyler, neon va chiroq rangi. Tuning faqat ko‘rinishni o‘zgartiradi, tezlikka ta’sir qilmaydi.'],
      ['O‘z arvohingiz bilan poyga', 'Eng yaxshi yurishingiz yoningizda shaffof mashina bo‘lib yuradi. Uni do‘stingizga havola qilib yuborsangiz, u siz bilan bellashadi.'],
      ['Har kuni yangi trassa', 'Kunlik trassada hamma bir xil mashinada, bir xil yo‘lda yuradi. Farqni faqat haydash qiladi. Yangisi Toshkent vaqti bilan yarim tunda chiqadi.'],
      ['Takror va foto', 'Yurishni istalgan burchakdan qayta ko‘ring, soat va ob-havoni almashtirib rasmga oling.'],
    ],
    ru: [
      ['Сделайте машину своей', 'Краска, тонировка, диски, спойлер, неон и цвет фар. Тюнинг меняет только внешний вид и не влияет на скорость.'],
      ['Гонка с собственным призраком', 'Ваш лучший заезд едет рядом прозрачной машиной. Отправьте его другу ссылкой, и он поедет против вас.'],
      ['Новая трасса каждый день', 'На трассе дня у всех одна машина и одна дорога. Разница только в том, кто как водит. Новая появляется в полночь по ташкентскому времени.'],
      ['Повтор и фото', 'Пересмотрите заезд с любой стороны, смените время суток и погоду и сделайте снимок.'],
    ],
    en: [
      ['Make the car yours', 'Paint, window tint, wheels, spoiler, neon and lamp colour. Tuning changes how the car looks, never how fast it is.'],
      ['Race your own ghost', 'Your best run drives beside you as a transparent car. Send it to a friend as a link and they can race you.'],
      ['A new track every day', 'On the daily track everyone gets the same car and the same road. Driving is the only difference. A new one comes at midnight, Tashkent time.'],
      ['Replay and photos', 'Watch the run back from any angle, change the hour and the weather, and take a picture.'],
    ],
  } as Text<[string, string][]>,
  photoAlt: { uz: 'O‘yindagi foto rejimi: qizil mashina shom yorug‘ida', ru: 'Фоторежим в игре: красная машина на закате', en: 'Photo mode in the game: a red car at sunset' },
  honestTitle: { uz: 'Pulga ustunlik sotilmaydi', ru: 'Преимущество здесь не продаётся', en: 'You cannot buy an advantage' },
  honestText: {
    uz: 'O‘yinda xarid ham, reklama ham yo‘q. Mashina va qismlar faqat yo‘lda yig‘ilgan tangaga olinadi. Bu saytda o‘ylab topilgan baho, sharh yoki o‘yinchilar sonini ham ko‘rmaysiz.',
    ru: 'В игре нет ни покупок, ни рекламы. Машины и детали покупаются только за монеты, собранные на дороге. На этом сайте вы не увидите и выдуманных оценок, отзывов или числа игроков.',
    en: 'There are no purchases and no ads. Cars and parts cost only the coins you pick up on the road. You will not find invented ratings, reviews or player counts on this site either.',
  },
  heroAlt: { uz: 'Qizil Shevar Uchqun tuproq yo‘ldan tepalikka chiqmoqda, orqada qorli tog‘lar', ru: 'Красная Shevar Uchqun поднимается по грунтовой дороге, позади заснеженные горы', en: 'A red Shevar Uchqun climbing a dirt road with snowy mountains behind' },
}
