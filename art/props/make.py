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
        self.parts.append((bm, color if isinstance(color, tuple) else lin(color), finish, angle, ao))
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
            col = np.array(color)[None] * (shade[:, None] if color[0] >= 0 else 1)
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


models = {m.name: m.bake() for m in (peshtoq(), rasta(), odam(False), odam(True), konteyner(), dvigatel(), ventil())}
pack(models)
if SHOW: show(models)
