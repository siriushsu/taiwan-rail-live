// 塗裝變體與柴油機車：藍皮普快、三鶯線、安坑輕軌用的是別款車的車身，顏色、車門數與車頭在這裡換掉。
// 做法是 train136 的 tint：傳回要蓋掉的規格；build 是整節自己畫，mask 是車頭正面自己畫。
const iron = '#525e65', dark = '#23292e', white = '#ffffff', steel = '#b8c4c8', sides = [-1, 1];

// ── 藍皮普快：藍色柴油機車（車頭短鼻在前、長引擎室在後）加藍色客車 ──
const NAVY = '#25407a', LINE = '#e6e6de';
export const HOOD = { z: 5.02, w: 2.7, d: 2.36, lo: 1.31, hi: 3.72, side: [5.04, 1.62, 2.92, .74], ends: [[-.66, 1.06], [.66, 1.06]], rear: [], y: 3.03, h: .68 }; // 駕駛室
export function hood(g, c, fine, low, { walls }) {
  const L = c.bodyLengthM / 2, deck = 1.31, back = HOOD.z - HOOD.d / 2, front = HOOD.z + HOOD.d / 2, tail = -L + .92, nose = L - .78;
  // 沿車長拉出來的外殼：斷面由下往上，左右對稱
  const loaf = (pts, a, b, color, ends = '') => { for (const s of sides) for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], l = Math.hypot(x1 - x0, y1 - y0); g.face([s * x0, y0, a], [s * x0, y0, b], [s * x1, y1, b], [s * x1, y1, a], color, 10, null, [s * (y1 - y0) / l, (x0 - x1) / l, 0]); }
    for (const [z, n, k] of [[a, -1, 'a'], [b, 1, 'b']]) if (ends.includes(k)) for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; g.face([-x0, y0, z], [x0, y0, z], [x1, y1, z], [-x1, y1, z], color, 10, null, [0, 0, n]); } };
  const panel = (s, x, y, z, w, h, tex, mode = 0) => g.face([x * s, y + h / 2, z + w / 2 * s], [x * s, y + h / 2, z - w / 2 * s], [x * s, y - h / 2, z - w / 2 * s], [x * s, y - h / 2, z + w / 2 * s], white, mode, tex, [s, 0, 0]);
  const W = .97;
  if (!fine) {
    g.box(0, 1.19, 0, 2.76, .24, 2 * L, dark); g.box(0, .72, -.1, 2.3, .62, 3.5, dark);
    loaf([[W, deck], [W, 3.24], [.86, 3.5], [.55, 3.64], [0, 3.68]], tail, back, NAVY, 'a');
    walls(g, HOOD, NAVY); loaf([[1.35, 3.72], [1.27, 3.86], [.84, 3.97], [0, 4]], back - .1, front + .16, NAVY, 'ab'); g.face([-1.35, 3.72, back - .1], [-1.35, 3.72, front + .16], [1.35, 3.72, front + .16], [1.35, 3.72, back - .1], dark, 0, null, [0, -1, 0]);
    loaf([[.99, deck], [.99, 2.33], [.86, 2.5], [0, 2.56]], front, nose, NAVY, 'b');
    for (const s of sides) {
      // 白色腰線：引擎室、駕駛室、車鼻，車鼻正面收成 V 字
      g.box(s * (W + .004), 1.93, (tail + back) / 2, .012, .13, back - tail, LINE); g.box(s * (HOOD.w / 2 + .004), 1.93, HOOD.z, .012, .13, HOOD.d, LINE); g.box(s * .994, 1.93, (front + nose) / 2, .012, .13, nose - front, LINE);
      g.face([s * .99, 1.995, nose + .006], [0, 1.6, nose + .006], [0, 1.45, nose + .006], [s * .99, 1.865, nose + .006], LINE, 10, null, [0, 0, 1]);
      panel(s, HOOD.w / 2 + .008, HOOD.side[2], HOOD.side[0], HOOD.side[1], HOOD.side[3], 'cab', 5);
      g.face([s * .66 - .53, HOOD.y + .34, front + .008], [s * .66 + .53, HOOD.y + .34, front + .008], [s * .66 + .53, HOOD.y - .34, front + .008], [s * .66 - .53, HOOD.y - .34, front + .008], white, 5, 'cab', [0, 0, 1]);
      for (let k = 0; k < 4; k++) panel(s, W + .008, 2.78, back - 1.0 - k * 1.42, 1.12, .78, 'vent');
      panel(s, W + .008, 2.75, tail + 1.15, 1.3, 1.0, 'vent');
      // 車頭燈在駕駛室上緣，兩邊是車號燈箱
      const a = s * .15; g.rod([a, 3.54, front - .02], [a, 3.54, front + .1], .135, iron, 0, 12, true); g.face([a - .1, 3.64, front + .112], [a + .1, 3.64, front + .112], [a + .1, 3.44, front + .112], [a - .1, 3.44, front + .112], white, 7, null, [0, 0, 1]); g.tex.splice(-8, 8, 0, 0, 1, 0, 1, 1, 0, 1);
      g.box(s * .72, 3.54, front + .03, .56, .2, .06, dark); g.box(s * .78, 2.18, nose + .02, .15, .15, .04, '#a8342c');
      // 前後端樑的黃黑斜紋、側面的踏階
      for (const e of sides) for (let k = 0; k < 4; k++) { const x = s * (.2 + k * .32), z = e * (L + .062); g.face([x - .02, 1.02, z], [x + .15, 1.02, z], [x + .15 + .16 * s, .56, z], [x - .02 + .16 * s, .56, z], '#e2b233', 10, null, [0, 0, e]); }
      for (const e of sides) for (let k = 0; k < 3; k++) g.box(s * 1.24, .42 + k * .25, e * (L - .28), .3, .045, .42, iron);
    }
    for (const e of sides) { g.box(0, .8, e * L, 2.64, .5, .12, dark); g.box(0, .92, e * (L + .16), .34, .24, .34, dark); }
    g.rod([0, 3.6, -.3], [0, 3.95, -.3], .14, dark, 0, 12, true); g.box(0, 3.76, 1.9, .5, .2, .8, iron);
    for (const z of [tail + 1, tail + 2.2]) g.rod([0, 3.6, z], [0, 3.8, z], .5, iron, 0, low ? 12 : 20, true);
    return;
  }
  for (const s of sides) {
    // 走道扶手與引擎室檢修門的門縫
    const rail = (a, b, x) => { for (const y of [2.18]) g.box(x, y, (a + b) / 2, .035, .035, b - a, LINE); const n = Math.max(1, Math.round((b - a) / 1.45)); for (let k = 0; k <= n; k++) g.box(x, 1.75, a + (b - a) * k / n, .035, .88, .035, LINE); };
    rail(tail - .5, back - .08, s * 1.32); rail(front + .1, L - .1, s * 1.32);
    for (const e of sides) { g.box(s * .82, 2.18, e * (L - .05), 1.0, .035, .035, LINE); for (const x of [.34, 1.32]) g.box(s * x, 1.75, e * (L - .05), .035, .88, .035, LINE); }
    if (!low) for (let z = tail + .55; z < back; z += .71) g.box(s * (W + .004), 2.3, z, .012, 1.7, .018, '#16274c');
    g.rod([s * .95, 2.72, front + .05], [s * .5, 3.2, front + .05], .014, dark, 0, 5); g.box(s * (HOOD.w / 2 + .02), 2.5, HOOD.z - .98, .03, 1.5, .03, steel);
  }
}
export const blue = p => p.i ? { skin: NAVY, band: NAVY, accent: NAVY, lid: '#c3c5c0', nw: 10, windowH: .84, paneY: 2.36, belts: [[1.72, .13, LINE]] } : { skin: NAVY, band: NAVY, accent: LINE, nose: 0, build: hood, hood: HOOD, belts: [[1.72, .13, LINE]] };

