import type { Text } from '../lib/i18n.ts'

type Rows = [string, string][]
export const GUIDE_TEXT = {
  title: { uz: 'Qanday o‘ynaladi: boshqaruv, benzin, triklar', ru: 'Как играть: управление, бензин, трюки', en: 'How to play: controls, fuel and tricks' },
  description: {
    uz: 'Gaz va tormoz havoda nima qiladi, benzin necha metrga yetadi, triklar qancha tanga beradi va avval qaysi qismni yaxshilash kerak.',
    ru: 'Что делают газ и тормоз в воздухе, как не остаться без бензина, сколько монет дают трюки и что улучшать первым.',
    en: 'What gas and brake do in the air, how not to run dry, how many coins tricks pay, and which part to upgrade first.',
  },
  h1: { uz: 'Qanday o‘ynaladi', ru: 'Как играть', en: 'How to play' },
  lead: {
    uz: 'Ikkita pedal bor: gaz va tormoz. Qolgan hamma narsa ularni qachon qo‘yib yuborishni bilishda.',
    ru: 'Педалей две: газ и тормоз. Всё остальное — в умении вовремя их отпускать.',
    en: 'There are two pedals, gas and brake. The rest is knowing when to let go of them.',
  },
  controls: { uz: 'Boshqaruv', ru: 'Управление', en: 'Controls' },
  device: { uz: ['Amal', 'Klaviatura', 'Telefon', 'Gamepad'], ru: ['Действие', 'Клавиатура', 'Телефон', 'Геймпад'], en: ['Action', 'Keyboard', 'Phone', 'Gamepad'] } as Text<string[]>,
  keys: {
    uz: [['Gaz', '→ yoki D', 'o‘ng pedal', 'RT'], ['Tormoz, to‘xtagach orqaga', '← yoki A', 'chap pedal', 'LT'], ['Qayta start', 'R', 'yuqoridagi tugma', 'Y'], ['Pauza', 'Esc yoki P', 'yuqoridagi tugma', 'Start'], ['Ovozni o‘chirish', 'M', 'yuqoridagi tugma', '']],
    ru: [['Газ', '→ или D', 'правая педаль', 'RT'], ['Тормоз, после остановки задний ход', '← или A', 'левая педаль', 'LT'], ['Начать заново', 'R', 'кнопка сверху', 'Y'], ['Пауза', 'Esc или P', 'кнопка сверху', 'Start'], ['Выключить звук', 'M', 'кнопка сверху', '']],
    en: [['Gas', '→ or D', 'right pedal', 'RT'], ['Brake, then reverse once stopped', '← or A', 'left pedal', 'LT'], ['Restart', 'R', 'button at the top', 'Y'], ['Pause', 'Esc or P', 'button at the top', 'Start'], ['Mute', 'M', 'button at the top', '']],
  } as Text<string[][]>,
  padNote: { uz: 'Gamepad qo‘llab-quvvatlanadi, lekin haqiqiy pultda hali sinab ko‘rilmagan.', ru: 'Геймпад поддерживается, но на настоящем устройстве мы его ещё не проверяли.', en: 'Gamepads are supported, but we have not tested with a physical one yet.' },
  phoneAlt: { uz: 'Telefondagi ko‘rinish: chapda tormoz, o‘ngda gaz pedali', ru: 'Игра на телефоне: слева педаль тормоза, справа газ', en: 'The game on a phone: brake pedal on the left, gas on the right' },
  air: { uz: 'Havoda pedallar mashinani buradi', ru: 'В воздухе педали вращают машину', en: 'In the air, the pedals turn the car' },
  airText: {
    uz: ['Yerdan uzilgach, gaz mashinaning oldini ko‘taradi, tormoz esa tushiradi. Maqsad — qo‘nayotgan yeringizga parallel bo‘lish.', 'Ikkala g‘ildirak deyarli bir vaqtda tegsa, bu toza qo‘nish hisoblanadi va mukofotga 25% qo‘shiladi. Tomga tushsangiz, trik uchun hech narsa berilmaydi va kabina zarar ko‘radi.'],
    ru: ['После отрыва газ поднимает нос машины, а тормоз опускает. Цель — встать параллельно тому месту, куда вы приземляетесь.', 'Если обе оси касаются земли почти одновременно, приземление считается чистым, и к награде добавляется 25%. За посадку на крышу за трюк не платят, а кабина получает урон.'],
    en: ['Once you leave the ground, gas lifts the nose and brake drops it. Your goal is to be parallel to whatever you are landing on.', 'If both axles touch down almost together it counts as a clean landing and adds 25% to the reward. Land on the roof and the trick pays nothing, and the cabin takes damage.'],
  } as Text<string[]>,
  rewards: { uz: 'Nima uchun tanga beriladi', ru: 'За что дают монеты', en: 'What pays coins' },
  rewardHead: { uz: ['Voqea', 'Tanga'], ru: ['Событие', 'Монеты'], en: ['Event', 'Coins'] } as Text<string[]>,
  rewardRows: {
    uz: [['Yo‘ldagi tanga: sariq, to‘q sariq, havorang', '5, 25, 100'], ['Bir soniyadan uzun parvoz', '25, har yarim soniyaga yana 25'], ['To‘liq aylanish', '200'], ['O‘sha parvozdagi har keyingi aylanish', '500'], ['Nazorat nuqtasi, har 500 metrda', '150'], ['Marra', '500']],
    ru: [['Монета на дороге: жёлтая, оранжевая, голубая', '5, 25, 100'], ['Полёт дольше секунды', '25 и ещё 25 за каждые полсекунды'], ['Полный оборот', '200'], ['Каждый следующий оборот в том же полёте', '500'], ['Контрольная точка, каждые 500 метров', '150'], ['Финиш', '500']],
    en: [['Coins on the road: yellow, orange, light blue', '5, 25, 100'], ['A jump longer than one second', '25, plus 25 per extra half second'], ['A full flip', '200'], ['Each further flip in the same jump', '500'], ['Checkpoint, every 500 metres', '150'], ['Finish line', '500']],
  } as Text<Rows>,
  bonusNote: { uz: 'Yurish oxirida jami tanga xaritaning ko‘paytirgichiga ko‘payadi: Yashil vodiyda ×1, Tuz ko‘lida ×3.', ru: 'В конце заезда сумма умножается на коэффициент карты: ×1 в Зелёной долине, ×3 на Солёном озере.', en: 'At the end of a run the total is multiplied by the map’s bonus: ×1 in Green Valley, ×3 on Salt Lake.' },
  fuel: { uz: 'Benzin yurishni tugatadi, qo‘rquv emas', ru: 'Заезд заканчивает пустой бак', en: 'Running dry is what ends runs' },
  fuelText: {
    uz: ['Qizil kanistr bakni to‘ldiradi. Kanistrlar taxminan har 400–500 metrda turadi va yo‘l oxiriga borgan sari siyraklashadi. Nazorat nuqtasi ham bakka 30% qo‘shadi.', 'Dvigatel ishlab turgan mashina joyida tursa ham benzin yoqadi, gaz to‘liq bosilganda esa taxminan uch barobar ko‘p. Tushishda pedalni qo‘yib yuboring, lekin to‘xtab dam olmang.', 'Bak tugagach ham bir oz vaqt bor: mashina g‘ildirab kanistrgacha yetib borsa, yurish davom etadi.'],
    ru: ['Красная канистра наполняет бак. Канистры стоят примерно через каждые 400–500 метров, и к концу дороги реже. Контрольная точка тоже добавляет 30% бака.', 'Двигатель жжёт бензин, даже когда машина стоит, а на полном газу — примерно втрое больше. На спуске отпускайте педаль, но не останавливайтесь отдохнуть.', 'Когда бак опустел, ещё есть немного времени: если докатитесь до канистры, заезд продолжится.'],
    en: ['A red can fills the tank. Cans stand roughly every 400–500 metres and thin out towards the end. Each checkpoint also adds 30%.', 'The engine burns fuel even when the car is standing still, and about three times as much at full gas. Let go on the way down, but do not stop to rest.', 'An empty tank is not the end just yet. If you can roll as far as the next can, the run continues.'],
  } as Text<string[]>,
  crash: { uz: 'Ag‘darilish, kabina va davom etish', ru: 'Переворот, кабина и продолжение', en: 'Rolling over, the cabin, and carrying on' },
  crashText: {
    uz: ['Tomda ikki soniya yotsangiz, yurish tugaydi. Tomga har bir qattiq zarba kabina mustahkamligini kamaytiradi, nolga tushsa ham yurish tugaydi.', 'Ag‘darilgach, yurishda bir marta oxirgi nazorat nuqtasidan davom etish mumkin. Bu bepul: tangalar qo‘shiladi, lekin rekord birinchi to‘xtashgacha hisoblanadi.'],
    ru: ['Две секунды на крыше — и заезд окончен. Каждый сильный удар крышей снижает прочность кабины, и когда она дойдёт до нуля, заезд тоже закончится.', 'После аварии один раз за заезд можно продолжить с последней контрольной точки. Это бесплатно: монеты засчитаются, но рекорд считается до первой остановки.'],
    en: ['Two seconds on the roof ends the run. Every hard knock to the roof wears down the cabin, and when that reaches zero the run ends too.', 'After a crash you can continue once per run from the last checkpoint. It is free: the coins count, but your record is measured to the first stop.'],
  } as Text<string[]>,
  parts: { uz: 'Avval nimani yaxshilash kerak', ru: 'Что улучшать первым', en: 'What to upgrade first' },
  partsText: {
    uz: 'Har mashinada besh qism bor, har biri o‘n daraja. Birinchi daraja Uchqun uchun 400 tanga, har keyingisi 35% qimmat. Boshida uch-to‘rt darajadan hamma qismga bo‘lib bering: bitta qismni o‘ngacha olib chiqish ancha qimmatga tushadi.',
    ru: 'У каждой машины пять узлов по десять уровней. Первый уровень для Uchqun стоит 400 монет, каждый следующий дороже на 35%. Сначала поднимите все узлы на три-четыре уровня: довести один до десятого выходит намного дороже.',
    en: 'Every car has five parts with ten levels each. The first level costs 400 coins on the Uchqun and each one after that is 35% dearer. Start by taking every part to three or four: pushing a single part to ten costs far more.',
  },
  partsHead: { uz: ['Qism', 'O‘ninchi darajada nima beradi'], ru: ['Узел', 'Что даёт десятый уровень'], en: ['Part', 'What level ten gives you'] } as Text<string[]>,
  partsRows: {
    uz: [['Dvigatel', 'tortish kuchi 50% ko‘proq'], ['Shina', 'tishlashish 25% ko‘proq, hamma yerda'], ['Osma', 'yo‘li 30% uzunroq, tebranish tezroq so‘nadi'], ['Bak', '70% kattaroq'], ['Aerodinamika', 'havo qarshiligi 20% kamroq, havoda burilish 40% tezroq boshlanadi']],
    ru: [['Двигатель (Dvigatel)', 'тяга на 50% больше'], ['Шины (Shina)', 'сцепление на 25% выше на любом покрытии'], ['Подвеска (Osma)', 'ход на 30% длиннее, раскачка гаснет быстрее'], ['Бак (Bak)', 'на 70% больше'], ['Аэродинамика (Aerodinamika)', 'сопротивление воздуха на 20% ниже, вращение в воздухе начинается на 40% быстрее']],
    en: [['Engine (Dvigatel)', '50% more pulling power'], ['Tyres (Shina)', '25% more grip on every surface'], ['Suspension (Osma)', '30% more travel, and bouncing settles sooner'], ['Tank (Bak)', '70% bigger'], ['Aerodynamics (Aerodinamika)', '20% less drag, and air rotation picks up 40% faster']],
  } as Text<Rows>,
  physics: { uz: 'Nega bir mashina chiqadi, boshqasi yo‘q', ru: 'Почему одна машина заезжает, а другая нет', en: 'Why one car gets up and another does not' },
  physicsText: {
    uz: ['Mashinani tepaga dvigatel emas, shina tortadi. Shina yerni qancha ushlasa va unga qancha og‘irlik tushsa, shuncha kuch uzatadi. Bundan ortig‘i g‘ildirakni bo‘sh aylantiradi.', 'Old yuritmali mashinada tortadigan g‘ildirakka og‘irlikning taxminan yarmi tushadi, qiyalikda undan ham kam. Shuning uchun Uchqun asfaltda 45% qiyalikka chiqadi, qorda esa 25% da to‘xtaydi. To‘liq yuritmali Kubik o‘sha qorda 64% ga chiqadi.', 'Demak, tepalikda sirpansangiz, gazni ko‘proq bosish yordam bermaydi. Pastda tezlik yig‘ing yoki shinani yaxshilang.'],
    ru: ['В гору машину тянет не двигатель, а шины. Они передают столько силы, сколько позволяют сцепление и приходящийся на них вес. Всё, что сверх этого, просто крутит колёса вхолостую.', 'У переднеприводной машины на ведущие колёса приходится около половины веса, а на подъёме ещё меньше. Поэтому Uchqun берёт с места 45% на асфальте, а на снегу останавливается на 25%. Полноприводный Kubik на том же снегу заезжает на 64%.', 'Значит, если вы буксуете на подъёме, давить на газ бесполезно. Наберите скорость внизу или улучшите шины.'],
    en: ['It is the tyres that pull a car uphill, not the engine. They pass on only as much force as their grip and the weight resting on them allow. Anything beyond that just spins the wheels.', 'A front-wheel-drive car has about half its weight on the driven wheels, and less on a slope. That is why the Uchqun climbs 45% on asphalt but gives up at 25% on snow. The all-wheel-drive Kubik manages 64% on the same snow.', 'So if you are slipping on a hill, more gas will not help. Build speed at the bottom or upgrade the tyres.'],
  } as Text<string[]>,
  gripCaption: { uz: 'Yer turlari: tishlashish va yurishga qarshilik', ru: 'Покрытия: сцепление и сопротивление качению', en: 'Surfaces: grip and rolling resistance' },
  gripHead: { uz: ['Yer', 'Tishlashish', 'Qarshilik'], ru: ['Покрытие', 'Сцепление', 'Сопротивление'], en: ['Surface', 'Grip', 'Drag'] } as Text<string[]>,
  how: { uz: 'Qiyalik foizi qanday o‘lchangan: mashina yaxshilanmagan holda joyidan qo‘zg‘alib, 60 metr yo‘lni o‘yin fizikasida mustaqil o‘tgan.', ru: 'Как измеряли процент подъёма: машина без улучшений трогалась с места и должна была сама проехать 60 метров в физике игры.', en: 'How the grades were measured: an un-upgraded car started from a standstill and had to cover 60 metres on its own in the game’s physics.' },
  bridges: { uz: 'Ko‘priklar: to‘xtamang, sinadi', ru: 'Мосты: не останавливайтесь, сломаются', en: 'Bridges: do not stop, they break' },
  bridgesText: {
    uz: 'Jarliklar ustida eski yog‘och ko‘priklar turadi: {n} tagacha har xaritada. 22 km/soatdan tez o‘tsangiz, ularga hech narsa qilmaydi. Sekinlashsangiz, taxtalar yorila boshlaydi, to‘xtasangiz, ikki soniyacha ichida sinadi, og‘ir mashina ostida undan ham tez. Jarga tushish yurishni tugatmaydi: qirg‘og‘idan chiqib ketsa bo‘ladi, faqat vaqt va benzin yo‘qotasiz. Baland ko‘priklar boshqacha: oldidagi ko‘k belgida kerakli tezlik yozilgan. Yetsa, sakratgich sizni ustiga, to‘q sariq tangalar yoniga chiqaradi, yetmasa, pastki yo‘l bilan o‘tib ketasiz.',
    ru: 'Через овраги перекинуты старые деревянные мосты: до {n} на карте. Быстрее 22 км/ч им ничего не будет. Если замедлиться, доски начнут трещать, а если встать, мост рухнет примерно за две секунды, под тяжёлой машиной ещё быстрее. Падение в овраг не заканчивает заезд: по склону можно выбраться, вы потеряете только время и бензин. Высокие мосты устроены иначе: на синем знаке перед ними написана нужная скорость. Хватит её — трамплин забросит вас наверх, к оранжевым монетам, не хватит — проедете понизу.',
    en: 'Old wooden bridges cross the gullies, up to {n} of them on a map. Above 22 km/h they take no harm. Slow down and the planks begin to crack. Stop and the bridge gives way in about two seconds, or sooner under a heavy car. Falling in does not end the run: you can climb out up the bank and lose only time and fuel. High bridges work differently. The blue sign before each one shows the speed you need. Make it and the ramp throws you on top, to a row of orange coins. Miss it and you pass underneath.',
  },
}
