"""各款共用的零件：窗、門、車頂、車底、連結器、折棚。尺寸由各車款給。"""
from kit import *


# ════════ 側牆上的窗與門（輪廓座標是 z、y）════════
def window(z, y, w, h, r=.09, gum=.028, depth=.014, frame=None, glass=PANE, n=5, rubber=RUBBER):
    """一扇窗：可加一圈鋁框，黑膠條，玻璃往內凹。"""
    out = []
    if frame:
        out.append(Shape(rrect(z, y, w + 2 * frame[1], h + 2 * frame[1], r + frame[1], n), frame[0], -.004))
    return out + [Shape(rrect(z, y, w, h, r, n), rubber, .003), Shape(rrect(z, y, w - 2 * gum, h - 2 * gum, max(.01, r - gum), n), glass, depth, rubber)]


def doors(car, z, y0, y1, w, leaf, pane=None, depth=.035, seam=.014, frame=None, bands=(), sill=None, single=False, pr=.08, gum=.026, split=None):
    """一處車門。leaf 是門扇的材質；pane=(寬, 下緣, 上緣) 是每扇門的玻璃；bands 是門上的色帶 [(y0,y1,材質)]。"""
    c, out = (y0 + y1) / 2, []
    if frame:
        out.append(Shape(rect(z - w / 2 - frame[1], y0, z + w / 2 + frame[1], y1 + frame[1]), frame[0], -.006))
    out.append(Shape(rect(z - w / 2, y0, z + w / 2, y1), RUBBER, depth * .5, RUBBER))
    leaves = [(z - w / 2 + .012, z + w / 2 - .012)] if single else [(z - w / 2 + .012, z - seam / 2), (z + seam / 2, z + w / 2 - .012)]
    for a, b in leaves:
        out.append(Shape(rect(a, y0 + .01, b, y1 - .012), leaf, depth, RUBBER))
        for lo, hi, m in bands:
            out.append(Shape(rect(a, max(lo, y0 + .01), b, min(hi, y1 - .012)), m, depth, RUBBER))
        if pane:
            pw, lo, hi = pane; m = (a + b) / 2; out += [Shape(rrect(m, (lo + hi) / 2, pw, hi - lo, pr), RUBBER, depth + .002), Shape(rrect(m, (lo + hi) / 2, pw - 2 * gum, hi - lo - 2 * gum, max(.01, pr - gum)), LEAFPANE, depth + .012, RUBBER)]
    if sill:
        out.append(Shape(rect(z - w / 2, y0 - .035, z + w / 2, y0), sill, -.012))
    return out


def seam(path, base, w=.007, k=.42):
    """鈑件接縫。遠了自動淡掉。"""
    return Shape(strip(path, w), base.dim(k, True), .0)


def frame(z, y, w, h, r, t, mat, d=0., n=4):
    """只有框線的圓角矩形（檢修門、面板縫），裡面用 mat 補回。"""
    return [Shape(rrect(z, y, w, h, r, n), mat.dim(.42, True), d), Shape(rrect(z, y, w - 2 * t, h - 2 * t, max(.004, r - t), n), mat, d)]


def on_side(prof, e, z, y):
    """側牆上某點的擺放函式：u 沿車長（從外面看往右）、v 往上、d 離牆多遠。"""
    s = prof.side(e)

    def f(u, v, d=0):
        P, N = s(np.array([z - e * u]), np.array([y + v])); return P[0] + N[0] * (d + .0015)
    return f


def on_front(surf, x, y):
    def f(u, v, d=0):
        P, N = surf(np.array([x + u]), np.array([y + v])); return P[0] + N[0] * (d + .0015)
    return f


