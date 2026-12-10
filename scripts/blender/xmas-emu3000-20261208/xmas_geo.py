"""聖誕燈光列車的裝飾幾何：純 numpy 的程序化基本形狀，輸出三角形湯（每頂點位置＋法向量）。

座標慣例同車庫車模：+X 車頭、+Y 左、+Z 上，單位公尺，輪底 z=0。
每個形狀都自己給法向量（平滑面用格點差分，硬邊拆成不同片），三角形一律逆時針朝外。
不用 bpy：用 Blender 附的 python（有 numpy）就能跑，同一份輸入每次產出同一份位元組。
"""
import math
import numpy as np


def lin(hexs):
    """'RRGGBB'（sRGB）→ 線性 RGB（車庫 drawGroups 的 color 是線性值）。"""
    out = []
    for i in (0, 2, 4):
        c = int(hexs[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return out


def unit(v):
    v = np.asarray(v, float)
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(n < 1e-12, 1, n)


class X:
    """仿射變換：p' = M p + t。法向量用逆轉置。"""

    def __init__(self, M=None, t=(0, 0, 0)):
        self.M = np.eye(3) if M is None else np.asarray(M, float)
        self.t = np.asarray(t, float)

    def __call__(self, P):
        return np.asarray(P, float) @ self.M.T + self.t

    def n(self, N):
        return unit(np.asarray(N, float) @ np.linalg.inv(self.M))

    def __matmul__(self, o):   # self ∘ o：先做 o 再做 self
        return X(self.M @ o.M, self.M @ o.t + self.t)

    @staticmethod
    def at(*t):
        return X(None, t[0] if len(t) == 1 else t)

    @staticmethod
    def scale(sx, sy=None, sz=None):
        sy = sx if sy is None else sy
        sz = sx if sz is None else sz
        return X(np.diag([sx, sy, sz]))

    @staticmethod
    def rot(axis, ang):
        a = unit(axis)
        c, s = math.cos(ang), math.sin(ang)
        K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
        return X(np.eye(3) * c + s * K + (1 - c) * np.outer(a, a))

    @staticmethod
    def rz(ang):
        return X.rot((0, 0, 1), ang)

    @staticmethod
    def ry(ang):
        return X.rot((0, 1, 0), ang)

    @staticmethod
    def rx(ang):
        return X.rot((1, 0, 0), ang)

    @staticmethod
    def frame(zdir, xhint=(1, 0, 0)):
        """局部 +Z 對到 zdir；局部 +X 盡量靠 xhint。"""
        z = unit(zdir)
        x = np.asarray(xhint, float)
        x = x - z * np.dot(x, z)
        if np.linalg.norm(x) < 1e-6:
            x = np.cross(z, (0, 1, 0))
            if np.linalg.norm(x) < 1e-6:
                x = np.cross(z, (1, 0, 0))
        x = unit(x)
        y = np.cross(z, x)
        return X(np.stack([x, y, z], axis=1))


I = X()


class Soup:
    """材質名 → 三角形（n,3,6：位置＋法向量）。"""

    def __init__(self):
        self.groups = {}

    def add(self, mat, P, N):
        P = np.asarray(P, float).reshape(-1, 3, 3)
        N = unit(np.asarray(N, float).reshape(-1, 3, 3))
        if not len(P):
            return
        # 朝向：幾何法向量要跟給的頂點法向量同側，否則換頂點順序。退化的丟掉。
        g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        area = np.linalg.norm(g, axis=1)
        keep = area > 1e-10
        P, N, g = P[keep], N[keep], g[keep]
        flip = np.einsum('ij,ij->i', g, N.sum(1)) < 0
        P[flip] = P[flip][:, [0, 2, 1]]
        N[flip] = N[flip][:, [0, 2, 1]]
        self.groups.setdefault(mat, []).append(np.concatenate([P, N], axis=2))

    def merge(self, other, xf=I):
        for mat, parts in other.groups.items():
            for a in parts:
                self.groups.setdefault(mat, []).append(np.concatenate([xf(a[..., :3]), xf.n(a[..., 3:])], axis=2))

    def array(self, mat):
        return np.concatenate(self.groups[mat]) if mat in self.groups else np.zeros((0, 3, 6))

    def tris(self, mat=None):
        return sum(len(a) for m, parts in self.groups.items() if mat in (None, m) for a in parts)

    def bounds(self):
        allp = np.concatenate([a[..., :3].reshape(-1, 3) for parts in self.groups.values() for a in parts])
        return allp.min(0), allp.max(0)


def grid(soup, mat, P, xf=I, wrap_u=False, wrap_v=False, flip=False, N=None):
    """P[i,j]（nu,nv,3）格點曲面；法向量取格點差分的 du×dv（flip 反向）。退化的極點列用鄰列補。"""
    P = np.asarray(P, float)
    nu, nv = P.shape[:2]
    if N is None:
        def d(a, axis, wrap):
            f = np.roll(a, -1, axis) - np.roll(a, 1, axis)
            if not wrap:
                sl0 = [slice(None)] * 3
                sl1 = [slice(None)] * 3
                sl0[axis], sl1[axis] = 0, 1
                f[tuple(sl0)] = a[tuple(sl1)] - a[tuple(sl0)]
                sl0[axis], sl1[axis] = -1, -2
                f[tuple(sl0)] = a[tuple(sl0)] - a[tuple(sl1)]
            return f
        n = np.cross(d(P, 0, wrap_u), d(P, 1, wrap_v))
        ln = np.linalg.norm(n, axis=2)
        bad = ln < 1e-9
        n = n / np.where(bad, 1, ln)[..., None]
        if bad.any():
            # 極點：整列同一點。取鄰列（沿 v）已知法向量的平均；再不行就從鄰列重心指向極點。
            for j in range(nv):
                if bad[:, j].all():
                    k = j + 1 if j + 1 < nv else j - 1
                    c = P[:, k].mean(0)
                    v = P[0, j] - c
                    if np.linalg.norm(v) < 1e-9:
                        v = n[:, k].mean(0)
                    n[:, j] = unit(v)
                elif bad[:, j].any():
                    for i in np.where(bad[:, j])[0]:
                        n[i, j] = unit(n[(i - 1) % nu, j] + n[(i + 1) % nu, j])
        N = -n if flip else n
        # 極點列的方向由鄰列決定，不吃 flip。
        for j in range(nv):
            if bad[:, j].all():
                N[:, j] = n[:, j]
    P = xf(P)
    N = xf.n(N)
    iu = np.arange(nu if wrap_u else nu - 1)
    iv = np.arange(nv if wrap_v else nv - 1)
    a, b = np.meshgrid(iu, iv, indexing='ij')
    a2, b2 = (a + 1) % nu, (b + 1) % nv
    V = np.concatenate([P, N], axis=2)
    q = [V[a, b], V[a2, b], V[a2, b2], V[a, b2]]
    t = np.concatenate([np.stack([q[0], q[1], q[2]], axis=2), np.stack([q[0], q[2], q[3]], axis=2)]).reshape(-1, 3, 6)
    soup.add(mat, t[..., :3], t[..., 3:])


def lathe(soup, mat, prof, seg=12, xf=I, rmod=None, zmod=None, phase=0.):
    """繞局部 Z 的旋轉體。prof：[(r,z)…]，由下往上、由軸心往外再收回（外側在走向的右邊）。
    prof 可以是多段（list of list），段與段之間是硬邊。rmod(θ,k)／zmod(θ,k)：半徑倍率與高度偏移（k＝沿輪廓 0–1）。"""
    segs = prof if isinstance(prof[0][0], (list, tuple)) else [prof]
    th = phase + np.arange(seg) * (2 * math.pi / seg)
    for pr in segs:
        pr = np.asarray(pr, float)
        k = np.linspace(0, 1, len(pr))
        shape = (seg, len(pr))
        r = np.broadcast_to(pr[:, 0][None, :] * (rmod(th[:, None], k[None, :]) if rmod else 1.), shape)
        z = np.broadcast_to(pr[:, 1][None, :] + (zmod(th[:, None], k[None, :]) if zmod else 0.), shape)
        P = np.stack([r * np.cos(th)[:, None], r * np.sin(th)[:, None], z], axis=2)
        grid(soup, mat, P, xf, wrap_u=True)


def sphere(soup, mat, c, r, seg=10, rings=6, s=(1, 1, 1), xf=I):
    ph = np.linspace(0, math.pi, rings + 1)
    prof = [(math.sin(p), -math.cos(p)) for p in ph]
    prof[0], prof[-1] = (0., -1.), (0., 1.)
    lathe(soup, mat, prof, seg, xf @ X.at(c) @ X.scale(r * s[0], r * s[1], r * s[2]))


def tube(soup, mat, path, r, seg=8, xf=I, caps=True, up=None, sx=1., sy=1., closed=False):
    """沿折線掃出管子。r：純量或每點一個。斷面橢圓 sx（沿起始法向 up）× sy。closed：首尾相接。"""
    Q = np.asarray(path, float)
    n = len(Q)
    rr = np.full(n, r, float) if np.isscalar(r) else np.asarray(r, float)
    T = np.roll(Q, -1, 0) - np.roll(Q, 1, 0)
    if not closed:
        T[0], T[-1] = Q[1] - Q[0], Q[-1] - Q[-2]
    T = unit(T)
    u0 = np.asarray(up if up is not None else (0, 0, 1), float)
    u0 = u0 - T[0] * np.dot(u0, T[0])
    if np.linalg.norm(u0) < 1e-6:
        u0 = np.cross(T[0], (1, 0, 0))
    u0 = unit(u0)
    Nn = [u0]
    for k in range(1, n):   # 平行移動
        v = Nn[-1] - T[k] * np.dot(Nn[-1], T[k])
        Nn.append(unit(v))
    Nn = np.array(Nn)
    B = np.cross(T, Nn)
    th = np.arange(seg) * (2 * math.pi / seg)
    P = Q[None, :, :] + rr[None, :, None] * (sx * np.cos(th)[:, None, None] * Nn[None] + sy * np.sin(th)[:, None, None] * B[None])
    grid(soup, mat, P, xf, wrap_u=True, wrap_v=closed)
    if caps and not closed:
        for k, sgn in ((0, -1.), (n - 1, 1.)):
            ring = P[:, k]
            c = Q[k]
            tri = np.stack([np.broadcast_to(c, ring.shape), ring, np.roll(ring, -1, 0)], axis=1)
            soup.add(mat, xf(tri), np.broadcast_to(xf.n(sgn * T[k]), tri.shape))


def poly(soup, mat, pts, normal, xf=I):
    """凸多邊形扇形。"""
    pts = np.asarray(pts, float)
    tri = np.stack([np.broadcast_to(pts[0], pts[1:-1].shape), pts[1:-1], pts[2:]], axis=1)
    soup.add(mat, xf(tri), np.broadcast_to(xf.n(normal), tri.shape))


def rbox(soup, mat, size, xf=I, bevel=.01):
    """倒角盒：六個面各自平法向量，倒角帶上的法向量在兩面之間漸變，看起來是圓邊。原點在盒心。"""
    h = np.asarray(size, float) / 2
    b = min(bevel, h.min() * .49)
    faces = {}
    for a in range(3):
        o1, o2 = (a + 1) % 3, (a + 2) % 3
        for s in (-1, 1):
            nrm = np.zeros(3)
            nrm[a] = s
            pts = []
            for s1, s2 in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                p = np.zeros(3)
                p[a], p[o1], p[o2] = s * h[a], s1 * (h[o1] - b), s2 * (h[o2] - b)
                pts.append(p)
            faces[(a, s)] = (np.array(pts), nrm)
            poly(soup, mat, pts, nrm, xf)

    def corner(a, s, s1a, s1, s2a, s2):
        p = np.zeros(3)
        p[a] = s * h[a]
        p[s1a] = s1 * (h[s1a] - b)
        p[s2a] = s2 * (h[s2a] - b)
        return p
    # 12 條邊
    for a in range(3):
        o1, o2 = (a + 1) % 3, (a + 2) % 3
        for s1 in (-1, 1):
            for s2 in (-1, 1):
                n1, n2 = np.zeros(3), np.zeros(3)
                n1[o1], n2[o2] = s1, s2
                q = [corner(o1, s1, a, -1, o2, s2), corner(o1, s1, a, 1, o2, s2), corner(o2, s2, a, 1, o1, s1), corner(o2, s2, a, -1, o1, s1)]
                P = np.array([[q[0], q[1], q[2]], [q[0], q[2], q[3]]])
                N = np.array([[n1, n1, n2], [n1, n2, n2]])
                soup.add(mat, xf(P), xf.n(N))
    # 8 個角
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                P = np.array([[corner(0, sx, 1, sy, 2, sz), corner(1, sy, 0, sx, 2, sz), corner(2, sz, 0, sx, 1, sy)]])
                N = np.array([[[sx, 0, 0], [0, sy, 0], [0, 0, sz]]], float)
                soup.add(mat, xf(P), xf.n(N))


def prism(soup, mat, n, r, h, xf=I, bevel=.012, rot=0., lid=None, lid_h=0.):
    """正 n 邊形柱（底在 z=0）。側面各自平面；頂面內縮、倒角帶法向量漸變。lid：蓋子另一種材質（上面 lid_h 那段）。"""
    th = rot + (np.arange(n) + .5) * (2 * math.pi / n)
    ring = lambda rad, z: np.stack([rad * np.cos(th), rad * np.sin(th), np.full(n, z)], axis=1)
    b = min(bevel, r * .3, h * .45)
    r0, r1, rt = ring(r, 0), ring(r, h - b), ring(r - b, h)
    split = h - lid_h if lid and lid_h > 0 else None
    for i in range(n):
        j = (i + 1) % n
        mid = (th[i] + th[j]) / 2 if j else (th[i] + th[j] + 2 * math.pi) / 2
        nrm = np.array([math.cos(mid), math.sin(mid), 0.])
        up = np.array([0, 0, 1.])
        if split is not None:
            rs = ring(r, split)
            poly(soup, mat, [r0[i], r0[j], rs[j], rs[i]], nrm, xf)
            poly(soup, lid, [rs[i], rs[j], r1[j], r1[i]], nrm, xf)
        else:
            poly(soup, mat, [r0[i], r0[j], r1[j], r1[i]], nrm, xf)
        P = np.array([[r1[i], r1[j], rt[j]], [r1[i], rt[j], rt[i]]])
        N = np.array([[nrm, nrm, up], [nrm, up, up]])
        soup.add(lid or mat, xf(P), xf.n(N))
    poly(soup, lid or mat, rt, (0, 0, 1), xf)
    poly(soup, mat, r0[::-1], (0, 0, -1), xf)


def star(soup, mat, R, r, t, xf=I, n=5):
    """立體星（局部 XZ 平面，厚度沿 Y）：中心前後凸起，每片一個平面，會反光。"""
    th = math.pi / 2 + np.arange(2 * n) * (math.pi / n)
    rad = np.where(np.arange(2 * n) % 2 == 0, R, r)
    rim = np.stack([rad * np.cos(th), np.zeros(2 * n), rad * np.sin(th)], axis=1)
    for s in (-1, 1):
        c = np.array([0, s * t, 0.])
        for i in range(2 * n):
            a, b = rim[i], rim[(i + 1) % (2 * n)]
            nrm = np.cross(a - c, b - c)
            if np.dot(nrm, c) < 0:
                nrm = -nrm
            soup.add(mat, xf(np.array([[c, a, b]])), np.broadcast_to(xf.n(nrm), (1, 3, 3)))


def bow(soup, mat, xf=I, L=.16, W=.10, wid=.04, thick=.008, tails=.14, knot=None, seg=6):
    """蝴蝶結（局部 XZ 平面，緞帶寬度沿 Y）：兩個水滴形的環、兩條尾巴、中間一個結。"""
    t = np.linspace(0, 2 * math.pi, 15)[:-1]
    for sgn in (-1, 1):
        x = sgn * L * (1 - np.cos(t)) / 2
        z = W * np.sin(t) * (1 - np.cos(t)) / 2 * 1.5 + .018 * (1 - np.cos(t)) / 2
        path = np.stack([x, np.zeros_like(t), z], axis=1)
        tube(soup, mat, path, 1., seg, xf, caps=False, up=(0, 1, 0), sx=wid / 2, sy=thick / 2, closed=True)
        if tails:
            tp = np.array([[sgn * .012, 0, -.01], [sgn * tails * .42, 0, -tails * .55], [sgn * tails * .62, 0, -tails]])
            tube(soup, mat, tp, 1., seg, xf, caps=True, up=(0, 1, 0), sx=wid / 2 * .9, sy=thick / 2)
    sphere(soup, knot or mat, (0, 0, .008), 1., 8, 5, (L * .16, wid * .62, W * .34), xf)


def puffbow(soup, mat, xf=I, L=.16, W=.11, thick=.036, tails=.15, knot=None, seg=6, n=8):
    """鼓鼓的蝴蝶結（局部 XZ 平面，厚度沿 Y）：兩片枕頭狀的翼（靠結窄、外端圓、翼尖略上揚）、兩條尾巴、中間一個結。
    每個角度都看得出是蝴蝶結，貼在牆上（局部 +Y 朝外）或立在盒頂都能用。"""
    v = np.linspace(0, 1, n)
    prof = np.maximum(.22 * (1 - v), np.sin(np.pi * v ** 1.45) ** .75)
    th = np.arange(seg) * (2 * math.pi / seg)
    for sgn in (-1, 1):
        x = sgn * L * v
        hy = thick / 2 * (.45 + .55 * prof)
        hz = W / 2 * prof
        P = np.stack([np.broadcast_to(x[None, :], (seg, n)), np.cos(th)[:, None] * hy[None, :],
                      np.sin(th)[:, None] * hz[None, :] + (.22 * W * v)[None, :]], axis=2)
        grid(soup, mat, P, xf, wrap_u=True, flip=sgn < 0)
        if tails:
            tp = np.array([[sgn * .010, 0, -.012], [sgn * tails * .36, 0, -tails * .58], [sgn * tails * .58, 0, -tails]])
            tube(soup, mat, tp, [.55, 1., 1.2], max(4, seg - 2), xf, caps=True, up=(0, 1, 0), sx=thick * .32, sy=W * .20)
    sphere(soup, knot or mat, (0, 0, .004), 1., seg + 2, 4, (L * .17, thick * .72, W * .30), xf)


def chaikin(pts, rounds=2):
    """封閉折線切角平滑。"""
    P = np.asarray(pts, float)
    for _ in range(rounds):
        Q = np.roll(P, -1, 0)
        P = np.stack([P * .75 + Q * .25, P * .25 + Q * .75], axis=1).reshape(-1, P.shape[1])
    return P


def closed_resample(pts, step):
    """封閉折線照弧長等距取點。"""
    P = np.asarray(pts, float)
    Q = np.concatenate([P, P[:1]])
    d = np.linalg.norm(Q[1:] - Q[:-1], axis=1)
    acc = np.concatenate([[0], np.cumsum(d)])
    n = max(3, int(round(acc[-1] / step)))
    s = np.arange(n) * (acc[-1] / n)
    k = np.clip(np.searchsorted(acc, s, side='right') - 1, 0, len(P) - 1)
    f = (s - acc[k]) / np.where(d[k] < 1e-12, 1, d[k])
    return Q[k] + (Q[k + 1] - Q[k]) * f[:, None]


def bulb(soup, mat, socket, base, direction, length=.15, radius=.058, seg=8, xf=I):
    """梨形燈泡：base 是燈座（接電線那端），direction 是燈泡指的方向。"""
    f = X.at(base) @ X.frame(direction)
    L, R = length, radius
    s0 = L * .24
    lathe(soup, socket, [[(0, 0), (R * .46, 0)], [(R * .46, 0), (R * .46, s0)]], seg, xf @ f)
    prof = [(R * .44, s0), (R * .80, s0 + (L - s0) * .28), (R, s0 + (L - s0) * .56), (R * .86, s0 + (L - s0) * .80), (R * .50, s0 + (L - s0) * .95), (0, L)]
    lathe(soup, mat, prof, seg, xf @ f)


def swag(a, b, sag, n=12):
    """兩個錨點之間垂下來的拋物線（往 −Z 垂）。"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    s = np.linspace(0, 1, n + 1)
    P = a[None] + (b - a)[None] * s[:, None]
    P[:, 2] -= sag * 4 * s * (1 - s)
    return P


def resample(path, step):
    """折線照弧長等距取點，回傳 (點, 切線)。"""
    Q = np.asarray(path, float)
    d = np.linalg.norm(Q[1:] - Q[:-1], axis=1)
    acc = np.concatenate([[0], np.cumsum(d)])
    n = max(1, int(round(acc[-1] / step)))
    s = (np.arange(n) + .5) * (acc[-1] / n)
    k = np.clip(np.searchsorted(acc, s) - 1, 0, len(Q) - 2)
    f = (s - acc[k]) / np.where(d[k] < 1e-12, 1, d[k])
    return Q[k] + (Q[k + 1] - Q[k]) * f[:, None], unit(Q[k + 1] - Q[k])


class Caster:
    """對一份三角形湯打光線（Möller–Trumbore），拿來把裝飾貼到車殼表面。"""

    def __init__(self, V):
        V = np.asarray(V, float).reshape(-1, 3, 3)
        self.v0 = V[:, 0]
        self.e1 = V[:, 1] - V[:, 0]
        self.e2 = V[:, 2] - V[:, 0]
        self.n = unit(np.cross(self.e1, self.e2))

    def hit(self, o, d):
        """回傳 (t, 法向量)；沒打到回傳 (None, None)。"""
        o, d = np.asarray(o, float), unit(d)
        h = np.cross(d, self.e2)
        a = np.einsum('ij,ij->i', self.e1, h)
        ok = np.abs(a) > 1e-12
        f = 1. / np.where(ok, a, 1)
        s = o - self.v0
        u = f * np.einsum('ij,ij->i', s, h)
        q = np.cross(s, self.e1)
        v = f * (q @ d)
        t = f * np.einsum('ij,ij->i', self.e2, q)
        ok &= (u >= -1e-9) & (v >= -1e-9) & (u + v <= 1 + 1e-9) & (t > 1e-6)
        if not ok.any():
            return None, None
        t = np.where(ok, t, np.inf)
        i = int(np.argmin(t))
        n = self.n[i]
        if np.dot(n, d) > 0:
            n = -n
        return float(t[i]), n

    def side(self, x, z, sgn):
        """車側表面：從外側（y=±3）往車內打，回傳 (y, 法向量)。"""
        t, n = self.hit((x, sgn * 3., z), (0, -sgn, 0))
        return (None, None) if t is None else (sgn * (3. - t), n)

    def top(self, x, y):
        """從上往下打，回傳 (z, 法向量)。"""
        t, n = self.hit((x, y, 6.), (0, 0, -1))
        return (None, None) if t is None else (6. - t, n)

    def front(self, y, z):
        """從車頭前方往後打，回傳 (x, 法向量)。"""
        t, n = self.hit((7., y, z), (-1, 0, 0))
        return (None, None) if t is None else (7. - t, n)
