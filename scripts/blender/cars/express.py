"""對號列車：TEMU1000 太魯閣、TEMU2000 普悠瑪、推拉式自強號（E1000 機車與客車）、高鐵 700T。"""
from parts import *

WHT = M('#eef0ee', PAINT)
STRUT = M('#51575b', MATTE)
BIN = M('#6d7376', PAINT)


def ltd_prof(W, H=3.69, low=.91, lean=.05):
    w = W / 2
    return Profile([(w - .10, low), (w - .015, 1.32, 1.2), (w, 1.95, 2.), (w - lean, 2.80, 1.2), (w - .20, 3.28, .5), *arch(w - .42, H - .22, H, 8)])


def cut_nose(n, car, prof, r, tip, s0, s1, low, mat=DARK):
    """車頭裙板在轉向架前面收掉：s0 是底邊離車頭尖多遠、s1 是上緣。回傳挖掉的色塊，並補上車頭裡面的底板。"""
    y = prof.y0; hole = [Shape(n.side([(tip - s0, low - .02), (r - .5, low - .02), (r - .5, y + .01), (tip - s1, y + .01)], e), mat, hole=True) for e in (-1, 1)]
    g, car.group = car.group, '車底'; car.box(0, y + .02, (r + tip - s1) / 2, prof.W - .5, .05, tip - s1 - r + .3, mat); car.box(0, (low + y) / 2, tip - s1 - .02, prof.W - .62, y - low, .05, mat); car.group = g; return hole


def boxes(z0, z1, y=.62):
    """車底兩側的設備箱，一格一格排在兩組轉向架之間。"""
    out, z, i = [], z0, 0; L = (1.9, 1.25, 2.3, 1.0, 1.6, 2.1, .9)
    while z + .8 < z1:
        l = min(L[i % 7], z1 - z); out.append((z + l / 2, l - .10, .50 if i % 3 else .58, .46, ('doors', 'vent', 'doors', 'fan', 'fins')[i % 5])); z += l; i += 1
    return out


def plug(z, w, y0, y1, leaf, pane, bands=()):
    """單扇門：門縫、門板、直立小窗。"""
    pw, a, b = pane
    return [Shape(rrect(z, (y0 + y1) / 2, w, y1 - y0, .05), RUBBER, .010), Shape(rrect(z, (y0 + y1) / 2, w - .035, y1 - y0 - .03, .04), leaf, .016, RUBBER), *[Shape(rect(z - w / 2 + .018, p, z + w / 2 - .018, q), m, .016) for p, q, m in bands], Shape(rrect(z, (a + b) / 2, pw, b - a, .06), RUBBER, .018), Shape(rrect(z, (a + b) / 2, pw - .05, b - a - .05, .04), LEAFPANE, .028, RUBBER)]


def express(car, prof, L, r, S, cab, doors, dw, win, wy, belts, nose=None, over=None, bands=(), leaf=None, frame=None, gear=None, front=None, pan=False, floor=1.15, gum=(.024, .012), wr=.07, dy=(1.02, 2.98), pane=(.34, 1.95, 2.74), roofmat=None, under=None, ends=None, **more):
    bz = (gear or {}).get('z', [7., -7.])
    return shell(car, prof, L, r, S['body'], doors, dw, dy, pane, win, wy, belts, over, leaf=leaf or S['body'], bands=bands, d=.014, single=True, gum=gum, wr=wr, pr=.06, frame=frame, roof=roofmat or S['roof'], floor=floor, nose=nose, front=front, ends=ends or ((-1,) if cab else (-1, 1)), gap=.28, link=.88, gear=gear,
                 under_=boxes(bz[-1] + 1.95, bz[0] - 1.95) if under is None else under, seams=[] if car.lod else [z for z in np.arange(-L + 2.6, r - .4, 3.3)], **more)