# ════════ 車頂 ════════
def ac(car, z, y, w, h, l, mat, r=.12, fans=2, grille='side', dark=DARK):
    """車頂冷氣：圓角箱、側面百葉、上面的風扇網。y 是底。"""
    car.group = '車頂'
    car.rbox(0, y + h / 2, z, w, h, l, r, mat)
    if car.lod:
        return
    if grille == 'side':
        n = int((l - .5) / .42)
        for e in (-1, 1):
            for i in range(n):
                q = z + (i - (n - 1) / 2) * .42; car.box(e * (w / 2 + .002), y + h * .45, q, .012, h * .42, .34, dark)
                for j in range(4):
                    car.box(e * (w / 2 + .012), y + h * (.3 + .1 * j), q, .016, .012, .34, mat, omit='-x' if e > 0 else '+x')
    for i in range(fans):
        q = z + (i - (fans - 1) / 2) * l / max(fans, 1) * .82; R = min(w * .3, l / max(fans, 1) * .36)
        car.lathe((0, y + h, q), (0, 1, 0), [(R + .03, 0), (R + .03, .02), (R, .025), (R, .004)], mat, 28); car.lathe((0, y + h, q), (0, 1, 0), [(0, .006), (R, .006)], dark, 28)
        for k in range(1, 4):
            car.lathe((0, y + h, q), (0, 1, 0), [(R * k / 4 - .008, .018), (R * k / 4 + .008, .018)], IRON, 24)
        for k in range(6):
            a = TAU * k / 6; car.box(math.cos(a) * R * .5, y + h + .016, q + math.sin(a) * R * .5, abs(math.cos(a)) * R + .012, .008, abs(math.sin(a)) * R + .012, IRON) if k % 3 == 0 else car.rod((0, y + h + .016, q), (math.cos(a) * R, y + h + .016, q + math.sin(a) * R), .006, IRON, 4)


def louvre(car, x, y, z, e, w, h, n, mat, dark=DARK, deep=.02, vertical=False):
    """側面的百葉：框、凹進去的黑底、一片片葉片。w 沿車長。"""
    car.box(x, y, z, .01, h, w, dark)
    if car.lod:
        return
    t = .02
    for q in (-1, 1):
        car.box(x + e * .008, y + q * (h / 2 + t / 2), z, .02, t, w + 2 * t, mat); car.box(x + e * .008, y, z + q * (w / 2 + t / 2), .02, h, t, mat)
    for i in range(n):
        if vertical:
            car.box(x + e * .01, y, z + (i + .5 - n / 2) * w / n, .014, h, w / n * .42, mat, omit='+y,-y')
        else:
            yy = y + (i + .5 - n / 2) * h / n; a = h / n * .38
            car.quad((x + e * .004, yy + a, z - w / 2), (x + e * .004, yy + a, z + w / 2), (x + e * deep, yy - a, z + w / 2), (x + e * deep, yy - a, z - w / 2), mat, (e * .8, .6, 0))


def panto(car, z, y, up=1, arm=1, wide=1.6, mat=M('#5b6266', METAL), h=1.05):
    """單臂集電弓。up 是頂到多高，arm 是膝蓋朝向 ±1。"""
    car.group = '車頂'; B = car.box
    for e in (-1, 1):
        B(e * .5, y + .12, z, .07, .06, 1.5, mat, .01); B(0, y + .12, z + e * .62, 1.0, .06, .07, mat, .01)
        for q in (-.55, .55):
            car.lathe((e * .5, y - .06, z + q), (0, 1, 0), [(.05, 0), (.075, .03), (.05, .05), (.075, .08), (.05, .1), (.06, .16)], M('#7a4a32', GLOSS), 12)
    knee, foot, head = (0, y + .16 + h * .36, z + arm * .72), (0, y + .18, z - arm * .42), (0, y + .16 + h, z - arm * .12)
    car.rod(foot, knee, .055, mat, 10, .04); car.rod((.16, y + .18, z - arm * .25), (.07, knee[1] - .05, knee[2] + arm * .04), .016, mat, 6)
    for e in (-1, 1):
        car.rod(knee, (e * .28, head[1] - .04, head[2]), .024, mat, 8)
    car.rod((-.42, head[1] - .04, head[2]), (.42, head[1] - .04, head[2]), .02, mat, 8)
    for q in (-.16, .16):
        car.tube([(-wide / 2, head[1] - .16, head[2] + q), (-wide / 2 + .22, head[1] + .02, head[2] + q), (wide / 2 - .22, head[1] + .02, head[2] + q), (wide / 2, head[1] - .16, head[2] + q)], .016, mat, 6, .12); B(0, head[1] + .035, head[2] + q, wide - .56, .022, .04, M('#2a2d2f', MATTE))
    for e in (-1, 1):
        B(e * .42, head[1] - .02, head[2], .03, .05, .36, mat)


