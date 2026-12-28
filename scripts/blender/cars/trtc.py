"""臺北捷運高運量五款（C301、C321、C341、C371、C381）。車身同一套，車頭、色帶與漆色各自照照片量。門窗位置由側面照片的透視反算（同一節車四扇門等距），正面照正視照片量。"""
from parts import *

BLUE = '#1f74d8'
INOX, INOX2 = M('#a5aaac', STEEL), M('#b3b8ba', STEEL)
SILVER = M('#c3c8ca', PAINT)       # 車頭的噴漆外框
BLACK = M('#1b1f22', GLOSS)
L, D = 11.54, 5.744
PROF = [(1.535, .90), (1.575, 1.55, .8), (1.575, 2.05, .8), (1.512, 3.2, .25), *arch(1.36, 3.345, 3.585, 10)]


def hc(kind, lod, S):
    car, prof = Car(lod), Profile(PROF)
    cab = kind == 'cab'
    r = L - .56 if cab else L
    dz = [8.42 - D * i for i in range(4)] if cab else [D * (1.5 - i) for i in range(4)]
    bays = [(a + b) / 2 for a, b in zip(dz, dz[1:])]
    win = [z + e * .78 for z in bays for e in (-1, 1)] + ([-10.62] if cab else [-10.52, 10.52])
    lo, hi, blue, base = 1.93, 2.90, M(S['blue'], PAINT), S.get('base', INOX)
    B0, B1 = S['side'][-1][0], S['side'][0][1]
    y0, y1, dw = 1.0, 3.06, 1.9
    cabdoor = (10.6, .64)

    def shapes(e):
        out = []
        # 色帶：每條是（下緣, 上緣），有 drop 的在車頭前往下折一段接到正面
        a, b = dz[0] + dw / 2 + .10, cabdoor[0] - cabdoor[1] / 2 - .10
        for (y, h), low in zip(S['side'], S['nose']):
            out.append(Shape([(-L, y), (a, y), (b, low[0]), (r, low[0]), (r, low[1]), (b, low[1]), (a, h), (-L, h)] if cab else rect(-L, y, L, h), blue))
        if car.fine:
            for z in [b + e2 * 1.62 for b in bays for e2 in (-1, 1)]:
                out.append(seam([(z, prof.y0 + .02), (z, B0)], base)); out.append(seam([(z, B1), (z, prof.eave - .03)], base))
            out.append(seam([(-L, 1.80), (dz[0] - 1, 1.80)], base, .008, .6)); out.append(seam([(-L, 1.03), (r, 1.03)], base, .008, .6))
        for z in win:
            out += window(z, (lo + hi) / 2, 1.32 if abs(z) < 10 else 1.18, hi - lo, .13, .032, .016, (INOX2, .035))
        for z in dz:
            out += doors(car, z, y0, y1, dw, base, (.52, 1.98, 2.88), .045, .016, None, [(*q, blue) for q in S['side']], None, False, .13, .03)
            if car.fine:
                for q in (-1, 1):
                    m = z + q * dw / 4; out.append(Shape(rect(m - .43, 2.955, m + .43, 3.045), M('#f0c81e', PAINT), .044))
                    out.append(Shape(rrect(z + q * .1, 1.14, .035, .1, .01), DARK, .05))
        if cab:
            z, w = cabdoor; out.append(Shape(rrect(z, 2.02, w, 2.02, .05), RUBBER, .02)); out.append(Shape(rrect(z, 2.02, w - .03, 1.99, .04), INOX2, .03, RUBBER)); out += [Shape(rect(z - w / 2 + .015, q[0], z + w / 2 - .015, q[1]), blue, .03) for q in S['nose']]
            out += [Shape(rrect(z + .01, 2.42, .40, .98, .05), RUBBER, .032), Shape(rrect(z + .01, 2.42, .34, .92, .03), CABPANE, .045, RUBBER)]
            out.append(Shape(rect(r - .012, prof.y0, r, prof.eave), S['frame'].dim(.5, True)))
        return out
    walls(car, prof, -L, r, shapes, base)
    # 車頂：整片細直肋，兩端各一對進風格柵與一圈白色壓條
    car.group = '車頂'
    top = M('#9fa5a8', RIBTOP)
    ends = [(-L, .16)] + ([] if cab else [(L - .16, .16)])
    sh = [Shape(rect(-prof.xe, z, prof.xe, z + w), M('#c9cdce', PAINT), -.012) for z, w in ends]
    vents = [-L + 1.35, -L + 1.95] + ([r - 1.55, r - 2.15] if cab else [L - 1.35, L - 1.95])
    for z in vents:
        for x in (.72,):
            for e in (-1, 1):
                sh.append(Shape(rrect(e * x, z, .56, .34, .02), M('#6e6a60', MATTE), -.02))
                if car.fine:
                    sh += [Shape(rect(e * x - .25 + .1 * k, z - .14, e * x - .25 + .1 * k + .07, z + .14), M('#2d2c29', MATTE), .01) for k in range(5)]
    for e in (-1, 1):
        sh.append(Shape(rect(e * prof.xe - (.07 if e > 0 else 0), -L, e * prof.xe + (.07 if e < 0 else 0), r), INOX2))
    roof(car, prof, -L, r, top, sh)
    if car.fine:  # 車頂邊的雨水條
        for e in (-1, 1):
            car.box(e * (prof.xe + .012), prof.eave - .012, (r - L) / 2, .03, .022, r + L, INOX2)

    car.group = '車底'
    chassis(car, prof, -L, r)
    for z in dz:  # 門檻：往外凸的長條
        for e in (-1, 1):
            car.box(e * 1.575, .985, z, .085, .19, 2.55, INOX2, .012); car.box(e * 1.59, 1.085, z, .06, .015, 2.4, M('#7d8385', METAL))
    boxes = [(0, 1.7, .52, .62, 'doors'), (-2.1, 1.5, .56, .6, 'vent'), (1.95, 1.3, .5, .58, 'doors', 1), (1.95, 1.5, .46, .5, 'tank', -1), (3.6, 1.1, .5, .6, 'fan'), (-3.7, 1.2, .5, .6, 'fins'), (-4.75, .55, .36, .5, 'plain')]
    under(car, boxes, 1.42, .84)
    nose = None
    if cab:
        nose = S['front'](car, prof, r, S)
    else:
        tail(car, prof, L, 1, INOX2, endwall())
        coupler(car, .72, L + .18, 'link')
        bellows(car, L, 1, .21, 1.02, 3.22, 1.5, r=.1)
        bars(car, prof, L, 1)
    tail(car, prof, -L, -1, INOX2, endwall()); bellows(car, -L, -1, .21, 1.02, 3.22, 1.5, r=.1); coupler(car, .72, -L - .18, 'link', -1); bars(car, prof, -L, -1)

    gw = lambda z: 1.32 if abs(z) < 10 else 1.18
    finish(car, prof, L=L, r=r, base=1.15, doors=dz, dw=dw, doorY=(1.15, 3.04), glass=[(z, gw(z)) for z in win], cy=(lo + hi) / 2, ch=hi - lo, round_=.13,
           doorGlass=[(z + q * dw / 4 - .26, z + q * dw / 4 + .26) for z in dz for q in (-1, 1)], doorGlassY=(1.98, 2.88), cabs=[(cabdoor[0] + .01, .40)] if cab else [], cabY=2.42, cabH=.98,
           front=r - .85 if cab else None, nose=nose, glassY=S['glassY'], gear=dict(z=[8.25 - (.29 if cab else 0), -8.25], R=.425, axle=2.3, rail=1.435))
    return car