# ════════ 太魯閣號 ════════
def temu1000(kind, lod, S):
    car = Car(lod); cab = kind == 'cab'; L = 10.72 if cab else 9.97; r = L - S['nose'] if cab else L; prof = ltd_prof(S['W']); (b0, b1), (s0, s1) = S['band'], S['stripe']; ink, line = S['ink'], S['line']
    doors = [4.95, -9.42] if cab else [8.97, -8.97]; dw = .82; a, b = doors[-1] + .95, doors[0] - .95; n = 9 if cab else 13; p = (b - a) / n; win = [(a + p * (i + .5), .78) for i in range(n)]
    ends_ = (doors[-1] + dw / 2 + .06, doors[0] - dw / 2 - .06); nose = S['front'](car, prof, r, L, S) if cab else None

    def belts(e):
        out = [Shape(rect(-L, s0, r, s1), line)] if line else []
        return out + ([Shape(rect(ends_[0] if S['stop'] else -L, b0, ends_[1] if S['stop'] else r, b1), ink)] if ink else []) + S.get('side', lambda *a: [])(car, prof, L, r, e, cab)

    def over(e):
        if not car.fine:
            return []
        z = [doors[0] - 1.5, doors[-1] + 1.5]; return [Shape(rrect(q, 3.02, .62, .13, .02), M('#23272b', GLOSS), .006) for q in z] + [Shape(rrect(q, 3.02, .54, .085, .01), M('#ffffff', SIGN), .008, uv=True) for q in z] + [Shape(rect(-L + .25 + 1.4 * i, .955, -L + .25 + 1.4 * i + 1.1, .965), S['body'].dim(.6)) for i in range(int((r + L) / 1.4))]
    bz = [6.95 if cab else 7.0, -7.0]
    express(car, prof, L, r, S, cab, doors, dw, win, S['wy'], belts, nose, over, bands=[(s0, s1, line)] if line and S.get('thru', True) else (), gear=dict(z=bz, R=.43, axle=2.25, rail=1.067), front=6.0 if cab else None, wr=S.get('wr', .07), frame=S.get('frame'))
    for z in ((3.6, -5.6) if cab else (5.4, -5.4)):  # 梯形冷氣箱
        S.get('top', hump)(car, z, prof.H - .12, S['hump'], *S['hs'])
    if kind == 'pan':
        panto(car, 0, prof.H - .02, up=1, h=.95); car.rbox(0, prof.H + .02, 2.3, 1.1, .20, .9, .03, STRUT)
    return car


def hump(car, z, y, mat, w=2.0, h=.44, l=3.4):
    """兩端斜收、兩側內傾的冷氣箱，四面有網。"""
    car.group = '車頂'; a, b, c, d = w / 2, w / 2 - .26, l / 2, l / 2 - .62; P = [np.array(p, float) + (0, y, z) for p in ((-a, 0, -c), (a, 0, -c), (a, 0, c), (-a, 0, c), (-b, h, -d), (b, h, -d), (b, h, d), (-b, h, d))]; dk = M('#2c3033', MATTE)
    car.quad(P[7], P[6], P[5], P[4], mat, (0, 1, 0)); car.foot(0, y, z, a, c, mat)
    for (i, j, k, m), n in (((1, 2, 6, 5), (h, .26, 0)), ((3, 0, 4, 7), (-h, .26, 0)), ((2, 3, 7, 6), (0, .62, h)), ((0, 1, 5, 4), (0, .62, -h))):
        n = np.array(n) / np.linalg.norm(n); car.quad(P[i], P[j], P[k], P[m], mat, n)
        if car.fine or i in (1, 3):
            q = [P[i], P[j], P[k], P[m]]; f = lambda u, v: (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[3] * (1 - u) + q[2] * u) * v + n * .006
            for u0, u1 in ((.17, .34), (.38, .62), (.66, .83)) if i in (1, 3) else ((.12, .46), (.54, .88)):
                car.quad(f(u0, .16), f(u1, .16), f(u1, .84), f(u0, .84), dk, n)
    if car.fine:
        for e in (-1, 1):
            car.disc(P[4] * 0 + (0, y + h + .004, z + e * d * .5), (0, 1, 0), .36, dk, 20); car.lathe((0, y + h, z + e * d * .5), (0, 1, 0), [(.40, 0), (.40, .03), (.36, .03)], mat, 20)


