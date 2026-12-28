"""高雄捷運紅橘線（西門子）與桃園機場捷運（普通車、直達車）。"""
from parts import *
from trtc import buffer


# ════════ 高雄捷運 ════════
def krtc(kind, lod):
    car = Car(lod); cab = kind == 'cab'; L = 10.7625 if cab else 10.57; r = L - .62 if cab else L; D = 5.39; o = -.10 if cab else 0
    prof = Profile([(1.545, .93), (1.575, 1.5, 1.), (1.575, 1.9, 1.), (1.46, 3.16, .2), *arch(1.30, 3.32, 3.57, 9)])
    steel, green, white, grey, black = M('#a3a8a8', STEEL), M('#0c9a74', PAINT), M('#e9ebe6', PAINT), M('#9a9da0', PAINT), M('#20242a', GLOSS)
    doors = [D * 1.5 + o, D * .5 + o, -D * .5 + o, -D * 1.5 + o]; m = [(a + b) / 2 for a, b in zip(doors, doors[1:])]; win = [(z + e * .90, 1.60) for z in m for e in (-1, 1)] + ([(-10.0, .66)] if cab else [(-9.95, .66), (9.95, .66)])
    door = (r - .52, .56)

    def belts(e):
        return [Shape(rect(-L, 1.30, r, 1.63), green)] + ([Shape(rrect(door[0], 2.0, door[1], 1.96, .05), RUBBER, .012), Shape(rrect(door[0], 2.0, door[1] - .03, 1.93, .04), steel, .018, RUBBER), Shape(rect(door[0] - .26, 1.30, door[0] + .26, 1.63), green, .018), Shape(rrect(door[0], 2.42, .36, .86, .05), RUBBER, .02), Shape(rrect(door[0], 2.42, .31, .81, .03), CABPANE, .03, RUBBER)] if cab else [])
    nose = krtc_face(car, prof, r, L, green, white, grey, black) if cab else None
    shell(car, prof, L, r, steel, doors, 1.4, (1.02, 3.0), (.50, 1.86, 2.84), win, (1.92, 2.86), belts, bands=[(1.30, 1.63, green)], d=-.03, frame=(M('#b9bdbd', STEEL), .03), wr=.10, roof=M('#a9aeae', RIBTOP), tops=[Shape(rect(e * prof.xe - (.10 if e > 0 else 0), -L, e * prof.xe + (.10 if e < 0 else 0), r), M('#c9cdcc', PAINT)) for e in (-1, 1)],
          floor=1.145, nose=nose, glassY=(1.95, 3.0), front=r - .85 if cab else None, cabs=[(door[0], .36)] if cab else [], cabY=2.42, cabH=.86, ends=(-1,) if cab else (-1, 1), gap=.21, gear=dict(z=[7.2 - (.1 if cab else 0), -7.4], R=.425, axle=2.1, rail=1.435),
          seams=[] if lod else [[(-L, 1.78), (r, 1.78)]], under_=[(.8, 2.2, .52, .6, 'doors'), (-1.7, 1.9, .52, .6, 'vent'), (3.0, 1.2, .5, .5, 'fan'), (-3.7, 1.2, .5, .5, 'fins')])
    for z in (5.2, -5.2):  # 冷氣：中段高、兩側往外斜
        ac(car, z, 3.50, 1.5, .17, 2.9, M('#a6abaa', PAINT), fans=2, grille=None)
        for e in (-1, 1):
            car.quad((e * .72, 3.60, z - 1.35), (e * .72, 3.60, z + 1.35), (e * 1.22, 3.40, z + 1.1), (e * 1.22, 3.40, z - 1.1), M('#8f9594', PAINT), (e * .4, 1, 0)); car.quad((e * 1.22, 3.40, z - 1.1), (e * 1.22, 3.40, z + 1.1), (e * 1.20, 3.24, z + 1.1), (e * 1.20, 3.24, z - 1.1), M('#8f9594', PAINT).dim(.8), (e, 0, 0))
            for q in (-1, 1):
                car.quad((e * .72, 3.60, z + q * 1.35), (e * 1.22, 3.40, z + q * 1.1), (e * 1.22, 3.28, z + q * 1.1), (e * .72, 3.40, z + q * 1.35), M('#8f9594', PAINT).dim(.8), (e * .4, 0, q))
    for z in (1.4, -1.4, 0):
        car.rbox(0, 3.62, z, .34, .12, .34, .05, M('#b5baba', PAINT))
    car.group = '車底'
    if cab:
        coupler(car, .62, L + .10, 'tight')
        for e in (-1, 1):
            for q in (-.36, .36):
                handrail(car, (e * 1.575, 1.45, door[0] + q), (e * 1.53, 2.35, door[0] + q), (e, 0, 0), .05, .013)
    return car


