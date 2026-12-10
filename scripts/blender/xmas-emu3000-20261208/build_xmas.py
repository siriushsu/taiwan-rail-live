"""聖誕燈光列車（xmas-emu3000）：在 EMU3000 的正式車庫資產上加裝飾，另存成三份新資產。

  出貨版（--variant paint，12-09 選定）：三節都是窗下聖誕彩繪（紅色帶、金綠細線、雪花與金星）＋車頂兩側一排稀疏跑馬燈，
  頭車駕駛室頂坐著戴聖誕帽的車長。頭車 xmas-emu3000、中間車 xmas-emu3000-mid、尾車 xmas-emu3000-tail（頭車底車掉頭）。
  --variant full 是 12-08 的滿版（燈串、花環、聖誕樹、禮物、燈牌、便當堆），留著對照。

底車的頂點一個都不動：裝飾接在原本的 drawGroups 後面，所以車門（doors 的 ranges）、車燈、車窗的位置都跟 EMU3000 相同。
裝飾全部收在底車的長寬範圍內（只有往上長高），車庫照車寬定比例，這樣車身大小、輪距、月台停車位都跟 EMU3000 一樣。

會亮會跑的燈是材質名 festoon0～festoon3（四路跑馬燈）與 festoon＋大寫字母（恆亮：出貨版只有車長的號誌燈 festoonG）；亮度公式在 rail-3d/garage-festoon.js。

用法（Blender 附的 python，有 numpy；不需要開 Blender）：
  ~/Applications/Blender-5.2.1.app/Contents/Resources/5.2/python/bin/python3.13 \
      scripts/blender/xmas-emu3000-20261208/build_xmas.py [--out 另存的資料夾]
預設直接寫進 rail-3d/assets/garage-blender-v1/，並把車款登記進 train-garage-catalog.js 與 blender-map-v1/manifest.json 的 models
（--out 試跑時不登記）。同一份輸入每次產出同一份位元組。整套順序見同資料夾的 README.md。
"""
import sys, json, gzip, hashlib, math, argparse
from pathlib import Path
import numpy as np

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
from xmas_geo import X, I, Soup, Caster, lin, unit, grid, lathe, sphere, tube, poly, rbox, prism, star, puffbow, bulb, swag, chaikin, closed_resample

ASSETS = ROOT / 'rail-3d/assets/garage-blender-v1'
UP = np.array([0, 0, 1.])

# 新材質（接在底車的 drawGroups 後面，照這個順序）。顏色是 sRGB 十六進位，寫檔時轉線性。
MATS = {
    'xmaspine':  ('1E5A30', .02, .78, .0),   # 松枝、電線
    'xmasleaf':  ('3F8F3E', .02, .70, .0),   # 聖誕樹亮面、聖誕紅的綠葉
    'xmasred':   ('C4122B', .04, .42, .30),  # 緞帶、聖誕帽、聖誕紅
    'xmasgold':  ('E3AE3D', .85, .30, .20),  # 金球、金緞帶
    'xmaswhite': ('F4F1E8', .0, .92, .0),    # 帽緣毛邊、手套、便當封條
    'xmasskin':  ('F0C49A', .0, .72, .0),
    'xmasnavy':  ('1B2742', .05, .62, .10),  # 制服
    'xmaswood':  ('C99A5E', .0, .68, .05),   # 木片便當盒、木箱
    'xmassteel': ('C8CCD0', .90, .24, .10),  # 不鏽鋼圓便當盒
    'xmaspaint': ('F2C14E', .0, .50, .25),   # 彩繪版：車側的金色細線與星星（漆，不是金屬）
    'festoon0':  ('FF2B20', .0, .28, .60),   # 四路跑馬燈：紅
    'festoon1':  ('FFB21A', .0, .28, .60),   # 黃
    'festoon2':  ('1FD24A', .0, .28, .60),   # 綠
    'festoon3':  ('2F7BFF', .0, .28, .60),   # 藍
    'festoonS':  ('FFD046', .0, .30, .40),   # 恆亮：樹頂的星、花環上的小燈
    'festoonG':  ('35E07A', .0, .30, .40),   # 恆亮：車長手上的綠色號誌燈
    'festoonW':  ('FFE2A0', .0, .35, .30),   # 恆亮：串著燈泡的暖白燈條（夜裡在車頂邊與車裙各拉出一條亮線）
}
FESTOON = {'festoon0': 0, 'festoon1': 1, 'festoon2': 2, 'festoon3': 3, 'festoonS': 'steady', 'festoonG': 'steady', 'festoonW': 'steady'}


def load(asset):
    meta = json.loads((ASSETS / f'{asset}.json').read_text())
    raw = gzip.decompress((ASSETS / f'{asset}.bin.gz').read_bytes())
    assert hashlib.sha256(raw).hexdigest() == meta['mesh']['sha256'], asset
    return meta, np.frombuffer(raw, dtype='<f4').reshape(-1, 6)


def rnd(seed):
    """固定種子的亂數（線性同餘），不靠 numpy 版本。"""
    state = [seed & 0x7fffffff or 1]

    def f():
        state[0] = (state[0] * 48271) % 0x7fffffff
        return state[0] / 0x7fffffff
    return f


# ── 燈串 ────────────────────────────────────────────────────────────────────────────────

def roofline(S, cast, x0, x1, sgn, toward_rear=True, pitch=.42, zr=3.345, radius=.100, length=.25, wire_mat='festoonW', wire_r=.028):
    """車頂肩部一排朝上朝外的燈泡，四路輪流。toward_rear：編號往車尾（−X）增加，跑馬燈就往車尾跑。"""
    n = int(round((x1 - x0) / pitch))
    xs = [x1 - (x1 - x0) * (i + .5) / n for i in range(n)]
    if not toward_rear:
        xs = xs[::-1]
    wire = []
    for i, x in enumerate(xs):
        y, nr = cast.side(x, zr, sgn)
        if y is None or abs(y) < 1.0:
            continue
        p = np.array([x, y, zr]) + nr * .016
        wire.append(p)
        d = unit(nr * .55 + UP * .8)
        bulb(S, f'festoon{i % 4}', 'xmaspine', p, d, length=length, radius=radius, seg=8)
    wire = sorted(wire, key=lambda p: p[0])
    tube(S, wire_mat, wire, wire_r, 5, up=(0, sgn, 1))


