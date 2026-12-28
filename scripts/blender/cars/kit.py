"""真實比例列車的建模工具，在 Blender 裡執行（見 build.py）。
座標跟車外視角相同：x 左右（+x 是車的左側）、y 向上、z 往前，原點在車身中央的軌面，單位公尺。
車殼的窗、門、色帶、縫線都是在曲面上切出來的輪廓，不用貼圖。"""
import math
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

# 材質代號，跟 modules/outside/mould.mjs 的著色器一致
PAINT, STEEL, MATTE, METAL, GLASS, DGLASS, CGLASS, HEAD, TAIL, SIGN, GLOSS, ROOF, RIB, RIBTOP, GLOW, CLOTH, BAR = range(17)
THIN = 64  # 縫線、細格：遠了自動變淡，不會閃
TAU = math.tau


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    a, b = rgb(a), rgb(b)
    return '#%02x%02x%02x' % tuple(round(x + (y - x) * t) for x, y in zip(a, b))


class Mat:
    """顏色、材質、明暗係數（1 是全亮，縫與凹處調低）。"""
    __slots__ = ('c', 'm', 'k')

    def __init__(s, c, m=PAINT, k=1.0):
        s.c, s.m, s.k = c, m, k

    def dim(s, k, thin=False):
        return Mat(s.c, s.m | (THIN if thin else 0), s.k * k)


def M(c, m=PAINT, k=1.0):
    return Mat(c, m, k)


RUBBER = M('#14171a', MATTE)
DARK = M('#23282b', MATTE)
IRON = M('#33393c', MATTE)
STEELY = M('#a9b0b2', METAL)
ALU = M('#c6cbcc', METAL)
PANE = M('#10161a', GLASS)
LEAFPANE = M('#10161a', DGLASS)
CABPANE = M('#0c1114', CGLASS)