def krtc_face(car, prof, r, L, green, white, grey, black):
    car.group = '車頭'; F = lambda x, y: L - .02 - .12 * np.maximum(0, y - 1.15) - .055 * np.maximum(0, y - 2.6) ** 1.5 - .27 * (np.abs(x) / 1.5) ** 1.7
    nose = Blunt(prof, r, F, .07, .10); X = np.linspace(-1.7, 1.7, 23); sm = lambda x: (1 - math.cos(math.pi * min(1, abs(x) / 1.5))) / 2
    band = lambda lo, hi: [(x, lo(x)) for x in X] + [(x, hi(x)) for x in X[::-1]]; wl, wh = (lambda x: 1.36 + .26 * sm(x)), (lambda x: 1.43 + .37 * sm(x)); cap = lambda x: 3.12 - .24 * (abs(x) / 1.5) ** 1.6
    G = [Shape(band(lambda x: .9, lambda x: 1.17 + .14 * sm(x)), grey), Shape(band(lambda x: 1.17 + .14 * sm(x), wl), green), Shape(band(wl, wh), white, -.003), Shape(band(wh, cap), black)]
    if car.fine:
        G += [seam([(-.545, 1.08), (-.545, 3.30), (-.50, 3.35), (.50, 3.35), (.545, 3.30), (.545, 1.08), (-.545, 1.08)], RUBBER, .034, 1.), Shape(rect(.86, 1.0, 1.03, 1.16), grey.dim(.8), .003)]
    for e in (-1, 1):
        w = rounded([(e * .63, 1.93), (e * 1.40, 1.96), (e * 1.30, 2.86), (e * .63, 3.02)], .03); G += [Shape(w, M('#c5cbcf', METAL), -.004), Shape(inset(w, .025), RUBBER, .004), Shape(inset(w, .040), CABPANE, .016, RUBBER)]
        G += [Shape(rrect(e * 1.03, 1.42, .56, .235, .117), RUBBER, .004), Shape(rrect(e * 1.03, 1.42, .53, .205, .10), green.dim(.8), .02, green)]
    G.append(Shape(rect(-1.27, 2.70, -.70, 2.90), M('#ffffff', SIGN), .013, uv=True))
    T = [Shape(nose.band(.93, 1.31, e), grey) for e in (-1, 1)] + [Shape(nose.band(1.31, 1.62, e), green) for e in (-1, 1)] + [Shape(nose.band(1.62, 1.80, e), white) for e in (-1, 1)] + [Shape(nose.band(1.80, 2.86, e), black) for e in (-1, 1)]
    nose.build(car, green, G, T, grid=.11)
    for e in (-1, 1):
        lamp(car, nose.face, e * .90, 1.42, .082, HEAD, .02); lamp(car, nose.face, e * 1.16, 1.42, .080, TAIL, .02, M('#8d9396', METAL)); wiper(car, nose.face, (e * .80 if e > 0 else -.92, 1.86), (.72 if e > 0 else -1.25, 2.45), .62, .0)
    lamp(car, nose.face, 0, 3.47, .085, HEAD, -.05, M('#cfd4d6', METAL)); buffer(car, r, F, .80, 3, 1.52); car.box(-.75, .62, L - .35, .30, .26, .22, M('#7a7f80', MATTE), .015); hose(car, (.3, .62, L - .1), (.6, .72, L - .3), .018, .14)
    return nose


