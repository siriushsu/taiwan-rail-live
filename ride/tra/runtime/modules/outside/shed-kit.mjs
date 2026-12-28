// 臺鐵機車車外的共用工具：圓角外殼、留窗洞的牆、號碼燈箱、端樑斜紋與轉向架。機車本體在 shed-hood、shed-box、shed-steam。
// 座標跟車身一樣：原點在車身中央的軌面，x 左右、y 向上、z 往車頭。尺寸單位公尺。
import { tools as parts } from './dl39.mjs';
const { PI, sin, cos, abs, max, ceil, hypot } = Math, TAU = PI * 2;
export const sides = [-1, 1], PAINT = 11, IRON = 12, LENS = 13, WHITE = '#ffffff';
export const COAL = '#1c2023', SOOT = '#121517', STEEL = '#8f979b', GUM = '#23282b', RAIL = '#ebe9e1';
export const ORANGE = '#e65f2b', CREAM = '#f3f0e6', ROOF = '#8b9397';

// 屋頂板厚：斷面 [[x, y]…] 由側牆上緣往屋脊，整條往外推 up。折角由相鄰兩片共用一點，屋脊收在正中央，才不會張開
export const thick = (line, up) => { const N = line.slice(1).map(([x, y], i) => { const [a, b] = line[i], l = hypot(x - a, y - b); return [(y - b) / l, (a - x) / l]; }); return line.map(([x, y], i) => { const p = N[max(0, i - 1)], q = N[i] || [-p[0], p[1]], k = up / (1 + p[0] * q[0] + p[1] * q[1]); return [x + (p[0] + q[0]) * k, y + (p[1] + q[1]) * k]; }); };

