// 臺鐵的蒸汽機車：CK101、CK124（水櫃機車）、CT250、CT273 與 DT668（後面帶煤水車）。軸式、輪徑、軸距與全長照公開諸元，外形照實車照片量。
// 煤水車自己一節，過彎才會跟機車折開。連桿跟著動輪轉。
import { tools, frameGeo, sides, PAINT, IRON, SOOT, STEEL } from './shed-kit.mjs';
import { finish } from './dl39.mjs';
const { PI, sin, cos, sqrt, max, min, hypot } = Math, TAU = PI * 2;
const BLACK = '#1b1d1f', TRIM = '#ece8dc', GOLD = '#c9a24a', PLATE = '#b3261c', ROD = '#b8322a', COAL = '#141618', px = (x, y, w, h) => [x / 458, y / 528, (x + w) / 458, (y + h) / 528], TILE = { plate: px(8, 8, 300, 92) };
export const decals = no => (c, p, dest, { rect, text }) => { rect(0, 0, 458, 528, 0, BLACK); rect(2, 2, 312, 104, 4, '#e9dfc4'); rect(9, 9, 298, 90, 3, PLATE); text(p.no || no, 158, 56, 66, '#f6efdc', 270, 700); };

// z 往車頭。axles 是 [導輪, 動輪, 從輪]；rim 是輪緣與走道邊的顏色。輸出的 chimney 是煙囪口 [往左, 離軌面, 往車頭, 半徑]，煙從那裡冒（smoke.mjs）
const SPEC = {
  ck124: { no: 'CK124', length: 11.35, L: 5.3, R: .7, lead: [4.3], drive: [1.9, 0, -1.9], trail: [-4.4], main: 1, y: 2.27, r: .64, box: [4.25, 1.35, .67], chimney: [3.62, 3.78, .2], domes: [[2.35, .3, .5], [.95, .32, .5]], lamp: [4.02, 3.17], trim: GOLD,
    board: [[.95, 1.62], [3.2, 1.62], [3.75, 1.2], [5.1, 1.2]], plate9: [[3.05, 1.64], [3.05, 2.86], [4.3, 2.86], [4.3, 1.24], [3.75, 1.24]], cyl: [3.12, .74, .34], cab: { z: -2.75, d: 1.7, w: 2.74, lo: 1.3, eave: 3.18, hi: 3.66 },
    ends: [[-.95, .5, 2.8, .72], [.95, .5, 2.8, .72]], rear: [[-.55, .36, 3.0, .36], [.55, .36, 3.0, .36]], side: [-2.62, .84, 2.7, .72], tank: [-1.88, .95, 1.36, 2.5], bunker: [-5.12, -3.6, 2.72] },
  // CK101：沒有導煙板，駕駛室前面是圓窗與圓角窗，側水櫃上有四條加強條
  ck101: { no: 'CK101', length: 11.405, L: 5.36, R: .625, small: .381, lead: [3.88], drive: [1.6, -.305, -2.21], trail: [-4.19], main: 1, y: 2.24, r: .6, box: [3.95, 1.3, .63], chimney: [3.24, 3.56, .2], domes: [[2.1, .42, .62], [-.05, .27, .42]], lamp: [3.86, 3.02], trim: GOLD,
    board: [[-5.1, 1.32], [2.85, 1.32], [3.15, 1.08], [5.2, 1.08]], cyl: [2.95, .68, .33], cab: { z: -3.52, d: 1.6, w: 2.6, lo: 1.34, eave: 3.06, hi: 3.6 }, ports: true,
    ends: [[-.86, .44, 2.72, .62], [.86, .44, 2.72, .62], [-.3, .34, 2.98, .34], [.3, .34, 2.98, .34]], rear: [[-.5, .34, 2.9, .34], [.5, .34, 2.9, .34]], side: [-3.4, .82, 2.62, .66], tank: [-2.66, 1.72, 1.36, 2.42], ribs: [-2.45, -.95], bunker: [-5.2, -4.32, 2.5] },
  // CT250：CT273 的前一型，輻條輪、整臺素黑
  ct250: { no: 'CT251', length: 12.42, L: 5.95, R: .875, lead: [4.82, 2.92], drive: [1.36, -.54, -2.44], trail: [-5.12], main: 1, y: 2.5, r: .78, box: [4.72, 1.7, .76], chimney: [4.05, 3.9, .22], domes: [[.45, 2.35, .56, .44]], lamp: [4.55, 3.38], trim: '#3a4044', rim: '#565d61',
    board: [[-3.5, 1.96], [3.2, 1.96], [3.95, 1.32], [5.75, 1.32]], plate9: [[3.55, 1.7], [3.55, 3.2], [3.75, 3.3], [5.02, 3.3], [5.12, 2.0], [5.02, 1.36], [4.1, 1.36]], cyl: [3.86, .9, .36], cab: { z: -4.45, d: 1.8, w: 2.78, lo: 1.45, eave: 3.3, hi: 3.8 },
    ends: [[-1.1, .44, 2.97, .76], [1.1, .44, 2.97, .76]], rear: [], side: [-4.24, .92, 2.87, .7], heater: 'deck', tender: { length: 7.93, L: 3.7, axles: [1.78, -1.82], axle: 1.75, hi: 2.95 } },
  ct273: { no: 'CT273', length: 12.4, L: 5.95, R: .875, lead: [4.7, 2.85], drive: [1.3, -.6, -2.5], trail: [-4.75], main: 1, y: 2.52, r: .79, box: [4.75, 1.7, .76], chimney: [4.1, 3.94, .21], domes: [[.35, 2.6, .52, .44]], lamp: [4.5, 3.4], trim: TRIM,
    board: [[-3.5, 1.98], [3.15, 1.98], [3.95, 1.32], [5.75, 1.32]], plate9: [[3.1, 2.0], [3.1, 3.3], [5.05, 3.3], [5.05, 1.36], [3.98, 1.36]], cyl: [3.78, .9, .36], cab: { z: -4.45, d: 1.8, w: 2.78, lo: 1.45, eave: 3.32, hi: 3.78 },
    ends: [[-1.1, .44, 2.99, .76], [1.1, .44, 2.99, .76]], rear: [], side: [-4.28, .85, 2.89, .7], heater: 'deck', tender: { length: 7.88, L: 3.68, axles: [1.78, -1.82], axle: 1.75, hi: 2.95 } },
  dt668: { no: 'DT668', length: 12.0, L: 5.75, R: .7, lead: [4.55], drive: [2.2, .65, -.9, -2.45], trail: [-4.7], main: 2, y: 2.5, r: .86, box: [4.55, 1.75, .8], chimney: [3.75, 3.9, .21], domes: [[.25, 2.9, .58, .42]], lamp: [4.42, 3.72], trim: TRIM,
    board: [[-3.35, 1.9], [3.0, 1.9], [3.85, 1.28], [5.55, 1.28]], plate9: [[3.0, 1.92], [3.0, 3.22], [4.42, 3.22], [4.9, 2.78], [4.9, 1.32], [3.88, 1.32]], cyl: [3.75, .76, .38], cab: { z: -4.3, d: 1.8, w: 2.8, lo: 1.45, eave: 3.32, hi: 3.78 },
    ends: [[-1.13, .4, 2.97, .64], [1.13, .4, 2.97, .64]], rear: [], side: [-4.12, .82, 2.89, .68], heater: 'top', tender: { length: 7.73, L: 3.6, axles: [1.74, -1.76], axle: 1.72, hi: 2.95 } },
};

