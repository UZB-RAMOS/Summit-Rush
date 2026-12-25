import type { Text } from '../lib/i18n.ts'

export const PLAY = {
  title: { uz: 'O‘yin haqida va qurilma talablari', ru: 'Об игре и требования к устройству', en: 'About the game and what you need' },
  description: {
    uz: 'O‘yin brauzerda ochiladi, o‘rnatish shart emas. Boshqaruv, qurilma talablari va nechta megabayt yuklanishi.',
    ru: 'Игра открывается в браузере, устанавливать ничего не нужно. Управление, требования к устройству и объём загрузки.',
    en: 'The game opens in your browser with nothing to install. Controls, device requirements and download size.',
  },
  h1: { uz: 'Oching va haydang', ru: 'Открыл и поехал', en: 'Open it and drive' },
  lead: {
    uz: 'O‘yin to‘g‘ridan-to‘g‘ri shu saytda ishlaydi. Birinchi marta taxminan {mb} MB yuklanadi, keyin brauzer uni eslab qoladi.',
    ru: 'Игра работает прямо на этом сайте. В первый раз загружается около {mb} МБ, потом браузер берёт их из памяти.',
    en: 'The game runs right here on this site. The first visit downloads about {mb} MB, and your browser keeps it after that.',
  },
  open: { uz: 'O‘yinni ochish', ru: 'Открыть игру', en: 'Open the game' },
  video: { uz: 'Yashil vodiyda haydash, ovozsiz video', ru: 'Заезд по Зелёной долине, видео без звука', en: 'A drive through Green Valley, video without sound' },
  videoNote: {
    uz: 'Video o‘yinning o‘zidan yozilgan. Mashinani dasturiy haydovchi boshqaryapti.',
    ru: 'Видео записано в самой игре. Машиной управляет тестовая программа.',
    en: 'Recorded in the game itself. A test driver program is at the wheel.',
  },
  needTitle: { uz: 'Nima kerak', ru: 'Что понадобится', en: 'What you need' },
  need: {
    uz: ['Chrome, Edge, Firefox yoki Safari brauzerining yangi versiyasi. O‘yin WebGL 2 va WebAssembly bilan ishlaydi.', 'Telefon, planshet yoki kompyuter: har biriga tugmalar alohida joylashadi. Telefonni yotqizib ushlang, yo‘l ko‘proq ko‘rinadi.', 'Grafika qurilmaga o‘zi moslashadi. Sekin ishlasa, garajdagi menyudan “Sozlash” oynasini ochib, pastroq darajani tanlang.', 'Yolg‘iz yurganda internet faqat ochilish uchun kerak. Onlayn poyga va umumiy reytingga esa doimiy ulanish lozim.'],
    ru: ['Свежая версия Chrome, Edge, Firefox или Safari. Игра работает на WebGL 2 и WebAssembly.', 'Телефон, планшет или компьютер: для каждого кнопки расположены по-своему. Телефон держите горизонтально, так видно больше дороги.', 'Графика сама подстраивается под устройство. Если игра тормозит, откройте в меню гаража «Настройки» и выберите уровень ниже.', 'В одиночных заездах интернет нужен только для запуска. Для онлайн-гонок и общей таблицы нужно постоянное соединение.'],
    en: ['A recent version of Chrome, Edge, Firefox or Safari. The game uses WebGL 2 and WebAssembly.', 'A phone, tablet or computer: the buttons are laid out for each. Hold a phone sideways and you see more of the road.', 'Graphics adapt to your device. If it still runs slowly, open “Settings” from the garage menu and pick a lower level.', 'Driving alone, you need the internet only to open the game. Online races and the shared leaderboard need a steady connection.'],
  } as Text<string[]>,
  wordsTitle: { uz: 'Uch til va belgilar', ru: 'Три языка и значки', en: 'Three languages, and icons' },
  wordsText: {
    uz: 'O‘yin o‘zbek, rus va ingliz tilida. Tilni kirish oynasida yoki garajdagi “Akkaunt” oynasida almashtirasiz. Har tugmada belgi bor, birinchi yurishda barmoq qaysi pedalni bosishni ko‘rsatadi: hali o‘qishni bilmaydigan bola ham tushunadi.',
    ru: 'Игра на узбекском, русском и английском. Язык меняется при входе и в окне «Аккаунт» в гараже. На каждой кнопке есть значок, а в первом заезде палец показывает, какую педаль нажать: разберётся и ребёнок, который ещё не читает.',
    en: 'The game speaks Uzbek, Russian and English. Change the language on the first screen or in the “Account” window in the garage. Every button carries an icon, and on the first run a finger shows which pedal to press, so a child who cannot read yet can follow along.',
  },
  saveTitle: { uz: 'Yutuqlar qayerda saqlanadi', ru: 'Где хранятся достижения', en: 'Where your progress is kept' },
  saveText: {
    uz: 'Akkaunt ochsangiz, tanga, mashina va rekordlar shu saytning serverida ham turadi: boshqa qurilmada login va parol bilan kirasiz. Akkauntsiz o‘ynasangiz, hammasi faqat shu brauzerda qoladi va uning ma’lumoti tozalansa, o‘chadi. O‘yin yangilansa, ikkala holda ham yutuqlar joyida qoladi.',
    ru: 'С аккаунтом монеты, машины и рекорды хранятся и на сервере этого сайта: на другом устройстве войдите с логином и паролем. Без аккаунта всё остаётся только в этом браузере и пропадёт, если очистить его данные. Обновления игры достижения не трогают ни в том, ни в другом случае.',
    en: 'With an account, your coins, cars and records are also kept on this site’s server: sign in on another device with your login and password. Without one, everything stays in this browser only and is lost if you clear its data. Game updates leave your progress alone either way.',
  },
}