def endwall():
    return [Shape(rrect(0, 2.12, 1.34, 2.16, .08), DARK, .06, RUBBER)] + [Shape(rrect(e * 1.08, 2.4, .5, .9, .05), PANE, .012, RUBBER) for e in (-1, 1)]


def bars(car, prof, z, d):
    """車端兩側防止人掉進車縫的膠條。"""
    if car.lod:
        return
    for e in (-1, 1):
        for y in (1.35, 1.85, 2.35, 2.85):
            car.box(e * 1.5, y, z + d * .10, .05, .34, .2, RUBBER, .02)


def flat_face(car, prof, r, S):
    """平臉三兄弟：外框、整片黑面罩含中央逃生門、終點顯示在左窗上方、藍帶裡方形燈座、下緣黑色防爬肋。"""
    car.group = '車頭'
    F = lambda x, y: L - .02 - .055 * np.maximum(0, y - 1.9) ** 1.25 - .05 * (x / 1.4) ** 2
    nose, blue, skinm = Blunt(prof, r, F, .11, .13), M(S['blue'], PAINT), S['frame']; (y0, y1), = S['nose']
    arc = lambda x: 3.43 - .135 * (x / 1.2) ** 2
    mask = [(-1.40, 1.83), (1.40, 1.83), (1.375, 2.9), (1.32, 3.13, .1)] + [(x, arc(x), 0) for x in np.linspace(1.2, -1.2, 13)] + [(-1.32, 3.13, .1), (-1.375, 2.9)]
    G = [Shape(rect(-1.6, y0, 1.6, y1), blue), Shape(rounded(mask, .05), BLACK, .008, RUBBER)]
    if car.fine:  # 中央逃生門的縫；下半銀白、上半跟面罩同色
        G += [seam([(-.52, 1.12), (-.52, 3.17), (.52, 3.17), (.52, 1.12), (-.52, 1.12)], M('#5b6063', PAINT), .014, .3), seam([(-.47, 1.16), (.47, 1.16)], skinm, .012, .5)]
    W = [(.665, 2.03), (1.285, 2.03), (1.262, 2.86), (.665, 2.88)]; f, rim = S.get('gum', (.028, RUBBER)); my = (y0 + y1) / 2
    for e in (-1, 1):
        w = rounded([(e * x, y) for x, y in W], .05); G += [Shape(w, rim, .004), Shape(inset(w, f), RUBBER, .010), Shape(inset(w, f + .012), CABPANE, .018, RUBBER)]
        G += [Shape(rrect(e * .95, my, .60, .255, .02), blue.dim(.86), .004), Shape(rrect(e * .955, my, .52, .19, .085), M('#22282c', GLOSS), .03, M('#0f1214', MATTE))]
    G += [Shape(rrect(-.945, 3.035, .62, .235, .03), S.get('sign', M('#5a6064', MATTE)), 0), Shape(rrect(-.945, 3.035, .575, .19, .012), M('#ffffff', SIGN), .006, uv=True)]
    G.append(Shape(rrect(0, 3.30, .16, .13, .012), M('#3a0d10', GLOSS), -.02, M('#2a2f32', MATTE)))
    nose.build(car, skinm, G, [Shape(nose.band(y0, y1, e), blue) for e in (-1, 1)], grid=.12)
    for e in (-1, 1):
        if S.get('bar'):  # 窗頂的方向燈條
            a = on_front(nose.face, e * .965, 2.815); car.decal(rect(-.25, -.02, .25, .02), lambda u, v, d, a=a: a(u, v, d - .012), M(S['bar'], GLOW))
        lamp(car, nose.face, e * 1.0, 3.225, .052, AMBER, .0, M('#c9b48a', METAL))
        lamp(car, nose.face, e * .855, my, .078, HEAD, .022); lamp(car, nose.face, e * 1.075, my, .064, TAIL, .022, M('#5a2323', GLOSS))
        wiper(car, nose.face, (e * .74 if e > 0 else -.86, 1.93), (1.06 if e > 0 else -.72, 2.42), .55, .1)
        if S.get('ear'):  # 車頭外框頂角包住車頂邊的方塊
            car.rbox(e * 1.43, 3.27, r - .10, .20, .20, .34, .05, skinm)
    if car.fine:
        for y in (1.28, 1.5, 1.72):
            car.box(-.535, y, float(nose.fz(-.535, y)) + .008, .035, .09, .02, ALU, .006)
        car.box(.0, 1.19, float(nose.fz(0, 1.19)) + .018, .1, .05, .04, STEELY, .01)
    buffer(car, r, F, .905); below(car, prof, r); cab_steps(car)
    coupler(car, .62, L + .02, 'tight'); rail_guard(car, L - .35, 1, .66, .15, .5)
    return nose


