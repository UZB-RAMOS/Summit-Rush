"""Uylar va do'konlarning hajmli qismlari: vitrina, ayvon, karniz, ravoq, darcha, eshik, tom, mo'ri, darvoza va qishloq do'koni.
  blender -b --factory-startup -P art/props/houses.py -- [--korik papka] [--faqat nom,nom]
Devorning o'zi, yongan oynalar va do'kon ichi o'yinda chiziladi (world/street.ts); bu qismlar o'sha oynalarga aniq ustma-ust tushadi.
Devor yuzi y = 0, qism ko'chaga (−y) chiqadi. Oq va kulrang qismlar o'yinda bo'yaladi."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from math import acos, atan
import make
from make import *

ONLY = args[args.index('--faqat') + 1].split(',') if '--faqat' in args else None
make.OUT = os.path.join(ROOT, 'apps/game/src/assets/props/houses.bin')
RX, RY, RZ = (lambda a: Matrix.Rotation(a, 4, 'X')), (lambda a: Matrix.Rotation(a, 4, 'Y')), (lambda a: Matrix.Rotation(a, 4, 'Z'))
STONE, IRON, WOOD, BARK, BRASS = 0xe8e4da, 0x24272c, 0x7a5233, 0x4f3520, 0xc99a3f


def part(name, reach=.5, dark=.32, floor=False):
    m = Model(name, reach, floor=floor, dark=dark); m.wall = not floor; return m


def profile(m, w, at, steps, color, **k):
    """Profilli tasma (karniz, tokcha): steps — (chiqishi, balandligi) ro'yxati, yon tomondan qaralganda."""
    bm = bmesh.new(); rows = [[bm.verts.new((s * w / 2, -d, z)) for d, z in steps] for s in (-1, 1)]
    for i in range(len(steps) - 1): bm.faces.new((rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]))
    for r in rows: bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return m.add(bm, color, m=Matrix.Translation(at), angle=40, **k)


# ——— Shahar
def deraza():
    """Shahar derazasining tosh hoshiyasi. Ochiq joyi 1,6 × 1,6 m, pastki cheti z = 0."""
    m = part('deraza', .3); W = .8
    for s in (-1, 1): m.box(.15, .12, 1.62, (s * (W + .075), -.06, .8), STONE)
    m.box(1.9, .15, .16, (0, -.075, 1.68), STONE)
    profile(m, 2.06, (0, 0, 1.76), [(0, 0), (.12, 0), (.22, .08), (.22, .13), (0, .17)], STONE)
    profile(m, 2.1, (0, 0, -.15), [(0, 0), (.14, .03), (.22, .08), (.22, .14), (0, .16)], STONE)
    m.slab([(-.12, 0), (.12, 0), (.17, .24), (-.17, .24)], .2, (0, -.2, 1.6), STONE); return m


def balkon():
    """Quyma panjarali ayvoncha, gul tuvaklari bilan. Eni 2,5 m."""
    m = part('balkon', .7); W, D = 1.25, .95
    profile(m, W * 2, (0, 0, -.16), [(0, 0), (D - .08, 0), (D, .06), (D, .16), (0, .16)], STONE)
    for s in (-1, 1):
        m.slab([(0, 0), (.72, .42), (.72, .5), (0, .5)], .12, (0, 0, 0), STONE, m=Matrix.Translation((s * .85 - .06, 0, -.66)) @ RZ(-pi / 2))
        m.rod((s * (W - .05), -D + .05, 0), (s * (W - .05), -D + .05, 1.0), .025, IRON, n=6); m.ball(.05, (s * (W - .05), -D + .05, 1.03), IRON, sub=1)
        for z in (.1, .94): m.box(.035, D - .06, .035, (s * (W - .05), -D / 2, z), IRON)
        for i in range(5): m.box(.018, .018, .84, (s * (W - .05), -.14 - i * .16, .52), IRON)
    for z, h in ((.1, .035), (.94, .05)): m.box(W * 2 - .1, .04, h, (0, -D + .05, z), IRON)
    for i in range(15):
        x = -1.05 + i * .15; m.box(.018, .018, .84, (x, -D + .05, .52), IRON)
        if i % 3 == 1: m.lathe([(.05, -.008), (.065, 0), (.05, .008)], (x + .075, -D + .05, .52), IRON, n=8, m=RX(pi / 2))
    for x, c in ((-.72, 0xc23a4c), (.5, 0xd98a2e)):
        m.box(.62, .2, .17, (x, -D + .2, .1), 0x8a5236, bevel=.02)
        for i in range(7): m.ball(.11, (x - .24 + i * .08, -D + .2 + (i % 3 - 1) * .05, .26 + (i % 2) * .05), 0x3f6a2c if i % 2 else c, sub=1, squash=(1, .9, .8))
    return m


def karniz():
    """Tom cheti: pog'onali karniz va tishchalar. Uzunligi 2 m, ketma-ket teriladi."""
    m = part('karniz', .5)
    profile(m, 2, (0, 0, 0), [(0, -.5), (.06, -.5), (.1, -.42), (.1, -.2), (.3, -.2), (.34, -.12), (.44, -.02), (.5, .04), (.5, .16), (0, .2)], STONE)
    for i in range(5): m.box(.2, .2, .17, (-.8 + i * .4, -.18, -.3), STONE)
    return m


