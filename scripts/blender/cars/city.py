"""新自強 EMU3000：蛋形車頭，黑色面罩從車頂一路延伸到鼻端；中間車每側只有一扇門，開在靠車頭那端。"""
from commuter import *
from express import boxes

SNOW, MASK = M('#eceeed', PAINT), M('#1d2228', GLOSS)
SLATE, RUBY = M('#4a5056', ROOF), M('#d93440', PAINT)
AIR = M('#8f9495', PAINT)
W3, H3, TIP = 2.91, 3.60, 10.45
NOSE = 4.30


def city_prof():
    w = W3 / 2; return Profile([(w - .05, .97), (w - .005, 1.30, 1.), (w, 1.95, 2.), (w - .05, 2.80, 1.4), (w - .13, 3.22, .5), *arch(w - .36, 3.42, H3, 8)])


def flow(P, n=6):
    """通過每一點的平滑曲線。"""
    Q = np.array([P[0], *P, P[-1]], float); out = []
    for a, b, c, d in zip(Q, Q[1:], Q[2:], Q[3:]):
        out += [tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)) for t in np.arange(n) / n]
    return out + [tuple(Q[-1])]


def city_front(car, prof, r):
    """側面剪影照吊車拍的正側面照片量：每個高度離鼻尖多遠。"""
    car.group = '車頭'; tip = TIP; sz = lambda P: [(tip - s, y) for s, y in P]
    ys, s = zip((.30, .72), (.42, .40), (.60, .16), (.80, .04), (.95, .005), (1.05, 0), (1.25, .07), (1.50, .25), (1.70, .43), (2.00, .74), (2.23, 1.00), (2.64, 1.57), (2.96, 2.10), (3.19, 2.58), (3.42, 3.11), (3.55, 3.70), (3.595, 4.12), (H3, NOSE))
    n = Bullet(prof, r, list(ys), [NOSE - q for q in s], rx=[.85, .90, .94, .96, .96, .96, .96, .95, .94, .92, .90, .86, .82, .80, .85, 1, 1, 1], rz=[.42, .44, .46, .47, .48, .48, .48, .48, .48, .49, .50, .56, .66, .80, 1, 1, 1, 1], e=2.45, bow=.03, hw=[.62, .76, .89, .96, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    edge = flow([(4.5, 3.30), (3.9, 3.29), (3.3, 3.20), (2.75, 3.06), (2.15, 2.76), (1.72, 2.42), (1.36, 2.02), (1.02, 1.68), (.72, 1.47), (.40, 1.31), (.12, 1.225), (-.4, 1.20)]); sh = []
    for e in (-1, 1):
        sh.append(Shape(n.side(sz(edge + [(-.4, 4.), (4.5, 4.)]), e), MASK))
        sh.append(Shape(n.side(sz([(.45, .1), (.74, .38), (1.02, .53), (1.42, .70), (2.0, .85), (2.7, .94), (4.5, .955), (4.5, .1)]), e), M('#2a3036', PAINT)))
    # 裙板在轉向架前面斜斜收掉，後面補一片照車頭寬度走的隔板
    void = M('#24292e', MATTE); sh += [Shape(n.side(sz([(1.90, .1), (4.5, .1), (4.5, .965), (2.7, .945), (2.0, .86), (1.45, .715), (1.22, .62), (1.90, .30)]), e), void, hole=True) for e in (-1, 1)]
    car.group = '車底'; Y = np.linspace(.31, .95, 7); back = [(float(n.hw(y)) * .93, float(y), tip - 1.90 + min(1, (y - .30) / .32) * .68) for y in Y]
    for (a, b, c), (d, f, g) in zip(back, back[1:]):
        car.quad((-a, b, c), (a, b, c), (d, f, g), (-d, f, g), void, (0, .3, -1)); car.quad((-a, b, c + .01), (a, b, c + .01), (d, f, g + .01), (-d, f, g + .01), void, (0, -.3, 1))
    car.box(0, .965, (r + tip - 1.30) / 2, 2.2, .03, tip - 1.30 - r + .3, void); car.group = '車頭'
    # 側窗：黑色水滴形，玻璃在後半
    for e in (-1, 1):
        drop = rounded([(3.00, 3.03, .05), (2.90, 2.68, .3), (2.62, 2.44, .25), (2.20, 2.375, .5), (1.58, 2.37, .03), (2.10, 2.67, .8), (2.62, 2.92, .8)], .1); sh.append(Shape(n.side(sz(drop), e), MASK, .003)); sh.append(Shape(n.side(sz(rounded([(2.80, 2.90, .05), (2.78, 2.56, .10), (2.50, 2.46, .10), (1.98, 2.46, .03), (2.36, 2.75, .3)], .05)), e), CABPANE, .010, RUBBER))
        # 駕駛室門
        z0, z1, a, b = 3.04, 3.60, 1.17, 2.98; mid = (z0 + z1) / 2; box = lambda q, y0, y1, w, k=.03: n.side(sz(rrect(mid + q, (y0 + y1) / 2, w, y1 - y0, k)), e)
        sh += [Shape(box(0, a, b, z1 - z0), RUBBER, .008), Shape(box(0, a + .012, b - .012, z1 - z0 - .024), SNOW, .012, RUBBER), Shape(box(-.03, 2.16, 2.76, .30, .05), RUBBER, .016), Shape(box(-.03, 2.19, 2.73, .24, .04), CABPANE, .024, RUBBER)]
        if car.fine:
            sh += [Shape(box(q, 1.38, 2.52, .035, .012), SNOW, -.022, SNOW) for q in (-.36, .36)] + [Shape(box(.17, y, y + .12, .05, .01), M('#3a4046', METAL), .018) for y in (1.50, 1.92)]
            sh.append(seam(n.side(sz(flow([(1.44, 2.05), (1.66, 1.93), (1.80, 1.68), (1.84, 1.25), (1.80, .86)])), e, closed=False), SNOW, .007, .72))
    # 擋風玻璃、車頂燈窗、左右燈組
    glass = rounded([(-.75, 2.27, .10), (.75, 2.27, .10), (.90, 3.03, .09), (.45, 3.075, 1.5), (-.45, 3.075, 1.5), (-.90, 3.03, .09)], .1); sh += [Shape(n.front(inset(ccw(glass), -.03)), RUBBER, .002), Shape(n.front(glass), CABPANE, .012, RUBBER)]
    tray = rounded([(-.37, 3.17, .03), (.37, 3.17, .03), (.33, 3.375, .03), (-.33, 3.375, .03)], .03); sh.append(Shape(n.front(tray), DARK, hole=True))
    for e in (-1, 1):
        pod = rounded([(e * .62, 1.80, .06), (e * .97, 1.82, .09), (e * 1.17, 2.19, .06), (e * .83, 2.22, .06)], .06); sh += [Shape(n.front(pod), RUBBER, .003), Shape(n.front(inset(ccw(pod), .018)), M('#2b333c', GLOSS), .014, RUBBER)]
    hatch = rounded([(-.96, 1.49, .10), (-.5, 1.585, .8), (.5, 1.585, .8), (.96, 1.49, .10), (.98, 1.0, .6), (.86, .60, .35), (.50, .375, .2), (-.50, .375, .2), (-.86, .60, .35), (-.98, 1.0, .6)], .1, 7)
    if car.fine:
        sh += [seam(n.front(hatch + [hatch[0]], closed=False), RUBBER, .016, .5), seam(n.front([(0, .36), (0, 1.215)], closed=False), SNOW, .005, .62), seam(n.front([(0, 1.225), (0, 1.58)], closed=False), RUBBER, .006, .4)]
        sh.append(Shape(n.front(rrect(0, .44, .17, .09, .01)), DARK, .03, DARK))
    n.build(car, SNOW, sh)
    P = lambda x, y: n.face(np.array([float(x)]), np.array([float(y)]))[0][0]
    # 燈窗裡的凹盒
    tin = M('#7d8488', PAINT); a, b = P(0, 3.17)[2], P(0, 3.375)[2] - .01; car.quad((-.37, 3.165, a), (.37, 3.165, a), (.35, 3.165, b), (-.35, 3.165, b), tin, (0, 1, 0)); car.quad((-.36, 3.16, b), (.36, 3.16, b), (.34, 3.39, b), (-.34, 3.39, b), tin, (0, 0, 1))
    for e in (-1, 1):
        q = [(e * .36, 3.165, a), (e * .36, 3.165, b), (e * .34, 3.385, b)]; car.quad(q[0], q[1], q[2], q[2], tin, (-e, 0, 0)); car.lathe((e * .165, 3.272, b), (0, 0, 1), [(.098, 0), (.098, .05), (.088, .05)], METALLIC, 22); lampat(car, (e * .165, 3.272, b + .045), (0, 0, 1), .088, HEAD)
        lamp(car, n.face, e * .915, 2.075, .078, HEAD, -.004, METALLIC); lamp(car, n.face, e * .76, 1.915, .046, HEAD, -.004, METALLIC); lamp(car, n.face, e * .905, 1.905, .030, TAIL, -.004, None)
    wiper(car, n.face, (.05, 2.235), (.60, 2.60), .62, .10); car.text('ED3161', .085, lambda u, v, d: (lambda q: np.array((q[0], q[1], q[2])) + np.array((0, .5, .86)) * (d + .004))(P(-.55 + u, 2.985 + v)), M('#d8dcde', PAINT)) if car.fine else None
    car.group = '車底'; car.box(0, .34, tip - .95, 1.25, .10, .5, M('#24292e', MATTE), .02); car.box(0, .55, r + .55, 1.5, .4, 1.1, DARK); return n


def duct(car, z, y, l, w=1.86, h=.27):
    """車頂的冷氣箱：兩側內傾、兩端斜收的素面長箱，側面一段散熱格柵、頂上兩個風扇。"""
    car.group = '車頂'; a, b, c, d = w / 2, w / 2 - .17, l / 2, l / 2 - .42; q = lambda x, t, u: np.array((x, y + t, z + u))
    car.quad(q(-b, h, d), q(b, h, d), q(b, h, -d), q(-b, h, -d), AIR, (0, 1, 0)); car.foot(0, y, z, a, c, AIR)
    for e in (-1, 1):
        car.quad(q(e * a, 0, -c), q(e * a, 0, c), q(e * b, h, d), q(e * b, h, -d), AIR, (e * h, .17, 0)); car.quad(q(-a, 0, e * c), q(a, 0, e * c), q(b, h, e * d), q(-b, h, e * d), AIR, (0, .42, e * h))
        k = lambda t: e * (a - .17 * t + .004); g = l * .16; car.quad(q(k(.32), h * .32 + .002, g - .55), q(k(.32), h * .32 + .002, g + .55), q(k(.80), h * .80 + .002, g + .55), q(k(.80), h * .80 + .002, g - .55), M('#33383b', MATTE), (e * h, .17, 0))
        if car.fine:
            car.disc(q(0, h + .004, e * l * .17), (0, 1, 0), .30, M('#3b4144', MATTE), 22); car.lathe(q(0, h, e * l * .17), (0, 1, 0), [(.34, 0), (.34, .02), (.30, .02), (.30, .005)], AIR.dim(.85), 22)


def city(kind, lod):
    car = Car(lod); cab = kind == 'cab'; L = TIP if cab else 9.80; r = L - NOSE if cab else L; prof = city_prof(); p = 1.022
    if cab:
        doors, win, leds, tiny, red = [5.58, -7.13], [(3.62 - p * i, .81) for i in range(10)], (3.54, -5.51), (-9.48,), ((-5.2, -L),)
    else:
        n, q, w = dict(mid=(13, p, .81), pan=(13, p, .81), pan11=(11, p, .81), biz=(10, 1.34, 1.02))[kind]; doors, win = [6.45], [(-7.46 + q * i, w) for i in range(n)]; leds, tiny, red = (4.78, -7.38), (8.83,), ((L, L - 1.75), (-L + 4.8, -L))
    nose = city_front(car, prof, r) if cab else None

    def belts(e):
        return [Shape(rect(-L, 3.335, r, 4), SLATE), *[Shape(rect(b, 3.225, a, 3.335), RUBY) for a, b in red]]

    def over(e):
        out = [q for z in tiny for q in small(z, 2.54, .48, .41, .09)] + [q for z in leds for q in led(z, 3.035, .74, .13, 2 if z > 0 else 1)]
        if car.fine:
            ends = [-L + .10] + ([] if cab else [L - .10]); out += [Shape(rect(z - .035, 1.55, z + .035, 2.95), SNOW, -.022, SNOW) for z in ends]
            for z in doors:  # 門旁的緊急開關與檢修蓋
                s = 1 if z < 0 or cab else -1; out += [Shape(rrect(z - .95 * s, 1.36, .10, .13, .01), M('#c5242c', PAINT), .004), seam(rrect(z - 1.45 * s, 1.36, .42, .26, .02) + [(z - 1.45 * s - .19, 1.23)], SNOW, .006, .7), Shape(rect(z - .55, 3.075, z + .55, 3.095), SNOW, -.03, SNOW)]
        return out
    gear = dict(z=[6.88, -7.24] if cab else [7.05, -7.05], R=.43, axle=2.1, rail=1.067)
    shell(car, prof, L, r, SNOW, doors, .90, (1.17, 3.02), (.42, 2.32, 2.95), win, (2.06, 2.68), belts, over, d=.045, gum=(.022, .012), wr=.10, pr=.13, single=True, leaf=SNOW, roof=SLATE, floor=1.15, nose=nose, front=5.0 if cab else None, ends=(-1,) if cab else (-1, 1), gap=.28, link=.88, gear=gear, under_=boxes(gear['z'][1] + 1.95, gear['z'][0] - 1.95), glassY=(2.27, 3.05), seams=[])
    tops = {'cab': ((1.9, 3.2), (-5.2, 3.5)), 'mid': ((5.2, 3.5), (0, 3.2), (-5.4, 3.5)), 'biz': ((5.2, 3.5), (0, 3.2), (-5.4, 3.5))}.get(kind, ((1.6, 3.4), (-5.0, 3.4)))
    for z, l in tops:
        duct(car, z, prof.H - .10, l)
    if kind.startswith('pan'):
        panto(car, 6.4, prof.H - .02, up=1, arm=1, h=1.0); car.rbox(0, prof.H + .03, 8.6, 1.1, .16, .9, .03, AIR)
        if car.fine:
            for z in (4.35, 4.0, 3.65):
                car.lathe((-.35, prof.H - .05, z), (0, 1, 0), [(.05, 0), (.09, .04), (.05, .08), (.09, .12), (.05, .16), (.09, .20), (.04, .27)], M('#6d4a3a', GLOSS), 12)
    return car


MODELS = {'emu3000': {k: (lambda lod, k=k: city(k, lod)) for k in ('cab', 'mid', 'pan', 'pan11', 'biz')}}
TRAINS = {'emu3000': {'12': ['cab', 'mid', 'pan11', 'mid', 'mid', 'biz', 'pan11', 'mid', 'mid', 'pan', 'mid', 'cab']}}
