"""台鐵柴聯車：DR1000、DR3100、DR3000、DR2800、DR2700。平頭、中間貫通門，黃橘車頭（DR2700 是整片不鏽鋼）。"""
from commuter import *

YOLK, PERS = M('#f5b71c', PAINT), M('#ec5f2a', PAINT)
RIBS = M('#b4b8b8', RIB)
LIDD = M('#6d6e6e', ROOF)
SOOT = M('#4a4948', PAINT)


def around(car, fn):
    """做好一端之後整組轉半圈，變成車尾那一端。"""
    k, m = len(car.P), len(car.info.get('lamps', [])); fn(); t = np.array((-1., 1., -1.))
    for i in range(k, len(car.P)):
        car.P[i] = car.P[i] * t; car.N[i] = car.N[i] * t
    for l in car.info.get('lamps', [])[m:]:
        l[1], l[3] = -l[1], -l[3]


def livery(S, Y, z0=None, z1=None):
    """黃底、橘色車頂緣、腰線、下緣。車頭正面、轉角、側面共用同一組高度。"""
    o = S['org']; return [(Y(S['brow']), 9, o), (Y(1.81), Y(2.01), o), (0, Y(1.09), o)]


def dr_front(car, prof, r, L, S):
    """mono：窗連著上面的頭燈、門框是一片黃板（DR1000、DR3100）；duo：橡膠幌框、車頂雙燈（DR2700～3000）。"""
    car.group = '車頭'; k = (prof.H - .93) / 2.76; Y = lambda y: .93 + (y - .93) * k; X = lambda x: x * prof.W / 2.9; mono = S['mono']; W, org = S['face'], S['org']
    F = lambda x, y: L - .02 - .05 * np.maximum(0, y - 2.2) ** 1.4 - .10 * (np.abs(x) / 1.4) ** 2.2; nose = Blunt(prof, r, F, .13, .16); G, T = [], []
    if org:
        for a, b, m in livery(S, Y):
            G.append(Shape(rect(-1.6, a, 1.6, min(b, 3.9)), m)); T += [Shape(rect(nose.at_y(a, -1), 0, nose.at_y(a, 1), 1), m)] if b == 9 else [Shape(nose.band(max(a, prof.y0), b, e), m) for e in (-1, 1)]
        for e in (-1, 1):  # 斜紋：橘色寬帶往下收到貫通門旁，中間夾一條黃
            q = lambda P: [(e * X(x), Y(y)) for x, y in P]; G += [Shape(q([(.97, 1.83), (.30, 1.83), (.30, .90), (.60, .90), (.60, 1.06)]), org), Shape(q([(.84, 2.012), (.69, 2.012), (.44, 1.60), (.44, 1.33)]), W)]
    elif S.get('rib'):
        G += [Shape(rect(e * .62 if e > 0 else -1.6, 1.12, 1.6 if e > 0 else -.62, 1.98), RIBS) for e in (-1, 1)]; T += [Shape(nose.band(1.12, 1.98, e), RIBS) for e in (-1, 1)]
    if car.fine:
        G += [Shape(rrect(e * X(.60 if mono else .80), Y(3.42), .10, .16, .01), M('#f2d21c', PAINT), .001) for e in (-1, 1)]
    for e in (-1, 1):
        w = rrect(e * X(.85), Y(2.70), X(.81), 1.30 * k, .13) if mono else rrect(e * X(.90), Y(2.63), X(.76), .92 * k, .11); G += [Shape(w, RUBBER, .003), Shape(inset(w, .035), CABPANE, .014, RUBBER)]
    gate(car, F, Y, S); G += gate_shapes(car, Y, S); nose.build(car, W, G, T, grid=.12)
    ty = Y(1.45 if mono else 1.57)
    for e in (-1, 1):
        x = e * X(1.03); P, N = nose.face(np.array([x]), np.array([ty])); q = .075; car.lathe(P[0], N[0], [(q + .055, 0), (q + .055, .024), (q + .02, .036), (q + .004, .02)], W if org else M('#aeb3b4', METAL), 22); lamp(car, nose.face, x, ty, q, TAIL, -.016, None)
        if mono:
            lamp(car, nose.face, e * X(.83), Y(3.17), .088, HEAD, .0, METALLIC)
        if car.fine:  # 標誌燈座與扶手
            car.box(x, ty + .23, float(F(x, ty)) + .02, .035, .12, .03, M('#a5a9aa', METAL), .008); handrail(car, (e * X(1.26), Y(2.0) - .06, float(F(1.26, 2.0)) - .0), (e * X(.98), Y(2.0) - .06, float(F(.98, 2.0))), (0, 0, 1), .04, .009, org or ALU)
        wiper(car, nose.face, (e * X(.60), Y(2.03 if mono else 2.16)), (e * X(.86), Y(2.50)), .52, .10)
    if not mono:
        toplamp(car, F, prof.H - .05, S.get('box', org or W))
    skirt(car, L, S); cables(car, L); return nose


