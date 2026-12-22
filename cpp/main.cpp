// main.cpp — beshta mashinani quradi, qorong'i studiyada chizadi (BMP) va 3D faylga (OBJ) yozadi.
// Yig'ish:  clang++ -std=c++17 -O2 main.cpp -o garaj     Ishga tushirish:  garaj [papka] [soniya]
#include "curve.hpp"
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <future>
#include <iomanip>
#include <iostream>
#include <limits>
#include <sstream>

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

struct CameraRig {
    Vec3 position;
    Vec3 target;
    bool isFloorReflectionCam = false;
};

// Tumshuq ustidan kirib keladi, 6 soniyada past yon rakursga tushadi.
CameraRig evaluateCamera(float time) {
    const float t = std::clamp(time / 6.0f, 0.0f, 1.0f), s = t * t * (3.0f - 2.0f * t);
    const Vec3 startPos{0.35f, 2.15f, -4.60f}, endPos{4.25f, 0.72f, 0.35f}, startTarget{0, 0.48f, -1.30f}, endTarget{0, 0.62f, 0.10f};
    Vec3 pos = startPos + (endPos - startPos) * s;
    // To'g'ri chiziq mashinaning ichidan o'tib ketardi: kamera har doim kamida 5,4 m uzoqda.
    const Vec3 flat{pos.x, 0, pos.z};
    if (flat.length() < 5.4f) pos = Vec3{0, pos.y, 0} + flat.normalize() * 5.4f;
    return {pos, startTarget + (endTarget - startTarget) * s};
}

CameraRig makeFloorReflectionCamera(const CameraRig& cam) {
    return {{cam.position.x, -cam.position.y, cam.position.z}, {cam.target.x, -cam.target.y, cam.target.z}, true};
}

struct Image {
    Image(int width, int height) : w(width), h(height), color(static_cast<std::size_t>(w) * h), depth(color.size(), std::numeric_limits<float>::max()) {}
    int w, h;
    std::vector<Vec3> color;
    std::vector<float> depth;
    bool covered(std::size_t i) const { return depth[i] < std::numeric_limits<float>::max(); }
};

struct View {
    View(const CameraRig& cam, int w, int h) : eye(cam.position), forward((cam.target - cam.position).normalize()) {
        right = forward.cross({0, 1, 0}).normalize();
        up = right.cross(forward);
        // Ko'zguda "tepa" ham ag'dariladi, aks holda poldagi rasm teskari chiqadi.
        if (cam.isFloorReflectionCam) up = up * -1.0f;
        scale = h / 2.0f / std::tan(0.38f);
        cx = w / 2.0f;
        cy = h / 2.0f;
    }
    Vec3 eye, forward, right, up;
    float scale, cx, cy;
};

// Uchburchaklarni chuqurlik buferi bilan chizadi; shade har piksel uchun rang beradi.
template <class Shade>
void draw(Image& image, const View& view, const Mesh& mesh, Shade shade) {
    struct Screen { float x, y, iz; };
    for (std::size_t i = 0; i + 2 < mesh.indices.size(); i += 3) {
        const Vertex* v[3];
        Screen s[3];
        bool behind = false;
        for (int j = 0; j < 3; ++j) {
            v[j] = &mesh.vertices[mesh.indices[i + j]];
            const Vec3 d = v[j]->pos - view.eye;
            const float z = d.dot(view.forward);
            if (z < 0.05f) { behind = true; break; }
            s[j] = {view.cx + d.dot(view.right) / z * view.scale, view.cy - d.dot(view.up) / z * view.scale, 1.0f / z};
        }
        if (behind) continue;
        const float area = (s[1].x - s[0].x) * (s[2].y - s[0].y) - (s[2].x - s[0].x) * (s[1].y - s[0].y);
        if (std::fabs(area) < 1e-9f) continue;
        const int x0 = std::max(0, static_cast<int>(std::floor(std::min({s[0].x, s[1].x, s[2].x})))), x1 = std::min(image.w - 1, static_cast<int>(std::ceil(std::max({s[0].x, s[1].x, s[2].x}))));
        const int y0 = std::max(0, static_cast<int>(std::floor(std::min({s[0].y, s[1].y, s[2].y})))), y1 = std::min(image.h - 1, static_cast<int>(std::ceil(std::max({s[0].y, s[1].y, s[2].y}))));
        for (int y = y0; y <= y1; ++y)
            for (int x = x0; x <= x1; ++x) {
                const float px = x + 0.5f, py = y + 0.5f;
                const float b = ((px - s[0].x) * (s[2].y - s[0].y) - (s[2].x - s[0].x) * (py - s[0].y)) / area;
                const float c = ((s[1].x - s[0].x) * (py - s[0].y) - (px - s[0].x) * (s[1].y - s[0].y)) / area;
                const float a = 1.0f - b - c;
                if (a < -1e-5f || b < -1e-5f || c < -1e-5f) continue;
                const float iz = a * s[0].iz + b * s[1].iz + c * s[2].iz, z = 1.0f / iz;
                const std::size_t at = static_cast<std::size_t>(y) * image.w + x;
                if (z >= image.depth[at]) continue;
                const float wa = a * s[0].iz * z, wb = b * s[1].iz * z, wc = c * s[2].iz * z;
                const Vertex p{v[0]->pos * wa + v[1]->pos * wb + v[2]->pos * wc, (v[0]->normal * wa + v[1]->normal * wb + v[2]->normal * wc).normalize(),
                               v[0]->k * wa + v[1]->k * wb + v[2]->k * wc, v[0]->v * wa + v[1]->v * wb + v[2]->v * wc};
                image.depth[at] = z;
                image.color[at] = shade(p);
            }
    }
}

