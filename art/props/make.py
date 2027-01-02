"""Yo'l bo'yi va garajdagi hajmli narsalar: Blender'da yasaladi, soyasi uchlarga pishiriladi va bitta faylga yoziladi.
  blender -b --factory-startup -P art/props/make.py -- [--korik papka]
O'qlar Blender'niki: x — o'ngga, y — orqaga, z — tepaga. Old tomoni −y. O'yinda (x, z, −y)."""
import bpy, bmesh, sys, os, json, zlib, struct
import numpy as np
from math import sin, cos, pi, sqrt, radians
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'apps/game/src/assets/props/props.bin')
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SHOW = args[args.index('--korik') + 1] if '--korik' in args else None

lin = lambda c: tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in ((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255))
import functools; print = functools.partial(print, flush=True)
rng = np.random.default_rng(7)


class Model:
    """Bo'laklar ro'yxati: har biri (bmesh, rang, pardoz, silliqlik burchagi)."""
    def __init__(self, name, reach, cut=99, floor=True, dark=0.34):
        self.name, self.reach, self.cut, self.floor, self.dark, self.parts = name, reach, cut, floor, dark, []

    def add(self, bm, color, finish='mat', m=None, angle=35, bevel=0, seg=2, ao=1.0, cut=None):
        if m is not None: bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
        if bevel:
            edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > radians(30)]
            bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=seg, profile=0.6, affect='EDGES', clamp_overlap=True)
        cut = cut or self.cut
        if cut < 90:
            for _ in range(6):
                long = [e for e in bm.edges if e.calc_length() > cut]
                if not long: break
                bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
                long = [e for e in bm.edges if e.is_valid and e.calc_length() > cut]
                bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
        self.parts.append((bm, color if isinstance(color, tuple) or callable(color) else lin(color), finish, angle, ao))
        return bm

    # ——— Oddiy shakllar
    def box(self, w, d, h, at, color, bevel=0.0, rot=None, **k):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        m = Matrix.Translation(at) @ (rot or Matrix()) @ Matrix.Diagonal((w, d, h, 1))
        bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
        return self.add(bm, color, bevel=bevel, **k)

    def rod(self, a, b, r, color, r2=None, n=12, **k):
        a, b = Vector(a), Vector(b); d = b - a
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
        return self.add(bm, color, m=Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), **k)

    def ball(self, r, at, color, sub=2, squash=(1, 1, 1), rot=None, **k):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        k.setdefault('angle', 80)
        return self.add(bm, color, m=Matrix.Translation(at) @ (rot or Matrix()) @ Matrix.Diagonal((*squash, 1)), **k)

    def lathe(self, profile, at, color, n=20, turn=2 * pi, start=0.0, m=None, fold=None, **k):
        """profile: (radius, balandlik). fold(a, z) — radiusga ko'paytma: burma va taxlam."""
        bm = bmesh.new(); full = turn > 6.28; rows = []
        for r, z in profile:
            rows.append([bm.verts.new((r * (fold(start + turn * i / n, z) if fold else 1) * cos(start + turn * i / n), r * (fold(start + turn * i / n, z) if fold else 1) * sin(start + turn * i / n), z)) for i in range(n if full else n + 1)])
        for a, b in zip(rows, rows[1:]):
            for i in range(n):
                j = (i + 1) % len(a) if full else i + 1
                bm.faces.new((a[i], a[j], b[j], b[i]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        k.setdefault('angle', 50)
        return self.add(bm, color, m=Matrix.Translation(at) @ (m or Matrix()), **k)

    def tube(self, points, r, color, n=8, cap=True, **k):
        """Nuqtalar bo'ylab quvur; r — son yoki har nuqtaga alohida."""
        P = [Vector(p) for p in points]; R = r if hasattr(r, '__len__') else [r] * len(P)
        bm = bmesh.new(); rows = []; side = None
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            side = (side - t * side.dot(t)).normalized() if side else t.orthogonal().normalized()
            up = t.cross(side)
            rows.append([bm.verts.new(p + (side * cos(2 * pi * j / n) + up * sin(2 * pi * j / n)) * R[i]) for j in range(n)])
        for a, b in zip(rows, rows[1:]):
            for j in range(n): bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
        if cap: bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
        k.setdefault('angle', 60)
        return self.add(bm, color, **k)

    def slab(self, outline, depth, at, color, bevel=0.0, m=None, **k):
        """Yassi shakl (x, z) old tomonga — −y ga — qalinlashadi."""
        bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, 0, z)) for x, z in outline])
        bm.normal_update()
        if f.normal.y > 0: f.normal_flip()
        g = bmesh.ops.extrude_face_region(bm, geom=[f])
        bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self.add(bm, color, m=Matrix.Translation(at) @ (m or Matrix()), bevel=bevel, **k)

    def star(self, r, at, color, n=8, inner=0.62, depth=0.05, m=None, **k):
        return self.slab([(cos(pi * i / n + pi / 2) * r * (inner if i % 2 else 1), sin(pi * i / n + pi / 2) * r * (inner if i % 2 else 1)) for i in range(n * 2)], depth, at, color, m=m, **k)

    # ——— Pishirish va yozish
    def bake(self):
        V, N, C, F, trees = {}, {}, {}, {}, []
        tv, tt = [], []
        meshes = []
        for bm, color, finish, angle, ao in self.parts:
            bmesh.ops.triangulate(bm, faces=bm.faces)
            me = bpy.data.meshes.new(self.name); bm.to_mesh(me); bm.free()
            me.shade_smooth(); me.set_sharp_from_angle(angle=radians(angle))
            co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
            vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi)
            no = np.array([c.vector[:] for c in me.corner_normals])
            base = len(tv); tv += co.tolist(); tt += (vi.reshape(-1, 3) + base).tolist()
            meshes.append((co[vi], no, color, finish, ao)); bpy.data.meshes.remove(me)
        if self.floor:
            b = len(tv); s = 60; tv += [[-s, -s, 0], [s, -s, 0], [s, s, 0], [-s, s, 0]]; tt += [[b, b + 1, b + 2], [b, b + 2, b + 3]]
        if getattr(self, 'wall', False):   # devorga yopishadigan qism: orqasida devor bor deb hisoblanadi
            b = len(tv); s = 60; tv += [[-s, 0, -s], [s, 0, -s], [s, 0, s], [-s, 0, s]]; tt += [[b, b + 1, b + 2], [b, b + 2, b + 3]]
        tree = BVHTree.FromPolygons(tv, tt, epsilon=0)
        n = 40; g = (1 + sqrt(5)) / 2
        rays = [Vector((sqrt((i + .5) / n) * cos(2 * pi * i / g), sqrt((i + .5) / n) * sin(2 * pi * i / g), sqrt(1 - (i + .5) / n))) for i in range(n)]
        out = {}
        for P, No, color, finish, power in meshes:
            key = np.round(np.concatenate([P, No], 1), 3); uniq, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
            shade = np.empty(len(first))
            for q, i in enumerate(first):
                nn = Vector(No[i]).normalized(); m = nn.to_track_quat('Z', 'Y').to_matrix(); o = Vector(P[i]) + nn * self.reach * 0.012; open_ = 0
                for r in rays:
                    hit = tree.ray_cast(o, m @ r, self.reach)
                    open_ += 1 if hit[0] is None else (hit[3] / self.reach) ** 0.8
                shade[q] = self.dark + (1 - self.dark) * (open_ / n) ** 1.15
            shade = 1 - (1 - shade) * power
            if callable(color): col = np.array([color(*p) for p in P[first]]) * shade[:, None]; color = (1,)   # rangi joyiga qarab
            else: col = np.array(color)[None] * (shade[:, None] if color[0] >= 0 else 1)
            if color[0] < 0: col = np.stack([np.full(len(first), -color[0]), shade, np.zeros(len(first))], 1)   # belgi: rangi o'yinda beriladi
            o = out.setdefault(finish, [[], [], [], [], 0])
            o[0].append(P[first]); o[1].append(No[first]); o[2].append(col); t = inv.reshape(-1, 3); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; t = np.unique(t, axis=0); o[3].append(t + o[4]); o[4] += len(first)
        return {f: [np.concatenate(a) for a in v[:4]] for f, v in out.items()}


TEAL, BLUE, CREAM, GOLD, CLAY = 0x1fa3a6, 0x17489a, 0xf0e2bf, 0xd9a441, 0xc79a63