def gate(car, F, Y, S):
    """門框的立體部分。"""
    car.group = '車頭'; z = float(F(0, 2.3))
    if S['mono']:
        car.box(0, Y(1.24), z + .07, .66, .10, .07, M('#6b5f4e', METAL), .02); return
    H, y0, y1, D = .50, Y(1.10), Y(3.34), .15; m = S.get('ring', M('#5b5a57', MATTE)); out, inn = rrect(0, (y0 + y1) / 2, 2 * H, y1 - y0, .22, 6), rrect(0, (y0 + y1) / 2, 2 * H - .15, y1 - y0 - .15, .15, 6)
    n = len(out)
    for i in range(n):  # 一圈圓角橡膠框：外側、前面、內側
        a, b, c, d = out[i], out[(i + 1) % n], inn[(i + 1) % n], inn[i]; v = lambda p, q: np.array((p[0], p[1], z - .06 + q)); car.quad(v(a, D + .06), v(b, D + .06), v(c, D + .06), v(d, D + .06), m, (0, 0, 1))
        for p, q, s in ((a, b, 1), (d, c, -1)):
            t = np.array((q[1] - p[1], p[0] - q[0], 0.)); l = np.linalg.norm(t)
            if l > 1e-6:
                mid = (np.array(p) + q) / 2 - (0, (y0 + y1) / 2); t *= (1 if t[0] * mid[0] + t[1] * mid[1] > 0 else -1) * s / l; car.quad(v(p, 0), v(q, 0), v(q, D + .06), v(p, D + .06), m, t)
    if car.fine:
        for e in (-1, 1):  # 上緣兩側的吊桿彈簧
            car.lathe((e * .56, Y(3.12), z + .05), (0, 1, 0), [(0, 0), (.028, .01), (.028, .22), (0, .23)], M('#4a4a48', METAL), 10); car.rod((e * .56, Y(3.12), z + .05), (e * .48, Y(2.55), z + .10), .009, M('#4a4a48', METAL), 5)


def gate_shapes(car, Y, S):
    """門扇與門窗；mono 的門板另外疊在黃板上。"""
    d = S.get('door', S['face']); out = []
    if S['mono']:
        z = .036; q = lambda p, m, k=0., wall=None: Shape(p, m, k, wall); lift = -.045  # 往外凸的門板
        out = [q(rrect(0, Y(2.255), .90, Y(3.34) - Y(1.17), .03), S['face'], lift, S['face']), Shape(rect(-.35, Y(1.30), .35, Y(3.24)), RUBBER, lift), Shape(rect(-.335, Y(1.315), .335, Y(3.225)), d, lift - .004), Shape(rrect(0, Y(2.55), .44, 1.0 * (Y(2) - Y(1)), .17), RUBBER, lift - .006), Shape(rrect(0, Y(2.55), .37, .93 * (Y(2) - Y(1)), .14), CABPANE, lift + .006, RUBBER)]
    else:
        out = [Shape(rrect(0, Y(2.22), .86, Y(3.27) - Y(1.17), .15), d, .05, DARK), Shape(rrect(0, Y(2.68), .46, .92, .16), RUBBER, .046), Shape(rrect(0, Y(2.68), .39, .85, .13), CABPANE, .058, RUBBER), Shape([(-.34, Y(1.20)), (.34, Y(1.20)), (.30, Y(1.62)), (.20, Y(1.74)), (-.20, Y(1.74)), (-.30, Y(1.62))], M('#2a2b2b', MATTE), .040)]
    return out


