"""Xaritalarning yirik buyumlari: qoyalar, tuz uyumlari, tegirmon, minora, avtobus va boshqalar.
  blender -b --factory-startup -P art/props/maps.py -- [--korik papka] [--faqat nom,nom]
Asboblar make.py dan olinadi: soyasi uchlarga pishiriladi. Aylanadigan qismlar alohida model (…_qanot): markazi 0 nuqtada, o'yin o'zi buradi."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make
from make import *
from mathutils import noise

ONLY = args[args.index('--faqat') + 1].split(',') if '--faqat' in args else None
make.OUT = os.path.join(ROOT, 'apps/game/src/assets/props/maps.bin')
V = Vector
RX, RY, RZ = (lambda a: Matrix.Rotation(a, 4, 'X')), (lambda a: Matrix.Rotation(a, 4, 'Y')), (lambda a: Matrix.Rotation(a, 4, 'Z'))


def fbm(p, size, seed=0, steps=4):
    q = V(p) / size + V((seed * 3.1, seed * 1.7, seed * .9)); s, k = 0, 1
    for _ in range(steps): s += noise.noise(q) * k; q = q * 2.03; k *= .5
    return s


def thin(bm, faces):
    """Zich yuzani uchburchaklar soni chegarasigacha soddalashtiradi: burilishlar saqlanadi, tekis joylar yiriklashadi."""
    me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); me.calc_loop_triangles(); n = len(me.loop_triangles)
    o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o)
    if n > faces: k = o.modifiers.new('d', 'DECIMATE'); k.ratio = faces / n
    d = bpy.context.evaluated_depsgraph_get(); d.update(); e = o.evaluated_get(d); q = e.to_mesh(); b = bmesh.new(); b.from_mesh(q); e.to_mesh_clear()
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return b


# ——— Qizil qum
BANDS = [0x8f3f28, 0xb9603a, 0xa44c30, 0xd08a58, 0x9a452c, 0xc4703f, 0xdca274, 0xa9532f]
def strata(x, y, z):
    """Qumtosh: qatlamlari sal to'lqinli, vertikal qora suv izlari tushgan."""
    h = z + .22 * fbm((x, y, z), 3.2, 4, 3); k = h / .62; i = math_floor(k); f = k - i
    a, b = BANDS[i % 8], BANDS[(i + 1) % 8]; c = mix(a, b, max(0, (f - .8) * 5))
    stain = max(0, fbm((x * 2.2, y * 2.2, z * .18), 1.3, 9, 3)) * .55
    grit = 1 + .16 * fbm((x, y, z), .35, 2, 2)
    return tuple(v * grit * (1 - min(.5, stain)) for v in c)