# ════════════════ 網格 ════════════════
class Car:
    def __init__(s, lod=0):
        s.lod, s.fine, s.group = lod, lod == 0, '車殼'
        s.P, s.N, s.C, s.K, s.F, s.G, s.n = [], [], [], [], [], [], 0
        s.info = {}
        s.flat = set()  # 曲面片的編號，不算縫隙明暗

    def add(s, P, N, F, mat, uv=None, at=None):
        P, N, F = np.asarray(P, float).reshape(-1, 3), np.asarray(N, float).reshape(-1, 3), np.asarray(F, int).reshape(-1, 3)
        if not len(F):
            return
        if not (np.isfinite(P).all() and np.isfinite(N).all()):
            raise ValueError(f'{s.group} 有算不出來的座標')
        l = np.linalg.norm(N, axis=1, keepdims=True)
        N = N / np.where(l < 1e-9, 1, l)
        # 三角形的正面一律朝法線那一側
        a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
        g = np.cross(b - a, c - a)
        keep = np.linalg.norm(g, axis=1) > 1e-9
        F, g = F[keep], g[keep]
        bad = np.einsum('ij,ij->i', g, N[F[:, 0]] + N[F[:, 1]] + N[F[:, 2]]) < 0
        F[bad] = F[bad][:, ::-1]
        if callable(mat.c):  # 漸層：照曲面座標算每個頂點的顏色
            col = np.array([[*rgb(mat.c(*q)), round(255 * min(1, mat.k))] for q in at], float)
        else:
            col = np.tile(np.array([*rgb(mat.c), round(255 * min(1, mat.k))], float), (len(P), 1))
        if mat.m & 63 in (GLASS, DGLASS, CGLASS) and uv is None:  # 每片玻璃裝起來角度差一點點，倒影才不會整排連成一面鏡子
            q = np.round(P.mean(0), 1) @ [12.9898, 78.233, 37.719]; col[:, 0] = round((np.sin(q) * 43758.5453) % 1 * 255); col[:, 1] = round((np.cos(q) * 24634.6345) % 1 * 255)
        if uv is not None:
            col[:, :2] = np.asarray(uv, float) * 255
        s.P.append(P); s.N.append(N); s.C.append(col); s.K.append(np.full(len(P), mat.m)); s.F.append(F + s.n)
        s.G.append((s.group, len(F), len(P))); s.n += len(P)

    # ── 基本形體 ──
    def quad(s, a, b, c, d, mat, n=None, uv=None):
        P = np.array([a, b, c, d], float)
        if n is None:
            n = np.cross(P[1] - P[0], P[2] - P[0])
        s.add(P, [n] * 4 if np.ndim(n) == 1 else n, [[0, 1, 2], [0, 2, 3]], mat, uv)

    def box(s, x, y, z, w, h, l, mat, e=0.0, omit=''):
        """方塊；e 是倒角。omit 可寫 +y、-x… 省掉看不到的面。"""
        e = min(e, w * .45, h * .45, l * .45) if s.fine else 0
        d, c = np.array([w, h, l]) / 2, np.array([x, y, z], float)
        P, N, F = [], [], []

        def face(pts, n):
            i = len(P); P.extend(c + np.array(p) for p in pts); N.extend([n] * len(pts)); F.extend([[i, i + 1, i + 2]] + ([[i, i + 2, i + 3]] if len(pts) == 4 else []))
        for a, b, k, name in ((1, 2, 0, 'x'), (0, 2, 1, 'y'), (0, 1, 2, 'z')):
            for q in (-1, 1):
                if ('+' if q > 0 else '-') + name in omit.split(','):
                    continue
                n = np.zeros(3); n[k] = q; pts = []
                for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    v = np.zeros(3); v[a], v[b], v[k] = i * (d[a] - e), j * (d[b] - e), q * d[k]; pts.append(v)
                face(pts, n)
            if e:
                for i in (-1, 1):
                    for j in (-1, 1):
                        n = np.zeros(3); n[a], n[b] = i * .7071, j * .7071; pts = []
                        for u, t in ((0, -1), (0, 1), (1, 1), (1, -1)):
                            v = np.zeros(3); v[a], v[b], v[k] = i * (d[a] - e * (1 - u)), j * (d[b] - e * u), t * (d[k] - e); pts.append(v)
                        face(pts, n)
        if e:
            for i in (-1, 1):
                for j in (-1, 1):
                    for k in (-1, 1):
                        v = d * (i, j, k); n = np.array((i, j, k)) * .577
                        face([v - (i * e, j * e, 0), v - (i * e, 0, k * e), v - (0, j * e, k * e)], n)
        s.add(P, N, F, mat)

    def rbox(s, x, y, z, w, h, l, r, mat, seg=4, top=None, axis='y'):
        """直立的圓角箱（從 axis 方向看是圓角矩形），上緣也收圓。車頂冷氣、設備箱用。"""
        seg = seg if s.fine else 2
        a, b = {'y': (0, 2), 'x': (2, 1), 'z': (0, 1)}[axis]
        k = 3 - a - b
        d = np.array([w, h, l]) / 2
        ring = rrect(0, 0, 2 * d[a], 2 * d[b], r, seg); nr = rnormal(2 * d[a], 2 * d[b], r, seg)
        lip = min(r * .6, d[k] * .6) if s.fine else 0
        rows = [(0, -d[k], 0), (0, d[k] - lip, 0)] + [(lip * (1 - math.cos(t)), d[k] - lip + lip * math.sin(t), t) for t in ((TAU / 8, TAU / 4) if lip else ())]
        P, N, F, m = [], [], [], len(ring)
        for ins, hh, t in rows:
            for q, nn in zip(ring, nr):
                v = np.zeros(3); v[a], v[b], v[k] = q[0] - nn[0] * ins, q[1] - nn[1] * ins, hh
                n = np.zeros(3); n[a], n[b], n[k] = nn[0] * math.cos(t), nn[1] * math.cos(t), math.sin(t)
                P.append(v + (x, y, z)); N.append(n)
        for i in range(len(rows) - 1):
            for j in range(m):
                p, q = i * m + j, i * m + (j + 1) % m; F += [[p, q, q + m], [p, q + m, p + m]]
        s.add(P, N, F, mat)
        up = np.zeros(3); up[k] = 1; last = np.array(P[-m:]); i0 = len(last)
        if s.group == '車頂' and axis == 'y':
            s.foot(x, y - h / 2 + min(r, h / 2), z, w / 2 - .001, l / 2 - .001, mat)
        else:
            s.add(np.array(P[:m]), [-up] * m, [[0, j + 1, j] for j in range(1, m - 1)], mat.dim(.8))
        s.add(np.vstack([last, last.mean(0)]), [up] * (i0 + 1), [[j, (j + 1) % m, i0] for j in range(m)], top or mat)

    def lathe(s, o, axis, pts, mat, N=20, cap=True):
        """繞 axis 轉一圈；pts 是 [半徑, 沿軸位置]。"""
        N = N if s.fine else max(6, N // 2)
        if min(pts[0][0], pts[-1][0]) > 1e-9 and pts[-1][0] < pts[0][0] - .003 and pts[-1][1] - pts[0][1] > .01:
            pts = [*pts, (pts[-1][0] - .001, pts[0][1] + .001)]  # 開口的筒要有內壁
        ring = [*pts, *([(0, pts[-1][1]), (0, pts[0][1])] if min(pts[0][0], pts[-1][0]) < 1e-9 else [])]; turn = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1]))
        if turn < -1e-9 or max(p[1] for p in pts) - min(p[1] for p in pts) < 1e-9 and pts[-1][0] > pts[0][0]:
            pts = pts[::-1]  # 點的順序反了，面會朝裡
        w = np.array(axis, float); w /= np.linalg.norm(w)
        u = np.cross([0, 0, 1] if abs(w[1]) > .9 else [0, 1, 0], w); u /= np.linalg.norm(u); v = np.cross(w, u); o = np.array(o, float)
        for (r0, t0), (r1, t1) in zip(pts, pts[1:]):
            l = math.hypot(r1 - r0, t1 - t0) or 1; nr, nw = (t1 - t0) / l, (r0 - r1) / l
            P, Q, F = [], [], []
            for i in range(N + 1):
                a = TAU * i / N; e = u * math.cos(a) + v * math.sin(a); n = e * nr + w * nw
                P += [o + e * r0 + w * t0, o + e * r1 + w * t1]; Q += [n, n]
                if i:
                    k = 2 * i; F += [[k - 2, k, k + 1], [k - 2, k + 1, k - 1]]
            if nr < 0 or (nr == 0 and nw < 0):
                pass
            s.add(P, Q, F, mat)

    def rod(s, a, b, r, mat, N=8, r2=None):
        a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a)
        s.lathe(a, b - a, [(0, 0), (r, 0), (r2 or r, L), (0, L)], mat, N)

    def tube(s, path, r, mat, N=8, bend=0.0):
        """沿折線的圓管；bend 是轉彎半徑。"""
        N = N if s.fine else 5
        p = [np.array(q, float) for q in path]
        if bend and len(p) > 2:
            out = [p[0]]
            for i in range(1, len(p) - 1):
                A, B = p[i - 1] - p[i], p[i + 1] - p[i]; la, lb = np.linalg.norm(A), np.linalg.norm(B); d = min(bend, la / 2, lb / 2)
                for t in ((0, .33, .67, 1) if s.fine else (0, 1)):
                    out.append(p[i] + A / la * d * (1 - t) ** 2 + B / lb * d * t * t)
            p = out + [p[-1]]
        P, Q, F, u = [], [], [], None
        for i, o in enumerate(p):
            d = p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]; d /= np.linalg.norm(d) or 1
            u = np.cross([0, 0, 1] if abs(d[1]) > .9 else [0, 1, 0], d) if u is None else u - d * np.dot(u, d); u /= np.linalg.norm(u); v = np.cross(d, u)
            for k in range(N):
                n = u * math.cos(TAU * k / N) + v * math.sin(TAU * k / N); P.append(o + n * r); Q.append(n)
            if i:
                for k in range(N):
                    a, b = (i - 1) * N + k, (i - 1) * N + (k + 1) % N; F += [[a, b, b + N], [a, b + N, a + N]]
        for i, n in ((0, -1), (len(p) - 1, 1)) if s.fine and r >= .012 else ():
            d = p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]; j = len(P); P += P[i * N:i * N + N]; Q += [d * n / (np.linalg.norm(d) or 1)] * N; F += [[j, j + k, j + k + 1] for k in range(1, N - 1)]
        s.add(P, Q, F, mat)

    def foot(s, x, y, z, a, c, mat):
        """車頂箱體的底邊往下補到埋進弧形車頂，兩側才不會透光。a、c 是半寬與半長。"""
        p = getattr(s, 'prof', None); lo = y - .2 if p is None else min(float(np.ravel(p.top(abs(x) + a))[0]) - (.09 if s.lod else .02), y); P = [(x - a, z - c), (x + a, z - c), (x + a, z + c), (x - a, z + c)]
        for i, n in enumerate(((0, 0, -1), (1, 0, 0), (0, 0, 1), (-1, 0, 0))):
            (x0, z0), (x1, z1) = P[i], P[(i + 1) % 4]; s.quad((x0, lo, z0), (x1, lo, z1), (x1, y, z1), (x0, y, z0), mat, n)

    def prism(s, poly, place, d0, d1, mat, side=None, smooth=40, back=False, front=True):
        """平面輪廓擠出一段厚度。place(u,v,d) 給位置，d 從 d0（底）到 d1（面）。"""
        poly = ccw(poly); n = len(poly); tri = triangulate(poly)
        A = [place(u, v, d1) for u, v in poly]; o = np.array(place(*poly[0], 0)); nz = np.array(place(*poly[0], 1)) - o
        if front:
            s.add(A, [nz] * n, tri, mat)
        if back:
            s.add([place(u, v, d0) for u, v in poly], [-nz] * n, tri, side or mat)
        B = [place(u, v, d0) for u, v in poly]; ns = []
        for i in range(n):
            e = np.array(poly[(i + 1) % n]) - np.array(poly[i]); e = e / (np.linalg.norm(e) or 1); q = np.array(place(poly[i][0] + e[1], poly[i][1] - e[0], 0)) - np.array(place(*poly[i], 0)); ns.append(q / (np.linalg.norm(q) or 1))
        P, N, F, lim = [], [], [], math.cos(math.radians(smooth))
        for i in range(n):
            j = (i + 1) % n; k = len(P); p, q = ns[i - 1], ns[(i + 1) % n]
            na = ns[i] + p if np.dot(ns[i], p) > lim else ns[i]; nb = ns[i] + q if np.dot(ns[i], q) > lim else ns[i]
            P += [A[i], A[j], B[j], B[i]]; N += [na, nb, nb, na]; F += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
        s.add(P, N, F, side or mat)

    def decal(s, poly, place, mat, uv=None):
        poly = [tuple(p) for p in poly]; A = [place(u, v, 0) for u, v in poly]; o = np.array(A[0]); n = np.array(place(*poly[0], 1)) - o
        s.add(A, [n] * len(A), triangulate(poly), mat, uv)

    def disc(s, o, n, r, mat, N=20):
        """圓燈片：uv 是圓盤座標，著色器照它畫透鏡。"""
        N = N if s.fine else 8
        n = np.array(n, float); n /= np.linalg.norm(n); u = np.cross([0, 1, 0] if abs(n[1]) < .999 else [0, 0, -n[1]], n); u /= np.linalg.norm(u); v = np.cross(n, u); o = np.array(o, float)
        P, uv = [o], [(.5, .5)]
        for i in range(N):
            a = TAU * i / N; P.append(o + (u * math.cos(a) + v * math.sin(a)) * r); uv.append((.5 + .5 * math.cos(a), .5 + .5 * math.sin(a)))
        s.add(P, [n] * (N + 1), [[0, i + 1, (i + 1) % N + 1] for i in range(N)], mat, uv if mat.m in (HEAD, TAIL) else None)

    def text(s, string, size, place, mat, align='CENTER', font=None, space=1.0):
        """字：Blender 的字型轉成平面。place(u,v,d)；size 是大寫字高（公尺）。"""
        if s.lod:
            return
        import bpy
        c = bpy.data.curves.new('t', 'FONT'); c.body = string; c.size = size / .7; c.align_x = align; c.align_y = 'CENTER'; c.resolution_u = 2; c.space_character = space
        if font:
            c.font = next((f for f in bpy.data.fonts if f.filepath == font), None) or bpy.data.fonts.load(font)
        o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles()
        P = [place(v.co.x, v.co.y, 0) for v in m.vertices]; F = [t.vertices[:] for t in m.loop_triangles]
        if P:
            n = np.array(place(0, 0, 1)) - np.array(place(0, 0, 0)); s.add(P, [n] * len(P), F, mat)
        bpy.data.objects.remove(o); bpy.data.curves.remove(c)

    # ── 匯出 ──
    def arrays(s):
        return np.vstack(s.P), np.vstack(s.N), np.vstack(s.C), np.concatenate(s.K), np.vstack(s.F)