def dr(kind, lod, S):
    car = Car(lod); L, both = S['L'], S.get('both'); cab = kind == 'cab'; r = L - .21 if cab else L; W, H = S['W'], S['H']; k = (H - .93) / 2.76; Y = lambda y: .93 + (y - .93) * k; w = W / 2
    prof = Profile([(w - .03, .91), (w, 1.10, 1.), (w, 2.60 * k + .07, 2.), (w - .035, Y(3.05), 1.), (w - .16, Y(3.35), .5), *arch(w - .40, H - .19, H, 8)]); org, yel = S['org'], S['line']; doors, win = S['doors'][kind], S['win'][kind]; lo, hi = S['wy']; nose = dr_front(car, prof, r, L, S) if cab else None
    if both:
        around(car, lambda: dr_front(car, prof, r, L, S))
    bands = [(lo - .20, lo - .06, org), (hi + .07, hi + .14, yel)] if org else []; dy = (1.0, Y(3.06)); back = -r if both else -L; ends = [(r, -1)] * cab + [(-r, 1)] * bool(both); deep = S.get('deep', .34)

    def belts(e):
        out = [Shape(rect(back, a, r, b), RIBS) for a, b in S.get('ribs', [])] if car.fine else []
        out += [Shape(rect(back, a, r, b), m) for a, b, m in bands]
        for z, s in ends if org else ():  # 車頭塗裝包過來的一段
            a, b = sorted((z, z + s * deep)); out += [Shape(rect(a, .92, b, 3.9), S['face'])] + [Shape(rect(a, max(.92, p), b, min(q, 3.9)), m) for p, q, m in livery(S, Y)]
        return out

    def extra(e):
        out = []
        for z, s in ends:
            fr = (M('#aeb3b4', METAL), .018)
            if both:
                out += small(z + s * .62, Y(2.55), .56, .74, .06, fr) + small(z + s * 1.72, (lo + hi) / 2, .86, hi - lo, .09)
            else:
                out += small(z + s * .60, Y(2.52), .46, .74, .06, fr) + crew_door(z + s * 1.32, 1.0, Y(3.0), .60, S['body'], (.30, Y(2.05), Y(2.82)), bands)
        for z in S.get('board', {}).get(kind, []):
            out += led(z, Y(3.21), .72, .15, 0)
        if S.get('hopper') and car.fine:
            out += hoppers(win, lo, hi, .04)
        if car.fine and S['single']:  # 外掛拉門的上軌與拉手
            for z in doors:
                out += [Shape(rect(z - S['dw'] / 2 - .9, dy[1], z + S['dw'] / 2 + .05, dy[1] + .07), M('#8d9294', METAL), -.03), Shape(rrect(z + S['dw'] * .38, 1.95, .035, .17, .012), DARK, -.012)]
        return out
    seams = [[(back + deep * bool(both), y), (r - deep * cab, y)] for y in S.get('beads', [])]
    shell(car, prof, L, r, S['body'], doors, S['dw'], dy, (.44, Y(1.98), Y(2.84)), win, (lo, hi), belts, extra, leaf=S.get('leaf', M('#b3b7b7', STEEL)), d=S.get('sink', .02), gum=(.032, .014), wr=S.get('wr', .12), pr=.13, single=S['single'], bands=bands, frame=S.get('frame'), roof=S.get('roof', LIDD), floor=1.13, nose=nose, front=L - .12, back=back + (.09 if both else .12), ends=() if both else (-1,) if cab else (-1, 1),
          gap=.28, link=.88, gear=dict(z=S['bz'], R=.43, axle=S.get('axle', 2.1), rail=1.067), under_=boxes(-S['bz'][0] + 1.85, S['bz'][0] - 1.85), glassY=(Y(2.1), Y(3.3 if S['mono'] else 3.05)), seams=[] if car.lod else seams, rear=-r if both else None)
    S['top'](car, prof.H, kind); return car