# ════════ 機場捷運 ════════
def tymc(kind, lod, S):
    car = Car(lod); cab = kind == 'cab'; L = 10.18 if cab else 9.915; r = L - .78 if cab else L; W = 1.515; o = -.14 if cab else 0
    prof = Profile([(1.47, .86), (W, 1.35, 1.), (W, 2.65, .8), (1.42, 3.10, .3), *arch(1.24, 3.30, 3.57, 9)]); steel, silver, purple, hue = M('#a9aeb0', STEEL), M('#b9bec1', PAINT), M('#9b6fc0', PAINT), M(S['hue'], PAINT)
    P = S['pitch']; doors = [z + o for z in ((P, 0, -P) if S['n'] == 3 else (P, -P))]; win = [(z + o, w) for z, w in S['win'](L)]; win = [q for q in win if q[0] + q[1] / 2 < (r - 1.0 if cab else L - .1)]
    door = (r - .48, .54); b0, b1 = S['band']

    def belts(e):
        out = [Shape(rect(-L, 2.96, r, 3.14), purple)]
        if cab:  # 窗下色帶在駕駛室後面往下彎，接到車頭的斜紋
            a = door[0] - .5; out.append(Shape([(-L, b0), (a - 1.0, b0), *bez([(a - 1.0, b0), (a - .2, b0), (a + .2, 1.12), (r, 1.18)], 9)[1:], (r, 1.29), *bez([(r, 1.29), (a + .3, 1.34), (a, b1), (a - .8, b1)], 9)[1:], (-L, b1)], hue))
        else:
            out.append(Shape(rect(-L, b0, L, b1), hue))
        if S.get('gold'):
            out.append(Shape(rect(-L, b1 + .035, r - 1.7 if cab else L, b1 + .06), M('#c9a24a', PAINT))); out.append(Shape(rect(-L, b1 + .075, r - 1.7 if cab else L, b1 + .13), M('#c3b2dc', PAINT)))
        return out + ([Shape(rrect(door[0], 1.98, door[1], 2.0, .05), RUBBER, .010), Shape(rrect(door[0], 1.98, door[1] - .03, 1.97, .04), steel, .016, RUBBER), Shape(rrect(door[0], 2.42, .34, .84, .06), RUBBER, .018), Shape(rrect(door[0], 2.42, .29, .79, .04), CABPANE, .03, RUBBER)] if cab else [])
    nose = tymc_face(car, prof, r, L, silver, hue, S) if cab else None
    shell(car, prof, L, r, steel, doors, S['dw'], (1.0, 2.94), (S['pw'], 1.92, 2.80), win, (1.90, 2.82), belts, bands=[(b0, b1, hue)] + ([(b1 + .035, b1 + .06, M('#c9a24a', PAINT)), (b1 + .075, b1 + .13, M('#c3b2dc', PAINT))] if S.get('gold') else []), d=-.03, frame=(M('#c3c7c8', STEEL), .035), wr=.16, pr=.12, roof=M('#a8a69e', RIBTOP),
          floor=1.145, nose=nose, glassY=(1.80, 3.12), front=r - .85 if cab else None, cabs=[(door[0], .34)] if cab else [], cabY=2.42, cabH=.84, ends=(-1,) if cab else (-1, 1), gap=.21, gear=dict(z=[6.75 - (.1 if cab else 0), -6.85], R=.425, axle=2.1, rail=1.435),
          seams=[] if lod else [[(-L, 1.76), (r - .9 if cab else L, 1.76)]], under_=[(.8, 2.2, .52, .6, 'doors'), (-1.6, 1.7, .52, .6, 'vent'), (2.9, 1.2, .5, .5, 'fan'), (-3.4, 1.2, .5, .5, 'tank')])
    car.group = '車頂'; tan = M('#8c7f68', MATTE)
    for z in (L - 2.3 if cab else L - 1.6, 1.3, -L + 1.6):  # 車頂的進風格柵，左右各兩片
        for e in (-1, 1):
            at = lambda u, v, d: np.array((u, float(np.ravel(prof.top(u))[0]) + d, v)); pad = lambda z0, z1, h, m, q=0.: car.prism([(e * (.47 + q + (.155 - q / 2) * i), z0) for i in range(5)] + [(e * (1.09 - q - (.155 - q / 2) * i), z1) for i in range(5)], at, -.01, h, m)  # 順著車頂的弧度貼
            pad(z - .625, z + .625, .022, tan)
            if car.fine:
                for i in range(9):
                    pad(z - .545 + i * .13, z - .495 + i * .13, .034, DARK, .03)
    if car.fine:
        for z in np.arange(-L + .3, r, 2.4):  # 車頂的橫向接縫壓條
            for a, b in zip(np.linspace(-1.2, 1.2, 7), np.linspace(-1.2, 1.2, 7)[1:]):
                p, q = (np.array((x, float(np.ravel(prof.top(x))[0]) + .008, z)) for x in (a, b)); car.rod(p, q, .014, M('#bab8b0', PAINT), 5)
    car.group = '車底'
    if cab:
        coupler(car, .58, L + .02, 'tight')
    return car