def skirtline(S, cast, x0, x1, sgn, toward_rear=False, pitch=.42):
    """車裙下緣一排朝下的燈泡：掛在車身往內收的裙底（不凸出車側），車鼻收窄的地方跟著往內。"""
    n = int(round((x1 - x0) / pitch))
    xs = [x1 - (x1 - x0) * (i + .5) / n for i in range(n)]
    if not toward_rear:
        xs = xs[::-1]
    wire = []
    for i, x in enumerate(xs):
        ys, _ = cast.side(x, .95, sgn)
        if ys is None or abs(ys) < 1.0:
            continue
        y0 = sgn * (min(abs(ys), 1.397) - .072)
        t, _ = cast.hit((x, y0, .30), (0, 0, 1))          # 由下往上找裙底
        if t is None or not .80 <= .30 + t <= 1.02:
            continue
        zu = .30 + t
        yo, _ = cast.side(x, zu - .08, sgn)                # 外側有東西擋住（踏階、排障器）就不掛
        if yo is not None and abs(yo) > abs(y0) - .05:
            continue
        p = np.array([x, y0, zu - .004])
        wire.append(p)
        bulb(S, f'festoon{i % 4}', 'xmaspine', p, (0, sgn * .08, -1), length=.23, radius=.094, seg=8)
    wire = sorted(wire, key=lambda p: p[0])
    seg = []
    for p in wire:                                         # 中間有缺的地方斷開，不拉一條線橫過去
        if seg and p[0] - seg[-1][0] > pitch * 1.6:
            if len(seg) > 1:
                tube(S, 'festoonW', seg, .026, 5, up=(0, sgn, 0))
            seg = []
        seg.append(p + np.array([0, 0, -.010]))
    if len(seg) > 1:
        tube(S, 'festoonW', seg, .026, 5, up=(0, sgn, 0))
    return len(wire)