# ════════════════ 平面輪廓 ════════════════
def area(p):
    p = np.asarray(p, float); q = np.roll(p, -1, 0)
    return .5 * float(np.sum(p[:, 0] * q[:, 1] - q[:, 0] * p[:, 1]))


def ccw(p):
    p = [tuple(map(float, q)) for q in p]
    return p if area(p) > 0 else p[::-1]


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def rrect(x, y, w, h, r, n=5):
    """圓角矩形，(x,y) 是中心。r 可給一個數或四個（右上、左上、左下、右下）。"""
    R = r if isinstance(r, (tuple, list)) else (r,) * 4; out = []
    for (sx, sy, a), q in zip(((1, 1, 0), (-1, 1, .25), (-1, -1, .5), (1, -1, .75)), R):
        q = min(q, w / 2 - 1e-4, h / 2 - 1e-4)
        if q <= 1e-4:
            out.append((x + sx * w / 2, y + sy * h / 2)); continue
        for i in range(n + 1):
            t = TAU * (a + .25 * i / n); out.append((x + sx * (w / 2 - q) + q * math.cos(t), y + sy * (h / 2 - q) + q * math.sin(t)))
    return out


def rnormal(w, h, r, n=5):
    return [(math.cos(TAU * (a + .25 * i / n)), math.sin(TAU * (a + .25 * i / n))) for a in (0, .25, .5, .75) for i in range(n + 1)]