# ════════ 車底 ════════
def under(car, list_, half, top, mat=M('#4a5053', MATTE)):
    """車底設備箱：[(z, 長, 高, 離中線多寬, 樣式, 只在哪一側 0/±1)]，top 是吊掛的高度。"""
    car.group = '車底'
    for it in list_:
        z, l, h, w, kind = it[:5]; sides = (it[5],) if len(it) > 5 and it[5] else (-1, 1); m = it[6] if len(it) > 6 else mat
        for e in sides:
            x = e * (half - w / 2 - .03); y = top - h / 2; X = x + e * w / 2
            if kind == 'tank':
                r = h / 2; car.lathe((x, y, z - l / 2), (0, 0, 1), [(0, 0), (r * .6, .01), (r * .92, r * .28), (r, r * .5), (r, l - r * .5), (r * .92, l - r * .28), (r * .6, l - .01), (0, l)], m, 20)
                for q in (-.3, .3):
                    car.box(x, y + h * .1, z + q * l, h * 1.04, h * .9, .04, IRON)
                continue
            car.box(x, y, z, w, h, l, m, .018)
            if car.lod:
                continue
            if kind == 'vent':
                louvre(car, X + e * .004, y, z, e, l * .86, h * .72, max(4, round(h / .055)), m)
            elif kind == 'doors':
                k = max(1, round(l / .7))
                for i in range(k):
                    q = z + (i + .5 - k / 2) * l / k; car.box(X + e * .008, y, q, .016, h * .84, l / k - .05, m, .006); car.box(X + e * .022, y + h * .18, q - e * (l / k * .32), .02, .1, .035, STEELY, .004); car.box(X + e * .02, y - h * .3, q, .012, .05, .16, M('#d9c14a', MATTE, .8))
            elif kind == 'fins':
                k = round(l / .07)
                for i in range(k):
                    car.box(X + e * .03, y, z + (i + .5 - k / 2) * l / k, .06, h * .86, .014, m, omit='-x' if e > 0 else '+x')
            elif kind == 'fan':
                R = min(h, l) * .36; car.lathe((X, y, z), (e, 0, 0), [(R + .03, 0), (R + .03, .03), (R, .03), (R, .005)], m, 24); car.lathe((X, y, z), (e, 0, 0), [(0, .008), (R, .008)], DARK, 24)
                for q in range(1, 4):
                    car.lathe((X, y, z), (e, 0, 0), [(R * q / 4 - .006, .026), (R * q / 4 + .006, .026)], STEELY, 24)
            for q in (-.42, .42):
                car.box(x + e * w * .2, top + .04, z + q * l, w * .4, .1, .05, IRON)


def chassis(car, prof, z0, z1, mat=DARK, drop=.12, pipes=True):
    """車底板與兩側的縱梁、管線。"""
    car.group = '車底'; w, y = prof.half[0][0], prof.y0
    car.quad((-w, y + .004, z0), (w, y + .004, z0), (w, y + .004, z1), (-w, y + .004, z1), mat, (0, -1, 0))
    for e in (-1, 1):
        car.box(e * .52, y - drop / 2, (z0 + z1) / 2, .16, drop, z1 - z0 - .3, mat)
        if pipes and car.fine:
            for q, r in ((.78, .022), (.84, .015)):
                car.tube([(e * q, y - .06, z0 + .4), (e * q, y - .06, z1 - .4)], r, IRON, 6)


def apron(car, P, lo, hi, mat, inner=DARK, t=.02):
    """兩側往下的裙板：有厚度的一片。P 是從前往後的 (x, z)，lo 是每一點的下緣。"""
    P = np.array(P, float); e = 1 if P[:, 0].sum() > 0 else -1; d = np.gradient(P, axis=0); n = np.stack([-d[:, 1] * e, d[:, 0] * e], 1) * e; n /= np.linalg.norm(n, axis=1, keepdims=True); n *= np.where(n[:, :1] * e < 0, -1, 1); Q = P - n * t; at = lambda q, y: (q[0], y, q[1])
    for i in range(len(P) - 1):
        a, b, c, g = P[i], P[i + 1], Q[i], Q[i + 1]; f = np.array((-(b - a)[1], (b - a)[0])); f = f if np.dot(f, n[i] + n[i + 1]) > 0 else -f; f /= np.linalg.norm(f)
        car.quad(at(a, lo[i]), at(b, lo[i + 1]), at(b, hi), at(a, hi), mat, (f[0], 0, f[1])); car.quad(at(c, lo[i]), at(g, lo[i + 1]), at(g, hi), at(c, hi), inner, (-f[0], 0, -f[1]))
        car.quad(at(a, lo[i]), at(b, lo[i + 1]), at(g, lo[i + 1]), at(c, lo[i]), inner, (0, -1, 0)); car.quad(at(a, hi), at(b, hi), at(g, hi), at(c, hi), inner, (0, 1, 0))
    for i, j in ((0, 1), (-1, -2)):
        f = P[i] - P[j]; f /= np.linalg.norm(f); car.quad(at(P[i], lo[i]), at(Q[i], lo[i]), at(Q[i], hi), at(P[i], hi), mat, (f[0], 0, f[1]))


