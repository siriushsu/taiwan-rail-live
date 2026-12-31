"""無人駕駛的中運量四款：臺中綠線、環狀線、三鶯線、文湖線。門距取自車內座位表，車頭與塗裝照照片量。"""
from parts import *


def ramp(a, b, t, m=PAINT):
    return M(mix(a, b, max(0, min(1, t))), m)


def sills(car, prof, doors, w, mat, y=None):
    """門下的踏邊。"""
    for z in doors:
        for e in (-1, 1):
            car.box(e * (prof.half[0][0] + .015), (y or prof.y0) - .01, z, .07, .06, w, mat, .01)


# ════════ 臺中綠線 ════════
def tmrt(kind, lod):
    car = Car(lod); L, D, W = 10.875, 4.08, 1.49; r = L - .92
    prof = Profile([(1.44, .93), (W, 1.35, 1.), (W, 2.75, .8), (1.40, 3.14, .25), *arch(1.24, 3.34, 3.57, 9)])
    steel, white, navy, green = M('#c9cbc6', STEEL), M('#eef0ee', PAINT), M('#141c33', GLOSS), M('#7fbf2a', PAINT); GR, NV = '#7fbf2a', '#1b2a4a'
    doors = [D * i - .30 for i in range(2, -3, -1)]; win = [(z + e * .62, .80) for z in [(a + b) / 2 for a, b in zip(doors, doors[1:])] for e in (-1, 1)] + [(9.42 - .02, .52), (-9.95, .62)]
    zf = r - .06

    def belts(e):
        # 深藍窗帶前端是圓弧；綠色從車頂邊沿著車頭往下，越低越接近深藍
        out = [Shape([(-L, .93), (r, .93), (r, 1.10), (-L, 1.10)], green), Shape([(-L, 2.97), (r, 2.97), (r, 3.30), (-L, 3.30)], green)]
        b = lambda y: zf - .30 - .10 * math.sin(max(0, min(1, (y - .93) / 2.05)) * math.pi)
        Y = [.93, 1.10, 1.35, 1.55, 1.75, 1.95, 2.15, 2.4, 2.98]; out += [Shape([(b(p), p), (r, p), (r, q), (b(q), q)], M(lambda u, v: tmrt_shade(v))) for p, q in zip(Y, Y[1:])]
        out.append(Shape(rounded([(-L, 1.88, 0), (zf - .62, 1.88, .22), (zf - .42, 2.93, .16), (-L, 2.93, 0)], .1), navy, .004))
        out.append(Shape(rect(-L, 2.385, zf - .60, 2.41), M('#d8dc7a', PAINT), .0035))
        return out
    nose = tmrt_face(car, prof, r, L, white, GR, NV)
    k = M('#a7a9a6', STEEL)
    shell(car, prof, L, r, steel, doors, 1.5, (1.0, 2.93), (.44, 1.98, 2.80), win, (1.98, 2.82), belts, leaf=steel, bands=[(1.88, 2.93, navy), (2.385, 2.41, M('#d8dc7a', PAINT)), (1.0, 1.10, green)], d=.03, roof=M('#dcdfdf', PAINT), wr=.07, floor=1.145, nose=nose, glassY=(1.92, 3.12), front=L - .75, gap=.21, gear=dict(z=[7.1, -7.6], R=.425, axle=2.2, rail=1.435), seams=[] if car.lod else [[(z + e * .98, .95), (z + e * .98, 1.88)] for z in doors for e in (-1, 1)],
          under_=[(1.2, 2.0, .5, .55, 'doors'), (-1.4, 1.6, .5, .55, 'vent'), (3.4, 1.1, .46, .5, 'fan'), (-3.6, 1.1, .46, .5, 'tank')])
    for z in (4.6, -4.9):  # 車頂冷氣：扁平、兩側斜
        ac(car, z, 3.50, 1.9, .16, 3.6, M('#cfd3d3', PAINT), fans=3, grille=None)
    car.group = '車底'; sills(car, prof, doors, 1.7, M('#8d9192', METAL)); coupler(car, .62, L + .12, 'tight')
    return car


def tmrt_shade(y):
    """車頭側緣：上面綠，往下漸變成深藍，最底又回到綠。"""
    return mix('#1b2a4a', '#7fbf2a', max(0, min(1, (y - 1.45) / .85))) if y > 1.2 else mix('#7fbf2a', '#1b2a4a', max(0, min(1, (y - 1.08) / .22)))