def rounded(pts, r=.05, n=5):
    """任意多邊形的每個角收圓；pts 每點可帶自己的半徑 (x,y,r)。"""
    P = [np.array(p[:2], float) for p in pts]; R = [p[2] if len(p) > 2 else r for p in pts]; out = []
    for i, p in enumerate(P):
        a, b = P[i - 1] - p, P[(i + 1) % len(P)] - p; la, lb = np.linalg.norm(a), np.linalg.norm(b); a, b = a / la, b / lb
        ang = math.acos(max(-1, min(1, float(np.dot(a, b))))); q = R[i]
        if q < 1e-4 or ang > math.pi - .02:
            out.append(tuple(p)); continue
        d = min(q / math.tan(ang / 2), la * .49, lb * .49); q = d * math.tan(ang / 2); m = (a + b) / np.linalg.norm(a + b); c = p + m * q / math.sin(ang / 2)
        s, e = p + a * d - c, p + b * d - c; sweep = math.pi - ang; sg = 1 if s[0] * e[1] - s[1] * e[0] > 0 else -1; k = max(1, min(n, math.ceil(n * sweep / 1.6)))
        for j in range(k + 1):
            t = sg * sweep * j / k; out.append((c[0] + s[0] * math.cos(t) - s[1] * math.sin(t), c[1] + s[0] * math.sin(t) + s[1] * math.cos(t)))
    return out


def circle(x, y, r, n=24, ry=None):
    return [(x + r * math.cos(TAU * i / n), y + (ry or r) * math.sin(TAU * i / n)) for i in range(n)]


def inset(poly, d):
    """往內縮 d（凸或近凸的輪廓）。"""
    p = [np.array(q) for q in ccw(clean(poly, 1e-3))]; out = []  # 太短的邊往內縮會打結
    for i, q in enumerate(p):
        a, b = q - p[i - 1], p[(i + 1) % len(p)] - q; a, b = a / (np.linalg.norm(a) or 1), b / (np.linalg.norm(b) or 1); na, nb = np.array((-a[1], a[0])), np.array((-b[1], b[0])); m = na + nb; l = np.dot(m, m) / 2
        out.append(tuple(q + m * d / max(l, .3)))
    return out


def mirror(poly):
    return [(-x, y) for x, y in poly][::-1]


def strip(path, w):
    """沿折線的一條寬 w 的帶子（平面上）。"""
    p = [np.array(q, float) for q in path]; L, R = [], []
    for i, q in enumerate(p):
        d = p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]; d /= np.linalg.norm(d) or 1; n = np.array((-d[1], d[0])) * w / 2; L.append(tuple(q + n)); R.append(tuple(q - n))
    return R + L[::-1]


def bez(p, n=12):
    """貝茲曲線取點。"""
    p = [np.array(q, float) for q in p]; out = []
    for i in range(n + 1):
        t, q = i / n, p
        while len(q) > 1:
            q = [a * (1 - t) + b * t for a, b in zip(q, q[1:])]
        out.append(tuple(q[0]))
    return out


def clean(poly, tol=1e-6):
    """拿掉重複的相鄰點，否則切面會認錯內外。"""
    p = [tuple(map(float, q)) for q in poly]; return [q for i, q in enumerate(p) if math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > tol]


def resample(poly, seg, closed=True):
    if not seg:
        return list(poly)
    out, n = [], len(poly)
    for i in range(n if closed else n - 1):
        a, b = np.array(poly[i], float), np.array(poly[(i + 1) % n], float); k = max(1, math.ceil(np.linalg.norm(b - a) / seg - 1e-6)); out += [tuple(a + (b - a) * j / k) for j in range(k)]
    return out if closed else out + [tuple(poly[-1])]


def triangulate(poly):
    poly = [tuple(p) for p in poly]
    V, _, F, ov, _, _ = delaunay_2d_cdt([Vector(p) for p in poly], [], [list(range(len(poly)))] if area(poly) > 0 else [list(range(len(poly)))[::-1]], 1, 1e-6)
    m = [o[0] if o else -1 for o in ov]
    return [[m[i] for i in f] for f in F if all(m[i] >= 0 for i in f)]


# ════════════════ 曲面上切輪廓 ════════════════
class Shape:
    """曲面上的一塊：輪廓、材質、往內凹多少（負的是凸）、凹壁的材質。hole 是挖穿。"""
    __slots__ = ('p', 'mat', 'd', 'rim', 'hole', 'uv')

    def __init__(s, p, mat, d=0.0, rim=None, hole=False, uv=None):
        s.p, s.mat, s.d, s.rim, s.hole, s.uv = p, mat, d, rim, hole, uv