// G'ildirak: aylanma kesim. k — burchak, v — radius (metr).
Mesh makeWheel(const Vec3& centre, float radius, float width, float side) {
    const float w = width / 2;
    const std::vector<std::pair<float, float>> cut{{0.0f, w - 0.045f}, {radius * 0.70f, w - 0.045f}, {radius * 0.72f, w - 0.005f}, {radius * 0.76f, w}, {radius * 0.93f, w}, {radius, w - 0.035f}, {radius, 0.035f - w}, {radius * 0.8f, -w}};
    Mesh mesh;
    constexpr int N = 72;
    for (std::size_t j = 0; j + 1 < cut.size(); ++j) {
        const float dr = cut[j + 1].first - cut[j].first, dx = cut[j + 1].second - cut[j].second, len = std::hypot(dr, dx);
        const auto vertex = [&](std::size_t row, int i) {
            const float a = 6.2831853f * i / N, c = std::cos(a), s = std::sin(a);
            return Vertex{centre + Vec3{side * cut[row].second, cut[row].first * s, cut[row].first * c}, {side * dr / len, -dx / len * s, -dx / len * c}, a, cut[row].first};
        };
        for (int i = 0; i < N; ++i) {
            const Vertex a = vertex(j, i), b = vertex(j + 1, i), c = vertex(j + 1, i + 1), d = vertex(j, i + 1);
            mesh.vertices.insert(mesh.vertices.end(), {a, b, c, a, c, d});
        }
    }
    mesh.indices.resize(mesh.vertices.size());
    for (std::size_t i = 0; i < mesh.indices.size(); ++i) mesh.indices[i] = static_cast<unsigned>(i);
    return mesh;
}

struct Model {
    explicit Model(const CarSpec& spec) : body(spec), shell(loftCarBody(body)) {
        for (float z : {body.front, body.rear})
            for (float side : {1.0f, -1.0f})
                wheels.push_back(makeWheel({side * (body.at(z).halfWidthBelt - spec.wheelWidth / 2 - 0.07f), spec.wheelRadius, z}, spec.wheelRadius, spec.wheelWidth, side));
    }
    Body body;
    Mesh shell;
    std::vector<Mesh> wheels;
};