def tmrt_face(car, prof, r, L, white, GR, NV):
    car.group = '車頭'
    F = lambda x, y: L - .03 - .235 * np.maximum(0, y - 1.25) - .10 * np.maximum(0, y - 2.75) ** 1.6 - .10 * np.maximum(0, 1.25 - y) ** 1.5 - .30 * (np.abs(x) / 1.4) ** 2.3
    nose = Blunt(prof, r, F, .14, .20); black = M('#171b20', GLOSS)
    side = [(1.10, 3.60), (1.13, 3.05), (1.03, 2.35), (.90, 1.93)]; u = side + bez([(.90, 1.93), (.76, 1.56), (.36, 1.46), (0, 1.455)], 9)[1:]
    mask = u + [(-x, y) for x, y in reversed(u[:-1])]
    G = [Shape(mask, black, .012, M('#2a2f34', MATTE))]
    gl = rounded([(-.80, 1.90, .10), (.80, 1.90, .10), (1.0, 3.12, .06), (-1.0, 3.12, .06)], .1); G += [Shape(gl, RUBBER, .014), Shape(inset(gl, .022), CABPANE, .020, RUBBER)]
    # 下巴：白色下緣是一道弧，底下灰色護板
    arcy = lambda x: 1.13 - .16 * (abs(x) / 1.3) ** 2; X = np.linspace(-1.5, 1.5, 17); G.append(Shape([(-1.5, .85), (1.5, .85)] + [(x, arcy(x)) for x in X[::-1]], M('#5d6367', MATTE), .02, M('#3b4044', MATTE)))
    for e in (-1, 1):
        h = [(e * x, y) for x, y in rounded([(.98, 1.83, .05), (1.25, 1.86, .05), (1.33, 1.30, .06), (.93, 1.22, .06)], .05)]
        G += [Shape([(e * x, y) for x, y in [(1.02, 1.95), (1.5, 2.0), (1.5, 1.08), (1.04, 1.12), (.86, 1.2)]], M(NV, PAINT)), Shape(h, black, .006, RUBBER), Shape(inset(h, .03), M('#23272c', GLOSS), .035, M('#30363b', MATTE))]
    Y = [.93, 1.10, 1.35, 1.55, 1.75, 1.95, 2.15, 2.4, 3.38]; yof = lambda u: float(np.interp(u, nose.S, nose.O[:, 1]))
    R = [Shape(nose.band(p, q, e, 0, .62), M(lambda u, v: tmrt_shade(yof(u)))) for p, q in zip(Y, Y[1:]) for e in (-1, 1)]
    k0, k1 = nose.at_y(3.36, -1), nose.at_y(3.36, 1); R.append(Shape([(k0 + .42, 0), (k1 - .42, 0), (k1 - .30, 1), (k0 + .30, 1)], black))
    nose.build(car, white, G, R, grid=.12)
    for e in (-1, 1):
        lamp(car, nose.face, e * 1.115, 1.70, .078, HEAD, .02); lamp(car, nose.face, e * 1.13, 1.50, .062, TAIL, .02, M('#7a7f82', METAL)); lamp(car, nose.face, e * 1.135, 1.365, .05, M('#c9cdd0', METAL), .02)
        for i in range(3):  # 防爬齒
            car.box(e * 1.0, .93 + .045 * i, float(F(1.0, .95)) + .015, .34, .022, .09, M('#4a5054', MATTE), .004)
        # 兩側白色下擺
        P = [(e * .98, float(F(.98, .9)) - .10), (e * 1.34, float(F(1.34, .9)) - .20), (e * 1.44, r - .25)]
        apron(car, P, (.62, .52, .60), .88, white)
    wiper(car, nose.face, (0, 1.80), (-.52, 2.0), .7, .0); f = on_front(nose.face, -.83, 2.86); car.text('12', .16, lambda u, v, d=0: f(u, v, d), M('#f2f4f4', PAINT), 'LEFT')
    for e in (-1, 1):
        hose(car, (e * .3, .72, L - .25), (e * .55, .80, L - .5), .018, .28)
    return nose