def skin(car, surf, outline, shapes, base, lines=(), pts=(), seg=None, ends=None):
    """surf(U,V) → 位置、法線（陣列進出）。shapes 後面的蓋前面的。lines 是曲面需要的折線，pts 是曲面需要的內部點。"""
    first = len(car.G)
    V, E, Fc = [], [], []
    for p in [outline] + [s.p for s in shapes]:
        q = ccw(resample(clean(p), seg)); i = len(V); V += q; Fc.append(list(range(i, i + len(q))))
    for a, b in lines:
        i = len(V); V += [tuple(a), tuple(b)]; E.append((i, i + 1))
    if len(pts):
        segs = np.array([(V[f[i]], V[f[(i + 1) % len(f)]]) for f in Fc for i in range(len(f))]); pts = np.asarray(pts, float); a, d = segs[:, 0], segs[:, 1] - segs[:, 0]; L2 = np.maximum((d * d).sum(1), 1e-12); keep = []
        for p in pts:
            t = np.clip(((p - a) * d).sum(1) / L2, 0, 1); keep.append(np.min(((a + d * t[:, None] - p) ** 2).sum(1)) > (.012 if car.fine else .02) ** 2)
        V += [tuple(p) for p in pts[np.array(keep, bool)]]
    V = np.round(np.array([tuple(p) for p in V], float), 5) + 0.  # 差一點點的座標先對齊，不然共線的邊會認錯內外
    v, _, f, _, _, of = delaunay_2d_cdt([Vector(p) for p in V], E, Fc, 1, 1e-5)
    uv = np.array([(p.x, p.y) for p in v]); P, N = surf(uv[:, 0], uv[:, 1])
    all_ = [Shape(outline, base)] + list(shapes); own = np.array([max(o) if o and 0 in o else -1 for o in of]); f = np.array([list(t) for t in f])
    f, own = f[own >= 0], own[own >= 0]; got = set(own.tolist())
    for k, s in enumerate(all_[1:], 1):  # 整塊不見了：不是被後面的蓋住，就是輪廓有問題
        if k not in got and not s.hole:
            c = np.mean(s.p, 0)[None]
            if inside(c, outline)[0] and inside(c, s.p)[0] and not any(inside(c, t.p)[0] for t in all_[k + 1:]):
                raise ValueError(f'{car.group}：第 {k} 塊沒有切出來 {[tuple(np.round(q, 3)) for q in s.p[:4]]}')
    for k, s in enumerate(all_):
        t = f[own == k]
        if s.hole or not len(t):
            continue
        ids, inv = np.unique(t, return_inverse=True); q = uv[ids]
        if s.uv:
            (x0, y0), (x1, y1) = np.min(s.p, 0), np.max(s.p, 0); w = np.stack([(q[:, 0] - x0) / (x1 - x0), (q[:, 1] - y0) / (y1 - y0)], 1); w = np.clip(w, 0, 1)
            if s.uv == 'flip':
                w[:, 0] = 1 - w[:, 0]
        car.add(P[ids] - N[ids] * s.d, N[ids], inv.reshape(-1, 3), s.mat, w if s.uv else None, q)
    # 高低不同的兩塊之間補上側壁
    edge = {}
    for i, t in enumerate(f):
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            edge.setdefault((min(a, b), max(a, b)), []).append(i)
    walls = {}
    for (a, b), t in edge.items():
        if len(t) == 2:
            i, j = own[t[0]], own[t[1]]
            if i == j:
                continue
            si, sj = all_[i], all_[j]
            if si.hole or sj.hole:
                if si.hole and sj.hole:
                    continue
                deep, shal, td = (si, sj, t[0]) if si.hole else (sj, si, t[1]); d0, d1 = shal.d, max(deep.d, shal.d + .02)
            else:
                if abs(si.d - sj.d) < 1e-6:
                    continue
                deep, shal, td = (si, sj, t[0]) if si.d > sj.d else (sj, si, t[1]); d0, d1 = shal.d, deep.d
            own_ = (shal if d0 < 0 else deep if not deep.hole else shal).mat; rim = (deep if deep.rim or not shal.rim else shal).rim or (own_ if d1 - d0 < .0045 else own_.dim(.7))  # 貼膜那麼薄的不壓暗，遠了才不會變成黑虛線
            walls.setdefault((id(rim), d0, d1), [rim, []])[1].append((a, b, td))
        elif ends:
            s = all_[own[t[0]]]; walls.setdefault((id(ends[0]), s.d, ends[1]), [ends[0], []])[1].append((a, b, None if len(t) == 1 else t[0], t[0]))
    for (_, d0, d1), (rim, L) in walls.items():
        ns = []
        for w in L:
            a, b, td = w[:3]; e = P[b] - P[a]; n = np.cross(e, N[a] + N[b]); n /= np.linalg.norm(n) or 1; c = P[f[td if td is not None else w[3]]].mean(0) - P[a]
            ns.append(n if (np.dot(n, c) > 0) == (td is not None) else -n)
        at = {}
        for w, n in zip(L, ns):
            at.setdefault(w[0], []).append(n); at.setdefault(w[1], []).append(n)
        Q, R, F = [], [], []
        for w, n in zip(L, ns):
            a, b = w[:2]; na, nb = (sum(m for m in at[i] if np.dot(m, n) > .64) for i in (a, b)); k = len(Q)
            Q += [P[a] - N[a] * d0, P[b] - N[b] * d0, P[b] - N[b] * d1, P[a] - N[a] * d1]; R += [na, nb, nb, na]; F += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
        car.add(Q, R, F, rim)
    car.flat.update(range(first, len(car.G)))


# ════════════════ 車身斷面 ════════════════
def arch(x, y, H, n=10, k=2.):
    """車頂從 (x,y) 到中央 (0,H) 的弧。k=2 是圓弧，越大肩部越方。"""
    return [(x * math.cos(t) ** (2 / k), y + (H - y) * math.sin(t) ** (2 / k)) for t in np.linspace(0, math.pi / 2, n)] if k != 2. else [((a := x * (1 - i / (n - 1))), y + (H - y) - ((R := (x * x + (H - y) ** 2) / (2 * (H - y))) - math.sqrt(R * R - a * a))) for i in range(n)]