Vec3 shadeBody(const Body& body, const Vertex& p, const Vec3& eye, float time) {
    const CarSpec& car = body.car;
    const Vec3 toEye = (eye - p.pos).normalize();
    if (p.normal.dot(toEye) < -0.02f) return {0.003f, 0.003f, 0.004f}; // kuzovning ichi
    const Vec3 n = p.normal;
    const float facing = std::max(0.0f, n.dot(toEye)), fresnel = 0.04f + 0.96f * std::pow(1.0f - facing, 5.0f);
    const Vec3 r = n * (2.0f * n.dot(toEye)) - toEye;
    const float strip = sampleStripSoftbox(p.pos, r, time, car.stripSpeed, car.clearCoatRoughness);
    const float studio = 0.004f + 0.035f * smooth(r.y, 0.0f, 0.9f);

    const CrossSection c = body.at(p.pos.z);
    const float cabin = c.heightRoof - c.heightBelt, rise = cabin / body.cabinHeight; // 0 — kapot, 1 — tomning eng balandi
    const float k = p.k > 3 ? 6 - p.k : p.k; // chap tomon ham o'ng tomondek
    const bool sideGlass = cabin > 0.24f && k > 1.16f && k < 1.80f, screen = rise > 0.30f && rise < 0.86f && k > 2.12f;
    const bool pillar = sideGlass && std::fabs(p.pos.z - 0.32f) < 0.035f;
    if ((sideGlass && !pillar) || screen) return Vec3{0.002f, 0.0024f, 0.003f} + Vec3{1, 1, 1} * (strip * (0.16f + fresnel) + studio * (0.2f + fresnel));
    if (pillar) return Vec3{0.01f, 0.01f, 0.01f} + Vec3{1, 1, 1} * (strip * 0.05f);

    // Faralar, orqa chiroq, eshik tirqishlari va g'ildirak arkasining qora labi
    const float fromNose = p.pos.z - body.noseZ(), toTail = body.tailZ() - p.pos.z;
    if (fromNose > 0.10f && fromNose < 0.52f && std::fabs(p.pos.y - (c.heightBelt - 0.07f)) < 0.014f && k < 1.2f) return {2.6f, 2.7f, 2.9f};
    if (toTail < 0.10f && std::fabs(p.pos.y - (c.heightBelt - 0.12f)) < 0.016f) return {2.4f, 0.10f, 0.06f};
    const float arch = std::min(std::hypot(p.pos.z - body.front, p.pos.y - car.wheelRadius), std::hypot(p.pos.z - body.rear, p.pos.y - car.wheelRadius)) - body.arch;
    if (arch < 0.014f && k < 1.5f) return {0.004f, 0.004f, 0.004f};
    if (k < 1.05f && k > 0.05f)
        for (float gap : {-0.62f, 0.32f})
            if (std::fabs(p.pos.z - gap - 0.05f * (p.pos.y - 0.5f)) < 0.004f) return {0.002f, 0.002f, 0.002f};

    // Metallik bo'yoq + lak
    const Vec3 light = Vec3{0.45f, 0.85f, -0.25f}.normalize(), h = (light + toEye).normalize();
    const float diffuse = 0.03f + 0.26f * std::pow(std::max(0.0f, n.dot(light)), 1.6f);
    const float flake = car.metallicGrain * 0.35f * std::pow(std::max(0.0f, n.dot(h)), 14.0f);
    const float coat = strip * (0.42f + fresnel) + studio * (0.12f + fresnel);
    return {car.paintBase.r * diffuse + car.paintFlake.r * (flake + strip * 0.10f) + coat, car.paintBase.g * diffuse + car.paintFlake.g * (flake + strip * 0.10f) + coat,
            car.paintBase.b * diffuse + car.paintFlake.b * (flake + strip * 0.10f) + coat};
}

Vec3 shadeWheel(const CarSpec& car, const Vertex& p, const Vec3& eye) {
    const float radius = p.v / car.wheelRadius;
    if (radius > 0.735f) return Vec3{1, 1, 1} * (0.0015f + 0.006f * std::max(0.0f, p.normal.y));
    const float step = 6.2831853f / 10, a = std::fabs(std::fmod(p.k + step / 2, step) - step / 2) * p.v;
    const bool metal = radius > 0.69f || radius < 0.12f || a < 0.010f + 0.016f * radius;
    const float facing = std::fabs(p.normal.dot((eye - p.pos).normalize()));
    if (metal) return Vec3{0.20f, 0.205f, 0.22f} * ((0.25f + 0.75f * facing) * (0.55f + 0.45f * std::sin(2 * p.k + 0.6f)));
    return radius < 0.52f ? Vec3{0.014f, 0.014f, 0.016f} : Vec3{0.0015f, 0.0015f, 0.002f};
}

