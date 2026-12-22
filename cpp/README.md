# C++ namunasi: beshta mashina va yuradigan oq chiroq

Siz yuborgan `curve.hpp` va `main.cpp` ning tuzatilgan nusxasi. O'yinning o'zi TypeScript'da, bu papka undan mustaqil.

Dastur har mashina uchun rasm (`.bmp`) va Blender ochadigan 3D fayl (`.obj`) yozadi. Tayyor rasmlar: `natija/`.

## Ishga tushirish (PowerShell, loyiha papkasida)

```powershell
& "C:\Program Files\Windhawk\Compiler\bin\clang++.exe" --target=x86_64-w64-mingw32 -std=c++17 -O2 -static cpp/main.cpp -o cpp/garaj.exe
```

```powershell
./cpp/garaj.exe cpp 3.6
```

Birinchi son — papka, ikkinchisi — sahna vaqti (0–6 soniya): kamera va chiroq shunga qarab yuradi.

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

Mashina nomlari o'yinniki: haqiqiy marka nomi va shakli ishlatilmaydi. Jadvaldagi o'lchamlar o'zgartirilmagan.