def tymc_face(car, prof, r, L, silver, hue, S):
    car.group = '車頭'; F = lambda x, y: L - .02 - .10 * np.maximum(0, y - 1.5) - .10 * np.maximum(0, y - 2.7) ** 1.6 - .30 * (np.abs(x) / 1.45) ** 2.4; nose = Blunt(prof, r, F, .13, .17); X = np.linspace(-1.6, 1.6, 21)
    hem = lambda x: 1.60 + .30 * (min(1, max(0, abs(x) - .45) / 1.0)) ** 1.0; frame = [(x, hem(x)) for x in X] + [(1.6, 3.7), (-1.6, 3.7)]
    G = [Shape(frame, hue)]
    if car.fine:
        G += [seam([(-.48, .92), (-.48, 2.92), (.48, 2.92), (.48, .92), (-.48, .92)], RUBBER, .016, 1.)]
    G += [Shape(rrect(0, 2.32, .42, .78, .07), RUBBER, .003), Shape(rrect(0, 2.32, .33, .69, .05), CABPANE, .014, RUBBER), Shape(rrect(0, 3.12, .74, .28, .04), RUBBER, .004), Shape(rrect(0, 3.12, .66, .21, .02), M('#ffffff', SIGN), .012, uv=True)]
    for e in (-1, 1):
        w = [(e * x, y) for x, y in [(.60, 1.72), (1.34, 1.93), (1.35, 2.35), *bez([(1.35, 2.35), (1.33, 2.85), (1.20, 3.05), (.95, 3.16)], 8)[1:], (.60, 3.20)]]; G += [Shape(w, RUBBER, .003), Shape(inset(w, .035), CABPANE, .014, RUBBER)]
        h = [(e * x, y) for x, y in rounded([(1.36, 1.66, .02), (.86, 1.52, .1), (.64, 1.40, .04), (.67, 1.13, .04), (1.04, 1.24, .15), (1.26, 1.42, .1)], .05)]; G.append(Shape([(e * x, y) for x, y in [(1.30, 1.44), (1.04, 1.22), (.66, 1.12), (.60, .93), (.80, .95), (1.12, 1.12), (1.33, 1.36)]], M('#eef0f0', PAINT), .001))
        G.append(Shape([(e * x, y) for x, y in [(1.6, 1.30), (1.30, 1.22), (1.0, 1.02), (.82, .94), (.98, .94), (1.30, 1.12), (1.6, 1.19)]], hue)); G += [Shape(h, RUBBER, .004), Shape(inset(h, .02), M('#23272c', GLOSS), .03, M('#30363b', MATTE))]
    T = [Shape(nose.band(1.90, prof.H - .3, e), hue) for e in (-1, 1)] + [Shape(nose.band(1.18, 1.29, e), hue) for e in (-1, 1)] + [Shape(rect(nose.at_y(3.0, -1), 0, nose.at_y(3.0, 1), 1), hue)]
    nose.build(car, silver, G, T, grid=.11)
    for e in (-1, 1):
        lamp(car, nose.face, e * .86, 1.36, .088, HEAD, .02); lamp(car, nose.face, e * 1.08, 1.43, .070, TAIL, .02, M('#7a7f82', METAL)); wiper(car, nose.face, (e * .98, 1.66), (e * .86, 2.35), .62, -.04 * e)
        lamp(car, nose.face, e * 1.25, 1.76, .026, DARK, -.01, None)
        # 兩側往下延伸的銀色下擺
        P = [(e * 1.02, float(F(1.02, 1)) - .03), (e * 1.34, float(F(1.34, 1)) - .10), (e * 1.47, r - .02), (e * 1.47, r - .5)]
        apron(car, P, [.44] * 4, .90, silver)
    buffer(car, r, F, .76, 2, 1.02); car.box(-.72, .60, L - .30, .26, .28, .2, M('#c9c5b0', PAINT), .01); hose(car, (.3, .58, L - .1), (.62, .70, L - .3), .018, .14)
    return nose


def pairs(cs, w, g, more=()):
    return lambda L: [(c + e * (w + g) / 2, w) for c in cs for e in (-1, 1)] + list(more)


TY = {
    'tymcl': dict(hue='#2456c8', band=(1.22, 1.56), gold=True, n=3, pitch=6.015, dw=1.4, pw=.42, win=pairs((3.0, -3.0), 1.28, .24, [(8.55, 1.5), (-8.55, 1.5)])),
    'tymce': dict(hue='#a763c4', band=(1.40, 1.72), n=2, pitch=6.9, dw=1.1, pw=.34, win=pairs((4.2, 1.4, -1.4, -4.2), 1.14, .22, [(9.0, .8), (-9.0, .8)])),
}
MODELS = {'krtc': {k: (lambda lod, k=k: krtc(k, lod)) for k in ('cab', 'mid')}, **{n: {k: (lambda lod, k=k, S=S: tymc(k, lod, S)) for k in ('cab', 'mid')} for n, S in TY.items()}}
