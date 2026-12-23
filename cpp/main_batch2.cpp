// main_batch2.cpp — ikkinchi to'plam: o'nta mashina.
// Yig'ish:  clang++ -std=c++17 -O2 main_batch2.cpp -o garaj2     Ishga tushirish:  garaj2 [papka] [soniya]
#include "garage_10.hpp"
#include "render.hpp"

int main(int argc, char** argv) {
    const std::string folder = argc > 1 ? std::string(argv[1]) + "/" : "";
    const float time = argc > 2 ? static_cast<float>(std::atof(argv[2])) : 3.6f;
    const CameraRig mainCam = evaluateCamera(time);
    const CameraRig floorCam = makeFloorReflectionCamera(mainCam);
    std::cout << "Ikkinchi to'plam: 10 mashina. Kamera " << std::fixed << std::setprecision(2) << mainCam.position.y << " m balandda, poldagi aksi " << floorCam.position.y << " m\n";
    return buildGarage(createGarageBatch2(), folder, time) ? 0 : 1;
}