def garland(S, cast, x0, x1, sgn, swags, z_top=1.83, sag=.27, start=0):
    """窗下的松枝花環：扁扁地貼著車側，錨點打蝴蝶結，最低點掛金球與紅球，中間夾恆亮的小燈。"""
    xs = np.linspace(x0, x1, swags + 1)

    def on(x, z, off):
        y, _ = cast.side(x, z, sgn)
        return np.array([x, y + sgn * off, z])
    for k in range(swags):
        path = swag((xs[k], 0, z_top), (xs[k + 1], 0, z_top), sag, 12)
        pts = np.array([on(p[0], p[2], .026) for p in path])
        bumpy = 1 + .16 * np.sin(np.arange(len(pts)) * 2.4 + k)
        tube(S, 'xmaspine', pts, bumpy, 6, up=(0, sgn, 0), sx=.022, sy=.068, caps=True)
        m = pts[len(pts) // 2]
        sphere(S, 'xmasgold' if (k + start) % 2 == 0 else 'xmasred', m + np.array([0, sgn * .008, -.115]), .058, 8, 5, (1, .5, 1))
        for j in (3, 9):
            sphere(S, 'festoonS', pts[j] + np.array([0, sgn * .018, -.012]), .027, 6, 4, (1, .6, 1))
    for k in range(swags + 1):
        a = on(xs[k], z_top, .034)
        puffbow(S, 'xmasred', X.at(a + np.array([0, 0, .012])) @ (X.rz(math.pi) if sgn < 0 else I), L=.165, W=.135, thick=.040, tails=.20, knot='xmasgold')


# ── 彩繪（版本一）：貼在車側的薄片，不凸出、不加立體物件 ──────────────────────────────────────

PAINT_OFF = .005       # 漆面離車殼多遠（公尺）：夠遠才不會跟車殼搶深度，近到側面看不出厚度


def paint_band(S, cast, mat, x0, x1, z0, z1, sgn, off=PAINT_OFF, step=.10):
    """車側一條色帶：照車殼的實際表面（車門框、駕駛室段的寬度不同）逐點貼上，朝外偏 off。"""
    xs = np.linspace(x0, x1, max(2, int(round((x1 - x0) / step)) + 1))
    zs = np.linspace(z0, z1, max(2, int(round((z1 - z0) / .12)) + 1))
    P = np.zeros((len(xs), len(zs), 3))
    for i, x in enumerate(xs):
        for j, z in enumerate(zs):
            y, _ = cast.side(x, z, sgn)
            assert y is not None, (x, z)
            P[i, j] = (x, y + sgn * off, z)
    grid(S, mat, P, N=np.broadcast_to((0, sgn, 0), P.shape))


def snowflake(S, mat, x, y, z, sgn, R=.21):
    """平面雪花（車側的 XZ 平面）：六支主枝、每支兩對小枝、中間一個六角形。"""
    nrm = (0, sgn, 0)

    def bar(a, r0, r1, w):
        c, d = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
        q = [c * r0 + d * w / 2, c * r1 + d * w / 2, c * r1 - d * w / 2, c * r0 - d * w / 2]
        poly(S, mat, [(x + u, y, z + v) for u, v in q], nrm)
    for k in range(6):
        a = math.pi / 2 + k * math.pi / 3
        bar(a, 0, R, .034)
        for t, L in ((.48, .085), (.74, .060)):
            base = np.array([math.cos(a), math.sin(a)]) * R * t
            for s2 in (-1, 1):
                b = a + s2 * math.pi / 3
                bx, bz = base
                c, d = np.array([math.cos(b), math.sin(b)]), np.array([-math.sin(b), math.cos(b)])
                q = [base + d * .013, base + c * L + d * .013, base + c * L - d * .013, base - d * .013]
                poly(S, mat, [(x + u, y, z + v) for u, v in q], nrm)
    hexa = [(x + .05 * math.cos(math.pi / 6 + k * math.pi / 3), y, z + .05 * math.sin(math.pi / 6 + k * math.pi / 3)) for k in range(6)]
    poly(S, mat, hexa, nrm)


def livery(S, cast, segments, motifs):
    """聖誕彩繪：窗下一條紅色帶，上緣金色細線、下緣綠色細線，帶子上點綴幾朵白雪花與金星。
    segments：色帶的 x 區段（避開車門，車門開關時漆才不會浮在門口）；motifs：[(x, 'snow'|'star'), …]。"""
    for sgn in (-1, 1):
        for x0, x1 in segments:
            paint_band(S, cast, 'xmasred', x0, x1, 1.17, 1.71, sgn)
            paint_band(S, cast, 'xmaspaint', x0, x1, 1.745, 1.795, sgn)
            paint_band(S, cast, 'xmaspine', x0, x1, 1.085, 1.135, sgn)
        for x, kind in motifs:
            y, _ = cast.side(x, 1.44, sgn)
            y = y + sgn * (PAINT_OFF + .004)
            if kind == 'snow':
                snowflake(S, 'xmaswhite', x, y, 1.44, sgn)
            else:
                star(S, 'xmaspaint', .175, .072, .004, X.at(x, y, 1.44) @ X.scale(1, 1 if sgn > 0 else -1, 1))


# ── 車頂上的東西 ─────────────────────────────────────────────────────────────────────────

def tree(S0, x, z0, top):
    """小聖誕樹：木箱（綁紅緞帶）＋四層波浪裙襬的樹、每層葉尖掛燈、金球、樹頂十字交叉的星。整棵縮到樹頂剛好在 top。"""
    S, o = Soup(), I
    rbox(S, 'xmaswood', (.50, .50, .19), o @ X.at(0, 0, .095), .018)
    for a in (0, math.pi / 2):
        rbox(S, 'xmasred', (.515, .09, .012), o @ X.rz(a) @ X.at(0, 0, .19), .004)
        for s in (-1, 1):
            rbox(S, 'xmasred', (.012, .09, .19), o @ X.rz(a) @ X.at(s * .255, 0, .095), .004)
    for a in (-math.pi / 2, math.pi / 2):
        puffbow(S, 'xmasred', o @ X.rz(a + math.pi / 2) @ X.at(0, .272, .115) , L=.12, W=.10, thick=.036, tails=.10, knot='xmasgold')
    lathe(S, 'xmaswood', [(.045, .19), (.04, .30)], 8, o)
    tiers = [(.74, .26, .34), (.60, .44, .32), (.45, .62, .28), (.29, .78, .22)]   # 裙襬半徑、裙襬高度、這層的高（Q 版胖樹）
    lobes = 7
    ch = 0
    for i, (R, zb, h) in enumerate(tiers):
        ph = i * .45
        rm = lambda th, k, ph=ph: 1 + .13 * np.cos(lobes * (th - ph)) * (1 - k) ** 1.4
        zm = lambda th, k, ph=ph: -.035 * np.cos(lobes * (th - ph)) * (1 - k) ** 1.4
        cone = [(R, zb), (R * .66, zb + h * .34), (R * .34, zb + h * .70), (.012, zb + h)]
        lathe(S, 'xmasleaf' if i % 2 else 'xmaspine', cone, 28, o, rmod=rm, zmod=zm)
        rm2 = lambda th, k, ph=ph: 1 + .13 * np.cos(lobes * (th - ph)) * k ** 1.4
        zm2 = lambda th, k, ph=ph: -.035 * np.cos(lobes * (th - ph)) * k ** 1.4
        lathe(S, 'xmaspine', [(.03, zb + .05), (R * .6, zb + .025), (R, zb)], 28, o, rmod=rm2, zmod=zm2)
        for j in range(lobes):   # 葉尖掛一顆燈（朝下外）
            th = ph + j * 2 * math.pi / lobes
            tip = np.array([R * 1.13 * math.cos(th), R * 1.13 * math.sin(th), zb - .035])
            sphere(S, f'festoon{ch % 4}', o(tip + np.array([0, 0, -.036])), .064, 8, 6)
            ch += 1
        for j in range(lobes if i < 3 else 0):   # 葉間的金球、紅球
            th = ph + (j + .5) * 2 * math.pi / lobes
            rr = R * .70
            sphere(S, 'xmasgold' if (i + j) % 2 else 'xmasred', o((rr * math.cos(th), rr * math.sin(th), zb + h * .27)), .058, 8, 6)
    ztop = tiers[-1][1] + tiers[-1][2]
    for a in (0, math.pi / 2):
        star(S, 'festoonS', .200, .085, .060, o @ X.at(0, 0, ztop + .13) @ X.rz(a))
    S0.merge(S, X.at(x, 0, z0) @ X.scale(min(1.05, (top - z0) / S.bounds()[1][2])))


def poinsettia(S, x, y, z0, s=1., turn=0.):
    """聖誕紅盆栽：金箔紙包的盆、一圈綠葉、兩層紅色苞葉、中間幾顆小黃花。"""
    o = X.at(x, y, z0) @ X.rz(turn) @ X.scale(s)
    lathe(S, 'xmasgold', [[(0, 0), (.075, 0)], [(.075, 0), (.105, .125)], [(.105, .125), (.085, .118), (0, .118)]], 9, o)
    star_r = lambda n, a, ph=0.: (lambda th, k: 1 - a * (1 - np.abs(np.cos(n * (th - ph) / 2))) * k)
    lathe(S, 'xmasleaf', [(0, .15), (.11, .175), (.215, .135)], 20, o, rmod=star_r(5, .62))
    lathe(S, 'xmasred', [(0, .20), (.09, .225), (.185, .195)], 24, o, rmod=star_r(6, .70, .3))
    lathe(S, 'xmasred', [(0, .235), (.06, .255), (.115, .235)], 20, o, rmod=star_r(5, .70, .9))
    for j in range(3):
        a = j * 2.1
        sphere(S, 'xmasgold', o((.02 * math.cos(a), .02 * math.sin(a), .262)), .017, 6, 4)


def conductor(S0, x, z0, top, lamp=True):
    """坐在駕駛室車頂的車長：聖誕帽、紅圍巾、深藍制服、白手套；左手揮手，右手舉著綠色號誌燈。面向 +X。整個放大到帽尖剛好在 top。"""
    S, o = Soup(), I
    navy, skin, white, red, gold = 'xmasnavy', 'xmasskin', 'xmaswhite', 'xmasred', 'xmasgold'
    sphere(S, navy, (0, 0, .20), 1., 12, 8, (.125, .165, .20), o)                      # 軀幹
    for s in (-1, 1):                                                               # 腿與鞋
        tube(S, navy, [(.02, s * .075, .075), (.17, s * .085, .078), (.30, s * .09, .070)], .056, 8, o)
        sphere(S, navy, (.345, s * .092, .066), 1., 8, 6, (.085, .058, .062), o)
    # Q 版大頭：頭與聖誕帽放大，陪它走走的距離也認得出紅帽子
    sphere(S, skin, (.015, 0, .575), .215, 16, 10, (1, 1, .96), o)                    # 頭
    for s in (-1, 1):
        sphere(S, navy, (.206, s * .078, .595), .026, 6, 4, (.5, 1, 1.25), o)           # 眼睛
        sphere(S, red, (.186, s * .132, .528), .032, 6, 4, (.35, 1, .8), o)             # 腮紅
    tube(S, navy, [(.210, -.042, .520), (.221, -.014, .506), (.221, .014, .506), (.210, .042, .520)], .009, 4, o)  # 微笑
    # 圍巾
    ring = [(.118 * math.cos(a), .118 * math.sin(a), .392 + .012 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 15)[:-1]]
    tube(S, red, ring, .040, 6, o, closed=True, caps=False)
    tube(S, red, [(.10, -.065, .385), (.135, -.085, .30), (.145, -.09, .215)], 1., 6, o, up=(1, 0, 0), sx=.014, sy=.036)
    for zz in (.305, .225):
        sphere(S, gold, (.123, .0, zz), .017, 6, 4, (.5, 1, 1), o)                       # 金釦子
    # 聖誕帽：白毛邊、往後垂的紅帽尖、白毛球
    brim = [(.218 * math.cos(a) + .005, .218 * math.sin(a), .705 + .034 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 19)[:-1]]
    tube(S, white, brim, .056, 7, o, closed=True, caps=False)
    hat = [(.005, 0, .700), (-.005, 0, .830), (-.068, .01, .950), (-.175, .03, 1.010), (-.285, .05, .980), (-.350, .06, .900)]
    tube(S, red, hat, [.212, .186, .140, .092, .058, .034], 12, o, caps=True)
    sphere(S, white, (-.368, .062, .858), .080, 9, 7, (1, 1, 1), o)
    # 左手（+Y）高舉揮手
    tube(S, navy, [(0, .150, .315), (.01, .245, .375), (.03, .300, .500)], .046, 7, o)
    sphere(S, white, (.035, .312, .545), .056, 8, 6, (1, 1, 1), o)
    # 右手（−Y）往前舉著號誌燈
    tube(S, navy, [(0, -.150, .315), (.085, -.205, .255), (.185, -.195, .285)], .046, 7, o)
    sphere(S, white, (.215, -.192, .295), .054, 8, 6, (1, 1, 1), o)
    if lamp:
        lathe(S, navy, [[(0, 0), (.030, 0)], [(.030, 0), (.030, .07)], [(.030, .07), (0, .07)]], 8, o @ X.at(.262, -.192, .262))
        sphere(S, 'festoonG', (.262, -.192, .368), .046, 9, 6, (1, 1, 1), o)
        tube(S, navy, [(.262, -.192, .40), (.262, -.192, .43)], .012, 5, o)
    S0.merge(S, X.at(x, 0, z0) @ X.scale(min(1.22, (top - z0) / S.bounds()[1][2])))


def wreath(S, cast, z=2.02, R=.30, r=.085):
    """車鼻上的花圈：松枝圈、底下紅蝴蝶結、紅果與金球、六顆恆亮的小燈。貼著車鼻的斜面。"""
    x, n = cast.front(0., z)
    n = unit(np.array([n[0], 0, n[2]]))
    c = np.array([x, 0, z]) + n * (r + .012)
    u = unit(UP - n * np.dot(UP, n))          # 花圈平面裡朝上的方向
    side = np.cross(u, n)                    # 花圈平面裡朝左（+Y）
    F = X(np.stack([side, u, n], axis=1), c)  # 局部 x＝左、y＝上、z＝朝外
    m = 30
    th = np.arange(m) * 2 * math.pi / m
    ring = np.stack([R * np.cos(th), R * np.sin(th), np.zeros(m)], axis=1)
    tube(S, 'xmaspine', ring, 1 + .15 * np.sin(th * 9), 8, F, closed=True, caps=False, up=(0, 0, 1), sx=r * .78, sy=r)
    ring2 = np.stack([R * np.cos(th + .1), R * np.sin(th + .1), np.full(m, r * .5)], axis=1)
    tube(S, 'xmasleaf', ring2, 1 + .2 * np.sin(th * 7 + 1), 6, F, closed=True, caps=False, up=(0, 0, 1), sx=r * .42, sy=r * .62)
    for j in range(12):
        a = math.pi / 2 + (j + .5) * 2 * math.pi / 12
        if abs(a % (2 * math.pi) - 1.5 * math.pi) < .5:
            continue
        p = (R * math.cos(a), R * math.sin(a), r * .92)
        if j % 2:
            sphere(S, 'festoonS', F(p), .030, 6, 4)
        else:
            sphere(S, 'xmasred' if j % 4 else 'xmasgold', F(p), .036, 7, 5)
    B = F @ X.at(0, -R, r * 1.0) @ X(np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]))   # 蝴蝶結的 XZ 平面攤在花圈平面上、厚度朝外
    puffbow(S, 'xmasred', B, L=.20, W=.16, thick=.05, tails=.22, knot='xmasgold', seg=8)
    return c