function engine(S) {
  const { L, y, r, box: [zf, zl, zr], cab: K, R } = S, W = K.w / 2, back = K.z - K.d / 2, face = K.z + K.d / 2, reach = [1.55, 4.2, L + .6];
  return (g, c, fine, low) => {
    const from = g.p.length / 3, k = tools(g, low), N = low ? 14 : 36, M = low ? 8 : 16, [cz, cy, cr] = S.cyl;
    if (!fine) {
      // 煙室、鍋爐外皮與箍帶、火箱
      const seg = (a, b, q) => Array.from({ length: 5 }, (_, i) => [q, a + (b - a) * i / 4]);
      k.lathe([0, y, zf], [0, 0, -1], [[0, -.13], [.2, -.125], [zr * .55, -.095], [zr * .8, -.04], [zr - .13, 0], [zr - .02, .005], [zr, .025], ...seg(.05, zl, zr), [r, zl + .05], ...seg(zl + .1, zf - face - .9, r), [r + .05, zf - face - .6], ...seg(zf - face - .5, zf - face + .05, r + .05)], N, BLACK);
      for (let z = zf - zl - .1; z > face + .3; z -= 1.12) k.lathe([0, y, z], [0, 0, -1], [[r, 0], [r + .012, .004], [r + .012, .05], [r, .054]], N, S.trim === GOLD && !S.ribs ? GOLD : '#2a2d30', S.trim === GOLD ? PAINT : IRON);
      k.box(0, y - .72, face + .75, 1.5, 1.2, 1.7, SOOT, IRON, .08); k.box(0, 1.02, -.1, 1.0, .5, 2 * L - 1.4, SOOT, IRON, .02); for (const s of sides) k.box(s * .5, 1.05, -.1, .05, .62, 2 * L - .8, '#1a1c1e', IRON);
      // 煙囪、汽包與砂箱、頭燈
      const [hz, hy, hr] = S.chimney, h0 = y + zr - .06; k.lathe([0, h0, hz], [0, 1, 0], [[hr + .17, 0], [hr + .07, .07], [hr, .16], [hr - .01, hy - h0 - .1], [hr + .045, hy - h0 - .08], [hr + .05, hy - h0 - .02], [hr + .02, hy - h0], [hr - .04, hy - h0], [hr - .05, hy - h0 - .3]], low ? 12 : 24, BLACK);
      for (const [z, a, b, w] of S.domes) if (w) loaf(k, z, z + a, y + r - .12, b, w, low); else k.lathe([0, y + r - .06, z], [0, 1, 0], [[a + .06, 0], [a, .08], [a, b * .55], [a * .9, b * .78], [a * .62, b * .94], [a * .3, b], [0, b + .01]], low ? 12 : 24, BLACK);
      const [lz, ly] = S.lamp; k.box(0, ly - .24, lz - .06, .1, .2, .1, SOOT, IRON); k.lathe([0, ly, lz - .16], [0, 0, 1], [[0, 0], [.12, .01], [.17, .06], [.17, .2]], M, BLACK); k.light(0, ly, lz + .04, 1, .14, { lit: true, rim: S.trim === GOLD && !S.ribs ? GOLD : '#2f3437', deep: .05 });
      // 煙室門的箍、把手與號牌
      k.lathe([0, y, zf + .006], [0, 0, 1], [[zr - .17, 0], [zr - .165, .02], [zr - .13, .02], [zr - .125, 0]], N, '#33383b', IRON); k.lathe([0, y - .06, zf + .11], [0, 0, 1], [[.05, 0], [.05, .05], [0, .055]], 10, STEEL, IRON); plate(k, [0, y + .3, zf + .1], [1, 0, 0], [0, 0, 1], .62, .2);
      for (const e of sides) k.box(-(zr - .22), y + e * .22, zf + .02, .34, .06, .05, '#2b2f32', IRON);
      // 走道板：外緣一道邊線
      walk(k, S.board, .5, 1.36, S.trim);
      for (const s of sides) {
        // 導煙板與邊框
        if (S.plate9) { const P = S.plate9, x = s * 1.33, q = d => P.map(([z, v]) => [x + s * d, v, z]); fan(k, q(.008), [s, 0, 0], BLACK); fan(k, q(-.008), [-s, 0, 0], BLACK); for (let i = 0; i < P.length; i++) { const [a, b] = [P[i], P[(i + 1) % P.length]]; k.tube([[x, a[1], a[0]], [x, b[1], b[0]]], .013, S.trim === GOLD ? BLACK : i > 0 && i < P.length - 2 ? S.trim : BLACK, PAINT, 5); }
        for (const v of [P[1][1] - .25, P[0][1] + .2]) k.tube([[x, v, P[1][0] + .5], [s * (zr - .02), v + .08, P[1][0] + .5]], .014, BLACK, PAINT, 5); }
        // 汽缸、汽室與往上接煙室的汽管
        k.lathe([s * 1.08, cy, cz + .46], [0, 0, -1], [[0, -.05], [cr * .5, -.04], [cr * .62, 0], [cr, .01], [cr, .9], [cr * .6, .91], [0, .92]], low ? 14 : 28, BLACK); k.lathe([s * 1.02, cy + cr + .17, cz + .56], [0, 0, -1], [[0, 0], [.13, .01], [.19, .04], [.19, 1.06], [.13, 1.1], [0, 1.1]], M, BLACK); k.box(s * .82, cy + .2, cz, .5, .6, .8, SOOT, IRON, .03);
        k.tube([[s * 1.0, cy + cr + .2, cz], [s * .98, y - .25, cz], [s * (zr - .15), y + .15, cz]], .12, BLACK, PAINT, low ? 7 : 12, .3);
        // 十字頭的上下滑板、閥動機構的支架
        for (const e of sides) k.box(s * 1.08, cy + e * .15, cz - .98, .09, .035, 1.05, STEEL, IRON); k.box(s * 1.08, cy + .1, cz - 1.52, .3, .7, .07, SOOT, IRON); k.box(s * .95, cy + .62, cz - 1.75, .5, .1, .14, SOOT, IRON, .01);
        k.tube([[s * 1.2, cy + cr + .17, cz - .55], [s * 1.2, cy + .5, cz - 1.72]], .022, STEEL, IRON, 6);
        // 沿鍋爐的扶手與管線、走道下的風缸與空氣壓縮機
        k.tube([[s * (r + .07), y + .3, zf - .25], [s * (r + .07), y + .3, face]], .016, S.trim === GOLD && !S.ribs ? GOLD : '#3b4145', IRON, 6); k.lathe([s * 1.02, S.board[0][1] - .26, face + 1.75], [0, 0, -1], [[0, 0], [.13, .02], [.17, .07], [.17, 1.3], [.13, 1.36], [0, 1.38]], M, '#1f2224', IRON);
      }
      k.lathe([-(r + .17), y - .32, .7], [0, 1, 0], [[.13, 0], [.13, .3], [.09, .32], [.09, .4], [.14, .42], [.14, .72], [.06, .76], [0, .76]], M, '#24282a', IRON);
      if (S.heater) { const t = S.heater === 'top', o = t ? [-.72, y + zr + .13, zf - .3] : [-.95, 1.68, zf + .55], w = t ? 1.44 : 1.9, q = t ? .22 : .29; k.lathe(o, [1, 0, 0], [[0, -.03], [q * .7, -.02], [q, .03], [q, w - .03], [q * .7, w + .02], [0, w + .03]], low ? 12 : 24, BLACK); for (const u of [.14, w - .14]) k.lathe([o[0] + u - .02, o[1], o[2]], [1, 0, 0], [[q, 0], [q + .014, .005], [q + .014, .045], [q, .05]], low ? 12 : 24, '#33383b', IRON); }
      cabin(k, S, W, back, face, low); if (S.tank) tanks(k, S, W, low, M);
      pilot(k, S, L, 1, low); if (!S.tender) { pilot(k, S, L, -1, low); } else k.box(0, 1.1, -L + .25, 2.4, .22, .6, SOOT, IRON, .02);
      return finish(g, c, from, k.thin, false, reach);
    }
    // 近看：鍋爐上的管線、螺栓、排障柵的細桿、注水管
    for (const s of sides) {
      k.tube([[s * (r + .03), y + .52, zf - zl - .2], [s * (r + .03), y + .52, face + .1]], .02, '#33383b', IRON, 5); k.tube([[s * (r + .02), y - .1, zf - zl], [s * (r + .02), y - .1, face + 1], [s * (r + .1), y - .5, face + .6], [s * (r + .1), y - .6, face]], .026, '#7a4a30', IRON, 6, .15);
      if (!low) { const [dz] = S.domes[0]; for (const e of [0, .16]) k.tube([[s * .3, y + r + .2, dz + .4 + e], [s * (r + .03), y + .1, dz + .3 + e], [s * (r - .02), y - .55, dz + .2 + e]], .013, '#2e3336', IRON, 5, .3); }
      k.tube([[s * W + s * .05, K.lo + .15, back + .08], [s * W + s * .05, 2.75, back + .08]], .016, S.trim === GOLD ? GOLD : TRIM, IRON, 6); k.tube([[s * W + s * .05, K.lo + .15, back + .5], [s * W + s * .05, 2.3, back + .5]], .016, S.trim === GOLD ? GOLD : TRIM, IRON, 6);
    }
    if (!low) for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; k.lathe([(zr - .075) * cos(a), y + (zr - .075) * sin(a), zf + .004], [0, 0, 1], [[.015, 0], [.012, .012], [0, .015]], 6, '#33383b', IRON); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.tube([[0, y - .06, zf + .15], [.13 * cos(a), y - .06 + .13 * sin(a), zf + .15]], .009, S.trim === GOLD ? GOLD : STEEL, IRON, 5); } k.tube(Array.from({ length: 17 }, (_, i) => [.13 * cos(i / 16 * TAU), y - .06 + .13 * sin(i / 16 * TAU), zf + .15]), .011, S.trim === GOLD ? GOLD : STEEL, IRON, 5);
    finish(g, c, from, k.thin, true, reach);
  };
}
const fan = (k, P, n, color, mode = PAINT) => { for (let i = 1; i + 1 < P.length; i++) k.put([P[0], P[i], P[i + 1]], n, color, mode); };
export function plate(k, o, u, n, w, h) { k.box(...o.map((v, i) => v + n[i] * .008), ...[0, 1, 2].map(i => Math.abs(u[i]) * w + (i === 1 ? h : 0) + Math.abs(n[i]) * .02), '#8a7440', IRON); k.decal(k.add(o, n, .021), u, n, w, h, TILE.plate, PAINT); }
// 汽包與砂箱合成一座的長形圓包
function loaf(k, a, b, y0, h, w, low) {
  const N = low ? 6 : 12, n = low ? 3 : 6, ring = (z, s) => Array.from({ length: N + 1 }, (_, i) => { const q = PI * i / N; return [[w * s * cos(q), y0 + (h + .02) * sin(q) * s, z], [cos(q) / w, sin(q) / h, 0]]; }), rows = []; for (let i = 0; i <= n; i++) { const q = PI / 2 * (1 - i / n); rows.push([a + .32 * (1 - sin(q)), max(.02, cos(q)), -sin(q)]); } for (let i = 0; i <= n; i++) { const q = PI / 2 * i / n; rows.push([b - .32 * (1 - sin(q)), max(.02, cos(q)), sin(q)]); }
  for (let i = 1; i < rows.length; i++) { const [p, q] = [rows[i - 1], rows[i]], A = ring(p[0], p[1]), B = ring(q[0], q[1]), f = (v, e) => k.unit([v[0] * (1 - Math.abs(e)) * .5, v[1] * (1 - Math.abs(e)) * .5, e]); for (let j = 0; j < N; j++) k.put([A[j][0], A[j + 1][0], B[j + 1][0], B[j][0]], [f(A[j][1], p[2]), f(A[j + 1][1], p[2]), f(B[j + 1][1], q[2]), f(B[j][1], q[2])], BLACK); }
}
// 走道板：pts 是 [z, 高度]，由後往前
function walk(k, pts, x0, x1, trim) {
  for (const s of sides) for (let i = 1; i < pts.length; i++) { const [a, p] = pts[i - 1], [b, q] = pts[i], l = hypot(b - a, q - p), n = [0, (b - a) / l, (p - q) / l], T = .05, m = max(1, Math.ceil(l / 1)); for (let j = 0; j < m; j++) { const u = t => a + (b - a) * t, v = t => p + (q - p) * t, [e, f] = [j / m, (j + 1) / m]; k.put([[s * x0, v(e), u(e)], [s * x1, v(e), u(e)], [s * x1, v(f), u(f)], [s * x0, v(f), u(f)]], n, '#25292b', IRON); k.put([[s * x0, v(e) - T, u(e)], [s * x1, v(e) - T, u(e)], [s * x1, v(f) - T, u(f)], [s * x0, v(f) - T, u(f)]], [0, -1, 0], SOOT, IRON); k.put([[s * x1, v(e), u(e)], [s * x1, v(f), u(f)], [s * x1, v(f) - .075, u(f)], [s * x1, v(e) - .075, u(e)]], [s, 0, 0], trim); } }
}
// 駕駛室：留窗洞的牆與圓弧屋頂。帶煤水車的後面敞開
function cabin(k, S, W, back, face, low) {
  const K = S.cab, line = Array.from({ length: 7 }, (_, i) => { const q = PI / 2 * i / 6; return [(W + .06) * cos(q) ** .72, K.eave + (K.hi - K.eave) * sin(q)]; }), [sz, sw, sy, sh] = S.side, a = back - (S.tender ? .5 : .06), b = face + .12, gum = S.trim === GOLD ? GOLD : '#5d4630';
  for (const s of sides) {
    k.wall((z, y) => [s * W, y, z], [s, 0, 0], back, face, K.lo - .1, K.eave, [[sz, sw, sy, sh]], BLACK); k.pane([s * W, sy, sz], [0, 0, 1], [s, 0, 0], sw, sh, .05, BLACK, { gum, wide: .035 }); plate(k, [s * W, 2.15, K.z + .05], [0, 0, -s], [s, 0, 0], .66, .2);
    k.ribbon((z, y) => [s * (W + .006), y, z], [s, 0, 0], [[back, K.lo - .1, K.lo - .05], [face, K.lo - .1, K.lo - .05]], S.trim); k.box(s * (W + .06), sy + sh / 2 + .09, sz, .16, .02, sw + .2, BLACK, PAINT);
    for (let i = 0; i < 3; i++) k.box(s * (W - .1), .42 + i * .32, back + .3, .24, .035, .42, '#2e3336', IRON); for (const d of sides) k.box(s * (W - .02), .86, back + .3 + d * .2, .03, .95, .03, SOOT, IRON);
  }
  for (const [z, e, holes] of [[face, 1, S.ends], [back, -1, S.rear]]) { if (e < 0 && S.tender) { k.wall((x, y) => [x, y, z], [0, 0, e], -W, W, 2.9, K.eave, [], BLACK); } else k.wall((x, y) => [x, y, z], [0, 0, e], -W, W, K.lo, K.eave, holes, BLACK); for (const [x, w, y, h] of holes) k.pane([x, y, z], [e, 0, 0], [0, 0, e], w, h, e < 0 || S.ports && w === h ? w / 2 - .01 : S.ports ? .16 : .06, BLACK, { gum, wide: .03, round: e < 0 || S.ports ? 6 : 4 }); for (let i = 1; i < line.length; i++) k.put([[-min(W, line[i - 1][0]), line[i - 1][1], z], [min(W, line[i - 1][0]), line[i - 1][1], z], [line[i][0], line[i][1], z], [-line[i][0], line[i][1], z]], [0, 0, e], BLACK); }
  for (const s of sides) for (let i = 1; i < line.length; i++) { const [x0, y0] = line[i - 1], [x1, y1] = line[i], n = j => { const q = PI / 2 * j / 6; return k.unit([s * cos(q) / W, sin(q) / (K.hi - K.eave) * .45, 0]); }, u = .025; for (let j = 0; j < 3; j++) { const p = a + (b - a) * j / 3, q = a + (b - a) * (j + 1) / 3; k.put([[s * x0, y0 + u, p], [s * x0, y0 + u, q], [s * x1, y1 + u, q], [s * x1, y1 + u, p]], [n(i - 1), n(i - 1), n(i), n(i)], BLACK); k.put([[s * x0, y0, p], [s * x0, y0, q], [s * x1, y1, q], [s * x1, y1, p]], n(i).map(v => -v), SOOT, IRON); } for (const [z, e] of [[a, -1], [b, 1]]) k.put([[s * x0, y0 + u, z], [s * x1, y1 + u, z], [s * x1, y1, z], [s * x0, y0, z]], [0, 0, e], BLACK); }
  k.box(0, K.hi + .06, K.z, .8, .1, .7, BLACK, PAINT, .02);
}
// 水櫃機車：鍋爐兩旁的側水櫃、駕駛室後面的煤櫃
function tanks(k, S, W, low, M) {
  const [a, b, y0, y1] = S.tank, [p, q, y2] = S.bunker, m = (a + b) / 2;
  for (const s of sides) { k.box(s * 1.02, (y0 + y1) / 2, m, .68, y1 - y0, b - a, BLACK, PAINT, .035); const x = s * 1.366; if (S.ribs) { for (let i = 0; i < 4; i++) k.box(x, y0 + .34 + i * .14, (S.ribs[0] + S.ribs[1]) / 2, .03, .035, S.ribs[1] - S.ribs[0], '#2c3033', PAINT, .008); plate(k, [x, y1 - .4, -.35], [0, 0, -s], [s, 0, 0], .46, .2); } else for (const [z0, z1, u, v] of [[a + .08, b - .08, y1 - .1, y1 - .08], [a + .08, b - .08, y0 + .08, y0 + .1], [a + .08, a + .1, y0 + .08, y1 - .08], [b - .1, b - .08, y0 + .08, y1 - .08]]) k.put([[x, v, z0], [x, v, z1], [x, u, z1], [x, u, z0]], [s, 0, 0], GOLD); k.lathe([s * 1.05, y1, b - .5], [0, 1, 0], [[.16, 0], [.16, .06], [.12, .09], [0, .1]], M, BLACK); }
  k.box(0, (1.3 + y2) / 2, (p + q) / 2, 2 * W, y2 - 1.3, q - p, BLACK, PAINT, .05); k.box(0, y2 + .06, (p + q) / 2, 2 * W - .4, .2, q - p - .3, COAL, IRON, .08);
  for (const s of sides) { const x = s * (W + .005); if (!S.ribs) for (const [z0, z1, u, v] of [[p + .12, q - .1, y2 - .14, y2 - .12], [p + .12, q - .1, 1.42, 1.44], [p + .12, p + .14, 1.42, y2 - .12], [q - .12, q - .1, 1.42, y2 - .12]]) k.put([[x, v, z0], [x, v, z1], [x, u, z1], [x, u, z0]], [s, 0, 0], GOLD); k.light(s * .95, 1.95, p - .01, -1, .1, { rim: '#8a1a16', glass: '#c42a22', deep: .06 }); }
  plate(k, [0, 2.3, p], [-1, 0, 0], [0, 0, -1], .6, .19);
}
// 端樑、連結器與排障柵
function pilot(k, S, L, e, low) {
  const z = e * (L - .06); k.box(0, .98, z, 2.5, .34, .16, BLACK, PAINT, .015); k.coupler(z + e * .08, e, .88); for (const s of sides) { k.hose(s * .42, z + e * .06, e); k.tube([[s * 1.2, 1.15, z], [s * 1.2, 1.62, z], [s * .72, 1.62, z], [s * .72, 1.15, z]], .016, S.trim, IRON, 6, .06); if (e > 0 || S.tank) k.marker(s * 1.08, 1.3, z + e * .02, e, .07, '#a3211b');
    k.box(s * 1.08, .62, z - e * .12, .34, .04, .3, '#2e3336', IRON); k.box(s * 1.22, .8, z - e * .12, .03, .4, .24, SOOT, IRON); }
  const top = .78, lo = .16, out = .34; k.tube([[-1.02, top, z + e * .1], [1.02, top, z + e * .1]], .025, BLACK, PAINT, 6); k.tube([[-1.12, lo, z + e * .1], [0, lo, z + e * (out + .1)], [1.12, lo, z + e * .1]], .03, BLACK, PAINT, 6);
  for (let i = -5; i <= 5; i++) { const x = i * .2; k.tube([[x * .92, top, z + e * .1], [x, lo, z + e * (.1 + out * (1 - Math.abs(x) / 1.12))]], .019, BLACK, PAINT, low ? 4 : 6); }
}

