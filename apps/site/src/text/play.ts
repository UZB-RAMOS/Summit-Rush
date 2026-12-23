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
    uz: ['Chrome, Edge, Firefox yoki Safari brauzerining yangi versiyasi. O‘yin WebGL 2 va WebAssembly bilan ishlaydi.', 'Telefonda uni yotqizib ushlang: yo‘l ko‘proq ko‘rinadi.', 'Grafika qurilmaga o‘zi moslashadi. Sekin ishlasa, “Sozlash” oynasidan pastroq darajani tanlang.', 'Yolg‘iz yurganda internet faqat ochilish uchun kerak. Onlayn poyga va umumiy reytingga esa doimiy ulanish lozim.'],
    ru: ['Свежая версия Chrome, Edge, Firefox или Safari. Игра работает на WebGL 2 и WebAssembly.', 'Телефон держите горизонтально: так видно больше дороги.', 'Графика сама подстраивается под устройство. Если игра тормозит, выберите уровень ниже в окне «Sozlash» (настройка).', 'В одиночных заездах интернет нужен только для запуска. Для онлайн-гонок и общей таблицы нужно постоянное соединение.'],
    en: ['A recent version of Chrome, Edge, Firefox or Safari. The game uses WebGL 2 and WebAssembly.', 'Hold a phone sideways: you see more of the road.', 'Graphics adapt to your device. If it still runs slowly, pick a lower level in the “Sozlash” (settings) panel.', 'Driving alone, you need the internet only to open the game. Online races and the shared leaderboard need a steady connection.'],
  } as Text<string[]>,
  wordsTitle: { uz: '', ru: 'Меню игры пока на узбекском', en: 'The game menus are in Uzbek for now' },
  wordsText: {
    uz: '',
    ru: 'Перевод интерфейса ещё не сделан. Кнопок немного, вот всё, что понадобится:',
    en: 'The interface has not been translated yet. There are not many buttons, and these are the ones you will need:',
  },
  words: {
    uz: [],
    ru: [['Haydash', 'Ехать'], ['Gaz / Tormoz', 'Газ / Тормоз'], ['Sotib olish', 'Купить'], ['Mashinalar', 'Машины'], ['Kuchaytirish', 'Улучшения'], ['Tuning', 'Тюнинг'], ['Xaritalar', 'Карты'], ['Vazifalar', 'Задания и подарок дня'], ['Oʻrnatish / Olish', 'Установить / Забрать'], ['Onlayn', 'Гонка с другими людьми'], ['Tez poyga', 'Быстрая гонка'], ['Xona ochish / Kirish', 'Открыть комнату / Войти'], ['Boshlash', 'Начать'], ['Kunlik trassa', 'Трасса дня'], ['Davom etish', 'Продолжить'], ['Qayta start', 'Начать заново'], ['Garaj', 'Гараж'], ['Takror koʻrish', 'Повтор'], ['Doʻstni chaqirish', 'Вызвать друга'], ['Sozlash', 'Настройка'], ['Dvigatel, Shina, Osma, Bak', 'Двигатель, шины, подвеска, бак']],
    en: [['Haydash', 'Drive'], ['Gaz / Tormoz', 'Gas / Brake'], ['Sotib olish', 'Buy'], ['Mashinalar', 'Cars'], ['Kuchaytirish', 'Upgrades'], ['Tuning', 'Tuning'], ['Xaritalar', 'Maps'], ['Vazifalar', 'Tasks and the daily gift'], ['Oʻrnatish / Olish', 'Fit / Collect'], ['Onlayn', 'Race other people'], ['Tez poyga', 'Quick race'], ['Xona ochish / Kirish', 'Open a room / Join'], ['Boshlash', 'Start'], ['Kunlik trassa', 'Daily track'], ['Davom etish', 'Continue'], ['Qayta start', 'Restart'], ['Garaj', 'Garage'], ['Takror koʻrish', 'Replay'], ['Doʻstni chaqirish', 'Challenge a friend'], ['Sozlash', 'Settings'], ['Dvigatel, Shina, Osma, Bak', 'Engine, tyres, suspension, tank']],
  } as Text<[string, string][]>,
  saveTitle: { uz: 'Yutuqlar qayerda saqlanadi', ru: 'Где хранятся достижения', en: 'Where your progress is kept' },
  saveText: {
    uz: 'Tanga, mashina va rekordlar faqat shu brauzerda turadi, onlayn yutgan tangangiz ham. Brauzer ma’lumotini tozalasangiz yoki boshqa qurilmadan kirsangiz, o‘yin boshidan boshlanadi.',
    ru: 'Монеты, машины и рекорды хранятся только в этом браузере, в том числе выигранное онлайн. Если очистить его данные или зайти с другого устройства, игра начнётся сначала.',
    en: 'Coins, cars and records live only in this browser, including what you win online. Clear its data or switch devices and you start over.',
  },
}
