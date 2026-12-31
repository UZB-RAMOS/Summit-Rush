"""
Mashina yasash asboblari: kuzov hajmlari, kesiklar (oyna, chiroq, panjara), bezaklar va mayda qismlar.
Hamma narsa yarim mashina uchun (z >= 0) yasaladi, narigi yarmi — ko'zgu.
"""
import json
import os
import subprocess
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

from core import X, Y, Z, H, Mesh, Paint, Tab, blur, height, inside, line, pchip, project, rounded, sdf, sheet, smax, smin, smooth, spline, surface_net

HERE = os.path.dirname(os.path.abspath(__file__))
AXIS = {'front': np.array([1.0, 0, 0]), 'rear': np.array([-1.0, 0, 0]), 'side': np.array([0, 0, 1.0]), 'top': np.array([0, 1.0, 0])}


# ——— Yuzalar: xususiyat chiziqlaridan jadval

def side(rows, su=0.11, sv=0.045):
    """Yon yuza: rows — [(balandlik chizig'i, yarim kenglik chizig'i)], pastdan tepaga. Chiziq: son yoki [(x, qiymat)].
    Tekislash keng: nuqtalar orasidagi egrilik sakrasa, eshikda siniq aks chiqardi."""
    return sheet(X, Y, rows, su, sv)


def top(rows, su=0.05, sv=0.04):
    """Tepa yuza: rows — [(z chizig'i, balandlik chizig'i)], o'rtadan chetga."""
    return sheet(X, Z, rows, su, sv, mirror=True)


def face(profile, sweep, low=None, at=(0.0, 0.3), s=0.012):
    """Old yoki orqa yuz. profile — [(y, x)]; sweep — [(z, siljish)]: chetga qarab qancha chekinadi; low — pastdagi siljish."""
    a = blur(pchip(*np.array(sorted(profile), float).T, Y), s)
    up = line(sweep, np.abs(Z), 0.03)
    dn = up if low is None else line(low, np.abs(Z), 0.03)
    t = smooth((Y - at[0]) / (at[1] - at[0]))
    return a[None, :] + up[:, None] * t[None, :] + dn[:, None] * (1 - t[None, :])


def faces(rows, su=0.03, sv=0.02):
    """Old yoki orqa yuz qatorlardan: rows — [(y chizig'i, x chizig'i)], chiziqlar |z| bo'yicha."""
    return sheet(np.abs(Z), Y, rows, su, sv)


def roof(centre, crown, ahead=((0, 0),), behind=((0, 0),), at=(-0.4, 0.4), s=0.05):
    """
    Salon tepasi: old oyna, tom va orqa oyna bitta uzluksiz chiziq (centre). crown — [(z, pasayish)].
    ahead/behind — [(z, siljish)]: old va orqa oyna tepadan qaraganda qancha egik.
    """
    c = line(centre, X, s)
    k = smooth((X - at[0]) / (at[1] - at[0]))
    f, b, d = (line(p, np.abs(Z), 0.03) for p in (ahead, behind, crown))
    out = np.empty((len(X), len(Z)))
    for j in range(len(Z)):
        out[:, j] = np.interp(X + f[j] * k - b[j] * (1 - k), X, c) - d[j]
    return blur(out, 0.012, 0)


class Soft(Paint):
    """Qirra uchi to'r qadamidan (8 mm) kengroq: o'tkirrog'i to'rga tushmay, lakda uzuq-uzuq oq chiziq bo'lib chiqardi."""

    def ridge(self, path, amp, up, down, e=0.024, **k):
        return super().ridge(path, amp, up, down, e, **k)


class Side(Soft):
    """Yon yuza. Eshikdagi botiq yengil bo'ladi: chuqurrog'i lakda ezilgan joyga o'xshab ko'rinardi."""

    def bump(self, path, amp, r, **k):
        return super().bump(path, amp * 0.3 if amp < 0 else amp, r * 1.3 if amp < 0 else r, **k)