# ════════ 環狀線、三鶯線（同一家廠的同型車體） ════════
def ansaldo(kind, lod, S):
    car = Car(lod); cab = kind == 'cab'; W = 1.325; L = 8.52 if cab else 8.17; r = L - 1.42 if cab else L; D = 5.888; o = -.35 if cab else 0
    prof = Profile([(1.285, .70), (W, 1.05, .8), (W, 2.70, .8), (1.23, 3.10, .3), *arch(1.06, 3.28, 3.40, 8)]); doors = [D + o, o, -D + o]; m = [(a + b) / 2 for a, b in zip(doors, doors[1:])]
    win = [(z + e * .92, 1.62) for z in m for e in (-1, 1)] + ([(-L + .72, .74)] if cab else [(-L + .80, .86), (L - .80, .86)]); zc = r + .12; belt = M(S['belt'], GLOSS)

    def belts(e):
        out = S['paint'](car, L, r, cab)
        p = [(-L, 1.82), (zc - .10, 1.82), *bez([(zc - .10, 1.82), (zc - .22, 2.45), (zc - .62, 2.86), (zc - 1.25, 2.90)], 10)[1:], (-L, 2.90)] if cab else rect(-L, 1.82, L, 2.90)
        return out + [Shape(p, belt, .003)]

    def over(e):
        if not cab:
            return []
        w = rounded([(zc - .92, 1.98, .08), (zc - .34, 1.98, .08), (zc - .52, 2.48, .12), (zc - .72, 2.74, .10), (zc - .92, 2.76, .08)], .08); return [Shape(w, RUBBER, .006), Shape(inset(w, .02), LEAFPANE, .014, RUBBER)]
    nose = ansaldo_face(car, prof, r, L, S) if cab else None
    shell(car, prof, L, r, M(S['body'], PAINT), doors, 1.6, (.90, 2.90), (.46, 1.98, 2.76), win, (1.92, 2.80), belts, over, leaf=M(S['leaf'], PAINT), bands=S['bands'], d=.012, roof=M(S['roof'], PAINT), tops=S['tops'](prof, L, r), wr=.05, floor=1.145, nose=nose, glassY=(1.98, 3.0), front=L - 1.05 if cab else None, len=17.455 if cab else 16.76, gear=dict(z=[5.35 if cab else 5.7, -5.7], R=.36, axle=1.9, rail=1.435), ends=(-1,) if cab else (-1, 1), gap=.21, gum=(.012, .010),
          seams=[] if car.lod else [[(z + e * 1.0, .72), (z + e * 1.0, 1.8)] for z in doors for e in (-1, 1)] + [[(z + e * 1.0, 2.92), (z + e * 1.0, 3.06)] for z in doors for e in (-1, 1)], under_=[(1.0, 1.9, .5, .5, 'doors'), (-1.4, 1.7, .5, .5, 'vent'), (2.7, .8, .4, .5, 'plain')])
    top = M(S['ac'], PAINT); a = 2.4 if cab else 3.6
    for z, l in ((a, 3.2), (-3.9, 3.2)):  # 兩台冷氣，圓形散熱口
        ac(car, z, 3.34, 1.72, .24, l, top, fans=2, grille='side')
    car.group = '車頂'
    for z in ((a - 3.15),):
        car.rbox(0, 3.45, z, 1.3, .16, 1.9, .06, M('#8f979a', PAINT))
    if car.fine:
        for e in (-1, 1):  # 車頂邊緣的通風格
            for z in ([r - .55] if cab else []) + [-L + 1.2]:
                for i in range(6):
                    for j in range(3):
                        q = prof.top(1.02 - .07 * j); q = float(q[0]) if np.ndim(q) else float(q); car.box(e * (1.02 - .07 * j), 3.29 + .018 * j, z + i * .085, .045, .012, .055, DARK)
    car.group = '車底'; sills(car, prof, doors, 1.9, M('#7a7f80', METAL), .80)
    if cab:
        coupler(car, .62, L + .02, 'tight')
    return car


