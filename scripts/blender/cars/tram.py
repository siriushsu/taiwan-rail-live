"""五節低地板電車：高雄輕軌兩款、淡海輕軌、安坑輕軌。"""
from parts import *

INK = M('#15191c', GLOSS)
PROF = lambda: Profile([(1.20, .245), (1.30, .42, .2), (1.325, .95, 1.), (1.325, 1.9, 1.), (1.265, 2.62, .5), (1.17, 2.90, .22), *arch(.98, 3.03, 3.13, 7)], eave=2.93)


def para(z0, z1, y0, y1, lean):
    """斜邊的色塊：lean 是上緣往前（+z）偏多少。"""
    return [(z0, y0), (z1, y0), (z1 + lean, y1), (z0 + lean, y1)]


def gap_end(car, prof, z, d, grey):
    tail(car, prof, z, d, INK, [])
    bellows(car, z, d, .18, .30, 2.92, 2.42, grey, folds=2, r=.22)


def tram(kind, lod, S):
    car = Car(lod); cab = kind == 'cab'; L = S['L'][kind]; r = L - S['nose'] if cab else L; prof = PROF(); body, dark = S['body'], S['dark']; doors = S['doors'][kind]; dw = 1.3; lo, hi = S['band']
    lead = doors[0] + dw / 2 + .04 if cab and S.get('short') else r  # 窗帶往前到哪裡
    ends = -L + .05, (lead if cab else L - .05); edges = sorted([ends[0], *[z + e * (dw / 2 + .03) for z in doors for e in (-1, 1)], ends[1]]); win = []
    for a, b in zip(edges[::2], edges[1::2]):  # 門與門之間的車窗，太長的分兩片
        if b - a > .42:
            n = max(1, round((b - a) / 1.75)); w = (b - a) / n; win += [(a + w * (i + .5), w - .09) for i in range(n)]
    paint = S['side'](kind, L, r, prof, car)

    def belts(e):
        return [Shape(rect(-L, .245, r, .31), M('#2a2e30', MATTE))] + paint(e) + [Shape(rect(-L, lo, lead if cab else L, hi), INK)]

    def over(e):
        if not car.fine:
            return []
        out = [seam([(z - .55, 2.60), (z + .55, 2.60), (z + .55, 2.86), (z - .55, 2.86), (z - .55, 2.60)], body, .006) for z in np.arange(-L + .9, r - .5, 1.6)] if S.get('hatch') else []
        return out + [seam([(z - w * .42, .36), (z + w * .42, .36), (z + w * .42, lo - .08), (z - w * .42, lo - .08), (z - w * .42, .36)], body, .006, .55) for z, w in win if w > .8]
    nose = S['front'](car, prof, r, L, S) if cab else None
    shell(car, prof, L, r, body, doors, dw, (.33, 2.44), (.545, .46, 2.36), win, (lo + .07, hi - .10), belts, over, leaf=S['leaf'], d=-.008, wr=.06, pr=.05, gum=(.012, .006), roof=S['roof'], floor=.355, nose=nose, glassY=(1.25, 2.75), front=r - .05 if cab else None, ends=(), gap=.18,
          gear=dict(z=[-.635] if cab else [0] if kind == 'pan' else [], R=.285, axle=1.74, rail=1.435), under_=[], sill=M('#b9a23a', PAINT) if S.get('sill') else None, turn=1 if kind == 'mid' else 0)
    for e in ((-1,) if cab else (-1, 1)):
        gap_end(car, prof, e * L, e, S['grey'])
    top(car, prof, kind, L, r, S)
    return car


def top(car, prof, kind, L, r, S):
    """車頂設備：電池／冷氣箱、集電弓、兩側的遮板。"""
    car.group = '車頂'; g, k, pale = M('#5b6163', MATTE), M('#3a3f42', MATTE), M('#c9cdcb', PAINT); a, b = -L + .35, (r - .15 if kind == 'cab' else L - .35)
    if S['gear'] == 'caf':
        for e in (-1, 1):  # 兩側長條散熱罩
            car.rbox(e * .74, 3.10, (a + b) / 2, .34, .30, b - a, .05, k)
            if car.fine:
                for z in np.arange(a + .1, b - .1, .16):
                    car.box(e * .915, 3.18, z, .012, .17, .05, g, 0)
        if kind != 'pan':
            car.rbox(0, 3.12, (a + b) / 2, 1.05, .28, (b - a) * .72, .04, g)
    else:
        n = 1 if kind == 'pan' else 2; w = (b - a) / n
        for i in range(n):
            z = a + w * (i + .5)
            if kind == 'pan':
                car.rbox(0, 3.10, z + 1.35, 1.5, .24, .9, .04, pale)
            else:
                ac(car, z - (.25 if kind == 'cab' and i else 0), 3.06, 1.62 if i else 1.45, S['tall'] * (1.15 if i else 1), w * (.62 if kind == 'cab' and i else .82), pale if (i + S.get('alt', 0)) % 2 else M('#a7acab', PAINT), .05, fans=2, grille='side')
        for e in (-1, 1):
            car.rod((e * .98, 3.14, a), (e * .98, 3.14, b), .018, M('#8f9596', METAL), 6)
    if kind == 'pan':
        panto(car, -.25, 3.10, h=S['up'], wide=1.55)