// 煤水車
function tender(S) {
  const { L, hi } = S.tender, W = 1.36, reach = [1.55, 4, L + .6];
  return (g, c, fine, low) => {
    const from = g.p.length / 3, k = tools(g, low); if (fine) { for (const s of sides) { k.grab([s * W, 1.4, L - .2], [s * W, 2.7, L - .2], [s, 0, 0], .06, .016); k.grab([s * W, 1.4, -L + .3], [s * W, 2.7, -L + .3], [s, 0, 0], .06, .016); if (!low) for (let i = -2; i <= 2; i++) k.seam([s * W, 1.32, i * 1.3], [s * W, hi - .08, i * 1.3], [s, 0, 0], .012, '#0b0c0d'); } k.tube([[.5, 1.3, -L - .06], [.5, hi, -L - .06]], .014, TRIM, IRON, 5); k.tube([[.8, 1.3, -L - .06], [.8, hi, -L - .06]], .014, TRIM, IRON, 5); for (let i = 0; i < 6; i++) k.tube([[.5, 1.45 + i * .27, -L - .06], [.8, 1.45 + i * .27, -L - .06]], .011, TRIM, IRON, 5); return finish(g, c, from, k.thin, true, reach); }
    k.box(0, 1.14, 0, 2.5, .22, 2 * L, SOOT, IRON, .015); k.hull({ X: W, a: -L, b: L - .15, y0: 1.26, y1: hi, r: [.05, .05], corner: .1, both: true, layers: [[1.32, S.trim], [9, BLACK]], roof: '#202325' });
    // 煤：高低不平的一堆
    const nx = low ? 6 : 12, nz = low ? 10 : 22, z0 = -L + 1.9, z1 = L - .5, x0 = 1.12, f = (i, j) => { const u = i / nx * 2 - 1, v = j / nz, e = min(1, (1 - Math.abs(u)) * 3.5) * min(1, v * 6) * min(1, (1 - v) * 6), q = sin(i * 12.99 + j * 78.23) * 43758.55; return [u * x0, hi + e * (.24 + .16 * (q - Math.floor(q)) + .1 * sin(v * 5)), z0 + (z1 - z0) * v]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const [a, b, d, e] = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)]; k.flat([a, b, d], [0, 1, 0], COAL, IRON); k.flat([a, d, e], [0, 1, 0], '#1b1d20', IRON); }
    k.box(0, hi + .08, -L + 1.0, .7, .14, .7, BLACK, PAINT, .03); k.box(0, .82, 0, 1.0, .3, 1.4, SOOT, IRON, .03); plate(k, [0, 2.2, -L], [-1, 0, 0], [0, 0, -1], .6, .19);
    for (const s of sides) k.light(s * .95, 1.6, -L - .01, -1, .09, { rim: '#8a1a16', glass: '#c42a22', deep: .06 }); pilot(k, S, L + .1, -1, low); finish(g, c, from, k.thin, false, reach);
  };
}