def nose_bow(S, cast, z=2.02):
    """尾車車鼻上的大蝴蝶結。"""
    x, n = cast.front(0., z)
    n = unit(np.array([n[0], 0, n[2]]))
    c = np.array([x, 0, z]) + n * .045
    u = unit(UP - n * np.dot(UP, n))
    side = np.cross(u, n)
    F = X(np.stack([side, n, u], axis=1), c)   # 蝴蝶結局部 x＝左、y＝朝外（厚度）、z＝上
    puffbow(S, 'xmasred', F, L=.44, W=.34, thick=.075, tails=.42, knot='xmasgold', seg=10, n=10)


# ── 便當 ────────────────────────────────────────────────────────────────────────────────

def bento(S, kind, xf, band):
    """一個鐵路便當（Q 版放大），回傳 (高度, 半長, 半寬)。kind：0 八角木片盒、1 不鏽鋼圓盒、2 長方木片盒。band：封條顏色的材質。"""
    if kind == 0:
        h, r = .165, .30
        prism(S, 'xmaswood', 8, r, h, xf, bevel=.016, rot=math.pi / 8)
        rbox(S, 'xmaswhite', (r * 1.5, .15, .008), xf @ X.at(0, 0, h + .003), .003)
        rbox(S, band, (r * 1.5, .05, .010), xf @ X.at(0, 0, h + .006), .003)
        return h + .012, r * .96, r * .96
    if kind == 1:
        lathe(S, 'xmassteel', [[(0, 0), (.245, 0)], [(.245, 0), (.258, .125)], [(.270, .125), (.270, .160), (.250, .184), (.09, .190), (0, .190)]], 14, xf)
        lathe(S, 'xmassteel', [(.258, .125), (.270, .125)], 14, xf)
        lathe(S, 'xmassteel', [[(0, .190), (.045, .190)], [(.045, .190), (.045, .214), (.0, .217)]], 8, xf)   # 蓋子上的提鈕
        return .190, .262, .262
    h = .150
    rbox(S, 'xmaswood', (.56, .40, h), xf @ X.at(0, 0, h / 2), .016)
    rbox(S, 'xmaswhite', (.565, .17, .008), xf @ X.at(0, 0, h + .003), .003)
    rbox(S, band, (.565, .056, .010), xf @ X.at(0, 0, h + .006), .003)
    return h + .012, .285, .205


