"""機車頭牽引的列車：E200 加莒光號客車、鳴日號、藍皮解憂號。"""
from diesel import *

CREAM, ORAN = M('#f2dcb4', PAINT), M('#ee5a22', PAINT)
COAL, SOOTY = M('#212427', PAINT), M('#4a4f52', PAINT)
ZEB, BLK = M('#f0b81c', PAINT), M('#17191b', PAINT)
GOLD = M('#c9a24a', METAL)
PIPE = M('#3a3f42', METAL)


# ════════ 電力機車 ════════
def e_prof():
    w = 1.486; return Profile([(w - .02, 1.04), (w, 1.12), (w, 3.30, .26), (w - .26, 3.55, .5), (0, 3.80)])


def e_front(car, prof, r, L, S):
    """上半往後斜、下半垂直的平頭；兩片前窗、車頂雙燈座、下方一整片斜紋排障板。"""
    car.group = '車頭'; F = lambda x, y: L - .02 - .40 * np.clip((y - 2.60) / 1.1, 0, 1.2) ** 1.12 - .05 * (np.abs(x) / 1.45) ** 2.4; nose = Blunt(prof, r, F, .13, .14); G, T = S['face'](nose, car)
    for e in (-1, 1):
        w = rounded([(e * x, y) for x, y in ((.095, 2.83), (1.24, 2.80), (1.20, 3.36), (.095, 3.42))], .10); G += [Shape(w, RUBBER, .004), Shape(inset(ccw(w), .035), CABPANE, .016, RUBBER)]
        if car.fine:
            G += [seam([(e * 1.36, 1.36), (0, 1.36)], S['low'], .010, .7)]
    nose.build(car, S['low'], G, T, grid=.12); at = lambda x, y, d: np.array((x, y, float(F(x, y)) + d))
    for e in (-1, 1):
        lamp(car, nose.face, e * .72, 3.56, .055, TAIL, -.02, M('#3b3f41', METAL)); car.rbox(e * .66, 2.47, float(F(.66, 2.47)) + .008, .44, .20, .03, .05, M('#c9cbc8', METAL)); car.rbox(e * .66, 2.47, float(F(.66, 2.47)) + .016, .415, .175, .03, .04, M('#15181a', GLOSS))
        car.text(S['no'], .115, lambda u, v, d, e=e: np.array((e * .66 + u, 2.47 + v, float(F(.66, 2.47)) + .036 + d)), M('#e9eae6', PAINT))
        for x, tip in ((.26, (.52, 3.05)), (.98, (.72, 3.08))):
            wiper(car, nose.face, (e * x, 3.50), (e * tip[0], tip[1]), .46, .5 * e)
        if car.fine:
            handrail(car, at(e * .84, 2.70, 0), at(e * 1.02, 2.70, 0), (0, 0, 1), .035, .008, ALU)  # 窗下小把手
            car.lathe(at(e * 1.12, 1.21, 0), (0, 0, 1), [(.055, 0), (.055, .015), (.035, .02), (.035, .004)], S['low'], 14); car.disc(at(e * 1.12, 1.21, .006), (0, 0, 1), .034, M('#3a1512', MATTE), 12)
            car.box(e * 1.10, 1.47, L + .03, .03, .20, .05, S['low'], .006)
    if car.fine:  # 下緣整排扶手，中間一段往下垂
        for y in (1.42, 1.27):
            for e in (-1, 1):
                handrail(car, at(e * 1.26, y, 0), at(e * .42, y, 0), (0, 0, 1), .06, .012, S['low'])
        car.tube([at(-.42, 1.42, .06), at(-.24, 1.32, .08), at(0, 1.29, .09), at(.24, 1.32, .08), at(.42, 1.42, .06)], .012, PIPE, 6)
    toplamp(car, F, 3.66, S['box']); S.get('more', lambda *a: 0)(car, F, at)
    car.group = '車頂'; car.rbox(0, 3.89, L - 1.22, 1.15, .20, .60, .03, S['top'])
    for e in (-1, 1):  # 喇叭
        car.lathe((e * .20, 3.93, L - .95), (0, 0, 1), [(0, -.06), (.03, -.06), (.035, .06), (.055, .13), (.095, .18), (.085, .18), (.03, .08), (0, .08)], S.get('horn', M('#b7a07a', METAL)), 16)
        car.rod((e * .80, 3.60, L - 1.15), (e * .80, 3.92, L - 1.15), .02, IRON, 6); car.lathe((e * .80, 3.92, L - 1.15), (0, 1, 0), [(0, 0), (.06, 0), (.06, .06), (0, .08)], IRON, 10)
    pilot(car, L, S); return nose


