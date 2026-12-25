"""
Kuzov yuzasi. Mashina to'rt tomondan chizilgan balandlik maydonlaridan yig'iladi: yon S(x, y), tepa T(x, z),
old F(y, z) va orqa R(y, z). Ular yumshoq kesishtiriladi, shuning uchun burchaklar aniq radiusli va silliq chiqadi.
Normal har nuqtada formuladan olinadi: lakdagi aks sinmaydi.

O'qlar o'yindagidek: x — oldinga, y — tepaga, z — o'ngga. (0, 0) — o'qlar o'rtasi, o'q balandligi. Yarim kuzov: z >= 0.
"""
import numpy as np

H = 0.01
X = np.arange(-3.1, 3.1 + 1e-9, H)
Y = np.arange(-0.7, 1.9 + 1e-9, H)
Z = np.arange(-1.4, 1.4 + 1e-9, H)


# ——— Chiziqlar

def pchip(xk, yk, x):
    """Monoton kubik chiziq: nuqtalar orasida to'lqin chiqarmaydi. Chetdan tashqarida to'g'ri davom etadi."""
    xk, yk = np.asarray(xk, float), np.asarray(yk, float)
    if len(xk) == 1:
        return np.full(np.shape(x), yk[0])
    h = np.diff(xk)
    m = np.diff(yk) / h
    d = np.empty(len(xk))
    if len(xk) == 2:
        d[:] = m[0]
    else:
        w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
        same = m[:-1] * m[1:] > 0
        with np.errstate(divide='ignore', invalid='ignore'):
            d[1:-1] = np.where(same, (w1 + w2) / (w1 / m[:-1] + w2 / m[1:]), 0)
        for i, a, b, ha, hb in ((0, m[0], m[1], h[0], h[1]), (-1, m[-1], m[-2], h[-1], h[-2])):
            e = ((2 * ha + hb) * a - ha * b) / (ha + hb)
            d[i] = 0 if e * a <= 0 else (3 * a if a * b < 0 and abs(e) > 3 * abs(a) else e)
    x = np.asarray(x, float)
    i = np.clip(np.searchsorted(xk, x) - 1, 0, len(xk) - 2)
    t = (x - xk[i]) / h[i]
    q = np.clip(t, 0, 1)
    v = yk[i] * (1 + 2 * q) * (1 - q) ** 2 + h[i] * d[i] * q * (1 - q) ** 2 + yk[i + 1] * q * q * (3 - 2 * q) + h[i] * d[i + 1] * q * q * (q - 1)
    return v + np.where(t < 0, d[i] * h[i] * t, 0) + np.where(t > 1, d[i + 1] * h[i] * (t - 1), 0)


def blur(a, sigma, axis=-1):
    """Gauss tekislash; chetlari to'g'ri chiziq bo'ylab davom ettiriladi."""
    if sigma <= 0:
        return a
    s = sigma / H
    n = int(np.ceil(s * 3.5))
    k = np.exp(-0.5 * (np.arange(-n, n + 1) / s) ** 2)
    k /= k.sum()
    a = np.moveaxis(a, axis, -1)
    i = np.arange(1, n + 1)
    lo = a[..., :1] - (a[..., 1:2] - a[..., :1]) * i[::-1]
    hi = a[..., -1:] + (a[..., -1:] - a[..., -2:-1]) * i
    p = np.concatenate([lo, a, hi], -1)
    f = np.fft.irfft(np.fft.rfft(p, p.shape[-1] + 2 * n) * np.fft.rfft(k, p.shape[-1] + 2 * n), p.shape[-1] + 2 * n)
    return np.moveaxis(f[..., 2 * n:2 * n + a.shape[-1]], -1, axis)


def line(pts, u, s=0.05):
    """Nuqtalardan silliq chiziq. Son berilsa — o'zgarmas."""
    if np.isscalar(pts):
        return np.full(len(u), float(pts))
    p = np.array(sorted(pts), float)
    return blur(pchip(p[:, 0], p[:, 1], u), s)