export function tools(g, low) {
  const k = parts(g, low), { put } = k;
  // 側牆上緣到屋簷之間那一條，沿車長 a 到 b
  k.eave = (s, line, top, a, b, color) => { const [[x, y], [u, v]] = line, [p, q] = top[0]; put([[s * x, y, a], [s * x, y, b], [s * p, q, b], [s * p, q, a]], k.unit([s * (x - u), y - v, 0]), color); };
  // 圓角長方形外殼的俯視輪廓：由 +x 那側繞過 b 端到 -x 那側，每點 [x, z, 法線 x, 法線 z]。point 是端面中央往外尖出多少，both 是 a 端也收圓
  const plan = ({ X, a, b, corner = .12, point = 0, both = false }) => {
    const s = Math.sign(b - a), out = [], T = [0, .25, .5, .75, 1], n = max(1, ceil(abs(b - a) / k.span / 1.4)), l = hypot(X, point), arc = (z, d, e, list) => { for (const t of list) { const q = t * PI / 2; out.push([e * (X - corner + corner * cos(q)), z - d * corner + d * corner * sin(q), e * cos(q), d * sin(q)]); } }, face = (z, d, dir, bulge) => { for (const e of [dir, -dir]) for (let i = 0; i <= 3; i++) { const t = e === dir ? i / 3 : 1 - i / 3, x = (X - corner) * (1 - t); out.push([e * x, z + d * bulge * t, bulge ? e * bulge / l : 0, d * (bulge ? X / l : 1)]); } };
    const A = both ? a + s * corner : a, B = b - s * corner;
    if (both) arc(a, -s, 1, [...T].reverse()); for (let i = 0; i <= n; i++) out.push([X, A + (B - A) * i / n, 1, 0]); arc(b, s, 1, T); face(b, s, 1, point); arc(b, s, -1, [...T].reverse()); for (let i = n; i >= 0; i--) out.push([-X, A + (B - A) * i / n, -1, 0]); if (both) { arc(a, -s, -1, T); face(a, -s, -1, 0); }
    return out;
  };
  // 外殼：layers 由下往上 [[到哪個高度, 顏色]…]，最上面收圓 r=[往內, 高]
  k.hull = o => {
    const { X, a, b, y0, y1, r = [.2, .16], layers, roof, mode = PAINT, both, point = 0 } = o, s = Math.sign(b - a), top = y1 - r[1], ys = [y0, ...layers.map(l => l[0]).filter(y => y > y0 && y < top), top]; for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] > .7) ys.splice(i, 0, (ys[i] + ys[i - 1]) / 2);
    const rings = plan(o).map(([x, z, nx, nz]) => [...ys.map(y => [y, 0]), [top, 1 / 3], [top, 2 / 3], [top, 1]].map(([y, t]) => { const q = t * PI / 2, i = r[0] * (1 - cos(q)); return { p: [x - nx * i, y + r[1] * sin(q), z - nz * i], n: t ? k.unit([nx * cos(q) / r[0], sin(q) / r[1], nz * cos(q) / r[0]]) : [nx, 0, nz] }; })), tone = y => (layers.find(l => y < l[0]) || layers.at(-1))[1];
    for (let i = 1; i < rings.length; i++) { if (hypot(rings[i][0].p[0] - rings[i - 1][0].p[0], rings[i][0].p[2] - rings[i - 1][0].p[2]) < 1e-4) continue; for (let j = 1; j < rings[0].length; j++) { const [p, q, t, u] = [rings[i - 1][j - 1], rings[i][j - 1], rings[i][j], rings[i - 1][j]]; put([p.p, q.p, t.p, u.p], [p.n, q.n, t.n, u.n], j >= ys.length ? roof || tone(top) : tone((p.p[1] + u.p[1]) / 2), mode); } }
    const x = X - r[0], z0 = both ? a + s * r[0] : a, z1 = b - s * r[0], n = max(1, ceil(abs(z1 - z0) / k.span / 1.4)); for (const e of sides) for (let i = 0; i < n; i++) put([[0, y1, z0 + (z1 - z0) * i / n], [e * x, y1, z0 + (z1 - z0) * i / n], [e * x, y1, z0 + (z1 - z0) * (i + 1) / n], [0, y1, z0 + (z1 - z0) * (i + 1) / n]], [0, 1, 0], roof || tone(y1), mode);
    if (point) for (const e of sides) put([[0, y1, z1], [e * x, y1, z1], [0, y1, z1 + s * point]], [0, 1, 0], roof || tone(y1), mode);
  };
  // 沿著外殼繞一圈的色帶。at(z, t) 給 [下緣, 上緣]，t 是端面上從角落 0 到中央 1，側面是 null
  k.around = (o, at, color, lift = .007) => { const P = plan(o), W = o.X - (o.corner ?? .12), y = ([x, z, , nz]) => at(z, abs(nz) > .7 && abs(x) <= W + 1e-6 ? 1 - abs(x) / W : null); for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i]; if (hypot(p[0] - q[0], p[1] - q[1]) < 1e-4) continue; const n = max(1, ceil(hypot(p[0] - q[0], p[1] - q[1]) / .11)); for (let j = 0; j < n; j++) { const m = t => p.map((v, e) => v + (q[e] - v) * t), [c, d] = [m(j / n), m((j + 1) / n)], [l, h] = y(c), [u, v] = y(d), g = (e, Y) => [e[0] + e[2] * lift, Y, e[1] + e[3] * lift]; if (h - l > .001 || v - u > .001) put([g(c, l), g(d, u), g(d, v), g(c, h)], [[c[2], 0, c[3]], [d[2], 0, d[3]], [d[2], 0, d[3]], [c[2], 0, c[3]]], color); } } };
  // 一面牆，上面有窗洞 [中心, 寬, 中心高, 高]。at(u, y) 給位置
  k.wall = (at, n, u0, u1, y0, y1, holes, color, mode = PAINT) => { const cut = (a, b, m) => { const c = max(1, ceil((b - a) / m)); return Array.from({ length: c }, (_, i) => [a + (b - a) * i / c, a + (b - a) * (i + 1) / c]); }, q = (a, b, c, d) => { if (b - a > .002 && d - c > .002) for (const [e, f] of cut(a, b, .8)) for (const [g, h] of cut(c, d, .8)) put([at(e, h), at(f, h), at(f, g), at(e, g)], n, color, mode); }; let t = u0; for (const [c, w, y, h] of [...holes].sort((p, r) => p[0] - r[0])) { q(t, c - w / 2, y0, y1); q(c - w / 2, c + w / 2, y0, y - h / 2); q(c - w / 2, c + w / 2, y + h / 2, y1); t = c + w / 2; } q(t, u1, y0, y1); };
  // 貼在側牆或端牆上的薄片：沿一串點走的色帶。pts 是 [沿牆位置, 下緣, 上緣]
  k.ribbon = (at, n, pts, color, mode = PAINT) => { for (let i = 1; i < pts.length; i++) { const [a, l, h] = pts[i - 1], [b, m, u] = pts[i]; put([at(a, h), at(b, u), at(b, m), at(a, l)], n, color, mode); } };
  // 貼圖：tile 是車頭那一格裡的範圍
  k.decal = (o, u, n, w, h, tile, mode = 0) => { const at = (x, y) => k.add(k.add(o, u, x), [0, 1, 0], y), v = n[1] ? [0, 0, 1] : null, to = (x, y) => v ? k.add(k.add(o, u, x), v, y) : at(x, y); put([to(-w / 2, h / 2), to(w / 2, h / 2), to(w / 2, -h / 2), to(-w / 2, -h / 2)], n, WHITE, mode, 'face', tile); };
  // 圓頭燈：座圈、燈筒、玻璃。lit 是會亮的
  k.light = (x, y, z, s, r, { rim = '#c9cdca', lit = false, deep = .07, glass = '#cfd0c4' } = {}) => { const N = low ? 10 : 20, ax = [0, 0, s]; k.lathe([x, y, z], ax, [[r * 1.22, -.03], [r * 1.22, deep], [r * 1.12, deep + .014], [r, deep]], N, rim, 1); const d = z + s * (deep - .012); if (lit) k.lamp(x, y, d, r, s); else k.lathe([x, y, z], ax, [[r, deep - .02], [r * .6, deep - .004], [0, deep]], N, glass, LENS); };
  // 標誌燈：黑色座圈，深色玻璃
  k.marker = (x, y, z, s, r = .075, glass = '#2b2422') => { const N = low ? 8 : 16; k.lathe([x, y, z], [0, 0, s], [[r * 1.35, -.02], [r * 1.35, .05], [r * 1.18, .075], [r, .06]], N, SOOT, IRON); k.lathe([x, y, z], [0, 0, s], [[r, .058], [r * .5, .075], [0, .08]], N, glass, LENS); };
  // 端樑下的連結器與軟管
  k.coupler = (z, s, y = .88) => { k.box(0, y, z + s * .02, .34, .3, .3, SOOT, IRON, .02); k.box(0, y, z + s * .3, .24, .3, .34, '#24292c', IRON, .03); k.box(s * .11, y, z + s * .47, .12, .28, .2, '#2c3236', IRON, .03); };
  k.hose = (x, z, s) => k.tube([[x, .92, z + s * .03], [x * 1.02, .84, z + s * .17], [x * .8, .5, z + s * .22], [x * .45, .42, z + s * .2]], .024, '#1a1c1d', IRON, low ? 5 : 8, .1);
  return k;
}

