// 沿線街上的車輛、機車與行人模型。無品牌的自建幾何，每一種有近、中、遠三級。
// 模型座標：+Z 車頭、+Y 上、−X 右側（靠右行駛，公車門開在 −X）。單位公尺。
// 每個頂點除了位置與法線，另記：烤漆比例（1＝換成那台車的顏色）、燈號、反光。
;(() => {
  'use strict';
  const LAMP = { head: 1, tail: 2, sign: 3, cabin: 4 }, GLOSS = { matte: 0, paint: 1, glass: 2 };
  const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  const rgb = h => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];
  const paint = (k = 1) => ({ c: [k, k, k], p: 1, g: GLOSS.paint, l: 0 });
  const flat = (h, k = 1, g = 0, l = 0) => ({ c: rgb(h).map(v => v * k), p: 0, g, l });
  const GLASS = flat(0x22303a, 1, GLOSS.glass), DARK = flat(0x1c1e21), TRIM = flat(0x33373b), TYRE = flat(0x1d1d1f), RIM = flat(0xa9adb0, 1, GLOSS.paint),
    HEAD = flat(0xf4f3ea, 1, GLOSS.glass, LAMP.head), TAIL = flat(0xa81c16, 1, GLOSS.glass, LAMP.tail), PLATE = flat(0xe9eae4), WHITE = flat(0xe6e8e6, 1, GLOSS.paint);

  // 三角形清單。法線一律朝離 mid 遠的那一面。
  function shape() {
    const out = [];
    let mid = [0, .7, 0];
    const S = {
      out,
      mid(x, y, z) { mid = [x, y, z]; return S; },
      tri(a, b, c, m) {
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = Math.hypot(...n); if (l < 1e-7) return;
        n = n.map(k => k / l);
        const q = (a[0] + b[0] + c[0]) / 3 - mid[0], r = (a[1] + b[1] + c[1]) / 3 - mid[1], s = (a[2] + b[2] + c[2]) / 3 - mid[2];
        if (n[0] * q + n[1] * r + n[2] * s < 0) { n = n.map(k => -k); [b, c] = [c, b]; }
        for (const p of [a, b, c]) out.push(p, n, m);
      },
      quad(a, b, c, d, m) { S.tri(a, b, c, m); S.tri(a, c, d, m); },
      box(x, y, z, w, h, d, m, skip = '') { // 中心與尺寸；skip 可省略看不到的面
        const old = mid; mid = [x, y, z];
        const [a, b, e, f, g, i] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2], P = (u, v, t) => [u ? b : a, v ? f : e, t ? i : g];
        if (!skip.includes('l')) S.quad(P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0), m);
        if (!skip.includes('r')) S.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), m);
        if (!skip.includes('t')) S.quad(P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1), m);
        if (!skip.includes('b')) S.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), m);
        if (!skip.includes('f')) S.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), m);
        if (!skip.includes('k')) S.quad(P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0), m);
        mid = old;
      },
      // 車側的矩形貼片，side 是 ±1，x 是離中線距離
      side(side, x, z0, z1, y0, y1, m, x1 = x) { S.quad([side * x, y0, z0], [side * x, y0, z1], [side * x1, y1, z1], [side * x1, y1, z0], m); },
      // 車頭或車尾的貼片
      end(z, x0, x1, y0, y1, m, z1 = z) { S.quad([x0, y0, z], [x1, y0, z], [x1, y1, z1], [x0, y1, z1], m); },
      wheels(zs, x, r, lod, w = .2) {
        const n = lod ? 6 : 12, old = mid;
        for (const z of zs) for (const s of [-1, 1]) {
          const at = (k, a, u) => [s * u, r + Math.sin(k / n * 2 * Math.PI) * a, z + Math.cos(k / n * 2 * Math.PI) * a];
          mid = [s * (x - w), r, z];
          for (let k = 1; k < n - 1; k++) S.tri(at(0, r, x), at(k, r, x), at(k + 1, r, x), TYRE);
          if (lod) continue;
          for (let k = 1; k < n - 1; k++) S.tri(at(0, r * .62, x + .006), at(k, r * .62, x + .006), at(k + 1, r * .62, x + .006), RIM);
          for (let k = 0; k < 6; k++) S.tri(at(k * 2 + .35, r * .5, x + .012), at(k * 2 + 1.1, r * .5, x + .012), at(k * 2 + .7, r * .2, x + .012), DARK);
          for (let k = 0; k < n; k++) S.quad(at(k, r, x), at(k + 1, r, x), at(k + 1, r, x - w), at(k, r, x - w), TYRE);
        }
        mid = old;
      }
    };
    return S;
  }

  // 小客車。lo＝車身斷面、gh＝車艙四個前後位置；同一組尺寸產生三級。
  function car(o, lod) {
    const S = shape(), { L, W, H } = o, f = L / 2, yr = o.yr, yb = o.yb, yh = o.yh, [z0, z1, z2, z3] = o.gh;
    let st = [
      [-f, .36, .58, yr - .13, .40, .45, .40], [-f + .10, .22, .60, yr, .455, .49, .445], [-f + .8, .18, .62, yr, .47, .5, .455],
      [0, .18, .62, yb, .47, .5, .455], [z3 + .02, .18, .60, yb - .01, .47, .5, .45], [f - .45, .18, .58, yh + .06, .47, .497, .43], [f - .12, .21, .56, yh - .005, .455, .48, .405], [f, .27, .54, yh - .085, .395, .425, .35]
    ];
    if (lod === 1) st = [st[0], st[2], st[4], st[6], st[7]];
    if (lod === 2) st = [[-f, .22, .6, yr, .45, .48, .45], [z3, .22, .6, yb, .45, .48, .45], [f, .24, .54, yh - .04, .42, .45, .4]];
    st = st.map(([z, a, b, c, u, v, w]) => [z, a, b, c, u * W, v * W, w * W]);
    const top = z => { for (let i = 1; i < st.length; i++) if (z <= st[i][0]) { const a = st[i - 1], b = st[i], k = (z - a[0]) / (b[0] - a[0]); return a[3] + (b[3] - a[3]) * k; } return st.at(-1)[3]; };
    for (let i = 1; i < st.length; i++) {
      const a = st[i - 1], b = st[i];
      S.mid(0, .55, (a[0] + b[0]) / 2);
      for (const s of [-1, 1]) {
        S.quad([s * a[4], a[1], a[0]], [s * b[4], b[1], b[0]], [s * b[5], b[2], b[0]], [s * a[5], a[2], a[0]], paint(lod === 2 ? .8 : .72));
        S.quad([s * a[5], a[2], a[0]], [s * b[5], b[2], b[0]], [s * b[6], b[3], b[0]], [s * a[6], a[3], a[0]], paint());
      }
      S.quad([-a[6], a[3], a[0]], [a[6], a[3], a[0]], [b[6], b[3], b[0]], [-b[6], b[3], b[0]], paint());
    }
    S.mid(0, .55, 0);
    for (const a of [st[0], st.at(-1)]) {
      S.quad([-a[4], a[1], a[0]], [a[4], a[1], a[0]], [a[5], a[2], a[0]], [-a[5], a[2], a[0]], paint(.62));
      S.quad([-a[5], a[2], a[0]], [a[5], a[2], a[0]], [a[6], a[3], a[0]], [-a[6], a[3], a[0]], paint());
    }
    // 車艙：側窗切成窗框、前後窗與中柱，不疊面，遠看不會閃
    const wb = .44 * W, wr = o.wr * W, S0 = (s, u, v) => { const zb = z0 + (z3 - z0) * u, zt = z1 + (z2 - z1) * u, y = top(zb); return [s * (wb + (wr - wb) * v), y + (H - .04 - y) * v, zb + (zt - zb) * v]; };
    S.mid(0, yb + .1, (z0 + z3) / 2);
    if (lod === 0) {
      const U = o.panes, V = [0, .07, .88, 1];
      for (const s of [-1, 1]) for (let i = 1; i < U.length; i++) for (let j = 1; j < 4; j++)
        S.quad(S0(s, U[i - 1], V[j - 1]), S0(s, U[i], V[j - 1]), S0(s, U[i], V[j]), S0(s, U[i - 1], V[j]), j === 2 && i % 2 === 0 ? GLASS : j === 2 && o.blackPillar ? DARK : paint());
    } else for (const s of [-1, 1]) S.quad(S0(s, 0, 0), S0(s, 1, 0), S0(s, 1, 1), S0(s, 0, 1), GLASS);
    const F = (v, k) => S.quad(S0(-1, k, v[0]), S0(1, k, v[0]), S0(1, k, v[1]), S0(-1, k, v[1]), v[2]);
    F([0, 1, GLASS], 1);
    if (o.tailgate && lod < 2) { F([0, .28, paint()], 0); F([.28, 1, GLASS], 0); } else F([0, 1, GLASS], 0);
    const r = [S0(-1, 0, 1), S0(1, 0, 1), S0(1, 1, 1), S0(-1, 1, 1)], hi = p => [p[0] * .9, H, p[2] * .94 + (z1 + z2) * .03];
    if (lod === 0) { S.quad(...r.map(hi), paint()); for (let i = 0; i < 4; i++) S.quad(r[i], r[(i + 1) % 4], hi(r[(i + 1) % 4]), hi(r[i]), paint()); } else S.quad(...r, paint());
    // 燈、車牌、進氣口、後視鏡
    const yl = yh - .15, a = lod === 2 ? 0 : 1;
    S.mid(0, .5, 0);
    for (const s of [-1, 1]) {
      S.quad([s * .24 * W, yl - .10, f + .014], [s * .455 * W, yl - .085, f - .05], [s * .435 * W, yl + .055, f - .075], [s * .24 * W, yl + .035, f + .006], HEAD);
      if (o.tallTail) S.quad([s * .35 * W, yr - .35, -f - .004], [s * .44 * W, yr - .35, -f + .06], [s * .44 * W, yr + .12, -f + .10], [s * .36 * W, yr + .12, -f + .03], TAIL);
      else S.quad([s * .20 * W, yr - .27, -f - .012], [s * .435 * W, yr - .27, -f + .05], [s * .43 * W, yr - .11, -f + .05], [s * .20 * W, yr - .12, -f - .012], TAIL);
      if (lod === 0) S.box(s * (.5 * W + .07), yb + .09, z3 - .28, .17, .12, .10, paint(), '');
    }
    if (a) { S.end(f + .014, -.19 * W, .19 * W, .30, .30 + .16, DARK); S.end(-f - .014, -.17, .17, o.tailgate ? .62 : .50, o.tailgate ? .77 : .65, PLATE); S.end(f + .02, -.16, .16, .31, .40, PLATE); }
    if (lod === 0) {
      S.end(f + .013, -.225 * W, .225 * W, yh - .245, yh - .125, TRIM);
      for (const s of [-1, 1]) for (const z of [o.zf, o.zr]) { // 輪拱
        const n = 7, R = o.r + .055, p = k => [s * (.5 * W + .004), o.r + Math.sin(k / n * Math.PI) * R, z + Math.cos(k / n * Math.PI) * R];
        S.mid(0, .4, z); for (let k = 1; k < n; k++) S.tri(p(0), p(k), p(k + 1), DARK);
      }
    }
    if (o.sign) { S.mid(0, H - .5, 0); S.box(0, H + .085, -.12, .52, .15, .17, { ...flat(0xf3e9b8, 1, 0, LAMP.sign) }, 'b'); }
    if (lod < 2) S.wheels([o.zf, o.zr], .5 * W + .012, o.r, lod); else for (const s of [-1, 1]) S.side(s, .47 * W, -f + .4, f - .4, .02, .3, DARK);
    return S.out;
  }
  const CARS = {
    sedan: { L: 4.62, W: 1.78, H: 1.45, yr: .99, yb: .95, yh: .80, gh: [-1.80, -1.02, .10, 1.06], wr: .335, panes: [0, .16, .50, .53, .93, 1], zf: 1.38, zr: -1.32, r: .315 },
    hatch: { L: 3.98, W: 1.70, H: 1.50, yr: 1.00, yb: .96, yh: .83, gh: [-1.86, -1.52, .16, 1.10], wr: .345, panes: [0, .12, .50, .53, .93, 1], zf: 1.23, zr: -1.24, r: .30, tailgate: 1 },
    suv: { L: 4.56, W: 1.84, H: 1.69, yr: 1.10, yb: 1.05, yh: .97, gh: [-2.14, -1.72, .14, 1.05], wr: .36, panes: [0, .10, .48, .51, .93, 1], zf: 1.36, zr: -1.33, r: .355, tailgate: 1, tallTail: 1, blackPillar: 1 },
    mpv: { L: 4.62, W: 1.73, H: 1.60, yr: 1.02, yb: .98, yh: .86, gh: [-2.16, -1.90, .26, 1.32], wr: .365, panes: [0, .04, .26, .29, .60, .63, .95, 1], zf: 1.42, zr: -1.33, r: .315, tailgate: 1, tallTail: 1 },
    van: { L: 4.72, W: 1.71, H: 1.96, yr: 1.10, yb: 1.08, yh: 1.02, gh: [-2.26, -2.12, 1.28, 2.05], wr: .42, panes: [0, .04, .34, .37, .68, .71, .95, 1], zf: 1.48, zr: -1.42, r: .32, tailgate: 1, tallTail: 1 }
  };
  CARS.taxi = { ...CARS.sedan, sign: 1 };
  CARS.taxi2 = { ...CARS.mpv, sign: 1 };

  // 小貨車（藍色發財車）：平頭駕駛室、低欄板貨斗，載貨或空車
  function pickup(lod, load) {
    const S = shape(), W = 1.62, x = W / 2, f = 2.18;
    cab(S, { x, f, back: .78, floor: .36, belt: 1.12, H: 1.84, slope: .36, lod });
    S.mid(0, .6, -.7);
    S.box(0, .60, -.72, W * .96, .10, 2.92, paint(.7));
    if (lod < 2) S.box(0, .43, -.72, .72, .22, 2.9, DARK, 't');
    for (const s of [-1, 1]) { S.box(s * (x - .025), .82, -.72, .05, .36, 2.9, paint()); }
    S.box(0, .82, -2.16, W, .36, .05, paint()); S.box(0, .98, .66, W, .68, .05, paint());
    if (load === 1) { // 帆布棚
      const c = flat(0x56707f);
      S.box(0, 1.38, -.72, W * .97, .78, 2.86, c, 'b');
    } else if (load === 2) { S.box(-.18, 1.06, -.5, 1.0, .72, 1.3, flat(0xa98a5e), 'b'); S.box(.42, .90, -1.5, .6, .42, .9, flat(0xc9c5b8), 'b'); if (lod < 2) S.box(-.35, .95, -1.6, .7, .5, .7, flat(0x7d8f5a), 'b'); }
    S.mid(0, .6, 0);
    for (const s of [-1, 1]) S.quad([s * .55, .52, -2.20], [s * .76, .52, -2.20], [s * .76, .64, -2.20], [s * .55, .64, -2.20], TAIL);
    if (lod < 2) S.end(-2.20, -.17, .17, .46, .61, PLATE);
    if (lod < 2) S.wheels([1.42, -1.28], x - .01, .29, lod);
    return S.out;
  }
  // 平頭駕駛室，小貨車與箱型貨車共用
  function cab(S, { x, f, back, floor, belt, H, slope, lod }) {
    const xr = x * .9, zt = f - slope, P = (s, y, z, w = x) => [s * w, y, z];
    S.mid(0, (floor + H) / 2, (back + f) / 2);
    for (const s of [-1, 1]) {
      S.quad(P(s, floor, back), P(s, floor, f), P(s, belt, f), P(s, belt, back), paint());
      if (lod === 2) S.quad(P(s, belt, back), P(s, belt, f), P(s, H - .06, zt, xr), P(s, H - .06, back, xr), GLASS);
      else {
        const e = back + .16, g = f - .13;
        S.quad(P(s, belt, back), P(s, belt, e), P(s, H - .06, e, xr), P(s, H - .06, back, xr), paint());
        S.quad(P(s, belt, e), P(s, belt, g), P(s, H - .14, zt - .13, xr * 1.01), P(s, H - .14, e, xr * 1.01), GLASS);
        S.quad(P(s, H - .14, e, xr * 1.01), P(s, H - .14, zt - .13, xr * 1.01), P(s, H - .06, zt - .1, xr), P(s, H - .06, e, xr), paint());
        S.quad(P(s, belt, g), P(s, belt, f), P(s, H - .06, zt, xr), P(s, H - .06, zt - .13, xr), paint());
      }
    }
    S.quad(P(-1, floor, f), P(1, floor, f), P(1, belt, f), P(-1, belt, f), paint());
    S.quad(P(-1, belt, f), P(1, belt, f), P(1, H - .06, zt, xr), P(-1, H - .06, zt, xr), GLASS);
    S.quad(P(-1, H - .06, back, xr), P(1, H - .06, back, xr), P(1, H, zt - .08, xr * .95), P(-1, H, zt - .08, xr * .95), paint());
    S.quad(P(-1, H - .06, zt, xr), P(1, H - .06, zt, xr), P(1, H, zt - .08, xr * .95), P(-1, H, zt - .08, xr * .95), paint());
    S.quad(P(-1, floor, back), P(1, floor, back), P(1, H - .06, back, xr), P(-1, H - .06, back, xr), paint(.8));
    S.mid(0, .8, f - 1);
    for (const s of [-1, 1]) {
      S.end(f + .012, s * x * .60, s * x * .93, floor + .26, floor + .44, HEAD);
      if (!lod) S.box(s * (x + .12), belt + .28, f - .16, .13, .3, .07, DARK);
    }
    if (lod < 2) { S.end(f + .012, -x * .52, x * .52, floor + .28, floor + .42, TRIM); S.end(f + .02, -x, x, floor - .02, floor + .15, TRIM); S.end(f + .03, -.16, .16, floor + .0, floor + .13, PLATE); }
  }
  function boxTruck(lod) {
    const S = shape(), W = 2.0, x = W / 2, f = 3.1;
    cab(S, { x: x * .95, f, back: 1.55, floor: .48, belt: 1.42, H: 2.25, slope: .3, lod });
    S.mid(0, 1.7, -.85); S.box(0, 1.92, -.82, W, 2.16, 4.56, WHITE, 'b');
    if (lod < 2) { S.box(0, .66, -.82, .9, .36, 4.5, DARK, 't'); for (const s of [-1, 1]) { S.side(s, x + .008, -3.05, 1.42, .86, 1.02, paint()); S.side(s, x - .06, -1.5, .5, .42, .82, TRIM); } S.end(-3.11, -.03, .03, .9, 2.95, TRIM); }
    S.mid(0, 1.2, 0);
    for (const s of [-1, 1]) S.end(-3.115, s * .62, s * .92, .62, .78, TAIL);
    if (lod < 2) S.wheels([2.28, -1.72], x - .06, .39, lod, .3);
    return S.out;
  }
  // 市區公車與客運：車身下半是車色，車門在右側
  function bus(lod, coach) {
    const S = shape(), L = coach ? 11.9 : 11.2, W = 2.5, H = coach ? 3.45 : 3.12, x = W / 2, f = L / 2, y0 = .32, y1 = coach ? 1.75 : 1.28, y2 = coach ? 2.85 : 2.42;
    const M = coach ? paint() : WHITE;
    S.mid(0, 1.6, 0);
    for (const s of [-1, 1]) {
      S.side(s, x, -f, f, y0, y1, paint());
      S.side(s, x, -f, f, y2, H - .12, M, x - .02);
      if (lod) S.side(s, x, -f, f, y1, y2, GLASS);
      else {
        const n = 9, step = (L - .5) / n;
        S.side(s, x, -f, -f + .25, y1, y2, DARK); S.side(s, x, f - .25, f, y1, y2, DARK);
        for (let i = 0; i < n; i++) { const a = -f + .25 + i * step; S.side(s, x, a, a + .07, y1, y2, DARK); S.side(s, x, a + .07, a + step, y1, y2, { ...GLASS, l: LAMP.cabin }); }
      }
      if (lod < 2 && !coach) S.side(s, x + .006, -f + .3, f - .3, y1 - .22, y1 - .08, WHITE);
    }
    S.quad([-x + .02, H - .12, -f], [x - .02, H - .12, -f], [x - .02, H - .12, f - .05], [-x + .02, H - .12, f - .05], M);
    S.box(0, H - .02, -1.2, 1.7, .22, 3.2, WHITE, 'b');
    S.mid(0, 1.6, 0);
    S.end(f, -x, x, y0, 1.05, paint()); S.end(f, -x, x, 1.05, y2 - .02, GLASS, f - .05); S.end(f - .05, -x, x, y2 - .02, H - .12, DARK);
    S.end(f - .035, -.85, .85, y2 + .06, H - .22, flat(0xffa32a, 1, 0, LAMP.sign));
    S.end(-f, -x, x, y0, y1 + .1, paint()); S.end(-f, -x, x, y1 + .1, y2, GLASS); S.end(-f, -x, x, y2, H - .12, M);
    for (const s of [-1, 1]) { S.end(f + .014, s * .72, s * 1.14, .62, .84, HEAD); S.end(-f - .014, s * .98, s * 1.18, .75, 1.25, TAIL); }
    if (lod < 2) {
      S.end(-f - .015, -.8, .8, .62, 1.12, TRIM); S.end(f + .015, -.22, .22, .42, .56, PLATE); S.end(-f - .02, -.22, .22, .42, .56, PLATE);
      for (const z of coach ? [f - 1.35] : [f - 1.35, -.6]) { S.side(-1, x + .012, z - .62, z + .62, .36, y2 - .08, DARK); if (!lod) for (const k of [-1, 1]) S.side(-1, x + .02, z + k * .3 - .25, z + k * .3 + .25, .5, y2 - .2, { ...GLASS, l: LAMP.cabin }); }
      for (const s of [-1, 1]) for (const z of [f - 2.75, -f + 3.1]) { S.mid(0, .5, z); const n = lod ? 4 : 7, R = .56, p = k => [s * (x + .004), .47 + Math.sin(k / n * Math.PI) * R, z + Math.cos(k / n * Math.PI) * R]; for (let k = 1; k < n; k++) S.tri(p(0), p(k), p(k + 1), DARK); }
      if (!lod) for (const s of [-1, 1]) S.box(s * (x + .16), 2.05, f + .12, .16, .42, .1, DARK);
      S.wheels([f - 2.75, -f + 3.1], x + .01, .47, lod, .3);
    }
    return S.out;
  }

  // ───────── 機車與行人：沿用原本遠景人物的產生器，只留用得到的部分 ─────────
  const PAINT = 0xff00ff; // 產生器裡的記號，轉檔時換成烤漆
  function people(T) {
    const pi = Math.PI, tau = pi * 2, { sin, cos } = Math, both = [-1, 1];
    const rng = x => { x = (x >>> 0) ^ 0x57376bc3; return () => { x = x + 0x6d2b79f5 | 0; let z = Math.imul(x ^ x >>> 15, x | 1); z ^= z + Math.imul(z ^ z >>> 7, z | 61); return ((z ^ z >>> 14) >>> 0) / 4294967296; }; };
    const tones = new Map(), tone = c => { if (!tones.has(c)) tones.set(c, new T.Color(c).toArray()); return tones.get(c); }, up = new T.Vector3(0, 1, 0);
    function writer() {
      const pos = [], ink = [], idx = [];
      let basis = null;
      const point = (x, y, z, c, v) => {
        if (basis) { const a = basis.elements; pos.push(a[0] * x + a[4] * y + a[8] * z + a[12], a[1] * x + a[5] * y + a[9] * z + a[13], a[2] * x + a[6] * y + a[10] * z + a[14]); } else pos.push(x, y, z);
        ink.push(Math.min(1, c[0] * v), Math.min(1, c[1] * v), Math.min(1, c[2] * v));
      };
      const local = (m, fn) => { const old = basis; basis = old ? m.premultiply(old) : m; fn(); basis = old; };
      const turn = (x, y, z, ax, ay, az, fn) => local(new T.Matrix4().makeRotationFromEuler(new T.Euler(ax, ay, az, 'YXZ')).setPosition(x, y, z), fn);
      const rings = (c, list, n = 8) => {
        const shade = tone(c), start = pos.length / 3;
        list.forEach(([y, w, d, v = 1, z = 0, x = 0], j) => {
          for (let i = 0; i < n; i++) {
            const a = tau * i / n; point(x + w * sin(a), y, z + d * cos(a), shade, v);
            if (!j) continue;
            const b = start + (j - 1) * n, l = b + i, r = b + (i + 1) % n; idx.push(l, r, l + n, l + n, r, r + n);
          }
        });
      };
      const oval = (c, x, y, z, w, h, d, n = 6, k = 4, shade = 1) => {
        const a = pos.length / 3, col = tone(c); point(x, y - h, z, col, shade * .66);
        for (let j = 1; j < k; j++) {
          const b = a + 1 + (j - 1) * n, r = sin(pi * j / k), v = -cos(pi * j / k);
          for (let i = 0; i < n; i++) {
            const t = tau * i / n; point(x + w * r * sin(t), y + h * v, z + d * r * cos(t), col, shade * (.91 + .09 * v));
            const l = b + i, next = b + (i + 1) % n;
            if (j === 1) idx.push(a, next, l); else idx.push(l - n, next - n, l, l, next - n, next);
            if (j === k - 1) idx.push(l, next, b + n);
          }
        }
        point(x, y + h, z, col, shade);
      };
      const box = (c, x, y, z, w, h, d, shade = 1) => {
        const t = tone(c), P = (i, j, a, v) => point(x + i * w / 2, y + j * h / 2, z + a * d / 2, t, shade * v);
        for (const [f, v] of [[[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], .95], [[[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], .9], [[[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], .88], [[[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], .88], [[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], 1]]) {
          const b = pos.length / 3; for (const q of f) P(...q, v); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        }
      };
      const along = (a, b, fn) => { const v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = v.length(); if (l < 1e-4) return; local(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up, v.normalize())).setPosition(...a), () => fn(l)); };
      const tube = (c, a, b, r, tip = r, n = 5, shade = 1) => along(a, b, l => rings(c, [[0, r, r, .88 * shade], [l, tip, tip, shade]], n));
      return { pos, ink, idx, turn, oval, rings, box, tube };
    }
    // 轉成跟車輛一樣的三角形清單
    function bake(g) {
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(g.pos, 3)); geo.setIndex(g.idx); geo.computeVertexNormals();
      const n = geo.attributes.normal.array, out = [];
      for (const i of g.idx) {
        const [r, a, b] = [g.ink[i * 3], g.ink[i * 3 + 1], g.ink[i * 3 + 2]], p = a === 0 && r === b && r > 0;
        out.push([g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]], p ? { c: [r, r, r], p: 1, g: 1, l: 0 } : { c: [r, a, b], p: 0, g: g.gloss?.(i) || 0, l: g.lamp?.get(i) || 0 });
      }
      return out;
    }
    const trim = 0x2b2f33, steel = 0x8d9194, coats = [0x37475a, 0x7a3b36, 0x2e3032, 0xb9b09c, 0x4f6a52, 0xd8d6cd, 0x6b5b74, 0xc46a3a], helmets = [0xf1efe6, 0x26282b, 0xc9b48f, 0x3f6075, 0x9c2a22, 0xced4dd, 0xe2c24b, 0x6d7f5c],
      jeans = [0x343d4e, 0x27292e, 0x4c5564, 0x77705f];
    function rider(g, z, k, small, back) {
      const { rings: R, oval: O, tube: L, box: B } = g, coat = coats[k % 8], pants = jeans[k % 4], hel = helmets[(k * 5 + back * 3) % 8], y = back ? .05 : 0, n = small ? 5 : 7;
      R(coat, [[.72 + y, .155, .143, .79, z - .07], [.95 + y, .172, .147, .85, z - .04], [1.21 + y, .212, .149, 1, z], [1.30 + y, .11, .10, 1, z + .015]], n);
      O(0xc99a7c, 0, 1.37 + y, z + .07, .1, .13, .12, 6, 3);
      O(hel, 0, 1.52 + y, z + .02, .158, .165, .18, small ? 6 : 8, small ? 3 : 5); if (!small) O(0x1f262b, 0, 1.47 + y, z + .13, .132, .062, .078, 7, 3);
      for (const f of both) {
        if (back) { L(coat, [f * .19, 1.18 + y, z], [f * .20, .93 + y, z + .20], .062, .05, 4); }
        else { L(coat, [f * .175, 1.19, z - .01], [f * .245, 1.02, z + .19], .066, .054, small ? 3 : 5); L(coat, [f * .245, 1.02, z + .19], [f * .26, .97, z + .42], .055, .043, small ? 3 : 5); }
        L(pants, [f * .12, .78 + y, z - .05], [f * (back ? .25 : .17), .72 + y, z + .36], .09, .08, small ? 4 : 6);
        L(pants, [f * (back ? .25 : .17), .72 + y, z + .36], [f * (back ? .26 : .16), .36, z + .27], .076, .055, small ? 4 : 6);
        B(0x2c2d2f, f * (back ? .26 : .16), .30, z + .32, .1, .09, .25);
      }
    }
    // kind：0 停放、1 單人、2 雙載、3 外送
    function scooter(k, kind, lod) {
      const g = writer(), { rings: R, tube: L, oval: O, box: B, turn } = g, n = lod ? 5 : 9;
      if (lod) { // 遠處只要看得出是機車和騎士
        const coat = coats[k % 8], pants = jeans[k % 4], hel = helmets[(k * 5) % 8];
        g.lamp = new Map(); const lit = (code, fn) => { const a = g.pos.length / 3; fn(); for (let i = a; i < g.pos.length / 3; i++) g.lamp.set(i, code); };
        for (const z of [-.60, .62]) B(0x1d1d1f, 0, .235, z, .10, .40, .42);
        R(PAINT, [[.26, .11, .24, .62, -.30], [.62, .21, .46, 1, -.33], [.76, .15, .38, .35, -.32]], 4);
        R(PAINT, [[.24, .12, .12, .62, .34], [.62, .21, .12, 1, .49], [.96, .08, .07, .9, .43]], 4); B(trim, 0, .27, .08, .32, .08, .7); B(trim, 0, 1.0, .4, .62, .05, .05);
        lit(LAMP.head, () => B(0xf6f3e4, 0, .88, .56, .18, .1, .06)); lit(LAMP.tail, () => B(0xa8231b, 0, .62, -.78, .24, .1, .05));
        const who = (z, y, b) => { R(b ? coats[(k + 3) % 8] : coat, [[.74 + y, .16, .15, .8, z - .05], [1.2 + y, .21, .15, 1, z], [1.3 + y, .1, .1, 1, z]], 5); O(hel, 0, 1.49 + y, z + .03, .155, .18, .175, 5, 3); for (const f of both) { B(pants, f * .18, .72 + y, z + .15, .15, .16, .46); B(pants, f * .18, .5, z + .33, .12, .36, .14); if (!b) B(coat, f * .23, 1.06, z + .2, .1, .11, .46); } };
        if (kind) who(kind === 2 ? .02 : -.06, 0, 0); if (kind === 2) who(-.40, .05, 1);
        if (kind === 3) B(k % 2 ? 0xd0186a : 0x1d2322, 0, 1.03, -.62, .46, .46, .44);
        return bake(g);
      }
      g.lamp = new Map(); const lit = (code, fn) => { const a = g.pos.length / 3; fn(); for (let i = a; i < g.pos.length / 3; i++) g.lamp.set(i, code); };
      for (const z of [-.60, .62]) turn(0, .235, z, 0, 0, pi / 2, () => { R(0x1d1d1f, [[-.05, .19, .19, .8], [-.045, .235, .235, 1], [.045, .235, .235, 1], [.05, .19, .19, .8]], 12); for (const f of both) R(steel, [[f * .052, .135, .135, 1], [f * .058, .02, .02, .75]], 8); });
      B(trim, 0, .26, .08, .34, .09, .74);
      R(PAINT, [[.26, .11, .22, .62, -.30], [.44, .175, .38, .8, -.35], [.58, .215, .45, 1, -.34], [.67, .19, .41, 1, -.32]], n);
      R(0x232427, [[.65, .19, .40, .9, -.32], [.735, .195, .41, 1, -.32], [.78, .13, .33, 1, -.32], [.785, .01, .01, 1, -.32]], n);
      R(PAINT, [[.22, .12, .11, .62, .32], [.55, .205, .11, 1, .47], [.80, .165, .10, 1, .49], [.94, .06, .05, .8, .43]], n);
      O(PAINT, 0, .43, .63, .11, .06, .2, lod ? 5 : 7, 3);
      lit(LAMP.head, () => O(0xf6f3e4, 0, .90, .545, .10, .055, .05, 6, 3)); lit(LAMP.tail, () => O(0xa8231b, 0, .60, -.765, .13, .05, .05, 6, 3));
      if (!lod) { B(0xe3e4de, 0, .46, -.80, .17, .10, .015); L(steel, [-.17, .29, -.42], [-.18, .33, -.80], .058, .045, 6); for (const f of both) { L(steel, [f * .08, .21, .61], [f * .08, .55, .52], .026, .032, 4); L(trim, [f * .15, .98, .42], [f * .25, 1.13, .47], .012, .011, 3); O(trim, f * .265, 1.14, .47, .058, .037, .02, 5, 3); } }
      L(trim, [-.32, .985, .38], [.32, .985, .38], .024, .024, 4);
      if (!kind) { if (!lod) L(steel, [.12, .24, -.05], [.2, .02, -.12], .014, .014, 3); }
      else rider(g, kind === 2 ? .02 : -.06, k, false, 0);
      if (kind === 2) rider(g, -.40, k + 3, false, 1);
      if (kind === 3) { const c = k % 2 ? 0xd0186a : 0x1d2322; B(c, 0, 1.03, -.62, .46, .46, .44); B(k % 2 ? 0xf3f0ee : 0x2fae5e, 0, 1.05, -.843, .24, .16, .008); if (!lod) B(trim, 0, .79, -.62, .4, .03, .4); }
      return bake(g);
    }
    function person(k, lod) {
      const r = rng(k * 977 + 41), g = writer(), { rings: R, tube: L, oval: O, box: B } = g, pick = a => a[r() * a.length | 0], n = lod ? 4 : 7;
      const h = [1.58, 1.72, 1.66, 1.78, 1.62, 1.55, 1.70, 1.22][k % 8] + (r() - .5) * .06, w = h < 1.4 ? .82 : .95 + r() * .14, hip = h * .51, sh = h * .838, coat = pick(coats), pants = pick(jeans), hair = pick([0x2b2321, 0x211f1f, 0x4a372e, 0x8a8682]), skin = pick([0xe6bd9d, 0xd9a988, 0xc48f70]), skirt = k % 5 === 2, pose = k % 4, bag = k % 3 === 1;
      R(coat, [[hip - .05, .175 * w, .125 * w, .7], [hip + .16, .165 * w, .125 * w, .9], [sh - .07, .195 * w, .135 * w, 1], [sh + .01, .09 * w, .07 * w, .9]], n);
      for (const f of both) {
        const s = pose === 3 ? f * .13 : f * .02;
        L(skirt ? skin : pants, [f * .085 * w, hip, 0], [f * .09 * w, hip * .53, s * .7], .084 * w, .062 * w, n - 1); L(skirt ? skin : pants, [f * .09 * w, hip * .56, s * .7], [f * .09 * w, .08, s - (pose === 3 ? .03 : 0)], .062 * w, .046 * w, n - 1);
        B(0x2d2d30, f * .09 * w, .04, s + .045, .09 * w, .08, .24 * w);
        const e = [f * .225 * w, hip + (sh - hip) * .42, pose === 1 ? .10 : 0], q = pose === 1 ? [f * .06, hip + (sh - hip) * .62, .25] : pose === 2 && f > 0 ? [f * .16, sh - .08, .2] : [f * .235 * w, hip - .01, pose === 3 ? -s * .9 : .05];
        L(coat, [f * .185 * w, sh - .04, 0], e, .06 * w, .05 * w, n - 1); L(coat, e, q, .05 * w, .036 * w, n - 1); if (!lod) O(skin, ...q, .038, .05, .04, 5, 3);
      }
      if (skirt) R(pants, [[hip * .55, .22 * w, .18 * w, .8], [hip + .04, .172 * w, .135 * w, 1]], n);
      if (!lod) L(skin, [0, sh - .02, 0], [0, sh + .1, .01], .05, .05, 5);
      O(skin, 0, h - .12, .015, .083, .115, .098, lod ? 5 : 8, lod ? 3 : 5); O(hair, 0, h - .075, -.022, .096, .1, .11, lod ? 5 : 8, lod ? 3 : 5); if (k % 4 === 1) O(hair, 0, h - .2, -.07, .085, .13, .05, 5, 3);
      if (bag) O(pick([0x84553b, 0x394a55, 0x31323a]), 0, sh - .2, -.17 * w, .14, .2, .09, 6, lod ? 3 : 4);
      if (k % 7 === 3 && !lod) { L(0x3a3c40, [.24, hip + .35, .1], [.24, h + .22, .06], .01, .01, 4); R(pick([0x3b5b8c, 0xb8434a, 0x2f3134, 0xd9b84d]), [[h + .02, .5, .5, .8, .06, .1], [h + .16, .3, .3, 1, .06, .1], [h + .22, .02, .02, 1, .06, .1]], 8); }
      return bake(g);
    }
    return { scooter, person };
  }

  // 各組模型。車輛三級共用同一份編號；機車與行人兩級。
  window.street90Models = T => {
    const { scooter, person } = people(T);
    const big = ['sedan', 'hatch', 'suv', 'mpv', 'van', 'taxi', 'taxi2'].map(k => [k, l => car(CARS[k], l)]);
    big.push(['pickup', l => pickup(l, 0)], ['pickupTarp', l => pickup(l, 1)], ['pickupLoad', l => pickup(l, 2)], ['truck', boxTruck], ['bus', l => bus(l, false)], ['coach', l => bus(l, true)]);
    const small = [];
    for (let k = 0; k < 2; k++) small.push(['park' + k, l => scooter(k, 0, l)]);
    for (let k = 0; k < 6; k++) small.push(['ride' + k, l => scooter(k, 1, l)]);
    for (let k = 0; k < 3; k++) small.push(['duo' + k, l => scooter(k + 1, 2, l)]);
    for (let k = 0; k < 2; k++) small.push(['box' + k, l => scooter(k + 4, 3, l)]);
    for (let k = 0; k < 16; k++) small.push(['man' + k, l => person(k, l)]);
    const size = { sedan: [1.78, 4.62], hatch: [1.7, 3.98], suv: [1.84, 4.56], mpv: [1.73, 4.62], van: [1.71, 4.72], taxi: [1.78, 4.62], taxi2: [1.73, 4.62], pickup: [1.62, 4.38], pickupTarp: [1.62, 4.38], pickupLoad: [1.62, 4.38], truck: [2, 6.22], bus: [2.5, 11.2], coach: [2.5, 11.9] };
    return { big, small, size };
  };
})();