def bellows(car, z, d, gap, y0, y1, w, mat=M('#33383b', CLOTH), folds=5, r=.12, inner=None):
    """車廂之間的折棚：半個縫長，一摺一摺往外鼓。d 是朝向 ±1。"""
    car.group = '折棚'; ring = rrect(0, (y0 + y1) / 2, w, y1 - y0, r, 4 if car.fine else 1); nr = [np.array(p) - (0, (y0 + y1) / 2) for p in ring]; nr = [p / np.linalg.norm(p) for p in nr]; k = folds if car.fine else 1
    rows = [(0, 0)]
    for i in range(k):
        rows += [(gap * (i + .5) / k, .045 if car.fine else 0), (gap * (i + 1) / k, 0)]
    m = len(ring)
    for (a, ha), (b, hb) in zip(rows, rows[1:]):
        P, N, F = [], [], []; sl = (ha - hb) / (b - a or 1)
        for p, n in zip(ring, nr):
            P += [(p[0] + n[0] * ha, p[1] + n[1] * ha, z + d * a), (p[0] + n[0] * hb, p[1] + n[1] * hb, z + d * b)]; N += [(n[0], n[1], d * sl)] * 2
        for j in range(m):
            q = (j + 1) % m; F += [[2 * j, 2 * q, 2 * q + 1], [2 * j, 2 * q + 1, 2 * j + 1]]
        car.add(P, N, F, mat.dim(1 if hb > ha else .72))
    c = np.mean(ring, 0); m = len(ring); car.add([(p[0] + (c[0] - p[0]) * .012, p[1] + (c[1] - p[1]) * .012, z + d * (gap - .002)) for p in ring], [(0, 0, d)] * m, [[0, j, j + 1] for j in range(1, m - 1)], DARK)  # 折棚裡面是暗的，不能看穿


def coupler(car, y, z, kind='tight', d=1):
    """連結器。tight 密著式、knuckle 自動、link 中間車的棒狀。z 是車端面。"""
    car.group = '連結器'; B = car.box; m = M('#4c5255', METAL)
    if kind == 'link':
        B(0, y, z, .16, .16, .9, IRON, .03); B(0, y, z, .3, .24, .16, IRON, .03); return
    B(0, y, z - d * .3, .2, .2, .7, IRON, .03); B(0, y + .02, z - d * .55, .5, .3, .12, IRON, .02)
    if kind == 'tight':
        B(0, y, z + d * .12, .36, .34, .26, m, .035); B(-.07, y, z + d * .29, .13, .2, .12, M('#767d80', METAL), .03); car.lathe((.09, y, z + d * .24), (0, 0, d), [(.085, 0), (.085, .012), (.045, .015), (.045, -.02)], DARK, 16)
        B(0, y + .21, z + d * .1, .3, .09, .2, m, .02); B(0, y - .24, z + d * .02, .34, .12, .22, IRON, .02)
        for e in (-1, 1):
            car.lathe((e * .1, y + .22, z + d * .19), (0, 0, d), [(0, .02), (.03, .02), (.034, 0)], STEELY, 10)
    else:
        B(0, y, z + d * .06, .26, .3, .2, m, .03); B(-.1, y, z + d * .22, .1, .3, .22, m, .035); B(.09, y, z + d * .2, .13, .24, .12, m, .035); B(.03, y, z + d * .31, .13, .26, .09, M('#767d80', METAL), .03); car.rod((.2, y + .16, z + d * .05), (.62, y + .05, z + d * .04), .014, STEELY, 6)


def hose(car, a, b, r=.018, sag=.16, mat=RUBBER):
    a, b = np.array(a, float), np.array(b, float); car.tube([a, a * .75 + b * .25 - (0, sag * .75, 0), a * .5 + b * .5 - (0, sag, 0), a * .25 + b * .75 - (0, sag * .75, 0), b], r, mat, 7, .12)