def cut_left(poly, x):
    """只留 u 大於 x 的部分。"""
    out = []
    for (a, b), (c, d) in zip(poly, poly[1:] + poly[:1]):
        if a >= x:
            out.append((a, b))
        if (a - x) * (c - x) < 0:
            out.append((x, b + (d - b) * (x - a) / (c - a)))
    return out


def pilot(car, L, S, top=1.05, half=1.36):
    """整片的排障板：斜紋往中央下方收，中間凹一塊給連結器，最下面是深色的刮板。"""
    car.group = '車底'; z = L - .10; blk = S.get('skirt', BLK); out = [(-half, top), (-half, .58), (-half + .20, .24), (half - .20, .24), (half, .58), (half, top)]; stripes = []
    if S.get('zebra'):
        for e in (-1, 1):
            for i in range(5):
                a = -.42 + i * .40; q = cut_left([(a, .20), (a + .20, .20), (a + .20 + .85, 1.40), (a + .85, 1.40)], .02); stripes.append(Shape([(e * u, v) for u, v in q], S['zebra']))
    face = lambda u, v: (np.stack([u, v, 0 * u + z], 1), np.stack([0 * u, 0 * u, 0 * u + 1.], 1))
    skin(car, face, out, stripes + [Shape(rect(-.30, .60, .30, top - .02), DARK, .16, DARK)], blk); car.prism(out, lambda u, v, d: np.array((u, v, z + d)), -.05, -.004, blk, back=True); car.box(0, .72, z - .30, 1.9, .5, .3, M('#141618', MATTE))
    car.box(0, .23, z + .09, 2 * half - .5, .17, .16, M('#3f4447', PAINT), .02); coupler(car, .86, L + .10, 'knuckle')
    if car.fine:
        for e in (-1, 1):
            for i in range(4 if e < 0 else 3):
                x = e * (.66 + .13 * i); car.rbox(x, .98, z + .05, .08, .10, .10, .02, M('#8c2a22' if e < 0 else '#6b6f70', PAINT)); hose(car, (x, .93, z + .09), (e * (.50 + .10 * i), .50, z + .06), .018, .20, M('#d8b62e', RUBBER.m) if e < 0 and S.get('yellow', True) else RUBBER)


def e_loco(lod, S):
    car = Car(lod); L = 8.265; prof = e_prof(); r = L - .72; w = prof.W / 2; nose = e_front(car, prof, r, L, S); around(car, lambda: e_front(car, prof, r, L, S)); win, door = L - 1.56, L - 2.72

    def over(e):
        out = []
        for s in (-1, 1):
            out += small(s * win, 3.02, 1.16, .56, .07, (S['trim'], .016)); out += [Shape(rect(s * win - .014, 2.74, s * win + .014, 3.30), RUBBER, .010)] if car.fine else []
            out += crew_door(s * door, 1.10, 3.32, .62, S['door'], (.30, 2.70, 3.22), S.get('dbands', ()) if s > 0 or 'dback' not in S else S['dback'])
            if car.fine:  # 門兩側的凹槽
                out += [Shape(rect(s * door + q - .035, 1.10, s * door + q + .035, 3.28), S['door'].dim(.55), .035) for q in (-.42, .42)]
        if car.fine:  # 車身中央的接縫，顏色跟著上下兩色走
            for z in (-4.15, 0, 4.15):
                out += [seam([(z, a), (z, b)], m, .010, .62) for a, b, m in S['split'](z)]
        return out
    shell(car, prof, L, r, S['low'], (), .62, (1.10, 3.32), None, (), (2.74, 3.30), S['side'], over, roof=S['roof'], floor=1.32, nose=nose, ends=(), rear=-r, seams=(), front=L - 3.2, back=-r + .1, cabs=[(win, 1.10), (-win, 1.10)], cabY=3.02, cabH=.52, empty=True, loco=True, crews=True, gear=dict(z=[5.12, -5.12], R=.419, axle=3.4, rail=1.067, three=True), under_=[(0, 3.3, .62, .50, 'vent'), (1.95, .62, .46, .4, 'fan'), (-1.95, .62, .46, .4, 'plain')], glassY=(2.83, 3.38))
    car.info.update(doors=[-door, door], doorGlass=[[round(s * door - .125, 4), round(s * door + .125, 4)] for s in (-1, 1)], doorGlassY=[2.725, 3.195])
    if car.fine:
        car.group = '車殼'
        for e in (-1, 1):
            for s in (-1, 1):
                for q in (-.42, .42):
                    handrail(car, (e * (w - .03), 1.25, s * door + q), (e * (w - .03), 3.05, s * door + q), (e, 0, 0), .035, .012, S['door'])
    car.group = '車底'
    for e in (-1, 1):  # 門下的踏階與轉向架之間的縱梁
        for s in (-1, 1):
            for y in (.40, .64, .88):
                car.box(e * (w - .16), y, s * door, .22, .035, .50, IRON)
            for q in (-.26, .26):
                car.box(e * (w - .16), .72, s * door + q, .20, .68, .03, IRON)
    top_gear(car, prof.H, S); return car