def bento_pile(S, x0, x1, z0, top_limit):
    """尾車車頂的便當山：木棧板上三排整齊排好，中間高、兩頭低；每疊用紅緞帶十字綁好，上面打一個大蝴蝶結。回傳便當數。
    排得整齊、緞帶同一個顏色：陪它走走的距離看，才是一疊一疊綁好的便當，不是一堆雜物。"""
    rbox(S, 'xmaswood', (x1 - x0 + .16, 2.06, .05), X.at((x0 + x1) / 2, 0, z0 + .025), .012)
    for s in (-1, 1):
        rbox(S, 'xmaswood', (x1 - x0 + .16, .05, .08), X.at((x0 + x1) / 2, s * 1.005, z0 + .09), .01)
    zf = z0 + .05
    r = rnd(20261225)
    cols = int((x1 - x0) / .64)
    px = (x1 - x0) / cols
    rows = [-.66, 0., .66]
    boxes = 0
    for i in range(cols):
        u = (i + .5) / cols
        for j, y in enumerate(rows):
            inner = j == 1
            levels = 1 + int(round((2.3 if inner else 1.3) * math.sin(math.pi * u) ** .6 + .25))
            levels = max(1, min(levels, 4 if inner else 3))
            kind = 0 if inner else (2, 0, 1)[(i + j) % 3]   # 中間一排八角木片盒；兩側長方木盒、八角盒、不鏽鋼圓盒輪流
            z = zf
            cx, cy = x0 + px * (i + .5), y
            turn = (r() - .5) * .08
            gold = False
            band = 'xmasred'
            half = halfy = .28
            for lv in range(levels):
                if z + .2 > top_limit - .17:
                    break
                h, half, halfy = bento(S, kind, X.at(cx, cy, z) @ X.rz(turn + (r() - .5) * .04), band)
                z += h - (.012 if kind != 1 else 0) + .004
                boxes += 1
            hs = z - zf + (.010 if kind != 1 else 0)
            T = X.at(cx, cy, zf) @ X.rz(turn)
            w = .056
            # 十字緞帶：頂上兩條、四面各一條
            rbox(S, band, (half * 2 + .016, w, .010), T @ X.at(0, 0, hs + .004), .003)
            rbox(S, band, (w, halfy * 2 + .016, .010), T @ X.at(0, 0, hs + .004), .003)
            for s in (-1, 1):
                rbox(S, band, (.010, w, hs), T @ X.at(s * (half + .005), 0, hs / 2), .003)
                rbox(S, band, (w, .010, hs), T @ X.at(0, s * (halfy + .005), hs / 2), .003)
            puffbow(S, band, T @ X.at(0, 0, hs + .012) @ X.rz(math.pi / 2) @ X.rx(-.35), L=.21, W=.17, thick=.064, tails=.14,
                    knot='xmasgold')
    return boxes


def gifts(S, x0, x1, z0):
    """頭車冷氣機上的一小堆禮物盒，每盒十字緞帶加蝴蝶結。"""
    r = rnd(20261224)
    spec = [(.46, .40, .30, 'xmasred', 'xmasgold'), (.34, .34, .40, 'xmaswhite', 'xmasred'), (.40, .30, .22, 'xmasleaf', 'xmasgold'),
            (.30, .30, .24, 'xmasgold', 'xmasred'), (.36, .44, .26, 'xmasnavy', 'xmaswhite'), (.28, .26, .20, 'xmasred', 'xmaswhite')]
    spots = [(.22, -.42), (.24, .40), (.52, -.05), (.76, .46), (.78, -.44), (.50, .58)]
    for (lx, ly, h, box, band), (u, y) in zip(spec, spots):
        T = X.at(x0 + (x1 - x0) * u, y, z0) @ X.rz((r() - .5) * .9)
        rbox(S, box, (lx, ly, h), T @ X.at(0, 0, h / 2), .022)
        w = .05
        rbox(S, band, (lx + .012, w, h + .012), T @ X.at(0, 0, h / 2), .004)
        rbox(S, band, (w, ly + .012, h + .012), T @ X.at(0, 0, h / 2), .004)
        puffbow(S, band, T @ X.at(0, 0, h + .014) @ X.rz(r() * 3.1) @ X.rx(-.3), L=.15, W=.12, thick=.05, tails=.10)