// ── 車頭那一格貼圖拿來放機車的字樣：號碼燈箱、車側車號、端樑斜紋、散熱網、風扇 ──
const px = (x, y, w, h) => [x / 458, y / 528, (x + w) / 458, (y + h) / 528];
export const DECAL = { board: px(8, 8, 208, 84), side: px(240, 8, 210, 84), hazard: px(6, 108, 446, 150), mesh: px(8, 272, 200, 248), fan: px(222, 274, 230, 230), glass: px(20, 24, 184, 54) };
export function decals({ skin, letter = CREAM, mark = WHITE, mesh = '#15191b' }) {
  return (c, p, dest, { rect, text, circle, path }) => {
    rect(0, 0, 458, 528, 0, SOOT); rect(5, 5, 214, 90, 24, '#c9cdca'); rect(9, 9, 206, 82, 21, '#0b0e10'); text(p.no, 112, 53, 58, '#f4f4ee', 178, 700);
    rect(234, 2, 222, 96, 0, skin); text(p.no, 345, 52, 54, letter, 196, 600);
    // 斜紋由兩側往中間往下，中央成 V 字
    rect(0, 100, 458, 166, 0, '#e5b233'); c.save(); c.beginPath(); c.rect(0, 100, 458, 166); c.clip(); for (let i = -2; i < 9; i++) { const y = 76 + i * 66; path('#17191b', `M229 ${y} L-4 ${y - 233} V${y - 200} L229 ${y + 33} L462 ${y - 200} V${y - 233}Z`); } c.restore();
    // 散熱網：暗底上的細格
    rect(4, 268, 208, 256, 0, mesh); for (let i = 0; i < 27; i++) rect(4, 270 + i * 9.6, 208, 2, 0, '#434b4f'); for (let i = 0; i < 22; i++) rect(5 + i * 9.6, 268, 2, 256, 0, '#3a4246');
    rect(216, 268, 242, 260, 0, '#5d656a'); circle(337, 389, 113, '#0d0f10'); c.save(); c.translate(337, 389); c.fillStyle = '#2b3135'; for (let i = 0; i < 6; i++) { c.rotate(PI / 3); c.beginPath(); c.moveTo(12, -8); c.quadraticCurveTo(60, -44, 102, -26); c.lineTo(104, 10); c.quadraticCurveTo(60, -8, 14, 10); c.fill(); }
    c.strokeStyle = '#6d767b'; c.lineWidth = 2.4; for (const r of [24, 42, 60, 78, 96, 110]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } c.restore();
  };
}