def buffer(car, r, F, y, n=3, w=1.47):
    """防爬器：幾道橫肋，左右包過轉角。"""
    car.group = '車頭'; ring = [(x, float(F(x, y + .1)) + .055 - .16 * max(0, abs(x) - w + .29) / .3) for x in np.linspace(-w, w, 9 if car.lod else 21)]
    for i in range(n):
        car.prism(ring + [(w, r + .1), (-w, r + .1)], lambda u, v, d: np.array((u, d, v)), y + .052 * i, y + .052 * i + .034, DARK, back=True)
    car.prism([(x, z - .04) for x, z in ring] + [(w - .02, r + .1), (.02 - w, r + .1)], lambda u, v, d: np.array((u, d, v)), y - .02, y + .165, M('#1a1d1f', MATTE), back=True)


def below(car, prof, r):
    """平臉車頭下方：電氣箱、喇叭、風缸、軟管。"""
    car.group = '車底'
    car.box(-.62, .68, L - .22, .32, .28, .26, M('#6f7678', MATTE), .015); car.box(-.62, .70, L - .085, .2, .1, .01, M('#d9d6b8', PAINT))
    car.lathe((.62, .66, L - .3), (0, 0, 1), [(.03, 0), (.035, .12), (.06, .2), (.085, .23), (.075, .235), (.02, .1)], M('#b59a4a', METAL), 18)
    for e in (-1, 1):
        car.lathe((e * 1.12, .60, L - 1.3), (0, 0, 1), [(0, 0), (.1, .02), (.13, .09), (.13, .92), (.1, 1.0), (0, 1.02)], M('#7a7f80', MATTE), 18)
        hose(car, (e * .28, .66, L - .1), (e * .5, .7, L - .35), .016, .12)