def peshtoq():
    """Madrasa peshtog'i: chuqur ravoq, muqarnas gumbaz, koshin yulduzlar, o'yma eshik. 17 × 19 metr."""
    m = Model('peshtoq', 2.6, cut=1.7, dark=0.3)
    half, spring, top, W, H = 4.4, 7.6, 13.2, 8.5, 19.0
    prof = lambda t: (half * cos(t * pi / 2) ** 0.86, spring + (top - spring) * sin(t * pi / 2) ** 0.94)   # uchli ravoq
    arch = [(half, -2.6), (half, 0.0), (half, spring * .5)] + [prof(i / 14) for i in range(15)]
    curve = arch + [(-x, z) for x, z in arch[::-1][1:]]
    # Old devor: ravoqdan tashqi to'rtburchakka tortilgan tasma, ichkariga 5,6 m.
    bm = bmesh.new(); front, back = [], []
    def rim(x, z):
        if z <= spring: return (W if x > 0 else -W, z)
        a = (z - spring) / (top - spring); k = min(1, a * 1.9)
        return ((W if x > 0 else -W) if k < 1 else (W * (abs(x) / prof(.36)[0]) if abs(x) < prof(.36)[0] else W) * (1 if x > 0 else -1), spring + (H - spring) * k)
    inner = [bm.verts.new((x, 0, z)) for x, z in curve]; outer = [bm.verts.new((rim(x, z)[0] if abs(x) > 1e-6 else 0, 0, rim(x, z)[1])) for x, z in curve]
    faces = [bm.faces.new((inner[i], inner[i + 1], outer[i + 1], outer[i])) for i in range(len(curve) - 1)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if faces[2].normal.y > 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    m.add(bm, CLAY, cut=.75)
    for s in (-1, 1): m.box(0.3, 7.9, H + 2.6, (s * (W - .15), 3.98, H / 2 - 1.3), 0xb98c58)
    m.box(W * 2, 7.9, 0.3, (0, 3.98, H - .15), 0xb98c58)
    # Ravoq ichi: yarim aylana tokcha va uchli yarim gumbaz.
    deep = 4.6
    def niche(rows, color):
        b = bmesh.new(); g = [[b.verts.new((x * cos(a), deep * (x / half) * sin(a), z)) for a in [pi * i / 26 for i in range(27)]] for x, z in rows]
        for p, q in zip(g, g[1:]):
            for i in range(26): b.faces.new((p[i], q[i], q[i + 1], p[i + 1]))
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4); bmesh.ops.recalc_face_normals(b, faces=b.faces)
        f = b.faces[0] if hasattr(b.faces, 'ensure_lookup_table') and not b.faces.ensure_lookup_table() else None
        c = f.calc_center_median()
        if f.normal.dot(Vector((0, .5, c.z)) - c) < 0: bmesh.ops.reverse_faces(b, faces=b.faces)
        m.add(b, color, angle=60)
    niche([(half, -2.6), (half, 1.6)], BLUE); niche([(half - .001, 1.6), (half - .001, spring)], 0xdcb27a)
    niche([prof(i / 12) for i in range(12)] + [(0.02, top)], 0x1c6f9c)
    on = lambda a, x, z, lift=0.0: (Vector(((x - lift) * cos(a), (x - lift) * deep / half * sin(a), z)), Matrix.Rotation(a - pi / 2, 4, 'Z'))
    # Etakdagi koshin va yozuv tasmasi.
    for i in range(21):
        a = pi * (i + .5) / 21; p, r = on(a, half, .85, .03); m.star(.3, p, CREAM if i % 2 else TEAL, m=r, depth=.05)
        p, r = on(a, half, spring - .55, .03); m.star(.3, p, GOLD if i % 2 else CREAM, m=r, depth=.05)
    for z, h, c in ((1.62, .16, GOLD), (spring - 1.0, .12, CREAM), (spring - .1, .22, TEAL)):
        m.lathe([(half - .1, z), (half - .13, z + h), (half + .01, z + h), (half + .01, z), (half - .1, z)], (0, 0, 0), c, n=30, turn=pi, m=Matrix.Diagonal((1, deep / half, 1, 1)))
    # Muqarnas: qavat-qavat osilgan katakchalar.
    for t in range(8):
        x, z = prof(.06 + t * .112); n = max(5, round(17 - t * 1.6)); size = pi * x / n * .62
        for i in range(n + (t % 2)):
            a = pi * (i + (.5 if t % 2 == 0 else 0)) / n
            if a < .05 or a > pi - .05: continue
            p, r = on(a, x, z, size * .42)
            c = (CREAM, TEAL, 0xf7efd8, 0x2f7fc4)[(t + i % 2 * 2) % 4]
            m.lathe([(0.0, -size * 1.5), (size * .34, -size * .75), (size * .95, 0), (size * .95, size * .3), (size * .5, size * .55)], p, c, n=6, start=pi / 6, m=r, angle=25)
    # Eshik: o'yma tavaqalar, mis gulmixlar.
    d = deep - .55
    door = [(1.45, 0), (1.45, 2.9)] + [(1.45 * cos(i * pi / 14) ** .9, 2.9 + 1.7 * sin(i * pi / 14)) for i in range(1, 7)] + [(0, 4.6)]
    shape = door + [(-x, z) for x, z in door[::-1][1:]]
    big = [(x * 1.32, z * 1.13) for x, z in shape]
    m.slab(big, .5, (0, d - .1, .3), TEAL, bevel=.05); m.slab([(x * 1.14, z * 1.05) for x, z in shape], .35, (0, d - .17, .3), CREAM, bevel=.04)
    m.slab(shape, .3, (0, d - .24, .3), 0x6a3d1f, bevel=.03)
    m.box(.07, .06, 4.3, (0, d - .27, 2.4), 0x3a2010)
    for s in (-1, 1):
        for r_ in range(3):
            m.box(1.0, .06, .95, (s * .72, d - .26, .95 + r_ * 1.12), 0x7d4b28, bevel=.025); m.star(.36, (s * .72, d - .30, .95 + r_ * 1.12), 0x9a6236, depth=.05)
            for q in (-.42, .42): m.ball(.045, (s * .72 + q, d - .31, 1.42 + r_ * 1.12), GOLD, sub=1)
        m.lathe([(.12, -.02), (.12, .02), (.08, .02), (.08, -.02), (.12, -.02)], (s * .16, d - .34, 1.95), GOLD, n=14, m=Matrix.Rotation(pi / 2, 4, 'X'))
    # Yuzdagi hoshiyalar: ko'k zamin ustida bo'rtma yulduzlar.
    for s in (-1, 1):
        m.box(1.5, .1, H - 1.2, (s * 6.75, -.05, H / 2 - .2), BLUE, bevel=.03)
        for e in (-.82, .82): m.box(.14, .2, H - 1.2, (s * 6.75 + e, -.08, H / 2 - .2), GOLD, bevel=.03)
        for i in range(15):
            z = .75 + i * 1.17; m.star(.56, (s * 6.75, -.1, z), TEAL if i % 2 else 0x2f8fd0, depth=.06); m.star(.33, (s * 6.75, -.16, z), CREAM, depth=.05); m.star(.14, (s * 6.75, -.21, z), GOLD, n=6, depth=.03)
            for e in (-.55, .55):
                if i < 14: m.star(.13, (s * 6.75 + e, -.1, z + .585), CREAM, n=4, inner=.45, depth=.04)
        # Burchak ustuni: burama belbog'lar.
        m.rod((s * W, 0, -2.6), (s * W, 0, H + .3), .42, CLAY, n=18, angle=60)
        for i in range(9): m.lathe([(.43, 0), (.49, .06), (.49, .34), (.43, .4)], (s * W, 0, 1 + i * 2.05), TEAL if i % 2 else BLUE, n=18)
        m.lathe([(.44, 0), (.7, .3), (.72, .5), (.5, .62), (.62, 1.0), (.5, 1.5), (.2, 1.9), (0, 2.1)], (s * W, 0, H + .2), TEAL, n=18)
        # Ravoq yelkasi: katta gul va mayda yulduzlar.
        m.star(1.15, (s * 4.25, -.02, 13.4), BLUE, n=12, inner=.8, depth=.08); m.star(.85, (s * 4.25, -.1, 13.4), TEAL, n=10, inner=.7, depth=.07); m.star(.5, (s * 4.25, -.17, 13.4), GOLD, depth=.06); m.star(.25, (s * 4.25, -.23, 13.4), CREAM, depth=.04)
        for x, z in ((5.3, 11.4), (2.3, 14.5), (5.35, 9.9), (.8, 14.7)): m.star(.3, (s * x, -.02, z), TEAL, depth=.07); m.star(.14, (s * x, -.09, z), CREAM, depth=.04)
    m.box(12, .12, 2.1, (0, -.06, 17.0), BLUE, bevel=.03)
    for z in (15.85, 18.15): m.box(12, .22, .16, (0, -.09, z), GOLD, bevel=.03)
    for i in range(9): m.star(.78, (-5.2 + i * 1.3, -.12, 17), TEAL if i % 2 else 0x2f8fd0, depth=.07); m.star(.46, (-5.2 + i * 1.3, -.19, 17), CREAM, depth=.05); m.star(.2, (-5.2 + i * 1.3, -.24, 17), GOLD, n=6, depth=.03)
    # Ravoq qirrasidagi eshilgan arqon.
    rope = [(x, -.08, z) for x, z in curve if z >= 0]
    m.tube(rope, .24, TEAL, n=10)
    long = [Vector(p) for p in rope]; acc = 0
    for a, b in zip(long, long[1:]):
        steps = max(1, round((b - a).length / .55))
        for q in range(steps):
            p = a.lerp(b, (q + .5) / steps); t = (b - a).normalized(); acc += 1
            m.ball(.17, p + Vector((0, -.14, 0)), CREAM if acc % 2 else GOLD, sub=1, squash=(1, .8, 1.35), rot=t.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    for i in range(13): m.box(.72, .5, .8, (-7.2 + i * 1.2, .3, H + .35), CLAY, bevel=.06)
    m.box(W * 2 + .5, .7, .3, (0, .2, H - .02), CREAM, bevel=.06)
    for s in (-1, 1): m.box(3.6, .5, 1.1, (s * 6.6, -.12, .1), 0xd9cdb4, bevel=.06)
    return m


def rasta():
    """Bozor rastasi: osilgan soyabon, yashiklarda meva, qovunlar, tarozi, suzani."""
    m = Model('rasta', .8, cut=.9)
    wood, dark = 0x8a5a34, 0x5d3a20
    for x in (-1.5, 1.5):
        for y, h in ((-.92, 2.12), (.8, 2.62)): m.box(.1, .1, h, (x, y, h / 2), wood, bevel=.018); m.box(.17, .17, .1, (x, y, .05), dark, bevel=.02)
        m.rod((x, -.92, 2.06), (x, .8, 2.56), .035, dark)
    # Mato har yo'lda osilib turadi, cheti to'lqinli.
    n, w = 11, 3.5 / 11
    for i in range(n):
        x0 = -1.75 + i * w; bm = bmesh.new(); rows = []
        for j in range(15):
            t = j / 14
            if t < .8: u = t / .8; y, z = 1.0 - 2.2 * u, 2.68 - .5 * u - .09 * sin(pi * u)
            else: u = (t - .8) / .2; y, z = -1.2 - .03 * u, 2.18 - .34 * u
            row = []
            for q in range(5):
                f = q / 4; sag = -.03 * sin(pi * f) if t < .8 else 0
                drop = -.1 * sin(pi * f) * ((t - .8) / .2) if t > .8 else 0
                row.append(bm.verts.new((x0 + f * w, y, z + sag + drop)))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for q in range(4): bm.faces.new((a[q], b[q], b[q + 1], a[q + 1]))
        g = bmesh.ops.solidify(bm, geom=bm.faces, thickness=.025); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        m.add(bm, 0xf3e9d2 if i % 2 else 0xc0322a, angle=50)
    # Peshtaxta: taxtali old, ustida qiya yashiklar.
    m.box(3.16, 1.25, .08, (0, -.12, .8), wood, bevel=.015)
    for i in range(12): m.box(.245, .05, .72, (-1.43 + i * .26, -.7, .4), 0x1f7780 if i % 2 else 0x23858c, bevel=.012)
    for z in (.12, .68): m.box(3.12, .06, .08, (0, -.73, z), GOLD, bevel=.012)
    for i in range(5): m.star(.13, (-1.2 + i * .6, -.73, .4), CREAM, depth=.03)
    kinds = [(0xd9361f, .085, (1, 1, .92)), (0xe8842a, .09, (1, 1, .95)), (0xe2b93a, .08, (.85, .85, 1.2)), (0x7ea83a, .085, (1, 1, .92)), (0x6b2348, .075, (1, 1, 1.1))]
    tilt = Matrix.Rotation(radians(16), 4, 'X')
    for k, (c, r, sq) in enumerate(kinds):
        cx = -1.24 + k * .62; base = Matrix.Translation((cx, -.24, 1.0)) @ tilt
        for (w_, d_, h_, at) in ((.58, .03, .17, (0, -.36, 0)), (.58, .03, .17, (0, .36, 0)), (.03, .75, .17, (-.28, 0, 0)), (.03, .75, .17, (.28, 0, 0)), (.56, .72, .03, (0, 0, -.07))):
            bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); m.add(bm, 0xb98553, m=base @ Matrix.Translation(at) @ Matrix.Diagonal((w_, d_, h_, 1)), bevel=.008, seg=1)
        for i in range(3):
            for j in range(4):
                p = base @ Vector((-.17 + i * .17 + rng.uniform(-.015, .015), -.26 + j * .172, .05 + rng.uniform(0, .025)))
                m.ball(r, p, tuple(v * rng.uniform(.82, 1.12) for v in lin(c)), sub=2 if r > .08 else 1, squash=sq)
        for i in range(2):
            for j in range(3): m.ball(r, base @ Vector((-.09 + i * .18, -.17 + j * .17, .17)), tuple(v * rng.uniform(.9, 1.15) for v in lin(c)), sub=1, squash=sq)
    # Yerda tarvuz va qovunlar, qop.
    for x, y, r, c, s in ((1.95, -.55, .21, 0x2f6a2c, 1.12), (2.0, -.08, .2, 0x2a5f28, 1.1), (1.96, -.32, .19, 0x3b7a33, 1.1)): m.ball(r, (x, y, r if y != -.32 else .5), c, sub=3, squash=(1, s, .95))
    for x, y in ((-1.95, -.6), (-1.98, -.2), (-1.9, .15)): m.ball(.17, (x, y, .16), 0xe0b545, sub=2, squash=(1, 1.45, .95))
    m.lathe([(.0, 0), (.24, .02), (.28, .2), (.25, .42), (.2, .5), (.26, .56), (.2, .54), (.0, .46)], (-2.02, .62, 0), 0xb79a6a, n=14, fold=lambda a, z: 1 + .05 * sin(a * 5 + z * 9))
    # Osilgan uzum, qalampir va tarozi.
    for x in (-1.1, -.2, .75):
        for i in range(16):
            t = i / 16; a = i * 2.4; m.ball(.04, (x + cos(a) * .075 * (1 - t), -.86 + sin(a) * .075 * (1 - t), 1.88 - t * .27), 0x5b2a63 if x < 0 else 0x8fae45, sub=1)
        m.rod((x, -.86, 1.88), (x, -.86, 2.1), .008, dark, n=5)
    m.rod((1.28, -.8, 1.35), (1.28, -.8, 2.08), .008, 0x8a8f95, n=5)
    m.rod((1.05, -.8, 1.62), (1.51, -.8, 1.62), .012, GOLD, n=6)
    for x in (1.05, 1.51):
        m.lathe([(0, 0), (.08, .01), (.12, .05), (.105, .05), (.07, .025), (0, .015)], (x, -.8, 1.3), GOLD, n=14)
        for a in range(3): m.rod((x + .1 * cos(a * 2.1), -.8 + .1 * sin(a * 2.1), 1.35), (x, -.8, 1.62), .004, 0x8a8f95, n=4)
    # Orqadagi suzani matolar.
    for x, w_, c, s in ((-.78, 1.3, 0x8c2438, 0xe9c45a), (.76, 1.3, 0x23456f, 0xd9534f)):
        bm = bmesh.new(); g = [[bm.verts.new((x - w_ / 2 + w_ * i / 14, .78 + .035 * sin(i * 1.25), 2.3 - 1.35 * j / 4)) for i in range(15)] for j in range(5)]
        for a, b in zip(g, g[1:]):
            for i in range(14): bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
        bmesh.ops.solidify(bm, geom=bm.faces, thickness=.02); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m.add(bm, c, angle=60)
        m.star(.34, (x, .73, 1.62), s, n=12, inner=.78, depth=.03); m.star(.2, (x, .69, 1.62), CREAM, n=8, inner=.7, depth=.03)
        for i in range(4): m.star(.1, (x + (.44 if i % 2 else -.44), .73, 1.22 if i < 2 else 2.02), s, n=8, inner=.7, depth=.03)
    return m


