"""台鐵區間車：EMU900、EMU800（藍面、黃面）、EMU700、EMU500（白面、藍面）、海風號與山嵐號。"""
from express import *

SS = M('#b9bcbc', STEEL)      # 不鏽鋼車身
RIBR = M('#a3a7a8', RIBTOP)   # 有直肋的車頂
SILV = M('#b4b9bc', PAINT)
HAZ = M('#f0a81c', PAINT)


def local_prof(W, H=3.69, low=.91, tuck=.03):
    w = W / 2
    return Profile([(w - tuck, low), (w, 1.12, 1.), (w, 2.55, 2.), (w - .035, 3.05, 1.), (w - .17, 3.35, .5), *arch(w - .42, H - .19, H, 8)])


def pairs(gaps, w=1.0, post=.16):
    """兩個車門中間一對窗。gaps 是每一段的中心。"""
    return [(z + e * (w + post) / 2, w) for z in gaps for e in (-1, 1)]


def arches(car, prof, e, z, w, y, mat):
    """車門上緣微拱的門機蓋。"""
    n = 7; top = [(z - w / 2 - .05 + (w + .1) * i / n, y + .035 + .055 * math.sin(math.pi * i / n)) for i in range(n + 1)]; return Shape([(z + w / 2 + .05, y - .02), *top[::-1], (z - w / 2 - .05, y - .02)], mat, -.012)


def crew_door(z, y0, y1, w, leaf, pane=(.30, 2.05, 2.80), bands=()):
    """駕駛室門：單扇、有門縫與窄窗。"""
    c = (y0 + y1) / 2; a, b = pane[1:]
    return [Shape(rrect(z, c, w, y1 - y0, .04), RUBBER, .008), Shape(rrect(z, c, w - .03, y1 - y0 - .03, .03), leaf, .014, RUBBER), *[Shape(rect(z - w / 2 + .015, p, z + w / 2 - .015, q), m, .014) for p, q, m in bands], Shape(rrect(z, (a + b) / 2, pane[0], b - a, .09), RUBBER, .016), Shape(rrect(z, (a + b) / 2, pane[0] - .05, b - a - .05, .07), CABPANE, .026, RUBBER)]


def small(z, y, w, h, r, frame=None):
    return window(z, y, w, h, r, .026, .014, frame, CABPANE)


def led(z, y, w=.78, h=.17, row=1):
    return [Shape(rrect(z, y, w + .10, h + .09, .05), M('#1d2124', GLOSS), .004), Shape(rrect(z, y, w, h, .02), M('#ffffff' if not row else '#ffff55' if row == 1 else '#ffffaa', SIGN), .008, uv=True)]


def grips(z, e, y0=1.35, y1=2.45):
    return []


def local_car(car, prof, L, r, S, cab, doors, win, belts=None, over=None, bands=(), nose=None, front=None, pan=False, gear=None, dw=1.2, wy=(1.98, 2.76), wr=.13, extra=(), under=None, boards=(), sills=False, **more):
    """不鏽鋼區間車的車身。extra(e) 蓋在最上面（駕駛室門、小圓窗），boards 是側面方向幕的 z。"""
    dy = S.get('dy', (1.02, 3.02)); leaf = S.get('leaf', S['body']); bz = (gear or {}).get('z', [7.13, -7.13])

    def top(e):
        out = []
        for z in boards:
            out += led(z, 3.12) if car.fine or S.get('board1') else []
        if car.fine:
            out += [arches(car, prof, e, z, dw, dy[1], S.get('hood', leaf)) for z in doors]
            for z in doors:  # 門把手與下緣踏板
                out += [Shape(rrect(z + q * .10, 1.62, .035, .16, .012), DARK, .030) for q in (-1, 1)] + [Shape(rect(z - dw / 2 - .02, dy[0] - .05, z + dw / 2 + .02, dy[0]), M('#8a8f91', METAL), -.02)]
        return out + (list(over(e)) if over else []) + (list(extra(e)) if callable(extra) else list(extra))
    shell(car, prof, L, r, S['body'], doors, dw, dy, S.get('pane', (.42, 1.92, 2.78)), win, wy, belts, top, leaf=leaf, bands=bands, d=.032, gum=(.032, .014), wr=wr, pr=.10, frame=S.get('frame'), roof=S['roof'], floor=1.15, nose=nose, front=front, ends=(-1,) if cab else (-1, 1), gap=.28, link=.88, gear=gear,
          under_=boxes(bz[1] + 1.85, bz[0] - 1.85) if under is None else under, seams=[] if car.lod else S.get('seams', [[(-L, 1.10), (r, 1.10)], [(-L, 3.20), (r, 3.20)]]), **more)
    if pan:
        panto(car, pan, prof.H - .01, up=1, h=1.0); car.rbox(0, prof.H + .02, pan + 1.9, 1.0, .18, .8, .03, STRUT)
    if sills:  # 門下外掛的踏板盒，正面兩個凹口
        car.group = '車底'
        for e in (-1, 1):
            for z in doors:
                x = prof.W / 2 - .06; car.box(e * x, prof.y0 - .02, z, .12, .15, dw + .10, M('#a9adad', METAL), .012)
                for q in (-.30, .30) if car.fine else ():
                    car.quad(*[(e * (x + .062), prof.y0 - .02 + b, z + q + a) for a, b in ((-.13, -.04), (.13, -.04), (.13, .045), (-.13, .045))], DARK, (e, 0, 0))
    elif car.fine:  # 門下的踏階盒
        car.group = '車底'
        for e in (-1, 1):
            for z in doors:
                if all(abs(z - b) > 1.9 for b in bz):
                    car.box(e * (prof.W / 2 - .10), .83, z, .20, .10, 1.0, M('#6c7376', MATTE), .01)
    return car