def ansaldo_face(car, prof, r, L, S):
    """弧形大前窗往後斜，下面一條凸出的保險桿，兩側防爬齒。"""
    car.group = '車頭'; s = lambda y: np.clip((y - 1.32) / .16, 0, 1) ** 2 * (3 - 2 * np.clip((y - 1.32) / .16, 0, 1))
    F = lambda x, y: L - .03 - .13 * s(y) - .20 * np.maximum(0, y - 1.45) - .165 * np.maximum(0, y - 2.0) ** 2 - .20 * (np.abs(x) / 1.2) ** 2.2 * (1 - .25 * (y > 9))
    R = lambda P: np.where(P[:, 1] > 1.6, .17, .12); nose = Blunt(prof, r, F, R, .22); black = M('#15181b', GLOSS); G = []; T = []
    top = [(1.0, 3.40), (1.05, 2.9), (1.03, 2.2), (.98, 1.90)]; half = top + bez([(.98, 1.90), (.93, 1.70), (.70, 1.655), (0, 1.645)], 8)[1:]
    ring = lambda k, dy: (lambda q: q + [(-x, y) for x, y in reversed(q[:-1])])([(x + k if y > 1.75 else x * (1 + k / 1.05), y - (dy if y < 1.8 else 0)) for x, y in half])
    G.append(Shape(rect(-1.5, .6, 1.5, 1.36), M(S['bumper'], PAINT)))
    if S.get('ring'):
        G.append(Shape(ring(.13, .11), M(S['ring'], PAINT)))
    G.append(Shape(ring(0, 0), black, .008, RUBBER)); gl = rounded([(-.90, 1.98, .12), (.90, 1.98, .12), (.95, 2.6, .3), (.88, 3.02, .06), (-.88, 3.02, .06), (-.95, 2.6, .3)], .1); G.append(Shape(gl, CABPANE, .012, RUBBER))
    S['face'](car, nose, G, T, L)
    G += [Shape(rrect(0, 1.02, .30, .30, .02), M(S['bumper'], PAINT).dim(.8), .004), Shape(rrect(0, 1.02, .28, .28, .015), M(S['bumper'], PAINT), .001), Shape(circle(0, 1.02, .02, 10), DARK, .01)]
    nose.build(car, M(S['front'], PAINT), G, T, grid=.11); S['after'](car, nose, L)
    for e in (-1, 1):  # 防爬齒：方塊加橫齒
        z = float(F(.80, 1.0)); m = M(S['teeth'], PAINT); car.rbox(e * .80, 1.02, z - .02, .34, .44, .16, .02, m, axis='z')
        if car.fine:
            for i in range(6):
                car.box(e * .80, .85 + .068 * i, z + .075, .31, .035, .05, m, .008)
    wiper(car, nose.face, (.12, 1.86), (.62, 2.02), .62, .0); f = on_front(nose.face, .42, 2.83)
    car.text(S['no'], .13, lambda u, v, d=0: f(u, v, d), M('#e8eaea', PAINT), 'LEFT')
    for e in (-1, 1):
        hose(car, (e * .25, .62, L - .2), (e * .5, .72, L - .45), .018, .2)
    return nose


YL = '#f6d21e'


def y_paint(car, L, r, cab):
    return [Shape(rect(-L, 1.55, r, 1.82), M(YL, PAINT))]


def y_tops(prof, L, r):
    return [Shape(rect(e * prof.xe - (.16 if e > 0 else 0), -L, e * prof.xe + (.16 if e < 0 else 0), r), M(YL, PAINT)) for e in (-1, 1)]


def y_face(car, nose, G, T, L):
    k0, k1 = nose.at_y(3.02, -1), nose.at_y(3.02, 1); T.append(Shape(rect(k0, 0, k1, 1), M(YL, PAINT))); T.append(Shape(rect(k0 + .32, 0, k1 - .32, 1), M('#15181b', GLOSS)))
    T += [Shape(nose.band(1.72, 3.05, e, .80, 1), M(YL, PAINT)) for e in (-1, 1)]
    G.append(Shape([(-1.0, 3.0), (1.0, 3.0), (1.0, 3.55), (-1.0, 3.55)], M('#15181b', GLOSS), .008))
    for e in (-1, 1):  # 杏仁形燈座
        h = [(e * x, y) for x, y in rounded([(.86, 1.60, .05), (1.02, 1.50, .1), (1.24, 1.56, .1), (1.26, 1.78, .1), (1.08, 1.80, .1)], .08)]; G += [Shape(h, DARK, .003), Shape(inset(h, .018), M('#dfe3e4', GLOSS), .03, M('#8d9396', METAL))]


def y_after(car, nose, L):
    for e in (-1, 1):
        lamp(car, nose.face, e * 1.13, 1.665, .085, HEAD, .025); lamp(car, nose.face, e * .975, 1.60, .05, TAIL, .025, M('#a0a5a7', METAL))


def s_paint(car, L, r, cab):
    sky, pale = M('#2ba5e0', PAINT), M('#e3ddd0', PAINT); a = r - 1.5
    p = [(-L, .60), (a - 1.3, .60), *bez([(a - 1.3, .60), (a - .55, .95), (a - .9, 1.45), (a - 2.6, 1.55)], 12)[1:], (-L, 1.55)] if cab else rect(-L, .6, L, 1.55)
    return [Shape(p, pale), Shape([(-L, 3.03), (r - .9, 3.03), (r - 1.9, 3.25), (-L, 3.25)] if cab else rect(-L, 3.03, L, 3.25), M('#eef1f2', PAINT))]


