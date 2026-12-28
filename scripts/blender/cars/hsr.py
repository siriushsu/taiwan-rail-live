"""高鐵 N700ST。輪廓與塗裝線照台灣高鐵公布的側視圖量（同圖的 700T 當比例尺），車頭長 10.7 公尺、頭車 27.35 公尺照 N700S 的公開數字。"""
from express import *

NOSE, HEAD_L, MID_L = 10.70, 13.42, 12.245


class Wing(Bullet):
    """兩側有稜邊的長車頭：車身肩膀（low）往前收成稜線，中間另外隆起一塊駕駛艙（can），兩塊圓滑接起來。
    每個高度各給兩塊往前伸多少 D 與半寬 a（占車寬），橫、縱向的飽滿度 m、n。先算成一張表再內插，著色面才平順。"""

    def __init__(s, prof, z0, ys, D, low, can, a, mn, NV=300, NT=220):
        super().__init__(prof, z0, ys, D); f = lambda q: pchip(ys, q); L, C, A = f(low), f(can), f(a); m1, n1, m2, n2 = [f(q) for q in mn]
        Y = s.y(np.linspace(0, s.V, NV)); g = 1 - np.linspace(0, 1, 700) ** 2.2; s.T = np.zeros((NV, NT, 2)); s.room = {}; blob = lambda z, d, m, n: np.clip(1 - np.clip(z / max(d, 1e-5), 0, 1) ** n, 0, 1) ** (1 / m)
        for i, y in enumerate(Y):
            w, d, l, c, k = float(s.hw(y)), max(float(s.D(y)), 1e-6), float(L(y)), float(C(y)), float(A(y)); z = g * d; p = w * blob(z, min(l, d), m1(y), n1(y)); q = w * k * blob(z, min(c, d), m2(y), n2(y))
            s.room[i] = (y, z[::-1], q[::-1])
            h = max(1e-6, min(.34, .8 * (1 - k) * w)); e = np.clip(h - np.abs(p - q), 0, None); x = np.minimum(np.maximum(p, q) + e * e / (4 * h) * np.clip(np.minimum(p, q) / .1, 0, 1), w); x = np.maximum.accumulate(x); x[0] = 0
            r = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(z) * .42))]); t = np.linspace(0, r[-1], NT); s.T[i] = np.stack([np.interp(t, r, x), np.interp(t, r, z)], 1)
        k = np.array([1, 4, 6, 4, 1]) / 16  # 抹平，反光才不會有波浪
        for _ in range(14):
            q = np.pad(s.T, ((2, 2), (0, 0), (0, 0)), 'edge'); s.T = sum(k[j] * q[j:j + NV] for j in range(5))
            q = s.T[:, 1:-1]; s.T[:, 1:-1] = (s.T[:, :-2] + 2 * q + s.T[:, 2:]) / 4
        # 抹平會把最頂那一列往前推，跟車身之間留一道口；最上面三十列慢慢拉回接縫
        t = np.clip((np.arange(NV) - (NV - 31)) / 30, 0, 1); s.T[:, :, 1] = np.maximum(s.T[:, :, 1] - (t * t * (3 - 2 * t))[:, None] * s.T[-1:, :, 1], 0)

    def table(s, ys):
        """駕駛台只能待在艙罩裡：肩膀那一截（高度 2.05 以上）只回報艙罩的寬度。"""
        out = super().table(ys)
        for row in out:
            if row[0] > 2.05:
                y, z, q = min(s.room.values(), key=lambda k: abs(k[0] - row[0])); D = row[1] - s.z0; row[2:] = [round(float(np.interp(a, z, q)), 3) for a in np.linspace(D, 0, 7)]
        return out

    def raw(s, u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); NV, NT, _ = s.T.shape
        def cut(f, n):
            f = np.clip(f, 0, n - 1); i = np.minimum(f.astype(int), n - 2); t = f - i; return [np.clip(i + k, 0, n - 1) for k in (-1, 0, 1, 2)], [(-t + 2 * t * t - t ** 3) / 2, (2 - 5 * t * t + 3 * t ** 3) / 2, (t + 4 * t * t - 3 * t ** 3) / 2, (t ** 3 - t * t) / 2]
        I, P = cut(v / s.V * (NV - 1), NV); J, Q = cut(np.abs(u) / s.A * (NT - 1), NT); o = sum((P[a] * Q[b])[..., None] * s.T[I[a], J[b]] for a in range(4) for b in range(4))
        return np.stack([np.sign(u) * np.maximum(o[..., 0], 0), s.y(v), s.z0 + np.maximum(o[..., 1], 0)], 1)