# Odam bo'laklarining belgisi: rangini o'yin beradi (street.ts).
LEG, STICK, COAT, SKIN, HAIR, TRIM, UMBRELLA = [(-v, 0, 0) for v in (.05, .1, .15, .25, .35, .45, 1.0)]


def odam(woman):
    """O'tkinchi, bo'yi 1,75 m, +x ga qarab yuradi. Oyoqlari y ishorasi bilan ajraladi: o'yinda qadam tashlaydi."""
    m = Model('ayol' if woman else 'erkak', .5, dark=.45)
    for s in (-1, 1):
        y = s * .085
        if woman: m.tube([(0, y, .1), (-.015, y, .3), (0, y, .52), (0, y, .8)], [.04, .062, .062, .08], LEG, n=8)
        else: m.tube([(0, y, .08), (-.01, y, .3), (.01, y, .5), (0, y, .86)], [.062, .07, .078, .1], LEG, n=8)
        m.ball(.075, (.05, y, .055), LEG, sub=2, squash=(1.75, .72, .72))
        # Qo'l: yelkadan tirsakka, panjasi oldinga.
        m.ball(.082, (0, s * .195, 1.385), COAT, sub=2)
        if s > 0: m.tube([(0, .2, 1.4), (-.02, .27, 1.14), (.12, .23, 1.08), (.2, .17, 1.2)], [.07, .06, .052, .042], COAT, n=8); m.ball(.045, (.21, .165, 1.23), SKIN, sub=1)
        else: m.tube([(0, -.2, 1.4), (-.02, -.265, 1.15), (.04, -.25, .93)], [.07, .06, .045], COAT, n=8); m.ball(.045, (.05, -.25, .88), SKIN, sub=1, squash=(1, .7, 1.2))
    if woman:
        # Uzun ko'ylak-palto etagi taxlamli, beli tor.
        m.lathe([(.27, .42), (.275, .44), (.23, .72), (.165, 1.0), (.155, 1.06), (.18, 1.22), (.19, 1.34), (.15, 1.43), (.06, 1.48)], (0, 0, 0), COAT, n=22, m=Matrix.Diagonal((.82, 1, 1, 1)), fold=lambda a, z: 1 + .045 * sin(a * 9) * max(0, (1.0 - z) / .58))
        m.lathe([(.16, 1.02), (.172, 1.03), (.172, 1.08), (.158, 1.09)], (0, 0, 0), TRIM, n=20, m=Matrix.Diagonal((.82, 1, 1, 1)))
        # Ro'mol: boshni o'raydi, uchi orqada.
        m.ball(.135, (-.012, 0, 1.635), TRIM, sub=3, squash=(.98, .9, 1.12)); m.ball(.092, (.048, 0, 1.622), SKIN, sub=2, squash=(1, .84, 1.12))
        m.tube([(-.05, 0, 1.55), (-.13, .02, 1.46), (-.15, .02, 1.3)], [.09, .075, .02], TRIM, n=8); m.lathe([(.12, 1.42), (.1, 1.48), (.07, 1.54)], (0, 0, 0), TRIM, n=14)
        # Sumka.
        m.box(.2, .08, .19, (.05, -.3, .78), HAIR, bevel=.025)
        m.tube([(-.02, -.3, .87), (.02, -.28, .96), (.09, -.28, .96), (.12, -.3, .87)], .01, HAIR, n=5)
    else:
        m.lathe([(.215, .74), (.22, .76), (.205, .95), (.2, 1.1), (.215, 1.28), (.21, 1.38), (.15, 1.46), (.065, 1.5)], (0, 0, 0), COAT, n=20, m=Matrix.Diagonal((.72, 1, 1, 1)))
        m.box(.012, .02, .6, (.158, 0, 1.08), HAIR, bevel=.004); m.box(.04, .2, .1, (.09, 0, 1.44), TRIM, bevel=.03, rot=Matrix.Rotation(-.5, 4, 'Y'))
        m.tube([(0, 0, 1.44), (.01, 0, 1.56)], .05, SKIN, n=8)
        m.ball(.108, (.015, 0, 1.655), SKIN, sub=3, squash=(.98, .82, 1.18)); m.ball(.022, (.122, 0, 1.645), SKIN, sub=1)
        m.ball(.112, (-.012, 0, 1.675), HAIR, sub=2, squash=(.95, .86, 1.08))
        # Do'ppi: to'rt qirrali, oq naqshli.
        m.lathe([(.112, 0), (.115, .045), (.1, .085), (0, .11)], (-.005, 0, 1.725), HAIR, n=16, m=Matrix.Diagonal((1, .9, 1, 1)))
        for i in range(4): a = pi / 4 + i * pi / 2; m.ball(.026, (-.005 + cos(a) * .106, sin(a) * .096, 1.765), TRIM, sub=1, squash=(.6, .6, 1.1))
    # Soyabon: sakkiz qovurg'a orasida mato taranglashgan.
    m.rod((.2, .16, 1.2), (.2, .16, 2.12), .011, STICK, n=6)
    m.lathe([(0, .3), (.2, .275), (.4, .19), (.56, .06), (.62, -.03)], (.2, .16, 1.86), UMBRELLA, n=32, fold=lambda a, z: 1 - .055 * abs(sin(a * 4)) * (1.2 - z * 3) if z < .29 else 1, angle=28, ao=0)
    return m


def konteyner():
    """Yuk konteyneri 6 × 2,4 × 2,5: qat-qat tunuka, burchak quymalari, eshik tirgaklari. Rangini o'yin beradi."""
    m = Model('konteyner', 1.0)
    paint, frame, steel = 0xf2f2f2, 0xc4c4c4, 0x8d9298
    L, D, H = 6.0, 2.4, 2.5
    def ribbed(long, high, at, rot):
        bm = bmesh.new(); xs = []; x = -long / 2; pitch = long / round(long / .3)
        while x < long / 2 - .01: xs += [(x, 0), (x + pitch * .26, 0), (x + pitch * .4, .055), (x + pitch * .86, .055)]; x += pitch
        xs.append((long / 2, 0)); rows = [[bm.verts.new((a, b, z)) for a, b in xs] for z in np.linspace(0, high, 5)]
        for p, q in zip(rows, rows[1:]):
            for i in range(len(xs) - 1): bm.faces.new((p[i], p[i + 1], q[i + 1], q[i]))
        m.add(bm, paint, m=Matrix.Translation(at) @ rot, angle=20)
    I = Matrix(); half = Matrix.Rotation(pi, 4, 'Z')
    ribbed(L - .3, H - .36, (0, -D / 2 + .05, .2), I); ribbed(L - .3, H - .36, (0, D / 2 - .05, .2), half); ribbed(D - .3, H - .36, (-L / 2 + .05, 0, .2), Matrix.Rotation(-pi / 2, 4, 'Z'))
    m.box(L - .1, D - .1, .06, (0, 0, H - .05), frame); m.box(L - .1, D - .1, .08, (0, 0, .14), 0x50555a)
    for y in (-1, 1):
        for z in (.12, H - .08): m.box(L - .3, .13, .16, (0, y * (D / 2 - .065), z), frame, bevel=.02)
        for x in (-1, 1): m.box(.17, .17, H - .2, (x * (L / 2 - .085), y * (D / 2 - .085), H / 2), frame, bevel=.025)
    for x in (-1, 1):
        for z in (.12, H - .08): m.box(.13, D - .3, .16, (x * (L / 2 - .065), 0, z), frame, bevel=.02)
        for y in (-1, 1):
            for z in (.09, H - .07): m.box(.22, .22, .2, (x * (L / 2 - .1), y * (D / 2 - .1), z), steel, bevel=.03); m.box(.09, .02, .1, (x * (L / 2 - .1), y * (D / 2 + .012), z), 0x1c1f22)
    # Eshik tomoni: ikki tavaqa, to'rt tirgak va dastaklar.
    for y in (-1, 1):
        m.box(.06, D / 2 - .18, H - .38, (L / 2 - .05, y * (D / 4 - .05), H / 2), paint, bevel=.015)
        for q in (.28, .78):
            m.rod((L / 2 + .02, y * q, .12), (L / 2 + .02, y * q, H - .1), .022, steel, n=8)
            for z in (.35, 1.2, 2.1): m.box(.06, .11, .07, (L / 2 + .01, y * q, z), steel, bevel=.012)
            m.box(.03, .3, .045, (L / 2 + .05, y * (q + .12), 1.05), steel, bevel=.012)
    return m


def dvigatel():
    """V8 dvigatel moyli taglikda: qopqoqlar, kollektor, tasmalar, chiqarish quvurlari. Eni 1,35 m."""
    m = Model('dvigatel', .45)
    iron, chrome, red, black = 0x5b6269, 0xb9bec4, 0xb3261c, 0x1b1d20
    m.box(.86, .46, .3, (0, 0, .33), iron, bevel=.03); m.box(.74, .34, .16, (0, 0, .11), black, bevel=.04)
    for i in range(6): m.box(.03, .5, .2, (-.36 + i * .144, 0, .33), 0x4b5157, bevel=.008)
    for s in (-1, 1):
        T = Matrix.Translation((0, s * .2, .56)) @ Matrix.Rotation(-s * radians(42), 4, 'X')
        def part(w, d, h, at, c, f='mat', b=.02):
            bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); m.add(bm, c, f, m=T @ Matrix.Translation(at) @ Matrix.Diagonal((w, d, h, 1)), bevel=b)
        part(.84, .26, .2, (0, 0, 0), 0x757c83); part(.82, .2, .12, (0, 0, .16), red, b=.045)
        for i in range(7): part(.022, .205, .03, (-.33 + i * .11, 0, .222), 0xd9534a, b=.006)
        for x in (-.36, .36): m.ball(.022, T @ Vector((x, 0, .235)), chrome, sub=1, finish='metal')
        # Chiqarish quvurlari pastga egiladi va birlashadi.
        for i in range(4):
            a = T @ Vector((-.31 + i * .205, s * .12, -.02)); p = [a, a + Vector((0, s * .11, .01)), a + Vector((.03, s * .19, -.09)), Vector((-.1 + i * .1, s * .47, .2)), Vector((.18 + i * .012, s * .46, .08))]
            pts = []
            for q in range(len(p) - 1):
                for t in (0, .34, .67): pts.append(p[q].lerp(p[q + 1], t))
            for _ in range(2): pts = [pts[0]] + [(pts[j - 1] + pts[j] * 2 + pts[j + 1]) / 4 for j in range(1, len(pts) - 1)] + [pts[-1]]
            m.tube(pts, .034, 0xc3a98a if i % 2 else chrome, n=10, finish='metal')
            # Sham simlari.
            w0 = Vector((-.27 + i * .18, s * .05, .82)); w1 = T @ Vector((-.31 + i * .205, -s * .0, .23)); mid = (w0 + w1) / 2 + Vector((0, s * .04, .1))
            m.tube([w0, w0.lerp(mid, .6), mid, mid.lerp(w1, .6), w1], .011, 0xe0a01a, n=5)
        m.rod((.12, s * .46, .07), (.52, s * .46, .05), .058, chrome, finish='metal', n=14)
    # Kiritish kollektori va havo filtri.
    m.box(.6, .22, .12, (0, 0, .72), chrome, bevel=.035, finish='metal')
    for i in range(4):
        for s in (-1, 1): m.tube([(-.24 + i * .16, s * .05, .76), (-.24 + i * .16, s * .14, .75), (-.25 + i * .165, s * .2, .66)], .035, 0x9aa0a6, n=8, finish='metal')
    m.lathe([(0, .8), (.1, .8), (.1, .88), (.245, .88), (.255, .9), (.255, .985), (.245, 1.0), (.06, 1.02), (.05, 1.05), (0, 1.05)], (0, 0, 0), chrome, n=30, finish='metal')
    m.lathe([(.257, .905), (.262, .91), (.262, .975), (.257, .98)], (0, 0, 0), 0x2b2e32, n=30, fold=lambda a, z: 1 + .012 * sin(a * 30))
    # Old tomon: shkivlar, tasma, ventilyator.
    F = Matrix.Rotation(pi / 2, 4, 'Y')
    for y, z, r in ((0, .22, .12), (0, .55, .1), (-.24, .5, .07), (.24, .62, .075)):
        m.lathe([(0, 0), (r * .9, 0), (r, .012), (r * .88, .03), (r, .048), (r * .9, .06), (.03, .06), (0, .075)], (.46, y, z), 0x8d9298, n=22, m=F, finish='metal')
    loop = [(0, .1), (.1, .16), (.31, .6), (.24, .695), (0, .655), (-.24, .57), (-.31, .48), (-.1, .14), (0, .1)]
    m.tube([(.492, y, z) for y, z in loop], .013, black, n=6)
    for i in range(6):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        m.add(bm, 0x24272b, m=Matrix.Translation((.59, 0, .55)) @ Matrix.Rotation(i * pi / 3, 4, 'X') @ Matrix.Translation((0, 0, .15)) @ Matrix.Rotation(.45, 4, 'Z') @ Matrix.Diagonal((.012, .1, .2, 1)), bevel=.004, seg=1)
    m.rod((.5, 0, .55), (.61, 0, .55), .045, chrome, n=14, finish='metal')
    m.rod((-.47, 0, .34), (-.55, 0, .34), .2, 0x4b5157, n=24); m.rod((-.55, 0, .34), (-.58, 0, .34), .06, chrome, n=14, finish='metal')
    m.rod((.1, -.27, .2), (.1, -.36, .17), .055, 0xe0a01a, n=14)
    # Taglik.
    for x in (-.42, .42): m.box(.07, .62, .06, (x, 0, .015), 0x1c4f8a, bevel=.012)
    for y in (-.28, .28): m.box(.95, .06, .06, (0, y, .015), 0x1c4f8a, bevel=.012)
    return m