def s_tops(prof, L, r):
    return []


def s_face(car, nose, G, T, L):
    dark = M('#3a4046', PAINT); k0, k1 = nose.at_y(3.12, -1), nose.at_y(3.12, 1); T.append(Shape(rect(k0 + .1, 0, k1 - .1, 1), dark)); G.insert(1, Shape([(-1.3, 1.62), (1.3, 1.62), (1.22, 2.6), (1.02, 3.5), (-1.02, 3.5), (-1.22, 2.6)], dark))
    T += [Shape(nose.band(.66, 1.30, e), M('#3a4046', PAINT)) for e in (-1, 1)]; T += [Shape(nose.band(1.75, 3.15, e, .72, 1), dark) for e in (-1, 1)]
    # 銀色燈帶：中央厚、兩端上翹；下面一道深灰的微笑
    X = np.linspace(-1.27, 1.27, 21); G.append(Shape([(x, 1.52 + .10 * (abs(x) / 1.27) ** 2) for x in X] + [(x, 1.80 + .06 * (abs(x) / 1.27) ** 2) for x in X[::-1]], M('#c2c7ca', PAINT), -.012))
    G.append(Shape([(x, 1.38 + .13 * (abs(x) / .9) ** 3) for x in np.linspace(-.9, .9, 15)] + [(x, 1.50 + .035 * (abs(x) / .9) ** 2) for x in np.linspace(.9, -.9, 15)], dark, .012))
    G.append(Shape(rect(-.30, 2.86, .30, 2.985), M('#ffffff', SIGN), .010, uv=True))


def s_after(car, nose, L):
    for e in (-1, 1):  # 一排小圓燈：白在上、紅在下
        for i in range(4):
            for j in range(2):
                x = e * (.88 + .082 * i + .02 * j); y = 1.755 - .095 * j + .012 * i; lamp(car, nose.face, x, y, .032, HEAD if (i + j) % 2 else TAIL, -.006, None)


ANS = {
    'y100': dict(body='#f2f3f1', leaf='#f2f3f1', belt='#1a1d21', roof='#eceeed', front='#f2f3f1', bumper='#e9ebea', teeth='#f0f1f0', ring=YL, ac='#e3e6e5', no='106', paint=y_paint, tops=y_tops, face=y_face, after=y_after, bands=[(1.55, 1.82, M(YL, PAINT)), (1.82, 2.90, M('#1a1d21', GLOSS))]),
    'sanying': dict(body='#2ba5e0', leaf='#2ba5e0', belt='#4a5158', roof='#e6e9ea', front='#2ba5e0', bumper='#3f454b', teeth='#33393e', ac='#d3d9da', no='117', paint=s_paint, tops=s_tops, face=s_face, after=s_after, bands=lambda z: ([(.90, 1.55, M('#e3ddd0', PAINT))] if z < 4 else []) + [(1.82, 2.90, M('#4a5158', GLOSS))]),
}