// ── 輪子：輻條、白輪緣，動輪另有平衡錘與曲柄銷。左右的曲柄差 90 度 ──
const CRANK = .3, phase = s => s > 0 ? 0 : PI / 2;
export const wheelset = (R, { spokes = 12, crank = false, rim = TRIM, gauge = 1.067, reach = CRANK } = {}) => (T, simple) => frameGeo(T, simple, k => {
  const N = simple ? 24 : 48, x = gauge / 2; k.lathe([-x, 0, 0], [1, 0, 0], [[.075, 0], [.075, x * 2]], 10, '#3a3f42', IRON);
  for (const s of sides) {
    const o = [s * x, 0, 0], ax = [s, 0, 0]; k.lathe(o, ax, [[R - .09, -.07], [R + .028, -.07], [R + .028, -.035], [R, -.025], [R - .004, .065], [R - .012, .07]], N, i => i > 2 ? '#a9adad' : '#4c5154', IRON); k.lathe(o, ax, [[R - .012, .07], [R - .062, .072]], N, rim, IRON); k.lathe(o, ax, [[R - .062, .072], [R - .1, .06], [R - .1, -.07]], N, BLACK, IRON);
    k.lathe(o, ax, [[.15, -.06], [.15, .085], [.1, .095], [0, .095]], 16, BLACK, IRON); for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU, d = [0, cos(a), sin(a)], t = [0, -sin(a), cos(a)], w = .03, P = (r, u, v) => [s * (x + v), d[1] * r + t[1] * u, d[2] * r + t[2] * u]; for (const [v, n] of [[.045, s], [-.045, -s]]) k.put([P(.12, -w * 1.3, v), P(.12, w * 1.3, v), P(R - .09, w, v), P(R - .09, -w, v)], [n, 0, 0], BLACK, IRON); for (const e of sides) k.put([P(.12, e * w * 1.3, -.045), P(.12, e * w * 1.3, .045), P(R - .09, e * w, .045), P(R - .09, e * w, -.045)], [0, t[1] * e, t[2] * e], '#141617', IRON); }
    if (crank) { const a = phase(s), py = reach * cos(a), pz = reach * sin(a); k.lathe([s * x, py, pz], ax, [[.13, 0], [.13, .1], [.055, .11], [.055, .34], [0, .345]], 14, '#6a7074', IRON);
      const n = 9, r0 = R * .56, r1 = R - .085; for (let i = 0; i < n; i++) { const u = a + PI + (i / n - .5) * 1.25, v = a + PI + ((i + 1) / n - .5) * 1.25, P = (r, q) => [s * (x + .062), r * cos(q), r * sin(q)]; k.put([P(r0, u), P(r0, v), P(r1, v), P(r1, u)], [s, 0, 0], '#101214', IRON); } }
  }
});
// 連桿：依序是動輪之間的連桿、接十字頭的主連桿、十字頭與活塞桿、曲柄銷上的小臂、它推的細桿、被細桿帶著擺的月牙板。pose 給每一支在這個轉角時的位置
// 小機車另給曲柄半徑、軌距與汽缸離中線多遠
export function motion(S) {
  const Q = S.crank || CRANK, out = S.cx || 1.08, mid = (S.drive[0] + S.drive.at(-1)) / 2, D = S.drive.map(z => z - mid), a = D[S.main], [cz, cy] = S.cyl, X = (S.gauge || 1.067) / 2, home = cz - mid - (S.home || .98), len = home - a, bar = (k, x, p, q, h, col) => { const d = k.unit([0, q[1] - p[1], q[2] - p[2]]), u = [0, d[2], -d[1]], w = .03, P = (o, e, v) => [x + v, o[1] + u[1] * e, o[2] + u[2] * e]; for (const v of [w, -w]) k.put([P(p, h, v), P(q, h, v), P(q, -h, v), P(p, -h, v)], [Math.sign(v), 0, 0], col, IRON); for (const e of [h, -h]) k.put([P(p, e, w), P(q, e, w), P(q, e, -w), P(p, e, -w)], [0, u[1] * Math.sign(e), u[2] * Math.sign(e)], '#c9cccb', IRON); }, boss = (k, x, z, r) => { for (const s of sides) k.lathe([x, 0, z], [s, 0, 0], [[r, 0], [r, .045], [r * .55, .05], [r * .5, .07], [0, .072]], 14, '#c9cccb', IRON); };
  const arm = [Q * .5 * cos(1.25), Q * .5 * sin(1.25)], hang = cz - mid - (S.hang || 1.8), foot = cy + .14, top = cy + (S.high || .62), reach = hang - a, elbow = (s, t) => { const q = t + phase(s), y = S.R + arm[0] * cos(q) - arm[1] * sin(q), z = a + arm[0] * sin(q) + arm[1] * cos(q); return [y, z, z + sqrt(reach * reach - (foot - y) ** 2)]; };
  const spin = (s, t) => { const q = t + phase(s); return [S.R + Q * cos(q), a + Q * sin(q)]; };
  return { make: (T, simple) => [
    { geo: frameGeo(T, simple, k => { for (let i = 1; i < D.length; i++) bar(k, 0, [0, 0, D[i - 1] - a], [0, 0, D[i] - a], .062, ROD); for (const z of D) boss(k, 0, z - a, .11); }), pose: (m, s, t) => { const [y, z] = spin(s, t); return m.makeTranslation(s * (X + .17), y, z); } },
    { geo: frameGeo(T, simple, k => { bar(k, 0, [0, 0, 0], [0, 0, len], .07, ROD); boss(k, 0, 0, .13); boss(k, 0, len, .085); }), pose: (m, s, t) => { const [y, z] = spin(s, t); return m.makeRotationX(Math.asin((y - cy) / len)).setPosition(s * (X + .28), y, z); } },
    { geo: frameGeo(T, simple, k => { k.box(0, 0, 0, .16, .27, .32, '#a9aeb0', IRON, .02); k.lathe([0, 0, .1], [0, 0, 1], [[.035, 0], [.035, S.rod || .85]], 10, '#d5d8d8', IRON); k.box(.02, -.25, .02, .03, .4, .06, '#8f9598', IRON); }), pose: (m, s, t) => { const [y, z] = spin(s, t); return m.makeTranslation(s * out, cy, z + sqrt(len * len - (y - cy) ** 2)); } },
    { geo: frameGeo(T, simple, k => { bar(k, 0, [0, Q, 0], [0, ...arm], .04, '#c9cccb'); }), pose: (m, s, t) => m.makeRotationX(t + phase(s)).setPosition(s * (X + .385), S.R, a) },
    { geo: frameGeo(T, simple, k => { bar(k, 0, [0, 0, 0], [0, 0, reach], .028, '#c9cccb'); boss(k, 0, 0, .055); boss(k, 0, reach, .045); }), pose: (m, s, t) => { const [y, z] = elbow(s, t); return m.makeRotationX(Math.asin((y - foot) / reach)).setPosition(s * (X + .44), y, z); } },
    { geo: frameGeo(T, simple, k => { k.box(0, -.2, 0, .05, .62, .09, '#3a3f43', IRON, .02); boss(k, 0, 0, .06); }), pose: (m, s, t) => { const z = elbow(s, t)[2]; return m.makeRotationX(Math.atan2(hang - z, top - foot)).setPosition(s * (X + .52), top, hang); } } ] };
}
// 動輪之間的樑、軸箱與煞車塊；導輪從輪的小架子
export const driveFrame = (S, D) => (T, simple) => frameGeo(T, simple, k => { const v = ((S.gauge || 1.067) - 1.067) / 2; for (const s of sides) for (const z of D) { k.box(s * (.4 + v), S.R, z, .16, .34, .34, '#24282a', IRON, .02); const q = z - S.R - .06; k.box(s * (.55 + v), S.R - .05, q, .1, .42, .06, '#332d28', IRON, .015); k.tube([[s * (.55 + v), S.R + .35, q - .04], [s * (.55 + v), S.R - .3, q + .02]], .02, SOOT, IRON, 5); } });
const pony = R => (T, simple) => frameGeo(T, simple, k => { for (const s of sides) { k.box(s * .4, R + .02, 0, .12, .24, .5, '#24282a', IRON, .02); k.box(s * .36, R + .2, 0, .08, .08, .95, SOOT, IRON); } k.box(0, R + .22, 0, .8, .1, .3, SOOT, IRON); });
// 煤水車轉向架：側框在輪子外側
const bar4 = (half, R) => (T, simple) => frameGeo(T, simple, k => { const x = .8; for (const s of sides) { k.box(s * x, R + .2, 0, .08, .09, 2 * half + .4, '#24282a', IRON, .01); k.box(s * x, R - .2, 0, .07, .07, 2 * half - .3, '#24282a', IRON, .01); k.box(s * x, R, 0, .12, .42, .4, '#2b3033', IRON, .02); for (const e of sides) { k.box(s * (x + .02), R, e * half, .18, .3, .28, '#2f3538', IRON, .025); k.tube([[s * x, R - .2, e * (half - .16)], [s * x, R + .16, e * (half - .44)]], .03, '#24282a', IRON, 5); } } k.box(0, R + .1, 0, 1.6, .22, .3, SOOT, IRON); });