// ── 三鶯線：天空藍車身、淺色車頂，四個車門；黑色車頭面罩下緣一道銀色弧線 ──
const SKY = '#5ea6d6';
function sanyingMask(c, p, dest, { rect, text, path, circle, lamp, bolt }, grad, glass) {
  rect(0, 0, 458, 528, 0, SKY);
  path('#0d161c', 'M34 22 H424 Q452 26 454 92 L446 330 Q438 372 229 396 Q20 372 12 330 L4 92 Q6 26 34 22Z');
  path(glass, 'M52 88 Q229 66 406 88 L398 262 Q229 288 60 262Z'); rect(131, 32, 196, 46, 5, '#0a1116'); p.sign = [229, 55, 196, 46]; text(dest, 229, 55, 34, '#ffac38', 184, 600);
  path('#c9d0d3', 'M10 306 Q229 372 448 306 L446 338 Q229 408 12 338Z');
  path('#0b1016', 'M118 276 L128 272 L236 214 M124 262 L240 206', false, 4);
  for (const s of [0, 1]) { c.save(); if (s) { c.translate(458, 0); c.scale(-1, 1); } path('#0d161c', 'M14 318 Q60 342 116 350 L108 384 Q44 374 18 352Z'); lamp(56, 353, 14); circle(92, 362, 9, '#9c3132'); for (let i = 0; i < 4; i++) rect(26, 424 + i * 8, 78, 3, 1, '#39505f'); bolt(20, 510); c.restore(); }
  rect(0, 474, 458, 54, 0, '#454d53'); rect(176, 458, 106, 70, 12, '#20282d', 2, '#65717a');
}
export const sanying = p => ({ skin: SKY, band: SKY, accent: SKY, lid: '#d9dee0', plain: true, nd: 4, nw: 5, groups: [1, 1, 1, 1, 1], belts: [[p.floor + .17, .3, '#4c555b']], mask: sanyingMask, lamp: [56, 353, 14] });