Image renderCar(const Model& model, const CameraRig& cam, float time, int w, int h) {
    Image image(w, h);
    const View view(cam, w, h);
    draw(image, view, model.shell, [&](const Vertex& p) { return shadeBody(model.body, p, view.eye, time); });
    for (const Mesh& wheel : model.wheels) draw(image, view, wheel, [&](const Vertex& p) { return shadeWheel(model.body.car, p, view.eye); });
    return image;
}

void blur(Image& image, int radius) {
    std::vector<Vec3> next(image.color.size());
    for (int pass = 0; pass < 2; ++pass) {
        const int dx = pass == 0, dy = pass == 1;
        for (int y = 0; y < image.h; ++y)
            for (int x = 0; x < image.w; ++x) {
                Vec3 sum;
                for (int i = -radius; i <= radius; ++i)
                    sum = sum + image.color[static_cast<std::size_t>(std::clamp(y + dy * i, 0, image.h - 1)) * image.w + std::clamp(x + dx * i, 0, image.w - 1)];
                next[static_cast<std::size_t>(y) * image.w + x] = sum * (1.0f / (2 * radius + 1));
            }
        image.color.swap(next);
    }
}

// Mashina, polning yumshoq aksi va qorong'i studiya. Ikki barobar katta chizilib, kichraytiriladi.
Image renderScene(const Model& model, float time, int w, int h) {
    constexpr int SS = 2;
    const CameraRig cam = evaluateCamera(time);
    const Image car = renderCar(model, cam, time, w * SS, h * SS);
    Image mirror = renderCar(model, makeFloorReflectionCamera(cam), time, w * SS, h * SS);
    blur(mirror, 7);
    const View view(cam, w * SS, h * SS);
    Image out(w, h);
    for (int y = 0; y < h * SS; ++y)
        for (int x = 0; x < w * SS; ++x) {
            const std::size_t at = static_cast<std::size_t>(y) * w * SS + x;
            Vec3 c = car.color[at];
            if (!car.covered(at)) {
                const Vec3 ray = (view.forward + view.right * ((x + 0.5f - view.cx) / view.scale) + view.up * ((view.cy - y - 0.5f) / view.scale)).normalize();
                c = Vec3{0.0002f, 0.0002f, 0.0003f};
                if (ray.y < -1e-3f) {
                    const Vec3 p = view.eye + ray * (view.eye.y / -ray.y);
                    const float d = std::hypot(p.x, p.z * 0.7f), grazing = std::pow(1.0f + ray.y, 3.0f);
                    c = Vec3{0.0002f, 0.0002f, 0.0003f} + Vec3{0.010f, 0.0105f, 0.012f} * std::exp(-d * d / 12.0f) + mirror.color[at] * (0.16f + 0.40f * grazing);
                }
            }
            Vec3& o = out.color[static_cast<std::size_t>(y / SS) * w + x / SS];
            const auto tone = [](float v) { return std::pow(1.0f - std::exp(-1.9f * v), 1.0f / 2.2f); };
            o = o + Vec3{tone(c.x), tone(c.y), tone(c.z)} * (1.0f / (SS * SS));
        }
    return out;
}

bool saveBmp(const std::string& path, const Image& image) {
    const int row = (image.w * 3 + 3) & ~3, size = row * image.h;
    std::vector<std::uint8_t> data(54 + static_cast<std::size_t>(size), 0);
    const auto put = [&](int at, std::uint32_t v, int bytes) { for (int i = 0; i < bytes; ++i) data[at + i] = static_cast<std::uint8_t>(v >> (8 * i)); };
    put(0, 0x4D42, 2); put(2, 54 + size, 4); put(10, 54, 4); put(14, 40, 4); put(18, image.w, 4); put(22, image.h, 4); put(26, 1, 2); put(28, 24, 2); put(34, size, 4);
    for (int y = 0; y < image.h; ++y)
        for (int x = 0; x < image.w; ++x) {
            const Vec3& c = image.color[static_cast<std::size_t>(image.h - 1 - y) * image.w + x];
            const float bgr[3] = {c.z, c.y, c.x};
            for (int i = 0; i < 3; ++i) data[54 + static_cast<std::size_t>(y) * row + x * 3 + i] = static_cast<std::uint8_t>(std::clamp(bgr[i], 0.0f, 1.0f) * 255.0f + 0.5f);
        }
    std::ofstream file(path, std::ios::binary);
    file.write(reinterpret_cast<const char*>(data.data()), static_cast<std::streamsize>(data.size()));
    return static_cast<bool>(file);
}