# ── 環島燈牌 ─────────────────────────────────────────────────────────────────────────────

# 台灣本島海岸線的簡化輪廓（經度、緯度），從富貴角順時針繞一圈；只取輪廓，切角平滑後當 Q 版剪影。
TAIWAN = [(121.54, 25.30), (121.76, 25.15), (122.00, 25.01), (121.84, 24.86), (121.87, 24.59), (121.78, 24.30), (121.63, 23.98),
          (121.50, 23.50), (121.38, 23.10), (121.17, 22.75), (120.90, 22.35), (120.86, 21.90), (120.72, 21.93), (120.64, 22.26),
          (120.44, 22.46), (120.27, 22.62), (120.14, 22.90), (120.05, 23.10), (120.13, 23.38), (120.14, 23.62), (120.22, 23.80),
          (120.40, 24.06), (120.51, 24.28), (120.67, 24.50), (120.90, 24.83), (121.05, 25.04), (121.28, 25.12), (121.42, 25.19)]


def island_sign(S, xc, z0, top, north=2.34, tilt=math.radians(55), length=2.72):
    """中間車車頂的環島燈牌：人字形的兩面看板，各有一座台灣島（北朝車頭），燈泡沿海岸線順時針跑一圈，島上一圈金線是環島鐵路。"""
    ll = np.array(TAIWAN)
    north_c, east_c = (ll[:, 1].max() + ll[:, 1].min()) / 2, (ll[:, 0].max() + ll[:, 0].min()) / 2
    k = north / (ll[:, 1].max() - ll[:, 1].min())
    ne = chaikin(np.stack([(ll[:, 1] - north_c) * k, (ll[:, 0] - east_c) * math.cos(math.radians(23.6)) * k], axis=1), 2)   # (北, 東)
    width = ne[:, 1].max() - ne[:, 1].min()
    slant = min((top - z0 - .18) / math.sin(tilt), width + .20)          # 看板斜邊長
    t_board, t_isle = .04, .028
    for sgn in (-1, 1):
        # 看板平面：r＝北（+X）、s＝沿斜面往上、n＝朝外。−Y 面東在下、+Y 面東在上，兩面都不是鏡像。
        r_ = np.array([1., 0, 0])
        s_ = np.array([0, -sgn * math.cos(tilt), math.sin(tilt)])
        n_ = np.array([0, sgn * math.sin(tilt), math.cos(tilt)])
        base = np.array([xc, sgn * (slant * math.cos(tilt) + .03), z0 + .03])
        F = X(np.stack([r_, s_, n_], axis=1), base + s_ * slant / 2)       # 局部 x＝北、y＝斜面上、z＝朝外；原點在看板中心
        rbox(S, 'xmasnavy', (length, slant, t_board), F @ X.at(0, 0, 0), .018)
        for a, b, c in ((length, .05, 0, ), ):                              # 木框：上下兩條、左右兩條
            for q in (-1, 1):
                rbox(S, 'xmaswood', (length + .05, .05, t_board + .03), F @ X.at(0, q * slant / 2, .004), .012)
                rbox(S, 'xmaswood', (.05, slant + .05, t_board + .03), F @ X.at(q * length / 2, 0, .004), .012)
        P2 = np.stack([ne[:, 0], sgn * ne[:, 1]], axis=1)                    # −Y 面：東＝−s；+Y 面：東＝+s
        cen = P2.mean(0)
        zf = t_board / 2 + t_isle
        P3 = np.concatenate([P2, np.full((len(P2), 1), zf)], axis=1)
        c3 = np.array([cen[0], cen[1], zf])
        nxt = np.roll(P3, -1, 0)
        S.add('xmasleaf', F(np.stack([np.broadcast_to(c3, P3.shape), P3, nxt], axis=1)), np.broadcast_to(F.n((0, 0, 1)), (len(P3), 3, 3)))
        # 島的側邊（厚度）
        lo3 = P3 - np.array([0, 0, t_isle])
        e = nxt - P3
        out2 = unit(np.stack([e[:, 1], -e[:, 0], np.zeros(len(e))], axis=1)) * (1 if sgn < 0 else -1)
        outv = (out2 + np.roll(out2, 1, 0)) / 2
        quad = np.stack([lo3, np.roll(lo3, -1, 0), nxt, lo3, nxt, P3], axis=1).reshape(-1, 3, 3)
        qn = np.stack([outv, np.roll(outv, -1, 0), np.roll(outv, -1, 0), outv, np.roll(outv, -1, 0), outv], axis=1).reshape(-1, 3, 3)
        S.add('xmasleaf', F(quad), F.n(qn))
        # 環島鐵路：往島心內縮的一圈金線
        rail = np.concatenate([cen + (P2 - cen) * .80, np.full((len(P2), 1), zf + .010)], axis=1)
        tube(S, 'xmasgold', F(rail), .013, 4, closed=True, caps=False, up=n_)
        # 海岸線的燈：等距、順時針編號（富貴角 → 東岸 → 南端 → 西岸）
        coast = closed_resample(cen + (P2 - cen) * 1.05, .19)
        for i, q in enumerate(coast):
            sphere(S, f'festoon{i % 4}', F((q[0], q[1], zf + .020)), .072, 8, 5, (1, 1, .8))
    # 人字頂的脊樑與兩端的小燈
    ridge_z = z0 + .03 + slant * math.sin(tilt)
    tube(S, 'xmaswood', [(xc - length / 2 - .03, 0, ridge_z + .012), (xc + length / 2 + .03, 0, ridge_z + .012)], .034, 6)
    for q in (-1, 1):
        sphere(S, 'festoonS', (xc + q * (length / 2 + .03), 0, ridge_z + .060), .075, 8, 5)
    return ridge_z + .1


# ── 三節車 ───────────────────────────────────────────────────────────────────────────────