def rail_guard(car, z, d, half=.72, lo=.13, y=.55, mat=IRON):
    """車頭最前面的排障框：兩支腳加橫桿。"""
    car.group = '車底'
    for e in (-1, 1):
        car.box(e * half, (lo + y) / 2, z, .05, y - lo, .09, mat, .01)
    car.box(0, lo + .06, z + d * .02, 2 * half + .1, .1, .05, mat, .01)


def handrail(car, a, b, n, off=.05, r=.012, mat=ALU):
    a, b, n = (np.array(q, float) for q in (a, b, n)); car.tube([a, a + n * off, b + n * off, b], r, mat, 7, .04)


def wiper(car, surf, pivot, tip, blade=.62, tilt=0, mat=RUBBER):
    """雨刷：支點、臂、刮片。surf(x,y) 給玻璃面。"""
    if car.lod:
        return
    at = lambda p, d: (lambda P, N: P[0] + N[0] * d)(*surf(np.array([p[0]]), np.array([p[1]]))); a, b = np.array(pivot, float), np.array(tip, float); u = (b - a) / np.linalg.norm(b - a); w = np.array((u[0] * math.cos(tilt) - u[1] * math.sin(tilt), u[0] * math.sin(tilt) + u[1] * math.cos(tilt)))
    car.lathe(at(a, 0), surf(np.array([a[0]]), np.array([a[1]]))[1][0], [(.035, 0), (.035, .03), (0, .04)], mat, 12)
    car.tube([at(a, .03), at((a + b) / 2, .055), at(b, .035)], .009, mat, 6)
    k = 5; car.tube([at(b + w * blade * (i / k - .5), .022) for i in range(k + 1)], .011, mat, 5)


def lamp(car, surf, x, y, r, kind=HEAD, depth=.03, ring=ALU, cone=True):
    """一顆圓燈：外圈、反光碗、燈片。"""
    P, N = surf(np.array([x]), np.array([y])); o, n = P[0] - N[0] * depth, N[0]
    k = depth + .004 if abs(depth - .006) < .0035 else .006  # 燈片不能跟烤漆同一個深度
    if k > depth + .002 and not ring:  # 凸出來的燈片補側面
        car.lathe(P[0], n, [(r * .985, -.02), (r * .985, k - depth - .0005)], DARK, 22)
    if ring:
        car.lathe(o, n, [(r * 1.14, 0), (r * 1.14, max(.012, depth * .5)), (r * 1.0, max(.014, depth * .55)), (r * .96, .004)], ring, 22)
    mat = kind if isinstance(kind, Mat) else M('#ffffff', kind); car.disc(o + n * k, n, r * .97, mat, 22)
    if mat.m in (HEAD, TAIL):
        car.info.setdefault('lamps', []).append([kind, *[round(float(v), 3) for v in o + n * .03], round(r, 3)])


# ════════ 給執行端的資料 ════════
def finish(car, prof, *, L, r, base, doors=(), dw=0., doorY=(1.2, 3.), glass=(), cy=2.3, ch=.9, round_=.1, doorGlass=(), doorGlassY=(0, 0), cabs=(), cabY=2.4, cabH=.9, front=None, back=None, nose=None, glassY=(2., 2.9), **more):
    """門窗、斷面、車頭形狀整理成一份，車外看進去的客室就照這份開洞。glass 與 cabs 是 [中心 z, 寬]，doorGlass 是 [起, 迄]。"""
    R = lambda v: {k: R(a) for k, a in v.items()} if isinstance(v, dict) else [R(a) for a in v] if isinstance(v, (list, tuple, np.ndarray)) else round(float(v), 4) if not isinstance(v, (str, bool, type(None))) else v
    h = prof.half; keep = [0] + [i for i in range(1, len(h) - 1) if np.linalg.norm(h[i] - h[i - 1]) > 1e-3] + [len(h) - 1]
    lamps = car.info.get('lamps', []); car.info = {k: R(v) for k, v in dict(L=L, r=r, base=base, width=prof.W, prof=[[h[i][1], h[i][0]] for i in keep], doors=sorted(doors), dw=dw, doorY=doorY, glass=sorted(glass), cy=cy, ch=ch, round=round_, doorGlass=sorted(doorGlass), doorGlassY=doorGlassY, cabs=cabs, cabY=cabY, cabH=cabH, front=L - .12 if front is None else front, back=-L + .12 if back is None else back, **more).items()}
    car.info['lamps'] = lamps
    if nose is not None:
        ys = np.linspace(prof.y0 + .03, prof.H - .06, 18); car.info['nose'] = nose.table(ys); car.info['glassY'] = R(list(glassY))