bool saveObj(const std::string& path, const Model& model) {
    std::ofstream file(path);
    file << "# " << model.body.car.displayName << "\n" << std::fixed << std::setprecision(5);
    unsigned base = 1;
    const auto part = [&](const std::string& name, const Mesh& mesh) {
        file << "o " << name << "\n";
        for (const Vertex& v : mesh.vertices) file << "v " << v.pos.x << ' ' << v.pos.y << ' ' << v.pos.z << "\nvn " << v.normal.x << ' ' << v.normal.y << ' ' << v.normal.z << "\n";
        for (std::size_t i = 0; i + 2 < mesh.indices.size(); i += 3) {
            file << 'f';
            for (int j = 0; j < 3; ++j) file << ' ' << base + mesh.indices[i + j] << "//" << base + mesh.indices[i + j];
            file << "\n";
        }
        base += static_cast<unsigned>(mesh.vertices.size());
    };
    part("kuzov", model.shell);
    for (std::size_t i = 0; i < model.wheels.size(); ++i) part("gildirak_" + std::to_string(i + 1), model.wheels[i]);
    return static_cast<bool>(file);
}

// Kuzovni o'zi tekshiradi: uzilish, buzuq son va ichkariga qaragan normal bo'lmasligi kerak.
struct Check { float longestEdge = 0; int bad = 0, inward = 0; };
Check inspect(const Model& model) {
    Check out;
    const auto& v = model.shell.vertices;
    for (std::size_t i = 0; i + 2 < v.size(); i += 3)
        for (int j = 0; j < 3; ++j) {
            const Vertex& a = v[i + j];
            out.longestEdge = std::max(out.longestEdge, (a.pos - v[i + (j + 1) % 3].pos).length());
            if (!std::isfinite(a.pos.x + a.pos.y + a.pos.z + a.normal.x + a.normal.y + a.normal.z)) ++out.bad;
            if (a.normal.x * a.pos.x < -0.05f) ++out.inward;
        }
    return out;
}

// Bitta mashina: qurish, tekshirish, chizish va yozish. Qaytadi: hisobot qatori va muvaffaqiyat.
std::pair<std::string, bool> process(const CarSpec& spec, const std::string& folder, float time) {
    const Model model(spec);
    const Check check = inspect(model);
    const Vec3 eye = evaluateCamera(time).position;
    float peak = 0; // chiroq aksi haqiqiy kuzov nuqtalarida o'lchanadi, havodagi nuqtada emas
    for (const Vertex& v : model.shell.vertices) {
        const Vec3 toEye = (eye - v.pos).normalize();
        if (v.normal.dot(toEye) > 0) peak = std::max(peak, sampleStripSoftbox(v.pos, v.normal * (2 * v.normal.dot(toEye)) - toEye, time, spec.stripSpeed));
    }
    const bool good = check.longestEdge < 0.15f && !check.bad && !check.inward && peak > 0.5f;
    const bool written = saveBmp(folder + spec.id + ".bmp", renderScene(model, time, 1280, 720)) && saveObj(folder + spec.id + ".obj", model);
    std::ostringstream line;
    line << (good ? "[OK]   " : "[XATO] ") << std::left << std::setw(18) << spec.displayName << std::right << std::fixed << std::setprecision(1) << " uchburchak " << model.shell.indices.size() / 3
         << ", eng uzun qirra " << check.longestEdge * 100 << " sm, chiroq " << std::setprecision(2) << peak << (written ? "" : ", fayl yozilmadi");
    return {line.str(), good && written};
}

int main(int argc, char** argv) {
    const std::string folder = argc > 1 ? std::string(argv[1]) + "/" : "";
    const float time = argc > 2 ? static_cast<float>(std::atof(argv[2])) : 3.6f;
    const std::vector<CarSpec> garage = createGarage(); // Model mashina ma'lumotiga havola saqlaydi
    std::vector<std::future<std::pair<std::string, bool>>> jobs;
    for (const CarSpec& spec : garage) jobs.push_back(std::async(std::launch::async, [&spec, &folder, time] { return process(spec, folder, time); }));
    bool ok = true;
    for (auto& job : jobs) {
        const auto [line, good] = job.get();
        std::cout << line << "\n";
        ok = ok && good;
    }
    return ok ? 0 : 1;
}