def pilyastr():
    """Do'konlar orasidagi ustun: poydevor, tekis tana, peshtaxta qavsi. 4,3 m."""
    m = part('pilyastr', .4)
    m.box(.58, .2, .5, (0, -.1, .25), STONE, bevel=.02); m.box(.48, .14, 2.5, (0, -.07, 1.72), STONE); m.box(.28, .05, 2.0, (0, -.155, 1.72), STONE, bevel=.02)
    profile(m, .58, (0, 0, 2.95), [(0, 0), (.15, 0), (.22, .07), (.22, .14), (0, .16)], STONE)
    m.slab([(0, 0), (.13, .02), (.18, .3), (.3, .72), (.34, .95), (0, .95)], .36, (0, 0, 0), STONE, m=Matrix.Translation((-.18, 0, 3.1)) @ RZ(-pi / 2))
    profile(m, .62, (0, 0, 4.06), [(0, 0), (.36, 0), (.42, .08), (.42, .18), (0, .24)], STONE); return m


def vitrina():
    """Do'kon peshtaxtasi: oyna osti paneli, ingichka romlar, tepasida yozuv taxtasi va karniz. Eni 6 m (o'yinda do'kon eniga cho'ziladi)."""
    m = part('vitrina', .45); W = 2.66
    m.box(W * 2, .12, .3, (0, -.06, .17), 0xffffff)
    for i in range(4): m.box(1.1, .05, .17, (-1.95 + i * 1.3, -.135, .18), 0xffffff, bevel=.02)
    profile(m, W * 2, (0, 0, .32), [(0, 0), (.2, 0), (.2, .05), (0, .08)], 0xffffff)
    for x in (-W + .04, 0, W - .04): m.box(.08, .1, 2.66, (x, -.05, 1.69), 0xffffff)
    m.box(W * 2, .08, .07, (0, -.04, 2.43), 0xffffff)
    profile(m, W * 2, (0, 0, 3.0), [(0, 0), (.08, 0), (.16, .06), (.16, .12), (0, .14)], 0xffffff)
    for z in (3.17, 4.07): m.box(W * 2, .09, .05, (0, -.045, z), BRASS)
    profile(m, W * 2 + .2, (0, 0, 4.1), [(0, 0), (.14, 0), (.28, .1), (.34, .14), (.34, .22), (0, .28)], 0xffffff)
    for x in (-1.5, 0, 1.5): m.tube([(x, 0, 4.34), (x, -.3, 4.5), (x, -.56, 4.42), (x, -.6, 4.3)], .018, IRON, n=5); m.lathe([(.02, .1), (.05, .08), (.13, 0), (.11, 0), (.03, .07)], (x, -.6, 4.2), IRON, n=10)
    return m


def soyabon():
    """Yo'l-yo'l matoli soyabon: etagi to'lqinli, temir tirgakli. Eni 5 m; bo'yaladi."""
    m = part('soyabon', .8, .4); n, W, D, H = 20, 5, 1.45, .62; white = 0xf1ece0
    for c in (0, 1):
        bm = bmesh.new()
        for i in range(c, n, 2):
            a, b = -W / 2 + W * i / n, -W / 2 + W * (i + 1) / n; mid = (a + b) / 2
            rows = [(0, 0), (.34, -.1), (.72, -.25), (1, -.44)]
            for (d0, z0), (d1, z1) in zip(rows, rows[1:]): bm.faces.new([bm.verts.new(p) for p in ((a, -D * d0, z0 * H / .44), (a, -D * d1, z1 * H / .44), (b, -D * d1, z1 * H / .44), (b, -D * d0, z0 * H / .44))])
            edge = [(a, -.62), (a, -.8), ((a * 3 + b) / 4, -.87), (mid, -.89), ((a + b * 3) / 4, -.87), (b, -.8), (b, -.62)]
            bm.faces.new([bm.verts.new((x, -D, z)) for x, z in edge])
        g = bmesh.ops.duplicate(bm, geom=bm.faces[:]); back = [f for f in g['geom'] if isinstance(f, bmesh.types.BMFace)]
        bmesh.ops.reverse_faces(bm, faces=back); bmesh.ops.translate(bm, vec=(0, .012, -.012), verts=[v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)])
        m.add(bm, 0xffffff if c else white, angle=60)
    for s in (-1, 1): m.rod((s * 2.44, 0, -.66), (s * 2.44, -D + .03, -.6), .02, IRON, n=5); m.rod((s * 2.44, -.02, -.02), (s * 2.44, -D + .03, -.6), .02, IRON, n=5)
    m.box(W, .09, .09, (0, -.045, .02), IRON); return m


def narvon():
    """Yong'in narvoni, bir qavatlik: panjarali maydoncha va zina. 3,25 m; qavatma-qavat teriladi."""
    m = part('narvon', .6); L, D, H = 1.75, 1.05, 3.25; C = 0x3a2f2c
    for y in (-.06, -D): m.box(L * 2, .06, .09, (0, y, -.05), C)
    for i in range(18): m.box(.05, D, .03, (-L + .1 + i * .2, -D / 2, -.01), C) if not 2 < i < 9 else m.box(.05, .34, .03, (-L + .1 + i * .2, -.2, -.01), C)
    for s in (-1, 1):
        m.rod((s * (L - .1), 0, -.75), (s * (L - .1), -D, -.08), .025, C, n=5)
        for y in (-.08, -D): m.rod((s * L, y, 0), (s * L, y, 1.02), .022, C, n=5)
        for z in (.52, 1.0): m.box(.03, D, .03, (s * L, -D / 2, z), C)
    for z in (.52, 1.0): m.box(L * 2, .03, .03, (0, -D, z), C)
    for i in range(13): m.box(.016, .016, 1.0, (-1.5 + i * .25, -D, .5), C)
    for y in (-.45, -.95): m.rod((-1.15, y, 0), (1.2, y, H - .05), .035, C, n=4)
    for i in range(12): m.box(.2, .5, .025, (-1.15 + 2.35 * (i + .5) / 12, -.7, (H - .05) * (i + .5) / 12), C)
    m.rod((-1.15, -.95, .85), (1.2, -.95, H + .75), .018, C, n=4); return m