class Profile:
    """車身橫斷面：右半邊從裙邊往上到車頂中央的折線 (x, y, 圓角半徑)，左右對稱。"""

    def __init__(s, pts, eave=None, step=7):
        P = [np.array(p[:2], float) for p in pts]; R = [p[2] if len(p) > 2 else 0 for p in pts]; out = [P[0]]
        P.append(np.array((-P[-2][0], P[-2][1])))  # 車頂中央接到另一側，圓角才算得出來
        for i in range(1, len(P) - 1):
            a, b = P[i - 1] - P[i], P[i + 1] - P[i]; la, lb = np.linalg.norm(a), np.linalg.norm(b); a, b = a / la, b / lb; ang = math.acos(max(-1, min(1, float(np.dot(a, b)))))
            if R[i] < 1e-4 or ang > math.pi - 1e-3:
                out.append(P[i]); continue
            d = min(R[i] / math.tan(ang / 2), la * .499, lb * .499); q = d * math.tan(ang / 2); c = P[i] + (a + b) / np.linalg.norm(a + b) * q / math.sin(ang / 2)
            u, w = P[i] + a * d - c, P[i] + b * d - c; sw = math.pi - ang; sg = 1 if u[0] * w[1] - u[1] * w[0] > 0 else -1; k = max(1, math.ceil(math.degrees(sw) / step))
            out += [c + (u[0] * math.cos(sg * sw * j / k) - u[1] * math.sin(sg * sw * j / k), u[0] * math.sin(sg * sw * j / k) + u[1] * math.cos(sg * sw * j / k)) for j in range(k + 1)]
        h = [out[0]]
        for p in out[1:]:
            if p[0] < -1e-6:
                break
            if np.linalg.norm(p - h[-1]) > 1e-4:
                h.append(p)
        if h[-1][0] > 1e-5:
            h.append(np.array((0., h[-1][1])))
        s.half = np.array(h); d = np.diff(s.half, axis=0); n = np.stack([d[:, 1], -d[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True)
        s.nrm = np.vstack([n[:1], (n[:-1] + n[1:]), [[0, 1]]]); s.nrm /= np.linalg.norm(s.nrm, axis=1, keepdims=True)
        # 折角大的地方保留硬邊：兩側各記一次由 skin 的折線切開，這裡取平均即可
        s.y0, s.H, s.W = s.half[0][1], s.half[-1][1], 2 * s.half[:, 0].max()
        k = next((i for i in range(len(s.half)) if s.nrm[i][1] > .72), len(s.half) - 1); s.k = k if eave is None else int(np.argmin(abs(s.half[:, 1] - eave))); s.eave, s.xe = s.half[s.k][1], s.half[s.k][0]

    def x(s, y):
        h = s.half[:s.k + 1]; return np.interp(y, h[:, 1], h[:, 0])

    def wide(s, y):
        """任一高度的半寬，含車頂。"""
        return np.interp(y, s.half[:, 1], s.half[:, 0])

    def top(s, x):
        h = s.half[s.k:][::-1]; return np.interp(np.abs(x), h[:, 0], h[:, 1])

    def side(s, e):
        """側牆：u 是 z，v 是 y。e 是 +1 左側、-1 右側。"""
        h, n = s.half[:s.k + 1], s.nrm[:s.k + 1]

        def f(u, v):
            u, v = np.asarray(u, float), np.asarray(v, float)
            return np.stack([e * np.interp(v, h[:, 1], h[:, 0]), v, u], 1), np.stack([e * np.interp(v, h[:, 1], n[:, 0]), np.interp(v, h[:, 1], n[:, 1]), 0 * u], 1)
        return f

    def roof(s, u, v):
        """車頂：u 是 x，v 是 z。"""
        h, n = s.half[s.k:][::-1], s.nrm[s.k:][::-1]; a = np.abs(u)
        return np.stack([u, np.interp(a, h[:, 0], h[:, 1]), v], 1), np.stack([np.sign(u) * np.interp(a, h[:, 0], n[:, 0]), np.interp(a, h[:, 0], n[:, 1]), 0 * a], 1)

    def ylines(s, z0, z1, coarse=False):
        y = s.half[1:s.k, 1]; y = y[::2] if coarse else y
        return [((z0, a), (z1, a)) for a in y]

    def xlines(s, z0, z1, coarse=False):
        x = s.half[s.k + 1:, 0]; x = x[::-2] if coarse else x  # 遠級從中線往外隔一條取一條，車頂最高點不能掉
        return [((e * a, z0), (e * a, z1)) for a in x for e in ((1, -1) if a > 1e-6 else (1,))]

    def loop(s):
        """整圈輪廓：右裙邊 → 車頂 → 左裙邊。回傳點、法線、累計長度。"""
        a, n = s.half, s.nrm; P = np.vstack([a * (-1, 1), a[::-1][1:]]); N = np.vstack([n * (-1, 1), n[::-1][1:]])
        return P, N, np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])


def walls(car, prof, z0, z1, shapes, base, sides=(1, -1)):
    """兩側車身。shapes 可以是清單，或 f(e) 依側別給不同的清單。"""
    for e in sides:
        skin(car, prof.side(e), rect(z0, prof.y0, z1, prof.eave), shapes(e) if callable(shapes) else shapes, base, prof.ylines(z0, z1, car.lod))


def roof(car, prof, z0, z1, base, shapes=()):
    skin(car, prof.roof, rect(-prof.xe, z0, prof.xe, z1), shapes, base, prof.xlines(z0, z1, car.lod))


def tail(car, prof, z, d, base, shapes=()):
    """平的車端。d 是朝向 ±1。"""
    P, N, _ = prof.loop(); base = base.dim(.62)  # 夾在兩節車中間，光進不來
    skin(car, lambda u, v: (np.stack([u, v, 0 * u + z], 1), np.stack([0 * u, 0 * u, 0 * u + d], 1)), [tuple(p) for p in P], shapes, base)