def cab_steps(car):
    """駕駛室門兩側的扶手與踏板。"""
    car.group = '車底'
    for e in (-1, 1):
        for z in (10.22, 10.98):
            handrail(car, (e * 1.57, 1.28, z), (e * 1.555, 2.35, z), (e, 0, 0), .05, .014)
        car.box(e * 1.45, .62, 10.6, .22, .03, .4, IRON, .008)
        for q in (-.19, .19):
            car.box(e * 1.45, .78, 10.6 + q, .03, .32, .03, IRON)


def round_face(car, prof, r, S):
    """C381：外弓的車頭，黑色車頂蓋往下包住三片窗之間，藍帶在逃生門上收成 V 字，下面兩片銀色氣壩。"""
    car.group = '車頭'
    F = lambda x, y: L + .02 - .075 * np.maximum(0, y - 1.7) ** 1.35 - .17 * (np.abs(x) / 1.45) ** 2.2
    nose, blue, W = Blunt(prof, r, F, .13, .16), M(S['blue'], PAINT), S['frame']; (a0, a1), (b0, b1) = S['nose']; top = M('#22262b', PAINT)
    # 黑色：車頂蓋＋三窗之間；外側的銀色柱子一直到窗頂
    cap = [(-1.56, 3.12), (-1.40, 3.10), (-1.36, 3.02), (-.74, 1.76), (.74, 1.76), (1.36, 3.02), (1.40, 3.10), (1.56, 3.12), (1.56, 3.62), (-1.56, 3.62)]
    G = [Shape(rect(-1.6, a0, 1.6, a1), blue), Shape(rect(-1.6, b0, 1.6, b1), blue), Shape(cap, top)]
    # 逃生門：藍帶在這裡彎成 V
    G.append(Shape(rect(-.62, 1.0, .62, 1.76), W))
    for e in (-1, 1):
        G.append(Shape([(e * x, y) for x, y in bez([(.62, a1), (.40, a1 - .03), (.16, 1.36), (0, 1.09)])[:-1] + bez([(0, 1.09), (.18, 1.22), (.40, a0 + .02), (.62, a0)])], blue))
        G.append(Shape([(e * x, y) for x, y in bez([(.62, b1), (.42, b1 - .03), (.25, 1.06), (.05, 1.035)])[:-1] + bez([(.05, 1.035), (.25, 1.045), (.42, b0 + .005), (.62, b0)])], blue))
    if car.fine:
        G += [seam([(-.565, .98), (-.565, 3.15), (.565, 3.15), (.565, .98), (-.565, .98)], M('#4b5054', PAINT), .016, .25), seam([(-.485, 1.03), (-.485, 3.06), (.485, 3.06), (.485, 1.03), (-.485, 1.03)], M('#4b5054', PAINT), .010, .35)]
    G += [Shape(rrect(0, 2.385, .86, 1.27, .09), RUBBER, .004), Shape(rrect(0, 2.385, .77, 1.18, .06), CABPANE, .016, RUBBER)]
    for e in (-1, 1):  # 側窗：外下角大圓弧
        w = [(e * x, y) for x, y in [(.70, 1.80), (1.05, 1.80), *bez([(1.05, 1.80), (1.30, 1.82), (1.43, 1.95), (1.45, 2.20)])[1:], (1.40, 3.03), (1.33, 3.09), (.74, 3.09), (.70, 3.05)]]
        G += [Shape(w, RUBBER, .003), Shape(inset(w, .035), CABPANE, .014, RUBBER)]
        h = [(e * x, y) for x, y in [(.68, 1.10), (.72, 1.075), (.95, 1.09), (1.22, 1.16), (1.35, 1.28), (1.37, 1.46), (1.33, 1.51), (.73, 1.51), (.68, 1.46)]]
        G += [Shape(h, W.dim(.55), .002), Shape(inset(h, .012), blue, .004), Shape(inset(h, .045), M('#2a4f86', GLOSS), .035, M('#1b2b40', GLOSS))]
    G += [Shape(rect(-1.345, 2.835, -.775, 3.045), M('#ffffff', SIGN), .010, uv=True), Shape(rrect(0, 3.27, .22, .16, .012), DARK, -.012), Shape(rrect(0, 3.27, .15, .12, .01), M('#8e1518', GLOSS), -.02)]
    nose.build(car, W, G, [Shape(nose.band(y0, y1, e), blue) for e in (-1, 1) for y0, y1 in S['nose']] + [Shape(rect(nose.at_y(3.12, -1), 0, nose.at_y(3.12, 1), 1), top)], grid=.12)
    for e in (-1, 1):
        lamp(car, nose.face, e * 1.03, 3.215, .055, AMBER, .0, DARK); lamp(car, nose.face, e * .885, 1.33, .092, HEAD, .02); lamp(car, nose.face, e * 1.175, 1.335, .072, TAIL, .02, M('#a03a34', GLOSS))
        wiper(car, nose.face, (e * 1.02 if e > 0 else -1.07, 1.71), (1.30 if e > 0 else -.80, 2.45), .6, .1)
        a = on_front(nose.face, e * 1.03, 2.74); car.decal(rect(-.27, -.014, .27, .014), lambda u, v, d, a=a: a(u, v, d - .008), M('#ff4a5a', GLOW))
        # 氣壩：兩片，中間留給連結器，靠內有一群散熱小孔
        P = [(e * .54, F(.54, .8) - .02), (e * 1.0, F(1.0, .8) - .03), (e * 1.42, F(1.42, .8) - .06), (e * 1.56, r + .02), (e * 1.56, 10.98)]
        apron(car, [(x, float(z)) for x, z in P], [.36 + .05 * max(0, abs(x) - 1.0) for x, _ in P], .80, W)
        if car.fine:
            for i in range(5):
                for j in range(3 if i % 2 else 2):
                    x = .86 + .05 * j + (0 if i % 2 else .025); car.disc((e * x, .68 - .045 * i, float(F(x, .8)) - .008), (e * .12, 0, 1), .012, DARK, 8)
            car.box(e * 1.16 if e < 0 else .84, 1.71, float(nose.fz(1.0, 1.71)) + .02, .07, .035, .05, DARK, .008)
    if car.fine:
        handrail(car, (-.60, 1.30, float(nose.fz(-.6, 1.3))), (-.60, 1.98, float(nose.fz(-.6, 1.98))), (0, 0, 1), .04, .012)
        car.box(0, 1.01, float(nose.fz(0, 1.01)) + .012, .9, .02, .03, STEELY, .004)
    buffer(car, r, F, .80, 3, 1.44); cab_steps(car); car.group = '車底'
    car.box(0, .55, L - .55, 1.0, .42, .1, M('#101214', MATTE)); coupler(car, .60, L + .06, 'tight'); rail_guard(car, L - .35, 1, .66, .14, .4)
    return nose