# ── 高雄輕軌（一期）：深綠圓弧框住駕駛室，往下接到車頭下緣 ──
def urbos_front(car, prof, r, L, S):
    car.group = '車頭'; W, G, D = S['body'], S['ring'], S['dark']; tip = r + 2.05; sz = lambda P: [(tip - s, y) for s, y in P]
    n = Bullet(prof, r, [.245, .40, .62, .95, 1.28, 1.80, 2.40, 2.85, 3.00, 3.08, 3.13], [1.86, 1.98, 2.05, 2.00, 1.87, 1.60, 1.24, .90, .70, .48, 0], rx=.62, rz=[.80, .82, .84, .84, .84, .86, .90, .95, 1, 1, 1], e=2.3, bow=.10, hw=[.93, .97, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    out = [(-.5, 3.12), (1.35, 3.12), *bez([(1.35, 3.12), (2.30, 3.02), (2.42, 2.35), (2.28, 1.75)], 9)[1:], *bez([(2.28, 1.75), (2.05, .95), (1.35, .42), (.5, .36)], 9)[1:], (-.5, .36)]
    inn = [(-.5, .72), *bez([(.42, .74), (1.15, .80), (1.72, 1.12), (1.95, 1.75)], 9), *bez([(1.95, 1.75), (2.10, 2.35), (1.95, 2.86), (1.30, 2.94)], 9)[1:], (-.5, 2.94)]
    sh = []
    for e in (-1, 1):
        sh.append(Shape(n.side(sz(out + inn), e), G))
        w = [(.82, 1.27), (1.62, 1.27), *bez([(1.62, 1.27), (1.86, 1.62), (2.00, 2.05), (1.93, 2.38)], 7)[1:], *bez([(1.93, 2.38), (1.86, 2.62), (1.72, 2.68), (1.60, 2.66)], 5)[1:], (1.40, 2.60)]
        sh += [Shape(n.side(sz(w), e), RUBBER, .003), Shape(n.side(sz(inset(w, .03)), e), CABPANE, .010, RUBBER)]
        if car.fine:
            sh.append(seam(n.side(sz([(1.52, 1.31), (1.55, 1.9), (1.68, 2.62)]), e, closed=False), RUBBER, .035, 1.))
            sh.append(seam(n.front([(e * .98, .30), (e * .99, .75), (e * 1.0, 1.22)], closed=False), W, .010, .5))
        for y in (1.10, .90):  # 臉頰上的兩顆橢圓燈
            q = n.side(sz([(.62 + .13 * math.cos(t), y + .052 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 17)[:-1]]), e); sh.append(Shape(q, M('#8f9698', METAL), .012, RUBBER))
    glass = rounded([(-.97, 1.27), (.97, 1.27), (.90, 2.88), (-.90, 2.88)], .10); sh += [Shape(n.front(glass), RUBBER, .003), Shape(n.front(inset(glass, .035)), CABPANE, .008, RUBBER), Shape(n.front(rect(-.36, 2.60, .36, 2.75)), M('#ffffff', SIGN), .010, uv=True)]
    if car.fine:
        sh.append(seam(n.front([(-.98, .74), (.98, .74)], closed=False), W, .012, .4))
    n.build(car, W, sh)
    for e in (-1, 1):
        lamp(car, n.face, e * .80, 1.11, .066, HEAD, -.003, RUBBER); lamp(car, n.face, e * .80, .92, .066, TAIL, -.003, RUBBER); lamp(car, n.face, e * .74, .53, .035, M('#e89a2a', GLOW), .0, DARK)
        car.rbox(e * 1.30, 2.70, r + .02, .16, .20, .16, .06, W); car.disc((e * 1.30, 2.70, r + .11), (e * .4, 0, 1), .045, INK, 12)
    lamp(car, n.face, 0, 3.02, .07, HEAD, .0); wiper(car, n.face, (-.15, 1.22), (-.62, 1.72), .85, .55); car.group = '車底'
    car.rbox(0, .10, tip - .62, 1.9, .15, .5, .05, M('#2b2f31', MATTE))
    return n


def slashes(tops, lows, body, dark, lo, hi):
    """側面：上緣與裙板的斜切色塊。清單是下緣的 (起, 迄)，以車體長的比例表示。"""
    def f(kind, L, r, prof, car):
        T, B = tops[kind], lows[kind]; q = lambda a: -L + a * (r + L)

        def g(e):
            return [Shape(para(q(a), q(b), hi, 2.93, k), dark) for a, b, k in T] + [Shape(para(q(a), q(b), .31, lo, k), dark) for a, b, k in B]
        return g
    return f


# ── 高雄輕軌（二期）：黑面罩、細綠框、方正的車頭 ──
def citadis_front(car, prof, r, L, S):
    car.group = '車頭'; W, G, D = S['body'], S['ring'], S['dark']; tip = r + 1.95; sz = lambda P: [(tip - s, y) for s, y in P]
    n = Bullet(prof, r, [.245, .42, .75, 1.12, 1.70, 2.30, 2.70, 2.92, 3.04, 3.10, 3.13], [1.72, 1.88, 1.95, 1.90, 1.75, 1.55, 1.38, 1.20, .92, .55, 0], rx=.40, rz=[.62, .62, .62, .62, .64, .68, .74, .82, 1, 1, 1], e=2.5, bow=.07, hw=[.94, .98, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    mask = rounded([(-.74, .40, .2), (.74, .40, .2), (.93, 1.15, .6), (1.05, 2.1, .8), (1.03, 2.72, .5), (.86, 3.06, .22), (-.86, 3.06, .22), (-1.03, 2.72, .5), (-1.05, 2.1, .8), (-.93, 1.15, .6)], .2); ring = inset(mask, -.055)
    sh = []
    for e in (-1, 1):
        w = [(.50, 1.05), (1.98, 1.05), (1.98, 2.56), (.84, 2.56)]; sh += [Shape(n.side(sz(w), e), INK), Shape(n.side(sz([(.72, 1.13), (1.52, 1.13), (1.52, 2.46), (1.02, 2.46)]), e), CABPANE, .008, RUBBER)]
        sh.append(Shape(n.side(sz([(1.35, .24), (1.98, .24), (1.98, .95)]), e), D))
    low = [(x, y) for x, y in ring if y < .62]; sh += [Shape(n.front(ring), G), Shape(n.front(rounded([(-.80, .33), (.80, .33), (.87, .66), (-.87, .66)], .12)), G), Shape(n.front(mask), INK)]
    glass = rounded([(-.88, 1.17), (.88, 1.17), (.98, 2.1), (.94, 2.62), (-.94, 2.62), (-.98, 2.1)], .10); sh += [Shape(n.front(glass), CABPANE, .008, RUBBER), Shape(n.front(rect(-.52, 2.40, .52, 2.58)), M('#ffffff', SIGN), .010, uv=True)]
    for e in (-1, 1):
        p = rounded([(e * .52, .74), (e * .74, .72), (e * .84, 1.08), (e * .56, 1.08)], .07); sh.append(Shape(n.front(p), M('#d9dcda', PAINT), -.006))
    if car.fine:
        sh += [seam(n.front([(-.84, 1.13), (.84, 1.13)], closed=False), RUBBER, .02, .3), seam(n.front([(-.74, .56), (.74, .56)], closed=False), INK, .012, 1.6)]
    n.build(car, W, sh)
    for e in (-1, 1):
        lamp(car, n.face, e * .69, .985, .062, HEAD, -.008, RUBBER); lamp(car, n.face, e * .665, .83, .062, TAIL, -.008, RUBBER); car.rbox(e * 1.335, 2.16, r + .10, .05, .30, .10, .02, INK); car.disc((e * 1.363, 2.22, r + .10), (e, 0, 0), .03, M('#3d4448', GLOSS), 12)
    lamp(car, n.face, 0, 2.84, .055, HEAD, .0); wiper(car, n.face, (.12, 1.15), (.45, 1.75), .95, -.5); return n


# ── 淡海、安坑輕軌：車身色從車頂斜斜往下包到車頭 ──
def tr_front(car, prof, r, L, S):
    car.group = '車頭'; W = S['body']; tip = r + 2.05; sz = lambda P: [(tip - s, y) for s, y in P]
    n = Bullet(prof, r, [.245, .40, .62, .95, 1.40, 2.00, 2.60, 2.85, 3.00, 3.08, 3.13], [1.90, 2.00, 2.05, 1.98, 1.77, 1.42, 1.02, .82, .60, .38, 0], rx=.66, rz=[.82, .84, .86, .86, .88, .92, 1, 1, 1, 1, 1], e=2.25, bow=.10, hw=[.92, .97, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    sh = []; X = np.linspace(-1, 1, 17)
    for e in (-1, 1):
        w = [(.98, 1.05), (2.08, 1.05), (2.08, 2.66), *bez([(2.02, 2.66), (1.90, 2.68), (1.80, 2.60), (1.72, 2.44)], 5)]; sh += [Shape(n.side(sz(w), e), INK), Shape(n.side(sz([(1.12, 1.14), (1.96, 1.14), (1.96, 2.45), (1.80, 2.45)]), e), CABPANE, .008, RUBBER)]
        sh.append(Shape(n.side(sz([(1.28, .84), (1.44, .84), (1.44, .885), (1.28, .885)]), e), M('#ffa030', GLOW), .0))
    hem = lambda x: .72 + .30 * abs(x) ** 2.2; side = [(1.08, 1.35), (1.10, 1.62), (1.09, 1.95), (1.05, 2.32), (.99, 2.66, .12)]; full = lambda k, h, S, top: rounded([(x * k, h(x), 0) for x in X] + [(a, b, *c) if c else (a, b, 0) for a, b, *c in S[:-1]] + [(S[-1][0], top, .12), (-S[-1][0], top, .12)] + [(-a, b, 0) for a, b, *_ in S[:-1][::-1]], .1); mask = full(1.03, hem, side, 2.70); sh += [Shape(n.front(inset(mask, -.018)), RUBBER, .0), Shape(n.front(mask), INK, .004)]
    glass = full(.98, lambda x: 1.10 + .17 * abs(x) ** 2.2, [(1.03, 1.50), (1.04, 1.95), (1.0, 2.32), (.94, 2.62)], 2.65); sh += [Shape(n.front(glass), CABPANE, .008, RUBBER), Shape(n.front(rect(-.50, 2.44, .50, 2.60)), M('#ffffff', SIGN), .010, uv=True)]
    if car.fine:
        sh += [seam(n.front([(e * .99, .30), (e * 1.0, .60), (e * 1.02, .98)], closed=False), W, .010, .45) for e in (-1, 1)]
        sh += [seam(n.side(sz([(1.40, .34), (1.62, .34), (1.62, .66), (1.52, .74), (1.40, .74), (1.40, .34)]), e, closed=False), W, .006, .5) for e in (-1, 1)]
    for e in (-1, 1):  # 弦月形的燈組
        q = [(e * (.42 + .56 * t), hem(.42 + .56 * t) + .05) for t in np.linspace(0, 1, 8)] + [(e * (.42 + .53 * t), hem(.42 + .53 * t) + .07 + .20 * math.sin(math.pi * (.25 + .62 * t))) for t in np.linspace(1, 0, 8)]; sh.append(Shape(n.front(q), M('#20262b', GLOSS), .010, RUBBER))
        if car.fine:
            for i in range(6):
                t = .42 + .085 * i; q = hem(t) + .085; sh.append(Shape(n.front(rrect(e * t, q, .05, .022, .008)), M('#dfe8ee', GLOW), -.002))
    n.build(car, W, sh)
    for e in (-1, 1):
        lamp(car, n.face, e * .60, .965, .060, HEAD, .004, M('#4a5258', METAL)); lamp(car, n.face, e * .80, 1.035, .050, TAIL, .004, M('#4a5258', METAL)); lamp(car, n.face, e * .74, .56, .045, HEAD, .0, None); lamp(car, n.face, e * .74, .33, .032, M('#a02323', GLOSS), .0, None)
        car.rbox(e * 1.30, 2.55, r - .02, .12, .12, .22, .05, INK); car.disc((e * 1.30, 2.55, r + .10), (e * .3, 0, 1), .04, M('#2f363b', GLOSS), 12)
    lamp(car, n.face, 0, 2.90, .042, HEAD, .0); wiper(car, n.face, (-.10, 1.02), (.40, 1.62), 1.0, -.62); return n


def waves(accent, pale, deep):
    """裙板的水波與水珠。"""
    def f(kind, L, r, prof, car):
        cab = kind == 'cab'; sh = [] if cab else [Shape(rect(-L, .31, L, 1.05), pale)]
        if car.fine:
            for i in range(5):
                y = .40 + .13 * i; z = np.linspace(-L + .05, (r - 1.4 if cab else L - .05), 40); h = lambda q, i=i: .035 * np.sin(q * (1.9 + .15 * i) + i * 1.3); a = [(float(q), float(y + h(q))) for q in z]; t = .018 + .008 * i; mask = (lambda k: True) if cab else (lambda k: k < 24 - 3 * i or k > 34 - i)
                run = [k for k in range(len(a)) if mask(k)]
                for seg in np.split(np.array(run), np.where(np.diff(run) > 1)[0] + 1):
                    if len(seg) > 2:
                        m = len(seg); sh.append(Shape([a[k] for k in seg] + [(a[k][0], a[k][1] + t * math.sin(math.pi * j / (m - 1))) for j, k in reversed(list(enumerate(seg)))][1:-1], pale if cab else accent))
        else:
            sh += [Shape(rect(-L, .55, (r - 1.4 if cab else L), .60), pale if cab else accent), Shape(rect(-L, .82, (r - 1.4 if cab else L), .88), pale if cab else accent)]
        up = [] if cab else [Shape(rect(-L, 2.70, L, 2.93), pale)]
        if cab and car.fine:
            for i in range(26):
                for j in range(2):
                    z = r - .55 - .17 * i - .08 * j; k = .030 + .022 * (i / 26); up.append(Shape([(z + k * 1.7 * math.cos(t), 2.775 + .085 * j + k * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 9)[:-1]], pale)) if z > -L + .2 else None
        return lambda e: sh + up
    return f


def plain(low, up):
    return lambda kind, L, r, prof, car: (lambda e: [] if kind == 'cab' else [Shape(rect(-L, .31, L, 1.05), low), Shape(rect(-L, 2.70, L, 2.93), up)])


WH, DG, GR = M('#e9ebe3', PAINT), M('#4a6059', PAINT), M('#17784a', PAINT)
SKY, CH = M('#5fc3dc', PAINT), M('#c8ba7c', PAINT)
STYLE = {
    'urbos': dict(L=dict(cab=3.885, mid=3.145, pan=2.12), nose=2.05, doors=dict(cab=[.735], mid=[-1.595], pan=[]), band=(1.10, 2.52), body=WH, dark=DG, ring=GR, leaf=M('#1b2b2a', GLOSS), roof=M('#d6d9d3', PAINT), grey=M('#26292b', CLOTH), front=urbos_front, gear='caf', up=.28,
                  short=True, side=slashes(dict(cab=[(.10, .24, .35)], mid=[(.0, .80, .30)], pan=[(.30, .55, .35), (.86, 1., .2)]), dict(cab=[(.905, .985, -.33), (.30, .52, .30), (.0, .10, .2)], mid=[(.34, .56, .28), (.82, 1., .1)], pan=[(.0, .12, .25), (.80, 1., .2)]), WH, DG, 1.10, 2.52), hatch=False),
    'citadis': dict(L=dict(cab=3.775, mid=3.075, pan=2.12), nose=1.95, doors=dict(cab=[1.14], mid=[-.21], pan=[]), band=(1.05, 2.56), body=WH, dark=M('#1f5a48', PAINT), ring=M('#1f9a63', PAINT), leaf=M('#16302c', GLOSS), roof=M('#dfe2dc', PAINT), grey=M('#7b8184', CLOTH), front=citadis_front, gear='alstom', tall=.24, up=.30,
                    side=slashes(dict(cab=[(.20, .36, .30)], mid=[(.06, .94, .30)], pan=[(.12, .34, .30)]), dict(cab=[(.42, .56, .25), (.0, .08, .2)], mid=[(.26, .44, .25), (.86, 1., .15)], pan=[(.80, 1., .25)]), WH, M('#1f5a48', PAINT), 1.05, 2.56)),
    'danhai': dict(L=dict(cab=3.945, mid=3.16, pan=2.115), nose=2.05, doors=dict(cab=[1.185], mid=[-1.586], pan=[]), band=(1.05, 2.70), body=SKY, dark=SKY, leaf=INK, roof=M('#dfe4e4', PAINT), grey=M('#8a8f92', CLOTH), front=tr_front, gear='tr', tall=.17, up=1.05, side=waves(SKY, M('#e9f1f2', PAINT), SKY), sill=True),
}
STYLE['ankeng'] = {**STYLE['danhai'], 'body': CH, 'dark': CH, 'side': plain(CH, CH), 'roof': M('#d9d9d2', PAINT), 'alt': 1}
MODELS = {n: {k: (lambda lod, k=k, S=S: tram(k, lod, S)) for k in ('cab', 'mid', 'pan')} for n, S in STYLE.items()}
