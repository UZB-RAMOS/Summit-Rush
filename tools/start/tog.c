// Tog' manzarasi: nur yurgizib chizilgan cho'qqi, quyosh botishi va ho'l yo'l. gcc -O3 -march=native -ffast-math -fopenmp tog.c -o tog -lm
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x, y, z; } V;
static inline V v(float x, float y, float z) { V r = {x, y, z}; return r; }
static inline V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V mul(V a, float k) { return v(a.x * k, a.y * k, a.z * k); }
static inline V had(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V norm(V a) { return mul(a, 1.f / sqrtf(dot(a, a))); }
static inline V mix(V a, V b, float k) { return add(mul(a, 1 - k), mul(b, k)); }
static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float ss(float a, float b, float x) { x = clampf((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
static inline float mixf(float a, float b, float k) { return a + (b - a) * k; }
static float T[512][512];
static inline float noise(float x, float y) {
  float fx = floorf(x), fy = floorf(y); int i = (int)fx & 511, j = (int)fy & 511; float u = x - fx, w = y - fy;
  u = u * u * u * (u * (u * 6 - 15) + 10); w = w * w * w * (w * (w * 6 - 15) + 10);
  int i1 = (i + 1) & 511, j1 = (j + 1) & 511; float a = T[j][i] + (T[j][i1] - T[j][i]) * u, b = T[j1][i] + (T[j1][i1] - T[j1][i]) * u; return a + (b - a) * w;
}
static float fbm(float x, float y, int n) { float s = 0, a = .5f; for (int i = 0; i < n; i++) { s += a * noise(x, y); a *= .5f; float t = x * 1.6f + y * 1.2f; y = -x * 1.2f + y * 1.6f; x = t; } return s; }
static float ridged(float x, float y, int n) {
  float s = 0, a = .5f, w = 1;
  for (int i = 0; i < n; i++) { float r = 1 - fabsf(noise(x, y) * 2 - 1); r = r * r; r *= w; w = clampf(r * 1.7f, 0, 1); s += r * a; a *= .52f; float t = x * 1.62f + y * 1.21f; y = -x * 1.21f + y * 1.62f; x = t; }
  return s;
}
static const float PX = 1500, PZ = 7600; // cho'qqi joyi
static float height(float x, float z, int n) {
  if (z < 700) return 0;
  float wx = x + 260 * (noise(x * .0011f + 5, z * .0011f) - .5f), wz = z + 260 * (noise(x * .0011f, z * .0011f + 9) - .5f);
  float r = ridged(wx * .00042f + 3.1f, wz * .00042f + 1.7f, n);
  float d = sqrtf((x - PX) * (x - PX) * .8f + (z - PZ) * (z - PZ));
  float d2 = sqrtf((x + 2500) * (x + 2500) * .8f + (z - 7600) * (z - 7600)), d3 = sqrtf((x - 4100) * (x - 4100) + (z - 7900) * (z - 7900));
  float env = ss(900, 5200, z) * (430 + 1750 * expf(-powf(d / 2100, .95f)) + 760 * expf(-powf(d2 / 1700, 1.05f)) + 700 * expf(-powf(d3 / 1700, 1.05f)));
  float low = 160 * ss(700, 2600, z) * fbm(x * .0016f, z * .0016f, n < 6 ? n : 6);
  return low + env * (.40f + .86f * r);
}
static V SUN, LIT; static const V SUNC = {4.6f, 1.85f, .62f};
static V sky(V d, int soft) {
  float y = fmaxf(d.y, 0), s = fmaxf(dot(d, SUN), 0);
  V c = mix(v(1.10f, .46f, .20f), v(.50f, .20f, .27f), ss(0, .11f, y)); c = mix(c, v(.085f, .10f, .25f), ss(.05f, .26f, y)); c = mix(c, v(.012f, .022f, .07f), ss(.20f, .55f, y));
  c = add(c, mul(v(1.5f, .62f, .2f), powf(s, 9) * .45f)); c = add(c, mul(v(2.2f, 1.1f, .45f), powf(s, 60) * .7f));
  if (!soft) c = add(c, mul(v(6, 4, 2.2f), powf(s, 2600)));
  if (d.y > .015f) { // cho'zilgan bulutlar pastdan yonadi
    float k = 1 / (d.y + .06f), u = d.x * k, w = d.z * k; float n = fbm(u * .55f + 4 + .5f * noise(u, w), w * 1.7f, soft ? 3 : 7);
    float m = ss(.47f, .72f, n) * ss(.015f, .09f, d.y) * (1 - ss(.45f, .8f, d.y)); V lit = mix(v(.95f, .36f, .24f), v(.30f, .17f, .30f), ss(.08f, .4f, d.y));
    lit = add(lit, mul(v(1.4f, .7f, .3f), powf(s, 6) * .8f)); c = mix(c, lit, m * .62f);
  }
  return c;
}
static V fogc(V d) { float s = fmaxf(dot(d, SUN), 0); return add(v(.30f, .19f, .27f), mul(v(.95f, .42f, .16f), powf(s, 5) * .8f)); }
static V land(V o, V d, float *depth, float t0) {
  float t = t0, last = t, tmax = 15000; int hit = 0;
  for (int i = 0; i < 420 && t < tmax; i++) { V p = add(o, mul(d, t)); float h = p.y - height(p.x, p.z, t < 5000 ? 9 : 8); if (h < .0006f * t) { hit = 1; break; } last = t; t += fmaxf(h * .32f, .0014f * t); if (p.y > 3600) break; }
  if (!hit) { *depth = 1e9; return sky(d, 0); }
  for (int i = 0; i < 6; i++) { float m = (last + t) * .5f; V p = add(o, mul(d, m)); if (p.y < height(p.x, p.z, 9)) t = m; else last = m; }
  *depth = t; V p = add(o, mul(d, t)); float e = fmaxf(.0011f * t, .6f);
  V n = norm(v(height(p.x - e, p.z, 11) - height(p.x + e, p.z, 11), 2 * e, height(p.x, p.z - e, 11) - height(p.x, p.z + e, 11)));
  float sh = 1; { float s = 30; for (int i = 0; i < 70 && s < 5200; i++) { V q = add(p, mul(LIT, s)); float h = q.y - height(q.x, q.z, 7); sh = fminf(sh, 14 * h / s + .15f); if (sh < .01f) break; s += clampf(h * .6f, 22, 260); } sh = clampf(sh, 0, 1); }
  float patch = fbm(p.x * .006f, p.z * .006f, 5); float snow = ss(.50f, .70f, n.y + .16f * (patch - .5f) + .22f * ss(900, 2300, p.y)) * ss(260, 820, p.y + 420 * (patch - .5f));
  V rock = mix(v(.055f, .05f, .058f), v(.115f, .095f, .09f), fbm(p.x * .02f, p.y * .05f + p.z * .02f, 4)); V wood = v(.018f, .026f, .024f);
  rock = mix(wood, rock, ss(180, 520, p.y + 260 * (patch - .5f))); V alb = mix(rock, v(.80f, .84f, .92f), snow);
  float df = fmaxf(dot(n, LIT), 0) * sh; V c = had(alb, add(mul(SUNC, df), add(mul(v(.115f, .15f, .29f), .55f + .45f * n.y), mul(v(.42f, .20f, .13f), .20f * fmaxf(-n.z * .6f + .4f, 0)))));
  float f = 1 - expf(-powf(t / 9800, 1.5f)); float low = expf(-fmaxf(p.y, 0) / 170) * (1 - expf(-t / 3400)); return mix(c, fogc(d), clampf(f * .55f + low * .6f, 0, .95f));
}
int main(int argc, char **argv) {
  int W = atoi(argv[1]), H = atoi(argv[2]), S = atoi(argv[3]); float cam_h = .72f, fov = atof(argv[4]), pitch = atof(argv[5]); unsigned r = 12345;
  for (int j = 0; j < 512; j++) for (int i = 0; i < 512; i++) { r = r * 1664525u + 1013904223u; T[j][i] = (r >> 8) / 16777216.f; }
  SUN = norm(v(-.52f, .075f, .72f)); LIT = norm(v(-.86f, .24f, -.16f)); float th = tanf(fov * .5f * M_PI / 180), cp = cosf(pitch * M_PI / 180), sp = sinf(pitch * M_PI / 180);
  float *out = calloc(W * H * 4, 4); V o = v(0, 60 + cam_h, 0);
#pragma omp parallel for schedule(dynamic, 2)
  for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { V sum = v(0, 0, 0); float dep = 0;
    for (int s = 0; s < S * S; s++) { float px = (x + (s % S + .5f) / S) / W * 2 - 1, py = 1 - (y + (s / S + .5f) / S) / H * 2; V d = norm(v(px * th * W / H, py * th, 1)); d = v(d.x, d.y * cp + d.z * sp, d.z * cp - d.y * sp); V c; float depth;
      if (d.y < -.0004f && cam_h / -d.y < 900) { // yo'l tekisligi
        float t = cam_h / -d.y; float gx = d.x * t, gz = d.z * t; float bend = gz > 26 ? (gz - 26) * (gz - 26) * .00105f : 0; float rx = gx - bend - .4f, a = fabsf(rx); float px1 = t * th * 2 / H / fmaxf(-d.y, .02f);
        float road = 1 - ss(8.0f, 8.0f + .1f + px1 * .2f, a); float g1 = fbm(gx * 9, gz * 9, 5), g2 = fbm(gx * .55f + 7, gz * .22f, 5), wet = ss(.40f, .62f, g2);
        V as = mul(v(.030f, .031f, .038f), .65f + .8f * g1 * expf(-t / 40)); float w1 = 1 - ss(.085f, .10f + px1 * .02f, fabsf(a - 7.5f)), dash = (1 - ss(.075f, .09f, fabsf(rx + 0.f))) * (fmodf(gz + 100, 9) < 4.2f);
        as = mix(as, v(.50f, .49f, .46f), fmaxf(w1, dash) * (.55f + .5f * g1)); V grass = mul(v(.016f, .02f, .018f), .5f + 1.4f * fbm(gx * 3, gz * 1.6f, 5)); V alb = mix(grass, as, road);
        float ny = 1, nx = (noise(gx * 22, gz * 22) - .5f) * .011f + (noise(gx * 3.3f, gz * 3.3f) - .5f) * .010f, nz = (noise(gx * 22 + 9, gz * 22) - .5f) * .018f; V n = norm(v(nx * (1.6f - wet), ny, nz * (1.6f - wet)));
        V rf = add(d, mul(n, -2 * dot(d, n))); rf.y = fabsf(rf.y) + .004f; rf = norm(rf); float fr = .035f + .965f * powf(1 - fmaxf(-dot(d, n), 0), 5); float dd; V sk = land(o, rf, &dd, 900); 
        c = add(had(alb, v(.30f, .27f, .40f)), mul(sk, fr * (road * (.30f + .70f * wet)))); c = add(c, mul(had(alb, SUNC), .10f)); c = mix(c, fogc(d), 1 - expf(-t / 1500)); depth = t;
      } else c = land(o, d, &depth, 700);
      sum = add(sum, c); dep = depth; }
    float k = 1.f / (S * S); float *q = out + (y * W + x) * 4; q[0] = sum.x * k; q[1] = sum.y * k; q[2] = sum.z * k; q[3] = dep; }
  FILE *f = fopen(argv[6], "wb"); fwrite(out, 4, W * H * 4, f); fclose(f); return 0; }