AMBER = M('#ffa51e', GLOW)
WHITE = M('#dfe1de', PAINT)
STYLE = {
    'c371': dict(front=flat_face, blue=BLUE, frame=SILVER, side=[(1.40, 1.73)], nose=[(1.24, 1.57)], bar='#ff2b20', glassY=(2.03, 2.88)),
    'c321': dict(front=flat_face, blue='#2f6fd0', frame=WHITE, side=[(1.40, 1.73)], nose=[(1.24, 1.57)], bar='#2f7dff', ear=True, sign=M('#2a2f33', MATTE), glassY=(2.03, 2.88)),
    'c341': dict(front=flat_face, blue='#3f86d8', frame=WHITE, base=M('#9b9a92', STEEL), side=[(1.40, 1.73)], nose=[(1.24, 1.57)], gum=(.05, RUBBER), ear=True, sign=M('#1f2326', MATTE), glassY=(2.03, 2.88)),
    'c301': dict(front=flat_face, blue='#2f6fd0', frame=WHITE, base=M('#96999a', STEEL), side=[(1.42, 1.68)], nose=[(1.26, 1.55)], ear=True, sign=M('#2a2f33', MATTE), glassY=(2.03, 2.88)),
    'c381': dict(front=round_face, blue='#2f78de', frame=M('#c9cdd1', PAINT), base=M('#8f9395', STEEL), side=[(1.30, 1.55), (1.16, 1.235)], nose=[(1.30, 1.55), (1.16, 1.235)], glassY=(1.82, 3.07)),
}
MODELS = {k: {kind: (lambda lod, kind=kind, S=S: hc(kind, lod, S)) for kind in ('cab', 'mid')} for k, S in STYLE.items()}