def shell(car, prof, L, r, base, doors, dw, dy, pane, win, wy, belts=None, over=None, leaf=None, bands=(), d=.03, dframe=None, gum=(.03, .016), frame=None, wr=.1, pr=.08, single=False, cabs=(), cabY=2.4, cabH=.9, floor=None, roof=None, tops=(), ends=(-1,), endmat=None, seams=(), sill=None, gap=.2, link=.62, under_=(), nose=None, glassY=(2., 2.9), front=None, back=None, empty=False, rear=None, **more):
    """一節車身：側牆（色塊 belts(e) → 車窗 → 車門 → over(e)）、車頂、車底、車端，最後整理成執行端的資料。
    dy 是門的（下緣, 上緣），pane 是每扇門玻璃（寬, 下緣, 上緣），win 是 [(中心 z, 寬)]，wy 是窗的（下緣, 上緣）。"""
    call = lambda f, e: list(f(e)) if callable(f) else list(f or ()); lo, hi = wy

    def shapes(e):
        out = call(belts, e)
        if car.fine:
            for q in seams:
                out.append(seam(q if isinstance(q, list) else [(q, prof.y0 + .02), (q, prof.eave - .02)], base))
        for z, w in win:
            out += window(z, (lo + hi) / 2, w, hi - lo, wr, *gum, frame)
        for z in doors:
            out += doors_(car, z, *dy, dw, leaf or base, pane, d, .014, dframe, bands(z) if callable(bands) else bands, sill, single, pr)
        return out + call(over, e)
    z0 = -L if rear is None else rear  # 兩端都有駕駛室時，側牆從後面的車頭根部開始
    r1 = min(r, getattr(car, 'cut', r)); z0 = z0 if rear is None else max(z0, -r1); car.prof = prof
    walls(car, prof, z0, r1, shapes, base)
    car.group = '車頂'; roof_(car, prof, z0, r1, roof or base, tops)
    chassis(car, prof, -L if rear is None else rear, r)
    if under_:
        under(car, under_, prof.half[0][0] - .04, prof.y0 + .02)
    for e in ends:
        tail(car, prof, e * L, e, endmat or base, [Shape(rrect(0, prof.y0 + 1.12, 1.24, 2.02, .08), DARK, .05, RUBBER)] + [Shape(rrect(q * (prof.W / 2 - .42), prof.y0 + 1.5, .34, .8, .05), PANE, .012, RUBBER) for q in (-1, 1) if prof.W > 2.6])
        bellows(car, e * L, e, gap, prof.y0 + .06, prof.y0 + 2.2, 1.44, r=.1); coupler(car, link, e * (L + gap * .9), 'link', e)
    if nose is not None and not empty:  # 駕駛室：側窗照畫出來的玻璃開洞，隔板在乘務員門後面
        last = max([z + dw / 2 for z in doors] + [z + w / 2 for z, w in win] + [0]); box = [(*np.min(s.p, 0), *np.max(s.p, 0)) for s in shapes(1) if s.mat.m & 63 == CGLASS]; box = [b for b in box if b[0] > last]
        if not cabs and box:
            cabs = [((a + c) / 2, c - a, (b + d_) / 2, d_ - b) for a, b, c, d_ in sorted(box)]; cabY, cabH = cabs[-1][2:]
        if box:
            front = max(last + .12, min([9e9 if front is None else front, nose.table([glassY[0]])[0][1] - 1.35] + [b[0] - .17 for b in box]))
    q = [(z - dw / 2 + .012, z + dw / 2 - .012) for z in doors] if single else [p for z in doors for p in ((z - dw / 2 + .012, z - .007), (z + .007, z + dw / 2 - .012))]
    finish(car, prof, L=L, r=r, base=floor if floor is not None else dy[0], doors=doors, dw=dw, doorY=(dy[0], dy[1]), glass=win, cy=(lo + hi) / 2, ch=hi - lo, round_=wr, doorGlass=[((a + b - pane[0]) / 2, (a + b + pane[0]) / 2) for a, b in q] if pane else [], doorGlassY=pane[1:] if pane else (0, 0), cabs=cabs, cabY=cabY, cabH=cabH, front=front, back=back, nose=nose, glassY=glassY, **({'empty': True} if empty else {}), **more)
    return car


doors_, roof_ = doors, roof