def kafe():
    """Ko'cha qahvaxonasi: soyabon, dumaloq stol, ikki stul. Soyaboni bo'yaladi."""
    m = part('kafe', .8, floor=True)
    m.lathe([(0, 0), (.27, 0), (.27, .05), (.05, .08), (.035, .7), (0, .7)], (0, 0, 0), IRON, n=14); m.lathe([(0, .7), (.42, .7), (.44, .72), (.42, .75), (0, .75)], (0, 0, 0), 0xb98a58, n=22)
    m.rod((0, 0, .7), (0, 0, 2.5), .022, 0xd8d4c8, n=7)
    for c in (0, 1):
        bm = bmesh.new()
        for i in range(c, 8, 2):
            a, b = 2 * pi * i / 8, 2 * pi * (i + 1) / 8; rows = [(.02, 2.6), (.62, 2.47), (1.16, 2.22), (1.17, 2.06)]
            for (r0, z0), (r1, z1) in zip(rows, rows[1:]):
                for lift, rev in ((0, False), (-.012, True)):
                    q = [(r0 * cos(a), r0 * sin(a), z0 + lift), (r1 * cos(a), r1 * sin(a), z1 + lift), (r1 * cos(b), r1 * sin(b), z1 + lift), (r0 * cos(b), r0 * sin(b), z0 + lift)]
                    bm.faces.new([bm.verts.new(p) for p in (q[::-1] if rev else q)])
        m.add(bm, 0xffffff if c else 0xf1ece0, angle=20)
    for s in (-1, 1):
        x = s * .82
        m.box(.42, .42, .045, (x, 0, .46), 0xa8744a, bevel=.015)
        for a in (-.17, .17):
            for b in (-.17, .17): m.rod((x + a, b, 0), (x + a * .9, b * .9, .45), .014, IRON, n=5)
            m.rod((x + s * .18, a, .46), (x + s * .25, a, .92), .014, IRON, n=5)
        for z in (.66, .78, .9): m.box(.025, .4, .07, (x + s * (.18 + (z - .46) * .15), 0, z), 0xa8744a, bevel=.008)
    for x, y in ((-.14, .12), (.15, -.1)): m.lathe([(0, 0), (.035, 0), (.045, .09), (.037, .09), (.03, .01)], (x, y, .75), 0xf4f1ea, n=10); m.lathe([(0, 0), (.08, .01), (.08, .02), (0, .01)], (x, y, .75), 0xf4f1ea, n=12)
    return m


