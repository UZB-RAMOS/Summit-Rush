// curve.hpp — silliq kuzov va yuradigan oq chiroq chiziqlari. C++17, tashqi kutubxonasiz.
// O'qlar: x — yon, y — tepa (yer y = 0), z — orqaga (manfiy z — tumshuq). O'lchov birligi — metr.
#pragma once
#include <algorithm>
#include <cmath>
#include <string>
#include <vector>

struct Vec3 {
    float x = 0, y = 0, z = 0;
    Vec3 operator+(const Vec3& b) const { return {x + b.x, y + b.y, z + b.z}; }
    Vec3 operator-(const Vec3& b) const { return {x - b.x, y - b.y, z - b.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
    float dot(const Vec3& b) const { return x * b.x + y * b.y + z * b.z; }
    Vec3 cross(const Vec3& b) const { return {y * b.z - z * b.y, z * b.x - x * b.z, x * b.y - y * b.x}; }
    float length() const { return std::sqrt(dot(*this)); }
    Vec3 normalize() const {
        const float l = length();
        return l > 1e-7f ? Vec3{x / l, y / l, z / l} : Vec3{0, 1, 0};
    }
};

struct Color {
    float r, g, b;
};

inline float mix(float a, float b, float t) { return a + (b - a) * t; }
inline float smooth(float x, float a, float b) {
    const float t = std::clamp((x - a) / (b - a), 0.0f, 1.0f);
    return t * t * (3.0f - 2.0f * t);
}

// Tabiiy kubik splayn: hamma nuqtadan o'tadi va egriligi ham uzluksiz (C2).
// Catmull-Rom faqat C1 edi — lakdagi oq chiziq har kesimda sinib ko'rinardi.
class Spline {
public:
    Spline(std::vector<float> knots, std::vector<float> values) : t(std::move(knots)), y(std::move(values)), m(t.size(), 0.0f) {
        const std::size_t n = t.size();
        std::vector<float> c(n, 0.0f), d(n, 0.0f);
        for (std::size_t i = 1; i + 1 < n; ++i) {
            const float a = t[i] - t[i - 1], b = t[i + 1] - t[i];
            const float rhs = 6.0f * ((y[i + 1] - y[i]) / b - (y[i] - y[i - 1]) / a);
            const float w = 2.0f * (a + b) - a * c[i - 1];
            c[i] = b / w;
            d[i] = (rhs - a * d[i - 1]) / w;
        }
        for (std::size_t i = n - 1; i-- > 1;) m[i] = d[i] - c[i] * m[i + 1];
    }
    float operator()(float x) const {
        std::size_t i = std::upper_bound(t.begin(), t.end(), x) - t.begin();
        i = std::clamp<std::size_t>(i, 1, t.size() - 1) - 1;
        const float h = t[i + 1] - t[i], a = (t[i + 1] - x) / h, b = (x - t[i]) / h;
        return a * y[i] + b * y[i + 1] + ((a * a * a - a) * m[i] + (b * b * b - b) * m[i + 1]) * h * h / 6.0f;
    }

private:
    std::vector<float> t, y, m;
};

// Burchakli shakl uchun: siniq chiziqning burchaklarini r radiusda yumaloqlab, zich nuqtalarga bo'ladi.
// Bunday nuqtalardan o'tgan splayn to'lqinlanmaydi (siyrak nuqtali splayn tik oynadan keyin tomni do'ng qilardi).
inline Spline roundedPolyline(const std::vector<float>& t, const std::vector<float>& y, float r) {
    const auto line = [&](float x) {
        std::size_t i = std::upper_bound(t.begin(), t.end(), x) - t.begin();
        i = std::clamp<std::size_t>(i, 1, t.size() - 1);
        return mix(y[i - 1], y[i], (x - t[i - 1]) / (t[i] - t[i - 1])); // chetlarida to'g'ri davom etadi
    };
    const int n = std::max(3, static_cast<int>(std::ceil((t.back() - t.front()) / (r * 0.4f))));
    std::vector<float> knots, values;
    for (int i = 0; i <= n; ++i) {
        const float x = mix(t.front(), t.back(), static_cast<float>(i) / n);
        float sum = 0, weight = 0;
        for (int j = -8; j <= 8; ++j) {
            const float w = 1.0f + std::cos(3.14159265f * j / 9.0f);
            sum += w * line(x + r * j / 9.0f);
            weight += w;
        }
        knots.push_back(x);
        values.push_back(sum / weight);
    }
    return Spline(knots, values);
}

// Ko'ndalang kesim (z bo'yicha bitta qirqim)
struct CrossSection {
    float z;
    float halfWidthBottom; // etak
    float halfWidthBelt;   // yelka chizig'i
    float halfWidthRoof;   // tom yoki kapot qirrasi
    float heightBottom;    // klirens
    float heightBelt;
    float heightRoof;
    float archFlare;       // g'ildirak ustidagi bo'rtma
};

struct CarSpec {
    std::string id;
    std::string displayName;
    float wheelbase;
    float wheelRadius;
    float wheelWidth;
    Color paintBase;
    Color paintFlake;
    float clearCoatRoughness; // 0.01–0.05: aks chetining yumshoqligi
    float metallicGrain;
    float stripSpeed;
    std::vector<CrossSection> profiles;
};

struct Vertex {
    Vec3 pos;
    Vec3 normal;
    float k; // kontur bo'ylab: 0 etak, 1 yelka, 2 tom qirrasi, 3 o'rta chiziq, 4–6 chap tomon
    float v; // kuzov bo'ylab, 0 tumshuq — 1 dum
};

struct Mesh {
    std::vector<Vertex> vertices;
    std::vector<unsigned> indices; // uchtadan — bitta uchburchak
};

// Kesimlar orasidagi silliq kuzov ma'lumoti
class Body {
public:
    explicit Body(const CarSpec& spec) : car(spec), boxy(isBoxy(spec)), curves(makeCurves(spec)) {
        // O'qlar bo'rtmalarning o'rtasiga markazlanadi: jadvaldagi arkalar oralig'i wheelbase'ga teng emas edi.
        std::vector<CrossSection> flares = spec.profiles;
        std::stable_sort(flares.begin(), flares.end(), [](const auto& a, const auto& b) { return a.archFlare > b.archFlare; });
        const float middle = (flares[0].z + flares[1].z) / 2;
        front = middle - spec.wheelbase / 2;
        rear = middle + spec.wheelbase / 2;
        arch = spec.wheelRadius + 0.045f;
        for (int i = 0; i < 2; ++i) {
            const CrossSection c = raw(i ? rear : front);
            liftBelt[i] = std::max(0.0f, spec.wheelRadius + arch + 0.05f - c.heightBelt);
            liftRoof[i] = std::max(0.0f, spec.wheelRadius + arch + 0.12f - c.heightRoof);
        }
        // Har piksel uchun yetti splayn hisoblanmasin: kesimlar jadvalga yoziladi.
        for (int i = 0; i <= ROWS; ++i) table.push_back(compute(mix(noseZ(), tailZ(), static_cast<float>(i) / ROWS)));
        for (const CrossSection& c : table) cabinHeight = std::max(cabinHeight, c.heightRoof - c.heightBelt);
    }

    float noseZ() const { return car.profiles.front().z; }
    float tailZ() const { return car.profiles.back().z; }

    // Kuzov kesimi: g'ildirak usti ko'tarilgan (aks holda g'ildirak qanotni teshib chiqardi).
    CrossSection at(float z) const {
        const float x = std::clamp((z - noseZ()) / (tailZ() - noseZ()), 0.0f, 1.0f) * ROWS;
        const int i = std::min(static_cast<int>(x), ROWS - 1);
        const CrossSection &a = table[i], &b = table[i + 1];
        const float t = x - i;
        return {z, mix(a.halfWidthBottom, b.halfWidthBottom, t), mix(a.halfWidthBelt, b.halfWidthBelt, t), mix(a.halfWidthRoof, b.halfWidthRoof, t),
                mix(a.heightBottom, b.heightBottom, t), mix(a.heightBelt, b.heightBelt, t), mix(a.heightRoof, b.heightRoof, t), mix(a.archFlare, b.archFlare, t)};
    }
    CrossSection compute(float z) const {
        CrossSection c = raw(z);
        for (int i = 0; i < 2; ++i) {
            const float d = (z - (i ? rear : front)) / 0.55f, bump = std::exp(-d * d);
            c.heightBelt += liftBelt[i] * bump;
            c.heightRoof += liftRoof[i] * bump;
        }
        c.halfWidthBelt += c.archFlare;
        return c;
    }

    // Tumshuq va dum yopiq, yumaloq tugaydi: 0 — uchida, 1 — kuzov o'rtasida.
    float closing(float z) const {
        const float rn = boxy ? 0.13f : 0.42f, rt = boxy ? 0.10f : 0.22f, p = boxy ? 3.4f : 2.6f;
        const float a = std::clamp((z - noseZ()) / rn, 0.0f, 1.0f), b = std::clamp((tailZ() - z) / rt, 0.0f, 1.0f);
        const auto round = [&](float e) { return std::pow(std::max(0.0f, 1.0f - std::pow(1.0f - e, p)), 1.0f / p); };
        return round(a) * round(b);
    }

    const CarSpec& car;
    bool boxy;
    float front, rear, arch, cabinHeight = 0;

private:
    static constexpr int ROWS = 4096;
    static bool isBoxy(const CarSpec& s) { return s.profiles.front().halfWidthRoof > s.profiles.front().halfWidthBelt * 0.85f; }
    static std::vector<Spline> makeCurves(const CarSpec& s) {
        constexpr float CrossSection::*fields[] = {&CrossSection::halfWidthBottom, &CrossSection::halfWidthBelt, &CrossSection::halfWidthRoof,
                                                   &CrossSection::heightBottom, &CrossSection::heightBelt, &CrossSection::heightRoof, &CrossSection::archFlare};
        std::vector<Spline> out;
        for (auto f : fields) {
            std::vector<float> z, y;
            for (const auto& p : s.profiles) { z.push_back(p.z); y.push_back(p.*f); }
            out.push_back(isBoxy(s) ? roundedPolyline(z, y, 0.26f) : Spline(z, y));
        }
        return out;
    }
    CrossSection raw(float z) const {
        return {z, curves[0](z), curves[1](z), curves[2](z), curves[3](z), curves[4](z), curves[5](z), std::max(0.0f, curves[6](z))};
    }
    std::vector<Spline> curves;
    std::vector<CrossSection> table;
    float liftBelt[2], liftRoof[2];
};

// Uchburchakni g'ildirak arkasi doirasi bo'yicha qirqadi: qirra tishsiz chiqadi.
inline void clipByArch(std::vector<Vertex>& tri, float axleZ, float axleY, float radius) {
    const auto field = [&](const Vertex& a) { return std::hypot(a.pos.z - axleZ, a.pos.y - axleY) - radius; };
    std::vector<Vertex> out;
    for (std::size_t i = 0; i + 2 < tri.size(); i += 3) {
        std::vector<Vertex> poly;
        for (int j = 0; j < 3; ++j) {
            const Vertex &a = tri[i + j], &b = tri[i + (j + 1) % 3];
            const float fa = field(a), fb = field(b);
            if (fa >= 0) poly.push_back(a);
            if ((fa >= 0) != (fb >= 0)) {
                const float t = fa / (fa - fb);
                poly.push_back({a.pos + (b.pos - a.pos) * t, (a.normal + (b.normal - a.normal) * t).normalize(), mix(a.k, b.k, t), mix(a.v, b.v, t)});
            }
        }
        for (std::size_t j = 2; j < poly.size(); ++j) out.insert(out.end(), {poly[0], poly[j - 1], poly[j]});
    }
    tri = std::move(out);
}

// Kuzov meshi. Kontur bitta splayn bilan yetti nuqtadan o'tadi, shuning uchun hech qayerda uzilmaydi.
inline Mesh loftCarBody(const Body& body, int slicesZ = 264, int perSpan = 14) {
    Mesh mesh;
    if (body.car.profiles.size() < 4) return mesh;
    const int columns = perSpan * 6 + 1;
    std::vector<Vertex> grid;
    grid.reserve(static_cast<std::size_t>(slicesZ + 1) * columns);

    for (int iz = 0; iz <= slicesZ; ++iz) {
        const float w = static_cast<float>(iz) / slicesZ;
        const float v = w - std::sin(6.2831853f * w) / 6.2831853f * 0.9995f; // uchlarida kesimlar juda zich: yassi old va orqa yuzalar ham mayda bo'linadi
        const float z = mix(body.noseZ(), body.tailZ(), v);
        const CrossSection c = body.at(z);
        const float s = body.closing(z), mid = (c.heightBottom + c.heightBelt) / 2;
        const auto point = [&](float x, float y) { return Vec3{x * s, mid + (y - mid) * s, z}; };
        const Vec3 half[] = {point(c.halfWidthBottom, c.heightBottom), point(c.halfWidthBelt, c.heightBelt), point(c.halfWidthRoof, c.heightRoof)};
        const Vec3 ring[] = {half[0], half[1], half[2], point(0, c.heightRoof + 0.02f),
                             {-half[2].x, half[2].y, z}, {-half[1].x, half[1].y, z}, {-half[0].x, half[0].y, z}};
        std::vector<float> t{0}, xs, ys;
        for (int i = 0; i < 7; ++i) {
            if (i) t.push_back(t.back() + std::max(1e-4f, (ring[i] - ring[i - 1]).length()));
            xs.push_back(ring[i].x);
            ys.push_back(ring[i].y);
        }
        const Spline sx = body.boxy ? roundedPolyline(t, xs, 0.13f * std::max(0.1f, s)) : Spline(t, xs);
        const Spline sy = body.boxy ? roundedPolyline(t, ys, 0.13f * std::max(0.1f, s)) : Spline(t, ys);
        for (int iu = 0; iu < columns; ++iu) {
            const int span = std::min(iu / perSpan, 5);
            const float f = static_cast<float>(iu - span * perSpan) / perSpan, at = mix(t[span], t[span + 1], f);
            grid.push_back({{sx(at), sy(at), z}, {}, span + f, v});
        }
    }

    // Normal yuzaning o'zidan olinadi. Eski {x, y-0.55, 0} uzunlik bo'yicha qiyalikni bilmasdi.
    const auto at = [&](int iz, int iu) -> Vertex& { return grid[static_cast<std::size_t>(iz) * columns + iu]; };
    for (int iz = 0; iz <= slicesZ; ++iz)
        for (int iu = 0; iu < columns; ++iu) {
            const Vec3 du = at(iz, std::min(iu + 1, columns - 1)).pos - at(iz, std::max(iu - 1, 0)).pos;
            const Vec3 dv = at(std::min(iz + 1, slicesZ), iu).pos - at(std::max(iz - 1, 0), iu).pos;
            at(iz, iu).normal = iz == 0 ? Vec3{0, 0, -1} : iz == slicesZ ? Vec3{0, 0, 1} : du.cross(dv).normalize();
        }

    std::vector<Vertex> tris;
    for (int iz = 0; iz < slicesZ; ++iz)
        for (int iu = 0; iu + 1 < columns; ++iu) {
            const Vertex &a = at(iz, iu), &b = at(iz, iu + 1), &c = at(iz + 1, iu + 1), &d = at(iz + 1, iu);
            tris.insert(tris.end(), {a, b, c, a, c, d});
        }
    clipByArch(tris, body.front, body.car.wheelRadius, body.arch);
    clipByArch(tris, body.rear, body.car.wheelRadius, body.arch);
    mesh.vertices = std::move(tris);
    mesh.indices.resize(mesh.vertices.size());
    for (std::size_t i = 0; i < mesh.indices.size(); ++i) mesh.indices[i] = static_cast<unsigned>(i);
    return mesh;
}

// Oq chiroq chiziqlarining shu nuqtadagi aksi. t — sahna vaqti, soniya.
inline float sampleStripSoftbox(const Vec3& hitPos, const Vec3& reflDir, float time, float speed, float roughness = 0.02f) {
    const float soft = 0.05f + roughness * 2.0f;
    const auto band = [&](float d, float half) { return 1.0f - smooth(std::fabs(d), half - soft, half + soft); };
    float intensity = 0.0f;

    // 1. Tepadagi ko'ndalang chiziq kapot va tom bo'ylab yuradi.
    if (reflDir.y > 0.02f) {
        const float stripZ = -4.2f + std::fmod(time * speed, 8.4f);
        const Vec3 p = hitPos + reflDir * ((2.8f - hitPos.y) / reflDir.y);
        intensity += band(p.z - stripZ, 0.22f) * band(p.x, 2.2f) * 2.6f;
        // Kuzov bo'ylab cho'zilgan qo'zg'almas chiziq: shakl chiroq yurmagan joyda ham o'qiladi.
        intensity += band(p.x - 2.9f, 0.16f) * band(p.z, 5.0f) * 1.1f;
    }
    // 2. Yon tik panel eshiklar bo'ylab o'tadi. Nur kuzovdan tashqariga ketayotgan bo'lishi shart.
    if (reflDir.x * hitPos.x > 0.0f && std::fabs(reflDir.x) > 0.05f) {
        const float panelZ = -4.0f + std::fmod(time * speed * 0.85f + 1.8f, 8.0f);
        const Vec3 p = hitPos + reflDir * ((2.6f - std::fabs(hitPos.x)) / std::fabs(reflDir.x));
        intensity += band(p.z - panelZ, 0.18f) * band(p.y - 1.15f, 0.95f) * 1.9f;
    }
    return intensity;
}