def top_gear(car, H, S):
    """車頂：前弓升起、後弓收著，中間是散熱罩、電阻箱與高壓母線。"""
    car.group = '車頂'; t = S['top']; hump(car, -1.75, H - .07, t, 1.9, .36, 2.9); car.rbox(0, H + .06, 1.55, 1.5, .24, 1.5, .04, t); car.rbox(0, H + .02, 6.1, 1.3, .14, .9, .03, t); car.rbox(0, H + .02, -6.3, 1.3, .14, .9, .03, t)
    if car.fine:
        por = M('#8a5236', GLOSS)
        for x, zs in ((-.62, (.3, 1.0, 2.6, 3.0)), (.62, (.3, 2.6))):
            for z in zs:
                car.lathe((x, H - .06, z), (0, 1, 0), [(.05, 0), (.08, .04), (.05, .07), (.08, .11), (.05, .14), (.08, .18), (.04, .24)], por, 12)
        car.tube([(-.62, H + .19, .3), (-.62, H + .19, 3.0), (-.3, H + .20, 3.5)], .014, M('#b98a5a', METAL), 6); car.tube([(.62, H + .19, .3), (.62, H + .19, 2.6), (.3, H + .20, 3.5)], .014, M('#b98a5a', METAL), 6)
        for e in (-1, 1):  # 車頂走道與低護欄
            car.box(e * .98, H - .10, 0, .26, .03, 9.6, t.dim(.8))
    panto(car, 4.35, H - .02, up=1, arm=-1, h=.98); panto(car, -4.55, H - .02, up=1, arm=1, h=.20)


def cream_face(nose, car):
    """米白上半、橘色下半，一道米白 V 字。"""
    top = [(1.62, 2.50)] + bez([(1.36, 2.50), (.98, 2.44), (.60, 2.16), (0, 1.66)], 14); low = [(1.62, 2.40)] + bez([(1.36, 2.40), (1.02, 2.32), (.60, 1.98), (0, 1.47)], 14); half = top + low[::-1]
    G = [Shape(rect(-1.7, 2.62, 1.7, 4), CREAM), Shape(half, CREAM), Shape(mirror(half), CREAM)]
    return G, [Shape(rect(nose.at_y(2.62, -1), 0, nose.at_y(2.62, 1), 1), CREAM)] + [Shape(nose.band(2.40, 2.50, e), CREAM) for e in (-1, 1)]


def cream_side(e):
    return [Shape(rect(-9, 2.62, 9, 4), CREAM), Shape(rect(-9, 2.40, 9, 2.50), CREAM)]


def coal_face(nose, car):
    """全黑，中央一條橘色直帶。"""
    return [Shape(rect(-.36, .9, .36, 4), ORAN)], [Shape(rect(nose.S[-1] / 2 - .36, 0, nose.S[-1] / 2 + .36, 1), ORAN)]


def coal_side(e):
    """後半截橘色，前緣斜切，上緣一道細線。"""
    a = [(-9, .9), (-.95, .9), (-1.35, 1.35), (-2.05, 1.88), (-2.75, 2.12), (-9, 2.12)]; b = [(-9, 2.20), (-2.80, 2.20), (-2.02, 1.95), (-1.26, 1.40), (-.86, .9), (-.79, .9), (-1.19, 1.44), (-1.98, 2.02), (-2.78, 2.27), (-9, 2.27)]
    return [Shape(a, ORAN), Shape(b, ORAN)]


def medal(car, F, at):
    if car.info.get('medal'):
        return
    car.info['medal'] = 1; o = at(.76, 1.98, 0); car.lathe(o, (0, 0, 1), [(.17, 0), (.17, .02), (.155, .03), (.115, .03), (.105, .02), (0, .022)], GOLD, 30)