# ——— Eski shahar
def ravoq():
    """Uchli ravoq hoshiyasi: g'isht pog'onalar va koshin belbog'. Yarim eni 1,5 m, o'qi ravoq boshlanadigan balandlikda."""
    m = part('ravoq', .5, .3); aw, R = 1.5, 2.25
    def curve(off, n=9): return [((R + off) * cos(a) - (R - aw), (R + off) * sin(a)) for a in [(i / n) * math_end(off) for i in range(n + 1)]]
    def math_end(off): return acos((R - aw) / (R + off))
    def ring(o0, o1, d, color, n=9):
        a, b = curve(o0, n), curve(o1, n); bm = bmesh.new()
        for s in (1, -1):
            for i in range(n):
                q = [(s * a[i][0], a[i][1]), (s * b[i][0], b[i][1]), (s * b[i + 1][0], b[i + 1][1]), (s * a[i + 1][0], a[i + 1][1])]
                f = [bm.verts.new((x, -d, z)) for x, z in q]; g = [bm.verts.new((x, 0, z)) for x, z in q]
                bm.faces.new(f if s > 0 else f[::-1]); bm.faces.new((f[1], g[1], g[2], f[2]) if s > 0 else (f[2], g[2], g[1], f[1])); bm.faces.new((f[3], g[3], g[0], f[0]) if s > 0 else (f[0], g[0], g[3], f[3]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); m.add(bm, color, angle=40)
    ring(0, .1, .22, 0xd9b27c); ring(.1, .21, .15, TEAL); ring(.21, .33, .1, 0xcaa06a)
    pts = curve(.155)
    for s in (-1, 1):
        for i in range(9): x, z = (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2; m.star(.065, (s * x, -.17, z), CREAM, n=4, inner=.5, depth=.03)
    m.star(.2, (0, -.27, 2.3), GOLD, depth=.06); return m


def ustuncha():
    """O'yma yog'och ustun va tosh tagligi, 1,75 m: ravoqlar orasida turadi."""
    m = part('ustuncha', .4)
    m.box(.5, .42, .3, (0, -.21, .15), 0xc9b48e, bevel=.03)
    m.lathe([(.13, .3), (.2, .36), (.21, .46), (.12, .56), (.15, .66), (.145, 1.1), (.115, 1.42), (.16, 1.5), (.13, 1.55)], (0, -.21, 0), 0x8a5a32, n=14, fold=lambda a, z: 1 + (.06 * cos(a * 7) if .6 < z < 1.45 else 0))
    for s, w in ((1, .44), (1.25, .62)): m.box(w, .4, .1, (0, -.21, 1.58 if s == 1 else 1.69), 0x9c6a3c, bevel=.02)
    return m


def kungura():
    """Eski shahar tomi cheti: g'isht tishchalar, koshin tasma va kungura. Uzunligi 1,8 m."""
    m = part('kungura', .5); C = 0xffffff
    profile(m, 1.8, (0, 0, 0), [(0, -.62), (.08, -.62), (.08, -.4), (.2, -.34), (.2, -.14), (.28, -.1), (.32, 0), (0, .04)], C)
    for i in range(6): m.box(.14, .1, .14, (-.75 + i * .3, -.13, -.47), C)
    m.box(1.8, .03, .14, (0, -.205, -.24), TEAL)
    for s in (-.45, .45): m.slab([(-.32, 0), (.32, 0), (.32, .36), (.2, .36), (.2, .5), (.09, .5), (0, .66), (-.09, .5), (-.2, .5), (-.2, .36), (-.32, .36)], .26, (s, -.02, .02), C)
    return m


def shinak():
    """Yog'och panjarali chiqma ayvon (ikkinchi qavat darchasi oldida). Eni 1,7 m."""
    m = part('shinak', .5); D, W = .62, .85; C, E = 0x8a5a32, 0x6a4224
    m.box(W * 2, D, .12, (0, -D / 2, -.06), E, bevel=.02)
    for s in (-1, 1): m.slab([(0, 0), (.5, .4), (.5, .5), (0, .5)], .1, (0, 0, 0), E, m=Matrix.Translation((s * .62 - .05, 0, -.62)) @ RZ(-pi / 2)); m.box(.09, .09, 2.0, (s * (W - .045), -D + .045, 1.0), C)
    for z in (.03, .8, 1.98): m.box(W * 2, .09, .08, (0, -D + .045, z), C); [m.box(.07, D, .07, (s * (W - .045), -D / 2, z), C) for s in (-1, 1)]
    m.box(W * 2 - .1, .03, .7, (0, -D + .05, .42), E)
    for i in range(5): m.star(.12, (-.62 + i * .31, -D + .01, .42), 0xb98250, n=8, depth=.03)
    for i in range(-6, 7):
        for s in (-1, 1):
            x0, x1 = i * .24 - .55, i * .24 + .55
            if s < 0: x0, x1 = x1, x0
            a, b = Vector((x0, 0, .86)), Vector((x1, 0, 1.94)); lo, hi = -W + .09, W - .09
            def clip(p, q): t = 0 if lo <= p.x <= hi else ((lo if p.x < lo else hi) - p.x) / (q.x - p.x); return p.lerp(q, t) if 0 <= t < 1 else None
            p, q = clip(a, b), clip(b, a)
            if p and q and (p - q).length > .1 and i % 2 == 0: m.rod((p.x, -D + .05, p.z), (q.x, -D + .05, q.z), .016, C, n=4)
    m.slab([(-W - .12, 0), (W + .12, 0), (W - .15, .3), (-W + .15, .3)], D + .12, (0, -D - .12, 2.02), 0x4f3520); return m


# ——— Qishloq va tog' uylari
def darcha():
    """Qishloq darchasi: oq rom, o'yma peshtaxta, tokcha. Ochiq joyi 1,12 × 1,2 m."""
    m = part('darcha', .3); W = .56; C = 0xf0eadb
    for s in (-1, 1): m.box(.11, .1, 1.22, (s * (W + .055), -.05, .6), C)
    m.box(1.36, .12, .13, (0, -.06, 1.26), C)
    m.slab([(-.74, 0), (.74, 0), (.66, .09), (.36, .13), (.16, .25), (0, .29), (-.16, .25), (-.36, .13), (-.66, .09)], .14, (0, -.14, 1.32), C)
    m.star(.075, (0, -.165, 1.45), 0xc9762e, n=6, inner=.6, depth=.03); profile(m, 1.42, (0, 0, -.12), [(0, 0), (.1, .02), (.2, .06), (.2, .12), (0, .14)], C); return m


def qopqoq():
    """Darcha qanotlari: ochiq turgan ikki tavaqa, panjarali. Bo'yaladi."""
    m = part('qopqoq', .2)
    for s in (-1, 1):
        x = s * .9
        for e in (-.2, .2): m.box(.07, .06, 1.24, (x + e, -.06, .6), 0xffffff)
        for z in (.02, .6, 1.18): m.box(.4, .06, .08, (x, -.06, z), 0xffffff)
        for i in range(10): m.box(.34, .045, .065, (x, -.05, .115 + i * .047 + (.58 if i > 4 else 0) + (i % 5) * .045), 0xe2e2e2, rot=RX(.6))
        for z in (.2, 1.0): m.box(.1, .02, .05, (x - s * .2, -.1, z), IRON)
    return m


def gulquti():
    """Derazaosti gul qutisi."""
    m = part('gulquti', .35); W = .62
    m.box(W * 2, .26, .2, (0, -.15, 0), 0x6b4729, bevel=.02); [m.box(.05, .2, .1, (s * .45, -.1, -.14), IRON) for s in (-1, 1)]
    r = np.random.default_rng(3)
    for i in range(15): m.ball(.1, (-W + .08 + i * .08, -.15 + r.uniform(-.07, .07), .13 + r.uniform(0, .05)), 0x3f6a2c if i % 3 else 0x5a8434, sub=1, squash=(1, 1, .75))
    for i in range(20): m.ball(.045, (-W + .06 + i * .062, -.16 + r.uniform(-.11, .06), .2 + r.uniform(0, .1)), (0xd13b52, 0xf0e6d6, 0xe39a34, 0xd06a94)[i % 4], sub=1)
    for i in range(5): m.ball(.07, (-.5 + i * .25, -.3, r.uniform(-.1, .02)), 0x4c7a30, sub=1, squash=(.8, .6, 1.5))
    return m


def eshik():
    """Uy eshigi: o'yma taxtalar, rom, tepasida darcha, mis tutqich. 1,04 × 2,1 m."""
    m = part('eshik', .3); W = .52
    for s in (-1, 1): m.box(.14, .14, 2.14, (s * (W + .07), -.07, 1.07), 0xe9e1cf, bevel=.01)
    profile(m, 1.5, (0, 0, 2.12), [(0, 0), (.14, 0), (.2, .06), (.26, .14), (0, .2)], 0xe9e1cf)
    m.box(1.04, .05, 2.1, (0, -.035, 1.05), 0xffffff)
    for z, h in ((.42, .6), (1.16, .62)): [m.box(.38, .04, h, (s * .25, -.065, z), 0xd0d0d0, bevel=.02) for s in (-1, 1)]
    m.box(.84, .03, .38, (0, -.06, 1.8), 0x39505c); [m.box(.03, .05, .4, (x, -.065, 1.8), 0xffffff) for x in (-.14, .14)]
    m.ball(.035, (.42, -.1, 1.02), BRASS, sub=1); m.box(.06, .02, .2, (.42, -.065, 1.02), BRASS); m.box(1.3, .3, .06, (0, -.15, .03), 0x8d877b, bevel=.01); return m


def tiles(m, w, d, at, rot, color, rows=6, cols=10):
    """Cherepitsa qatori: har qatori pastdagisining ustiga chiqib turadi."""
    bm = bmesh.new()
    for r in range(rows):
        for c in range(cols):
            x0, x1 = -w / 2 + w * c / cols, -w / 2 + w * (c + 1) / cols; y0, y1 = -d + d * r / rows, -d + d * (r + 1) / rows + .05
            z = .05; q = [(x0 + .006, y0, z), (x1 - .006, y0, z), (x1 - .006, y1, 0), (x0 + .006, y1, 0), (x0 + .006, y0, z - .05), (x1 - .006, y0, z - .05)]
            v = [bm.verts.new(p) for p in q]; bm.faces.new((v[0], v[1], v[2], v[3])); bm.faces.new((v[4], v[5], v[1], v[0]))
    m.add(bm, color, m=Matrix.Translation(at) @ rot, angle=20)


def ayvoncha():
    """Kirish soyaboni: yo'nilgan ustunlar, o'yma kashak, cherepitsali ikki nishab tom. Tomi bo'yaladi."""
    m = part('ayvoncha', .8); W, D, H = 1.15, 1.35, 2.5; C = 0x6e4a2c
    for s in (-1, 1):
        m.lathe([(.09, 0), (.09, .5), (.055, .56), (.08, .8), (.08, 1.5), (.055, 1.7), (.09, 1.78), (.09, H)], (s * W, -D, 0), C, n=8, start=pi / 8, angle=30)
        m.box(.1, D, .12, (s * W, -D / 2, H + .04), C); m.slab([(0, 0), (.42, .42), (.42, .5), (.3, .5), (0, .18)], .07, (s * W, -D + .03, H - .5), C, m=Matrix.Diagonal((-s, 1, 1, 1)))
        a = .62; L = (W + .3) / cos(a)
        m.box(L, D + .3, .05, (s * (W + .3) / 2, -D / 2 - .1, H + .12 + (W + .3) / 2 * .71), C, rot=RY(s * a))
        tiles(m, D + .34, L + .04, (0, -D / 2 - .1, H + .16 + (W + .3) * .714), RZ(s * pi / 2) @ RX(a), 0xffffff, rows=7, cols=8)
    m.box(W * 2, .1, .12, (0, -D, H + .04), C); m.slab([(-W - .15, .1), (W + .15, .1), (0, .95)], .05, (0, -D - .1, H + .05), 0xcdb48a)
    m.star(.17, (0, -D - .16, H + .48), 0x8a5a32, n=8, depth=.03); m.box(.1, D + .36, .1, (0, -D / 2 - .1, H + 1.24), 0xd8d8d8)
    return m


def fronton():
    """Tom peshtog'i: o'yma yog'och hoshiya, uchida nayza, tirgaklar. Uy eni 10 m, tom balandligi 4,2 m; uyga qarab bir tekis kattalashadi."""
    m = part('fronton', .8); w, pk, out, y = 5, 4.2, .7, -.92; C = 0xffffff; k = pk / w
    for s in (-1, 1):
        a, b = Vector((0, 0, pk + .12)), Vector((s * (w + out), 0, -out * k + .12)); d = (b - a).normalized(); n = Vector((-d.z * s, 0, d.x * s)); n = n if n.z > 0 else -n
        m.slab([tuple((p + n * o).xz) for p, o in ((a, .1), (b, .1), (b, -.2), (a, -.2))], .07, (0, y, 0), C)
        for i in range(17):
            c = a.lerp(b, (i + .6) / 17.3) - n * .2; r = .15; m.slab([(c.x + r * cos(t) , c.z + r * sin(t)) for t in [pi * 2 * j / 8 for j in range(8)]], .045, (0, y + .0, 0), C)
        for f in (.3, .72):
            p = a.lerp(b, f); m.box(.14, .9, .16, (p.x, -.45, p.z - .3), 0xd0c8ba); m.slab([(0, 0), (.6, .5), (.6, .6), (0, .6)], .1, (0, 0, 0), 0xd0c8ba, m=Matrix.Translation((p.x - .05, 0, p.z - .98)) @ RZ(-pi / 2))
    m.box(3.1, .07, .16, (0, y, pk - 1.5), C); m.box(.14, .07, 1.7, (0, y, pk - .8), C); m.lathe([(0, -.35), (.06, -.2), (.09, 0), (.05, .1), (.07, .2), (0, .8)], (0, y - .03, pk + .12), C, n=8)
    for s in (-1, 1): m.slab([(0, 0), (.75, .62), (.62, .7), (0, .16)], .06, (0, y, pk - 1.5), C, m=Matrix.Diagonal((s, 1, 1, 1)))
    return m


def mori():
    """G'isht mo'ri: qalpog'i va sopol quvurlari bilan. 2,6 m."""
    m = Model('mori', .5, floor=False, dark=.35); r = np.random.default_rng(5); h = .13
    for i in range(16):
        for s in range(4):
            a = RZ(s * pi / 2); o = .1 * (i % 2)
            for x in (-.24 + o, .06 + o): c = r.uniform(.78, 1.12); m.box(.27, .05, h - .018, (0, 0, 0), tuple(v * c for v in lin(0x9a5a42)), rot=a @ Matrix.Translation((x + .04, -.4, i * h)))
    m.box(.78, .78, 2.1, (0, 0, .97), 0x8f8578); m.box(1.0, 1.0, .1, (0, 0, 2.06), 0xa9a294, bevel=.02); m.box(1.12, 1.12, .09, (0, 0, 2.15), 0xb9b2a4, bevel=.02)
    for s in (-1, 1): m.lathe([(.15, 0), (.13, .32), (.16, .34), (.16, .4), (.11, .4), (.11, .1), (0, .1)], (s * .23, 0, 2.2), 0xa8603e, n=12)
    return m


def tomcha():
    """Mansarda darchasi: tom yonbag'rida turadi, yuzi −y ga qaragan, orqasi tomga (40°) kirib ketadi. Tomi bo'yaladi."""
    m = Model('tomcha', .5, floor=False, dark=.35); W, H = .72, 1.25; C = 0xe6ddca; D = 2.0
    for s in (-1, 1): m.slab([(0, -.25), (D, H), (0, H)], .08, (0, 0, 0), C, m=Matrix.Translation((s * W + .04, 0, 0)) @ RZ(pi / 2))
    m.box(W * 2, .08, H + .2, (0, .04, H / 2 - .1), C); m.box(.92, .06, .86, (0, -.02, .68), 0x3a4c58); m.slab([(-W - .1, H), (W + .1, H), (0, H + .62)], .08, (0, 0, 0), C)
    for x in (-.49, 0, .49): m.box(.07, .1, .94, (x, -.03, .68), 0xf4efe2)
    for z in (.23, .68, 1.13): m.box(1.05, .1, .07, (0, -.03, z), 0xf4efe2)
    a = atan(.62 / (W + .1)); L = (W + .28) / cos(a)
    for s in (-1, 1):
        tiles(m, D + .9, L, (0, (D + .9) / 2 - .22, H + .7), RZ(s * pi / 2) @ RX(a), 0xffffff, rows=4, cols=8)
        m.box(L, .05, .14, (s * (W + .28) / 2, -.2, H + .64 - (W + .28) / 2 * .756), C, rot=RY(s * a))
    return m


def tosiq():
    """Ayvon to'sig'i: yo'nilgan ustunchalar. Uzunligi 1,5 m, balandligi 1 m."""
    m = Model('tosiq', .4, floor=True, dark=.35); C = 0x7a5233
    m.box(1.5, .1, .07, (0, 0, 1.0), 0x8f6340, bevel=.02); m.box(1.5, .07, .06, (0, 0, .14), C)
    for i in range(7): m.lathe([(.035, .16), (.035, .26), (.022, .3), (.05, .44), (.045, .56), (.022, .74), (.035, .8), (.035, .97)], (-.64 + i * .213, 0, 0), 0xa77a4e if i % 2 else 0x96693f, n=6, angle=40)
    return m


def bursa():
    """Yog'och uy burchagi: bir-biriga kesishib chiqqan g'o'lalar. Balandligi 2,8 m."""
    m = Model('bursa', .4, floor=False, dark=.3); r = np.random.default_rng(2)
    for i in range(13):
        z = .105 + i * .215; c = tuple(v * r.uniform(.85, 1.15) for v in lin(0x6a4528)); e = lin(0xb98a58)
        for d, o in (((0, -1, 0), 0), ((1, 0, 0), .1)):
            a = Vector((0, 0, z + o)); L = .42 + .08 * (i % 2); b = a + Vector(d) * L; m.rod(a - Vector(d) * .25, b, .115, c, n=9, angle=50); m.rod(b, b + Vector(d) * .012, .1, e, n=9); m.rod(b + Vector(d) * .012, b + Vector(d) * .016, .05, 0x8a5f38, n=7)
    return m


# ——— Zavod
def darvoza():
    """Sex darvozasi: temir rom, yig'ma parda barabani, sariq-qora tirgaklar, chiroqlar. Ochiq joyi 5 × 4,7 m."""
    m = part('darvoza', .7); S = 0x5d6268
    for s in (-1, 1):
        x = s * 2.72
        for y in (-.04, -.3): m.box(.36, .05, 5.1, (x, y, 2.55), S)
        m.box(.07, .28, 5.1, (x, -.17, 2.55), S)
        for i in range(6): m.box(.4, .34, .05, (x, -.17, .5 + i * .85), 0x494e54)
        for i in range(6): m.lathe([(.17, 0), (.17, .2)], (s * 2.95, -.85, i * .2), 0xe0a81c if i % 2 == 0 else 0x1c1d20, n=12)
        m.lathe([(.17, 1.2), (.1, 1.28), (0, 1.3)], (s * 2.95, -.85, 0), 0xe0a81c, n=12)
        m.tube([(s * 2.1, 0, 5.75), (s * 2.1, -.7, 5.95), (s * 2.1, -1.0, 5.8)], .04, IRON, n=6); m.lathe([(.05, .2), (.1, .16), (.3, 0), (.26, 0), (.08, .13)], (s * 2.1, -1.0, 5.56), 0x2f5d50, n=14)
    m.rod((-2.6, -.36, 5.05), (2.6, -.36, 5.05), .34, 0x7d8288, n=16); [m.box(.08, .8, .8, (s * 2.66, -.38, 5.05), S, bevel=.03) for s in (-1, 1)]
    for i in range(3): m.box(5.0, .05, .19, (0, -.1, 4.62 - i * .2), 0x8a8f94, bevel=.02)
    profile(m, 6.2, (0, 0, 5.5), [(0, 0), (.95, -.16), (1.0, -.1), (.95, -.06), (0, .1)], 0x8b3a24); [m.rod((x, 0, 4.95 if abs(x) > 2.8 else 5.3), (x, -.85, 5.36), .03, S, n=5) for x in (-2.95, 2.95)]
    return m


def mori_t():
    """Zavod mo'risi: halqali, narvonli. Balandligi 6 m, diametri 1,3 m."""
    m = Model('mori_t', .7, floor=False, dark=.35); C = 0x6a625a
    m.lathe([(.66, 0), (.62, 5.5), (.72, 5.6), (.72, 5.95), (.56, 6), (.52, 5.2), (0, 5.2)], (0, 0, 0), C, n=20)
    for z in (.1, 1.3, 2.5, 3.7, 4.9): m.lathe([(.64, z), (.7, z), (.7, z + .1), (.64, z + .1)], (0, 0, 0), 0x3f3b38, n=20)
    for z, c in ((5.02, 0xb5301f), (5.28, 0xe3ddd0)): m.lathe([(.635, z), (.65, z + .01), (.65, z + .22), (.63, z + .24)], (0, 0, 0), c, n=20)
    for s in (-1, 1): m.rod((s * .2, -.82, 0), (s * .2, -.8, 5.9), .022, IRON, n=5)
    for i in range(19): m.rod((-.2, -.81, .2 + i * .3), (.2, -.81, .2 + i * .3), .014, IRON, n=4)
    for z in (1.5, 3.2, 4.9): m.lathe([(.48, 0), (.5, .03), (.48, .06)], (0, -.72, z), IRON, n=12, turn=pi * 1.3, start=-pi * 1.15)
    return m


def quvurlar():
    """Sex devoridagi quvurlar: uch xil yo'g'on, ventil g'ildiragi, manometr. 1,6 × 5,6 m."""
    m = part('quvurlar', .5)
    for x, r, c in ((-.5, .17, 0x8f958f), (0, .1, 0xa8441f), (.36, .075, 0xc7a52c)):
        m.tube([(x, -.3, -.5), (x, -.3, 4.6), (x, -.28, 5.0), (x, -.1, 5.3), (x, .1, 5.35)], r, c, n=10)
        for z in (.5, 2.3, 4.2): m.lathe([(r, 0), (r + .06, 0), (r + .06, .07), (r, .07)], (x, -.3, z), c, n=12); m.box(.1, .3, .07, (x, -.13, z + .3), IRON)
    m.lathe([(.16, -.02), (.2, 0), (.16, .02), (.13, 0), (.16, -.02)], (0, -.55, 1.45), 0xc23a24, n=14, m=RX(pi / 2)); m.rod((0, -.3, 1.45), (0, -.55, 1.45), .025, IRON, n=6); [m.box(.3, .02, .02, (0, -.55, 1.45), 0xc23a24, rot=RY(a)) for a in (0, pi / 2)]
    m.rod((.36, -.37, 1.9), (.36, -.44, 1.9), .12, 0xe8e6df, n=14); m.box(.8, .24, 1.0, (1.1, -.12, 1.5), 0x6c7a74, bevel=.03); m.box(.16, .02, .24, (1.1, -.25, 1.6), 0xe0a81c)
    return m


# ——— Qishloq do'koni
def dokon():
    """Yo'l bo'yi do'koni: taxta devor, cherepitsa tom, peshtaxta, mevali yashiklar, qoplar, sut bidonlari, tokchalarda mollar. 6 × 5 m."""
    m = Model('dokon', 1.1, floor=True, dark=.3); W, D, H = 3, 4, 3; r = np.random.default_rng(8); P = 0xb9824c
    m.box(W * 2 + .5, D + 1.6, .24, (0, -.5 + D / 2 - .3, .12), 0x8d877b, bevel=.03)
    for s in (-1, 1):
        for i in range(12): c = r.uniform(.82, 1.1); m.box(.07, D / 12 - .012, H, (s * W, D * (i + .5) / 12, H / 2 + .2), tuple(v * c for v in lin(P)))
    m.box(W * 2, .08, H, (0, D, H / 2 + .2), 0xe0c090); m.box(W * 2, D, .06, (0, D / 2, .27), 0x9a6a3e)
    for x in (-W, W): m.box(.2, .2, H + .1, (x, 0, H / 2 + .25), BARK, bevel=.02)
    for x in (-W - .1, W + .1): m.lathe([(.09, .24), (.09, .8), (.06, .86), (.085, 1.1), (.085, 2.2), (.06, 2.4), (.09, 2.5), (.09, 2.95)], (x, -1.2, 0), BARK, n=8)
    m.box(W * 2 + .4, .16, .18, (0, -1.2, 3.0), BARK); m.box(W * 2 + .1, .1, .75, (0, -.04, 2.92), 0x2f5d50, bevel=.02); [m.box(W * 2 + .1, .05, .06, (0, -.11, z), BRASS) for z in (2.58, 3.26)]
    # Tom: cherepitsa old va orqa nishabda, uchburchak peshtoqlari yonda.
    a = .5; F, B = 1.75, 2.9
    for s, L in ((1, F + D / 2 - .1), (-1, B)):
        d = L / cos(a); tiles(m, W * 2 + .9, d, (0, D / 2 - .1, 3.25 + 1.98), (Matrix() if s > 0 else RZ(pi)) @ RX(a), 0xa4492c, rows=11, cols=20)
        m.box(W * 2 + .8, d, .07, (0, D / 2 - .1 - s * L / 2, 3.2 + 1.98 - L / 2 * .5463), BARK, rot=RX(s * a))
    for s in (-1, 1): m.slab([(0, 0), (D, 0), (D / 2 + .1, 1.16), (D / 2 - .1, 1.16)], .07, (0, 0, 0), 0xcfa368, m=Matrix.Translation((s * W + .035, 0, H + .2)) @ RZ(pi / 2))
    m.rod((-W - .45, D / 2 - .1, 5.26), (W + .45, D / 2 - .1, 5.26), .09, 0x8a3c26, n=8)
    # Ichi: tokchalar, mollar, peshtaxta, tarozi.
    for z in (.95, 1.55, 2.15, 2.7):
        m.box(W * 2 - .2, .42, .05, (0, D - .3, z), 0x8a5a32)
        for i in range(19):
            x = -2.7 + i * .3; h = r.uniform(.18, .4); c = (0xc9402e, 0xe3b23c, 0x3a7d5a, 0x3f6fa8, 0xf0e6d2, 0xd06a3a)[int(r.integers(6))]
            if r.random() < .5: m.lathe([(0, 0), (.09, 0), (.09, h * .7), (.05, h * .85), (.05, h), (0, h)], (x, D - .34, z + .025), c, n=8)
            else: m.box(.2, .22, h, (x, D - .34, z + .025 + h / 2), c)
    m.box(3.1, .7, .95, (-1.2, .9, .75), 0x8a5a32, bevel=.02); m.box(3.3, .85, .07, (-1.2, .9, 1.25), 0xc99a62, bevel=.02); [m.box(.68, .03, .62, (-2.3 + i * .74, .54, .76), 0xa9744a, bevel=.02) for i in range(4)]
    m.box(.34, .3, .1, (-.5, .9, 1.34), 0xd9dcdd, bevel=.02); m.lathe([(0, .0), (.2, .03), (.22, .06), (0, .04)], (-.5, .9, 1.4), 0xb9bec2, n=14); m.box(.26, .05, .22, (-.5, 1.08, 1.5), 0x2f5d8a, bevel=.02)
    for x in (-1.9, -1.55): m.lathe([(0, 0), (.1, 0), (.13, .12), (.1, .3), (.05, .36), (0, .37)], (x, .9, 1.28), 0xd9a441 if x < -1.7 else 0xe9ded0, n=12)
    # Tashqarida: qiya turgan mevali yashiklar.
    FRUIT = (0xd1342a, 0xe88a1e, 0xe6c22e, 0x6fa03a, 0x7a2f5a, 0xe0603a)
    for i in range(6):
        x, y, z, t = .35 + (i % 3) * .92, -.45 - (i // 3) * .52, .98 - (i // 3) * .34, RX(.35)
        M = Matrix.Translation((x, y, z)) @ t
        for w, d, h, p in ((.84, .5, .03, (0, 0, 0)), (.84, .03, .18, (0, -.25, .08)), (.84, .03, .18, (0, .25, .08)), (.03, .5, .18, (-.42, 0, .08)), (.03, .5, .18, (.42, 0, .08))): m.box(w, d, h, (0, 0, 0), 0xc08a50, rot=M @ Matrix.Translation(p))
        for a_ in range(7):
            for b_ in range(4): c = tuple(v * r.uniform(.8, 1.15) for v in lin(FRUIT[i])); m.ball(.066, tuple(M @ Vector((-.35 + a_ * .117, -.18 + b_ * .12, .09 + r.uniform(0, .04)))), c, sub=1)
        m.box(.2, .015, .13, tuple(M @ Vector((0, -.27, .2))), 0x23302a)
    for x in (.0, 2.7): m.box(.07, 1.0, .07, (x, -.7, .8), BARK, rot=RX(.58)); [m.box(.07, .07, h, (x, y, .24 + h / 2), BARK) for y, h in ((-.3, .75), (-1.05, .32))]
    for x, y, c in ((-2.5, -.45, 0xd9c49a), (-1.95, -.5, 0xcdb284)):
        m.lathe([(0, .24), (.24, .24), (.29, .42), (.27, .72), (.24, .82), (.27, .86), (.21, .84), (0, .8)], (x, y, 0), c, n=14, fold=lambda a, z: 1 + .03 * sin(a * 5 + z * 9)); m.lathe([(.21, .82), (.12, .9), (0, .93)], (x, y, 0), 0x8a5a2a if x < -2 else 0xe6d9b8, n=12)
    for x in (-1.35, -1.0): m.lathe([(0, .24), (.14, .24), (.15, .62), (.08, .72), (.08, .8), (.11, .82), (.11, .87), (0, .88)], (x, -.45, 0), 0xc3c8cb, n=14)
    m.box(.62, .05, .85, (-2.55, -1.45, .68), 0x23302a, bevel=.02, rot=RX(-.18)); m.box(.7, .04, .07, (-2.55, -1.53, 1.1), 0xa9744a, rot=RX(-.18)); [m.box(w, .02, .035, (-2.55, -1.49 + .01 * i, .86 - i * .14), 0xeae6da, rot=RX(-.18)) for i, w in enumerate((.42, .34, .4))]
    for x in (-1.6, 1.6): m.rod((x, -.6, 3.25), (x, -.6, 2.75), .01, IRON, n=4); m.lathe([(.03, .14), (.16, 0), (.14, 0), (.02, .12)], (x, -.6, 2.62), 0x2f5d50, n=12)
    return m


ALL = (deraza, balkon, karniz, pilyastr, vitrina, soyabon, narvon, kafe, ravoq, ustuncha, kungura, shinak, darcha, qopqoq, gulquti, eshik, ayvoncha, fronton, mori, tomcha, tosiq, bursa, darvoza, mori_t, quvurlar, dokon)
if __name__ == '__main__':
    import time
    models = {}
    for f in ALL:
        if ONLY and f.__name__ not in ONLY: continue
        t = time.time(); m = f(); models[m.name] = m.bake()
    if ONLY: make.OUT = os.path.join(SHOW or '.', 'sinov.bin')
    pack(models)
    for n, parts in models.items(): P = np.concatenate([p[0] for p in parts.values()]); d = P.max(0) - P.min(0); print(f'{n}: [{d[0]:.2f}, {d[2]:.2f}],', end=' ')
    if SHOW: show(models)