# ════════ 文湖線 ════════
def wenhu(kind, lod):
    # 全高 3.53。地板 1.10 對齊月台，門的上緣 2.96
    car = Car(lod); cab = kind == 'cab'; W, L = 1.27, 6.68; r = L - .42 if cab else L; doors = [3.1, -3.1]
    prof = Profile([(1.22, .48), (W, .90, .8), (W, 2.85, .6), (1.13, 3.20, .22), *arch(.95, 3.24, 3.31, 6)]); white, blue, green = M('#eef1f1', PAINT), M('#2f62b8', PAINT), M('#3f9a5a', PAINT)
    win = [(-.62, 1.12), (.62, 1.12), (-1.72, .60), (1.72, .60), (-5.10, 1.42), (5.10, 1.42) if not cab else (5.02, 1.26)]

    def belts(e):
        return [Shape(rect(-L, .48, r, 1.22), blue), Shape(rect(-L, 1.30, r, 1.333), green)] + [Shape(rounded([(a, 1.685), (b, 1.685), (b, 2.93), (a, 2.93)], .10), M('#191d22', GLOSS), .003) for a, b in ((-2.02, 2.02), (-5.95, -4.2), (4.2, 5.95 if not cab else 5.75))]
    nose = wenhu_face(car, prof, r, L, white, blue, green) if cab else None
    shell(car, prof, L, r, white, doors, 2.0, (1.02, 2.96), (.72, 1.685, 2.85), win, (1.73, 2.86), belts, leaf=M('#d9dcdc', PAINT), bands=[(1.02, 1.22, blue), (1.30, 1.333, green)], d=.03, roof=M('#dfe3e3', PAINT), wr=.06, pr=.05, floor=1.10, nose=nose, glassY=(1.42, 2.91), front=L - .35 if cab else None, gear=dict(z=[4.7, -4.7], R=.384, axle=1.65, rail=1.435, tyre=True), ends=(-1,) if cab else (-1, 1), gap=.21, link=.42, gum=(.014, .012), seams=[] if car.lod else [-2.12, 2.12, -4.16, 4.16])
    # 車頂：兩端斜下的冷氣罩，中間低
    car.group = '車頂'; m = M('#d5dada', PAINT)
    for z in (4.0, -4.0):
        a, b, c, d = (np.array(p, float) for p in ((-.92, 3.24, 1.9), (.92, 3.24, 1.9), (.92, 3.24, -1.9), (-.92, 3.24, -1.9))); t = [np.array((x * .82, 3.505, q * .86)) for x, _, q in (a, b, c, d)]; o = np.array((0, 0, z)); P = [a, b, c, d]
        car.quad(*[q + o for q in t], m, (0, 1, 0))
        for i in range(4):
            j = (i + 1) % 4; n = np.cross(P[j] - P[i], t[i] - P[i]); n = n if np.dot(n, (P[i] + P[j]) / 2 - (0, 3.24, 0)) > 0 else -n; car.quad(P[i] + o, P[j] + o, t[j] + o, t[i] + o, m, n / np.linalg.norm(n))
        for q in (-.75, .75):
            car.lathe((0, 3.505, z + q), (0, 1, 0), [(.46, 0), (.46, .02), (.42, .025), (.42, .004)], m, 26); car.lathe((0, 3.505, z + q), (0, 1, 0), [(0, .006), (.42, .006)], DARK, 26)
    under(car, [(0, 1.6, .24, .5, 'doors'), (-1.5, 1.0, .24, .5, 'vent'), (1.5, .9, .24, .5, 'plain')], 1.2, .50); sills(car, prof, doors, 2.1, M('#8a8f90', METAL))
    if cab:
        coupler(car, .40, L + .06, 'tight')
    return car


def wenhu_face(car, prof, r, L, white, blue, green):
    car.group = '車頭'; F = lambda x, y: L - .02 - .048 * np.maximum(0, y - 1.24) ** 1.3 - .07 * (np.abs(x) / 1.1) ** 2.4; nose = Blunt(prof, r, F, .16, .18)
    g = rounded([(-1.0, 1.353), (1.0, 1.353), (.935, 2.93), (-.935, 2.93)], .16); G = [Shape(rect(-1.4, .4, 1.4, .843), blue), Shape(rect(-1.4, .948, 1.4, .981), green), Shape(rounded([(-.80, .40, 0), (.80, .40, 0), (.72, .80, .06), (-.72, .80, .06)], .05), M('#1d2124', MATTE), .10, DARK), Shape(g, RUBBER, .004), Shape(inset(g, .02), M('#14171a', GLOSS), .010, RUBBER), Shape(inset(g, .10), CABPANE, .012)]
    nose.build(car, white, G, [Shape(nose.band(.48, .843, e), blue) for e in (-1, 1)] + [Shape(nose.band(.948, .981, e), green) for e in (-1, 1)], grid=.12)
    for e in (-1, 1):
        lamp(car, nose.face, e * .62, 1.165, .092, HEAD, -.004); lamp(car, nose.face, e * .33, 1.165, .068, TAIL, -.004)
        hose(car, (e * .2, .42, L - .1), (e * .55, .52, L - .3), .016, .1)
    wiper(car, nose.face, (.0, 1.31), (.36, 2.04), .83, .1); f = on_front(nose.face, .28, 2.66); car.text('136', .17, lambda u, v, d=0: f(u, v, d), M('#f4f6f6', PAINT), 'LEFT')
    return nose


MODELS = {
    'tmrt': {'cab': lambda lod: tmrt('cab', lod)},
    **{k: {kind: (lambda lod, kind=kind, S=S: ansaldo(kind, lod, S)) for kind in (('cab', 'mid') if k == 'y100' else ('cab',))} for k, S in ANS.items()},
    'wenhu': {kind: (lambda lod, kind=kind: wenhu(kind, lod)) for kind in ('cab', 'mid')},
}