def silver_ac(car, z, y, mat, w=2.05, h=.42, l=2.9):
    """EMU900 的冷氣：長邊斜切的銀色箱，兩端是網格。"""
    car.group = '車頂'; a, b, c = w / 2, w / 2 - .30, l / 2; dk = M('#4b5054', MATTE); top = [(-a, 0), (-a, h * .42), (-b, h), (b, h), (a, h * .42), (a, 0)]
    car.foot(0, y, z, a, c, mat); P = [np.array((x, y + q, 0.)) for x, q in top]
    for i in range(5):
        p, q = P[i], P[i + 1]; n = np.array((-(q - p)[1], (q - p)[0], 0)); n = -n if n[1] < 0 or (n[1] == 0 and n[0] * p[0] < 0) else n; car.quad(p - (0, 0, c), q - (0, 0, c), q + (0, 0, c), p + (0, 0, c), mat, n / np.linalg.norm(n))
    for e in (-1, 1):
        car.prism(top, lambda u, v, d, e=e: np.array((u, y + v, z * 0 + e * (c + d) + 0)), -.01, .0, mat, back=True) if False else None
        for (p, q, s, t) in ((P[0], P[5], P[4], P[1]), (P[1], P[4], P[3], P[2])):
            car.quad(p + (0, 0, e * c), q + (0, 0, e * c), s + (0, 0, e * c), t + (0, 0, e * c), mat, (0, 0, e))
        if car.fine:
            for i in range(6):
                for j in range(2):
                    x = (i - 2.5) * .24; car.box(x, y + .10 + .14 * j, e * (c + .002), .20, .11, .012, dk, 0)
        for i in range(4 if car.fine else 0):  # 斜面上的網格
            for k in range(3):
                pass
    if car.fine:
        for q in (-.8, .8):
            car.lathe((0, y + h, q * l * .28), (0, 1, 0), [(.42, 0), (.42, .02), (.37, .02), (.36, .004)], mat.dim(.85), 22); car.disc((0, y + h + .006, q * l * .28), (0, 1, 0), .36, dk, 22)
        for e in (-1, 1):
            for i in range(5):
                m = (P[1] + P[2]) / 2 if e < 0 else (P[3] + P[4]) / 2; n = np.array((e * .42 * h / .3, 1., 0)); n = np.array((e * h * .58, .30, 0)); n /= np.linalg.norm(n); t = np.array((-n[1] * e, n[0] * e, 0)); zc = (i - 2) * .46; o = m + n * .004
                car.quad(o - t * .13 + (0, 0, zc - .18), o + t * .13 + (0, 0, zc - .18), o + t * .13 + (0, 0, zc + .18), o - t * .13 + (0, 0, zc + .18), dk, n)
    return car


def at_z(car, fn, z):
    """在 z=0 做好再整組平移。"""
    k = len(car.P); fn()
    for i in range(k, len(car.P)):
        car.P[i] = car.P[i] + (0, 0, z)


# ════════ EMU900 ════════
def emu900(kind, lod, S):
    car = Car(lod); cab = kind == 'cab'; L = 10.51 if cab else 9.87; r = L - 1.41 if cab else L; prof = local_prof(2.89); grn = S['line']; doors = [6.55, -.16, -6.87] if cab else [6.45, .04, -6.38]
    win = pairs([3.19, -3.51], 1.02) + [(-8.62, 1.02)] if cab else pairs([3.24, -3.17], 1.02) + [(-8.12, 1.02)]; y0, y1 = 1.34, 1.70; nose = emu900_front(car, prof, r, L, S) if cab else None

    def extra(e):
        out = [Shape(rrect(doors[0] - 1.0, 1.5, .2, .24, .02), M('#e8eceb', PAINT), .002)] if False else []
        if cab:
            return out + small(8.72, 2.40, .44, .82, .20) + crew_door(8.05, 1.02, 2.98, .62, S['body'], (.28, 1.95, 2.78), [(y0, y1, grn)])
        return out + small(8.45, 2.45, .46, .40, .18)
    local_car(car, prof, L, r, S, cab, doors, win, [Shape(rect(-L, y0, r, y1), grn)], bands=[(y0, y1, grn)], extra=extra, nose=nose, front=r + .25 if cab else None, pan=-1.2 if kind == 'pan' else False, gear=dict(z=[7.0, -7.25] if cab else [7.0, -7.0], R=.43, axle=2.2, rail=1.067), wy=(1.98, 2.68), wr=.17, boards=[3.0, -2.3] if cab else [3.0, -3.0], glassY=(2.3, 3.45))
    for z in ((5.0, -5.4) if cab else (6.0, -5.6)):
        at_z(car, lambda: silver_ac(car, 0, prof.H - .05, S['ac']), z)
    car.group = '車頂'
    if cab and car.fine:
        for e in (-1, 1):
            car.rbox(e * .55, prof.H + .03, r - .55, .42, .06, .5, .02, M('#6e6a60', MATTE))
        car.rod((0, prof.H, r - 1.0), (0, prof.H + .32, r - 1.0), .02, DARK, 6)
    return car