// 自己畫的轉向架轉成幾何：draw(k) 用同一組工具畫
export function frameGeo(T, simple, draw) {
  const g = { p: [], n: [], tex: [], faces: [], tags: [], col: [], face(a, b, c, d, tint, mode, map, n) { const o = this.p.length / 3, C = new T.Color(tint); for (const v of d ? [a, b, c, d] : [a, b, c]) { this.p.push(...v); this.n.push(...n); this.col.push(C.r, C.g, C.b); } const x = b.map((e, i) => e - a[i]), y = c.map((e, i) => e - a[i]), back = (x[1] * y[2] - x[2] * y[1]) * n[0] + (x[2] * y[0] - x[0] * y[2]) * n[1] + (x[0] * y[1] - x[1] * y[0]) * n[2] < 0; for (const [i, j] of d ? [[1, 2], [2, 3]] : [[1, 2]]) this.faces.push(o, o + (back ? j : i), o + (back ? i : j)); } }; // 轉向架的材質只畫正面，面要朝法線那邊
  draw(tools(g, simple)); const b = new T.BufferGeometry(), idx = g.faces, get = (a, n) => { const o = new Float32Array(idx.length * n); for (const [i, v] of idx.entries()) for (let j = 0; j < n; j++) o[i * n + j] = a[v * n + j]; return new T.BufferAttribute(o, n); };
  b.setAttribute('position', get(g.p, 3)); b.setAttribute('normal', get(g.n, 3)); b.setAttribute('color', get(g.col, 3)); b.computeBoundingSphere(); return b;
}
// 輪對塗成油黑的鐵色，只留踏面一圈亮
export const sooty = set => { const c = set.attributes.color; for (let i = 0; i < c.count; i++) { const v = (c.getX(i) + c.getY(i) + c.getZ(i)) / 3, k = v > .4 ? .34 : v > .1 ? .36 : .5; c.setXYZ(i, c.getX(i) * k * 1.04, c.getY(i) * k, c.getZ(i) * k * .94); } };
// 柴電機車的鑄鋼轉向架：每軸一個軸箱，軸箱旁兩組螺旋彈簧，側框上緣在兩軸之間拱起。ax 是各軸位置
export const castTruck = (ax, R, half) => (T, simple) => frameGeo(T, simple, k => {
  const x = half + .235, A = max(...ax), N = simple ? 8 : 16, iron = '#23282b', worn = '#2f3538';
  for (const s of sides) {
    k.box(s * x, R + .27, 0, .13, .2, 2 * A + .7, iron, IRON, .03); for (const e of sides) k.box(s * x, R + .08, e * (A + .42), .12, .34, .14, iron, IRON, .02);
    for (const z of ax) {
      k.box(s * (x + .02), R, z, .2, .32, .3, worn, IRON, .03); k.lathe([s * (x + .11), R, z], [s, 0, 0], [[.13, 0], [.13, .05], [.1, .075], [.04, .085], [0, .085]], N, '#3a4144', IRON);
      for (const d of sides) { k.box(s * x, R - .02, z + d * .2, .11, .42, .07, iron, IRON); k.lathe([s * (x + .01), R + .02, z + d * .34], [0, 1, 0], simple ? [[.075, 0], [.075, .2]] : Array.from({ length: 11 }, (_, i) => [i % 2 ? .085 : .062, i * .02]), simple ? 6 : 10, '#3d4246', IRON); k.box(s * x, R - .02, z + d * .34, .16, .04, .2, iron, IRON); }
      for (const d of sides) if (abs(z + d * .52) < A + .3) { k.box(s * (half + .02), R + .02, z + d * (R + .07), .1, .34, .06, '#3b332c', IRON, .012); }
    }
    for (let i = 1; i < ax.length; i++) { const m = (ax[i - 1] + ax[i]) / 2; k.box(s * (x + .02), R + .33, m, .1, .2, .5, worn, IRON, .03); k.lathe([s * (x + .06), R + .34, m - .2], [0, 0, 1], [[.08, 0], [.08, .4]], N, '#2b3134', IRON); }
    k.tube([[s * (x + .09), .3, -A - .3], [s * (x + .09), .3, A + .3]], .02, '#33393c', IRON, 6); for (const e of sides) k.tube([[s * half, R + .3, e * (A + .5)], [s * half, .16, e * (A + R + .13)]], .018, SOOT, IRON, 6);
  }
  for (let i = 1; i < ax.length; i++) k.box(0, R + .24, (ax[i - 1] + ax[i]) / 2, x * 2, .2, .3, '#1d2123', IRON); for (const e of sides) k.box(0, R + .24, e * (A + .4), x * 2, .16, .1, iron, IRON); for (const z of ax) k.box(0, R, z, .74, .42, .5, '#171a1c', IRON, .03);
});