def ventil():
    """Tomdagi konditsioner: panjara ortida parraklar, qovurg'ali yonlar, quvurlar. 1,2 × 0,6 × 0,95 m."""
    m = Model('ventil', .35)
    shell, dark = 0xc9ccd0, 0x17191c
    m.box(1.2, .52, .84, (0, .03, .53), dark)
    # Old yuz: dumaloq teshikli qopqoq.
    cx, cz, r = -.14, .53, .335
    bm = bmesh.new(); n = 40; inner, outer = [], []
    for i in range(n):
        q, w = divmod(i, n // 4); e = np.arctan2(.42, .46); lo = (e, pi - e, pi + e, 2 * pi - e)[q]; hi = (pi - e, pi + e, 2 * pi - e, 2 * pi + e)[q]; a = lo + (hi - lo) * w / (n // 4); c, s = cos(a), sin(a); k = 1 / max(abs(c) / .46, abs(s) / .42)
        inner.append(bm.verts.new((cx + c * r, -.26, cz + s * r))); outer.append(bm.verts.new((cx + c * k, -.26, cz + s * k)))
    lip = [bm.verts.new((cx + (v.co.x - cx) * .97, -.2, cz + (v.co.z - cz) * .97)) for v in inner]
    for i in range(n): j = (i + 1) % n; bm.faces.new((inner[i], inner[j], outer[j], outer[i])); bm.faces.new((lip[i], lip[j], inner[j], inner[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.faces.ensure_lookup_table()
    if bm.faces[0].normal.y > 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    m.add(bm, shell, angle=40)
    m.box(.28, .06, .84, (.46, -.232, .53), shell, bevel=.012)
    for i in range(7): m.box(.2, .02, .014, (.46, -.268, .34 + i * .045), 0x6c7177)
    m.box(1.24, .56, .05, (0, 0, .965), shell, bevel=.018); m.box(1.22, .55, .06, (0, 0, .11), 0x9a9ea3, bevel=.012)
    for s in (-1, 1):
        m.box(.03, .54, .84, (s * .605, .01, .53), shell, bevel=.01)
        for i in range(8): m.box(.02, .4, .03, (s * .622, .02, .26 + i * .075), 0x7d8288, rot=Matrix.Rotation(s * .5, 4, 'Y'))
    for i in range(5):
        a0 = 2 * pi * i / 5; bm = bmesh.new(); g = []
        for q in range(6):
            t = q / 5; rr = .06 + t * .245; w = .34 + .42 * t
            g.append([bm.verts.new((rr * cos(a0 + (u - .5) * w * 1.5 + t * .35), -.045 + .085 * u, rr * sin(a0 + (u - .5) * w * 1.5 + t * .35))) for u in (0, .33, .67, 1)])
        for a, b in zip(g, g[1:]):
            for u in range(3): bm.faces.new((a[u], a[u + 1], b[u + 1], b[u]))
        bmesh.ops.solidify(bm, geom=bm.faces, thickness=.01); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        m.add(bm, 0x5f656c, m=Matrix.Translation((cx, -.17, cz)), angle=50, ao=.6)
    X = Matrix.Translation((cx, -.285, cz)) @ Matrix.Rotation(pi / 2, 4, 'X')
    for q in range(1, 7): R = .05 * q + .02; m.tube([X @ Vector((R * cos(2 * pi * i / 32), R * sin(2 * pi * i / 32), 0)) for i in range(33)], .0055, 0xaab0b6, n=4, cap=False, finish='metal')
    for i in range(6): a = pi * i / 6; m.rod(X @ Vector((-.335 * cos(a), -.335 * sin(a), 0)), X @ Vector((.335 * cos(a), .335 * sin(a), 0)), .006, 0xaab0b6, n=4, finish='metal')
    m.rod((cx, -.3, cz), (cx, -.15, cz), .055, 0x3a3e44, n=16)
    for x in (-.45, .45): m.box(.1, .6, .08, (x, 0, .04), 0x2b2e33, bevel=.012)
    for z, rr in ((.24, .028), (.33, .02)): m.tube([(.6, .12, z), (.7, .12, z), (.76, .12, z - .04), (.78, .12, .02)], rr, 0xb8794a, n=8)
    return m


# ——— Tirik narsalar: bo'laklar bitta teriga eritiladi

def fuse(t, voxel, faces, smooth=4):
    """Vaqtinchalik modelning hamma bo'lagi bitta yaxlit yuzaga aylanadi, keyin `faces` uchburchakkacha soddalashadi."""
    me = bpy.data.meshes.new('t'); all_ = bmesh.new()
    for bm, *_ in t.parts:
        one = bpy.data.meshes.new('q'); bm.to_mesh(one); bm.free(); all_.from_mesh(one); bpy.data.meshes.remove(one)
    all_.to_mesh(me); all_.free()
    o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    if smooth: s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = smooth
    def out():
        d = bpy.context.evaluated_depsgraph_get(); d.update(); e = o.evaluated_get(d); q = e.to_mesh(); q.calc_loop_triangles(); n = len(q.loop_triangles); b = bmesh.new(); b.from_mesh(q); e.to_mesh_clear(); return b, n
    b, n = out()
    if n > faces: b.free(); k = o.modifiers.new('d', 'DECIMATE'); k.ratio = faces / n; b, n = out()
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    return b


def mix(a, b, t):
    t = min(1, max(0, t)); a, b = lin(a), lin(b); return tuple(p + (q - p) * t for p, q in zip(a, b))


def scratch(): return Model('t', 1)


def rough(bm, amount, size, seed=0):
    from mathutils import noise
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * noise.noise(v.co / size + Vector((seed, seed * .7, 0))) * amount


def qoy():
    """O'tlab yurgan qo'y: jingalak juni bo'rtib turadi. +x ga qaragan."""
    m = Model('qoy', .5, dark=.42); t = scratch()
    t.ball(.33, (0, 0, .68), 0, sub=3, squash=(1.42, .86, .95)); t.ball(.2, (.42, 0, .66), 0, squash=(1.1, .85, 1.1)); t.ball(.1, (-.47, 0, .7), 0)
    for i in range(150):
        k = 1 - 2 * (i + .5) / 150; a = i * 2.39996; q = sqrt(1 - k * k)
        t.ball(.068 + .02 * rng.random(), (.46 * k, .285 * q * cos(a), .68 + .315 * q * sin(a)), 0, sub=1)
    m.add(fuse(t, .024, 1500, 1), lambda x, y, z: mix(0xb5a88f, 0xf6efdf, (z - .4) / .45), angle=80)
    t = scratch(); t.tube([(.46, 0, .64), (.6, 0, .52), (.7, 0, .33), (.75, 0, .17)], [.1, .095, .085, .05], 0, n=10); t.ball(.055, (.75, 0, .17), 0)
    for s in (-1, 1): t.ball(.05, (.57, s * .13, .5), 0, squash=(.7, 1.9, .55), rot=Matrix.Rotation(s * -.35, 4, 'X'))
    m.add(fuse(t, .016, 420, 2), lambda x, y, z: mix(0x2b231d, 0x54463a, (.3 - z) / .16), angle=80)
    for s in (-1, 1): m.ball(.014, (.665, s * .075, .43), 0xd9c27a, sub=1)
    for x in (-.29, .28):
        for s in (-1, 1): m.tube([(x, s * .14, .5), (x + .015, s * .145, .27), (x - .01, s * .145, .06)], [.055, .034, .03], 0x2f2620, n=7); m.lathe([(.043, 0), (.04, .05), (.028, .075)], (x - .005, s * .145, 0), 0x15110e, n=7)
    return m


def tuya():
    """Ikki o'rkachli tuya: yelka va bo'yin juni qalin, ustida gilam va xurjun. +x ga qaragan."""
    m = Model('tuya', .9, dark=.38); t = scratch()
    t.ball(.6, (0, 0, 1.52), 0, sub=3, squash=(1.5, .74, .86)); t.ball(.36, (.66, 0, 1.5), 0, squash=(1, .88, 1.15)); t.ball(.36, (-.68, 0, 1.5), 0, squash=(1, .88, 1.05))
    for x in (-.44, .46): t.ball(.28, (x, 0, 2.02), 0, sub=3, squash=(.92, .7, 1.35)); t.ball(.12, (x + .03, 0, 2.37), 0, squash=(.9, .7, 1.2))
    t.tube([(.75, 0, 1.52), (1.08, 0, 1.4), (1.34, 0, 1.55), (1.46, 0, 1.95), (1.5, 0, 2.34), (1.56, 0, 2.52)], [.27, .21, .17, .135, .115, .11], 0, n=12)
    t.ball(.135, (1.62, 0, 2.55), 0, squash=(1.25, .85, .95)); t.tube([(1.62, 0, 2.55), (1.8, 0, 2.5), (1.95, 0, 2.44)], [.11, .085, .075], 0, n=10); t.ball(.078, (1.96, 0, 2.43), 0, squash=(.9, 1, 1.1))
    for s in (-1, 1):
        t.ball(.045, (1.52, s * .1, 2.68), 0, squash=(.7, .6, 1.4))
        for x, w in ((.62, .15), (-.7, .19)):
            t.tube([(x, s * .24, 1.45), (x + (.02 if x > 0 else -.05), s * .26, 1.08), (x + (.03 if x > 0 else .02), s * .26, .72)], [w, w * .72, .085], 0, n=10); t.ball(.088, (x + (.04 if x > 0 else .02), s * .26, .7), 0)
            t.tube([(x + .03, s * .26, .7), (x + .01, s * .26, .38), (x + .03, s * .26, .1)], [.075, .055, .058], 0, n=9)
    def fur(x, y, z):
        c = mix(0x9d7447, 0xcfa871, (z - .9) / .8); d = 0
        if z > 1.95 and x < 1: d = (z - 1.95) / .3
        if x > .95 and z < 2.2: d = max(d, (1.75 - z) / .3)
        return tuple(a * (1 - min(1, max(0, d)) * .5) for a in c)
    m.add(fuse(t, .035, 3000, 3), fur, angle=80)
    for x in (.65, -.67):
        for s in (-1, 1): m.lathe([(.06, .13), (.105, .06), (.12, 0)], (x + .03, s * .26, 0), 0x6d5237, n=10)
    for s in (-1, 1): m.ball(.022, (1.7, s * .1, 2.6), 0x17100b, sub=1); m.ball(.012, (2.02, s * .04, 2.45), 0x3a2618, sub=1)
    m.tube([(-1.02, 0, 1.6), (-1.13, 0, 1.4), (-1.12, 0, 1.12)], [.04, .025, .02], 0x9d7447, n=6); m.ball(.05, (-1.12, 0, 1.05), 0x4b341f, sub=1, squash=(1, 1, 1.7))
    # Gilam: o'rkachlar orasidan ikki yonga tushgan, cheti popukli.
    bm = bmesh.new(); rows = []
    for j in range(17):
        a = pi * (j / 16) * 1.16 - pi * .08; rows.append([bm.verts.new((-.3 + .6 * i / 6, -cos(a) * .515, 1.5 + max(sin(a), -.25) * .62)) for i in range(7)])
    for a, b in zip(rows, rows[1:]):
        for i in range(6): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.solidify(bm, geom=bm.faces, thickness=-.03); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m.add(bm, lambda x, y, z: lin(GOLD if abs(abs(x) - .2) < .06 else 0x962b27 if abs(x) < .24 else 0x23456f), angle=50)
    for s in (-1, 1):
        for i in range(7): m.rod((-.27 + i * .09, s * .5, 1.38), (-.27 + i * .09, s * .505, 1.25), .016, GOLD, r2=.024, n=5)
        # Xurjun.
        m.ball(.25, (0, s * .6, 1.46), 0xa33a2c, sub=3, squash=(1.05, .55, 1.0)); m.box(.42, .03, .16, (0, s * .73, 1.58), 0xe9dcc0, bevel=.012)
        for i in range(3): m.star(.05, (-.13 + i * .13, s * .745, 1.58), 0x23456f, n=4, inner=.6, depth=.012)
        m.rod((-.2, s * .57, 1.66), (.2, s * .57, 1.66), .022, 0x5a4028, n=6)
    m.tube([(1.86, .09, 2.5), (1.62, .13, 2.5), (1.5, .11, 2.4), (1.5, -.11, 2.4), (1.62, -.13, 2.5), (1.86, -.09, 2.5)], .013, 0x962b27, n=5)
    return m


def wader(name, long, body, back, legs, beak, tip):
    """Uzun oyoqli qush: bo'yni S shaklida, qanoti ustma-ust patlardan. +x ga qaragan."""
    m = Model(name, .4, dark=.5); z = long; t = scratch()
    if name == 'qarqara': neck = [(.2, z + .03), (.33, z + .1), (.36, z + .24), (.28, z + .37), (.29, z + .52), (.38, z + .6)]
    else: neck = [(.2, z + .03), (.36, z + .1), (.45, z + .26), (.4, z + .44), (.36, z + .6), (.42, z + .74), (.5, z + .75)]
    t.ball(.17, (0, 0, z), 0, sub=3, squash=(1.55, .86, .95)); t.tube([(-.18, 0, z - .01), (-.36, 0, z - .06), (-.5, 0, z - .11)], [.11, .06, .025], 0, n=8)
    P = [Vector((x, 0, q)) for x, q in neck]; fine = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for q in range(4): u = q / 4; fine.append(.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    fine.append(P[-1]); t.tube(fine, [.075 * (1 - i / len(fine)) + .034 for i in range(len(fine))], 0, n=9)
    hx, hz = neck[-1]; t.ball(.052, (hx + .015, 0, hz), 0, squash=(1.35, .85, .95))
    m.add(fuse(t, .015, 1100, 2), lambda x, y, q: mix(back, body, (q - z + .14) / .2), angle=80)
    for s in (-1, 1):
        for j in range(3):
            for i in range(5):
                x = .12 - i * .085 - j * .05; m.ball(.075, (x, s * (.142 - j * .012 - i * .012), z + .06 - j * .055 - i * .012), mix(body, back, (j + i * .4) / 3.4), sub=1, squash=(1.7, .2, .6), rot=Matrix.Rotation(.25, 4, 'Y'))
        m.ball(.009, (hx + .045, s * .042, hz + .012), 0x15110c, sub=1)
        knee = z * .52; lean = .03 * s
        m.tube([(.0, s * .05, z - .1), (.03 + lean, s * .05, knee), (-.01 + lean, s * .05, .02)], [.022, .013, .011], legs, n=6); m.ball(.02, (.03 + lean, s * .05, knee), legs, sub=1)
        for a in (-.5, 0, .5): m.rod((lean - .01, s * .05, .014), (lean - .01 + .1 * cos(a), s * .05 + .1 * sin(a), .008), .008, legs, n=4)
    if name == 'qarqara':
        m.rod((hx + .06, 0, hz), (hx + .3, 0, hz - .035), .02, beak, r2=.003, n=7); m.tube([(hx - .03, 0, hz + .03), (hx - .14, 0, hz + .02), (hx - .22, 0, hz - .04)], [.012, .008, .002], 0x2b3038, n=5)
    else:
        m.tube([(hx + .06, 0, hz), (hx + .13, 0, hz - .02), (hx + .16, 0, hz - .06)], [.027, .026, .022], beak, n=8); m.tube([(hx + .16, 0, hz - .06), (hx + .165, 0, hz - .1), (hx + .15, 0, hz - .135)], [.022, .017, .004], tip, n=8)
    return m


def qorbobo():
    """Qor odam: qo'lda dumalatilgan sharlar, to'qilgan sharf, sabzi burun, eski shlyapa."""
    m = Model('qorbobo', .7, dark=.5)
    for r, z, s in ((.47, .4, 1), (.335, 1.0, 5), (.235, 1.45, 9)):
        b = m.ball(r, (0, 0, z), lambda x, y, z: mix(0xa9bad6, 0xf4f8ff, (z % 5) / 1.1), sub=4 if r > .4 else 3, squash=(1, 1, .93)); rough(b, r * .06, .3, s); rough(b, .012, .09, s)
    b = m.ball(.66, (0, 0, -.02), 0xdfe8f6, sub=3, squash=(1.15, 1.05, .2)); rough(b, .06, .3, 3)
    m.lathe([(.036, 0), (.034, .05), (.037, .06), (.026, .14), (.028, .15), (.014, .24), (0, .29)], (0, -.21, 1.46), 0xe0701f, n=9, m=Matrix.Rotation(pi / 2 + .08, 4, 'X'))
    coal = 0x17181c
    for x in (-.085, .085): m.ball(.027, (x, -.205, 1.54), coal, sub=1)
    for i in range(6): a = -.62 + i * .248; m.ball(.015, (sin(a) * .13, -.205 + .02 * abs(sin(a)), 1.4 - cos(a) * .055), coal, sub=1)
    for i, z in enumerate((.86, 1.0, 1.14)): m.ball(.03, (0, -.325 + abs(i - 1) * .025, z), coal, sub=1, squash=(1, .6, 1))
    red = lambda x, y, z: lin(0xf0e6d6 if int((x * 9 + y * 3 + z * 14) + 40) % 4 == 0 else 0xb5332a)
    m.lathe([(.25, -.05), (.285, -.03), (.29, .02), (.26, .055), (.2, .05)], (0, 0, 1.26), red, n=36, fold=lambda a, z: 1 + .025 * sin(a * 18))
    m.box(.12, .045, .42, (.14, -.33, 1.04), red, bevel=.015, rot=Matrix.Rotation(.08, 4, 'Y'), cut=.06); m.box(.11, .045, .32, (.03, -.35, 1.08), red, bevel=.015, rot=Matrix.Rotation(-.12, 4, 'Y'), cut=.06)
    for i in range(5): m.rod((.1 + i * .022, -.33, .84), (.095 + i * .024, -.33, .77), .007, 0xf0e6d6, n=4)
    tilt = Matrix.Rotation(.13, 4, 'Y')
    m.lathe([(0, 0), (.31, 0), (.32, .015), (.3, .035), (.19, .04), (.18, .1), (.185, .29), (.175, .31), (0, .31)], (0, 0, 1.61), 0x262a33, n=24, m=tilt); m.lathe([(.187, .05), (.19, .055), (.19, .1), (.187, .105)], (0, 0, 1.61), 0xb5332a, n=24, m=tilt)
    for s in (-1, 1):
        a, b = Vector((s * .29, 0, 1.08)), Vector((s * .78, -.06, 1.36)); m.tube([a, a.lerp(b, .5) + Vector((0, 0, .03)), b], [.024, .018, .012], 0x4f3a28, n=6)
        for d in ((.1, -.05, .12), (.13, .03, .02), (.02, .05, .13)): m.rod(b - Vector((s * .02, 0, .01)), b + Vector((s * d[0], d[1], d[2])), .009, 0x4f3a28, r2=.004, n=5)
    return m


def koza():
    """Sopol ko'za: bo'rtma belbog', koshin naqsh va ikki dasta."""
    m = Model('koza', .35, dark=.35)
    def clay(x, y, z): return lin(TEAL if .33 < z < .42 else CREAM if .31 < z < .44 else 0xb9683f if (z * 40) % 2 < 1 else 0xad5f39)
    m.lathe([(0, .02), (.12, 0), (.145, .02), (.2, .1), (.25, .2), (.27, .298), (.272, .308), (.272, .312), (.277, .328), (.278, .332), (.278, .418), (.277, .422), (.27, .438), (.27, .442), (.264, .456), (.23, .54), (.16, .62), (.115, .67), (.1, .72), (.105, .76), (.15, .79), (.155, .81), (.13, .815), (.085, .76), (.08, .68), (0, .6)], (0, 0, 0), clay, n=28)
    for i in range(12): a = 2 * pi * i / 12; m.star(.036, (.281 * cos(a), .281 * sin(a), .375), CREAM, n=4, inner=.5, depth=.012, m=Matrix.Rotation(a + pi / 2, 4, 'Z'))
    for s in (-1, 1): m.tube([(s * .1, 0, .74), (s * .2, 0, .75), (s * .25, 0, .66), (s * .225, 0, .54)], [.02, .022, .022, .028], 0x9c5533, n=7)
    return m


def garam():
    """G'aram: poyalari har yoqqa chiqqan, tepasi yog'och bilan bostirilgan."""
    m = Model('garam', 1.2, dark=.4)
    b = m.lathe([(1.35, -.1), (1.62, .25), (1.6, .7), (1.38, 1.25), (1.0, 1.75), (.5, 2.15), (.12, 2.32), (0, 2.33)], (0, 0, 0), lambda x, y, z: mix(0x99773a, 0xe3c274, z / 2 + .1 * sin(z * 17 + x * 3)), n=30, angle=80); rough(b, .2, .5, 2); rough(b, .09, .16, 4)
    bm = bmesh.new()
    for i in range(260):
        z = 2.2 * rng.random() ** 1.2; a = rng.uniform(0, 2 * pi); r = np.interp(z, [0, .25, .7, 1.25, 1.75, 2.2], [1.5, 1.6, 1.58, 1.36, .98, .42]); p = Vector((r * cos(a), r * sin(a), z)); o = Vector((cos(a), sin(a), 0)); s = Vector((-sin(a), cos(a), 0))
        d = (o * .5 + s * rng.uniform(-1, 1) + Vector((0, 0, rng.uniform(-1.4, .2)))).normalized() * rng.uniform(.22, .42); w = s * .016 + Vector((0, 0, .012))
        q = [bm.verts.new(v) for v in (p - w, p + w, p + d + o * .05)]; bm.faces.new(q); bm.faces.new([bm.verts.new(v.co) for v in q[::-1]])
    m.add(bm, 0xf0d48c, ao=.5, angle=180)
    for a in (.4, 1.9, 3.6, 5.1): m.rod((.12 * cos(a), .12 * sin(a), 2.5), (1.32 * cos(a), 1.32 * sin(a), 1.32), .035, 0x6a5136, n=6)
    m.rod((0, 0, 1.9), (.03, 0, 2.85), .045, 0x5b4630, r2=.03, n=7)
    return m


def uyalar():
    """Asalari uyalari: taxta quti, tunuka tom, uchish taxtasi va oyoqchalar."""
    m = Model('uyalar', .5, dark=.36)
    for i, (x, c) in enumerate(((-1.05, 0x3f7fb4), (0, 0xe0b03a), (1.05, 0xe4e0d4))):
        z = .32 + (i % 2) * .05
        for dx in (-.25, .25):
            for dy in (-.22, .22): m.box(.055, .055, z + .02, (x + dx, dy, z / 2), 0x6a5136, bevel=.01)
        m.box(.72, .66, .04, (x, 0, z), 0x8b7a5c, bevel=.01)
        for q in range(2):
            m.box(.62, .56, .235, (x, 0, z + .145 + q * .245), c, bevel=.014)
            m.box(.2, .02, .035, (x, -.287, z + .19 + q * .245), 0x4a3d2c, bevel=.008)
            for s in (-1, 1): m.box(.02, .2, .035, (x + s * .317, 0, z + .19 + q * .245), 0x4a3d2c, bevel=.008)
        m.box(.4, .03, .035, (x, -.283, z + .05), 0x18120c); m.box(.44, .16, .02, (x, -.36, z + .028), 0x9c8a68, bevel=.006)
        m.box(.7, .64, .07, (x, 0, z + .545), 0xb2b8bb, bevel=.016); m.box(.74, .68, .02, (x, 0, z + .505), 0x8f9699, bevel=.006)
        if i == 1: m.ball(.1, (x + .12, .05, z + .62), 0x7d7a72, sub=2, squash=(1.3, 1, .7))
    return m


def otov():
    """O'tov: kigiz devor, bog'ich arqonlar, naqshli belbog', ochiq o'yma eshik, tepasida chang'aroq."""
    m = Model('otov', 1.6, dark=.36, cut=1.2); R = 2.4
    from math import atan2 as math_atan
    felt = lambda x, y, z: tuple(v * (.9 + .1 * sin(math_atan(y, x) * 15 + z * 2)) for v in mix(0xc9bca2, 0xf2ebdb, z / 1.4))
    gap = .34
    b = m.lathe([(R, 0), (R + .03, .5), (R + .05, 1.0), (R + .02, 1.7)], (0, 0, 0), felt, n=40, turn=2 * pi - gap * 2, start=-pi / 2 + gap, fold=lambda a, z: 1 + .008 * sin(a * 22), cut=9)
    m.lathe([(R + .02, 1.68), (R + .14, 1.66), (R + .12, 1.76), (2.02, 2.3), (1.45, 2.74), (.85, 3.08), (.5, 3.24), (.42, 3.22)], (0, 0, 0), felt, n=48, fold=lambda a, z: 1 + .012 * sin(a * 16) * (z < 3), cut=9)
    m.lathe([(1.9, .0), (.1, .01)], (0, 0, .02), 0x7d2b25, n=24, cut=9)
    # Belbog'lar va arqon.
    def band(z, h, r, c): m.lathe([(r - .06, z), (r, z), (r, z + h), (r - .06, z + h)], (0, 0, 0), c, n=44, turn=2 * pi - gap * 2, start=-pi / 2 + gap, cut=9)
    band(1.3, .32, R + .09, 0xa5322a); band(1.27, .05, R + .11, GOLD); band(1.6, .05, R + .11, GOLD); band(.12, .12, R + .07, 0x7a4a2c); band(.72, .035, R + .09, 0x8a6a48)
    for i in range(26):
        a = -pi / 2 + gap + .1 + (2 * pi - gap * 2 - .2) * i / 25; p = ((R + .13) * cos(a), (R + .13) * sin(a), 1.46); m.star(.115, p, CREAM if i % 2 else 0x23456f, n=4, inner=.55, depth=.03, m=Matrix.Rotation(a + pi / 2, 4, 'Z'))
    for i in range(12):
        a = 2 * pi * i / 12 + .26; P = [(r * cos(a + t), r * sin(a + t), z) for r, z, t in ((.9, 3.09, 0), (1.5, 2.75, .04), (2.06, 2.33, .08), (R + .15, 1.76, .12))]
        m.tube(P, .022, 0x8a6a48, n=5, cut=9)
        # Tom etagidagi uchburchak naqsh.
        a = 2 * pi * i / 12; o = Vector((cos(a), sin(a), 0)); m.star(.2, o * 2.2 + Vector((0, 0, 2.17)), 0xa5322a, n=6, inner=.55, depth=.05, m=Matrix.Rotation(a + pi / 2, 4, 'Z') @ Matrix.Rotation(-.9, 4, 'X'))
    m.lathe([(.4, 3.2), (.52, 3.18), (.55, 3.27), (.47, 3.34), (.4, 3.3)], (0, 0, 0), 0x7a3a24, n=24, cut=9)
    for i in range(4):
        a = pi * i / 4 + .3; m.tube([(-.46 * cos(a), -.46 * sin(a), 3.3), (0, 0, 3.46), (.46 * cos(a), .46 * sin(a), 3.3)], .024, 0x7a3a24, n=5)
    # Eshik kesagi va ikki ochiq tavaqa.
    y = -R - .02
    for s in (-1, 1):
        m.box(.17, .3, 2.0, (s * .72, y, 1.0), 0x7a3f24, bevel=.025)
        for i in range(5): m.star(.06, (s * .72, y - .15, .3 + i * .36), GOLD, n=4, inner=.55, depth=.02)
        h = Matrix.Rotation(s * -.55, 4, 'Z'); c = Vector((s * .82, y - .14, 0)); d = h @ Vector((s * .3, 0, 0))
        def on(w, th, hh, z, col, off=0): m.box(w, th, hh, c + d + h @ Vector((0, off, 0)) + Vector((0, 0, z)), col, bevel=.015, rot=h)
        on(.56, .06, 1.78, .98, 0x8d4f2c); on(.4, .03, .66, 1.42, 0xa9683c, -.04); on(.4, .03, .66, .56, 0xa9683c, -.04)
        for z in (1.42, .56): m.star(.15, c + d + h @ Vector((0, -.06, 0)) + Vector((0, 0, z)), GOLD, depth=.02, m=h)
    m.box(1.75, .36, .2, (0, y, 2.06), 0xa5322a, bevel=.03); m.box(1.3, .34, .1, (0, y, .05), 0x6a3d22, bevel=.02)
    for i in range(5): m.star(.075, (-.6 + i * .3, y - .18, 2.06), CREAM, n=4, inner=.55, depth=.02)
    return m


PIV = 3.4


def asos():
    """Neft chayqagichining turg'un qismi: rama, tayanch, reduktor, posangi, motor va quduq boshi."""
    m = Model('asos', .9, dark=.36); steel, dark, red = 0x4a5257, 0x2b3034, 0xb0441f
    for y in (-.72, .72):
        m.box(6.3, .07, .24, (-.2, y, .16), steel, bevel=.012)
        for z in (.05, .27): m.box(6.3, .24, .04, (-.2, y, z), steel, bevel=.01)
    for x in (-3.1, -1.6, .1, 1.3, 2.7): m.box(.16, 1.5, .16, (x, 0, .16), dark, bevel=.012)
    for y in (-1, 1):
        for x in (1.05, -.95): m.tube([(x, y * .7, .28), (0, y * .2, PIV - .12)], .075, 0xd9a01e, n=8)
        for t in (.3, .6): m.rod((1.05 * (1 - t), y * (.7 - .5 * t), .28 + t * 3), (-.95 * (1 - t), y * (.7 - .5 * t), .28 + t * 3), .035, 0xd9a01e, n=6)
    for x in (1.05, -.95):
        for t in (.25, .55): m.rod((x * (1 - t), .7 - .5 * t, .28 + t * 3), (x * (1 - t), -(.7 - .5 * t), .28 + t * 3), .035, 0xd9a01e, n=6)
    for i in range(9): t = .08 + i * .1; m.rod((1.13 * (1 - t), .15, .28 + t * 3), (1.13 * (1 - t), -.15, .28 + t * 3), .016, dark, n=5)
    m.box(.5, .62, .16, (0, 0, PIV - .12), dark, bevel=.03); m.rod((0, -.4, PIV), (0, .4, PIV), .11, dark, n=14)
    # Reduktor va posangili krivoship.
    m.box(1.2, .8, .95, (-2.2, 0, .85), steel, bevel=.08); m.box(1.3, .5, .1, (-2.2, 0, .92), dark, bevel=.02); m.box(1.5, .9, .22, (-2.2, 0, .38), dark, bevel=.03); m.rod((-2.2, -.66, 1.05), (-2.2, .66, 1.05), .1, dark, n=12)
    for y in (-.6, .6):
        m.slab([(-2.55, .72), (-2.0, .72), (-1.98, 1.3), (-2.1, 1.9), (-2.45, 1.92), (-2.6, 1.3)], .12, (0, y - .06, 0), red, bevel=.02)
        m.lathe([(0, -.07), (.42, -.07), (.46, -.04), (.46, .04), (.42, .07), (0, .07)], (-2.28, y, 1.55), red, n=20, turn=2 * pi, m=Matrix.Rotation(pi / 2, 4, 'X'))
    # Motor va tasma g'ilofi.
    m.rod((-3.05, -.38, .72), (-3.05, .3, .72), .27, 0x2f6f8c, n=18, bevel=.02)
    for i in range(7): m.lathe([(.27, 0), (.295, 0), (.295, .02), (.27, .02)], (-3.05, -.28 + i * .08, .72), 0x2f6f8c, n=18, m=Matrix.Rotation(-pi / 2, 4, 'X'))
    m.box(.5, .5, .2, (-3.05, 0, .38), dark, bevel=.02); m.slab([(-3.3, .5), (-2.7, .48), (-1.85, .75), (-1.8, 1.3), (-2.4, 1.4), (-3.25, 1.0)], .1, (0, .46, 0), 0xd9a01e, bevel=.03)
    # Quduq boshi: flanetslar, klapan va yaltiroq shtok.
    for r, z0, z1 in ((.3, 0, .1), (.17, .1, .5), (.27, .5, .58), (.13, .58, .95), (.21, .95, 1.02), (.09, 1.02, 1.3)): m.rod((2.86, 0, z0), (2.86, 0, z1), r, steel if r < .2 else dark, n=14)
    for y in (-1, 1): m.rod((2.86, 0, .76), (2.86, y * .5, .76), .06, steel, n=10); m.lathe([(.14, -.012), (.16, 0), (.14, .012), (.125, 0), (.14, -.012)], (2.86, y * .56, .76), red, n=16, m=Matrix.Rotation(pi / 2, 4, 'X')); m.rod((2.73, y * .56, .76), (2.99, y * .56, .76), .012, red, n=5)
    m.rod((2.86, 0, 1.3), (2.86, 0, 2.6), .028, 0xb9c0c5, n=8)
    m.tube([(2.86, -.5, .76), (2.86, -.95, .74), (2.86, -1.1, .5), (2.86, -1.1, -.1)], .055, steel, n=8)
    return m


def tosin():
    """Chayqagichning tebranadigan to'sini: bo'yog'ini o'yin beradi, shuning uchun och kulrang."""
    m = Model('tosin', .7, floor=False, dark=.4); c, dark = 0xf2f2f2, 0x55585c
    m.box(5.0, .07, .34, (-.05, 0, PIV + .22), c); 
    for z in (.04, .4): m.box(5.0, .26, .045, (-.05, 0, PIV + z), c, bevel=.008)
    for i in range(6): m.box(.03, .22, .32, (-2.1 + i * .82, 0, PIV + .22), c)
    # Ot kallasi: old yuzi markazi tayanchda bo'lgan yoy.
    R = 2.86; arc = [(R * cos(a), PIV + .1 + R * sin(a)) for a in [-.42 + i * .84 / 12 for i in range(13)]]
    m.slab(arc + [(2.35, PIV + .62), (2.2, PIV + .3), (2.2, PIV + .02), (2.4, PIV - .75)], .3, (0, -.15, 0), c, bevel=.03)
    for y in (-.1, .1): m.tube([(x + .02, y, z) for x, z in arc[::-1]] + [(R + .02 - .02, y * .6, 1.95)], .016, dark, n=5)
    m.box(.12, .34, .1, (R - .02, 0, 1.95), dark, bevel=.02)
    m.box(.5, .5, .12, (0, 0, PIV - .02), dark, bevel=.02); m.box(.18, 1.35, .18, (-2.3, 0, PIV + .02), dark, bevel=.03)
    for y in (-.58, .58): m.rod((-2.3, y, PIV + .02), (-2.28, y, 1.5), .05, c, n=10); m.rod((-2.28, y - .07, 1.5), (-2.28, y + .07, 1.5), .11, dark, n=12)
    m.box(.5, .32, .3, (-2.62, 0, PIV + .22), dark, bevel=.04)
    return m


def kanistr():
    """Qizil benzin kanistri: uch dastali, yonida presslangan X, qiya og'zi qopqoqli. Markazi o'rtasida."""
    m = Model('kanistr', .3, floor=False, dark=.55); red, deep = 0xe0201b, 0xb31512
    out = [(-.27, -.36), (.27, -.36), (.29, -.33), (.29, .18), (.17, .33), (-.26, .33), (-.29, .3), (-.29, -.33)]
    m.slab(out, .2, (0, -.1, 0), red, bevel=.03, seg=3)
    m.tube([(x * 1.012, 0, z * 1.012) for x, z in out + out[:1]], .016, deep, n=6, cap=False)
    for s in (-1, 1):
        r = Matrix.Rotation(pi if s > 0 else 0, 4, 'Z'); f = -.1
        for a in (-1, 1): m.box(.58, .024, .05, r @ Vector((0, f - .004, -.05)), 0xf4f1ea, bevel=.01, rot=r @ Matrix.Rotation(a * .82, 4, 'Y'))
        P = [(-.22, f - .005, -.29), (.22, f - .005, -.29), (.22, f - .005, .16), (.13, f - .005, .25), (-.22, f - .005, .25), (-.22, f - .005, -.29)]
        m.tube([r @ Vector(p) for p in P], .014, red, n=6, cap=False)
    for y in (-.065, 0, .065): m.tube([(-.2, y, .32), (-.19, y, .41), (-.15, y, .435), (.02, y, .435), (.06, y, .41), (.07, y, .32)], .017, red, n=7)
    n = Vector((.64, 0, .77)); p = Vector((.235, 0, .27)); m.rod(p, p + n * .07, .062, red, n=16); m.rod(p + n * .06, p + n * .13, .072, 0x1b1c1f, n=16, bevel=.01); m.box(.05, .03, .12, p + n * .14 + Vector((-.03, 0, 0)), 0xb9c0c5, bevel=.008, rot=n.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Rotation(pi / 2, 4, 'Y'))
    return m


def otboynik():
    """Yo'l chetidagi po'lat to'siq, 4 metr: to'lqinli tasma, ustuncha, qistirma va boltlar."""
    m = Model('otboynik', .35, dark=.42); L = 2.01
    wave = [(.0, .355), (-.012, .375), (-.062, .405), (-.062, .455), (-.004, .495), (-.004, .535), (-.062, .575), (-.062, .625), (-.012, .655), (.0, .675)]
    bm = bmesh.new(); rows = [[bm.verts.new((x, y, z)) for y, z in wave] for x in (-L, -1, 0, 1, L)]
    for a, b in zip(rows, rows[1:]):
        for i in range(len(wave) - 1): bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum((f.normal.y * f.calc_area() for f in bm.faces)) > 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    back = bmesh.new()
    rows = [[back.verts.new((x, y + .012, z)) for y, z in wave] for x in (-L, L)]
    for i in range(len(wave) - 1): back.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
    m.add(bm, 0xbcc3c8, angle=50); m.add(back, 0x868d92, angle=50)
    for x in (-1, 1):
        for y in (.09, .19): m.box(.1, .012, .84, (x, y, .27), 0x858c91)
        m.box(.012, .1, .84, (x, .14, .27), 0x757c81); m.box(.09, .1, .2, (x, .045, .515), 0x6a7176, bevel=.008)
        m.rod((x, -.02, .515), (x, .0, .515), .02, 0x5d6469, n=6)
    for z in (.43, .6):
        for dx in (-.06, .06): m.rod((dx, -.076, z), (dx, -.05, z), .014, 0x6a7176, n=6)
    m.box(.012, .008, .31, (.13, -.03, .515), 0x9aa2a8)
    m.box(.07, .035, .07, (0, -.022, .515), 0x31363a, bevel=.008)
    return m


def toskich():
    """Beton to'siq, 3,1 metr: pastida ko'targich o'yig'i, tepasida ilgaklar, qizil-oq belgi."""
    m = Model('toskich', .4, dark=.4); c = lambda x, y, z: mix(0x74787f, 0xb4b7bb, z / .8 + .05 * sin(x * 7) * sin(z * 19))
    prof = [(-.3, 0), (.3, 0), (.3, .07), (.17, .3), (.095, .78), (.075, .8), (-.075, .8), (-.095, .78), (-.17, .3), (-.3, .07)]
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((-1.53, y, z)) for y, z in prof]); g = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(3.06, 0, 0), verts=[v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m.add(bm, c, bevel=.012, seg=1, cut=.55)
    for x in (-.85, .85):
        for s in (-1, 1): m.box(.36, .02, .075, (x, s * .297, .035), 0x24262a)
        m.tube([(x - .07, 0, .79), (x - .06, 0, .86), (x + .06, 0, .86), (x + .07, 0, .79)], .012, 0x4c5156, n=5)
    for i in range(6): m.box(.17, .012, .1, (-.425 + i * .17, -.123, .565), 0xc2332a if i % 2 else 0xe9e6df, rot=Matrix.Rotation(-.155, 4, 'X'))
    for s in (-1, 1): m.box(.05, .14, .5, (s * 1.535, 0, .42), 0x3f4348)
    return m


def panjara():
    """Yog'och panjara, 4 metr: yo'nilgan ustun va sal qiyshiq to'sinlar."""
    m = Model('panjara', .4, dark=.4)
    def log(a, b, r, c, seed):
        a, b = Vector(a), Vector(b); P = [a.lerp(b, i / 6) + Vector((0, .012 * sin(seed + i * 1.9), .016 * sin(seed * 2 + i * 1.3))) for i in range(7)]; P[0], P[-1] = a, b
        m.tube(P, [r * (1 + .09 * sin(seed + i * 2.3)) for i in range(7)], c, n=8)
    for x in (-2, 0):
        log((x, .02, -.3), (x, .02, 1.02), .07, 0x8a6a48, x + 1); m.lathe([(.07, 0), (.045, .06), (0, .075)], (x, .02, 1.02), 0xa9865c, n=8)
    log((-2.03, -.05, .8), (2.03, -.05, .8), .047, 0xa9835a, 2); log((-2.03, -.05, .46), (2.03, -.05, .46), .05, 0x9c774f, 5)
    for x in (-2, 0):
        for z in (.8, .46): m.tube([(x - .075, -.03, z - .07), (x - .03, -.105, z), (x + .075, -.03, z + .07)], .011, 0x5a4632, n=5)
    return m


def quvur():
    """Zavod quvurlari, 6 metr: flanetslar, boltlar, jo'mrak va temir tayanch. Uchlari keyingisiga ulanadi."""
    m = Model('quvur', .6, dark=.34); L = 3.02
    pipes = ((.3, .95, 0, 0x7d8387), (.17, 1.0, -.52, 0x94492c), (.12, 1.52, .1, 0xb09a3a))
    for r, z, y, c in pipes:
        bm = bmesh.new(); n = 18 if r > .2 else 12; rows = [[bm.verts.new((x, y + r * cos(2 * pi * i / n), z + r * sin(2 * pi * i / n))) for i in range(n)] for x in (-L, -1.5, 0, 1.5, L)]
        for a, b in zip(rows, rows[1:]):
            for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
        m.add(bm, c, angle=60)
        for x in ((1.2, -1.0) if r > .2 else (.6,)):
            for d in (-.045, .045): m.rod((x + d - .035, y, z), (x + d + .035, y, z), r * 1.27, 0x565d62, n=18, bevel=.008, seg=1)
            for i in range(8): a = 2 * pi * i / 8; q = Vector((0, r * 1.14 * cos(a), r * 1.14 * sin(a))); m.rod(Vector((x - .1, y, z)) + q, Vector((x + .1, y, z)) + q, .017, 0x9aa2a8, n=5)
    # Jo'mrak.
    m.rod((-.0, 0, 1.2), (0, 0, 1.36), .1, 0x565d62, n=12); m.rod((0, 0, 1.3), (0, -.02, 1.86), .025, 0x9aa2a8, n=7); m.lathe([(.15, 0), (.175, .018), (.15, .036), (.13, .018), (.15, 0)], (0, -.02, 1.8), 0xc2332a, n=20)
    for a in (0, pi / 2): m.rod((-.15 * cos(a), -.02 - .15 * sin(a), 1.818), (.15 * cos(a), -.02 + .15 * sin(a), 1.818), .012, 0xc2332a, n=5)
    for y in (.38, -.78):
        for d in (-.055, .055): m.box(.014, .13, 1.5, (-2.4 + d, y, .45), 0x3b4146)
        m.box(.1, .014, 1.5, (-2.4, y, .45), 0x343a3e); m.box(.26, .26, .05, (-2.4, y, -.02), 0x4a5055, bevel=.01)
    m.box(.16, 1.42, .12, (-2.4, -.2, .62), 0x3b4146, bevel=.012); m.rod((-2.4, .36, .12), (-2.4, -.76, .58), .025, 0x3b4146, n=6); m.rod((-2.4, .1, 1.18), (-2.4, .1, 1.42), .04, 0x3b4146, n=6)
    for r, z, y, _ in pipes[:2]: m.lathe([(r + .004, -.04), (r + .022, -.04), (r + .022, .04), (r + .004, .04)], (-2.4, y, z), 0x9aa2a8, n=16, m=Matrix.Rotation(pi / 2, 4, 'Y'))
    return m


# ——— Garaj jihozlari

def shina():
    """Yotgan g'ildirak: protektori o'yilgan shina va besh kegayli disk. Balandligi 22 sm."""
    m = Model('shina', .25, dark=.4); n = 40; rub = 0x24262a
    prof = [(.215, .03), (.24, .012), (.3, .008), (.345, .03), (.365, .06), (.37, .112), (.365, .164), (.345, .194), (.3, .216), (.24, .212), (.215, .194)]
    m.lathe(prof, (0, 0, 0), rub, n=n, angle=40)
    for z, tilt in ((.055, .4), (.112, 0), (.169, -.4)):
        for i in range(n // 1): a = 2 * pi * (i + (.5 if z == .112 else 0)) / n; m.box(.018, .034, .046, (.372 * cos(a), .372 * sin(a), z), rub, rot=Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(tilt, 4, 'X'))
    al = 0xc3c9ce
    m.lathe([(.222, .2), (.212, .206), (.2, .19), (.195, .05), (.212, .02), (.222, .026)], (0, 0, 0), al, n=32, finish='metal'); m.lathe([(0, .06), (.196, .06)], (0, 0, 0), 0x17191c, n=20)
    m.lathe([(0, .19), (.03, .19), (.05, .175), (.055, .13)], (0, 0, 0), al, n=18, finish='metal')
    for i in range(5):
        a = 2 * pi * i / 5
        for s in (-1, 1): m.tube([(.045 * cos(a), .045 * sin(a), .165), (.12 * cos(a + s * .1), .12 * sin(a + s * .1), .178), (.205 * cos(a + s * .19), .205 * sin(a + s * .19), .185)], [.018, .014, .016], al, n=6, finish='metal')
        m.rod((.036 * cos(a + .63), .036 * sin(a + .63), .16), (.036 * cos(a + .63), .036 * sin(a + .63), .188), .006, 0x44494e, n=6)
    return m


def bochka():
    """200 litrli temir bochka: ikki qovurg'a, qayrilgan gardish, tiqinlar. Rangini o'yin beradi."""
    m = Model('bochka', .4, dark=.4); c = 0xf0f0f0; R = .285
    prof = [(0, .02), (R - .02, .02), (R - .015, 0), (R + .008, 0), (R + .01, .02), (R, .035)]
    for z in (.29, .57): prof += [(R, z - .035), (R + .014, z - .012), (R + .014, z + .012), (R, z + .035)]
    prof += [(R, .83), (R + .01, .845), (R + .008, .865), (R - .015, .865), (R - .02, .84), (0, .84)]
    m.lathe(prof, (0, 0, 0), c, n=32, angle=40)
    m.rod((.17, 0, .84), (.17, 0, .862), .035, 0x8a8a8a, n=12); m.rod((-.18, .03, .84), (-.18, .03, .856), .02, 0x8a8a8a, n=10)
    return m


def sandiq():
    """G'ildirakli asboblar javoni: beshta tortma, tepasida kalitlar va bolg'a. Tanasining rangini o'yin beradi."""
    m = Model('sandiq', .4, dark=.4); c = 0xf0f0f0
    m.box(.95, .5, .86, (0, 0, .55), c, bevel=.02)
    for i, (z, h) in enumerate(((.24, .2), (.43, .15), (.585, .13), (.72, .11), (.84, .11))):
        m.box(.87, .03, h - .012, (0, -.255, z), c, bevel=.01); m.tube([(-.33, -.275, z + h * .22), (-.33, -.3, z + h * .22), (.33, -.3, z + h * .22), (.33, -.275, z + h * .22)], .009, 0xd6dbdf, n=6, finish='metal')
    m.box(.99, .54, .035, (0, 0, 1.0), 0x26282b, bevel=.012); m.box(.95, .03, .06, (0, .25, 1.04), 0x26282b, bevel=.01)
    for x in (-.38, .38):
        for y in (-.17, .17): m.rod((x - .02, y, .055), (x + .02, y, .055), .055, 0x1a1b1d, n=14); m.box(.07, .07, .05, (x, y, .115), 0x8d9398, bevel=.008)
    m.tube([(.48, -.17, .8), (.56, -.17, .82), (.56, .17, .82), (.48, .17, .8)], .013, 0xd6dbdf, n=7, finish='metal')
    for i in range(4): m.rod((-.36 + i * .07, -.14, 1.027), (-.34 + i * .07, .1 - i * .02, 1.027), .009, 0xd6dbdf, n=6, finish='metal'); m.lathe([(.012, -.007), (.021, -.007), (.021, .007), (.012, .007), (.012, -.007)], (-.36 + i * .07, -.15, 1.027), 0xd6dbdf, n=10, finish='metal')
    m.rod((.08, -.1, 1.035), (.33, .04, 1.035), .015, 0x9a7a4a, n=8); m.box(.045, .12, .045, (.08, -.1, 1.04), 0x55595e, bevel=.008, rot=Matrix.Rotation(.5, 4, 'Z'))
    return m


def tapchan():
    """Tapchan: o'yma panjara, ko'rpachalar, xontaxtada choynak, piyola, non va meva. 2,3 × 1,35 metr."""
    m = Model('tapchan', .5, dark=.36); wood, deep = 0x9a6236, 0x6f4223
    for x in (-1.08, 1.08):
        for y in (-.6, .6): m.lathe([(.06, 0), (.065, .05), (.04, .09), (.06, .18), (.062, .3), (.045, .36), (.065, .42)], (x, y, 0), deep, n=12)
        m.lathe([(.05, .5), (.05, .6), (.035, .64), (.05, .74), (.035, .9), (.05, .98), (.05, 1.04), (.065, 1.08), (.03, 1.12), (.045, 1.17), (0, 1.22)], (x, .6, 0), deep, n=12)
    m.box(2.3, 1.35, .12, (0, 0, .47), wood, bevel=.02)
    for i in range(11): m.star(.045, (-1.0 + i * .2, -.677, .47), GOLD if i % 2 else 0x7d4a28, n=4, inner=.6, depth=.012)
    m.box(2.2, .06, .07, (0, .6, 1.02), wood, bevel=.015); m.box(2.2, .05, .05, (0, .6, .62), wood, bevel=.012)
    for i in range(12): m.lathe([(.017, .64), (.028, .72), (.014, .8), (.028, .9), (.017, 1.0)], (-.96 + i * .175, .6, 0), wood, n=8)
    # Ko'rpachalar: qavilgan, uch tomonda.
    def quilt(cx, cy, w, d, cols):
        bm = bmesh.new(); nx, ny = max(4, round(w / .06)), max(4, round(d / .06)); g = []
        for j in range(ny + 1):
            row = []
            for i in range(nx + 1):
                u, v = i / nx * 2 - 1, j / ny * 2 - 1; e = max(0, 1 - max(abs(u), abs(v)) ** 10); row.append(bm.verts.new((cx + u * w / 2, cy + v * d / 2, .535 + .085 * e ** .5 + .012 * abs(sin(i * pi / 3)) * e)))
            g.append(row)
        for a, b in zip(g, g[1:]):
            for i in range(nx): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        long = w > d; m.add(bm, lambda x, y, z: lin(cols[int(((x if long else y) + 5) / .115) % len(cols)]), angle=70, cut=9)
    a, b = (0xa3182c, 0xe2a72c, 0x1d6f7c, 0xf2e6cf, 0x5a2070), (0x1d6f7c, 0xf2e6cf, 0xa3182c, 0xe2a72c)
    quilt(0, .38, 2.16, .42, a); quilt(-.86, -.22, .46, .74, b); quilt(.86, -.22, .46, .74, b)
    for x, c in ((-.7, 0xa3182c), (.02, 0x1d6f7c), (.74, 0xe2a72c)): m.ball(.21, (x, .47, .78), c, sub=3, squash=(1.35, .5, .8), rot=Matrix.Rotation(.25, 4, 'X')); m.star(.09, (x, .355, .79), CREAM, n=8, inner=.6, depth=.012, m=Matrix.Rotation(.25, 4, 'X'))
    # Xontaxta va dasturxon.
    for x in (-.27, .27):
        for y in (-.4, -.04): m.box(.05, .05, .2, (x, y, .63), deep, bevel=.01)
    m.box(.68, .5, .04, (0, -.22, .75), wood, bevel=.012); m.box(.6, .42, .01, (0, -.22, .775), CREAM); 
    for s in (-1, 1): m.box(.6, .03, .012, (0, -.22 + s * .18, .777), 0xa3182c)
    blue = 0x1d4fa0; p = (-.17, -.17, .78)
    m.lathe([(0, 0), (.045, 0), (.075, .04), (.085, .08), (.07, .125), (.04, .145), (.042, .152), (.02, .165), (.012, .18), (0, .187)], p, lambda x, y, z: lin(CREAM if .845 < z < .87 else blue), n=20)
    m.tube([(-.095, -.17, .84), (-.055, -.17, .86), (-.03, -.17, .915)], [.018, .013, .009], blue, n=7); m.tube([(-.24, -.17, .9), (-.29, -.17, .89), (-.29, -.17, .83), (-.245, -.17, .82)], .009, blue, n=6)
    for x, y in ((.02, -.3), (.1, -.12)): m.lathe([(.018, 0), (.022, .008), (.043, .035), (.048, .045), (.043, .043), (.02, .012), (0, .012)], (x, y, .78), 0xf4f1ea, n=14)
    m.lathe([(0, .012), (.05, .012), (.075, .035), (.1, .035), (.115, .015), (.1, 0), (0, 0)], (.2, -.3, .78), 0xd9a65a, n=20)
    m.lathe([(.03, 0), (.08, .02), (.1, .045), (.09, .043), (0, .02)], (.22, -.1, .78), blue, n=16)
    for i in range(6): a = i * 1.05; m.ball(.028, (.22 + cos(a) * .045, -.1 + sin(a) * .045, .835), (0xc0392b, 0xe07b2a, 0x7ea83a)[i % 3], sub=1)
    m.ball(.028, (.22, -.1, .86), 0xc0392b, sub=1)
    return m


def pack(models):
    head, body = {}, bytearray()
    for name, parts in models.items():
        head[name] = []
        for f, (P, N, C, T) in parts.items():
            G = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); M = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)
            big = float(np.abs(G).max()); q = np.round(G / big * 32767).astype(np.int32)
            order = np.lexsort((q[:, 0], q[:, 1], q[:, 2])); back = np.empty_like(order); back[order] = np.arange(len(order)); q, M, C = q[order], M[order], C[order]; T = back[T]
            T = T[np.argsort(T.min(1))]
            for c in range(3):
                d = np.diff(q[:, c], prepend=0).astype(np.int64) & 0xffff; body += (d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes()
            for c in range(3): body += np.round(np.clip(M[:, c], -1, 1) * 127).astype(np.int8).tobytes()
            for c in range(3): body += np.round(np.sqrt(np.clip(C[:, c], 0, 1)) * 255).astype(np.uint8).tobytes()
            t = np.diff(T.reshape(-1), prepend=0).astype(np.int64) & 0xffff
            assert len(P) < 65536
            body += (t & 255).astype(np.uint8).tobytes() + (t >> 8).astype(np.uint8).tobytes()
            head[name].append({'f': f, 'v': len(P), 't': len(T), 's': round(big, 5)})
            print(f'{name:10} {f:6} {len(P):6} uch {len(T):6} uchburchak')
    h = json.dumps(head, separators=(',', ':')).encode()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    data = struct.pack('<I', len(h)) + h + zlib.compress(bytes(body), 9)
    open(OUT, 'wb').write(data); print('jami', len(data) // 1024, 'KB')


def show(models):
    """Ko'rik: har model alohida rasmda."""
    sc = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else sc.render.engine
    sc.render.resolution_x, sc.render.resolution_y = 900, 700; sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (.5, .55, .62, 1)
    sun = bpy.data.objects.new('q', bpy.data.lights.new('q', 'SUN')); sun.data.energy = 2.6; sun.rotation_euler = (.9, .2, -.6); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('k', bpy.data.cameras.new('k')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50; cam.data.clip_end = 500
    tag = {5: (.04, .045, .06), 10: (.1, .1, .1), 15: (.45, .1, .09), 25: (.6, .36, .25), 35: (.03, .02, .015), 45: (.8, .72, .55), 100: (.7, .2, .15)}
    for name, parts in models.items():
        objs, lo, hi = [], np.full(3, 1e9), np.full(3, -1e9)
        for f, (P, N, C, T) in parts.items():
            if name in ('erkak', 'ayol'): C = np.array([np.array(tag[round(c[0] * 100)]) * c[1] for c in C])
            me = bpy.data.meshes.new(name); me.from_pydata(P.tolist(), [], T.tolist()); me.validate(); me.shade_smooth(); me.normals_split_custom_set_from_vertices(N.tolist())
            a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).ravel())
            mt = bpy.data.materials.new(name); mt.use_nodes = True; nt = mt.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'
            nt.links.new(at.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .3 if f == 'metal' else .6; b.inputs['Metallic'].default_value = .8 if f == 'metal' else 0
            me.materials.append(mt); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); objs.append(o); lo = np.minimum(lo, P.min(0)); hi = np.maximum(hi, P.max(0))
        c = Vector((lo + hi) / 2); size = float(np.linalg.norm(hi - lo)); d = Vector((.5, -1, .28)).normalized()
        cam.location = c + d * size * 1.35; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(SHOW, f'b-{name}.png'); bpy.ops.render.render(write_still=True)
        for o in objs: o.hide_render = True


if __name__ == '__main__':
    models = {m.name: m.bake() for m in (peshtoq(), rasta(), odam(False), odam(True), konteyner(), dvigatel(), ventil(),
        qoy(), tuya(), wader('qarqara', .74, 0xf4f6f2, 0xa9b4b8, 0x3a352c, 0xdfa52c, 0), wader('flamingo', 1.12, 0xffb9c4, 0xe06f88, 0xe0738a, 0xf3d9d2, 0x1f1a1e), qorbobo(), koza(), garam(), uyalar(), otov(),
        asos(), tosin(), kanistr(), otboynik(), toskich(), panjara(), quvur(), shina(), bochka(), sandiq(), tapchan())}
    pack(models)
    if SHOW: show(models)