# 簡化版（12-09 改方向，兩版給使用者挑）：車頂邊一條稀疏的跑馬燈＋戴聖誕帽的車長；paint 再加車側彩繪。
SIMPLE_LIGHTS = dict(pitch=.95, radius=.115, length=.29, wire_mat='xmaspine', wire_r=.020)
HEAD_PAINT = [(-3.80, .94), (1.66, 2.50)]       # 車門在 x = −4.2、1.3（寬 0.625）；2.5 以後是車鼻的黑色面罩
MID_PAINT = [(-3.80, 3.80)]                      # 車門在 x = ±4.2
HEAD_MOTIFS = [(-3.05, 'snow'), (-1.45, 'star'), (.15, 'snow'), (2.08, 'star')]
MID_MOTIFS = [(-3.0, 'snow'), (-1.5, 'star'), (0, 'snow'), (1.5, 'star'), (3.0, 'snow')]


def deco_simple(cast, part, variant):
    S = Soup()
    x0, x1 = (-5.05, 5.05) if part == 'mid' else (-4.74, 2.82)
    for sgn in (-1, 1):
        roofline(S, cast, x0, x1, sgn, toward_rear=part != 'tail', **SIMPLE_LIGHTS)
    if part == 'head':
        zc, _ = cast.top(2.30, 0)
        conductor(S, 2.30, zc - .012, TOP - .015)
    if variant == 'paint':
        livery(S, cast, MID_PAINT if part == 'mid' else HEAD_PAINT, MID_MOTIFS if part == 'mid' else HEAD_MOTIFS)
    return S


def deco_head(cast):
    S = Soup()
    for sgn in (-1, 1):
        roofline(S, cast, -4.74, 2.82, sgn)
        skirtline(S, cast, -4.74, 3.35, sgn)
        garland(S, cast, -3.74, .84, sgn, 4)
        garland(S, cast, 2.38, 3.42, sgn, 1, start=1)
    zr, _ = cast.top(-.62, 0)
    tree(S, -.62, zr, TOP - .01)
    zc, _ = cast.top(2.30, 0)
    conductor(S, 2.30, zc - .012, TOP - .015)
    wreath(S, cast)
    za, _ = cast.top(-2.2, .5)
    gifts(S, -3.05, -1.36, za - .004)
    for x, y, t in ((-3.72, -.50, .3), (-4.22, .30, 1.1), (-3.66, .62, 2.0), (-4.30, -.62, 2.8)):
        z, _ = cast.top(x, y)
        poinsettia(S, x, y, z - .004, 1.25, t)
    return S


def deco_mid(cast):
    S = Soup()
    for sgn in (-1, 1):
        roofline(S, cast, -5.05, 5.05, sgn)
        skirtline(S, cast, -5.05, 5.05, sgn)
        garland(S, cast, -3.74, 3.74, sgn, 6)
    z, _ = cast.top(-.25, 0)
    island_sign(S, -.25, z - .004, TOP - .02)
    for k, (x, y) in enumerate(((3.70, -.45), (4.25, .20), (3.78, .62), (4.40, -.58))):
        z, _ = cast.top(x, y)
        poinsettia(S, x, y, z - .004, 1.25, k * .8)
    return S


def deco_tail(cast, top_limit):
    S = Soup()
    for sgn in (-1, 1):
        roofline(S, cast, -4.74, 2.82, sgn, toward_rear=False)   # 尾車在編組裡掉頭，編號反過來排，跑馬燈才跟前兩節同方向
        skirtline(S, cast, -4.74, 3.35, sgn, toward_rear=True)
        garland(S, cast, -3.74, .84, sgn, 4)
        garland(S, cast, 2.38, 3.42, sgn, 1, start=1)
    boxes = bento_pile(S, -3.30, 1.98, 3.64, top_limit)
    nose_bow(S, cast)
    for x, y, t in ((2.42, -.42, .4), (2.50, .42, 1.6)):
        z, _ = cast.top(x, y)
        poinsettia(S, x, y, z - .004, 1.25, t)
    for x, y, t in ((-3.80, -.50, .3), (-4.28, .34, 1.1), (-3.78, .62, 2.0)):
        z, _ = cast.top(x, y)
        poinsettia(S, x, y, z - .004, 1.25, t)
    return S, boxes