# ════════ 客車 ════════
def coach_prof(W=2.9, H=3.76):
    w = W / 2; return Profile([(w - .03, .99), (w, 1.14, 1.), (w, 2.86, 2.), (w - .05, 3.14, 1.), (w - .20, 3.42, .5), *arch(w - .44, H - .19, H, 8)])


def coach(kind, lod, S):
    """客車：兩端各一個低踏階車門。end 是最後一節，尾燈在 +z 那端，執行端會把它轉過去。"""
    car = Car(lod); L = 9.72; prof = coach_prof(H=S.get('H', 3.76)); w = prof.W / 2; last = kind == 'end'; dz, dw = S['door']; lo, hi = S['wy']; dy = (1.04, S.get('dtop', 3.02))

    def over(e):
        out = list(S['over'](car, dz, lo, hi))
        if car.fine:
            out += [Shape(rrect(s * dz + q * .06, 1.86, .03, .14, .012), M('#d0d2ce', METAL), -.012) for s in (-1, 1) for q in ((-1, 1) if not S.get('single') else (4.2 * s,))]
        return out
    shell(car, prof, L, L, S['low'], [-dz, dz], dw, dy, S['pane'], S['win'], (lo, hi), S['belts'], over, leaf=S['leaf'], bands=S.get('bands', ()), d=.05, gum=(.030, .014), wr=S.get('wr', .07), pr=S.get('pr', .10), single=S.get('single', False), frame=(M('#b4b8b6', METAL), .020), roof=S['roof'], floor=1.20, ends=(-1,) if last else (-1, 1), endmat=S['end'], gap=.28, link=.88, gear=dict(z=[7.0, -7.0], R=.43, axle=2.2, rail=1.067), under_=boxes(-4.9, 4.9), tops=S.get('tops', ()), seams=[] if car.lod else S.get('seams', []), **({'turn': True} if last else {}))
    car.group = '車底'
    for e in (-1, 1):
        for s in (-1, 1):  # 門下的踏階箱
            x = e * (w - .15); car.box(x, .80, s * dz, .26, .42, dw + .14, S['step'], .012); car.quad(*[(e * (w - .015), .80 + b, s * dz + a) for a, b in ((-dw * .40, -.06), (dw * .40, -.06), (dw * .40, .16), (-dw * .40, .16))], DARK, (e, 0, 0))
    if last:
        rear(car, prof, L, S)
    S['lid'](car, prof.H); return car


def rear(car, prof, L, S):
    """最後一節的車尾：貫通門、幌框、兩顆紅色尾燈。"""
    face = lambda u, v: (np.stack([u, v, 0 * u + L], 1), np.stack([0 * u, 0 * u, 0 * u + 1.], 1)); g = S.get('gate', DARK)
    tail(car, prof, L, 1, S['end'], [Shape(rrect(0, 2.16, .92, 2.10, .16), g, .08, RUBBER), Shape(rrect(0, 2.66, .48, .86, .10), CABPANE, .10, RUBBER)]); car.group = '車端'
    ring, inn = rrect(0, 2.14, 1.20, 2.34, .14), rrect(0, 2.14, .98, 2.14, .10); n = len(ring)
    for i in range(n):
        a, b, c, d = ring[i], ring[(i + 1) % n], inn[(i + 1) % n], inn[i]; v = lambda p, z: np.array((p[0], p[1], L + z)); car.quad(v(a, .12), v(b, .12), v(c, .12), v(d, .12), RUBBER, (0, 0, 1))
        for p, q, s in ((a, b, 1), (d, c, -1)):
            t = np.array((q[1] - p[1], p[0] - q[0], 0.)); l = np.linalg.norm(t)
            if l > 1e-6:
                m = (np.array(p) + q) / 2 - (0, 2.14); t *= (1 if t[0] * m[0] + t[1] * m[1] > 0 else -1) * s / l; car.quad(v(p, 0), v(q, 0), v(q, .12), v(p, .12), RUBBER, t)
    for e in (-1, 1):
        x, y, q = e * 1.02, S.get('ty', 1.62), S.get('tr', .085); car.lathe((x, y, L), (0, 0, 1), [(q + .045, 0), (q + .045, .05), (q + .01, .06), (q, .03)], S.get('tring', M('#54595b', METAL)), 22); lamp(car, face, x, y, q, TAIL, -.02, None)
        if car.fine:
            handrail(car, (e * .72, 1.35, L), (e * .72, 2.55, L), (0, 0, 1), .05, .012, S['end'])
    coupler(car, .88, L + .12, 'knuckle'); cables(car, L); car.group = '車底'; car.box(0, .98, L - .04, 2.5, .16, .10, IRON, .01)