def sheet(u, v, rows, su=0.05, sv=0.03, mirror=False):
    """
    Chiziqlar ustiga tortilgan yuza h(u, v). rows — [(v(u), h(u)), ...]: har biri nuqtalar yoki o'zgarmas son.
    mirror — v = 0 ga nisbatan simmetrik.
    """
    vk = np.array([line(a, u, su) for a, _ in rows])
    hk = np.array([line(b, u, su) for _, b in rows])
    if mirror:
        inner = vk[0].max() < 1e-6
        vk = np.concatenate([-vk[::-1][: len(vk) - inner], vk])
        hk = np.concatenate([hk[::-1][: len(hk) - inner], hk])
    out = np.empty((len(u), len(v)))
    for i in range(len(u)):
        k = np.maximum.accumulate(vk[:, i] + np.arange(len(vk)) * 1e-6)
        out[i] = pchip(k, hk[:, i], v)
    return blur(out, sv, 1)


class Tab:
    """Jadval: kubik B-splayn bilan o'qiladi, qiymat va ikki hosila birga."""

    def __init__(self, a, u0, v0):
        self.a, self.u0, self.v0 = np.asarray(a, np.float64), u0, v0

    def __call__(self, u, v):
        a = self.a
        fu, fv = (u - self.u0) / H, (v - self.v0) / H
        i, j = np.floor(fu).astype(int), np.floor(fv).astype(int)
        s, t = fu - i, fv - j
        bu = ((1 - s) ** 3 / 6, (3 * s ** 3 - 6 * s * s + 4) / 6, (-3 * s ** 3 + 3 * s * s + 3 * s + 1) / 6, s ** 3 / 6)
        bv = ((1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6)
        du = (-(1 - s) ** 2 / 2, (3 * s * s - 4 * s) / 2, (-3 * s * s + 2 * s + 1) / 2, s * s / 2)
        dv = (-(1 - t) ** 2 / 2, (3 * t * t - 4 * t) / 2, (-3 * t * t + 2 * t + 1) / 2, t * t / 2)
        flat, w = a.ravel(), a.shape[1]
        val = np.zeros(len(u)); gu = np.zeros(len(u)); gv = np.zeros(len(u))
        for p in range(4):
            row = np.clip(i + p - 1, 0, a.shape[0] - 1) * w
            r0 = np.zeros(len(u)); r1 = np.zeros(len(u))
            for q in range(4):
                c = flat[row + np.clip(j + q - 1, 0, w - 1)]
                r0 += c * bv[q]; r1 += c * dv[q]
            val += r0 * bu[p]; gu += r0 * du[p]; gv += r1 * bu[p]
        return val, gu / H, gv / H


# ——— Yuzani bo'rttirish: jadval ustida chizish

def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * t * (10 - 15 * t + 6 * t * t)


def rounded(pts, r=0.02, closed=True, seg=6):
    """Siniq chiziq burchaklarini r radius bilan yumaloqlaydi. Nuqta uchinchi soni — o'z radiusi."""
    p = [(q[0], q[1], q[2] if len(q) > 2 else r) for q in pts]
    n = len(p)
    out = []
    for i in range(n):
        x, y, rad = p[i]
        if (not closed and i in (0, n - 1)) or rad <= 0:
            out.append((x, y)); continue
        c = np.array((x, y)); a = np.array(p[i - 1][:2]) - c; b = np.array(p[(i + 1) % n][:2]) - c
        la, lb = np.hypot(*a), np.hypot(*b)
        if la < 1e-9 or lb < 1e-9:
            continue
        a, b = a / la, b / lb
        half = np.arccos(np.clip(a @ b, -1, 1)) / 2
        if half > 1.55:
            out.append((x, y)); continue
        d = min(rad / np.tan(half), la * 0.49, lb * 0.49)
        for k in range(seg + 1):
            t = k / seg
            q = c + a * d * (1 - t) ** 2 + b * d * t ** 2
            out.append(tuple(q))
    return np.array(out)


def spline(pts, closed=False, step=0.01):
    """Nuqtalardan o'tadigan silliq egri (Catmull–Rom, markazlashgan)."""
    p = np.array([q[:2] for q in pts], float)
    n = len(p)
    if n < 3:
        return p
    at = (lambda i: p[i % n]) if closed else (lambda i: p[i] if 0 <= i < n else (2 * p[0] - p[1] if i < 0 else 2 * p[-1] - p[-2]))
    out = []
    for i in range(n if closed else n - 1):
        a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
        t0, t1 = 0, max(np.hypot(*(b - a)) ** 0.5, 1e-6)
        t2 = t1 + max(np.hypot(*(c - b)) ** 0.5, 1e-6); t3 = t2 + max(np.hypot(*(d - c)) ** 0.5, 1e-6)
        for t in np.linspace(t1, t2, max(2, int(np.hypot(*(c - b)) / step) + 1), endpoint=False):
            a1 = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b
            a2 = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c
            a3 = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    if not closed:
        out.append(p[-1])
    return np.array(out)


def trace(path, a, b, closed=False):
    """Siniq chiziqqacha masofa, tomoni (chapda musbat) va chiziq bo'ylab ulushi."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    best = np.full(a.shape, 1e9); side = np.ones(a.shape); at = np.zeros(a.shape)
    pts = np.vstack([path, path[:1]]) if closed else np.asarray(path, float)
    seg = np.hypot(*np.diff(pts, axis=0).T)
    total = seg.sum() or 1
    run = 0
    for (ax, ay), (bx, by), l in zip(pts[:-1], pts[1:], seg):
        if l < 1e-9:
            continue
        ex, ey = bx - ax, by - ay
        t = np.clip(((a - ax) * ex + (b - ay) * ey) / (l * l), 0, 1)
        px, py = a - ax - ex * t, b - ay - ey * t
        d = px * px + py * py
        k = d < best
        best = np.where(k, d, best)
        side = np.where(k, np.where(ex * py - ey * px >= 0, 1.0, -1.0), side)
        at = np.where(k, (run + l * t) / total, at)
        run += l
    return np.sqrt(best), side, at


def inside(poly, a, b):
    odd = np.zeros(np.shape(a), bool)
    j = len(poly) - 1
    for i in range(len(poly)):
        (ax, ay), (bx, by) = poly[j], poly[i]
        if ay != by:
            odd ^= ((ay > b) != (by > b)) & (a < (bx - ax) * (b - ay) / (by - ay) + ax)
        j = i
    return odd


def sdf(poly, a, b):
    """Ko'pburchakkacha ishorali masofa: ichkarida manfiy."""
    lo, hi = poly.min(0) - 0.12, poly.max(0) + 0.12
    near = (a > lo[0]) & (a < hi[0]) & (b > lo[1]) & (b < hi[1])
    out = np.full(np.shape(a), 0.12)
    if near.any():
        d, _, _ = trace(poly, a[near], b[near], True)
        out[near] = np.where(inside(poly, a[near], b[near]), -d, np.minimum(d, 0.12))
    return out


class Paint:
    """Jadvalga bo'rtma, qirra va botiqlar chizadi. u, v — jadval o'qlari."""

    def __init__(self, a, u, v, mirror=False):
        self.a, self.u, self.v, self.mirror = a, u, v, mirror

    def _on(self, path, r):
        p = np.asarray(path)
        iu = np.where((self.u > p[:, 0].min() - r) & (self.u < p[:, 0].max() + r))[0]
        iv = np.where((self.v > p[:, 1].min() - r) & (self.v < p[:, 1].max() + r))[0]
        if not len(iu) or not len(iv):
            return None
        s = (slice(iu[0], iu[-1] + 1), slice(iv[0], iv[-1] + 1))
        return s, *np.meshgrid(self.u[s[0]], self.v[s[1]], indexing='ij')

    def _add(self, path, r, f):
        got = self._on(path, r)
        if got:
            s, a, b = got
            self.a[s] += f(a, b)
        if self.mirror:
            flipped = np.asarray(path) * [1, -1]
            got = self._on(flipped, r)
            if got:
                s, a, b = got
                self.a[s] += f(a, -b)
        return self

    @staticmethod
    def _ends(at, ends):
        k = np.ones_like(at)
        if ends[0] > 0: k = k * smooth(at / ends[0])
        if ends[1] > 0: k = k * smooth((1 - at) / ends[1])
        return k

    def ridge(self, path, amp, up, down, e=0.008, ends=(0.2, 0.2), curved=True):
        """Qirra: ikki yuza uchrashgan chiziq. up — chiziqning chap tomonidagi kenglik, down — o'ngdagi."""
        p = spline(path) if curved else np.asarray(path, float)

        def f(a, b):
            d, side, at = trace(p, a, b)
            w = np.where(side > 0, up, down)
            t = np.clip(1 - (np.sqrt(d * d + e * e) - e) / w, 0, 1)
            return amp * t * t * (2 - t) * self._ends(at, ends)
        return self._add(p, max(up, down) + 0.02, f)

    def bump(self, path, amp, r, ends=(0, 0), curved=True):
        """Yumaloq bo'rtma (amp > 0) yoki ariqcha (amp < 0)."""
        p = spline(path) if curved and len(path) > 2 else np.asarray(path, float)

        def f(a, b):
            d, _, at = trace(p, a, b)
            return amp * smooth(1 - d / r) * self._ends(at, ends)
        return self._add(p, r + 0.02, f)

    def pool(self, poly, amp, soft, r=0.03, ramp=None):
        """Yopiq soha: butunlay ko'tariladi yoki botadi, cheti soft kenglikda silliq. ramp — (yo'nalish, boshi, oxiri)."""
        p = rounded(poly, r)

        def f(a, b):
            d = sdf(p, a, b)
            k = smooth(-d / soft)
            if ramp:
                (du, dv), lo, hi = ramp
                k = k * smooth((a * du + b * dv - lo) / (hi - lo))
            return amp * k
        return self._add(p, 0.02, f)

    def step(self, path, amp, w, fade, curved=True, ends=(0.1, 0.1)):
        """Pog'ona: chiziqning chap tomoni amp ga ko'tariladi va fade masofada qaytib tushadi."""
        p = spline(path) if curved else np.asarray(path, float)

        def f(a, b):
            d, side, at = trace(p, a, b)
            return amp * np.where(side > 0, smooth(0.5 + d / w), smooth(0.5 - d / w)) * smooth(1 - d / fade) * self._ends(at, ends)
        return self._add(p, fade + 0.02, f)

    def ring(self, u0, v0, r, amp, width, inner=0.05):
        """G'ildirak hoshiyasi: aylana chetida eng baland, tashqariga asta singadi."""
        a, b = np.meshgrid(self.u - u0, self.v - v0, indexing='ij')
        d = np.hypot(a, b) - r
        t = np.clip(1 - np.sqrt(np.maximum(d, 0) ** 2 + 0.0004) / width + 0.02 / width, 0, 1)
        self.a += amp * np.where(d > 0, t * t * (3 - 2 * t), smooth(1 + d / max(inner, 1e-6) * 0.2))
        return self


# ——— Maydonlar: masofa va yo'nalish

class Node:
    __slots__ = ('v', 'g')

    def __init__(self, v, g):
        self.v, self.g = v, g

    def shift(self, d):
        return Node(self.v + d, self.g)

    def __neg__(self):
        return Node(-self.v, -self.g)


def height(tab, u, v, w, axes, sign=1):
    """w - tab(u, v): axes — u, v, w o'qlarining raqami."""
    h, hu, hv = tab(u, v)
    n = 1 / np.sqrt(1 + hu * hu + hv * hv)
    g = np.zeros((3, len(u)))
    g[axes[0]], g[axes[1]], g[axes[2]] = -hu * n * sign, -hv * n * sign, n * sign
    return Node((w - h) * n * sign, g)


def smax(a, b, r):
    """Ikki yuzaning kesishmasi, burchagi r radiusli (ikkinchi hosilasi uzluksiz)."""
    k = np.maximum(np.asarray(r, float) * 1.76, 1e-5)
    h = np.maximum(k - np.abs(a.v - b.v), 0) / k
    lead = a.v >= b.v
    half = h * h / 2
    wa = np.where(lead, 1 - half, half)
    return Node(np.maximum(a.v, b.v) + h * h * h * k / 6, a.g * wa + b.g * (1 - wa))


def smin(a, b, r):
    return -smax(-a, -b, r)


# ——— To'r

class Mesh:
    """Uchburchakli to'r; har uchburchakning belgisi bor (bo'yoq, oyna, panjara...)."""

    def __init__(self, V, N, T, L=None):
        self.V, self.N, self.T = V, N, np.asarray(T, np.int64)
        self.L = np.zeros(len(T), int) if L is None else L

    def cut(self, new, d, only=None):
        """d < 0 bo'lgan qismga new belgisini beradi; chegara uchburchaklari aniq kesiladi."""
        V, N, T, L = self.V, self.N, self.T, self.L
        d = np.where(np.abs(d) < 1e-7, 1e-7, d)
        neg = d[T] < 0
        count = neg.sum(1)
        ok = np.ones(len(T), bool) if only is None else np.isin(L, only)
        L[(count == 3) & ok] = new
        mix = (count > 0) & (count < 3) & ok
        if not mix.any():
            return self
        t, lone, lab = T[mix], count[mix] == 1, L[mix]
        # Yolg'iz uch birinchi o'ringa keltiriladi.
        first = np.argmax(neg[mix] == lone[:, None], 1)
        r = np.arange(len(t))
        a, b, c = t[r, first], t[r, (first + 1) % 3], t[r, (first + 2) % 3]
        edges = np.concatenate([np.stack([a, b], 1), np.stack([a, c], 1)])
        key = np.sort(edges, 1)
        u, inv = np.unique(key[:, 0] * len(V) + key[:, 1], return_inverse=True)
        p, q = u // len(V), u % len(V)
        k = (d[p] / (d[p] - d[q]))[:, None]
        nv = V[p] + (V[q] - V[p]) * k
        nn = N[p] + (N[q] - N[p]) * k
        nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12
        base = len(V)
        ab, ac = base + inv[:len(a)], base + inv[len(a):]
        tip = np.stack([a, ab, ac], 1)
        rest1, rest2 = np.stack([ab, b, c], 1), np.stack([ab, c, ac], 1)
        self.V, self.N = np.vstack([V, nv]), np.vstack([N, nn])
        self.T = np.vstack([T[~mix], tip, rest1, rest2])
        self.L = np.concatenate([L[~mix], np.where(lone, new, lab), np.where(lone, lab, new), np.where(lone, lab, new)])
        area = np.linalg.norm(np.cross(self.V[self.T[:, 1]] - self.V[self.T[:, 0]], self.V[self.T[:, 2]] - self.V[self.T[:, 0]]), axis=1)
        keep = area > 1e-11
        self.T, self.L = self.T[keep], self.L[keep]
        return self

    def part(self, label):
        """Shu belgili bo'lak, o'z nuqtalari bilan."""
        t = self.T[np.isin(self.L, label)]
        used, inv = np.unique(t, return_inverse=True)
        return self.V[used], self.N[used], inv.reshape(-1, 3)

    def loops(self, label, away=None):
        """Bo'lak chegarasi: nuqtalar raqamlari zanjiri, bo'lak chap tomonda qoladi. away — faqat shu belgilar bilan chegara."""
        L = np.isin(self.L, label)
        t = self.T[L]
        e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
        n = len(self.V)
        fwd, back = e[:, 0] * n + e[:, 1], e[:, 1] * n + e[:, 0]
        free = e[~np.isin(fwd, back)]
        if away is not None:
            o = self.T[np.isin(self.L, away)]
            oe = np.concatenate([o[:, [0, 1]], o[:, [1, 2]], o[:, [2, 0]]])
            free = free[np.isin(free[:, 1] * n + free[:, 0], oe[:, 0] * n + oe[:, 1])]
        nxt = {}
        for a, b in free:
            nxt.setdefault(int(a), []).append(int(b))
        ends = {int(b) for b in free[:, 1]}
        out = []

        def walk(s):
            chain = [s]
            while nxt.get(chain[-1]):
                chain.append(nxt[chain[-1]].pop())
                if chain[-1] == s:
                    break
            if len(chain) > 4:
                out.append(np.array(chain))
        for s in [a for a in list(nxt) if a not in ends]:
            walk(s)
        for s in list(nxt):
            while nxt[s]:
                walk(s)
        return out


def surface_net(field, h=0.006, box=((-2.9, 2.9), (-0.5, 1.75), (0, 1.2))):
    """Maydonning nol yuzasi. Avval yirik, keyin yuza atrofida mayda katakda hisoblanadi; nuqtalar yuzaga aniq tushiriladi."""
    lo = np.array([b[0] for b in box]) - [0, 0, 2 * h]
    size = np.ceil((np.array([b[1] for b in box]) - lo) / (h * 4)).astype(int) * 4
    step = 4
    idx = np.stack(np.meshgrid(*[np.arange(0, s + 1, step) for s in size], indexing='ij'), -1).reshape(-1, 3)
    value = np.full(size + 2, 1.0, np.float32)
    known = np.zeros(size + 2, bool)
    while True:
        out = np.empty(len(idx))
        for a in range(0, len(idx), 400_000):
            out[a:a + 400_000] = field(lo + idx[a:a + 400_000] * h).v
        value[tuple(idx.T)] = out
        known[tuple(idx.T)] = True
        if step == 1:
            break
        near = idx[np.abs(out) < step * h * 1.35]
        step //= 2
        off = np.stack(np.meshgrid(*[np.arange(-step, step + 1, step)] * 3, indexing='ij'), -1).reshape(-1, 3)
        todo = np.zeros(size + 2, bool)
        for o in off:
            q = near + o
            q = q[((q >= 0) & (q <= size)).all(1)]
            todo[tuple(q.T)] = True
        if step > 1:
            todo &= True
        else:
            todo &= ~known
        idx = np.argwhere(todo)
    corner = np.stack(np.meshgrid([0, 1], [0, 1], [0, 1], indexing='ij'), -1).reshape(-1, 3)
    cells = np.argwhere(known[:-1, :-1, :-1])
    full = np.ones(len(cells), bool)
    vals = np.empty((len(cells), 8), np.float32)
    for k, c in enumerate(corner):
        q = tuple((cells + c).T)
        full &= known[q]
        vals[:, k] = value[q]
    neg = vals < 0
    live = full & neg.any(1) & ~neg.all(1)
    cells, vals, neg = cells[live], vals[live], neg[live]
    pairs = [(a, b) for a in range(8) for b in range(a + 1, 8) if np.abs(corner[a] - corner[b]).sum() == 1]
    sum_, cnt = np.zeros((len(cells), 3)), np.zeros(len(cells))
    for a, b in pairs:
        x = neg[:, a] != neg[:, b]
        t = np.where(x, vals[:, a] / np.where(x, vals[:, a] - vals[:, b], 1), 0)[:, None]
        sum_ += np.where(x[:, None], corner[a] + (corner[b] - corner[a]) * t, 0)
        cnt += x
    V = lo + (cells + sum_ / cnt[:, None]) * h
    for _ in range(3):
        for a in range(0, len(V), 400_000):
            n = field(V[a:a + 400_000])
            g2 = (n.g ** 2).sum(0) + 1e-9
            V[a:a + 400_000] -= np.clip(n.v / g2, -h, h)[None].repeat(3, 0).T * n.g.T
    N = np.concatenate([field(V[a:a + 400_000]).g.T for a in range(0, len(V), 400_000)])
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    where = np.full(size + 2, -1, np.int32)
    where[tuple(cells.T)] = np.arange(len(cells))
    quads = []
    for ax in range(3):
        u, v = np.eye(3, dtype=int)[(ax + 1) % 3], np.eye(3, dtype=int)[(ax + 2) % 3]
        e = np.eye(3, dtype=int)[ax]
        end = int(np.where((corner == e).all(1))[0][0])
        x = neg[:, 0] != neg[:, end]
        c, inward = cells[x], neg[x, 0]
        c_ok = ((c - u - v) >= 0).all(1)
        c, inward = c[c_ok], inward[c_ok]
        q = np.stack([where[tuple(c.T)], where[tuple((c - u).T)], where[tuple((c - u - v).T)], where[tuple((c - v).T)]], 1)
        good = (q >= 0).all(1)
        q, inward = q[good], inward[good]
        quads.append(np.where(inward[:, None], q, q[:, ::-1]))
    q = np.vstack(quads)
    # Qisqaroq diagonal bo'yicha ikki uchburchak.
    d1 = np.linalg.norm(V[q[:, 0]] - V[q[:, 2]], axis=1)
    d2 = np.linalg.norm(V[q[:, 1]] - V[q[:, 3]], axis=1)
    s = d1 <= d2
    T = np.vstack([q[s][:, [0, 1, 2]], q[s][:, [0, 2, 3]], q[~s][:, [0, 1, 3]], q[~s][:, [1, 2, 3]]])
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    flip = (fn * N[T].sum(1)).sum(1) < 0
    T[flip] = T[flip][:, [0, 2, 1]]
    m = Mesh(V, N, T)
    # O'rta tekislik: ko'zgu nusxasi bilan choksiz tutashadi.
    m.cut(-1, m.V[:, 2].copy())
    keep = m.L != -1
    m.T, m.L = m.T[keep], m.L[keep]
    seam = np.abs(m.V[:, 2]) < 1e-6
    m.V[seam, 2] = 0
    m.N[seam, 2] = 0
    m.N /= np.linalg.norm(m.N, axis=1, keepdims=True) + 1e-12
    used, inv = np.unique(m.T, return_inverse=True)
    return Mesh(m.V[used], m.N[used], inv.reshape(-1, 3), m.L)


def project(field, view, pts, reach=(3.0, -1.0)):
    """Ko'rinishda chizilgan nuqtalarni yuzaga tushiradi: tashqaridan ichkariga qarab birinchi to'qnashuv."""
    pts = np.asarray(pts, float)
    n = len(pts)
    axis, sign = {'front': (0, 1), 'rear': (0, -1), 'side': (2, 1), 'top': (1, 1)}[view]
    far = {'front': 2.95, 'rear': 2.95, 'side': 1.25, 'top': 1.75}[view]
    near = {'front': 0.2, 'rear': 0.2, 'side': 0.0, 'top': -0.3}[view]
    s = np.arange(far, near, -0.02)
    P = np.zeros((n, len(s), 3))
    a, b = {'front': (2, 1), 'rear': (2, 1), 'side': (0, 1), 'top': (0, 2)}[view]
    P[..., a] = pts[:, None, 0]; P[..., b] = pts[:, None, 1]; P[..., axis] = s * sign
    v = field(P.reshape(-1, 3)).v.reshape(n, len(s))
    hit = v < 0
    k = np.argmax(hit, 1)
    ok = hit.any(1) & (k > 0)
    hi, lo = s[np.maximum(k - 1, 0)].copy(), s[k].copy()
    q = P[:, 0].copy()
    for _ in range(18):
        mid = (hi + lo) / 2
        q[:, axis] = mid * sign
        out = field(q).v > 0
        hi, lo = np.where(out, mid, hi), np.where(out, lo, mid)
    q[:, axis] = (hi + lo) / 2 * sign
    g = field(q).g.T
    return q, g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-12), ok
