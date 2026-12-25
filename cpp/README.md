# C++ namunasi: 15 mashina va yuradigan oq chiroq

Siz yuborgan kodlarning tuzatilgan nusxasi: birinchi to'plam (`curve.hpp`, `main.cpp`, 5 mashina) va ikkinchi to'plam (`garage_10.hpp`, `main_batch2.cpp`, 10 mashina). Rasm chizadigan qism ikkalasi uchun umumiy: `render.hpp`. O'yinning o'zi TypeScript'da, bu papka undan mustaqil.

Dastur har mashina uchun rasm (`.bmp`) va Blender ochadigan 3D fayl (`.obj`) yozadi. Tayyor rasmlar: `natija/`.

## Ishga tushirish (PowerShell, loyiha papkasida)

```powershell
& "C:\Program Files\Windhawk\Compiler\bin\clang++.exe" --target=x86_64-w64-mingw32 -std=c++17 -O2 -static cpp/main.cpp -o cpp/garaj.exe
```

```powershell
./cpp/garaj.exe cpp 3.6
```

Ikkinchi to'plam:

```powershell
& "C:\Program Files\Windhawk\Compiler\bin\clang++.exe" --target=x86_64-w64-mingw32 -std=c++17 -O2 -static cpp/main_batch2.cpp -o cpp/garaj2.exe
```

```powershell
./cpp/garaj2.exe cpp 3.6
```

Birinchi so'z — papka, keyingi son — sahna vaqti (0–6 soniya): kamera va chiroq shunga qarab yuradi.

## Nima tuzatildi

| Asl kodda | Endi |
|---|---|
| Kontur yarmida boshqa splaynga sakrardi: yuza 86–116 sm ga yirtilardi | Bitta splayn yettita nuqtadan o'tadi, eng uzun qirra 15 sm dan kichik (dastur o'zi tekshiradi) |
| Catmull-Rom: chiziqning aksi har kesimda sinardi | Kubik splayn, egriligi ham uzluksiz |
| Normal `{x, y-0.55, 0}`: kapot va oyna qiyaligi hisobga olinmasdi | Normal yuzaning o'zidan |
| Uchburchaklar, g'ildirak, arka, oyna, chiroq yo'q edi | Hammasi bor, old va orqa tomoni yopiq |
| "Strip Peak" doim 0.00: o'lchov nuqtasi kuzovda emasdi | Kuzovning haqiqiy nuqtalarida o'lchanadi |
| Kamera mashina ichidan o'tardi, pol kamerasi "tepa"ni ag'darmasdi | Kamida 5,4 m masofa, to'g'ri ko'zgu |
| Arkalar oralig'i `wheelbase` ga teng emas, g'ildirak past qanotni teshardi | O'qlar markazlanadi, qanot kerakli joyda ko'tariladi |
| `<algorithm>` ulanmagan (ba'zi kompilyatorlarda xato) | Ulangan |

## Ikkinchi to'plamda nima tuzatildi

| Asl kodda | Endi |
|---|---|
| `evaluateCamera`, `makeFloorReflectionCamera`, `CameraRig` ulangan fayllarda yo'q edi (ular `main.cpp` da qolgan): kod yig'ilmasdi | Umumiy `render.hpp` ichida |
| `loftCarBody(car)` natijasidan `mesh.size()` so'ralardi, tuzatilgan `curve.hpp` da bunday emas | Har mashina to'liq quriladi: kuzov, g'ildirak, oyna, chiroq |
| "Strip Peak" hamma mashina uchun bitta havodagi nuqtada o'lchanardi | Har mashinaning o'z kuzovida o'lchanadi |
| Faqat raqam chop etardi | Rasm (`.bmp`) va 3D fayl (`.obj`) ham yozadi, kuzov butunligini o'zi tekshiradi |

O'yindagi shu nomli mashinalar bu jadvaldan faqat uzunlik, balandlik, o'qlar oralig'i, g'ildirak va rangni oladi; ularning kuzovi ancha batafsil va alohida chizilgan (`art/cars`).

Jadvaldagi mashina nomlari o'ylab topilgan (o'yinning o'zida 2026-12-23 dan hayotdagi nomlar turadi). Jadvaldagi o'lchamlar o'zgartirilmagan.