# ════════════════ 車頭 ════════════════
class Blunt:
    """平頭車：斷面在前緣收圓角，接一片正面。front(x,y) 是正面在某處的 z；R 往內收多少、Rz 往前伸多少。"""

    def __init__(s, prof, z0, front, R=.12, Rz=.12, foot=None):
        s.prof, s.z0, s.front, s.R, s.Rz = prof, z0, front, R, Rz
        P, N, S = prof.loop(); q = np.unique(np.concatenate([S] + [np.linspace(a, b, max(2, math.ceil((b - a) / .12) + 1)) for a, b in zip(S, S[1:])]).round(6))
        P, N = [np.stack([np.interp(q, S, A[:, i]) for i in range(2)], 1) for A in (P, N)]; S = q
        s.O, s.N, s.S = P, N, S; r = R(P) if callable(R) else np.full(len(P), R)
        s.r = np.minimum(r, 9); s.I = P - N * s.r[:, None]
        s.I[0][1] = s.I[-1][1] = prof.y0; s.root = z0; s.z0 = min(z0, float(np.min(s.fz(s.I[:, 0], s.I[:, 1]))) - Rz)  # 正面往後退得比圓角深，側牆就早一點收，不然會突出一圈

    def fz(s, x, y):
        return s.front(np.asarray(x, float), np.asarray(y, float))

    def face(s, u, v):
        h = 1e-3; z = s.fz(u, v); n = np.stack([(s.fz(u - h, v) - s.fz(u + h, v)) / (2 * h), (s.fz(u, v - h) - s.fz(u, v + h)) / (2 * h), 0 * z + 1], 1)
        return np.stack([u, v, z], 1), n / np.linalg.norm(n, axis=1, keepdims=True)

    def rim(s, u, v):
        """u 沿斷面一圈（累計長度），v 0～1 從側牆到正面。"""
        g = lambda a: np.stack([np.interp(u, s.S, a[:, i]) for i in range(2)], 1)
        O, N, I, r = g(s.O), g(s.N), g(s.I), np.interp(u, s.S, s.r); N = N / np.linalg.norm(N, axis=1, keepdims=True)
        F, nf = s.face(I[:, 0], I[:, 1]); q = F[:, 2] - s.Rz - s.z0; run = np.maximum(q, 0) + s.Rz * 1.5; a = np.maximum(q, 0) / run
        t = np.clip((v - a) / (1 - a), 0, 1) * math.pi / 2; w = np.clip(v / np.maximum(a, 1e-6), 0, 1); xy = O + (I - O) * (1 - np.cos(t))[:, None]
        z = np.where(v < a, s.z0 + w * q, F[:, 2] - s.Rz * (1 - np.sin(t)))
        n = np.concatenate([N * np.cos(t)[:, None], 0 * t[:, None]], 1) + nf * np.sin(t)[:, None]
        return np.stack([xy[:, 0], xy[:, 1], z], 1), n / np.linalg.norm(n, axis=1, keepdims=True)

    def at_y(s, y, side):
        """側邊某高度在 rim 上的 u。side=+1 左側（+x）。"""
        k = int(np.argmax(s.O[:, 1])) + 1; h = s.S[:k] if side < 0 else s.S[-1] - s.S[:k]
        return float(np.interp(y, s.O[:k, 1], h))

    def band(s, y0, y1, side, v0=0., v1=1.):
        a, b = s.at_y(y0, side), s.at_y(y1, side); return rect(min(a, b), v0, max(a, b), v1)

    def build(s, car, base, face=(), rim=(), fbase=None, grid=.09, seg=None):
        car.cut = s.z0; m = len(s.S); keep = sorted({*range(0, m, 2 if car.lod else 1), m - 1}); us = [s.S[i] for i in keep]; rows = (.4, .55, .7, .85) if car.fine else (.6,)
        skin(car, s.rim, rect(0, 0, s.S[-1], 1), rim, base, [((u, 0), (u, 1)) for u in us[1:-1]] + [((0, v), (s.S[-1], v)) for v in rows])
        g = grid * (1 if car.fine else 2.5); X, Y = np.arange(-s.prof.W / 2, s.prof.W / 2, g), np.arange(s.prof.y0, s.prof.H, g); pts = np.array([(x, y) for x in X for y in Y]); out = [tuple(s.I[i]) for i in keep]
        pts = pts[inside(pts, out)]
        skin(car, s.face, out, face, fbase or base, pts=pts, seg=seg or g * 1.5)

    def table(s, ys):
        """給內裝用：每列是高度、中央前緣的 z、從前緣到車頭根部七個深度的半寬。"""
        out = []
        for y in ys:
            x = np.linspace(0, max(.02, float(s.prof.wide(y)) - .02), 60); u = np.full(24, s.at_y(min(y, s.O[:, 1].max() - 1e-3), 1)); f = np.stack([x, s.fz(x, np.full(60, y))], 1); q = s.rim(u, np.linspace(1, 0, 24))[0]; m = abs(q[0][0]); f = f[f[:, 0] <= m]
            P = np.vstack([f, np.stack([abs(q[:, 0]), q[:, 2]], 1)]) if len(f) else np.stack([abs(q[:, 0]), q[:, 2]], 1); z = np.minimum.accumulate(P[:, 1]); d = np.linspace(z[0], s.root, 7); out.append([round(float(y), 3), round(float(z[0]), 3), *[round(float(v), 3) for v in np.interp(-d, -z, P[:, 0])]])
        return out


def inside(pts, poly):
    pts, p = np.asarray(pts, float), np.asarray(poly, float); q = np.roll(p, -1, 0); c = np.zeros(len(pts), bool)
    for a, b in zip(p, q):
        hit = (a[1] > pts[:, 1]) != (b[1] > pts[:, 1]); d = b[1] - a[1]
        c ^= hit & (pts[:, 0] < (b[0] - a[0]) * (pts[:, 1] - a[1]) / (d if abs(d) > 1e-12 else 1e-12) + a[0])
    return c


def pchip(xs, ys):
    """單調的平滑內插（控制點之間不會overshoot）。"""
    x, y = np.asarray(xs, float), np.asarray(ys, float); h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x)); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i])

    def f(q):
        q = np.clip(np.asarray(q, float), x[0], x[-1]); i = np.clip(np.searchsorted(x, q, 'right') - 1, 0, len(h) - 1); t = (q - x[i]) / h[i]
        return (1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i] + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1]
    return f


def tidy(p):
    """投到曲面後的輪廓可能在中線或車頭根部原路折返，拿掉折返的點，不然填色會漏出去。"""
    p = [tuple(q) for q in p]; k = True
    while k and len(p) > 3:
        k = False; out = []
        for i, q in enumerate(p):
            a, b = np.subtract(out[-1] if out else p[i - 1], q), np.subtract(p[(i + 1) % len(p)], q); la, lb = np.hypot(*a), np.hypot(*b)
            if la < 1e-6 or lb > 1e-6 and np.dot(a, b) / (la * lb) > .9995:
                k = True; continue
            out.append(q)
        p = out
    return p