def fuller(S, R, rear, k=0.3, c=0.35):
    """
    Orqa qanotni to'ldiradi: o'qdan orqada yon yuza juda erta torayib, mashina qisilgandek ko'rinardi.
    k — yon torayishning, c — dum burchagi qiyaligining olib tashlanadigan ulushi.
    """
    i = int(np.searchsorted(X, rear - 0.05)); j = int(np.searchsorted(X, rear - 0.75))
    S = S.copy()
    t = smooth((X[i] - X[:i]) / 0.18)[:, None]
    S[:i] += (S[i] - S[:i]) * k * t * smooth((X[:i] - (X[j] - 0.9)) / 0.6)[:, None]
    R = R[len(Z) // 2][None] + (R - R[len(Z) // 2][None]) * (1 - c)
    return S, R


def broader(S, F, front, k=0.4, c=0.4):
    """Old qanotni to'ldiradi (fuller kabi, faqat oldi): bamper g'ildirakni yopadi, fara uyaga yopishib qolmaydi."""
    i = int(np.searchsorted(X, front + 0.05))
    S = S.copy()
    t = smooth((X[i:] - X[i]) / 0.18)[:, None] * smooth((front + 1.6 - X[i:]) / 0.6)[:, None]
    S[i:] += (S[i] - S[i:]) * k * t
    m = F[len(Z) // 2][None]
    return S, m + (F - m) * (1 - c)


def draw(a, view):
    """Jadval ustida chizish: side (x, y), top (x, z), front/rear (z, y)."""
    if view == 'side': return Side(a, X, Y)
    if view == 'top': return Soft(a, X, Z, True)
    return Paint(a, Z, Y)


# ——— Kichik geometriya

def tri_normals(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    return n


def crease(V, T, angle=38):
    """Burchagi o'tkir qirralarda normal ajraladi, silliq joyda qo'shiladi."""
    V, T = np.asarray(V, float), np.asarray(T, int)
    fn = tri_normals(V, T)
    fl = fn / (np.linalg.norm(fn, axis=1, keepdims=True) + 1e-15)
    lim = np.cos(np.radians(angle))
    around = [[] for _ in range(len(V))]
    for f, t in enumerate(T):
        for v in t: around[v].append(f)
    out_v, out_n, out_t, seen = [], [], np.empty_like(T), {}
    for f, t in enumerate(T):
        for k, v in enumerate(t):
            near = [g for g in around[v] if fl[g] @ fl[f] > lim]
            n = fn[near].sum(0)
            n = n / (np.linalg.norm(n) + 1e-15)
            key = (v, *np.round(n, 3))
            if key not in seen:
                seen[key] = len(out_v); out_v.append(V[v]); out_n.append(n)
            out_t[f, k] = seen[key]
    return np.array(out_v), np.array(out_n), out_t


def from_bmesh(bm, angle=38):
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.verts.index_update()
    V = np.array([v.co[:] for v in bm.verts])
    T = np.array([[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    return crease(V, T, angle)


def _bevel(bm, bevel, seg):
    if bevel > 0:
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]
        bmesh.ops.bevel(bm, geom=sharp, offset=bevel, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)


def box(w, h, d, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, seg=2):
    """Quti: w — x bo'yicha, h — y, d — z. rot — x, y, z o'qlari atrofida, radian."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    _bevel(bm, bevel, seg)
    m = Matrix.Translation(at) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
    bm.transform(m)
    return from_bmesh(bm)


def prism(poly, view, lo, hi, bevel=0.0, seg=2, angle=38):
    """Ko'rinishda chizilgan ko'pburchak lo..hi oralig'ida qalinlashtiriladi. view o'qi bo'ylab."""
    put = {'side': lambda a, b, c: (a, b, c), 'top': lambda a, b, c: (a, c, b), 'front': lambda a, b, c: (c, b, a)}[view]
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new(put(a, b, lo)) for a, b in np.asarray(poly)[:, :2]])
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    move = np.array(put(0, 0, hi - lo), float)
    bmesh.ops.translate(bm, vec=move, verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    _bevel(bm, bevel, seg)
    return from_bmesh(bm, angle)


def grid_solid(P, closed_u=False, caps=True, angle=38):
    """Kesimlar qatori P[i, j] (i — bo'ylab, j — kesim aylanasi, yopiq) dan jism."""
    n, m = P.shape[:2]
    bm = bmesh.new()
    vs = [[bm.verts.new(P[i, j]) for j in range(m)] for i in range(n)]
    for i in range(n if closed_u else n - 1):
        for j in range(m):
            q = [vs[i][j], vs[i][(j + 1) % m], vs[(i + 1) % n][(j + 1) % m], vs[(i + 1) % n][j]]
            try: bm.faces.new(q)
            except ValueError: pass
    if caps and not closed_u:
        for r in (vs[0], vs[-1]):
            try: bm.faces.new(r)
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return from_bmesh(bm, angle)


def lathe(profile, at, way=(1, 0, 0), seg=28, angle=30):
    """Aylanma jism: profile — [(radius, o'q bo'ylab)]."""
    d = np.asarray(way, float); d /= np.linalg.norm(d)
    a = np.cross(d, [0, 1, 0]) if abs(d[1]) < 0.9 else np.cross(d, [1, 0, 0])
    a /= np.linalg.norm(a); b = np.cross(d, a)
    t = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    ring = np.outer(np.cos(t), a) + np.outer(np.sin(t), b)
    P = np.array([np.asarray(at) + ring * max(r, 1e-6) + d * h for r, h in profile])
    n, m = P.shape[:2]
    V = P.reshape(-1, 3)
    T = []
    for i in range(n - 1):
        for j in range(m):
            p, q, r, s = i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j
            if profile[i][0] > 1e-5: T.append([p, r, q])
            if profile[i + 1][0] > 1e-5: T.append([p, s, r])
    V, N, T = crease(V, np.array(T), angle)
    return V, N, T


def ellipsoid(at, size, power=1.0, seg=(26, 16), bend=None):
    """Yumshoq qutisimon ellipsoid. bend(p birlik) → qo'shimcha siljish."""
    u = np.linspace(0, 2 * np.pi, seg[0], endpoint=False); v = np.linspace(-np.pi / 2, np.pi / 2, seg[1])
    s = lambda a: np.sign(a) * np.abs(a) ** power
    P = np.array([[(s(np.cos(b) * np.cos(a)), s(np.sin(b)), s(np.cos(b) * np.sin(a))) for a in u] for b in v])
    V = P.reshape(-1, 3)
    W = V * size + (0 if bend is None else np.array([bend(p) for p in V]))
    n, m = P.shape[:2]
    T = []
    for i in range(n - 1):
        for j in range(m):
            p, q, r, t = i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j
            if i > 0: T.append([p, r, q] if False else [p, q, r])
            if i < n - 2: T.append([p, r, t])
    T = np.array(T)
    W = W + np.asarray(at)
    fn = tri_normals(W, T)
    if (fn * (W[T].mean(1) - np.asarray(at))).sum() < 0: T = T[:, ::-1]
    return crease(W, T, 70)


def half(g):
    """To'liq aylanma jismning z >= 0 yarmi (o'rtada turadigan qismlar uchun)."""
    V, N, T = g
    T = T[V[T].mean(1)[:, 2] > -1e-6]
    u, i = np.unique(T, return_inverse=True)
    return V[u], N[u], i.reshape(-1, 3)


def ring(z, y, r, n=24, k=1.0):
    """Aylana ko'pburchak (z, y)."""
    return [(z + np.cos(a) * r * k, y + np.sin(a) * r) for a in np.linspace(0, 2 * np.pi, n, endpoint=False)]


def unit(a):
    return a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-12)


def circle(r, n=6):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return np.stack([np.cos(a), np.sin(a)], 1) * r, True, True


def flat(w, t, soft=0.3):
    """Yassi tasma kesimi: eni w, qalinligi t, usti sal gumbaz."""
    k = w / 2
    return np.array([[-k, 0], [-k * 0.92, t * (1 - soft)], [0, t], [k * 0.92, t * (1 - soft)], [k, 0]]), False, False


def sweep(p, n, profile, closed=False, taper=0.0):
    """Kesimni chiziq bo'ylab yuritadi. n — har nuqtadagi yuza normali. taper — uchlaridagi ingichkalashish uzunligi."""
    prof, loop, smooth_ = profile
    p, n = np.asarray(p, float), np.asarray(n, float)
    keep = [0]
    for i in range(1, len(p)):
        if np.linalg.norm(p[i] - p[keep[-1]]) > 0.0025: keep.append(i)
    if closed and len(keep) > 2 and np.linalg.norm(p[keep[-1]] - p[keep[0]]) < 0.0025: keep.pop()
    p, n = p[keep], n[keep]
    if len(p) < 2: return None
    prev, nxt = (np.roll(p, 1, 0), np.roll(p, -1, 0)) if closed else (np.vstack([p[:1], p[:-1]]), np.vstack([p[1:], p[-1:]]))
    tan = unit(unit(p - prev) + unit(nxt - p))
    sd = unit(np.cross(tan, n))
    up = unit(np.cross(sd, tan))
    k = np.ones(len(p))
    if taper and not closed:
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        k = np.clip(np.minimum(s, s[-1] - s) / taper, 0.12, 1)
        if abs(p[0][2]) < 1e-3: k = np.clip((s[-1] - s) / taper, 0.12, 1)
    m = len(prof)
    V = (p[:, None] + sd[:, None] * prof[None, :, :1] * k[:, None, None] + up[:, None] * prof[None, :, 1:] * k[:, None, None]).reshape(-1, 3)
    T = []
    for i in range(len(p) if closed else len(p) - 1):
        j2 = (i + 1) % len(p)
        for j in range(m if loop else m - 1):
            q = (j + 1) % m
            T += [[i * m + j, j2 * m + q, i * m + q], [i * m + j, j2 * m + j, j2 * m + q]]
    T = np.array(T)
    # Yo'nalish: kesim tashqariga qarasin.
    mid = np.repeat(p, m, 0) + (0 if loop else -np.repeat(up, m, 0) * 0.01)
    fn = tri_normals(V, T)
    out = V[T].mean(1) - mid[T].mean(1)
    if (fn * out).sum() < 0: T = T[:, [0, 2, 1]]
    if smooth_:
        N = unit(V - np.repeat(p, m, 0))
        return V, N, T
    return crease(V, T, 50)


def chaikin(poly, times=3, cut=0.2):
    """Yopiq ko'pburchak burchaklarini silliqlaydi. Ketma-ket ikki marta yozilgan nuqta o'tkirroq qoladi."""
    p = np.asarray(poly, float)[:, :2]
    for _ in range(times):
        n = np.roll(p, -1, 0)
        p = np.stack([p + (n - p) * cut, n + (p - n) * cut], 1).reshape(-1, 2)
    return p[np.hypot(*(p - np.roll(p, 1, 0)).T) > 1e-4]


def dense(path, step=0.015, curved=False):
    """Siniq chiziqni mayda qadamga bo'ladi."""
    p = spline(path, step=step) if curved and len(path) > 2 else np.asarray(path, float)[:, :2]
    out = [p[0]]
    for a, b in zip(p[:-1], p[1:]):
        k = max(1, int(np.ceil(np.hypot(*(b - a)) / step)))
        out += [a + (b - a) * i / k for i in range(1, k + 1)]
    return np.array(out)


def clip_lines(poly, axis, at, gap=0.0):
    """Ko'pburchak ichidagi to'g'ri kesmalar: axis 0 — tik (a = at), 1 — yotiq (b = at)."""
    p = np.asarray(poly)
    out = []
    hits = []
    for a, b in zip(p, np.roll(p, -1, 0)):
        if (a[axis] > at) != (b[axis] > at):
            t = (at - a[axis]) / (b[axis] - a[axis])
            hits.append(a[1 - axis] + (b[1 - axis] - a[1 - axis]) * t)
    hits.sort()
    for lo, hi in zip(hits[::2], hits[1::2]):
        if hi - lo > gap * 2 + 0.01:
            out.append((lo + gap, hi - gap))
    return out


def foil(chord, thick, half, x, y, tilt=0.0, bow=0.0, drop=0.0, tip=1.0, n=14):
    """Qanot yarmi (z = 0 dan half gacha). bow — o'rtasi oldinga, drop — uchi pastga, tip — uchidagi eni."""
    t = np.linspace(0, 1, 13)
    up = thick * 2.6 * np.sqrt(t) * (1 - t) ** 0.9 + 0.004 * (1 - t)
    lo = -thick * 0.5 * np.sqrt(t) * (1 - t) - 0.003
    sec = [(chord * (0.5 - a), b) for a, b in zip(t, up)] + [(chord * (0.5 - a), b) for a, b in list(zip(t, lo))[::-1]]
    sec = np.array(sec)
    c, s = np.cos(tilt), np.sin(tilt)
    sec = sec @ np.array([[c, s], [-s, c]])
    P = []
    for i in range(n + 1):
        k = i / n
        w = 1 - (1 - tip) * k * k
        P.append([(x + q[0] * w + bow * (1 - k * k), y + q[1] * w - drop * k * k, half * k) for q in sec])
    return grid_solid(np.array(P))


# ——— Mashina

class Car:
    # Soddalashtirish: aks normaldan chiqadi, shuning uchun normal joydan ko'ra qimmat. Oldin teskari edi va yassi eshikda aks yirtiq-yirtiq chiqardi.
    error, bend = 0.0014, 7

    def __init__(s, key, axle, R, arch, track=(0.8, 0.8)):
        s.key, s.axle, s.R, s.track = key, axle, R, track
        s.arch = arch if isinstance(arch, tuple) else (arch, arch)
        s.vols, s.ops, s.parts = [], [], {}
        s.gaps, s.seams = [], []
        s.meta = {}
        s.later = []
        s.lit = False  # old chiroqda yonadigan chiziq chizilganmi
        s.well = 0.42
        s.warp = {}

    # Hajmlar
    def vol(s, side=None, top=None, nose=None, tail=None, under=None, r=0.05, rn=0.05, rt=0.05, ru=0.03, join=0.02, cut=False, name=''):
        """Hajm: to'rt tomondan chegaralangan jism. r — yon va tepa burchagi, rn/rt — old va orqa, ru — past. Radius: son yoki [(x, r)]."""
        if under is not None and np.ndim(under) < 2: under = np.repeat(line(under, X)[:, None], len(Z), 1)
        t = []
        if side is not None: t.append((Tab(side, X[0], Y[0]), 'xyz', 1, 0))
        if top is not None: t.append((Tab(top, X[0], Z[0]), 'xzy', 1, r))
        if nose is not None: t.append((Tab(nose, Z[0], Y[0]), 'zyx', 1, rn))
        if tail is not None: t.append((Tab(tail, Z[0], Y[0]), 'zyx', -1, rt))
        if under is not None: t.append((Tab(under, X[0], Z[0]), 'xzy', -1, ru))
        # Chok to'r qadamidan (8 mm) tor bo'lsa, chizig'i arra tishidek chiqadi.
        s.vols.append((t, max(join, 0.011), cut, name))
        return len(s.vols) - 1

    @staticmethod
    def _r(r, P):
        if np.isscalar(r): return r
        if callable(r): return r(P)
        p = np.array(sorted(r), float)
        return np.interp(P[:, 0], p[:, 0], p[:, 1])

    def _one(s, tabs, P):
        c = dict(x=P[:, 0], y=P[:, 1], z=P[:, 2])
        f = None
        for tab, ax, sign, r in tabs:
            n = height(tab, c[ax[0]], c[ax[1]], c[ax[2]], tuple('xyz'.index(q) for q in ax), sign)
            f = n if f is None else smax(f, n, s._r(r, P))
        return f

    def field(s, P):
        f = None
        for tabs, join, cut, _ in s.vols:
            v = s._one(tabs, P)
            f = v if f is None else smax(f, -v, s._r(join, P)) if cut else smin(f, v, s._r(join, P))
        return f

    def of(s, i, P):
        """i-hajmgacha masofa (belgilash uchun)."""
        return s._one(s.vols[i][0], P).v

    def tune(s, view, kz=1.0, ky=1.0, dy=0.0):
        """Shundan keyingi old/orqa chizmalar suratdan o'lchangan: z va y shu ko'paytma bilan haqiqiy o'lchamga keltiriladi."""
        s.warp[view] = (kz, ky, dy)

    def _w(s, view, pts):
        kz, ky, dy = s.warp.get(view, (1, 1, 0))
        return [(q[0] * kz, q[1] * ky + dy) for q in pts]

    # Kesiklar: tartib bilan bajariladi
    def region(s, kind, view, poly, r=0.015, curved=False, mask=None, over=False, **k):
        # Old va orqadagi teshik, chiroq va pastki panellar o'z uchida qoladi: eshik botig'iga tushib, yonda begona teshik ochmaydi.
        if view in ('front', 'rear') and (kind in ('hole', 'lamp') or kind == 'panel' and max(q[1] for q in poly) < 0.5):
            k.setdefault('back' if view == 'front' else 'fore', abs(s.axle[view == 'rear']) - 0.3)
        s.ops.append(dict(kind=kind, view=view, poly=s._w(view, poly), r=r, curved=curved, mask=mask, over=over, **k))
        return len(s.ops)

    def glass(s, view, poly, tint=False, **k):
        if view == 'front': k.setdefault('back', 'tom')  # old oyna tom boshigacha yetadi, yon hoshiyasiga o'tmaydi
        return s.region('glass', view, poly, tint=tint, **k)
    def hole(s, view, poly, depth=0.05, floor='matte', lip=0.0028, lipm='black', wall='black', **k):
        if floor == 'paint' and lipm == 'black': lip, lipm = min(lip, .0016), 'lip'
        return s.region('hole', view, poly, depth=depth, floor=floor, lip=lip, lipm=lipm, wall=wall, **k)
    def lamp(s, view, poly, depth=0.045, cover=None, floor='cell', lip=0.0022, lipm='lip', wall='matte', **k):
        if view == 'front':
            # Fara ichi to'q, kumushrang ichki hoshiya va pastida yonadigan chiziq: kulrang yassi tubi qog'ozga chizilgandek ko'rinardi.
            if floor in ('silver', 'chrome', 'cell'): floor = 'bezel'
            if len(poly) < 14: s.later.append(lambda: s._drl(s._w(view, poly), k.get('r', 0.015), depth))
        return s.region('lamp', view, poly, depth=depth, cover=cover or ('ruby' if view == 'rear' else 'clear'), floor=floor, lip=lip, lipm=lipm, wall=wall, **k)

    def head(s, poly, eyes=(), led=(), turn=(), depth=0.05, floor='black', soft=3, lip=0.0022, lipm='lip', edge=0.0035, **k):
        """Hayotdagidek fara: silliq chetli chuqur, ichida ingichka kumush hoshiya, linza yoki ko'zguli kosalar va ingichka yorug' chiziq.

        eyes — (z, y, r) yoki (z, y, r, 'beam' | 'bowl' | 'ring'); led — (yo'l, eni); turn — burilish chirog'i (yo'l, eni)."""
        q = chaikin(poly, soft)
        cup = any(len(e) > 3 and e[3] in ('bowl', 'ring') for e in eyes)
        if cup: depth = max(depth, .085)  # kosa tubi fara tubidan oldinda tursin
        k.setdefault('r', .004)
        s.region('lamp', 'front', q, depth=depth, cover='clear', floor=floor, lip=lip, lipm=lipm, wall='matte', **k)
        if edge:
            w = np.asarray(s._w('front', q)); m = (w.min(0) + w.max(0)) / 2; size = (w.max(0) - w.min(0)) / 2
            i = m + (w - m) * (1 - .009 / size.clip(.02))
            s.later.append(lambda: s._strip('front', np.vstack([i, i[:1]]), edge, 'silver', -depth * .3, .003, False, 0, 'body', False))
        for e in eyes: s.eye('front', *e[:3], -.016 if len(e) > 3 else -.024, look=e[3] if len(e) > 3 else 'beam')
        for path, w in led: s.strip('front', path, w, 'head', -.010, .006, curved=len(path) > 2)
        for path, w in turn: s.strip('front', path, w, 'amber', -.014, .006, curved=len(path) > 2)

    def _drl(s, poly, r, depth):
        p = rounded(poly, max(r, .012)); m = p.mean(0)
        inner = m + (p - m) * (1 - .016 / np.abs(p - m).max(0).clip(.03))
        s._strip('front', np.vstack([inner, inner[:1]]), .005, 'silver', -depth * .35, .004, False, 0, 'body', False)
        if s.lit: return
        # Pastki chet: ichki burchakdan tashqi burchakka.
        q = m + (p - m) * (1 - .030 / np.abs(p - m).max(0).clip(.045))
        i, j = np.argmin(q[:, 0] + q[:, 1] * .15), np.argmax(q[:, 0] + q[:, 1] * .15)
        run = lambda a, b: q[np.arange(a, b + 1 if b >= a else b + 1 + len(q)) % len(q)]
        low = min((run(i, j), run(j, i)[::-1]), key=lambda c: c[:, 1].mean())
        s._strip('front', low, .011, 'head', -depth * .22, .008, False, .02, 'body', False)
    def panel(s, view, poly, material='black', **k): return s.region('panel', view, poly, material=material, **k)

    def pillar(s, path, w=0.05, material='paint', view='front', side=1):
        """Oyna ustuni: old oyna chetidan (z, y) tashqariga w kenglikdagi tasma, hamma narsaning ustidan bo'yaladi."""
        p = dense(path, 0.03, True); d = unit(np.gradient(p, axis=0)); n = np.stack([-d[:, 1], d[:, 0]], 1)
        if n[:, 0].sum() < 0: n = -n
        s.region('panel', view, np.vstack([p, (p + n * w * side)[::-1]]), 0, material=material, over=True, free=True)

    # Yuzaga yopishgan tasmalar
    def strip(s, view, path, width, material, lift=0.0, thick=0.004, curved=False, taper=0.0, group='body', tube=False, raw=False):
        if not raw: path = s._w(view, path)
        if view == 'front' and material == 'head': s.lit = True
        # Yuzaga chizilgan ingichka qora tirqish: qora qalam emas, kuzov rangining soyasi va ikki barobar ingichka.
        if material == 'black' and width <= .012 and thick <= .003 and abs(lift) < .001: width, material, thick = width * .5, 'lip', .0014
        s.later.append(lambda: s._strip(view, path, width, material, lift, thick, curved, taper, group, tube))

    def _strip(s, view, path, width, material, lift, thick, curved, taper, group, tube):
        q, n, ok = project(s.field, view, dense(path, 0.012, curved))
        q, n = q[ok], n[ok]
        if len(q) < 2: return print('  tasma yuzaga tushmadi', view, path[0], material)
        # Uzilgan joyda (boshqa hajmga sakrash) bo'linadi.
        step = np.linalg.norm(np.diff(q, axis=0), axis=1)
        for seg in np.split(np.arange(len(q)), np.where(step > 0.09)[0] + 1):
            if len(seg) < 2: continue
            g = sweep(q[seg] + n[seg] * lift, n[seg], circle(width / 2, 8) if tube else flat(width, thick), taper=taper)
            if g: s.add(material, g, group)

    def bars(s, view, poly, axis, count, width, material='black', lift=-0.02, thick=0.012, gap=0.0, r=0.015, group='body', at=None):
        """Panjara novdalari: poly ichida teng oraliqda. axis 0 — tik, 1 — yotiq."""
        p = rounded(s._w(view, poly), r)
        if at is not None: at = [s._w(view, [(v, v)])[0][axis] for v in at]
        lo, hi = p[:, axis].min(), p[:, axis].max()
        for v in (at if at is not None else [lo + (hi - lo) * (i + 0.5) / count for i in range(count)]):
            for a, b in clip_lines(p, axis, v, gap):
                if axis == 1 and a < 0: a = 0.0
                if axis == 0 and view in ('front', 'rear') and v < -1e-6: continue
                s.strip(view, [(v, a), (v, b)] if axis == 0 else [(a, v), (b, v)], width, material, lift, thick, group=group, raw=True)

    def mesh(s, view, poly, step, slope=0.62, width=0.007, material='black', lift=-0.012, thick=0.010, r=0.015, group='body'):
        """Romb to'r: poly ichida ikki tomonga qiya chiziqlar."""
        p = rounded(s._w(view, poly), r)
        for k in (slope, -slope):
            q = np.stack([p[:, 0], p[:, 1] - p[:, 0] * k], 1)
            for v in np.arange(np.floor(q[:, 1].min() / step) * step, q[:, 1].max(), step):
                for a, b in clip_lines(q, 1, v + step / 2):
                    a = max(a, 0.0)
                    if b - a > 0.02: s.strip(view, [(a, v + step / 2 + a * k), (b, v + step / 2 + b * k)], width, material, lift, thick, group=group, raw=True)

    def eye(s, view, a, b, r, lift=-0.02, look='lens', ring='chrome', seg=26, way=None):
        """Profil o'rtadan chetga qarab o'qiladi, aks holda yuzasi teskari qarab, o'yinda ko'rinmaydi. Dumaloq fara ko'zi: kosa, linza va yonadigan o'zak. look: lens | halo | dot."""
        (a, b), = s._w(view, [(a, b)])
        def go():
            q, n, ok = project(s.field, view, [(a, b)])
            if not ok[0]: return print('  koʻz tushmadi', view, a, b)
            d = np.asarray(way if way is not None else AXIS[view] * 0.75 + n[0] * 0.25, float)
            c = q[0] + n[0] * lift
            lit = 'tail' if view == 'rear' else 'head'
            if look == 'beam':
                # Linzali fara: keng to'q kosa, ingichka xrom halqa, ichida shisha shar.
                s.add('bezel', lathe([(r * 1.34, .003), (r * 1.26, .003), (r * 1.08, -.010)][::-1], c, d, seg))
                s.add(ring, lathe([(r * 1.10, -.006), (r * 1.06, .001), (r * .98, .001), (r * .93, -.010)][::-1], c, d, seg))
                s.add('lens', lathe([(0, r * .36), (r * .3, r * .33), (r * .6, r * .20), (r * .84, -.002), (r * .94, -.012)], c, d, seg))
                return s.add(lit, lathe([(0, r * .36 + .0015), (r * .22, r * .345 + .0015), (r * .36, r * .30 + .0015)], c, d, seg))
            if look in ('bowl', 'ring'):
                # Ko'zguli kosa: chuqur qaytargich, o'rtasida lampa. ring — chetida yonadigan halqa ham bor.
                s.add(ring, lathe([(r * 1.10, -.004), (r * 1.08, .004), (r * 1.0, .004), (r * .97, -.002)][::-1], c, d, seg))
                if look == 'ring': s.add(lit, lathe([(r * .97, .000), (r * .94, .005), (r * .86, .005), (r * .82, -.002)][::-1], c, d, seg))
                w = r * (.82 if look == 'ring' else .97)
                s.add('bowl', lathe([(w, -.001), (w * .82, -.010), (w * .55, -.017), (w * .26, -.020), (0, -.020)][::-1], c, d, seg))
                return s.add(lit, lathe([(0, .004), (w * .13, .002), (w * .20, -.005), (w * .20, -.018)], c, d, max(12, seg // 2)))
            if look == 'dot':
                return s.add(lit, lathe([(0, r * 0.25), (r * 0.7, r * 0.2), (r, 0)], c, d, seg))
            s.add(ring, lathe([(r * 1.12, 0.0), (r * 1.1, 0.006), (r * 1.0, 0.007), (r * 0.94, -0.004), (r * 0.9, -0.016)][::-1], c, d, seg))
            if look == 'halo':
                s.add(lit, lathe([(r * 0.98, 0.0), (r * 0.94, 0.006), (r * 0.86, 0.006), (r * 0.82, 0.0)][::-1], c, d, seg))
                s.add('lens', lathe([(0, r * 0.12), (r * 0.4, r * 0.08), (r * 0.62, -0.004), (r * 0.82, -0.012)], c, d, seg))
                s.add(lit, lathe([(0, r * 0.12 + 0.002), (r * 0.26, r * 0.09 + 0.002)], c, d, seg))
            else:
                s.add('lens', lathe([(0, r * 0.42), (r * 0.35, r * 0.38), (r * 0.65, r * 0.24), (r * 0.86, 0.0), (r * 0.92, -0.012)], c, d, seg))
                s.add(lit, lathe([(0, r * 0.42 + 0.0015), (r * 0.3, r * 0.39 + 0.0015), (r * 0.46, r * 0.33 + 0.0015)], c, d, seg))
        s.later.append(go)

    def add(s, material, g, group='body', both=False):
        """Tayyor bo'lak. both — z < 0 nusxasi ham shu yerda (ko'zgusiz guruh uchun)."""
        if g is None: return
        s.parts.setdefault((group, material), []).append(g)

    def solid(s, material, g, lod=True):
        """Kuzovga qo'shiladigan yirik qism: uzoqdagi nusxada ham bor."""
        s.add(material, g)
        if lod: s.add(material if material in ('paint', 'paint2') else 'black', g, 'lod')

    def on(s, view, a, b):
        """Ko'rinishdagi nuqtaning yuzadagi joyi va normali."""
        q, n, ok = project(s.field, view, [(a, b)])
        if not ok[0]: raise ValueError(f'{s.key}: {view} {a} {b} yuzaga tushmadi')
        return q[0], n[0]

    # ——— Yig'ish

    def build(s, h=0.007, error=0.0007, bend=0.011, log=print):
        import time
        t0 = time.time()
        m = surface_net(s.field, h)
        log(f'  yuza {len(m.T)} uchburchak, {time.time() - t0:.1f} s')
        for i, (x, a) in enumerate(zip(s.axle, s.arch)):
            zin = s.track[i] - s.well
            m.cut(1 + i, np.maximum(np.hypot(m.V[:, 0] - x, m.V[:, 1]) - a, zin - m.V[:, 2]))
        LAB = 10
        for i, o in enumerate(s.ops):
            a, b = {'front': (2, 1), 'rear': (2, 1), 'side': (0, 1), 'top': (0, 2)}[o['view']]
            p = spline(o['poly'], True) if o['curved'] else rounded(o['poly'], o['r'])
            o['path'] = p
            d = sdf(p, m.V[:, a], m.V[:, b])
            V, N = m.V, m.N
            if o.get('back') == 'tom':
                q, _, ok = project(s.field, 'front', [(0.02, p[:, 1].max() - 0.004)])
                o['back'] = q[0][0] - 0.01 if ok[0] else -0.45
            lim = {'front': lambda: np.maximum(0.03 - N[:, 0], (o.get('back', 0.25) - V[:, 0]) * 1.0), 'rear': lambda: np.maximum(0.03 + N[:, 0], V[:, 0] + o.get('fore', 0.1)),
                   'side': lambda: np.maximum(0.1 - N[:, 2], 0.2 - V[:, 2]), 'top': lambda: 0.12 - N[:, 1]}[o['view']]()
            if o.get('free') and o['free'] != 'all': d = np.maximum(d, (0.1 - V[:, 0]) if o['view'] == 'front' else (V[:, 0] + 0.1) if o['view'] == 'rear' else 0.1 - V[:, 2] if o['view'] == 'side' else -1.0)
            elif not o.get('free'): d = np.maximum(d, lim * 0.12)
            if o['mask'] is not None: d = np.maximum(d, o['mask'](V, N))
            m.cut(LAB + i, d, [0] + [LAB + j for j in range(i)] if o['over'] is True else [0] + ([LAB + j - 1 for j in o['over']] if o['over'] else []))
        # Tag: qora
        m.cut(3, np.maximum((m.N[:, 1] + 0.75) * 0.05, m.V[:, 1] - 0.12), [0])
        # G'ildirak kegaylari orasidan ko'rinadigan tag cheti ham: kuzov rangida qolsa, ichkarida yorqin chiziqcha chiqadi.
        for i, (x, a) in enumerate(zip(s.axle, s.arch)):
            m.cut(3, np.maximum(np.maximum(np.abs(m.V[:, 0] - x) - a - 0.06, m.V[:, 2] - (s.track[i] - s.well) - 0.03), np.maximum(m.V[:, 1] - 0.2, (m.N[:, 1] + 0.2) * 0.05)), [0])
        m = s._simplify(m, error, bend)
        log(f'  soddalashtirildi {len(m.T)}, {time.time() - t0:.1f} s')
        s.mesh = m
        everything = [int(v) for v in np.unique(m.L)]
        body = m.part([0])
        s.add('paint', body)
        if 3 in everything: s.add('matte', m.part([3]))
        for i in (1, 2):
            if i not in everything: continue
            others = [v for v in everything if v not in (1, 2)]
            for c in m.loops([i], others):
                P, N = m.V[c], m.N[c]
                closed = c[0] == c[-1]
                # Lab faqat qanot chetida: tag bo'ylab ichkariga ketgani g'ildirak kegaylari orasida rangli tayoqcha bo'lib ko'rinardi.
                out = np.flatnonzero((N[:, 1] > -0.7) & (P[:, 2] > s.track[i - 1] - s.well + 0.05))
                if len(out) == len(P): s.add(s.meta.get('archm', 'lip'), sweep(P, N, circle(s.meta.get('lip', 0.007), 6), closed))
                else:
                    if closed and len(out):  # uzilgan joydan boshlab aylantiriladi
                        cut = next(j for j in range(len(P)) if j not in set(out)); order = np.r_[cut:len(P) - 1, 0:cut + 1]; P, N = P[order], N[order]
                        out = np.flatnonzero((N[:, 1] > -0.7) & (P[:, 2] > s.track[i - 1] - s.well + 0.05))
                    for run in np.split(out, np.flatnonzero(np.diff(out) > 1) + 1):
                        if len(run) > 2: s.add(s.meta.get('archm', 'lip'), sweep(P[run], N[run], circle(s.meta.get('lip', 0.007), 6)))
                inw = -N * 0.05
                s.add('matte', s._wall(P, N, inw, closed))
        for i, o in enumerate(s.ops):
            lab = LAB + i
            if lab not in everything:
                log(f'  {i + 1}-kesik boʻsh: {o["kind"]} {o["view"]}'); continue
            s._finish(m, lab, o, [v for v in everything if v != lab])
        for f in s.later: f()
        s._lod(m)
        log(f'  tayyor {time.time() - t0:.1f} s, {sum(len(g[2]) for v in s.parts.values() for g in v)} uchburchak (yarmi)')

    def _lod(s, m):
        """Uzoqdagi nusxa (raqib, arvoh) va tuning qismlari tushadigan yuza: bitta sodda qobiq."""
        m = s._simplify(m, 0.004, 0.06)
        kind = {0: 'paint', 3: 'black'}
        for i, o in enumerate(s.ops):
            kind[10 + i] = 'glass' if o['kind'] == 'glass' else ('tail' if o['view'] == 'rear' else 'head') if o['kind'] == 'lamp' else o['material'] if o['kind'] == 'panel' and o['material'] in ('paint', 'paint2') else 'black'
        for want in set(kind.values()):
            labels = [k for k, v in kind.items() if v == want and (m.L == k).any()]
            if labels: s.add(want, m.part(labels), 'lod')

    @staticmethod
    def _wall(P, N, move, closed):
        """Teshik devori: chetdan ichkariga."""
        n = len(P)
        V = np.vstack([P, P + move])
        T = np.array([t for i in range(n - 1) for t in ([i, i + 1, n + i], [i + 1, n + i + 1, n + i])])
        mid = P.mean(0)
        fn = tri_normals(V, T)
        c = V[T].mean(1)
        if (fn * (mid - c)).sum() < 0: T = T[:, [0, 2, 1]]
        return crease(V, T, 45)

    def _finish(s, m, lab, o, others):
        V, N, T = m.part([lab])
        kind, ax = o['kind'], AXIS[o['view']]
        way = lambda N: unit(N * 0.5 + ax * 0.5)
        if kind == 'panel':
            s.add(o['material'], (V, N, T), o.get('group', 'body'))
            if o.get('lip'):
                for c in m.loops([lab], others): s.add(o.get('lipm', 'black'), sweep(m.V[c], m.N[c], circle(o['lip'], 5), c[0] == c[-1]))
            return
        loops = m.loops([lab], others)
        if kind == 'glass':
            s.add('tint' if o['tint'] else 'glass', (V - N * 0.004, N, T))
            for c in loops:
                P, n = m.V[c], m.N[c]
                s.add('black', s._wall(P, n, -n * 0.012, c[0] == c[-1]))
                if o.get('lip'): s.add(o.get('lipm', 'black'), sweep(P, n, circle(o['lip'], 5), c[0] == c[-1]))
            return
        d = o['depth']
        s.add(o['floor'] if o['floor'] in ('matte', 'cell', 'bezel', 'black', 'paint', 'carbon', 'chrome', 'red', 'silver') else f"{o['floor']}.{o['view']}", (V - way(N) * d, N, T))
        for c in loops:
            P, n = m.V[c], m.N[c]
            closed = c[0] == c[-1]
            s.add(o['wall'], s._wall(P, n, -way(n) * d, closed))
            if o['lip']: s.add(o['lipm'], sweep(P, n, circle(o['lip'], 5), closed))
        if kind == 'lamp' and o['cover'] != 'none':
            s.add(o['cover'], (V - N * 0.002, N, T))

    def _simplify(s, m, error, bend):
        """meshoptimizer: belgilar chegarasi ikki tomonda birga soddalashadi, normal buzilmaydi."""
        lab, at = np.unique(m.L, return_inverse=True)
        key = at[:, None] * len(m.V) + m.T
        u, inv = np.unique(key, return_inverse=True)
        src = u % len(m.V)
        d = tempfile.mkdtemp()
        with open(f'{d}/a', 'wb') as f:
            np.array([len(src), len(m.T)], np.uint32).tofile(f)
            m.V[src].astype(np.float32).tofile(f); m.N[src].astype(np.float32).tofile(f); inv.astype(np.uint32).tofile(f)
        subprocess.run(['node', os.path.join(HERE, 'simplify.mjs'), f'{d}/a', f'{d}/b', str(error), str(bend)], check=True)
        T = np.fromfile(f'{d}/b', np.uint32).reshape(-1, 3).astype(int)
        for n in 'ab': os.remove(f'{d}/{n}')
        os.rmdir(d)
        L = lab[(u[T[:, 0]] // len(m.V))]
        T = src[T]
        used, inv = np.unique(T, return_inverse=True)
        return Mesh(m.V[used], m.N[used], inv.reshape(-1, 3), L)

    def merged(s):
        """(guruh, material) → bitta to'r."""
        out = {}
        for k, gs in s.parts.items():
            base, V, N, T = 0, [], [], []
            for v, n, t in gs:
                V.append(v); N.append(n); T.append(np.asarray(t) + base); base += len(v)
            out[k] = np.vstack(V), np.vstack(N), np.vstack(T)
        return out

    # ——— Tayyor qismlar

    def mirror(s, at, foot, size=(0.075, 0.05, 0.105), material='paint', arm='black', tip=-0.03, rise=0.0, thick=0.02, back=0.13, seg=24):
        """
        Yon oynacha: at — qobiq markazi, foot — eshikdagi (x, y) mahkam joyi. back — ikkalasi shuncha orqaga suriladi:
        oynacha old oyna ustuni yonida turadi, aks holda narigi tomondagisi kapot ustida osilib qolardi.
        """
        x, y, z = at[0] - back, at[1] - 0.012, at[2] - 0.022
        foot = (foot[0] - back, foot[1])
        # Kesimlar ichkaridan tashqariga: [ulush, bo'yi, chuqurligi, orqaga og'ishi]. Oldi yumaloq, orqasi tekis.
        cuts = [(-1.0, .30, .45, 0), (-.97, .62, .74, 0), (-.86, .84, .92, 0), (-.55, .97, 1.0, .02), (0, 1.0, .97, .12), (.45, .93, .88, .34), (.78, .78, .72, .66), (.94, .55, .52, .90), (1.0, .26, .28, 1.0)]
        a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
        soft = lambda v, p: np.sign(v) * np.abs(v) ** p
        px, py = soft(np.cos(a), .8), soft(np.sin(a), .72)
        px = np.where(px < 0, np.maximum(px * 1.1, -.62), px * 1.05)
        P = np.array([np.stack([x + px * size[0] * d + tip * w, y + py * size[1] * h - size[1] * .10 * w + rise * q, np.full(seg, z + size[2] * q)], 1) for q, h, d, w in cuts])
        s.add(material, grid_solid(P, angle=60))
        # Oynaning o'zi: qobiq orqasidagi yassi plastinka, atrofida qora hoshiya qoladi.
        rim = [(size[2] * q * .86, size[1] * h * .74 - size[1] * .10 * w + rise * q, tip * w) for q, h, d, w in cuts[2:7]]
        ring_ = rim + [(q, 2 * (-size[1] * .10 * w0 + rise * q / size[2]) - h, t) for (q, h, t), w0 in list(zip(rim, [c[3] for c in cuts[2:7]]))[::-1]]
        V = np.array([[x - size[0] * .66 + t, y + h, z + q] for q, h, t in ring_[::-1]])
        n = len(V)
        s.add('chrome', (np.vstack([V.mean(0), V]), np.tile([-1.0, 0, 0], (n + 1, 1)), np.array([[0, 1 + i, 1 + (i + 1) % n] for i in range(n)])))
        def go():
            q, n = s.on('side', *foot)
            a, b = q - n * 0.02, np.array([x + size[0] * 0.05, y - size[1] * 0.62, z - size[2] * 0.55])
            c = np.array([a, a + (b - a) * [0.3, 0.2, 0.45], b])
            p = np.array([(1 - t) ** 2 * c[0] + 2 * t * (1 - t) * c[1] + t * t * c[2] for t in np.linspace(0, 1, 9)])
            prof = np.array([[np.cos(t) * thick * 1.9, np.sin(t) * thick * 0.75] for t in np.linspace(0, 2 * np.pi, 12, endpoint=False)])
            s.add(arm, sweep(p, np.tile([0, 1.0, 0], (9, 1)), (prof, True, False)))
        s.later.append(go)

    def pipe(s, z, y, r, x=None, deep=0.09, material='chrome', oval=1.0, out=0.02, cut=False, only=0):
        """Egzoz uchi. oval — enining bo'yiga nisbati. cut — bo'yalgan yuzada: avval teshik ochiladi. only: -1 — faqat chapda, 1 — faqat o'ngda."""
        group = f'exhaust:{only}' if only else 'exhaust'
        if cut: s.hole('rear', [(z + np.cos(a) * r * 1.12 * oval, y + np.sin(a) * r * 1.12) for a in np.linspace(0, 2 * np.pi, 20, endpoint=False)], deep, 'matte', r=0.004, lip=0.005, over=True)
        (z, y), = s._w('rear', [(z, y)])
        def go():
            x0 = x if x is not None else s.on('rear', z, y)[0][0]
            g = lathe([(r * 0.86, -deep), (r * 0.88, 0.0), (r * 0.93, 0.006), (r, 0.003), (r, -deep)], (0, 0, 0), (-1, 0, 0), 28)
            f = lathe([(0, 0), (r * 0.9, 0)], (0, 0, 0), (-1, 0, 0), 28)
            k = np.array([1, 1, oval])
            s.add(material, (g[0] * k + [x0 - out, y, z], unit(g[1] / k), g[2]), group)
            s.add('matte', (f[0] * k + [x0 - out + deep * 0.8, y, z], f[1], f[2]), group)
        s.later.append(go)
        s.meta.setdefault('exhaust', []).append([z, y, r])

    def antenna(s, x, h=0.30, lean=0.45):
        """Tomdagi ingichka antenna."""
        def go():
            q, _ = s.on('top', x, 0.0)
            d = np.array([-np.sin(lean), np.cos(lean), 0])
            s.add('black', half(lathe([(0.016, -0.004), (0.014, 0.012), (0.006, 0.022), (0.004, 0.03), (0.0028, h), (0, h + 0.002)], q, d, 10)))
        s.later.append(go)

    def fin(s, x, material='paint', size=(0.085, 0.052, 0.020)):
        """Tomdagi akula suzgichi."""
        def go():
            q, _ = s.on('top', x, 0.0)
            a, h, w = size
            P = np.array([[(q[0] + a * (np.cos(t) * (1 - k * 0.72)) - a * 0.62 * k ** 1.5, q[1] - 0.008 + (h + 0.008) * k, w * np.sin(t) * (1 - k * 0.8)) for t in np.linspace(0, 2 * np.pi, 16, endpoint=False)] for k in np.linspace(0, 1, 7)])
            s.add(material, half(grid_solid(P, angle=60)))
        s.later.append(go)

    def handle(s, x, y, w=0.2, h=0.026, material='paint'):
        """Eshik tutqichi: sayoz o'yiq va ustidagi ingichka tutqich, uchlari ingichkalashadi."""
        s.strip('side', [(x - w * .42, y - h * .15), (x + w * .42, y + 0.002 - h * .15)], h * 1.5, 'black', 0.0004, 0.001, taper=.05)
        s.strip('side', [(x - w / 2, y + 0.002), (x, y + 0.005), (x + w / 2, y + 0.004)], h * .92, material, 0.007, 0.011, curved=True, taper=.022)

    def cabin(s, x, y, z=0.36, rear=None, wheel=True):
        """O'rindiqlar va old panel: qoramtir oynadan soyasi ko'rinadi. (x, y) — old o'rindiq tubi."""
        for sx, sy, w in [(x, y, 0.46)] + ([(rear[0], rear[1], 0.5)] if rear else []):
            s.add('seat', box(0.46, 0.13, w, (sx, sy, z), (0, 0, 0.1), 0.045, 3))
            s.add('seat', box(0.13, 0.52, w * 0.96, (sx - 0.30, sy + 0.27, z), (0, 0, 0.30), 0.05, 3))
            s.add('seat', box(0.09, 0.17, 0.25, (sx - 0.41, sy + 0.60, z), (0, 0, 0.24), 0.035, 3))
        s.add('seat', box(0.34, 0.17, 0.70, (x + 0.72, y + 0.28, 0.35), (0, 0, -0.15), 0.05, 3))
        s.meta['seat'] = [round(x + 0.12, 3), round(y - 0.06, 3)]

    def rim(s, count, spokes, dish=0.05, thick=0.03, rim=0.285, width=0.3, color=None, hub=0.2, bevel=0.018, cap=0.09, dark=False, double=False):
        """Gardish: spokes — [(r, burilish, eni), ...] chiziqlari, gardish radiusi 1 ga teng. Qalinliklar metrda."""
        parts = {'rim': [], 'rimback': []}
        def put(g):
            V, N, T = g
            face_ = N[T].mean(1)[:, 2] > 0.55
            for k, m in ((face_, 'rim'), (~face_, 'rimback')):
                if k.any():
                    u, i = np.unique(T[k], return_inverse=True); parts[m].append((V[u], N[u], i.reshape(-1, 3)))
        sink = lambda r: -dish * np.clip(1 - r, 0, 1) ** 1.25
        for path in spokes:
            p = np.array(path, float)
            t = np.linspace(0, 1, 9)
            k = np.linspace(0, 1, len(p))
            q = np.stack([pchip(k, p[:, c], t) for c in range(3)], 1)
            d = unit(np.gradient(q[:, :2], axis=0)); n = np.stack([-d[:, 1], d[:, 0]], 1)
            poly = np.vstack([q[:, :2] + n * q[:, 2:] / 2, (q[:, :2] - n * q[:, 2:] / 2)[::-1]])
            V, N, T = prism(poly, 'side', -thick / 0.285, 0, bevel, 2, 50)
            V = V * [1, 1, 0.285]
            V[:, 2] += sink(np.hypot(V[:, 0], V[:, 1]))
            for i in range(count):
                a = i * 2 * np.pi / count; M = np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]])
                put((V @ M, N @ M, T))
        put(lathe([(0, 0.012), (cap * 0.8, 0.012), (cap, 0.006), (cap, -0.012), (hub, -0.014), (hub, -0.05)], (0, 0, sink(0) + 0.0), (0, 0, 1), 26))
        for i in range(5):
            a = (i + 0.5) * 2 * np.pi / 5
            put(lathe([(0, 0.004), (0.026, 0.004), (0.03, 0.0), (0.03, -0.016)], (np.cos(a) * (cap + hub) * 0.5, np.sin(a) * (cap + hub) * 0.5, sink(0) - 0.006), (0, 0, 1), 6, 20))
        for m, gs in parts.items():
            for g in gs: s.add(m, g, 'wheel')
        s.meta['wheels'] = dict(rim=rim, width=width, dark=dark)
        if color: s.meta['wheels']['color'] = color

    # ——— O'yin uchun ma'lumot

    def fuel(s, x, y, w=0.075, h=0.075, r=0.03):
        """Yoqilg'i qopqog'i chizig'i."""
        def go():
            # Yelka tepaga qayrilgan joyda yon chiziq chizilmaydi: qopqoq to'liq ko'ringuncha pastga suriladi.
            at = y
            for _ in range(24):
                _, n, ok = project(s.field, 'side', [(x + a * w, at + h) for a in (-1, 0, 1)])
                if ok.all() and n[:, 1].max() < 0.55: break
                at -= 0.01
            low = min(np.hypot(x + a * w - ax, at - h) - ar for a in (-1, 1) for ax, ar in zip(s.axle, s.arch))
            if at < y or low < 0.02: print(f'  qopqoq {y} -> {at:.2f}, arkagacha {low:.3f}')
            p = rounded([(x - w, at - h), (x + w, at - h), (x + w, at + h), (x - w, at + h)], r)
            s.gaps.append([tuple(q) for q in p] + [tuple(p[0])])
        s.later.append(go)

    def wipers(s, y, z=0.55, rise=0.045):
        s.strip('front', [(0.02, y + rise), (z * 0.5, y + rise * 0.8), (z, y + rise * 0.2)], 0.016, 'black', 0.012, 0.006)

    def info(s):
        m = s.mesh
        body = Mesh(m.V, m.N, m.T[(m.L != 1) & (m.L != 2)])
        used = np.unique(body.T)
        V, N = m.V[used], m.N[used]
        lo, hi = V.min(0), V.max(0)
        xs = np.round(np.arange(np.ceil(lo[0] * 20) / 20, hi[0], 0.05), 3)
        num = lambda v: round(float(v), 3)
        q, _, ok = project(s.field, 'top', np.stack([xs, np.zeros(len(xs))], 1))
        deck = np.where(ok, q[:, 1], 0)
        foot, wide, belt = [], [], []
        # Har kesimda zich nuqtalar: yon va past chegaralar to'g'ridan-to'g'ri maydondan.
        ys = np.arange(-0.35, 1.7, 0.02)
        for x in xs:
            q, _, ok = project(s.field, 'side', np.stack([np.full(len(ys), x), ys], 1))
            if not ok.any(): foot.append([0, 0]); wide.append(0); belt.append(0); continue
            y, z = ys[ok], q[ok, 2]
            low = y < y.min() + 0.10
            foot.append([num(z[low].max()), num(y.min())])
            w = z[y < y.min() + 0.8].max(); wide.append(num(w)); belt.append(num(y[(z > w * 0.9)].max()))
        top = float(deck.max())
        up = xs[deck > top - 0.05]
        mid = float(up.mean())
        side = project(s.field, 'side', np.stack([np.full(40, mid), np.linspace(top - 0.35, top, 40)], 1))
        half = side[0][side[2]][:, 2]
        glass = [i for i, o in enumerate(s.ops) if o['kind'] == 'glass' and o['view'] in ('front', 'top')]
        front = np.unique(m.T[np.isin(m.L, [10 + i for i in glass])])
        front = front[m.V[front][:, 0] > mid] if len(front) else front
        screen = [num(m.V[front][:, 0].max()), num(m.V[front][:, 1].min())] if len(front) else [num(mid + 0.8), num(top - 0.4)]
        back = [i for i, o in enumerate(s.ops) if o['kind'] in ('glass', 'panel') and o['view'] == 'side']
        rear = np.unique(m.T[np.isin(m.L, [10 + i for i in back])])
        # Eshik chizig'i yelkada tepaga qayrilsa, u yerda tepa ko'rinish xaritasi o'qiladi: chiziq o'sha yoqda ham davom etadi.
        for g in [g for g in s.gaps if tuple(g[0]) != tuple(g[-1])]:
            line = [np.asarray(v, float) for v in g]  # o'yindagi yumaloqlash (panels.ts, soften) bilan bir xil
            for _ in range(3): line = [line[0]] + [v for a, b, first, last in ((line[j - 1], line[j], j == 1, j == len(line) - 1) for j in range(1, len(line))) for v in (([] if first else [a + (b - a) * .25]) + ([] if last else [a + (b - a) * .75]))] + [line[-1]]
            q, n, ok = project(s.field, 'side', dense(line, 0.012))
            on = np.flatnonzero(ok & (n[:, 1] > 0.55) & (q[:, 2] > 0.45))
            for run in np.split(on, np.flatnonzero(np.diff(on) > 1) + 1):
                if len(run) > 2: s.seams.append([(q[i, 0], q[i, 2]) for i in [*run[:-1:4], run[-1]]])
        d = dict(axles=list(s.axle), arch=list(s.arch), track=list(s.track), box=[num(v) for v in (lo[0], hi[0], lo[1], hi[1], hi[2])],
                 xs=[float(xs[0]), float(xs[-1])], deck=[num(v) for v in deck], foot=foot, wide=wide, belt=belt,
                 roof=dict(y=num(top), x=[num(up[0]), num(up[-1])], half=num(np.median(half[len(half) // 2:])) if len(half) else 0.5), screen=screen,
                 cabin=num(m.V[rear][:, 0].min()) if len(rear) else num(mid - 0.8),
                 gaps=[[[num(v) for v in p] for p in g] for g in s.gaps], seams=[[[num(v) for v in p] for p in g] for g in s.seams])
        d.update({k: v for k, v in s.meta.items() if k not in ('x', 'flip')})
        return d