const make = id => {
  const S = SPEC[id], K = S.cab, mid = (S.drive[0] + S.drive.at(-1)) / 2, half = (S.drive[0] - S.drive.at(-1)) / 2, [sz, sw, sy, sh] = S.side, lead2 = S.lead.length > 1, r = S.small || .43, rim = S.rim || (S.trim === GOLD ? '#d8d4c8' : TRIM);
  const HOOD = { z: K.z, w: K.w, d: K.d, lo: 1.1, hi: K.eave, side: [sz, sw, sy, sh], ends: S.ends, rear: S.tender ? [[0, K.w - .1, (K.lo + 2.9) / 2, 2.9 - K.lo + .1]] : S.rear, y: S.ends[0][2], h: S.ends[0][3], wall: S.tender ? '#2a2f31' : '#24372d', lid: S.tender ? '#352a22' : '#9d947a' };
  const wheel = wheelset(r, { spokes: 10, rim }), small = (z, key) => ({ key: id + key, z: [z], R: r, axle: .7, wheels: [0], wheel, make: pony(r) });
  const front = lead2 ? { key: id + 'lead', z: [(S.lead[0] + S.lead[1]) / 2], R: r, axle: S.lead[0] - S.lead[1], wheels: [1, -1], wheel, make: pony(r) } : small(S.lead[0], 'pony');
  const gear = { key: id, z: [mid], R: S.R, axle: half * 2, rail: 1.067, chord: 3.6, wheels: S.drive.map(z => (z - mid) / half), wheel: wheelset(S.R, { spokes: S.R > .8 ? 16 : 14, crank: true, rim }), make: driveFrame(S, S.drive.map(z => z - mid)), motion: motion(S), more: [front, small(S.trail[0], 'trail')] };
  const base = { skin: BLACK, band: S.trim, accent: S.trim, nose: 0, belts: [], pantograph: false, gauge: true }, loco = { ...base, lengthM: S.length, bodyLengthM: 2 * S.L, width: 2.8, roof: K.hi, height: K.hi, chimney: [0, S.chimney[1], S.chimney[0], S.chimney[2]], build: engine(S), hood: HOOD, no: S.no, mask: decals(S.no), gear, cast: [[(S.box[0] + K.z) / 2, S.box[0] - K.z, S.r * 2, .5, S.y + S.r], [K.z, K.d, K.w, .5, K.hi], [0, 2 * S.L, 2.3, .4, 1.3]], splash: (m, length) => [m - K.z - K.d / 2, m - K.z + K.d / 2, length, S.y + S.r, K.hi], ...!S.tender && { tag: { x: 1.38, y: S.ribs ? 2.1 : 1.95, z: S.ribs ? .7 : -.46, wide: S.ribs ? 1.6 : 2.3 } } };
  if (!S.tender) return p => p.i ? {} : loco;
  const t = S.tender, car = { ...base, tender: true, power: false, cab: false, floor: 1.26, lengthM: t.length, bodyLengthM: 2 * t.L, width: 2.74, roof: t.hi, height: t.hi, build: tender(S), open: () => ({ doors: [], dw: .8, r: t.L, glass: [], tall: [] }), gear: { key: id + 'tender', z: t.axles, R: r, axle: t.axle, rail: 1.067, wheels: [1, -1], wheel, make: bar4(t.axle / 2, r) }, cast: [[0, 2 * t.L, 2.7, .5, t.hi]], tag: { x: 1.375, y: 2.12, z: -.1, wide: 3.4 } };
  return p => p.i === 0 ? loco : p.i === 1 ? car : {};
};
export const steams = Object.fromEntries(Object.keys(SPEC).map(id => [id, make(id)]));