// ── 安坑輕軌：香檳金車身 ──
export const ankeng = () => ({ skin: '#cdb886', band: '#c3ab74', accent: '#e4d8b4' });

// ── 機車駕駛室裡面：地板、天花板、四面內牆、操作台與司機。r 是 HOOD 那種尺寸表 ──
export const ALISHAN = { z: 2.2, w: 1.948, d: 2.26, lo: .908, hi: 2.944, side: [2.23, 1.736, 2.378, .803], ends: [[-.481, .832], [.481, .832]], y: 2.3915, h: .797 };
export function cabHood(b, r) {
  const X = r.w / 2 - .035, A = r.z - r.d / 2 + .035, B = r.z + r.d / 2 - .035, floor = Math.max(r.lo + .04, r.y - 1.27), C = r.hi - .05, wall = '#7d8a86', G = '#4a4e52';
  const q = (p0, p1, y0, y1, n, col = wall) => y1 - y0 > .002 && b.quad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], col, 0, n);
  const run = (at, a, e, holes, y, h, n) => { let t = a; for (const [c, w] of holes) { const l = c - w / 2 + .03, k = c + w / 2 - .03; q(at(t), at(l), floor, C, n); q(at(l), at(k), floor, y - h / 2 + .03, n); q(at(l), at(k), y + h / 2 - .03, C, n); t = k; } q(at(t), at(e), floor, C, n); };
  for (const s of sides) { run(v => [s * X, v], A, B, [[r.side[0], r.side[1]]], r.side[2], r.side[3], [-s, 0, 0]); run(v => [v, s > 0 ? B : A], -X, X, s > 0 ? r.ends : r.rear || r.ends, r.y, r.h, [0, 0, -s]); }
  b.quad([-X, floor, A], [-X, floor, B], [X, floor, B], [X, floor, A], '#33363a', 0, [0, 1, 0]); b.quad([-X, C, A], [-X, C, B], [X, C, B], [X, C, A], '#a9b0ad', 0, [0, -1, 0]);
  const desk = r.y - r.h / 2 - .06; b.box(-X * .9, X * .9, floor, desk, B - .4, B - .05, G); for (const x of [-.32, .04, .36]) b.quad([x - .11, desk + .004, B - .36], [x + .11, desk + .004, B - .36], [x + .11, desk + .05, B - .12], [x - .11, desk + .05, B - .12], '#5d8fb5', 1, [0, .95, -.3]);
  const x = Math.min(.42, X * .45), z = B - .98; b.pad((u, v, t) => [x + u, floor + .47 + v, z - .16 - v * .1 - t], .46, .56, .11, .08, '#2f3338'); b.pad((u, v, t) => [x + u, floor + .45 - t, z - .2 + v], .46, .46, .12, .06, '#2f3338'); b.box(x - .13, x + .13, floor, floor + .38, z - .1, z + .12, '#26282b');
  return { x, y: floor, z };
}