class Bullet:
    """流線車頭。每個高度一條平面輪廓：半寬 hw、中央往前伸多少 D、轉角的橫向與縱向範圍 rx／rz（占比）、飽滿度 e、正面微弓 bow。
    D 就是側面剪影，直接照側面照片描；高度接近車頂時 D 收到 0，車頭上緣自然接回車頂。"""

    def __init__(s, prof, z0, ys, D, rx=1., rz=1., e=2.2, bow=0., hw=None):
        f = lambda a: pchip(ys, a) if np.ndim(a) else (lambda y, a=a: 0 * np.asarray(y, float) + a)
        s.prof, s.z0, s.ys, s.D, s.rx, s.rz, s.e, s.bow = prof, z0, ys, f(D), f(rx), f(rz), f(e), f(bow); s.k = f(hw) if hw is not None else None
        # v 沿中央剪影的長度，陡的地方才有足夠的列
        y = np.linspace(ys[0], ys[-1], 1200); z = s.D(y); w = prof.wide(y); l = np.concatenate([[0], np.cumsum(np.hypot(np.hypot(np.diff(y), np.diff(z)), np.diff(w) * .7))]); s.yy, s.vv, s.V = y, l, l[-1]
        s.A = prof.W / 2 + .35  # u 的參考寬度

    def hw(s, y):
        return np.maximum(s.prof.wide(y) * (s.k(y) if s.k else 1), 1e-4)

    def y(s, v):
        return np.interp(v, s.vv, s.yy)

    def v(s, y):
        return np.interp(y, s.yy, s.vv)

    def raw(s, u, v):
        y = s.y(v); w, D, e = s.hw(y), s.D(y), s.e(y); rx, rz = s.rx(y) * w, s.rz(y) * D; t = np.clip(np.abs(u) / s.A, 0, 1)
        a = np.clip(1 - rx / w, 0, 1); a = a * .85 if np.ndim(a) else a; b = .97 - .22 * (1 - s.rz(y)); a = np.minimum(a, b - .25)  # 0～a 正面、a～b 轉角、b～1 側面
        phi = np.clip((t - a) / (b - a), 0, 1) * math.pi / 2; c, q = np.cos(phi), np.sin(phi); f = np.clip(t / np.maximum(a, 1e-6), 0, 1)
        x = np.where(t < a, f * (w - rx), w - rx + rx * np.abs(q) ** (2 / e)); z = np.where(t <= b, D - rz + rz * np.abs(c) ** (2 / e), (D - rz) * (1 - t) / np.maximum(1 - b, 1e-6)); z = np.where(t < a, D, z)
        q = np.clip(1 - z / .45, 0, 1); X = x * (1 + (s.prof.wide(y) / w - 1) * q * q * (3 - 2 * q)) if s.k else x  # 靠近根部接回車身的寬度
        return np.stack([np.sign(u) * X, y, s.z0 + z - np.minimum(s.bow(y) * (x / w) ** 2 * np.clip(z / np.maximum(D, 1e-6), 0, 1), .8 * np.maximum(z, 0))], 1)

    def __call__(s, u, v):
        u, v = np.asarray(u, float), np.asarray(v, float); h = 2.5e-3; P = s.raw(u, v)
        a = s.raw(np.clip(u + h, -s.A, s.A), v) - s.raw(np.clip(u - h, -s.A, s.A), v); b = s.raw(u, np.clip(v + h, 0, s.V)) - s.raw(u, np.clip(v - h, 0, s.V)); n = np.cross(a, b); l = np.linalg.norm(n, axis=1, keepdims=True)
        y = P[:, 1]; k = 4e-3; m = np.stack([np.where(u < 0, -1., 1.), (s.hw(y - k) - s.hw(y + k)) / (2 * k), 0 * y], 1); m /= np.linalg.norm(m, axis=1, keepdims=True); n = np.where(l < 1e-9, np.where((y > s.ys[-1] - .004)[:, None], [[0, 1, 0]], m), n / np.maximum(l, 1e-12))  # 根部那一圈算不出來，用車身斷面的
        return P, n

    def _solve(s, y, want, axis, side):
        """在高度 y 找 u，使 x（axis 0）或 z（axis 2）等於 want。"""
        v = s.v(np.asarray(y, float)); lo, hi = np.zeros(len(v)), np.full(len(v), s.A); want = np.asarray(want, float)
        for _ in range(34):
            m = (lo + hi) / 2; q = s.raw(m, v)[:, axis]; up = q < want if axis == 0 else q > want; lo, hi = np.where(up, m, lo), np.where(up, hi, m)
        return [(float(side * a), float(b)) for a, b in zip((lo + hi) / 2, v)]

    def front(s, poly, seg=.05, closed=True):
        """正面看的輪廓 (x,y) 投到車頭上。"""
        p = np.array(resample(poly, seg, closed)); out = s._solve(p[:, 1], np.abs(p[:, 0]), 0, 1); out = [(math.copysign(a, x), b) for (a, b), x in zip(out, p[:, 0])]; return tidy(out) if closed else out

    def face(s, x, y):
        """正面看的某一點，擺燈與雨刷用。"""
        x, y = np.asarray(x, float), np.asarray(y, float); q = s._solve(y, np.abs(x), 0, 1); return s(np.sign(x) * np.array([a for a, _ in q]), np.array([b for _, b in q]))

    def cheek(s, e):
        """側面看的某一點 (z,y)，擺側面的燈用。"""
        return lambda z, y: s(*np.array(s._solve(np.asarray(y, float), np.asarray(z, float), 2, e)).T)

    def side(s, poly, e, seg=.05, closed=True):
        """側面看的輪廓 (z,y) 投到車頭的一側。"""
        p = np.array(resample(poly, seg, closed)); out = s._solve(p[:, 1], p[:, 0], 2, e); return tidy(out) if closed else out

    def build(s, car, base, shapes=(), du=.07, dv=.07, lines=()):
        k = 1 if car.fine else 2.6; U = np.linspace(-s.A, s.A, 2 * math.ceil(s.A / (du * k)) + 1); W = np.linspace(0, s.V, math.ceil(s.V / (dv * k)) + 1)
        pts = [(a + (.5 * (U[1] - U[0]) if j % 2 else 0), b) for j, b in enumerate(W[1:-1]) for a in U[1:-1] if abs(a + (.5 * (U[1] - U[0]) if j % 2 else 0)) < s.A - 1e-3]
        skin(car, s, rect(-s.A, 0, s.A, s.V), shapes, base, lines, pts, seg=du * k * 1.2)

    def table(s, ys):
        out = []
        for y in ys:
            w, D = float(s.hw(y)), float(s.D(y)); row = [round(float(y), 3), round(s.z0 + D, 3)]; q = s.raw(np.linspace(0, s.A, 60), np.full(60, s.v(y))); d = np.linspace(D, 0, 7); row += [round(float(np.interp(s.z0 + a, q[::-1, 2], q[::-1, 0])), 3) for a in d]; out.append(row)
        return out