CW = [(-6.62, .80), (-5.15, 1.5), (-3.10, 1.5), (-1.05, 1.5), (1.00, 1.5), (3.05, 1.5), (5.10, 1.5), (6.60, .86)]
ENDS = lambda m, L=9.72: [Shape(rect(-2, s * L - .30, 2, s * L + .30), m) for s in (-1, 1)]


def chu_belts(e):
    """米白窗帶兩端斜切，腰部一道白線，其餘橘色。"""
    return [Shape([(-7.42, 1.90), (7.42, 1.90), (8.22, 4), (-8.22, 4)], CREAM), Shape(rect(-9.9, 1.765, 9.9, 1.855), M('#f0ede4', PAINT))]


def chu_over(car, dz, lo, hi):
    out = []
    if car.fine:
        for s in (-1, 1):  # 門楣的方向牌、腰部的標示燈
            out += [Shape(rrect(s * dz + q, 3.17, .24, .10, .048), M('#d8d2c2', PAINT), .006) for q in (-.21, .21)] + [Shape(circle(s * dz, 3.17, .045, 14), M('#4b4642', GLOSS), .006)]
            out += [Shape(rrect(s * 6.0, 1.52, .50, .11, .05), M('#dcd6c8', PAINT), -.006), Shape(circle(s * 6.0, 1.52, .036, 12), M('#e8a13a', GLOSS), -.010)]
    return out


def night_belts(e):
    return [Shape(rect(-9.9, 1.90, 9.9, 4), SOOTY), Shape(rect(-9.9, 1.78, 9.9, 1.84), M('#1b1e20', PAINT))]


def night_over(car, dz, lo, hi):
    return [Shape(rrect(s * 6.0, 1.52, .50, .11, .05), M('#d9d4c8', PAINT), -.006) for s in (-1, 1)] if car.fine else []


def lid2(mat, z=7.1, l=2.7, h=.34, w=1.9):
    return lambda car, H: [hump(car, s * z, H - .08, mat, w, h, l) for s in (-1, 1)]


TEAL = M('#1d6f8f', PAINT); PALE = M('#e8ece8', PAINT)
BW = [(-7.35 + .98 * i, .64) for i in range(16)]


def blue_belts(e):
    return [Shape(rect(-9.9, 1.60, 9.9, 1.69), PALE)]


def blue_over(car, dz, lo, hi):
    return hoppers(BW, lo, hi, .035) + ([Shape(rect(-7.9, hi + .10, 7.9, hi + .13), TEAL.dim(.7), -.012)] if car.fine else [])


# ════════ 藍皮解憂號的柴油機車 ════════
NAVY, NAVD = M('#294b80', PAINT), M('#213d69', PAINT)
WING = M('#eef1f0', PAINT)


def plate(car, pts, z0, z1, mat, ends=''):
    """沿車長拉出來的殼：斷面由下往上，左右對稱。"""
    for e in (-1, 1):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            car.quad((e * x0, y0, z0), (e * x0, y0, z1), (e * x1, y1, z1), (e * x1, y1, z0), mat, (e * (y1 - y0), x0 - x1, 0))
    for z, d, k in ((z0, -1, 'a'), (z1, 1, 'b')):
        if k in ends:
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                if y1 - y0 > 1e-6:
                    car.quad((-x0, y0, z), (x0, y0, z), (x1, y1, z), (-x1, y1, z), mat, (0, 0, d))


def flat_skin(car, o, u, n, out, shapes, base):
    """一片平牆：o 是原點、u 是橫向、v 永遠向上。"""
    o, u, n = (np.array(q, float) for q in (o, u, n)); n = n / np.linalg.norm(n)
    skin(car, lambda a, b: (o + np.outer(a, u) + np.outer(b, (0, 1, 0)), np.tile(n, (len(a), 1))), out, shapes, base)