def assemble(base_id, new_id, name, deco, extra):
    meta, base = load(base_id)
    lo, hi = base[:, :3].min(0), base[:, :3].max(0)
    dlo, dhi = deco.bounds()
    # 長寬不准超出底車（車庫照車寬定比例、照車長排編組與停車位），只准往上長。
    eps = 1e-4
    assert dlo[0] >= lo[0] - eps and dhi[0] <= hi[0] + eps, f'{new_id} 裝飾超出車長 {dlo[0]:.3f}..{dhi[0]:.3f} / {lo[0]:.3f}..{hi[0]:.3f}'
    assert dlo[1] >= lo[1] - eps and dhi[1] <= hi[1] + eps, f'{new_id} 裝飾超出車寬 {dlo[1]:.4f}..{dhi[1]:.4f} / {lo[1]:.4f}..{hi[1]:.4f}'
    assert dlo[2] >= lo[2] - eps, f'{new_id} 裝飾低於輪底'
    parts, groups, start = [base], [dict(g) for g in meta['mesh']['drawGroups']], len(base)
    for mat, (hexs, metal, rough, coat) in MATS.items():
        a = deco.array(mat).reshape(-1, 6)
        if not len(a):
            continue
        g = {'name': mat, 'start': start, 'count': len(a), 'color': lin(hexs), 'metalness': metal, 'roughness': rough, 'clearcoat': coat}
        if mat in FESTOON:
            g['lightingRole'] = 'festoon'
            g['festoonChannel'] = FESTOON[mat]
        groups.append(g)
        parts.append(a.astype('<f4'))
        start += len(a)
    unknown = set(deco.groups) - set(MATS)
    assert not unknown, unknown
    arr = np.concatenate(parts).astype('<f4')
    raw = arr.tobytes()
    lo2, hi2 = arr[:, :3].min(0), arr[:, :3].max(0)
    out = dict(meta)
    out.update({'modelId': new_id, 'name': name, 'version': 1,
                'bounds': {'min': [float(v) for v in lo2], 'max': [float(v) for v in hi2]},
                'sizeM': [float(v) for v in (hi2 - lo2)]})
    out['mesh'] = {**meta['mesh'], 'file': f'{new_id}.bin.gz', 'sha256': hashlib.sha256(raw).hexdigest(),
                   'vertexCount': len(arr), 'triangleCount': len(arr) // 3, 'drawGroups': groups, 'compression': 'gzip'}
    out['specification'] = {**meta['specification'], 'id': new_id, 'revision': '2026-12-09-xmas-' + extra['variant'] if 'variant' in extra else '2026-12-08-xmas-r1', 'base': base_id}
    out['style'] = 'Q-proportions-photo-informed-toy-decorated'
    out['festoon'] = {'schema': 1, 'channels': 4, 'formula': 'rail-3d/garage-festoon.js',
                      'note': 'festoon0–3 四路跑馬燈、festoon＋大寫字母恆亮；底車幾何與 ' + base_id + ' 逐頂點相同，裝飾接在後面'}
    out['baseAsset'] = {'id': base_id, 'sha256': meta['mesh']['sha256'], 'vertexCount': meta['mesh']['vertexCount']}
    out.update(extra)
    return out, raw, deco


TOP = 4.50   # 裝飾最高到這裡：升起的集電弓碰的電車線在車模座標 4.73


NAME = '聖誕燈光列車'   # 暫名（12-09：聖誕島取消，名稱拿掉「環島」，正式名稱之後再定）


def register():
    """登記車款：車庫清單（名稱、系統、出處照底車 EMU3000）與地圖 manifest 的編組（頭、中、尾掉頭；中間車與尾車各有自己的車庫資產）。"""
    p = ROOT / 'train-garage-catalog.js'
    head, body = p.read_text(encoding='utf8').split('window.RailGarageCatalog = ', 1)
    catalog = json.loads(body.strip().removesuffix(';'))
    base = catalog['emu3000']
    catalog['xmas-emu3000'] = {'name': NAME, 'system': base['system'], 'family': base['family'], 'sources': base['sources'],
                               'thumbnail': './rail-3d/assets/garage-blender-v1/xmas-emu3000.webp'}
    p.write_text(head + 'window.RailGarageCatalog = ' + json.dumps(catalog, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf8')
    p = ROOT / 'rail-3d/assets/blender-map-v1/manifest.json'
    man = json.loads(p.read_text(encoding='utf8'))
    old = man['models'].get('xmas-emu3000', {})
    man['models']['xmas-emu3000'] = {
        'id': 'xmas-emu3000', 'name': NAME, 'family': 'express', 'articulated': False,
        'parts': [{'mesh': 'xmas-emu3000', 'flip': False}, {'mesh': 'xmas-emu3000-mid', 'flip': False}, {'mesh': 'xmas-emu3000-tail', 'flip': True}],
        'illustrative': True, 'appearance': 'blender-map-lod',
        # 中間車與尾車不是從頭車鏡射：scripts/import_blender_map.py 讀它們自己的車庫資產來減面
        'ownMeshes': ['xmas-emu3000-mid', 'xmas-emu3000-tail'],
        'source': old.get('source') or {'metadata': 'rail-3d/assets/garage-blender-v1/xmas-emu3000.json', 'rawSha256': '', 'engineeringDimensionsM': None},
        'sources': man['models']['emu3000']['sources']}
    p.write_text(json.dumps(man, ensure_ascii=False, indent=2) + '\n', encoding='utf8')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', type=Path, default=ASSETS)
    ap.add_argument('--variant', choices=('full', 'paint', 'lights'), default='paint',
                    help='paint（12-09 使用者選定、出貨用）：彩繪＋跑馬燈＋車長；full：12-08 滿版；lights：只有跑馬燈＋車長')
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    _, head = load('emu3000')
    _, mid = load('emu3000-mid')
    ch, cm = Caster(head[:, :3]), Caster(mid[:, :3])
    jobs = []
    if args.variant == 'full':
        S = deco_head(ch)
        jobs.append(assemble('emu3000', 'xmas-emu3000', NAME, S, {}))
        S = deco_mid(cm)
        jobs.append(assemble('emu3000-mid', 'xmas-emu3000-mid', NAME + '（中間車）', S, {}))
        S, boxes = deco_tail(ch, TOP)
        jobs.append(assemble('emu3000', 'xmas-emu3000-tail', NAME + '（便當尾車）', S, {'bentoBoxes': boxes}))
    else:
        for base_id, cast, part, suffix in (('emu3000', ch, 'head', ''), ('emu3000-mid', cm, 'mid', '（中間車）'), ('emu3000', ch, 'tail', '（尾車）')):
            new_id = 'xmas-emu3000' + ('' if part == 'head' else '-' + part)
            jobs.append(assemble(base_id, new_id, NAME + suffix, deco_simple(cast, part, args.variant), {'variant': args.variant}))
    for meta, raw, S in jobs:
        hi = meta['bounds']['max'][2]
        assert hi <= TOP + 1e-6, f"{meta['modelId']} 高度 {hi:.3f} 超過 {TOP}"
        (args.out / meta['mesh']['file']).write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
        (args.out / f"{meta['modelId']}.json").write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')))
        dl, dh = S.bounds()
        print(f"XMAS_BUILD_OK {meta['modelId']} tris={meta['mesh']['triangleCount']} (+{S.tris()}) groups={len(meta['mesh']['drawGroups'])} "
              f"deco x[{dl[0]:.3f},{dh[0]:.3f}] y[{dl[1]:.4f},{dh[1]:.4f}] z[{dl[2]:.3f},{dh[2]:.3f}] sha={meta['mesh']['sha256'][:12]}"
              + (f" bento={meta['bentoBoxes']}" if 'bentoBoxes' in meta else ''))
        print('   ', ' '.join(f"{m}:{S.tris(m)}" for m in MATS if S.tris(m)))
    if args.out.resolve() == ASSETS.resolve():
        register()
        print('XMAS_REGISTER_OK train-garage-catalog.js manifest.json')


if __name__ == '__main__':
    main()