math_floor = lambda v: int(v // 1)


def ledges(z, seed):
    """Qattiq qatlam bo'rtib turadi, yumshog'i yemirilgan: har qatlamning o'z chiqig'i, orasi o'tkir."""
    k = z / .62; i = math_floor(k); f = k - i; h = lambda n: (sin(n * 127.1 + seed * 31.7) * 43758.5453) % 1
    e = min(1, max(0, (f - .78) / .22)); return h(i) + (h(i + 1) - h(i)) * e * e * (3 - 2 * e)


def column(high, radius, seed, n=72, cap=0.0, flat=.85):
    """Yemirilgan ustun qoya: qatlam, tik yoriq va shamol silliqlagan bo'rtmalar."""
    bm = bmesh.new(); rows = []; m = int(high / .17)
    for j in range(m + 1):
        z = high * j / m - .6; row = []
        for i in range(n):
            a = 2 * pi * i / n; d = V((cos(a), sin(a), 0)); p = d * radius(max(z, 0)) + V((0, 0, z))
            r = radius(max(z, 0)) * (1 + .3 * fbm((cos(a) * .9, sin(a) * .9, z * .16), .8, seed, 3))
            r += (ledges(z + .25 * fbm(p, 3, seed + 2, 2), seed) - .45) * .55 * min(1, radius(max(z, 0)) / 1.5)
            crack = abs(fbm((cos(a) * 2.4, sin(a) * 2.4, z * .1), .7, seed + 5, 3)); r -= .42 * max(0, 1 - crack / .09) * min(1, r / 1.4)
            r += .1 * fbm(p, .55, seed + 7, 3); top = max(0, (z + .6 - high + .9) / .9); r *= 1 - .42 * top * top
            row.append(bm.verts.new((d.x * r, d.y * r * flat, z + .12 * fbm((d.x * r, d.y * r, 0), 1.2, seed, 2) * (1 if j else 0))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    c = bm.verts.new((0, 0, high - .6 + .12))
    for i in range(n): bm.faces.new((rows[-1][i], rows[-1][(i + 1) % n], c))
    return bm


def talus(m, r0, r1, count, seed, size=(.25, .9)):
    """Etakdagi sochilgan xarsanglar."""
    q = np.random.default_rng(seed)
    for _ in range(count):
        a, r, s = q.uniform(0, 2 * pi), q.uniform(r0, r1), q.uniform(*size) ** 1.3
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=2, radius=s)
        for v in b.verts: v.co *= 1 + .5 * fbm(v.co / s + V((_ * 3, 0, 0)), .9, seed, 2)
        bmesh.ops.scale(b, vec=(1.2, .9, .72), verts=b.verts); m.add(b, strata, m=Matrix.Translation((r * cos(a), r * sin(a) * .85, s * .22)) @ RZ(a * 3), angle=32)


def ustun():
    """Ustun qoya, 15 m: belida ingichka, tepasida og'ir «shlyapa»."""
    m = Model('ustun', 3.2, dark=.3)
    r = lambda z: float(np.interp(z, [0, 1, 2.6, 5, 8, 10.4, 11.6, 12.6, 14.4], [4.3, 3.2, 2.35, 1.9, 1.62, 1.3, 1.5, 2.15, 1.7]))
    m.add(thin(column(15, r, 3), 6200), strata, angle=38); talus(m, 3.4, 5.6, 9, 5); return m


def qasr():
    """Devordek keng qoya guruhi: uch cho'qqisi har xil balandlikda, orasida tor dara."""
    m = Model('qasr', 4, dark=.3)
    for x, y, h, w, s in ((-4.6, .4, 9.5, 3.1, 11), (.4, -.3, 13, 3.3, 17), (5.2, .6, 7.2, 2.7, 23)):
        r = lambda z: float(np.interp(z, [0, h * .12, h * .3, h * .85, h], [w * 1.5, w * 1.12, w * .95, w * .82, w * .7]))
        m.add(thin(column(h, r, s, 64, flat=.72), 3100), strata, m=Matrix.Translation((x, y, 0)), angle=38)
    talus(m, 6.5, 9.5, 12, 8, (.3, 1.1)); return m


def ark():
    """Tosh ark: shamol o'rtasini o'yib tashlagan qoya, tagidan osmon ko'rinadi."""
    m = Model('ark', 3.5, dark=.3); bm = bmesh.new(); rows = []; N, K = 92, 30
    for i in range(N + 1):
        t = i / N; a = pi * (1 - t); x = 6.1 * cos(a) * (1 + .1 * sin(a)); z = 6.9 * max(0, sin(a)) ** .72 - .6 * (abs(cos(a)) ** 8)
        c = V((x, .3 * sin(a * 3), z)); dx = V((-6.1 * sin(a) * -1, 0, 6.9 * cos(a) * -1)).normalized() if 0 < i < N else V((0, 0, 1 if i == 0 else -1))
        up = V((0, 1, 0)); side = up.cross(dx).normalized(); w = 1.15 + 1.5 * abs(cos(a)) ** 3 + .35 * (1 - t); row = []
        for j in range(K):
            b = 2 * pi * j / K; d = side * cos(b) + up * sin(b) * 1.15; p = c + d * w
            r = w * (1 + .26 * fbm(p, 2.1, 31, 3)) + (ledges(p.z, 5) - .45) * .42 + .09 * fbm(p, .5, 3, 2); row.append(bm.verts.new(c + d * r))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(K): bm.faces.new((a[j], b[j], b[(j + 1) % K], a[(j + 1) % K]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m.add(thin(bm, 5200), strata, angle=38)
    for s in (-1, 1):
        b = column(3.4, lambda z: float(np.interp(z, [0, 1.2, 3], [3.1, 2.3, 1.3])), 40 + s, 44); m.add(thin(b, 1300), strata, m=Matrix.Translation((s * 6.2, .2, -.2)), angle=38)
    talus(m, 6.5, 9, 8, 13); return m


def palax():
    """Qumtosh xarsang: qatlam-qatlam, bir yoni singan. Eni ~2 m, o'yin kattalashtiradi."""
    m = Model('palax', 1.1, dark=.34); b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=5, radius=1)
    for v in b.verts:
        d = v.co.normalized(); p = V((d.x * 1.15, d.y * .92, d.z * .72)); q = 1 + .42 * fbm(d, .85, 6, 4)
        q -= .1 * ((ledges(p.z * 3.2, 9)) - .3); v.co = p * q
        if v.co.z < -.16: v.co.z = -.16
        if v.co.x > .78: v.co.x = .78 + (v.co.x - .78) * .2
    m.add(thin(b, 1100), lambda x, y, z: strata(x, y, z * 2.6 + 1.2), angle=34); return m


# ——— Umumiy
def xarsang():
    """Granit xarsang: qirralari singan, ustida mox. Rangini o'yin yorug'ligi beradi."""
    m = Model('xarsang', .9, dark=.32)
    for at, s, k in (((0, 0, .32), 1, 3), ((.95, -.35, .12), .42, 8), ((-.85, -.5, .1), .33, 12)):
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=5 if s == 1 else 3, radius=1); q = np.random.default_rng(k)
        cuts = [(V(q.normal(size=3)).normalized(), q.uniform(.6, .86)) for _ in range(13)]
        for v in b.verts:
            p = v.co * (1 + .2 * fbm(v.co, .9, k, 3))
            for n, d in cuts:
                over = p.dot(n) - d
                if over > 0: p -= n * over * .93
            v.co = p * (1 + .035 * fbm(p, .22, k, 3)); v.co.z *= .78
        def paint(x, y, z):
            g = .5 + .5 * fbm((x, y, z), .5, 3, 4); c = mix(0x5d605f, 0xa9a89f, g); moss = max(0, min(1, (z - .3) * 1.6 + 1.5 * fbm((x, y, z), .45, 15, 3)))
            return tuple(a + (b - a) * moss * .75 for a, b in zip(c, lin(0x5f7136)))
        m.add(thin(b, 900 if s == 1 else 160), paint, m=Matrix.Translation(at) @ Matrix.Diagonal((s * 1.1, s * .95, s, 1)), angle=30)
    return m


def muzqoya():
    """Qorli qoya: qora slanets plitalari, ustini va kamarlarini qalin qor bosgan."""
    m = Model('muzqoya', 1.2, dark=.42); q = np.random.default_rng(6); t = scratch()
    for at, s, k in (((0, 0, .25), 1, 3), ((-.72, -.18, .05), .66, 8), ((.82, .1, 0), .58, 12), ((.35, -.62, -.08), .42, 15)):
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=4, radius=1); g = np.random.default_rng(k)
        cuts = [(V((*g.normal(size=2), g.normal() * .45)).normalized(), g.uniform(.5, .82)) for _ in range(13)]
        for v in b.verts:
            p = V(v.co)
            for n, d in cuts:
                over = p.dot(n) - d
                if over > 0: p -= n * over
            v.co = V(at) + V((p.x * 1.05, p.y * .9, p.z * 1.25)) * s
        snow = b.copy(); m.add(thin(b, 420 if s == 1 else 220), lambda x, y, z: mix(0x2c3645, 0x6d7a8d, .45 + .8 * fbm((x, y, z * 4), .6, 5, 3)), angle=24)
        snow.normal_update(); bmesh.ops.delete(snow, geom=[f for f in snow.faces if f.normal.z < .42 + .25 * fbm(f.calc_center_median(), .35, 2, 2)], context='FACES')
        bmesh.ops.solidify(snow, geom=snow.faces, thickness=-.13); t.parts.append((snow,))
    for i in range(16): a = i * .393; t.ball(.3, (1.35 * cos(a), 1.02 * sin(a), -.12), 0, sub=2, squash=(1.2, 1, .7))
    b = fuse(t, .05, 1500, 3); m.add(b, 0xe6eefa, angle=80, ao=.7)
    return m


# ——— Yashil vodiy
def tegirmon():
    """Shamol tegirmoni: tosh poydevor, taxta minora, aylanadigan qalpoq va zinapoyali ayvon. 12 m."""
    m = Model('tegirmon', 2.4, dark=.32, cut=1.4)
    def stone(x, y, z):
        a = np.arctan2(y, x); r = int(z / .34); k = (sin(r * 12.9 + int((a + r * .13) * 7.5) * 78.2) * 43758.5) % 1; return mix(0x8d8472, 0xc9bfa6, k)
    m.lathe([(2.75, -.3), (2.7, 0), (2.5, 1.5), (2.42, 2.55)], (0, 0, 0), stone, n=40, cut=.34)
    for z in np.linspace(.34, 2.3, 6): m.lathe([(2.78 - z * .135, z), (2.74 - z * .135, z + .02), (2.78 - z * .135, z + .045)], (0, 0, 0), 0x6f6757, n=40)
    # Taxta minora: sakkiz qirrali, har taxtasi alohida.
    for i in range(8):
        a0, a1 = 2 * pi * (i - .5) / 8, 2 * pi * (i + .5) / 8
        for j in range(20):
            z0, z1 = 2.6 + j * .3, 2.6 + (j + 1) * .3 + .03; r0, r1 = 2.34 - (z0 - 2.6) * .165, 2.34 - (z1 - 2.6) * .165; tone = (0xe8dfca, 0xddd2b9, 0xefe7d4)[(i * 7 + j * 3) % 3]
            q = [V((cos(a0) * (r0 + .05), sin(a0) * (r0 + .05), z0)), V((cos(a1) * (r0 + .05), sin(a1) * (r0 + .05), z0)), V((cos(a1) * r1, sin(a1) * r1, z1)), V((cos(a0) * r1, sin(a0) * r1, z1))]
            b = bmesh.new(); f = [b.verts.new(p) for p in q]; b.faces.new(f); o = V((cos((a0 + a1) / 2), sin((a0 + a1) / 2), 0)) * -.06; g = [b.verts.new(p + o) for p in q[:2]]; b.faces.new((g[0], g[1], f[1], f[0])); m.add(b, tone)
        m.rod((cos(a0) * 2.4, sin(a0) * 2.4, 2.55), (cos(a0) * 1.4, sin(a0) * 1.4, 8.65), .075, 0x5f4630, n=6)
    # Ayvon va tirgaklari.
    m.lathe([(2.3, 2.5), (3.75, 2.5), (3.75, 2.62), (2.3, 2.62)], (0, 0, 0), 0x7c5c3c, n=24)
    for i in range(24):
        a = 2 * pi * i / 24; c, s = cos(a), sin(a); m.rod((c * 3.62, s * 3.62, 2.6), (c * 3.62, s * 3.62, 3.5), .04, 0x6b4d31, n=5)
        if i % 3 == 0: m.rod((c * 2.55, s * 2.55, 1.5), (c * 3.55, s * 3.55, 2.5), .07, 0x5f4630, n=6)
    for z in (3.05, 3.5): m.lathe([(3.58, z), (3.66, z), (3.66, z + .06), (3.58, z + .06)], (0, 0, 0), 0x7c5c3c, n=24)
    # Qalpoq: qayiqsimon shingil tom.
    m.lathe([(1.62, 8.6), (1.66, 8.68), (1.66, 8.8), (1.5, 8.84)], (0, 0, 0), 0x5f4630, n=24)
    for j in range(9):
        t = j / 9; r = 1.62 * sqrt(max(0, 1 - t ** 2.1)); r2 = 1.62 * sqrt(max(0, 1 - ((j + 1) / 9) ** 2.1)); m.lathe([(r + .06, 8.8 + t * 1.7), (r + .05, 8.84 + t * 1.7), (r2, 8.84 + (j + 1) / 9 * 1.7)], (0, 0, 0), (0x7b4330, 0x8a4c36)[j % 2], n=24)
    m.rod((0, 0, 10.45), (0, 0, 10.95), .05, 0x3c3026, n=6); m.ball(.12, (0, 0, 11), 0xc99a3a, sub=2)
    m.rod((0, .6, 9.35), (0, -2.15, 9.35), .17, 0x4d3a28, n=10); m.box(.9, .5, .7, (0, -1.35, 9.3), 0x6b4d31, bevel=.05)
    # Eshik, derazalar.
    m.box(1.15, .24, 2.0, (0, -2.52, 1.0), 0x5b3a22, bevel=.03); m.box(.92, .1, 1.8, (0, -2.66, .95), 0x8a3a2a, bevel=.02)
    for x in (-.3, 0, .3): m.box(.03, .04, 1.75, (x, -2.72, .95), 0x5f241a)
    m.ball(.05, (.33, -2.74, .95), 0xc99a3a, sub=1)
    for z, y in ((4.4, -1.98), (6.5, -1.64)): m.box(.82, .2, 1.05, (0, y, z), 0xf3ecdc, bevel=.02); m.box(.6, .1, .82, (0, y - .09, z), 0x2b3b48); m.box(.05, .05, .82, (0, y - .15, z), 0xf3ecdc); m.box(.6, .05, .05, (0, y - .15, z), 0xf3ecdc); m.box(.95, .22, .07, (0, y - .1, z - .58), 0x8a3a2a, bevel=.01)
    return m


def tegirmon_qanot():
    """To'rt panjara qanot, yarmiga mato tortilgan. Markazi 0 da, −y ga qaragan."""
    m = Model('tegirmon_qanot', .8, dark=.5, floor=False)
    for q in range(4):
        R = RY(q * pi / 2)
        def bar(w, d, h, at, c): b = bmesh.new(); bmesh.ops.create_cube(b, size=1); m.add(b, c, m=R @ Matrix.Translation(at) @ Matrix.Diagonal((w, d, h, 1)), bevel=.012, seg=1)
        bar(.15, .15, 5.3, (0, 0, 2.65), 0x5f4630)
        for x in (.62, 1.16): bar(.05, .05, 4.1, (x, -.03 - x * .1, 3.15), 0x7c5c3c)
        for i in range(12): bar(1.2, .045, .05, (.58, -.07, 1.15 + i * .365), 0x7c5c3c)
        b = bmesh.new(); g = [[b.verts.new((.06 + 1.1 * i / 4, -.09 - .1 * i / 4 - .12 * sin(pi * i / 4) * sin(pi * j / 8), 1.2 + 3.95 * j / 8)) for i in range(5)] for j in range(9)]
        for a, c in zip(g, g[1:]):
            for i in range(4): b.faces.new((a[i], a[i + 1], c[i + 1], c[i])); b.faces.new([b.verts.new(v.co + V((0, .012, 0))) for v in (c[i], c[i + 1], a[i + 1], a[i])])
        m.add(b, 0xf2e6cb, m=R, angle=60, ao=.6)
    m.rod((0, .2, 0), (0, -.28, 0), .27, 0x4d3a28, n=14); m.rod((0, -.28, 0), (0, -.42, 0), .12, 0xc99a3a, r2=.04, n=10)
    return m


def traktor():
    """Eski qizil traktor: katta orqa g'ildiraklar, tutun quvuri, temir o'rindiq. 3,6 m, +x ga qaragan."""
    m = Model('traktor', .9, dark=.28); red, iron, rub, yel = 0xb5281c, 0x3c4044, 0x1b1c1d, 0xe0b23a
    def wheel(x, y, r, w, lugs):
        R = Matrix.Translation((x, y, r)) @ RX(pi / 2); o = r
        m.lathe([(o * .62, -w * .5), (o * .9, -w * .5), (o * .97, -w * .36), (o, 0), (o * .97, w * .36), (o * .9, w * .5), (o * .62, w * .5)], (0, 0, 0), rub, n=32, m=R)
        m.lathe([(o * .63, -w * .42), (o * .6, -w * .2), (o * .3, -w * .1), (.1, -w * .32), (.1, w * .32), (o * .3, w * .1), (o * .6, w * .2), (o * .63, w * .42)], (0, 0, 0), yel, n=28, m=R)
        for i in range(lugs):
            for s in (-1, 1): b = bmesh.new(); bmesh.ops.create_cube(b, size=1); m.add(b, 0x232425, m=R @ RZ(2 * pi * (i + s * .25) / lugs) @ Matrix.Translation((o * .985, 0, s * w * .25)) @ RX(s * .55) @ Matrix.Diagonal((o * .09, o * .085, w * .54, 1)), bevel=.008, seg=1)
        for i in range(6): a = i * pi / 3; m.ball(.025, R @ V((.17 * cos(a), .17 * sin(a), w * .2)), iron, sub=1); m.ball(.025, R @ V((.17 * cos(a), .17 * sin(a), -w * .2)), iron, sub=1)
    for s in (-1, 1): wheel(-.85, s * .78, .82, .42, 18); wheel(1.25, s * .62, .45, .26, 12)
    m.rod((-.85, -.7, .82), (-.85, .7, .82), .11, iron, n=10); m.rod((1.25, -.6, .45), (1.25, .6, .45), .06, iron, n=8)
    m.box(1.0, .5, .55, (-.7, 0, .95), iron, bevel=.08); m.box(1.5, .4, .4, (.55, 0, .82), iron, bevel=.05)
    # Kapot va radiator.
    m.box(1.55, .56, .52, (.72, 0, 1.25), red, bevel=.12, seg=4); m.box(.1, .5, .62, (1.52, 0, 1.18), iron, bevel=.03)
    for i in range(7): m.box(.03, .4, .025, (1.58, 0, .96 + i * .07), 0xaeb4b8)
    for s in (-1, 1):
        m.lathe([(0, -.03), (.1, -.03), (.12, .05), (.1, .07), (0, .08)], (1.5, s * .36, 1.38), 0xf3ead0, n=16, m=RY(pi / 2))
        for i in range(5): m.box(.16, .015, .03, (.45 + i * .2, s * .285, 1.18), iron)
        # Qanotlar.
        b = bmesh.new(); g = []
        for i in range(13): a = -.15 + (pi + .1) * i / 12; g.append([b.verts.new((-.85 + .95 * cos(a), s * (.55 + .5 * j), .82 + .95 * sin(a))) for j in (0, 1)])
        for p, q in zip(g, g[1:]): b.faces.new((p[0], p[1], q[1], q[0]))
        bmesh.ops.recalc_face_normals(b, faces=b.faces); bmesh.ops.solidify(b, geom=b.faces, thickness=.04); bmesh.ops.recalc_face_normals(b, faces=b.faces); m.add(b, red, angle=40)
    m.tube([(.95, .12, 1.5), (.95, .12, 2.1), (.93, .12, 2.28), (.86, .12, 2.36)], [.04, .04, .045, .045], iron, n=10); m.rod((.95, .12, 1.62), (.95, .12, 1.95), .07, iron, n=12)
    m.rod((-.1, 0, 1.3), (-.42, 0, 1.72), .025, iron, n=8); m.lathe([(.2, -.02), (.225, 0), (.2, .02), (.185, 0), (.2, -.02)], (-.43, 0, 1.73), rub, n=22, m=RY(-.95))
    for a in (0, 2.1, 4.2): m.rod((-.43, 0, 1.73), V((-.43, 0, 1.73)) + RY(-.95) @ V((.2 * cos(a), .2 * sin(a), 0)), .012, iron, n=5)
    m.lathe([(0, 0), (.16, .01), (.24, .07), (.27, .15), (.25, .15), (.2, .08), (0, .04)], (-.98, 0, 1.45), yel, n=20); m.tube([(-.75, 0, 1.2), (-.95, 0, 1.3), (-.98, 0, 1.46)], .03, iron, n=7)
    return m


def quduq():
    """Tosh quduq: shingil tom, chig'ir, arqon va chelak."""
    m = Model('quduq', .8, dark=.3)
    for j in range(5):
        for i in range(14):
            a = 2 * pi * (i + .5 * (j % 2)) / 14; k = (sin(i * 12.9 + j * 78.2) * 43758.5) % 1; b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
            m.add(b, mix(0x7e7a6e, 0xc4bca6, k), m=RZ(a) @ Matrix.Translation((.82 + .02 * k, 0, .1 + j * .19)) @ Matrix.Diagonal((.26, .35, .18, 1)), bevel=.035)
    m.lathe([(.68, .97), (1.02, .97), (1.04, 1.06), (.66, 1.06)], (0, 0, 0), 0xb5ad98, n=28); m.lathe([(0, .4), (.69, .4)], (0, 0, 0), 0x17303a, n=20)
    for s in (-1, 1): m.box(.13, .13, 1.9, (s * .95, 0, 1.55), 0x6b4d31, bevel=.02); m.rod((s * .95, 0, 2.05), (s * .5, 0, 2.45), .045, 0x5f4630, n=6)
    m.rod((-1.15, 0, 1.75), (1.2, 0, 1.75), .05, 0x5f4630, n=8); m.rod((-.55, 0, 1.75), (.55, 0, 1.75), .13, 0x8a6848, n=14)
    for i in range(7): m.lathe([(.135, 0), (.15, .02), (.135, .04)], (-.2 + i * .05, 0, 1.75), 0xd9c69a, n=14, m=RY(pi / 2))
    m.tube([(1.2, 0, 1.75), (1.28, 0, 1.75), (1.3, 0, 1.5), (1.42, 0, 1.48)], .025, 0x3c4044, n=6); m.rod((0, -.13, 1.75), (0, -.13, 1.38), .014, 0xd9c69a, n=5)
    m.lathe([(0, 0), (.13, 0), (.17, .27), (.18, .28), (.155, .27), (.12, .03)], (0, -.13, 1.08), 0x7c5c3c, n=16)
    for z in (.06, .2): m.lathe([(.14 + z * .14, z), (.15 + z * .14, z + .01), (.145 + z * .14, z + .03)], (0, -.13, 1.08), 0x3c4044, n=16)
    for s in (-1, 1):
        for j in range(5):
            for i in range(8): b = bmesh.new(); bmesh.ops.create_cube(b, size=1); m.add(b, (0x8a4c36, 0x7b4330, 0x96583e)[(i * 3 + j) % 3], m=Matrix.Translation((-1.1 + i * .315 + (.06 if j % 2 else 0), s * (.98 - j * .22), 2.28 + j * .16)) @ RX(-s * .63) @ Matrix.Diagonal((.3, .3, .035, 1)), bevel=.008, seg=1)
    m.box(2.6, .1, .08, (0, 0, 3.03), 0x5f4630, bevel=.02); return m


# ——— Botqoq
def qayiq():
    """Yog'och qayiq: qovurg'alari, eshkaklari va tumshug'idagi fonus. 4 m, yarmi suvda."""
    m = Model('qayiq', .8, dark=.3); N = 20
    def hull(t, k, off=0): w = .74 * (1 - abs(2 * t - .92) ** 2.6 / 1.3) * sin(k * pi / 2) ** .7; rise = .5 * abs(2 * t - .95) ** 2.4; return V((-2 + 4 * t, max(0, w - off), -.12 + rise * .6 + (.58 + rise * .5) * (1 - cos(k * pi / 2)) + off * .6))
    for side in (-1, 1):
        for j in range(5):
            b = bmesh.new(); rows = []
            for i in range(N + 1):
                t = i / N; p, q = hull(t, j / 5), hull(t, (j + 1) / 5 + .03); rows.append([b.verts.new((p.x, p.y * side, p.z)), b.verts.new((q.x, q.y * side + .012 * side, q.z))])
            for a, c in zip(rows, rows[1:]): b.faces.new((a[0], c[0], c[1], a[1]))
            bmesh.ops.remove_doubles(b, verts=b.verts, dist=.004); bmesh.ops.recalc_face_normals(b, faces=b.faces); bmesh.ops.solidify(b, geom=b.faces, thickness=.035); bmesh.ops.recalc_face_normals(b, faces=b.faces)
            m.add(b, (0x5d4a33, 0x6a553a, 0x52402c, 0x6f5a3e, 0x3f6b62)[j], angle=40)
        m.tube([(hull(i / N, 1).x, hull(i / N, 1).y * side, hull(i / N, 1).z + .02) for i in range(N + 1)], .035, 0x8a6f4b, n=6)
    for t in (.3, .55, .76): p = hull(t, .72); m.box(.26, p.y * 2, .045, (p.x, 0, p.z), 0x8a6f4b, bevel=.01)
    for s in (-1, 1): a, b = V((.5, s * .3, .44)), V((-1.5, s * .62, .62)); m.rod(a, b, .025, 0xa68a5e, n=7); m.box(.6, .15, .025, b + V((-.25, s * .04, .03)), 0xa68a5e, bevel=.01, rot=RZ(-s * .15))
    m.rod((1.75, 0, .5), (1.78, 0, 1.35), .025, 0x3a2d1e, n=6); m.tube([(1.78, 0, 1.35), (1.9, 0, 1.42), (2.02, 0, 1.36)], .016, 0x3a2d1e, n=5)
    m.lathe([(0, .2), (.09, .17), (.1, .14), (.085, .13), (.085, 0), (.1, -.01), (0, -.03)], (2.02, 0, 1.12), 0x241c12, n=6)
    return m


def tonka():
    """Katta to'nka: yo'sin bosgan, ildizlari yoyilgan, yonida qo'ziqorinlar."""
    m = Model('tonka', .8, dark=.3); t = scratch(); t.lathe([(0, -.2), (.8, -.2), (.62, .2), (.52, .7), (.55, 1.05), (0, 1.05)], (0, 0, 0), 0, n=24, fold=lambda a, z: 1 + .09 * sin(a * 5 + 1) + .05 * sin(a * 11))
    for i in range(7): a = i * .9 + .2; r = 1.1 + .35 * (i % 3); t.tube([(.4 * cos(a), .4 * sin(a), .5), (.75 * cos(a), .75 * sin(a), .2), (r * cos(a + .15), r * sin(a + .15), .03), ((r + .4) * cos(a + .3), (r + .4) * sin(a + .3), -.1)], [.2, .18, .11, .04], 0, n=8)
    def bark(x, y, z):
        if z > .98 and x * x + y * y < .26: r = sqrt(x * x + y * y) * 34; return mix(0xa98c60, 0x7d6340, .5 + .5 * sin(r + 2 * fbm((x, y, 0), .3, 1, 2)))
        k = max(0, min(1, .4 + 1.5 * fbm((x, y, z), .5, 6, 3) + (.3 if y > 0 else 0))); c = mix(0x33291d, 0x5f4d36, .5 + fbm((x * 3, y * 3, z * .5), .3, 2, 2)); return tuple(a + (b - a) * k * .8 for a, b in zip(c, lin(0x55702f)))
    b = fuse(t, .035, 2600, 2); rough(b, .05, .14, 3); m.add(b, bark, angle=60)
    for x, y, z, s in ((.66, -.38, .3, 1), (.74, -.22, .42, .7), (.55, -.52, .2, .8), (-.62, -.55, .05, 1.2), (-.78, -.42, .02, .8), (-.5, -.72, .0, .65)):
        m.tube([(x, y, z), (x, y - .01, z + .13 * s)], [.03 * s, .022 * s], 0xe8dcc0, n=7); m.lathe([(0, .01), (.07 * s, 0), (.1 * s, .01), (.085 * s, .05 * s), (.04 * s, .085 * s), (0, .095 * s)], (x, y, z + .11 * s), 0xb8402a, n=14)
        for i in range(5): a = i * 1.3; m.ball(.012 * s, (x + .055 * s * cos(a), y + .055 * s * sin(a), z + .11 * s + .068 * s), 0xf3ead6, sub=1)
    return m


# ——— Oq dovon
def ratrak():
    """Qor tekislagich: keng zanjirlar, old kuragi, oynali kabina va chiroqlar. 5 m, +x ga qaragan."""
    m = Model('ratrak', 1.1, dark=.28); red, dark, steel = 0xc2301f, 0x22262b, 0x8d959d
    for s in (-1, 1):
        y = s * 1.35; path = []
        for i in range(56):
            t = i / 56 * 2 * pi; c, q = cos(t), sin(t); path.append(V((1.75 * (abs(c) ** .5) * (1 if c > 0 else -1), y, .52 + .47 * (abs(q) ** .62) * (1 if q > 0 else -1))))
        for i, p in enumerate(path):
            d = (path[(i + 1) % 56] - path[i - 1]).normalized(); b = bmesh.new(); bmesh.ops.create_cube(b, size=1); m.add(b, 0x2b2f33 if i % 2 else 0x3a3f44, m=Matrix.Translation(p) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4() @ Matrix.Diagonal((.2, .95, .07, 1)), bevel=.012, seg=1)
        for i in range(5): m.lathe([(0, -.12), (.25, -.12), (.33, -.08), (.33, .08), (.25, .12), (0, .12)], (-1.3 + i * .65, y - s * .42, .5), steel, n=18, m=RX(pi / 2)); m.lathe([(0, 0), (.24, 0), (.32, .06), (0, .07)], (-1.3 + i * .65, y - .48 if s < 0 else y + .48, .5), dark, n=18, m=RX(pi / 2 * (1 if s < 0 else -1)))
    m.box(3.5, 1.75, .55, (-.1, 0, .9), red, bevel=.08); m.box(1.6, 1.9, .35, (-1.1, 0, 1.33), red, bevel=.08); m.box(1.45, 1.7, .5, (-1.15, 0, 1.68), dark, bevel=.06)
    for i in range(6): m.box(.05, 1.3, .36, (-1.65 + i * .2, 0, 1.78), steel)
    # Kabina: oynalari qiya.
    b = bmesh.new(); lo, hi = [(-.35, 1.15), (1.35, 1.15)], [(-.25, 2.55), (.85, 2.55)]; w = (.95, .8)
    q = [[b.verts.new((x, s * ww, z)) for s in (-1, 1)] for (x, z), ww in ((lo[0], w[0]), (lo[1], w[0]), (hi[1], w[1]), (hi[0], w[1]))]
    for i in range(4): a, c = q[i], q[(i + 1) % 4]; b.faces.new((a[0], a[1], c[1], c[0]))
    b.faces.new([v[0] for v in q]); b.faces.new([v[1] for v in q][::-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces); m.add(b, lambda x, y, z: lin(red if z < 1.4 or z > 2.52 else 0x1d3446), bevel=.05, cut=.28, angle=30)
    for s in (-1, 1): m.rod((1.36, s * .93, 1.35), (.86, s * .79, 2.55), .04, red, n=6); m.rod((.42, s * .96, 1.3), (.38, s * .82, 2.55), .04, red, n=6); m.box(.03, .34, .06, (.9, s * 1.02, 2.1), dark); m.box(.06, .2, .3, (.95, s * 1.22, 2.05), dark, bevel=.02)
    m.box(1.35, 1.75, .1, (.3, 0, 2.6), red, bevel=.03)
    for y in (-.6, -.2, .2, .6): m.lathe([(0, 0), (.085, 0), (.1, .07), (.085, .08), (0, .085)], (.93, y, 2.72), 0xffeebc, n=14, m=RY(pi / 2))
    m.lathe([(0, 0), (.08, 0), (.075, .13), (0, .16)], (-.15, 0, 2.65), 0xff9a2a, n=12)
    # Kurak.
    b = bmesh.new(); g = [[b.verts.new((2.35 + .24 * (1 - sin(pi * j / 8)) + .16 * abs(y) / 2, y, .12 + 1.05 * j / 8)) for y in np.linspace(-2, 2, 13)] for j in range(9)]
    for a, c in zip(g, g[1:]):
        for i in range(12): b.faces.new((a[i], a[i + 1], c[i + 1], c[i]))
    bmesh.ops.recalc_face_normals(b, faces=b.faces); bmesh.ops.solidify(b, geom=b.faces, thickness=.06); bmesh.ops.recalc_face_normals(b, faces=b.faces); m.add(b, 0xe0a01a, angle=50); m.box(.05, 4, .1, (2.56, 0, .1), steel)
    for s in (-1, 1): m.rod((1.5, s * .7, .75), (2.35, s * .8, .55), .07, dark, n=8); m.rod((1.5, s * .35, 1.15), (2.32, s * .4, .95), .05, steel, n=8)
    return m


# ——— Neft shahri
def kolonna():
    """Rektifikatsiya ustuni: 17 m, maydonchalari, narvon qafasi, chiqish quvurlari."""
    m = Model('kolonna', 1.6, dark=.3, cut=2.2); body, steel, yel = 0xa9adaf, 0x6b7278, 0xd99a1e
    m.lathe([(1.7, 0), (1.7, .5), (1.35, .55), (1.3, 1.5), *[(1.3, z) for z in (6.99, 7, 8, 8.01)], (1.3, 11), (1.0, 12), *[(1.0, z) for z in (12.99, 13, 14, 14.01)], (1.0, 15.6), (.85, 16.1), (.45, 16.45), (0, 16.55)], (0, 0, 0), lambda x, y, z: mix(0x8f8b83, 0xc2c4c3, .55 + .7 * fbm((x, y, z * .2), 1, 3, 3)) if not (6.995 < z < 8.005 or 12.995 < z < 14.005) else lin(0xb5401f), n=36)
    for z in np.arange(1.9, 15.4, 1.35): r = 1.3 if z < 11 else 1.0; m.lathe([(r, 0), (r + .07, .02), (r + .07, .1), (r, .12)], (0, 0, z), steel, n=36)
    for z, a in ((4.2, .4), (8.4, 2.2), (12.1, 3.9)):
        r = 1.3 if z < 11 else 1.0; m.lathe([(r, z), (r + 1.0, z), (r + 1.0, z + .07), (r, z + .07)], (0, 0, 0), steel, n=26)
        for h in (.55, 1.05): m.lathe([(r + .95, z + h), (r + .99, z + h), (r + .99, z + h + .04), (r + .95, z + h + .04)], (0, 0, 0), yel, n=26)
        for i in range(13): q = 2 * pi * i / 13; m.rod((cos(q) * (r + .97), sin(q) * (r + .97), z), (cos(q) * (r + .97), sin(q) * (r + .97), z + 1.08), .022, yel, n=5)
        for i in range(6): q = 2 * pi * i / 6; m.rod((cos(q) * r, sin(q) * r, z - .8), (cos(q) * (r + .9), sin(q) * (r + .9), z), .045, steel, n=5)
    for s in (-.2, .2): m.rod((s, -1.62, .2), (s, -1.62, 12.2), .025, yel, n=5)
    for i in range(40): m.rod((-.2, -1.62, .4 + i * .295), (.2, -1.62, .4 + i * .295), .015, yel, n=4)
    for i in range(13): m.tube([(-.2 + .0, -1.62, 2.4 + i * .8), (-.38, -1.9, 2.4 + i * .8), (0, -2.2, 2.4 + i * .8), (.38, -1.9, 2.4 + i * .8), (.2, -1.62, 2.4 + i * .8)], .015, yel, n=4)
    m.tube([(0, 0, 16.4), (0, 0, 17.2), (.4, .2, 17.5), (1.6, .5, 17.2), (1.9, .55, 16.4), (1.9, .55, 1), (1.9, .55, .0)], .22, 0xb9bdbe, n=12)
    for z in (3, 7, 11, 15): m.lathe([(.22, 0), (.3, .02), (.3, .12), (.22, .14)], (1.9, .55, z), steel, n=12)
    m.tube([(-1.2, 0, 6.6), (-2.1, 0, 6.6), (-2.3, 0, 6.3), (-2.3, 0, 0)], .15, 0xb5401f, n=10); return m


# ——— Tuz ko'li
def tuzuyum():
    """Tuz uyumi: yonlari oqib tushgan, suv o'ygan jo'yaklari bor, etagi yoyilgan. Radiusi 1,5, bo'yi 1,45."""
    m = Model('tuzuyum', .9, dark=.5); bm = bmesh.new(); rows = []; n, k = 72, 26
    for j in range(k + 1):
        t = j / k; row = []
        for i in range(n):
            a = 2 * pi * i / n; r = 1.52 * (1 - t) ** .94; z = 1.45 * t ** 1.08
            g = fbm((cos(a) * 2.1, sin(a) * 2.1, t * .5), .5, 4, 3); r *= 1 + (.16 * g - .13 * max(0, 1 - abs(g) / .12)) * min(1, (1 - t) * 3) * (.4 + .6 * t) + .07 * fbm((cos(a), sin(a), t * 4), .8, 8, 3) * (1 - t)
            if t < .1: r += .22 * (1 - t / .1) ** 2
            row.append(bm.verts.new((r * cos(a), r * sin(a) * .95, z - .04 + .02 * fbm((cos(a) * r, sin(a) * r, 0), .12, 2, 2))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.004); m.add(thin(bm, 1300), lambda x, y, z: mix(0xd8c6c4, 0xfbf7f3, .35 + z * .5 + .4 * fbm((x, y, z), .4, 3, 3)), angle=60)
    q = np.random.default_rng(3)
    for _ in range(14): a, r, s = q.uniform(0, 6.28), q.uniform(1.45, 1.95), q.uniform(.04, .11); b = m.ball(s, (r * cos(a), r * sin(a), s * .4), 0xf3ebe7, sub=1, angle=25); rough(b, s * .6, s, _)
    return m


def barja():
    """Tuz ko'lida qolib ketgan eski yog'och barja: bo'yog'i ko'chgan, ustuni qiya, tuz bosgan. 8 m."""
    m = Model('barja', 1.3, dark=.3); N = 22
    def side(t, k): w = 1.35 * (1 - abs(2 * t - 1) ** 4.2) ** .8; rise = .75 * abs(2 * t - .96) ** 3; return V((-4 + 8 * t, w * (.72 + .28 * k), -.25 + rise + 1.35 * k))
    def paint(x, y, z):
        w = fbm((x * .8, y, z * 3), .5, 5, 4); c = mix(0x5b4a40, 0x8d7c6c, .5 + w) if w > -.05 else lin(0x2f6f86 if z > .55 else 0xa34a35); s = max(0, min(1, (.35 - z) * 2.5 + fbm((x, y, z), .4, 9, 3))); return tuple(a + (b - a) * s * .85 for a, b in zip(c, lin(0xf1e9e4)))
    for s in (-1, 1):
        for j in range(7):
            if s < 0 and j == 4: gap = (.55, .66)
            else: gap = (2, 3)
            b = bmesh.new(); rows = []
            for i in range(N + 1): t = i / N; p, q = side(t, j / 7), side(t, (j + 1) / 7 - .012); rows.append((t, b.verts.new((p.x, p.y * s, p.z)), b.verts.new((q.x, q.y * s, q.z))))
            for a, c in zip(rows, rows[1:]):
                if not gap[0] < a[0] < gap[1]: b.faces.new((a[1], c[1], c[2], a[2]))
            b.normal_update(); bmesh.ops.recalc_face_normals(b, faces=b.faces); bmesh.ops.solidify(b, geom=b.faces, thickness=.06); bmesh.ops.recalc_face_normals(b, faces=b.faces); m.add(b, paint, angle=40, cut=.5)
        m.tube([(side(i / N, 1).x, side(i / N, 1).y * s, side(i / N, 1).z + .03) for i in range(N + 1)], .07, 0x6b5a4c, n=6)
        for t in np.linspace(.12, .88, 9): a, b = side(t, .1), side(t, 1.12); m.rod((a.x, (a.y - .09) * s, a.z), (b.x, (b.y - .09) * s, b.z), .055, 0x5b4a40, n=5)
    for i in range(16): t = .08 + .84 * i / 15; p = side(t, .62); m.box(.36, p.y * 1.92, .05, (p.x, 0, .72), (0x7d6c5c, 0x6b5a4c, 0x8d7c6c)[i % 3], bevel=.012, seg=1) if i not in (6, 11) else None
    m.box(1.7, 1.7, 1.35, (-2.1, 0, 1.4), paint, bevel=.03, cut=.4); m.box(2.0, 2.0, .1, (-2.1, 0, 2.12), 0x6e3f33, bevel=.02, rot=RY(.05))
    for x in (-2.5, -1.7): m.box(.5, .06, .45, (x, -.86, 1.6), 0x1d2a33, bevel=.01)
    m.rod((1.0, 0, .6), (1.35, .1, 4.9), .09, 0x6b5a4c, r2=.05, n=9); m.rod((1.25, -.9, 3.7), (1.28, 1.0, 3.9), .04, 0x6b5a4c, n=6)
    for p in ((3.9, 0, 1.55), (-2.1, .9, 2.15), (-2.1, -.9, 2.15)): m.tube([(1.34, .1, 4.8), V((1.34, .1, 4.8)).lerp(V(p), .5) + V((0, 0, -.25)), p], .014, 0x3a322c, n=4)
    b = m.ball(1, (0, 0, -.1), 0xefe6e1, sub=4, squash=(4.6, 1.9, .28)); rough(b, .14, .7, 4); return m


# ——— Samarqand
def girih(m, r, z, n, size, tone, m0=Matrix()):
    for i in range(n): a = 2 * pi * i / n; m.star(size, (r * cos(a), r * sin(a), z), tone, n=4, inner=.55, depth=.03, m=RZ(a + pi / 2))


def minora():
    """Minora, 24 m: g'isht tanasi, koshin belbog'lar, rombli naqsh, sharafa va ko'k gumbazcha."""
    m = Model('minora', 1.8, dark=.34); R = lambda z: 2.0 - z * .042
    def skin(x, y, z):
        a = np.arctan2(y, x) / (2 * pi) * 24; u, v = a, z * 1.35; f = ((u + v) % 2, (u - v) % 2); row = int(z / .11); k = (sin(row * 12.9 + int((a + .5 * (row % 2)) * 2) * 78.2) * 43758.5) % 1
        for lo, hi, c in ((1.2, 1.9, BLUE), (6.3, 7.0, TEAL), (12.2, 12.9, BLUE), (17.4, 18.2, TEAL)):
            if lo < z < hi: return lin(CREAM if (int(u * 2) + int(z * 4)) % 3 == 0 else c)
        if min(f) < .24 and z > 1.9: return lin(TEAL if int((u + v) // 2) % 2 else BLUE)
        return mix(0xb98b58, 0xd9b37e, k)
    m.lathe([(R(z) , z) for z in np.linspace(0, 18.6, 100)], (0, 0, 0), skin, n=72); m.lathe([(2.5, -.4), (2.5, .5), (2.3, .7), (2.0, .75)], (0, 0, 0), 0xa98a5f, n=32)
    for z in (1.15, 1.9, 6.25, 7.0, 12.15, 12.9, 17.35, 18.2): r = R(z); m.lathe([(r, 0), (r + .09, .03), (r + .09, .1), (r, .13)], (0, 0, z - .06), 0xe2cfa0, n=40)
    # Sharafa: muqarnas pog'onalari.
    for j in range(4):
        r = 1.24 + j * .24
        for i in range(20): a = 2 * pi * (i + .5 * (j % 2)) / 20; m.lathe([(0, 0), (.07, .05), (.17, .24), (.19, .34), (0, .34)], ((r + .02) * cos(a), (r + .02) * sin(a), 18.5 + j * .32), (0xe2cfa0, TEAL, 0xe2cfa0, BLUE)[j], n=8)
        m.lathe([(0, 18.5 + j * .32), (r, 18.5 + j * .32), (r + .1, 18.84 + j * .32), (0, 18.84 + j * .32)], (0, 0, 0), 0xc9a670, n=32)
    m.lathe([(0, 19.85), (2.25, 19.85), (2.25, 20.0), (0, 20.0)], (0, 0, 0), 0xe2cfa0, n=36)
    for i in range(24): a = 2 * pi * i / 24; m.box(.1, .5, .62, (2.12 * cos(a), 2.12 * sin(a), 20.3), TEAL if i % 2 else 0xe2cfa0, bevel=.02, rot=RZ(a))
    m.lathe([(2.07, 20.6), (2.2, 20.6), (2.2, 20.7), (2.07, 20.7)], (0, 0, 0), 0xe2cfa0, n=36)
    for i in range(8): a = 2 * pi * i / 8; m.rod((1.15 * cos(a), 1.15 * sin(a), 20), (1.15 * cos(a), 1.15 * sin(a), 22.0), .1, 0xd9b37e, n=8)
    m.lathe([(0, 21.9), (1.35, 21.9), (1.35, 22.15), (1.15, 22.2), (1.15, 22.5)], (0, 0, 0), BLUE, n=32); girih(m, 1.36, 22.02, 16, .1, GOLD)
    m.lathe([(1.15, 22.5), (1.24, 22.75), (1.2, 23.15), (.98, 23.6), (.6, 24.0), (.2, 24.3), (.06, 24.5), (0, 24.5)], (0, 0, 0), lambda x, y, z: mix(0x157f88, 0x37c0c4, .5 + .5 * sin(np.arctan2(y, x) * 24)), n=96, fold=lambda a, z: 1 + .035 * abs(sin(a * 12)))
    m.rod((0, 0, 24.4), (0, 0, 25.4), .03, GOLD, n=6)
    for z, r in ((24.7, .12), (24.95, .08)): m.ball(r, (0, 0, z), GOLD, sub=2)
    return m


def maqbara():
    """Maqbara: sakkiz qirrali bino, baland kitobasi va qovurg'ali moviy gumbaz. Eni 11, bo'yi 18 m."""
    m = Model('maqbara', 2.4, dark=.34, cut=1.1); brick = lambda x, y, z: mix(0xb98b58, 0xd9b37e, (sin(int(z / .22) * 12.9 + int((x + y) * 1.7) * 78.2) * 43758.5) % 1)
    for i in range(8):
        a = pi / 8 + i * pi / 4; n = V((cos(a - pi / 8), sin(a - pi / 8), 0)); T = RZ(a - pi / 8 + pi / 2); w, d = 4.15, 5.0
        def put(W, D, H, at, c, **k): b = bmesh.new(); bmesh.ops.create_cube(b, size=1); m.add(b, c, m=T @ Matrix.Translation((at[0], -at[1], at[2])) @ Matrix.Diagonal((W, D, H, 1)), **k)
        put(w, .5, 7.2, (0, d - .25, 3.6), brick, cut=.5)
        # Ravoq: chuqur, chetlari koshin.
        arch = [(-1.15, 0), (-1.15, 3.1), *[(-1.15 * cos(t) ** .9, 3.1 + 1.7 * sin(t) ** 1.15) for t in np.linspace(.12, pi / 2, 9)], *[(1.15 * cos(t) ** .9, 3.1 + 1.7 * sin(t) ** 1.15) for t in np.linspace(pi / 2, .12, 9)][1:], (1.15, 3.1), (1.15, 0)]
        m.slab([(x * 1.22, z * 1.06 + .5) for x, z in arch], .14, (0, 0, 0), TEAL, m=T @ Matrix.Translation((0, -d - .1, 0))); m.slab([(x, z + .6) for x, z in arch], .1, (0, 0, 0), 0x15303f if i % 2 else 0x6e4a2a, m=T @ Matrix.Translation((0, -d - .18, 0)))
        for s in (-1, 1): put(.34, .16, 6.0, (s * 1.78, d + .05, 3.3), BLUE, bevel=.02)
        put(3.9, .18, .75, (0, d + .06, 6.35), BLUE)
        for q in range(5): m.star(.26, (0, 0, 0), CREAM if q % 2 else GOLD, n=4, inner=.55, depth=.05, m=T @ Matrix.Translation((-1.56 + q * .78, -d - .2, 6.35)))
        put(w + .1, .7, .25, (0, d - .1, 7.3), 0xe2cfa0, bevel=.03)
        m.rod((cos(a) * 5.42, sin(a) * 5.42, 0), (cos(a) * 5.42, sin(a) * 5.42, 7.7), .28, 0xc9a670, n=10); m.lathe([(.3, 0), (.34, .2), (.2, .5), (0, .7)], (cos(a) * 5.42, sin(a) * 5.42, 7.7), TEAL, n=12)
    m.lathe([(5.2, 7.2), (4.2, 7.3), (4.0, 7.5), (4.0, 10.4), (4.25, 10.6), (4.25, 10.85), (3.9, 11)], (0, 0, 0), lambda x, y, z: lin(BLUE if 8.1 < z < 9.9 and int(np.arctan2(y, x) * 20) % 4 else CREAM if 8.1 < z < 9.9 else TEAL if z > 10.5 else 0xcfa871), n=80, cut=.45)
    m.lathe([(4.0, 10.9), (4.35, 11.5), (4.4, 12.3), (4.1, 13.6), (3.4, 14.9), (2.4, 16.0), (1.2, 16.9), (.3, 17.5), (0, 17.6)], (0, 0, 0), lambda x, y, z: mix(0x12707c, 0x35bcc2, .5 + .5 * abs(sin(np.arctan2(y, x) * 20)) + .2 * fbm((x, y, z), 1, 3, 2)), n=120, fold=lambda a, z: 1 + .045 * abs(sin(a * 20)) ** .7, cut=99)
    m.rod((0, 0, 17.4), (0, 0, 19.2), .05, GOLD, n=7)
    for z, r in ((17.9, .24), (18.35, .17), (18.7, .1)): m.ball(r, (0, 0, z), GOLD, sub=2)
    return m


# ——— Tungi shahar
def avtobus():
    """Shahar avtobusi, 9 m: yumaloq burchaklar, katta oynalar, eshiklar. Chiroqlarini o'yin yoqadi. +x ga qaragan."""
    m = Model('avtobus', 1.1, dark=.26, cut=.6); body, glass, dark = 0x1f7fc4, 0x16222c, 0x17191c; L, W, H = 9.2, 2.4, 2.95
    for c, z0, z1, d in ((body, .32, 2.62, 0), (0xe8ecee, 2.3, H, .012)): b = bmesh.new(); bmesh.ops.create_cube(b, size=1); m.add(b, c, m=Matrix.Translation((0, 0, (z0 + z1) / 2)) @ Matrix.Diagonal((L - d, W - d, z1 - z0, 1)), bevel=.16, seg=4, angle=40)
    for s in (-1, 1):
        y = s * (W / 2 + .004); m.box(7.9, .03, 1.12, (-.35, y, 1.86), glass, bevel=.01)
        for i in range(6): m.box(.07, .05, 1.16, (-3.6 + i * 1.32, y, 1.86), dark)
        m.box(8.9, .03, .07, (0, y, 1.02), 0xffc83a)
        for x in (-2.75, 2.75):
            m.lathe([(0, 0), (.58, 0), (.58, .03), (0, .03)], (x, s * (W / 2 - .01), .5), dark, n=28, m=RX(pi / 2 * (-s)))
            w = Matrix.Translation((x, s * (W / 2 - .12), .48)) @ RX(pi / 2 * (-s)); m.lathe([(0, -.1), (.46, -.1), (.48, 0), (.46, .13), (.3, .14)], (0, 0, 0), 0x1b1c1d, n=28, m=w); m.lathe([(.31, .13), (.27, .1), (.12, .08), (.1, .15), (0, .15)], (0, 0, 0), 0xaab0b5, n=20, m=w)
        if s < 0:
            for x in (1.15, -3.95 + 2.3): m.box(1.15, .05, 2.05, (x, y - .01, 1.5), dark, bevel=.02); m.box(.5, .05, 1.85, (x - .28, y - .03, 1.52), 0x2a4252, bevel=.02); m.box(.5, .05, 1.85, (x + .28, y - .03, 1.52), 0x2a4252, bevel=.02)
    m.box(.05, 2.05, 1.35, (L / 2 + .002, 0, 1.8), glass, bevel=.02); m.box(.06, 1.8, .3, (L / 2 + .01, 0, 2.66), dark, bevel=.02); m.box(.05, 1.9, .9, (-L / 2 - .002, 0, 1.95), glass, bevel=.02)
    m.box(.16, 2.3, .28, (L / 2 + .02, 0, .5), dark, bevel=.05); m.box(.16, 2.3, .28, (-L / 2 - .02, 0, .5), dark, bevel=.05)
    for s in (-1, 1): m.box(.06, .38, .18, (L / 2 + .02, s * .88, .84), 0xf4f1e4, bevel=.03); m.box(.05, .2, .36, (-L / 2 - .02, s * 1.0, .98), 0xb3201a, bevel=.02); m.tube([(L / 2 - .1, s * 1.15, 2.35), (L / 2 + .3, s * 1.4, 2.4), (L / 2 + .36, s * 1.42, 2.2)], .025, dark, n=5); m.box(.1, .2, .42, (L / 2 + .36, s * 1.42, 1.95), dark, bevel=.03)
    for x in (.3, .7): m.rod((L / 2 + .04, -x, 1.15), (L / 2 + .05, -x + .55, 1.55), .012, dark, n=4)
    for x in (-2.2, 1.4): m.box(1.7, 1.5, .22, (x, 0, H + .08), 0xd5dadd, bevel=.07)
    return m


def bekat():
    """Avtobus bekati: oynali soyabon, o'rindiq va reklama taxtasi. 4,4 m."""
    m = Model('bekat', .9, dark=.3); dark, glass = 0x2a2e33, 0x3b5563
    for x in (-2, 0, 2): m.box(.1, .1, 2.45, (x, .55, 1.25), dark, bevel=.015); m.tube([(x, .55, 2.35), (x, .2, 2.52), (x, -.75, 2.6)], .05, dark, n=7)
    m.box(4.5, 1.7, .08, (0, -.1, 2.64), 0x35586a, bevel=.03, rot=RX(-.04)); m.box(4.56, .1, .17, (0, -.93, 2.66), 0xffc83a, bevel=.02)
    for x in (-1, 1): m.box(1.86, .04, 1.7, (x, .55, 1.35), glass, bevel=.01); m.box(1.86, .05, .05, (x, .55, .5), dark); m.box(1.86, .05, .05, (x, .55, 2.2), dark)
    for i in range(4): m.box(2.7, .1, .05, (-.55, .05 + i * .125, .52), 0xa9784a, bevel=.012)
    for x in (-1.7, .6): m.box(.07, .45, .5, (x, .24, .26), dark, bevel=.015)
    m.box(.16, 1.25, 2.0, (2.05, -.15, 1.25), dark, bevel=.03); m.box(.02, 1.05, 1.7, (2.14, -.15, 1.3), 0xe9edf0); m.box(.02, 1.05, 1.7, (1.96, -.15, 1.3), 0xe9edf0)
    m.rod((-2.6, -.75, 0), (-2.6, -.75, 2.9), .035, 0xaab0b5, n=8); m.box(.5, .05, .5, (-2.6, -.75, 2.75), 0x1f6fc0, bevel=.04); m.box(.3, .06, .2, (-2.6, -.77, 2.78), 0xf4f6f7, bevel=.03)
    m.lathe([(0, 0), (.19, 0), (.22, .6), (.24, .62), (.2, .62), (.18, .1), (0, .1)], (1.45, .1, 0), 0x3f6b52, n=18); return m


ALL = (ustun, qasr, ark, palax, xarsang, muzqoya, tegirmon, tegirmon_qanot, traktor, quduq, qayiq, tonka, ratrak, kolonna, tuzuyum, barja, minora, maqbara, avtobus, bekat)
if __name__ == '__main__':
    import time
    models = {}
    for f in ALL:
        if ONLY and f.__name__ not in ONLY: continue
        t = time.time(); m = f(); models[m.name] = m.bake(); print(f.__name__, round(time.time() - t, 1), 's')
    if ONLY: make.OUT = os.path.join(SHOW or '.', 'sinov.bin')
    pack(models)
    if SHOW: show(models)