def r100(lod):
    car = Car(lod); L, DK, Z0, Z1, TOP = 8.265, 1.31, 3.84, 6.20, 3.62; NZ = 7.52; car.group = '車殼'; H = .98
    # 長機房：直牆、斜肩、平頂；白線在尾端往下收
    hood = Profile([(H, DK), (H, 3.16, .10), (.60, 3.52, .16), (0, 3.58)]); back = -7.55
    line = [(Z0, 1.98), (back + .95, 1.98), (back + .55, 1.86), (back + .15, 1.40), (back - .1, 1.34), (back - .1, 1.48), (back + .10, 1.53), (back + .50, 2.02), (back + .92, 2.11), (Z0, 2.11)]

    def side(e):
        out = [Shape(line, WING)]
        if car.fine:
            for i in range(11):  # 檢修門
                z = back + .75 + i * .98; out.append(seam([(z, DK + .02), (z, 3.12)], NAVY, .012, .5))
            out += [seam([(back, 2.60), (Z0, 2.60)], NAVY, .010, .55)]
        return out
    walls(car, hood, back, Z0, side, NAVY); roof(car, hood, back, Z0, NAVD); tail(car, hood, back, -1, NAVY, [Shape(rrect(0, 2.3, .74, 1.5, .05), RUBBER, .006), Shape(rrect(0, 2.3, .71, 1.47, .04), NAVY, .012)])
    for e in (-1, 1):
        for z, w, h, n in ((3.05, 1.0, .72, 9), (1.05, 1.0, .72, 9), (-.95, 1.0, .72, 9), (-5.9, 2.1, .86, 11)):
            louvre(car, e * (H + .006), 2.72 if w < 2 else 2.70, z, e, w, h, n, NAVY, deep=.022)
    # 駕駛室：正面中央平、兩側斜角各一片窗
    front, quarter = .86, .34; a = math.hypot(1.35 - front, quarter)
    flat_skin(car, (0, 0, Z1), (1, 0, 0), (0, 0, 1), [(-front, DK), (front, DK), (front, TOP), (.72, 3.92), (-.72, 3.92), (-front, TOP)], [q for e in (-1, 1) for q in (Shape(rrect(e * .42, 3.02, .72, .66, .07), RUBBER, .004), Shape(rrect(e * .42, 3.02, .66, .60, .05), CABPANE, .014, RUBBER))], NAVY)
    for e in (-1, 1):
        flat_skin(car, (e * front, 0, Z1), (e * (1.35 - front) / a, 0, -quarter / a), (e * quarter, 0, 1.35 - front), rect(0, DK, a, TOP), [Shape(rect(0, 1.98, a, 2.11), WING), Shape(rrect(a / 2, 3.00, .42, .66, .06), RUBBER, .004), Shape(rrect(a / 2, 3.00, .36, .60, .05), M('#141a1f', GLOSS), .010, RUBBER)], NAVY)
        flat_skin(car, (e * 1.35, 0, 0), (0, 0, 1), (e, 0, 0), rect(Z0, DK, Z1 - quarter, TOP), [Shape(rect(Z0, 1.98, Z1, 2.11), WING), Shape(rrect(4.86, 3.00, 1.42, .72, .05), RUBBER, .004), Shape(rrect(4.86, 3.00, 1.36, .66, .04), CABPANE, .014, RUBBER), *([Shape(rect(4.845, 2.68, 4.875, 3.32), RUBBER, .010)] if car.fine else [])], NAVY)
    flat_skin(car, (0, 0, Z0), (1, 0, 0), (0, 0, -1), [(-1.35, DK), (1.35, DK), (1.35, TOP), (.72, 3.92), (-.72, 3.92), (-1.35, TOP)], [], NAVY)
    # 駕駛室車頂：平頂、兩側斜肩，前緣略往前伸當遮陽
    zf = Z1 + .10
    car.quad((-.72, 3.92, Z0 - .05), (.72, 3.92, Z0 - .05), (.72, 3.92, zf), (-.72, 3.92, zf), NAVD, (0, 1, 0))
    for e in (-1, 1):
        car.quad((e * .72, 3.92, Z0 - .05), (e * .72, 3.92, zf), (e * 1.36, TOP - .01, Z1 - quarter + .06), (e * 1.36, TOP - .01, Z0 - .05), NAVD, (e * .32, .64, 0)); car.quad((e * .72, 3.92, zf), (e * front, TOP - .01, zf), (e * 1.36, TOP - .01, Z1 - quarter + .06), (e * .72, 3.92, zf), NAVD, (e * .3, .5, .4))
        car.quad((e * front, TOP - .01, zf), (e * 1.36, TOP - .01, Z1 - quarter + .06), (e * 1.33, TOP - .012, Z1 - quarter), (e * front, TOP - .012, Z1), NAVD, (0, -1, 0))
    car.group = '車頭'; car.quad((-front, TOP - .01, zf), (front, TOP - .01, zf), (.72, 3.92, zf), (-.72, 3.92, zf), NAVY, (0, 0, 1)); car.quad((-front, TOP - .01, Z1), (front, TOP - .01, Z1), (front, TOP - .01, zf), (-front, TOP - .01, zf), NAVD, (0, -1, 0))
    for e in (-1, 1):  # 車號燈箱
        car.rbox(e * .47, 3.75, zf + .02, .50, .23, .06, .03, M('#1a1d20', GLOSS)); car.text('R101' if e > 0 else '101', .125, lambda u, v, d, e=e: np.array((e * .47 + u, 3.75 + v, zf + .052 + d)), WING)
    car.rbox(0, 3.76, zf + .03, .25, .44, .08, .06, M('#aeb6ba', METAL))
    for y in (3.865, 3.655):
        car.lathe((0, y, zf + .07), (0, 0, 1), [(.098, 0), (.098, .025), (.086, .025)], METALLIC, 20); lampat(car, (0, y, zf + .078), (0, 0, 1), .088, HEAD)
    # 車鼻：圓角的矮箱，正面白色翅膀
    np_ = Profile([(1.06, DK), (1.08, 1.5), (1.08, 2.46, .14), (.95, 2.64, .22), (0, 2.68)]); F = lambda x, y: NZ - .03 * (np.abs(x) / 1.0) ** 2.4 - .16 * np.clip((y - 2.30) / .4, 0, 1) ** 1.6; nose = Blunt(np_, Z1, F, .16, .16)
    top = bez([(1.2, 2.13), (.66, 2.12), (.18, 2.02), (0, 1.46)], 16); low = bez([(1.2, 1.97), (.62, 1.95), (.13, 1.80), (0, 1.33)], 16); half = top + low[::-1]
    walls(car, np_, Z1 - .2, Z1, [Shape(rect(Z1 - .2, 1.98, Z1, 2.11), WING)], NAVY); roof(car, np_, Z1 - .2, Z1, NAVY)  # 駕駛室前牆兩側斜進去，車鼻要接得到
    nose.build(car, NAVY, [Shape(half, WING), Shape(mirror(half), WING)], [Shape(nose.band(1.98, 2.11, e), WING) for e in (-1, 1)], grid=.12)
    for e in (-1, 1):
        car.lathe((e * .70, 2.25, float(F(.70, 2.25)) - .01), (0, 0, 1), [(.075, 0), (.075, .05), (.055, .06), (.055, .03)], M('#5a2a24', PAINT), 16); lamp(car, nose.face, e * .70, 2.25, .055, TAIL, -.03, None)
        wiper(car, lambda x, y: (np.stack([x, y, 0 * x + Z1], 1), np.tile((0., 0., 1.), (len(x), 1))), (e * .42, 3.42), (e * .30, 3.10), .42, .3 * e)
    # 車架、走道、扶手、排障板
    car.group = '車底'; car.box(0, 1.20, 0, 2.74, .22, 2 * L - .1, M('#1f2326', MATTE)); car.box(0, .74, 0, 2.2, .72, 4.6, M('#25292c', MATTE), .05)
    for e in (-1, 1):
        car.box(e * 1.12, .70, 0, .30, .50, 3.9, M('#2d3235', MATTE), .04)
        for s in (-1, 1):
            for y in (.42, .66, .90):
                car.box(e * 1.24, y, s * (L - .55), .24, .035, .46, IRON)
            for q in (-.24, .24):
                car.box(e * 1.24, .76, s * (L - .55) + q, .22, .70, .03, IRON)
    S = {'zebra': M('#f3d21e', PAINT), 'yellow': False}; pilot(car, L + .02, S, 1.30); around(car, lambda: pilot(car, L + .02, S, 1.30)); car.group = '扶手'; rl = M('#38507c', PAINT)
    if car.fine:
        for e in (-1, 1):
            def rail(a, b, x):
                n = max(1, round(abs(b - a) / 1.5)); car.tube([(x, 1.32, a), (x, 2.24, a), (x, 2.24, b), (x, 1.32, b)], .016, rl, 6, .08); [car.rod((x, 1.32, a + (b - a) * i / n), (x, 2.24, a + (b - a) * i / n), .013, rl, 6) for i in range(1, n)]
            rail(back + .1, Z0 - .15, e * 1.31); rail(Z1 + .12, NZ + .10, e * 1.31)
            for s in (-1, 1):
                z = s * (L - .10); car.tube([(e * .42, 1.32, z), (e * .42, 2.24, z), (e * 1.31, 2.24, z), (e * 1.31, 1.32, z)], .016, rl, 6, .08)
    # 車頂：排氣管、風扇、喇叭
    car.group = '車頂'; car.rbox(0, 3.62, 1.2, .62, .20, .95, .04, M('#23272a', MATTE)); car.rbox(0, 3.58, -5.9, 1.30, .14, 2.3, .03, NAVD)
    for z in (-6.45, -5.35):
        car.lathe((0, 3.64, z), (0, 1, 0), [(.50, 0), (.50, .10), (.44, .10), (.44, .04)], M('#3a4a63', PAINT), 26); car.disc((0, 3.69, z), (0, 1, 0), .44, M('#20262b', MATTE), 26)
    for e in (-1, 1):
        car.lathe((e * .17, 4.01, Z0 + .5), (0, 0, 1), [(0, -.1), (.03, -.1), (.035, .06), (.055, .13), (.095, .18), (.085, .18), (0, .08)], M('#8f979b', METAL), 14)
    car.rbox(0, 3.94, Z0 + .45, .60, .10, .40, .03, NAVD)
    box = Profile([(1.35, .95), (1.35, TOP), (.72, 3.92), (0, 3.93)])
    finish(car, box, L=L, r=L, base=1.31, empty=True, loco=True, gear=dict(z=[5.12, -5.12], R=.46, axle=3.4, rail=1.067, three=True), hood=dict(z=4.855, w=2.68, d=2.03, lo=DK, hi=TOP, side=[4.86, 1.36, 3.00, .66], ends=[[-.42, .66], [.42, .66]], rear=[], y=3.02, h=.60)); return car