def top_hump(z=(6.0, -6.0), l=3.2):
    """兩座梯形冷氣，中間是消音器與排氣管。"""
    def f(car, H, kind):
        for q in z:
            hump(car, q, H - .08, M('#8b8984', PAINT), 1.9, .40, l)
        car.group = '車頂'
        for q in (-1.5, 1.5):
            car.rbox(0, H + .02, q, 1.10, .36, 1.9, .06, SOOT)
            if car.fine:
                for i in range(5):
                    car.box(0, H + .205, q - .7 + i * .35, .9, .015, .06, DARK)
        if car.fine:
            for e in (-1, 1):
                car.tube([(e * .25, H + .10, -.5), (e * .25, H + .24, -.2), (e * .25, H + .24, .2), (e * .25, H + .10, .5)], .075, SOOT, 10, .12)
    return f


def top_round(car, H, kind):
    """DR2700：鏽棕色長圓罩、散熱風扇與小通風器。"""
    m = M('#7a5445', ROOF); dome(car, 3.2 if kind == 'cab' else 0, H - .06, m, 1.9, .34, 4.6, M('#54392f', MATTE)); car.group = '車頂'
    for z in ((-1.6, -3.8, -6.0, 6.6) if kind == 'cab' else (4.2, 6.6, -4.2, -6.6)):
        car.rbox(0, H + .05, z, .62, .14, .5, .04, m)


D31 = {'cab': [(-6.97, 2.2), (-4.54, 2.2), (-2.1, 2.2), (.33, 2.2), (2.40, 1.55), (4.10, 1.55), (5.72, 1.15)], 'mid': [(-7.01, 2.1), (-4.66, 2.1), (-2.31, 2.1), (.04, 2.1), (2.38, 2.1), (4.45, 1.5), (6.05, 1.5), (7.62, 1.15)]}
D27 = {'cab': [(-7.75 + 1.215 * i, .98) for i in range(12)], 'mid': [(-7.45 + 1.242 * i, 1.0) for i in range(13)]}
BASE = dict(L=9.855, W=2.9, H=3.69, body=SS, face=YOLK, org=PERS, line=M('#f0c21d', PAINT), brow=3.20, mono=False, single=True, dw=.88, wy=(1.92, 2.80), doors={'cab': [7.11, -8.88], 'mid': [8.95, -8.88]}, win=D31, bz=[7.0, -7.0], haz=True, board={'cab': [.33], 'mid': [.04]}, beads=(1.08, 1.24, 1.40, 1.56, 3.06, 3.14), top=top_hump())
S3000 = dict(BASE)
S2800 = dict(BASE, ribs=[(1.02, 1.68), (3.02, 3.16)], beads=())
S3100 = dict(BASE, mono=True, brow=3.38)
S2700 = dict(BASE, face=M('#b5b8b8', STEEL), org=None, rib=True, haz=False, ribs=[(1.02, 1.90), (2.90, 3.16)], beads=(), win=D27, wy=(2.00, 2.78), wr=.03, frame=(M('#c3c7c7', METAL), .030), hopper=True, single=False, sink=.03, ring=M('#a3a8a9', METAL), box=M('#a9adad', METAL), roof=M('#7a5f55', ROOF), top=top_round, board={})
S1000 = dict(BASE, L=9.55, W=2.69, H=3.46, both=True, mono=True, brow=3.38, face=M('#f3bd22', PAINT), org=M('#ea6138', PAINT), doors={'cab': [6.56, -6.56]}, win={'cab': [(z * e, 1.67) for z in (4.91, 3.1, 1.28) for e in (1, -1)]}, dw=.94, wy=(1.86, 2.66), deep=1.10, bz=[6.9, -6.9], axle=2.1, board={'cab': [0]}, beads=(1.08, 1.22, 1.36, 1.50, 2.95), top=top_hump((5.9, -5.9), 3.0))
MODELS = {'dr1000': row(dr, S1000, ('cab',)), 'dr3100': row(dr, S3100, ('cab', 'mid')), 'dr3000': row(dr, S3000, ('cab', 'mid')), 'dr2800': row(dr, S2800, ('cab', 'mid')), 'dr2700': row(dr, S2700, ('cab', 'mid'))}
SIGNS = {k: [{'fg': '#ff4a2a'}] for k in MODELS}