def st_prof():
    return Profile([(1.44, .30), (1.60, .76, .4), (1.68, 1.36, 1.2), (1.68, 2.42, 2.), (1.60, 2.96, 1.), (1.33, 3.34, .7), *arch(.98, 3.49, 3.60, 8)], eave=3.32)


WHITE, ORANGE, INK, SKIRT = M('#eff0ee', PAINT), M('#f0761e', PAINT), M('#3b3f4a', PAINT), M('#84888c', PAINT)
B0, B1, K1 = 1.53, 1.71, 1.82  # 橘帶下緣、上緣、黑線上緣


def st(kind, lod):
    car = Car(lod); cab = kind == 'cab'; L = HEAD_L if cab else MID_L; r = L - NOSE if cab else L; prof = st_prof(); S = dict(body=WHITE, roof=M('#e3e4e2', PAINT)); dw = .82; zs = lambda s: L - s
    doors = [-L + 1.35] if cab else [10.90, -10.90]; win = [(zs(11.20 + 1.04 * i), .50) for i in range(13)] if cab else [(1.04 * (i - 9.5), .50) for i in range(20)]
    nose = st_front(car, prof, r, L) if cab else None; z1 = zs(11.05) if cab else r

    def belts(e):
        out = [Shape(rect(-L, .30, r, .80), SKIRT), Shape(rect(-L, B0, r, B1), ORANGE)]
        if cab:
            out += [Shape([(-L, B1 + .012), (zs(11.05), B1 + .012), (zs(11.35), 1.785), (zs(11.75), K1), (-L, K1)], INK), Shape([(zs(13.15), B0), (zs(12.15), .80), (r, .80), (r, 1.43), (zs(11.05), B0)], INK), Shape([(r, B0 + .004), (zs(11.05), B0 + .004), (r, 1.43)], ORANGE)]
            out += [Shape(rrect(zs(11.30), 3.15, .84, .24, .03), M('#101317', GLOSS), .006, RUBBER)]
        else:
            out += [Shape(rect(-L, B1 + .012, r, K1), INK), Shape(rrect(8.3 if e > 0 else -8.3, 3.15, .84, .24, .03), M('#101317', GLOSS), .006, RUBBER)]
        if car.fine:  # 裙板的接縫與通風百葉
            for i, z in enumerate(np.arange(-L + .9, r - .3, 1.55)):
                out.append(Shape(rect(z - .004, .32, z + .004, .79), SKIRT.dim(.55)))
                if i % 4 == 1: out += [Shape(rect(z + .42, .50 + .045 * j, z + 1.14, .522 + .045 * j), SKIRT.dim(.42), -.006) for j in range(5)]
        return out
    gz = [zs(8.20) if cab else 8.75, -8.75]
    express(car, prof, L, r, S, cab, doors, dw, win, (2.16, 2.74), belts, nose, bands=[(.88, B0, WHITE), (B0, B1, ORANGE), (B1 + .012, K1, INK)], gear=dict(z=gz, R=.43, axle=2.5, rail=1.435), front=r - .1 if cab else None, floor=1.3, dy=(1.05, 3.05), pane=(.32, 2.06, 2.72), wr=.17, gum=(.02, .014), under=[], glassY=(2.35, 3.05), len=27.35 if cab else 25.)
    car.group = '車底'
    for q in gz:
        car.box(0, .70, q, 2.5 if cab and q > 0 else 2.9, .5, 3.6, DARK)
    car.group = '車頂'; a, b = -L + .5, r - .3 if cab else r - .5; car.rbox(0, 3.575, (a + b) / 2, .66, .06, b - a, .028, WHITE.dim(.93))
    car.group = '車底'  # 車廂相接處是整圈的外幌，跟車身齊平；一節各做一半，中間留一道縫
    for e in (1, -1)[cab:]:
        for d, m, o in ((.235, M('#b2b6b8', MATTE), .012), (.257, M('#54585c', MATTE), .05)):
            car.prism(inset([(float(x), float(y)) for x, y in prof.loop()[0]], o), lambda u, v, q, e=e: (u, v, e * (L + q)), -.01, d, m, front=o > .03)
    if kind == 'pan':  # 集電弓前後各一塊斜的導流罩，兩側是一整片隔音板
        z = -7.6; panto(car, z, 3.58, h=1.32, wide=1.95)
        for e in (-1, 1):
            car.prism([(z - 3.3, 3.42), (z - 2.1, 3.98), (z + 2.1, 3.98), (z + 3.3, 3.42)], lambda u, v, d, e=e: (e * (1.10 + d), v, u), 0, .07, WHITE.dim(.95), back=True)
    return car


