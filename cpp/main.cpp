// main.cpp — birinchi to'plam: beshta mashina.
// Yig'ish:  clang++ -std=c++17 -O2 main.cpp -o garaj     Ishga tushirish:  garaj [papka] [soniya]
#include "render.hpp"

// Nisbatlar siz bergan jadvaldan; nom va shakl detallari — o'yinniki, haqiqiy marka emas.
std::vector<CarSpec> createGarage() {
    return {
        {"velkor_drift", "Velkor Drift", 2.827f, 0.36f, 0.28f, {0.48f, 0.03f, 0.04f}, {0.85f, 0.12f, 0.14f}, 0.02f, 0.45f, 1.35f,
         {{-2.43f, 0.85f, 0.92f, 0.65f, 0.18f, 0.56f, 0.68f, 0.02f},
          {-1.50f, 0.90f, 0.96f, 0.72f, 0.15f, 0.76f, 0.88f, 0.12f},
          {-0.40f, 0.92f, 0.95f, 0.70f, 0.15f, 0.86f, 1.34f, 0.00f},
          {0.90f, 0.93f, 0.97f, 0.66f, 0.15f, 0.90f, 1.26f, 0.02f},
          {1.55f, 0.94f, 1.00f, 0.62f, 0.16f, 0.92f, 1.04f, 0.14f},
          {2.43f, 0.84f, 0.90f, 0.58f, 0.20f, 0.78f, 0.88f, 0.00f}}},
        {"aurex_monolit", "Aurex Monolit", 2.890f, 0.41f, 0.29f, {0.05f, 0.06f, 0.07f}, {0.20f, 0.22f, 0.25f}, 0.03f, 0.35f, 1.15f,
         {{-2.32f, 0.92f, 0.96f, 0.90f, 0.26f, 1.08f, 1.16f, 0.05f},
          {-1.45f, 0.95f, 1.02f, 0.92f, 0.24f, 1.12f, 1.20f, 0.16f},
          {-0.60f, 0.96f, 0.99f, 0.93f, 0.24f, 1.16f, 1.94f, 0.00f},
          {0.95f, 0.96f, 0.99f, 0.93f, 0.24f, 1.16f, 1.95f, 0.00f},
          {1.50f, 0.96f, 1.03f, 0.92f, 0.24f, 1.16f, 1.94f, 0.16f},
          {2.35f, 0.93f, 0.96f, 0.90f, 0.26f, 1.12f, 1.90f, 0.00f}}},
        {"tovron_x16", "Tovron X16", 2.711f, 0.37f, 0.35f, {0.04f, 0.10f, 0.26f}, {0.15f, 0.42f, 0.85f}, 0.012f, 0.65f, 1.55f,
         {{-2.38f, 0.88f, 0.95f, 0.60f, 0.11f, 0.46f, 0.54f, 0.04f},
          {-1.35f, 0.94f, 1.03f, 0.72f, 0.10f, 0.68f, 0.78f, 0.15f},
          {-0.25f, 0.98f, 1.05f, 0.66f, 0.10f, 0.76f, 1.21f, 0.06f},
          {0.75f, 1.02f, 1.09f, 0.62f, 0.11f, 0.82f, 1.18f, 0.12f},
          {1.45f, 1.04f, 1.12f, 0.58f, 0.12f, 0.84f, 0.98f, 0.18f},
          {2.55f, 0.92f, 0.98f, 0.50f, 0.15f, 0.66f, 0.76f, 0.00f}}},
        {"aurex_solenne", "Aurex Solenne GT", 2.951f, 0.36f, 0.29f, {0.38f, 0.02f, 0.06f}, {0.72f, 0.09f, 0.18f}, 0.018f, 0.50f, 1.30f,
         {{-2.52f, 0.86f, 0.94f, 0.66f, 0.14f, 0.54f, 0.64f, 0.03f},
          {-1.52f, 0.92f, 0.98f, 0.74f, 0.13f, 0.74f, 0.86f, 0.12f},
          {-0.30f, 0.95f, 0.98f, 0.72f, 0.13f, 0.88f, 1.44f, 0.00f},
          {0.95f, 0.95f, 0.99f, 0.68f, 0.13f, 0.90f, 1.34f, 0.04f},
          {1.55f, 0.96f, 1.02f, 0.62f, 0.14f, 0.88f, 1.08f, 0.14f},
          {2.52f, 0.85f, 0.92f, 0.56f, 0.18f, 0.74f, 0.84f, 0.00f}}},
        {"aerenza_piuma", "Aerenza Piuma", 2.794f, 0.36f, 0.32f, {0.58f, 0.52f, 0.44f}, {0.90f, 0.84f, 0.72f}, 0.015f, 0.60f, 1.45f,
         {{-2.32f, 0.84f, 0.92f, 0.54f, 0.11f, 0.44f, 0.52f, 0.04f},
          {-1.38f, 0.90f, 1.01f, 0.68f, 0.10f, 0.68f, 0.76f, 0.16f},
          {-0.20f, 0.92f, 0.98f, 0.62f, 0.10f, 0.74f, 1.16f, 0.04f},
          {0.80f, 0.98f, 1.04f, 0.56f, 0.11f, 0.80f, 1.10f, 0.10f},
          {1.48f, 1.02f, 1.09f, 0.54f, 0.12f, 0.82f, 0.94f, 0.18f},
          {2.34f, 0.88f, 0.94f, 0.48f, 0.14f, 0.68f, 0.78f, 0.00f}}},
    };
}

int main(int argc, char** argv) {
    const std::string folder = argc > 1 ? std::string(argv[1]) + "/" : "";
    const float time = argc > 2 ? static_cast<float>(std::atof(argv[2])) : 3.6f;
    return buildGarage(createGarage(), folder, time) ? 0 : 1;
}