S200 = dict(low=ORAN, face=cream_face, side=cream_side, box=CREAM, top=M('#dcc79f', PAINT), roof=CREAM.dim(.95), door=ORAN, trim=M('#8d8a80', METAL), zebra=ZEB, no='E227', split=lambda z: [(1.06, 2.40, ORAN), (2.62, 3.30, CREAM)], dbands=[(2.62, 3.30, CREAM), (2.40, 2.50, CREAM)])
S418 = dict(low=COAL, face=coal_face, side=coal_side, box=COAL, top=M('#2c3033', PAINT), roof=COAL, door=COAL, trim=M('#5d6366', METAL), no='E418', split=lambda z: [(2.30 if z < -3 else 1.06, 3.30, COAL)], dback=[(1.10, 2.12, ORAN), (2.20, 2.27, ORAN)], more=medal, horn=M('#33383b', METAL))
CHU = dict(low=ORAN, end=ORAN, leaf=ORAN, step=ORAN, door=(8.84, .82), pane=(.20, 2.04, 2.84), pr=.10, wy=(2.00, 2.78), win=CW, belts=chu_belts, over=chu_over, bands=[(1.765, 1.855, M('#f0ede4', PAINT))], roof=M('#a9a59b', ROOF), tops=ENDS(ORAN), lid=lid2(M('#c6bfae', PAINT)))
NIGHT = dict(CHU, end=SOOTY, leaf=SOOTY, belts=night_belts, over=night_over, bands=[(1.08, 1.78, ORAN), (1.78, 1.84, M('#1b1e20', PAINT))], roof=M('#5b6062', ROOF), tops=(), lid=lid2(M('#a9acab', PAINT)))
BLUE = dict(low=TEAL, end=TEAL, leaf=TEAL, step=TEAL.dim(.8), door=(8.95, .74), pane=(.46, 2.02, 2.72), pr=.05, single=True, wy=(1.98, 2.74), win=BW, belts=blue_belts, over=blue_over, bands=[(1.60, 1.69, PALE)], roof=M('#2f6277', ROOF), lid=lid2(M('#aeb1b0', PAINT), 6.6, 3.0, .40, 1.8), wr=.04, ty=1.70, tr=.13, tring=TEAL)
hauled = lambda head, S: {'cab': head, 'mid': lambda lod: coach('mid', lod, S), 'end': lambda lod: coach('end', lod, S)}
MODELS = {'e200': hauled(lambda lod: e_loco(lod, S200), CHU), 'mingri': hauled(lambda lod: e_loco(lod, S418), NIGHT), 'blue': hauled(r100, BLUE)}