def taroko_front(car, prof, r, L, S):
    car.group = '車頭'; W, line = S['body'], S['line']; tip = L; sz = lambda P: [(tip - s, y) for s, y in P]
    n = Bullet(prof, r, [.42, .60, .95, 1.30, 1.70, 2.10, 2.50, 2.95, 3.38, 3.58, 3.66, 3.69], [3.18, 3.40, 3.54, 3.48, 3.26, 2.92, 2.42, 1.72, .92, .45, .18, 0], rx=[.62, .66, .74, .76, .74, .70, .64, .60, .62, .8, 1, 1], rz=[.60, .62, .66, .68, .70, .74, .80, .90, 1, 1, 1, 1], e=2.2, bow=.05, hw=[.90, .95, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    sh = cut_nose(n, car, prof, r, tip, 1.15, 1.75, .42)
    for e in (-1, 1):  # 橘線從側面往下彎到鼻尖
        up = [(3.7, 1.99), *bez([(3.0, 1.99), (2.2, 1.95), (1.8, 1.42), (.6, 1.36)], 10), (-.4, 1.36)]; dn = [(-.4, 1.15), *bez([(.6, 1.15), (1.9, 1.18), (2.3, 1.72), (3.0, 1.76)], 10), (3.7, 1.76)]; sh.append(Shape(n.side(sz(up + dn), e), line))
    mask = rounded([(-1.22, 2.42, .10), (1.22, 2.42, .10), (1.27, 2.70, .4), (1.12, 3.40, .20), (.80, 3.58, .4), (-.80, 3.58, .4), (-1.12, 3.40, .20), (-1.27, 2.70, .4)], .1); sh.append(Shape(n.front(mask), M('#17191c', GLOSS), .002))
    sh.append(Shape(n.front(rounded([(-1.13, 2.50), (1.13, 2.50), (1.06, 3.28), (-1.06, 3.28)], .09)), CABPANE, .010, RUBBER))
    for e in (-1, 1):
        sh += [Shape(n.side(sz([(2.62, 2.10), (3.02, 2.10), (3.02, 2.78), (2.86, 2.78)]), e), RUBBER, .004), Shape(n.side(sz([(2.70, 2.15), (2.98, 2.15), (2.98, 2.73), (2.89, 2.73)]), e), CABPANE, .012, RUBBER)]
        h = rounded([(e * .56, 2.22, .08), (e * .74, 1.93, .10), (e * 1.10, 2.02, .08), (e * 1.18, 2.30, .05)], .08); sh += [Shape(n.front(h), RUBBER, .002), Shape(n.front(inset(h, .02)), M('#3a4147', GLOSS), .025, M('#2a2f34', GLOSS))]
    hatch = rounded([(-.99, 1.66, .34), (.99, 1.66, .34), (1.02, 1.1, .5), (.72, .50, .32), (-.72, .50, .32), (-1.02, 1.1, .5)], .3, 7)
    if car.fine:
        sh += [seam(n.front(hatch + [hatch[0]], closed=False), RUBBER, .020, .5), seam(n.front([(0, .52), (0, 1.76)], closed=False), W, .006, .55)]
        sh += [seam(n.side(sz([(1.62, .95), (1.60, 1.6), (1.2, 1.9)]), e, closed=False), W, .006, .6) for e in (-1, 1)]
    n.build(car, W, sh); car.box(0, .34, tip - .62, 1.75, .16, .5, W, .02)
    for e in (-1, 1):
        lamp(car, n.face, e * .80, 2.10, .062, M('#dfe9ef', GLOSS), .0, METALLIC); lamp(car, n.face, e * .97, 2.16, .070, TAIL, .0, METALLIC); wiper(car, n.face, (e * .60, 2.46), (e * .92, 2.86), .62, .0)
    P, N = n.face(np.array([0.]), np.array([3.44])); z = float(P[0][2]); car.rbox(0, 3.36, z - .02, .64, .36, .30, .07, M('#141618', GLOSS))
    for e in (-1, 1):
        car.lathe((e * .15, 3.43, z + .12), (0, 0, 1), [(.105, 0), (.105, .03), (.085, .03)], METALLIC, 18); lampat(car, (e * .15, 3.43, z + .142), (0, 0, 1), .086, HEAD)
    return n


METALLIC = M('#8c9397', METAL)


def lampat(car, o, n, r, kind):
    """位置與方向直接給的燈片。"""
    n = np.array(n, float) / np.linalg.norm(n); car.disc(np.array(o, float), n, r, M('#ffffff', kind), 22); car.info.setdefault('lamps', []).append([kind, *[round(float(v), 3) for v in np.array(o) + n * .02], round(r, 3)])


# ════════ 普悠瑪號 ════════
def dome(car, z, y, mat, w=2.0, h=.36, l=4.2, dark=M('#5d6468', MATTE)):
    """四邊圓收的冷氣罩，頂上兩個圓網、兩側百葉。"""
    car.group = '車頂'; n, m = (20, 30) if car.fine else (10, 12); f = lambda u, v: h * max(0., (1 - abs(u) ** 3.6)) ** .62 * max(0., (1 - abs(v) ** 5)) ** .55; U = np.sin(np.linspace(-1, 1, n + 1) * np.pi / 2); V = np.sin(np.linspace(-1, 1, m + 1) * np.pi / 2); P, N, F = [], [], []; e = 1e-3
    for v in V:
        for u in U:
            a, b = min(max(u, -.995), .995), min(max(v, -.995), .995); P.append((u * w / 2, y + f(u, v), z + v * l / 2)); N.append((-(f(a + e, b) - f(a - e, b)) / (e * w), 1., -(f(a, b + e) - f(a, b - e)) / (e * l)))
    for j in range(m):
        for i in range(n):
            k = j * (n + 1) + i; F += [(k, k + 1, k + n + 2), (k, k + n + 2, k + n + 1)]
    car.add(P, N, F, mat); car.foot(0, y, z, w / 2, l / 2, mat)
    if car.fine:
        for e in (-1, 1):
            car.lathe((0, y + h - .01, z + e * l * .2), (0, 1, 0), [(.40, 0), (.40, .035), (.35, .035), (.34, .015)], mat.dim(.9), 22); car.disc((0, y + h + .012, z + e * l * .2), (0, 1, 0), .35, dark, 22)
            for i in range(9):
                q = z + (i - 4) * .30; car.box(e * (w / 2 - .035), y + .10, q, .05, .13, .20, dark, 0)


def puyuma_front(car, prof, r, L, S):
    car.group = '車頭'; W, red, gry = S['body'], S['red'], M('#a3a8ab', PAINT); tip = L; sz = lambda P: [(tip - s, y) for s, y in P]
    n = Bullet(prof, r, [.42, .60, .95, 1.30, 1.70, 2.10, 2.50, 2.95, 3.25, 3.45, 3.60, 3.67, 3.69], [3.40, 3.58, 3.68, 3.62, 3.40, 3.02, 2.52, 1.84, 1.36, 1.00, .62, .28, 0], rx=[.60, .64, .70, .72, .70, .68, .66, .64, .64, .7, .8, 1, 1], rz=[.60, .62, .66, .68, .72, .78, .84, .92, 1, 1, 1, 1, 1], e=2.25, bow=.05, hw=[.92, .96, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    sh = cut_nose(n, car, prof, r, tip, 1.20, 1.80, .42)
    half = [(.47, .66), (.47, .80), *bez([(.48, .95), (.54, 1.35), (.80, 1.70), (.98, 2.00)], 8), *bez([(.98, 2.00), (1.14, 2.28), (1.26, 2.52), (1.29, 2.78)], 6)[1:], (1.27, 3.10), (1.16, 3.42), (1.00, 3.60), (.70, 3.67)]; sh.append(Shape(n.front([(-x, y) for x, y in half] + [(x, y) for x, y in half[::-1]]), red))
    for e in (-1, 1):  # 連結器蓋下緣的灰色月牙
        sh.append(Shape(n.front([(e * x, y) for x, y in ([(0, .67), (.47, .67), *bez([(.52, .68), (.80, .78), (1.02, 1.02), (1.06, 1.22)], 7), (1.07, 1.10), *bez([(1.04, .80), (.98, .56), (.72, .49), (0, .485)], 8)])]), gry))
        pod = rounded([(e * .24, 2.03, .07), (e * .44, 2.27, .12), (e * .84, 2.33, .10), (e * .98, 2.14, .10), (e * .90, 1.91, .10), (e * .62, 1.86, .12), (e * .30, 1.91, .07)], .09, 6); sh += [Shape(n.front(pod), RUBBER, .003), Shape(n.front(inset(pod, .035)), M('#22282d', GLOSS), .030, M('#1a1d20', GLOSS))]
        t = rounded([(e * .50, 3.56, .06), (e * .52, 3.36, .07), (e * .92, 3.33, .08), (e * .94, 3.50, .08), (e * .82, 3.575, .05)], .07, 6); sh += [Shape(n.front(t), RUBBER, .003), Shape(n.front(inset(t, .03)), M('#2b3136', GLOSS), .020, M('#1a1d20', GLOSS))]
        sh += [Shape(n.side(sz([(2.62, 2.08), (3.20, 2.08), (3.20, 2.86), (2.98, 2.86)]), e), RUBBER, .004), Shape(n.side(sz([(2.72, 2.13), (3.15, 2.13), (3.15, 2.81), (3.01, 2.81)]), e), CABPANE, .012, RUBBER)]
        if car.fine:
            sh += [Shape(n.side(sz([(.95 + .012 * i, .50 + .055 * i), (1.16, .50 + .055 * i), (1.16, .515 + .055 * i), (.955 + .012 * i, .515 + .055 * i)]), e), DARK, .010) for i in range(5)] + [Shape(n.side(sz(rrect(1.55, 1.42, .16, .07, .03)), e), M('#c98a2a', GLOSS), .004)]
    d = rrect(0, 3.45, .60, .23, .05); sh += [Shape(n.front(d), RUBBER, .003), Shape(n.front(inset(d, .025)), M('#14171a', GLOSS), .014), Shape(n.front(rect(-.24, 3.385, .24, 3.515)), M('#ffffff', SIGN), .015, uv=True)]
    gl = rounded([(-1.10, 2.80, .08), (-.62, 2.545, .25), (.62, 2.545, .25), (1.10, 2.80, .08), (1.03, 3.18, .10), (.5, 3.25, .5), (-.5, 3.25, .5), (-1.03, 3.18, .10)], .1, 6); sh += [Shape(n.front(gl), RUBBER, .002), Shape(n.front(inset(gl, .035)), CABPANE, .012, RUBBER)]
    hatch = rounded([(-.88, 1.80, .13), (.88, 1.80, .13), (1.07, 1.50, .4), (1.05, .90, .4), (.74, .48, .25), (-.74, .48, .25), (-1.05, .90, .4), (-1.07, 1.50, .4)], .2, 7)
    if car.fine:
        sh += [seam(n.front(hatch + [hatch[0]], closed=False), RUBBER, .018, .6), seam(n.front([(0, .49), (0, 1.80)], closed=False), red, .007, .5)] + [seam(n.side(sz([(1.62, .93), (1.90, 1.10), (2.10, 1.14)]), e, closed=False), W, .006, .6) for e in (-1, 1)]
    n.build(car, W, sh); car.box(0, .35, tip - .64, 1.72, .15, .5, M('#cfd3d2', PAINT), .02)
    for e in (-1, 1):
        lamp(car, n.face, e * .74, 2.11, .098, HEAD, .008, METALLIC); lamp(car, n.face, e * .43, 2.05, .046, TAIL, .008, METALLIC); wiper(car, n.face, (e * .30 + .34, 2.52), (e * .30 - .16, 2.66), .56, .06)
        P, N = n.face(np.array([e * .70]), np.array([3.46])); o = P[0]; f = N[0] * .55 + np.array((0, .10, .75)); f /= np.linalg.norm(f); o = o - N[0] * .055; car.lathe(o - f * .03, f, [(.092, 0), (.092, .05), (.080, .05)], METALLIC, 18); lampat(car, o + f * .022, f, .082, HEAD)
    return n


def puyuma_side(car, prof, L, r, e, cab):
    """車身下半的紅色寬帶：每節兩段，斜切的一端、圓角的一端，底下跟一條細線。"""
    red = M('#cf1b2a', PAINT); out = []; a, b = -L + .28, (r - 2.35 if cab else L - .28); m = -.35 if cab else 0
    for z0, z1, s0, s1 in ((a, m - .22, 0, 1), (m + .22, b, 1, 0)):
        k = .30; up = lambda z, y, cut: z
        out.append(Shape(rounded([(z0, 1.33, .01), (z1 + (k if not s1 else 0), 1.33, .01), (z1 - (0 if not s1 else .06), 1.67, .10 if s1 else .02), (z0 + (.06 if s0 else 0), 1.67, .10 if s0 else .02)], .02), red)); out.append(Shape(rect(z0, 1.20, z1 + (k + .10 if not s1 else 0), 1.265), red))
    if cab:  # 駕駛室門與後面的小窗
        out += [Shape(rrect(r - .62, 2.0, .60, 1.96, .05), RUBBER, .008), Shape(rrect(r - .62, 2.0, .57, 1.93, .04), S_WHT, .014, RUBBER), Shape(rrect(r - .62, 2.37, .24, .80, .07), RUBBER, .016), Shape(rrect(r - .62, 2.37, .19, .75, .05), CABPANE, .026, RUBBER), *window(r - 1.29, 2.355, .42, .65, .07, .024, .012)]
    return out


S_WHT = WHT


# ════════ 推拉式自強號 ════════
def pp_prof(H=3.69, low=.77):
    return Profile([(1.36, low), (1.4425, 1.15, .8), (1.4425, 2.62, 1.), (1.40, 3.02, .5), (1.19, 3.36, .5), *arch(.95, H - .20, H, 8)])


def e1000(lod):
    car = Car(lod); L = 8.33; r = L - 2.17; prof = pp_prof(3.78); sil, org, red = M('#c9ccc9', PAINT), M('#e8612a', PAINT), M('#b7232c', PAINT); S = dict(body=sil, roof=M('#a9acaa', PAINT)); back = -L
    nose = pp_front(car, prof, r, L, sil, org, red); dr = [r - .62, -L + 1.0]; dw = .62

    def belts(e):
        out = [Shape(rect(-L, 1.92, r, 3.06), org), Shape(rect(-L, 1.80, r, 1.86), red), Shape(rect(-L, 1.22, r, 1.27), red)]
        out += [Shape(rrect(z, 2.0, dw + .06, 1.98, .08), RUBBER, .006) for z in dr] + [Shape(rrect(z, 2.0, dw, 1.92, .06), sil, .022, RUBBER) for z in dr] + [Shape(rrect(z, 2.52, .42, .74, .07), RUBBER, .024) for z in dr] + [Shape(rrect(z, 2.52, .37, .69, .05), CABPANE, .034, RUBBER) for z in dr]
        for z, w, h in ((3.6, .52, .72), (-1.2, .52, .72), (-5.3, .52, .72)):  # 側面進風百葉
            out += [Shape(rrect(z, 2.50, w + .07, h + .07, .02), org.dim(.7), -.004), Shape(rect(z - w / 2, 2.50 - h / 2, z + w / 2, 2.50 + h / 2), DARK, .03)]
            if car.fine:
                out += [Shape(rect(z - w / 2 + .01, 2.50 - h / 2 + .03 + .072 * i, z + w / 2 - .01, 2.50 - h / 2 + .065 + .072 * i), org.dim(.62), .012) for i in range(9)]
        return out
    shell(car, prof, L, r, sil, [], .6, (1.0, 2.9), None, [], (2., 2.7), belts, roof=S['roof'], floor=1.15, nose=nose, front=r - 2.0, ends=(-1,), gap=.28, link=.88, gear=dict(z=[4.75, -5.1], R=.50, axle=2.6, rail=1.067), under_=[(0, 3.4, .72, .5, 'doors')], cabs=[(z, .37) for z in dr], cabY=2.52, cabH=.74, empty=True, loco=True, seams=[] if lod else [1.6, -3.2], glassY=(2.55, 3.15))
    car.group = '車頂'; k = M('#3b3a38', MATTE)
    for z, l in ((1.3, 2.4), (-5.3, 2.0)):  # 電阻器冷卻箱
        car.rbox(0, 3.66, z, 1.75, .52, l, .03, k)
        if car.fine:
            for q in np.arange(-l / 2 + .1, l / 2, .17):
                for e in (-1, 1):
                    car.box(e * .885, 3.92, z + q, .02, .40, .06, k.dim(1.5), 0)
    panto(car, -1.9, 3.74, h=1.25); car.group = '車底'
    for e in (-1, 1):
        handrail(car, (e * 1.4425, 1.30, r - 1.02), (e * 1.42, 2.75, r - 1.02), (e, 0, 0), .06, .014); handrail(car, (e * 1.4425, 1.30, r - .22), (e * 1.42, 2.75, r - .22), (e, 0, 0), .06, .014)
        for i in range(2):
            car.box(e * 1.34, .42 + .26 * i, r - .62, .22, .03, .5, IRON, .004)
    return car


def pp_front(car, prof, r, L, sil, org, red):
    car.group = '車頭'; tip = L; sz = lambda P: [(tip - s, y) for s, y in P]
    n = Bullet(prof, r, [.42, .72, 1.02, 1.32, 1.62, 2.00, 2.50, 3.00, 3.40, 3.62, 3.73, 3.78], [1.45, 1.98, 2.17, 2.14, 1.93, 1.62, 1.22, .84, .50, .26, .10, 0], rx=[.5, .5, .5, .5, .48, .44, .42, .45, .55, .8, 1, 1], rz=[.42, .46, .50, .52, .56, .62, .72, .85, 1, 1, 1, 1], e=2.2, bow=.12, hw=[.90, .97, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    X = np.linspace(-1, 1, 15); sh = cut_nose(n, car, prof, r, tip, .95, 1.45, .42); vee = lambda k: [(x * 1.5, k + .20 * min(1, abs(x) / .8)) for x in X]; roofy = [(x * 1.5, 1.74 + .10 * abs(x)) for x in X]
    for e in (-1, 1):  # 橘色從鼻頭往後爬升，接到側面的窗帶
        sh.append(Shape(n.side(sz([(-.3, 1.05), (.35, 1.16), *bez([(.9, 1.30), (1.3, 1.42), (1.5, 1.90), (2.0, 1.92)], 6), (2.4, 1.92), (2.4, 3.06), *bez([(2.0, 3.06), (1.7, 2.98), (1.2, 2.30), (.75, 1.90)], 7), (.5, 1.80), (-.3, 1.72)]), e), org))
        for q, w in ((-.055, .05),):
            sh.append(Shape(n.side(sz([(-.3, 1.05 + q), (.35, 1.16 + q), *bez([(.9, 1.30 + q), (1.3, 1.42 + q), (1.5, 1.90 + q), (2.0, 1.92 + q)], 6), (2.4, 1.92 + q), (2.4, 1.92 + q - w), *bez([(2.0, 1.92 + q - w), (1.55, 1.88 + q - w), (1.35, 1.40 + q - w), (.9, 1.28 + q - w)], 6), (.35, 1.14 + q - w), (-.3, 1.03 + q - w)]), e), red))
        w = rrect(e * .60, 2.90, 1.02, .60, .07); sh += [Shape(n.front(w), RUBBER, .0), Shape(n.front(inset(w, .045)), CABPANE, .014, RUBBER)]
        sw = [(1.32, 2.26), (2.05, 2.26), (2.05, 2.92), (1.78, 2.88)]; sh += [Shape(n.side(sz(sw), e), RUBBER, .0), Shape(n.side(sz(inset(sw, .035)), e), CABPANE, .014, RUBBER)]
        h = rrect(e * .74, 1.49, .56, .27, .06); sh += [Shape(n.front(h), org.dim(.86), .006), ]
        if car.fine:
            sh += [Shape(n.front(rrect(e * (.12 + .05 * i), 1.50, .022, .10, .01)), DARK, .012) for i in range(3)]
    if car.fine:
        sh.append(seam(n.front([(x * 1.35, 2.02 - .22 * x * x) for x in X], closed=False), M('#eef0ee', PAINT), .018, 1.))
    sh.append(Shape(n.front(rrect(0, 3.37, .46, .20, .09)), RUBBER, .0)); n.build(car, sil, sh)
    for e in (-1, 1):
        lamp(car, n.face, e * .65, 1.49, .078, HEAD, .0, RUBBER); lamp(car, n.face, e * .84, 1.49, .070, TAIL, .0, RUBBER); lamp(car, n.face, e * .09, 3.37, .066, HEAD, .0, METALLIC); wiper(car, n.face, (e * .36, 3.24), (e * .66, 2.88), .50, .35 * e)
    car.group = '車底'; car.rbox(0, .62, tip - .30, .52, .50, .5, .06, M('#1c1e20', MATTE)); coupler(car, .86, tip + .12, 'knuckle'); hose(car, (.42, 1.0, tip + .05), (.72, .66, tip - .12), .022, .18); hose(car, (-.42, 1.0, tip + .05), (-.62, .66, tip - .12), .022, .18)
    chevron(car, tip - .55, .30, .52, 1.55); return n


def chevron(car, z, y0, y1, w, yel=M('#f0a81c', PAINT), blk=M('#17191b', PAINT), n=8):
    """排障器：黃黑斜紋，左右對稱。"""
    g, car.group = car.group, '車底'; car.box(0, (y0 + y1) / 2, z - .02, w, y1 - y0, .04, blk); k = w / 2 / n * 2; s = lambda u, v, d: np.array((u, y0 + v * (y1 - y0), z + .002 + d))
    for e in (-1, 1):
        for i in range(n // 2):
            a = i * k; q = [(a, 0), (a + k * .5, 0), (min(w / 2, a + k * .5 + .10), 1), (min(w / 2, a + .10), 1)]; p = [s(e * u, v, .001) for u, v in q]; car.quad(p[0], p[1], p[2], p[3], yel, (0, 0, 1))
    car.group = g


def pp_coach(lod):
    car = Car(lod); L = 9.87; prof = pp_prof(3.60, .85); sil, org, red = M('#b9b6ac', STEEL), M('#e8612a', PAINT), M('#b7232c', PAINT); S = dict(body=sil, roof=M('#8d8a83', ROOF)); doors = [8.86, -8.86]; dw = .80; p = 16.2 / 9; win = [(-8.1 + p * (i + .5), 1.32) for i in range(9)]
    belts = [Shape(rect(-L, 1.78, L, 2.92), org), Shape(rect(-L, 1.70, L, 1.75), red), Shape(rect(-L, 1.14, L, 1.18), red)]
    express(car, prof, L, L, S, False, doors, dw, win, (1.98, 2.74), belts, bands=[(1.78, 2.92, org), (1.70, 1.75, red)], leaf=M('#c3c0b6', STEEL), gear=dict(z=[7.0, -7.0], R=.43, axle=2.1, rail=1.067), dy=(1.0, 2.96), gum=(.035, .012))
    for z in (6.2, -6.2):
        hump(car, z, 3.46, M('#77746d', PAINT), 1.9, .30, 2.9)
    return car


# ════════ 高鐵 700T ════════
def hsr_prof():
    return Profile([(1.43, .46), (1.60, .80, .4), (1.69, 1.42, 1.2), (1.68, 2.35, 2.), (1.56, 2.95, 1.), (1.20, 3.36, .7), *arch(.86, 3.48, 3.57, 7)], eave=3.1)


def hsr(kind, lod):
    car = Car(lod); cab = kind == 'cab'; L = 13.245 if cab else 12.245; r = L - 8.03 if cab else L; prof = hsr_prof(); wht, org, brn, low = M('#eeeae0', PAINT), M('#f07a22', PAINT), M('#4d4a4b', PAINT), M('#8b8d8c', PAINT); S = dict(body=wht, roof=M('#e4e1d8', PAINT)); doors = [4.55, -11.9] if cab else [10.95, -10.95]; dw = .82
    a, b = doors[-1] + 1.05, doors[0] - 1.05; n = 15 if cab else 20; p = (b - a) / n; win = [(a + p * (i + .5), .56) for i in range(n)]; nose = hsr_front(car, prof, r, L, wht, org, brn, low) if cab else None

    def belts(e):
        return [Shape(rect(-L, .46, r, .86), low), Shape(rect(-L, 1.20, r, 1.46), org), Shape(rect(-L, 1.485, r, 1.60), brn)] + ([Shape(rrect(z, .66, .86, .30, .02), DARK if i % 3 else low.dim(.8), .02) for i, z in enumerate(np.arange(-L + 4.9, r - 4.2, 1.02))] if car.fine else [])
    gz = [6.0 if cab else 8.75, -8.75]
    express(car, prof, L, r, S, cab, doors, dw, win, (2.02, 2.60), belts, nose, bands=[(1.20, 1.46, org), (1.485, 1.60, brn)], gear=dict(z=gz, R=.43, axle=2.5, rail=1.435), front=r - .1 if cab else None, floor=1.3, dy=(1.02, 3.02), pane=(.30, 1.95, 2.62), wr=.14, gum=(.02, .014), under=[], glassY=(2.2, 3.2))
    car.group = '車底'
    for q in gz:  # 轉向架前後的裙板開口
        car.box(0, .70, q, 2.9, .5, 3.6, DARK)
    car.group = '車頂'; car.rbox(0, 3.54, (r - L) / 2 - (.0 if cab else 0), .62, .075, r + L - 1.2, .03, wht.dim(.93))
    if kind == 'pan':
        panto(car, -7.6, 3.55, h=1.35, wide=1.95)
        for e in (-1, 1):  # 集電弓兩側的擋風罩
            car.rbox(e * 1.02, 3.36, -7.6, .10, .62, 4.4, .05, wht.dim(.95)); car.quad((e * 1.07, 3.98, -5.4), (e * 1.07, 3.40, -5.4), (e * 1.07, 3.40, -4.5), (e * 1.07, 3.42, -4.5), wht.dim(.95), (e, 0, 0)); car.quad((e * 1.07, 3.98, -9.8), (e * 1.07, 3.40, -9.8), (e * 1.07, 3.40, -10.7), (e * 1.07, 3.42, -10.7), wht.dim(.95), (e, 0, 0))
    return car


def hsr_front(car, prof, r, L, wht, org, brn, low):
    car.group = '車頭'; tip = L; sz = lambda P: [(tip - s, y) for s, y in P]
    n = Bullet(prof, r, [.30, .46, .70, .95, 1.20, 1.50, 1.85, 2.20, 2.60, 3.00, 3.30, 3.48, 3.55, 3.57], [6.9, 7.45, 7.88, 8.03, 7.86, 7.18, 6.10, 5.10, 4.10, 3.08, 2.10, 1.16, .50, 0], rx=1., rz=1., e=[2.3, 2.3, 2.3, 2.25, 2.2, 2.1, 2.05, 2.05, 2.1, 2.1, 2.1, 2., 2., 2.], bow=0., hw=[.92, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    sh = []
    for e in (-1, 1):
        sh.append(Shape(n.side(sz([(-.5, .28), (8.4, .28), (8.4, .86), (3.2, .80), (1.2, .66), (-.5, .60)]), e), low))
        up = bez([(-.5, 1.12), (1.3, 1.28), (2.6, 2.05), (4.3, 1.96)], 10) + bez([(4.3, 1.96), (5.8, 1.90), (6.6, 1.50), (8.4, 1.46)], 8)[1:]; dn = [(8.4, 1.20), (6.6, 1.12), (4.6, .92), (2.4, .78), (.8, .66), (-.5, .62)]; sh.append(Shape(n.side(sz(up + dn), e), org))
        sh.append(Shape(n.side(sz([(8.4, 1.485), (8.4, 1.60), (7.2, 1.60), (5.9, 1.74), (6.8, 1.51)]), e), brn))
    can = [(x, y) for x, y in rounded([(-.80, 2.03, .16), (.80, 2.03, .16), (1.17, 2.42, .4), (1.12, 2.86, .4), (.62, 3.26, .5), (-.62, 3.26, .5), (-1.12, 2.86, .4), (-1.17, 2.42, .4)], .3, 7)]; sh += [Shape(n.front(can), M('#121518', GLOSS), .004, RUBBER)]
    gl = rounded([(-.70, 2.30, .08), (.70, 2.30, .08), (.98, 2.52, .2), (.96, 2.82, .25), (.56, 3.17, .3), (-.56, 3.17, .3), (-.96, 2.82, .25), (-.98, 2.52, .2)], .2, 6); sh.append(Shape(n.front(gl), CABPANE, .010))
    for e in (-1, 1):
        h = rounded([(e * .16, 2.08, .02), (e * .74, 2.08, .05), (e * .92, 2.24, .05), (e * .18, 2.21, .02)], .03); sh.append(Shape(n.front(h), M('#454d53', GLOSS), .016))
    if car.fine:
        sh += [seam(n.front([(x * .92, 1.42 - .22 * x * x) for x in np.linspace(-1, 1, 13)], closed=False), wht, .010, .55), seam(n.side(sz([(8.0, .9), (7.96, 2.0), (7.9, 3.0)]), 1, closed=False), wht, .006, .6)]
        dz = lambda e: sz([(7.05, 1.05), (7.55, 1.05), (7.55, 2.86), (7.05, 2.86), (7.05, 1.05)]); sh += [seam(n.side(dz(e), e, closed=False), wht, .009, .5) for e in (-1, 1)]
    n.build(car, wht, sh, du=.10, dv=.10)
    for e in (-1, 1):
        for i in range(2):
            lamp(car, n.face, e * (.33 + .26 * i), 2.14 + .008 * i, .058, HEAD, .008, METALLIC)
        lamp(car, n.face, e * .80, 2.17, .045, TAIL, .008, METALLIC)
    wiper(car, n.face, (0, 2.27), (.12, 2.72), .8, 1.35); return n


TARO = dict(W=2.91, nose=3.54, body=WHT, roof=M('#d5d8d6', PAINT), line=M('#ee7a1e', PAINT), ink=M('#2a3038', GLOSS), band=(1.99, 2.70), stripe=(1.76, 1.99), wy=(2.05, 2.64), stop=True, front=taroko_front, hump=M('#a39c8e', PAINT), hs=(2.0, .46, 3.5))
PUYU = dict(W=2.90, nose=3.68, body=WHT, roof=M('#d3d6d5', PAINT), line=None, ink=None, red=M('#cf1b2a', PAINT), band=(1.99, 2.70), stripe=(1.76, 1.99), wy=(2.03, 2.68), stop=False, front=puyuma_front, side=puyuma_side, hump=M('#dadddb', PAINT), hs=(2.05, .40, 4.4), top=dome, frame=(M('#30363b', GLOSS), .03))
MODELS = {'temu1000': {k: (lambda lod, k=k: temu1000(k, lod, TARO)) for k in ('cab', 'mid', 'pan')}, 'temu2000': {k: (lambda lod, k=k: temu1000(k, lod, PUYU)) for k in ('cab', 'mid', 'pan')}, 'pp': {'cab': e1000, 'mid': pp_coach}, 't700': {k: (lambda lod, k=k: hsr(k, lod)) for k in ('cab', 'mid', 'pan')}}