def st_front(car, prof, r, L):
    car.group = '車頭'; tip = L; sz = lambda P: [(tip - s, y) for s, y in P]; pt = lambda *P: [list(q) for q in zip(*P)]
    #  高度     側影   肩稜   駕駛艙 艙寬  低塊 m n   艙 m n
    ys, D, low, can, a, m1, n1, m2, n2 = pt((0.28, 10.15, 10.15, 10.15, 0.5, 3.3, 2.1, 3, 2), (0.5, 10.57, 10.57, 10.57, 0.5, 3.3, 2.1, 3, 2), (0.8, 10.7, 10.7, 10.7, 0.5, 3.4, 2.1, 3, 2), (1.1, 10.54, 10.54, 10.54, 0.5, 3.8, 2.1, 3, 2), (1.42, 10.18, 10.18, 10.18, 0.52, 4.3, 2.15, 3, 2),
        (1.6, 9.82, 9.82, 9.82, 0.54, 4.5, 2.2, 3, 2), (1.8, 9.16, 9.16, 9.16, 0.57, 4.3, 2.3, 3.2, 2.2), (2.0, 8.2, 8.2, 8.2, 0.6, 4.0, 2.4, 3.4, 2.4), (2.1, 7.65, 7.5, 7.65, 0.61, 3.9, 2.5, 3.5, 2.5), (2.18, 7.18, 6.62, 7.18, 0.62, 3.8, 2.6, 3.6, 2.6),
        (2.3, 6.8, 5.75, 6.8, 0.63, 3.7, 2.7, 3.6, 2.6), (2.44, 6.46, 5.1, 6.46, 0.64, 3.7, 2.8, 3.6, 2.6), (2.6, 6.1, 4.5, 6.1, 0.64, 3.8, 3.0, 3.5, 2.5), (2.8, 5.6, 3.85, 5.6, 0.63, 3.9, 3.1, 3.3, 2.3), (3.0, 5.1, 3.3, 5.1, 0.63, 3.8, 3.0, 3.0, 2.0),
        (3.18, 4.42, 2.75, 4.42, 0.65, 3.4, 2.7, 2.7, 1.9), (3.3, 3.45, 2.35, 3.45, 0.68, 3.0, 2.4, 2.5, 1.8), (3.42, 2.1, 1.7, 2.1, 0.76, 2.5, 2.2, 2.3, 1.8), (3.52, 1.05, 0.95, 1.05, 0.86, 2.2, 2.0, 2.2, 2.0), (3.6, 0, 0, 0, 0.95, 2, 2, 2, 2))
    n = Wing(prof, r, ys, D, low, can, a, (m1, n1, m2, n2)); sh = []
    edge = [(8.34, 3.36), (7.99, 3.25), (7.65, 3.13), (7.31, 3.01), (6.97, 2.90), (6.63, 2.80), (6.28, 2.70), (5.94, 2.62), (5.60, 2.54), (5.26, 2.48), (4.92, 2.41), (4.58, 2.35), (4.24, 2.295), (3.95, 2.26), (3.72, 2.235)]
    for e in (-1, 1):
        S = lambda P, m, d=0., rim=None, **k: sh.append(Shape(n.side(sz(P), e), m, d, rim, **k))
        S([(-.5, .20), (NOSE + .4, .20), (NOSE + .4, .80), (-.5, .80)], SKIRT)
        S([(NOSE + .02, B1), (7.4, B1), (6.97, 1.655), (6.63, 1.60), (6.28, 1.535), (5.94, 1.455), (5.60, 1.355), (5.26, 1.25), (4.92, 1.14), (4.58, 1.03), (4.24, .92), (3.90, .80), (9.35, .80), (9.70, 1.00), (10.03, 1.17), (10.37, 1.31), (NOSE + .02, 1.43)], ORANGE)
        S([(NOSE + .02, 1.43), (10.37, 1.31), (10.03, 1.17), (9.70, 1.00), (9.35, .80), (NOSE + .02, .80)], INK)
        # 旅客門與駕駛室門都開在車頭的曲面上，門的顏色跟著塗裝
        for c, w, y0, y1, pw, pa, pb in ((9.18, .80, 1.16, 3.10, .34, 2.18, 2.80), (8.13, .58, 1.20, 3.00, .30, 2.10, 2.70)):
            zc = tip - c; lo = [Shape(n.side(p, e), m, d, rim) for p, m, d, rim in ((rrect(zc, (pa + pb) / 2, pw, pb - pa, .13), RUBBER, .004, None), (rrect(zc, (pa + pb) / 2, pw - .05, pb - pa - .05, .11), LEAFPANE, .014, RUBBER))]; sh.extend(lo)
            if car.fine:
                a, b = zc - w / 2, zc + w / 2; sh += [seam(n.side(q, e, closed=False), M('#74797e', MATTE), .011, .8) for q in ([(a, y1), (a, y0)], [(a, y0), (b, y0)], [(b, y0), (b, y1)], [(b, y1), (a, y1)])]; S([(c - w / 2 + .05, y0 - .03), (c + w / 2 - .05, y0 - .03), (c + w / 2 - .05, y0 - .005), (c - w / 2 + .05, y0 - .005)], M('#4c5054', METAL))
        if car.fine:
            for c in (7.72, 8.54): S([(c - .022, 1.60), (c + .022, 1.60), (c + .022, 2.62), (c - .022, 2.62)], M('#1c1f22', MATTE), -.012)
            S([(9.98, 3.02), (10.13, 3.02), (10.13, 3.17), (9.98, 3.17)], M('#5d6166', PAINT))
        S([(.50, 1.36), (.70, 1.45), (.95, 1.535), (1.18, 1.60), (1.20, 1.565), (1.02, 1.455), (.80, 1.365), (.60, 1.31)], M('#23282e', GLOSS), .003, M('#b9bec2', GLOSS))
    ring = n.side(sz(edge), 1, closed=False); u0 = ring[0][0]; back = [(u0 * k, float(n.v(3.36 + .055 * (1 - k * k)))) for k in np.linspace(-1, 1, 9)[1:-1]]; black = ring + [(-a, b) for a, b in reversed(ring)] + back; sh.append(Shape(tidy(black), M('#0f1318', GLOSS), .004, RUBBER))
    front = rounded([(-.60, 2.36, .10), (.60, 2.36, .10), (.70, 2.56, .10), (.56, 2.92, .08), (-.56, 2.92, .08), (-.70, 2.56, .10)], .08, 6); sh.append(Shape(n.front(front), CABPANE, .010))
    for e in (-1, 1):
        sh.append(Shape(n.side(rounded([(tip - 4.70, 2.52, .05), (tip - 5.30, 2.60, .20), (tip - 6.10, 2.80, .12), (tip - 5.95, 2.90, .12), (tip - 5.35, 2.84, .2)], .08, 6), e), CABPANE, .010))
    if car.fine:  # 鼻端的蓋子打開後是連結器，接縫繞一圈
        q = n.side(sz([(.50, .30), (.40, .80), (.40, 1.12), (.43, 1.30), (.46, 1.385)]), 1, closed=False); sh.append(seam(q + [(-a, b) for a, b in reversed(q)], WHITE, .009, .55))
    n.build(car, WHITE, sh, du=.085, dv=.08)
    for e in (-1, 1):
        ck = n.cheek(e)
        for i in range(3):
            P, N = ck([tip - .70 - .11 * i], [1.40 + .035 * i]); lampat(car, P[0] + N[0] * .008, N[0], .036, HEAD)
        P, N = ck([tip - 1.05], [1.515]); lampat(car, P[0] + N[0] * .008, N[0], .026, TAIL)
    wiper(car, n.face, (.10, 2.33), (-.16, 2.78), .8, 1.25); return n


MODELS = {'n700st': {k: (lambda lod, k=k: st(k, lod)) for k in ('cab', 'mid', 'pan')}}