def emu900_front(car, prof, r, L, S):
    car.group = '車頭'; W, grn, ink = S['face'], S['line'], M('#14171a', GLOSS); tip = L; sz = lambda P: [(tip - s, y) for s, y in P]
    n = Bullet(prof, r, [.52, .75, 1.00, 1.35, 1.70, 2.05, 2.40, 2.80, 3.15, 3.42, 3.58, 3.66, 3.69], [1.12, 1.30, 1.38, 1.41, 1.38, 1.30, 1.16, .92, .70, .50, .32, .16, 0], rx=[.34, .34, .34, .34, .34, .33, .32, .32, .34, .42, .6, .9, 1], rz=[.72, .74, .74, .76, .78, .80, .84, .92, 1, 1, 1, 1, 1], e=2.2, bow=[.14, .14, .14, .14, .13, .12, .10, .08, .05, .02, 0, 0, 0], hw=[.86, .95, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    sh = cut_nose(n, car, prof, r, tip, 1.02, 1.36, .52, M('#23272a', MATTE))
    for e in (-1, 1):  # 綠帶在車頭兩側往上掃，收到燈座旁
        up = [(1.7, 1.70), *bez([(1.40, 1.70), (1.0, 1.72), (.62, 1.95), (.30, 2.16)], 8), (-.2, 2.20)]; dn = [(-.2, 1.52), *bez([(.30, 1.52), (.75, 1.40), (1.05, 1.34), (1.40, 1.34)], 8), (1.7, 1.34)]; sh.append(Shape(n.side(sz(up + dn), e), grn))
    # 黑色面罩：上面是擋風玻璃，下面往兩側張開成燈座，底緣是微笑線
    mask = rounded([(-.98, 3.55, .26), (.98, 3.55, .26), (1.16, 3.10, .3), (.90, 2.22, .06), (1.15, 2.06, .06), (1.09, 1.78, .12), (.80, 1.34, .14), (-.80, 1.34, .14), (-1.09, 1.78, .12), (-1.15, 2.06, .06), (-.90, 2.22, .06), (-1.16, 3.10, .3)], .1, 6); sh.append(Shape(n.front(mask), ink, .002, RUBBER))
    gl = rounded([(-.90, 3.48, .2), (.90, 3.48, .2), (1.07, 3.10, .25), (.84, 2.29, .07), (-.84, 2.29, .07), (-1.07, 3.10, .25)], .1, 6); sh += [Shape(n.front(gl), CABPANE, .010), Shape(n.front(rrect(0, 3.30, .92, .22, .02)), M('#0c1012', GLOSS), .014), Shape(n.front(rect(-.42, 3.21, .42, 3.39)), M('#ffffff', SIGN), .016, uv=True)]
    smile = [(x, 1.44 + .10 * (abs(x) / .64) ** 2) for x in np.linspace(-.64, .64, 9)] + [(x, 1.55 + .11 * (abs(x) / .68) ** 2) for x in np.linspace(.68, -.68, 9)]; sh += [Shape(n.front(inset(ccw(smile), -.012)), RUBBER, .004), Shape(n.front(smile), M('#f2f4f4', BAR), .010)]
    if car.fine:
        sh += [seam(n.front([(-1.4, .93), (-.74, .93)], closed=False), W, .008, .5), seam(n.front([(.74, .93), (1.4, .93)], closed=False), W, .008, .5), seam(n.front([(-.98, 2.30), (-.5, 2.22), (.5, 2.22), (.98, 2.30)], closed=False), ink, .008, 1.5)]
    notch = rounded([(-.66, .50, .01), (.66, .50, .01), (.70, .92, .10), (.58, 1.14, .14), (-.58, 1.14, .14), (-.70, .92, .10)], .1, 6); sh.append(Shape(n.front(notch), DARK, hole=True)); n.build(car, W, sh)
    blk = M('#17191b', MATTE); car.group = '車底'; car.box(0, .85, tip - .62, 1.5, .75, .05, blk); car.box(0, 1.17, tip - .34, 1.5, .04, .56, blk); [car.box(e * .73, .84, tip - .36, .04, .68, .52, blk) for e in (-1, 1)]
    coupler(car, .86, tip - .02, 'knuckle'); hose(car, (.40, .98, tip - .16), (.60, .62, tip - .30), .020, .16); hose(car, (-.40, .98, tip - .16), (-.60, .62, tip - .30), .020, .16)
    for e in (-1, 1):
        for x, y in ((.97, 1.93), (.83, 1.66)):
            lamp(car, n.face, e * x, y, .088, HEAD, -.004, M('#6f767a', METAL))
        lamp(car, n.face, e * .72, 3.28, .085, HEAD, -.002, M('#aab0b3', METAL)); wiper(car, n.face, (e * .32 + .30, 2.27), (e * .32 - .12, 2.38), .58, .10)
    car.box(0, .30, tip - .60, 1.95, .34, .05, M('#5b5f5f', MATTE), .01); return n


# ════════ EMU800 ════════
def emu800(kind, lod, S):
    car = Car(lod); cab = kind == 'cab'; L = 10.625 if cab else 9.8; r = L - 1.20 if cab else L; prof = local_prof(2.89, 3.70 if cab else 3.65); yel, blu = S['yel'], S['blu']; doors = [5.54, -.64, -6.85] if cab else [6.85, 0, -6.85]
    win = pairs([2.45, -3.74], 1.08, .20) + [(7.05, .98), (-8.52, 1.08)] if cab else pairs([3.42, -3.42], 1.08, .20) + [(8.52, 1.08), (-8.52, 1.08)]; nose = emu800_front(car, prof, r, L, S) if cab else None; lo, mid, hi = 1.55, 1.66, 1.76

    def extra(e):
        if not cab:
            return []
        t = [(9.36, 1.98), (9.36, 2.72), (9.18, 2.72), (8.92, 2.02), (8.96, 1.98)]; return crew_door(8.42, 1.02, 2.98, .62, S['body'], (.34, 1.95, 2.78), [(lo, mid, blu), (mid, hi, yel)])
    local_car(car, prof, L, r, S, cab, doors, win, [Shape(rect(-L, lo, r, mid), blu), Shape(rect(-L, mid, r, hi), yel), Shape(rect(-L, 3.22, r, 3.31), yel)], bands=[(lo, mid, blu), (mid, hi, yel)], extra=extra, nose=nose, front=r + .15 if cab else None, pan=(-5.2 if kind == 'pan' else False), gear=dict(z=[7.15, -7.15], R=.43, axle=2.3, rail=1.067), wy=(1.98, 2.74), wr=.15, boards=[2.45, -3.74] if cab else [3.42, -3.42], glassY=(2.3, 3.15))
    for z in ((4.6, -4.2) if kind != 'pan' else (4.6, -.6)):
        hump(car, z, prof.H - .08, S['hump'], 2.1, .40, 3.5)
    return car


def emu800_front(car, prof, r, L, S):
    car.group = '車頭'; W, a, b = S['face'], S['a'], S['b']; tip = L; sz = lambda P: [(tip - s, y) for s, y in P]
    n = Bullet(prof, r, [.40, .62, .90, 1.20, 1.55, 1.90, 2.30, 2.75, 3.12, 3.42, 3.58, 3.67, 3.70], [.88, 1.06, 1.17, 1.20, 1.15, 1.03, .85, .64, .47, .32, .20, .10, 0], rx=[.34, .36, .38, .38, .36, .32, .28, .26, .28, .34, .5, .9, 1], rz=[.66, .68, .70, .72, .76, .80, .88, .95, 1, 1, 1, 1, 1], e=2.3, bow=[.16, .16, .16, .15, .13, .10, .08, .06, .04, .02, 0, 0, 0], hw=[.90, .97, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    sh = cut_nose(n, car, prof, r, tip, .84, 1.16, .40, M('#2a2e31', MATTE)); X = np.linspace(0, 1, 9)
    ye = [(0, 1.21), *bez([(.35, 1.22), (.78, 1.30), (1.12, 1.60), (1.26, 1.95)], 9), *bez([(1.26, 1.95), (1.385, 2.35), (1.405, 2.80), (1.36, 3.32)], 8)[1:], (1.05, 3.62), (.6, 3.69)]; bl = [(0, 1.52), *bez([(.35, 1.52), (.72, 1.58), (.98, 1.80), (1.09, 2.02)], 9), *bez([(1.09, 2.02), (1.22, 2.35), (1.27, 2.80), (1.23, 3.28)], 8)[1:], (.98, 3.56), (.55, 3.69)]
    for path, m in ((ye, a), (bl, b)):
        sh.append(Shape(n.front([(-x, y) for x, y in path[::-1]] + path[1:]), m))
    gl = rounded([(-.98, 2.37, .07), (.98, 2.37, .07), (1.13, 3.08, .08), (-1.13, 3.08, .08)], .08); sh += [Shape(n.front(gl), RUBBER, .002), Shape(n.front(inset(gl, .035)), CABPANE, .012, RUBBER)]
    for x, w, k in ((-.72, .38, 0), (0, .48, 1), (.72, .38, 0)):  # 頂上三個橢圓窗：燈、方向幕、燈
        p = rounded([(x - w / 2, 3.24, .06), (x + w / 2, 3.24, .06), (x + w / 2 - .03 * (x > -.1), 3.47, .09), (x - w / 2 + .03 * (x < .1), 3.47, .09)], .08); sh += [Shape(n.front(p), RUBBER, .003), Shape(n.front(inset(p, .022)), M('#2b3035', GLOSS), .018, M('#1a1d20', GLOSS))]
    sh.append(Shape(n.front(rect(-.19, 3.29, .19, 3.42)), M('#ffffff', SIGN), .020, uv=True))
    hatch = rounded([(-.86, 1.67, .14), (.86, 1.67, .14), (.90, 1.2, .5), (.80, .50, .26), (-.80, .50, .26), (-.90, 1.2, .5)], .2, 7)
    if car.fine:
        sh += [seam(n.front(hatch + [hatch[0]], closed=False), RUBBER, .016, .6), seam(n.front([(0, .50), (0, 1.67)], closed=False), RUBBER, .009, .6)]
        sh += [Shape(n.front(rrect(e * .56, .66 + .058 * i, .24, .028, .012)), DARK, .010) for e in (-1, 1) for i in range(4)] + [s for e in (-1, 1) for s in (seam(n.side(sz([(.86, .56), (1.10, .62), (1.12, .92), (.88, .92), (.86, .56)]), e, closed=False), W, .007, .55),)]
    for e in (-1, 1):  # 側面的三角窗
        sh += [Shape(n.side(sz([(.78, 2.02), (1.17, 2.02), (1.17, 2.72), (1.02, 2.72)]), e), RUBBER, .002), Shape(n.side(sz([(.86, 2.06), (1.145, 2.06), (1.145, 2.68), (1.05, 2.68)]), e), CABPANE, .010, RUBBER)]
    n.build(car, W, sh); car.box(0, .33, tip - .50, 1.1, .14, .4, M('#3b4043', MATTE), .02); car.box(0, .52, tip - .62, 1.5, .46, .72, DARK)
    for e in (-1, 1):
        for x, y, q, k in ((.67, 2.02, .125, TAIL), (.30, 1.945, .125, HEAD)):
            car.group = '車頭'; P, N = n.face(np.array([e * x]), np.array([y])); car.lathe(P[0] - N[0] * .004, N[0], [(q + .022, 0), (q + .022, .012), (q, .014)], RUBBER, 24); lamp(car, n.face, e * x, y, q * (.55 if k == TAIL else .80), k, -.012, METALLIC); car.disc(P[0] + N[0] * .006, N[0], q, M('#23282d', GLOSS), 24)
        P, N = n.face(np.array([e * .72]), np.array([3.355])); f = N[0] * .6 + np.array((0, .05, .7)); f /= np.linalg.norm(f); o = P[0] - N[0] * .030; car.lathe(o - f * .02, f, [(.098, 0), (.098, .035), (.086, .035)], METALLIC, 18); lampat(car, o + f * .018, f, .088, HEAD)
        wiper(car, n.face, (e * .33 + .30, 2.34), (e * .33 - .14, 2.50), .58, .12)
    return n


# ════════ EMU700 ════════
def emu700(kind, lod, S):
    car = Car(lod); cab = kind == 'cab'; L = 10.09 if cab else 9.87; r = L - .85 if cab else L; prof = local_prof(2.89); blu, org, wht = S['blu'], S['org'], S['wht']; doors = [6.69, .09, -6.5] if cab else [6.45, .04, -6.38]
    win = pairs([3.39, -3.21], 1.02) + [(-8.12, .98)] if cab else pairs([3.24, -3.17], 1.02) + [(-8.12, .98)]; nose = emu700_front(car, prof, r, L, S) if cab else None; B = (1.74, 1.98)

    def belts(e):
        out = [Shape(rect(-L, B[0], r, B[1]), blu), Shape(rect(-L, 1.655, r, B[0]), wht), Shape(rect(-L, 1.575, r, 1.655), org), Shape(rect(-L, 3.24, r, 3.33), blu)]
        out += [Shape([(-L, B[1]), (-L + .95, B[1]), (-L + .30, 3.24), (-L, 3.24)], blu), Shape([(-L, .92), (-L + .28, .92), (-L + .62, 1.575), (-L, 1.575)], blu)]
        return out + ([Shape(rect(r - .30, .92, r, 3.33), blu)] if cab else [Shape([(L, B[1]), (L - .95, B[1]), (L - .30, 3.24), (L, 3.24)], blu), Shape([(L, .92), (L - .28, .92), (L - .62, 1.575), (L, 1.575)], blu)])

    def extra(e):
        if cab:
            return crew_door(8.20, 1.02, 2.98, .60, S['body'], (.26, 1.95, 2.82), [(B[0], B[1], blu), (1.655, B[0], wht), (1.575, 1.655, org)]) + [Shape(rrect(7.62, 2.60, .20, .56, .02), DARK, .006)] + [Shape(rect(7.53, 2.36 + .06 * i, 7.71, 2.39 + .06 * i), S['body'].dim(.8), .002) for i in range(9 if car.fine else 0)]
        return small(8.45, 2.42, .40, .62, .20)
    local_car(car, prof, L, r, S, cab, doors, win, belts, bands=[(B[0], B[1], blu), (1.655, B[0], wht), (1.575, 1.655, org)], extra=extra, nose=nose, front=r + .15 if cab else None, pan=(-4.6 if kind == 'pan' else False), gear=dict(z=[7.0, -7.1] if cab else [7.0, -7.0], R=.43, axle=2.1, rail=1.067), wy=(1.98, 2.76), wr=.12, boards=[3.39, -3.21] if cab else [3.24, -3.17], glassY=(2.25, 3.05))
    for z in ((5.0, -4.6) if kind != 'pan' else (5.0, -.4)):
        hump(car, z, prof.H - .08, S['hump'], 2.0, .38, 3.0)
    return car


def emu700_front(car, prof, r, L, S):
    car.group = '車頭'; W, blu, org = S['face'], S['blu'], S['org']; tip = L
    n = Bullet(prof, r, [.42, .62, .95, 1.25, 1.55, 1.72, 2.05, 2.40, 2.80, 3.15, 3.42, 3.58, 3.66, 3.69], [.62, .70, .78, .835, .85, .82, .74, .66, .57, .49, .40, .30, .16, 0], rx=[.16, .16, .16, .16, .16, .15, .14, .14, .14, .16, .24, .5, .9, 1], rz=[.60, .56, .5, .46, .44, .44, .46, .5, .56, .64, .8, 1, 1, 1], e=2.2, bow=[.12, .12, .12, .12, .12, .11, .09, .08, .07, .06, .04, .01, 0, 0], hw=[.88, .94, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    X = np.linspace(-1.27, 1.27, 19); sag = [(x, 1.24 + .45 * (abs(x) / 1.27) ** 2) for x in X]
    panel = [(-1.27, 1.69), (1.27, 1.69), (1.27, 3.30), (1.08, 3.52), (-1.08, 3.52), (-1.27, 3.30)]; sh = cut_nose(n, car, prof, r, tip, .55, .70, .42, M('#23272a', MATTE))
    sh += [Shape(n.front(panel), org), Shape(n.front([(-1.215, 1.75), (1.215, 1.75), (1.215, 3.29), (1.04, 3.70), (-1.04, 3.70), (-1.215, 3.29)]), W), Shape(n.front([*sag, (1.27, 1.71), (-1.27, 1.71)]), org)]
    gl = rrect(0, 2.645, 2.38, .86, .06); sh += [Shape(n.front(gl), RUBBER, .0), Shape(n.front(inset(gl, .04)), CABPANE, .014, RUBBER)]
    t = rrect(0, 3.345, .60, .27, .125); d = rrect(.71, 3.325, .50, .25, .03); sh += [Shape(n.front(t), RUBBER, .0), Shape(n.front(inset(t, .025)), M('#2b3035', GLOSS), .030, M('#1a1d20', GLOSS)), Shape(n.front(d), RUBBER, .0), Shape(n.front(inset(d, .025)), M('#0f1214', GLOSS), .014), Shape(n.front(rect(.53, 3.255, .89, 3.395)), M('#ffffff', SIGN), .016, uv=True)]
    foot = [(-.95, .30), (.95, .30), (.95, .44), *[(x, .44 + .16 * (1 - (abs(x) / .95) ** 2)) for x in np.linspace(.85, -.85, 9)], (-.95, .44)]; sh.append(Shape(n.front([(x, max(y, .43)) for x, y in foot]), DARK, hole=True))
    if car.fine:
        for e in (-1, 1):
            sh += [seam(n.front([(e * .82, .62), (e * 1.02, 1.42)], closed=False), blu, .009, .5), Shape(n.front(rrect(e * .82, .62, .05, .05, .02)), DARK, .004), Shape(n.front(rrect(e * 1.02, 1.42, .05, .05, .02)), DARK, .004)]
        sh.append(Shape(n.front([(.95, .72), (1.20, .75), (1.22, .92), (1.0, .92)]), DARK, .03, DARK))
    n.build(car, blu, sh); car.box(0, .33, tip - .42, 2.0, .34, .05, M('#2b2723', MATTE), .01); car.box(0, .45, r + .75, 1.7, .5, 1.3, DARK)
    for e in (-1, 1):
        for x, q, k in ((.86, .088, TAIL), (.60, .092, HEAD)):
            P, N = n.face(np.array([e * x]), np.array([1.93])); car.group = '車頭'; car.lathe(P[0], N[0], [(q + .045, 0), (q + .045, .02), (q + .012, .035), (q + .004, .02)], M('#a9adad', METAL), 22); lamp(car, n.face, e * x, 1.93, q, k, -.016, None)
        lamp(car, n.face, e * .145, 3.345, .098, HEAD, .016, METALLIC); wiper(car, n.face, (e * .37 + .36, 2.19), (e * .37 - .10, 2.32), .60, .08)
    return n


# ════════ EMU500 ════════
def emu500(kind, lod, S):
    car = Car(lod); cab = kind == 'cab'; L = 9.885; r = L - .21 if cab else L; prof = local_prof(2.853, 3.66); blu, wht = S['blu'], S['wht']; doors = [7.13, .44, -6.25] if cab else [6.45, .03, -6.39]
    win = pairs([3.78, -2.90], 1.02) + [(-8.05, 1.02)] if cab else pairs([3.24, -3.18], 1.02) + [(-8.05, 1.02)]; nose = emu500_front(car, prof, r, L, S) if cab else None

    def belts(e):
        return [Shape(rect(-L, 1.68, r, 1.95), blu), Shape(rect(-L, 1.755, r, 1.81), wht), Shape(rect(-L, 3.22, r, 3.32), blu)] + ([Shape(rect(r - .34, .92, r, 3.7), S['face'])] + S['side'](e, r) if cab else [])

    def extra(e):
        if cab:
            return small(9.12, 2.48, .52, .62, .11, (M('#aeb3b4', METAL), .02)) + crew_door(8.32, 1.02, 2.96, .62, S['body'], (.28, 1.98, 2.72), [(1.68, 1.95, blu), (1.755, 1.81, wht)])
        return small(8.55, 2.42, .38, .56, .18)
    ribs = [[(-L, y), (r - (.34 if cab else 0), y)] for y in (1.08, 1.26, 1.44, 3.06, 3.14)]
    local_car(car, prof, L, r, {**S, 'seams': ribs}, cab, doors, win, belts, bands=[(1.68, 1.95, blu), (1.755, 1.81, wht)], extra=lambda e: extra(e) + (hoppers(win, 2.02, 2.76) if car.fine else []), sills=True, nose=nose, front=L - .12 if cab else None, pan=(-4.6 if kind == 'pan' else False), gear=dict(z=[7.0, -7.0], R=.43, axle=2.1, rail=1.067), wy=(2.02, 2.76), wr=.14, boards=[3.78, -2.90] if cab else [3.24, -3.18], glassY=(2.1, 3.0))
    for z in ((5.0, -4.6) if kind != 'pan' else (5.0, -.4)):
        hump(car, z, prof.H - .08, S['hump'], 2.0, .34, 3.4)
    return car


def hoppers(win, lo, hi, w=.055):
    """上段可開的窗：中間一根鋁橫桿。"""
    y = lo + (hi - lo) * .62; return [Shape(rect(z - a / 2 + .03, y, z + a / 2 - .03, y + w), M('#c9cdcd', METAL), .0) for z, a in win]


def plate(car, prof, r, L):
    """平頭：四角收圓、正面微弓。"""
    F = lambda x, y: L - .02 - .05 * np.maximum(0, y - 2.0) ** 1.4 - .10 * (np.abs(x) / 1.4) ** 2.2; return Blunt(prof, r, F, .13, .16), F


def emu500_front(car, prof, r, L, S):
    car.group = '車頭'; nose, F = plate(car, prof, r, L); face, blu, wht = S['face'], S['blu'], S['wht']; G = list(S['front']())
    for e in (-1, 1):
        w = rrect(e * .96, 2.55, .74, .90, .11); G += [Shape(w, RUBBER, .003), Shape(inset(w, .035), CABPANE, .014, RUBBER)]
    G += [Shape(rrect(.98, 3.27, .34, .13, .06), M('#e8ebea', GLOSS), .004), Shape(rrect(.98, 3.27, .29, .09, .04), M('#ffffff', SIGN), .006, uv=True)]
    G += list(gangway(car, F, L, S))
    nose.build(car, face, G, S['rim'](nose) if S.get('rim') else [], grid=.12)
    for e in (-1, 1):
        for x, k, q in ((1.10, TAIL, .080), (.80, HEAD, .082)):
            P, N = nose.face(np.array([e * x]), np.array([1.44])); car.lathe(P[0], N[0], [(q + .055, 0), (q + .055, .022), (q + .02, .035), (q + .004, .02)], S.get('ring', face) if k == TAIL else M('#c4c8c8', METAL), 22); lamp(car, nose.face, e * x, 1.44, q, k, -.016, None)
        wiper(car, nose.face, (e * .98, 3.05), (e * .84, 2.62), .50, .15)
    toplamp(car, F, 3.60, S.get('lampbox', face)); skirt(car, L, S); cables(car, L); return nose


def gangway(car, F, L, S):
    """前端貫通門：凸出的門框、裡面的門。"""
    fr = S.get('gate'); door = S.get('door', S['face']); out = []
    if fr:  # 有貫通幌框
        car.group = '車頭'; z0 = float(F(0, 2.4)); H = .62; D = .30; y0, y1 = 1.02, 3.44
        outer = rounded([(-H, y0), (H, y0), (H, y1), (-H, y1)], .06); inner = [(-H + .13, y0 + .12), (H - .13, y0 + .12), (H - .13, y1 - .13), (-H + .13, y1 - .13)]
        for a, b, c, d in ((-H, -H + .13, y0, y1), (H - .13, H, y0, y1)):
            car.rbox((a + b) / 2, (c + d) / 2, z0 + D / 2 - .06, b - a, d - c, D + .12, .03, fr)
        car.rbox(0, y1 - .065, z0 + D / 2 - .06, 2 * H - .24, .13, D + .12, .02, fr); car.rbox(0, y0 + .05, z0 + D / 2 - .06, 2 * H - .24, .10, D + .12, .02, fr)
        if car.fine:
            for e in (-1, 1):
                car.box(e * (H - .065), (y0 + y1) / 2, z0 + D + .012, .05, y1 - y0 - .1, .025, RUBBER, .008)
            car.box(0, y1 - .065, z0 + D + .012, 2 * H - .2, .05, .025, RUBBER, .008)
        out.append(Shape(rect(-H + .10, y0 + .07, H - .10, y1 - .10), door, .04, DARK)); w = (.42, 2.22, 2.98)
    else:
        w = S.get('mid', (.62, 2.02, 3.0))
    if fr or S.get('mid'):
        y = (w[1] + w[2]) / 2; q = rrect(0, y, w[0], w[2] - w[1], .12); out += [Shape(q, RUBBER, .045 if fr else .003), Shape(inset(q, .035), CABPANE, .056 if fr else .014, RUBBER)]
    return out + list(S.get('badge', lambda: [])())


def toplamp(car, F, y, mat):
    """車頂中央的雙燈座。"""
    car.group = '車頭'; z = float(F(0, 3.4)); car.rbox(0, y, z - .06, .58, .28, .34, .06, mat); car.rbox(0, y, z + .10, .50, .21, .05, .03, M('#2a2f33', GLOSS))
    for e in (-1, 1):
        car.lathe((e * .125, y, z + .125), (0, 0, 1), [(.098, 0), (.098, .02), (.086, .02)], METALLIC, 20); lampat(car, (e * .125, y, z + .132), (0, 0, 1), .088, HEAD)


def skirt(car, L, S):
    """下方排障器：ㄩ 字形的板，黃黑斜紋往中間下方收；沒有斜紋就素黑。"""
    car.group = '車底'; z = L - .10; blk = M('#1a1c1e', PAINT); out = [(-1.36, .92), (-1.30, .52), (-1.10, .24), (-.95, .16), (.95, .16), (1.10, .24), (1.30, .52), (1.36, .92)]; cut = [(-1.10, .92), (-1.04, .62), (-.88, .47), (.88, .47), (1.04, .62), (1.10, .92)]; stripes = []
    if S.get('haz'):
        for e in (-1, 1):
            for i in range(4):  # 每條斜紋：往車中央下方傾
                a = .10 + i * .42; stripes.append(Shape([(e * u, v) for u, v in ((a, .16), (a + .21, .16), (a + .21 + .80, 1.05), (a + .80, 1.05))], S.get('hazard', HAZ)))
    face = lambda u, v: (np.stack([u, v, 0 * u + z], 1), np.stack([0 * u, 0 * u, 0 * u + 1.], 1))
    ring = out + cut[::-1]; skin(car, face, ring, stripes, blk); car.prism(ring, lambda u, v, d: np.array((u, v, z + d)), -.05, 0, blk, back=True, front=False); car.box(0, .72, z - .24, 1.9, .42, .05, M('#141618', MATTE))
    coupler(car, .86, L + .16, 'knuckle')


def cables(car, L):
    """跨接線與氣軟管：左右各一束。"""
    if car.lod:
        return
    car.group = '車底'
    for e in (-1, 1):
        for i in range(3):
            x = e * (.74 + .09 * i); car.rbox(x, 1.06, L + .02, .07, .13, .10, .02, M('#33383b', MATTE)); hose(car, (x, 1.0, L + .06), (e * (.52 + .06 * i), .66, L - .06), .020, .20)
        hose(car, (e * .34, .92, L + .06), (e * .22, .60, L - .04), .024, .14, M('#3a2f2c', RUBBER.m))


BLU5 = M('#2459b8', PAINT)


def blue_face():
    """藍面：窗下一條白帶，往外變成三道細線。"""
    out = []
    for e in (-1, 1):
        s = lambda a, b, y0, y1: Shape(rect(min(e * a, e * b), y0, max(e * a, e * b), y1), M('#eef1f2', PAINT)); out += [s(.62, 1.5, 1.90, 2.02), s(1.14, 1.5, 1.80, 1.84), s(1.22, 1.5, 1.70, 1.74), Shape([(e * x, y) for x, y in ((.62, 1.90), (1.06, 1.90), (1.16, 1.80), (1.16, 1.84), (1.08, 1.93), (.62, 1.93))], M('#eef1f2', PAINT)), s(.665, .70, 1.10, 1.92)]
    return out


def blue_side(e, r):
    w = M('#eef1f2', PAINT); return [Shape(rect(r - .34, a, r, b), w) for a, b in ((1.90, 2.02), (1.80, 1.84), (1.70, 1.74))]


HUMP5 = M('#6d6a66', PAINT)
S900 = dict(body=SS, roof=RIBR, face=M('#aeb4ba', PAINT), line=M('#7ed63c', PAINT), ac=M('#c3c7c9', PAINT), leaf=M('#a8abab', STEEL))
S900R = dict(S900, body=M('#eef0eb', PAINT), face=M('#eef0eb', PAINT), line=M('#2f9e57', PAINT), leaf=M('#e6e8e3', PAINT))
YEL, BLU = M('#f7cf14', PAINT), M('#2445a8', PAINT)
S800 = dict(body=SS, roof=M('#8f9394', ROOF), face=M('#a9aeb2', PAINT), yel=YEL, blu=BLU, a=YEL, b=BLU, hump=M('#8d8b85', PAINT), leaf=M('#b0b3b2', STEEL))
S700 = dict(body=SS, roof=M('#8f9394', ROOF), face=M('#b6b9ba', PAINT), blu=M('#1f4fb0', PAINT), org=M('#f39a2b', PAINT), wht=M('#eef0ef', PAINT), hump=M('#a89f8d', PAINT), leaf=M('#aeb1b0', STEEL))
PLAQUE = lambda: [Shape(rect(-.35, 1.62, .35, 1.98), M('#eef1f2', PAINT), .042), Shape(circle(0, 1.84, 1., 24) if False else [(.15 * math.cos(TAU * i / 24), 1.85 + .085 * math.sin(TAU * i / 24)) for i in range(24)], M('#22406f', GLOSS), .038)]
S500B = dict(body=SS, frame=(M('#aeb3b4', METAL), .022), badge=PLAQUE, roof=M('#7f8283', ROOF), face=BLU5, blu=M('#2a62c4', PAINT), wht=M('#eef1f2', PAINT), hump=HUMP5, leaf=M('#a7aaaa', STEEL), gate=M('#8b8378', MATTE), front=blue_face, side=blue_side, haz=True, lampbox=M('#7d8283', METAL))
S500B['rim'] = lambda n: [Shape(n.band(a, b, e), M('#eef1f2', PAINT)) for e in (-1, 1) for a, b in ((1.90, 2.02), (1.80, 1.84), (1.70, 1.74))]


# ════════ 海風號、山嵐號（EMU500 改造） ════════
SEE = [(-8.18, 1.22), (-4.2, 1.22), (-2.07, 1.22), (2.14, 1.22), (4.3, 1.22)]; TALL = (.03, 1.30, 2.1625, 1.5)


def tour(kind, lod, S):
    car = Car(lod); cab = kind == 'cab'; L = 9.885; r = L - .21 if cab else L; prof = local_prof(2.853, 3.66); a, b, ln = S['a'], S['b'], M(S['line'], PAINT); doors = [6.41, -6.27]; win = SEE + ([] if cab else [(8.2, 1.22)]); y = 2.4375, .95; nose = tour_front(car, prof, r, L, S) if cab else None
    n = 7; belts = [Shape(rect(-L, .91 + .09 * i, r, .91 + .09 * (i + 1)), M(mix(b, a, (i + .5) / n), PAINT)) for i in range(n)]
    fr = (ln, .022); z, w, cy, h = TALL; fades = [(.91 + .09 * i, 1.0 + .09 * i, M(mix(b, a, (i + .5) / n), PAINT)) for i in range(1, n)] if car.fine else []  # 車門也跟著漸層

    def extra(e):
        out = window(z, cy, w, h, .13, .035, .014, fr)
        return out + (small(9.10, 2.46, .52, .62, .13, fr) + crew_door(8.28, 1.02, 2.96, .62, S['skin'], (.28, 1.98, 2.76), fades) if cab else [])
    shell(car, prof, L, r, S['skin'], doors, 1.2, (1.02, 3.02), (.36, 1.62, 2.86), win, (y[0] - y[1] / 2, y[0] + y[1] / 2), belts if car.fine else belts[::2], lambda e: extra(e) + (led(2.14, 3.14) if cab else led(-2.07, 3.14)), leaf=S['skin'], d=.032, gum=(.032, .014), wr=.13, pr=.13, frame=fr, roof=M('#5a6167', ROOF), floor=1.15, nose=nose, front=L - .12 if cab else None, ends=(-1,) if cab else (-1, 1), gap=.28, link=.88, gear=dict(z=[7.0, -7.0], R=.43, axle=2.1, rail=1.067), under_=boxes(-5.15, 5.15), glassY=(2.1, 3.0), tall=[TALL], bands=fades, seams=[[(-L, q), (r, q)] for q in (1.71, 1.84, 3.03)])
    for q in ((6.1, -6.3) if kind != 'pan' else (6.1, -1.0)):
        hump(car, q, prof.H - .08, M('#b4bbbd', PAINT), 2.2, .40, 3.3)
    if kind == 'pan':
        panto(car, -5.6, prof.H - .01, up=1, h=1.0)
    return car


def tour_front(car, prof, r, L, S):
    """三片同高的圓角窗、整片單色、兩側膠囊形燈座。"""
    car.group = '車頭'; nose, F = plate(car, prof, r, L); a, b = S['a'], S['b']; ln = M(S['line'], PAINT); G = [Shape(rect(-1.6 - .02 * i, .80 if not i else .91 + .09 * i, 1.6 + .02 * i, 3.9 + .02 * i), M(mix(b, a, (i + .5) / 7), PAINT)) for i in range(7)] + [Shape(rect(-1.8, 1.54, 1.8, 4.1), S['skin'])]  # 一層蓋一層，邊不共線
    if car.fine:
        G += [seam([(e * .50, .95), (e * .50, 3.36)], S['skin'], .008, .7) for e in (-1, 1)]
    for x, w in ((-.92, .70), (0, .62), (.92, .70)):
        q = rrect(x, 2.50, w, 1.10, .16); G += [Shape(rrect(x, 2.50, w + .05, 1.15, .185), ln, -.004), Shape(q, RUBBER, .003), Shape(inset(q, .04), CABPANE, .014, RUBBER)]
    for e in (-1, 1):
        c = rrect(e * .955, 1.52, .60, .34, .17); G += [Shape(c, ln, -.004), Shape(inset(c, .014), M(mix(a, b, .5), PAINT), -.004)]
    G += [Shape(rrect(.96, 3.27, .36, .15, .06), RUBBER, .0), Shape(rrect(.96, 3.27, .32, .115, .045), M('#ffffff', SIGN), .004, uv=True)]
    nose.build(car, S['skin'], G, [Shape(nose.band(.91 + .09 * i, 1.0 + .09 * i, e), M(mix(b, a, (i + .5) / 7), PAINT)) for i in range(7) for e in (-1, 1)], grid=.12)
    for e in (-1, 1):
        for x, k, q in ((1.10, TAIL, .082), (.81, HEAD, .082)):
            P, N = nose.face(np.array([e * x]), np.array([1.52])); car.lathe(P[0], N[0], [(q + .05, .004), (q + .05, .022), (q + .02, .032), (q + .004, .018)], M('#dfe5e2', METAL) if k == HEAD else S['skin'], 22); lamp(car, nose.face, e * x, 1.52, q, k, -.014, None)
        wiper(car, nose.face, (e * .98, 3.14), (e * .84, 2.70), .50, .15)
    for t, y, h in ((S['name'][0], 1.76, .16), (S['name'][1], 1.565, .034), (S['name'][2], 1.37, .16)):
        f = on_front(nose.face, 0, y); car.text(t, h, lambda u, v, d=0: f(u, v, d + .002), M('#8a6a3a', PAINT))
    toplamp(car, F, 3.60, S['skin']); skirt(car, L, S); cables(car, L); return nose


def tint(a, b, line, name):
    return dict(name=name, a=a, b=b, line=line, skin=M(a, PAINT))


TOUR = {'haifeng': tint('#92ddd2', '#d2f2ea', '#6cc2b6', ('海', 'HAIFENG', '風')), 'shanlan': tint('#d4e264', '#eff1c4', '#b6c548', ('山', 'SHANLAN', '嵐'))}
row = lambda f, S, ks=('cab', 'mid', 'pan'): {k: (lambda lod, k=k: f(k, lod, S)) for k in ks}
MODELS = {'emu900': row(emu900, S900), 'emu900r': row(emu900, S900R), 'emu800': row(emu800, S800), 'emu800r': row(emu800, dict(S800, a=BLU, b=YEL)), 'emu700': row(emu700, S700), 'emu500': row(emu500, S500B), 'haifeng': row(tour, TOUR['haifeng']), 'shanlan': row(tour, TOUR['shanlan'])}
GRN = [{'fg': '#58f0b4'}, {'fg': '#6ff0dc', 'size': 34}, {'fg': '#58f0b4'}, {'fg': '#58f0b4'}]
SIGNS = {'emu900': GRN, 'emu900r': GRN}
