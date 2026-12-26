// 塗裝變體與柴油機車：藍皮普快、三鶯線、安坑輕軌用的是別款車的車身，顏色、車門數與車頭在這裡換掉。
// 做法是 train136 的 tint：傳回要蓋掉的規格；build 是整節自己畫，mask 是車頭正面自己畫。
import { mask137 } from '../../fleet/c137/livery.mjs';
import { shape137 } from '../../fleet/c137/shape137.mjs';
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
      g.box(s * (W + .004), 1.93, (tail + back) / 2, .012, .13, back - tail - .008, LINE); g.box(s * (HOOD.w / 2 + .004), 1.93, HOOD.z, .012, .13, HOOD.d - .008, LINE); g.box(s * .994, 1.93, (front + nose) / 2, .012, .13, nose - front - .008, LINE);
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
    if (!low) for (let z = tail + .55; z < back; z += .71) g.box(s * (W + .006), 2.3, z, .012, 1.7, .018, '#16274c');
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

// ── 阿福號：白色車頭，黃色弧線底下是藍色下巴；車身一道藍帶壓細黃線 ──
const mirror = (c, fn) => { for (const s of [0, 1]) { c.save(); if (s) { c.translate(458, 0); c.scale(-1, 1); } fn(s); c.restore(); } };
const wipers = (path, y, k = 1) => path('#0b1016', `M118 ${y} L128 ${y - 4} L${128 + 108 * k} ${y - 62} M124 ${y - 14} L${124 + 116 * k} ${y - 70}`, false, 4);
function fuMask(c, p, dest, { rect, text, path, circle, lamp }, grad, glass) {
  rect(0, 0, 458, 528, 0, '#eef0ee'); path('#0d161c', 'M70 92 H388 Q414 94 416 118 L410 262 Q404 286 380 288 H78 Q54 286 48 262 L42 118 Q44 94 70 92Z'); path(glass, 'M78 102 H380 Q404 104 406 126 L400 256 Q396 276 374 278 H84 Q62 276 58 256 L52 126 Q54 104 78 102Z');
  rect(262, 34, 118, 42, 6, '#0a1116', 2, '#8d979c'); p.sign = [321, 55, 118, 42]; text(dest, 321, 55, 28, '#ff7a3c', 104, 600); wipers(path, 282); for (const x of [166, 206]) lamp(x, 55, 13);
  path(FU[1], 'M0 296 Q229 398 458 296 V362 Q229 452 0 362Z'); path(FU[0], 'M0 358 Q229 448 458 358 V528 H0Z');
  mirror(c, () => { lamp(70, 328, 13); circle(106, 344, 11, '#e9ecec'); circle(106, 344, 8, '#c0392f'); }); rect(176, 470, 106, 58, 12, '#20282d', 2, '#65717a');
}
const FU = ['#1f58b4', '#f0bd4e'];
export const fu = () => ({ band: FU[0], accent: FU[1], belts: [[1.62, .34, FU[0]], [1.40, .07, FU[1]], [3.36, .15, FU[0]]], mask: fuMask, lamp: [70, 328, 13] });

// ── 高雄輕軌一期：白底深綠 ──
const PINE = '#15693f';
export const pine = () => ({ band: PINE, accent: PINE, lid: '#e9ebe6', mask(c, p, dest, pen, grad, glass) {
  const q = { ...p, mask: null }; mask137(c, q, dest, pen, grad, glass); p.sign = q.sign; pen.path(PINE, 'M0 293 L98 367 Q229 427 360 367 L458 293 V367 Q229 498 0 367 Z');
} });

// ── CR381A：不鏽鋼車身沒有色帶，整片黑色車頭 ──
function wideMask(c, p, dest, { rect, text, path, circle, lamp }, grad, glass) {
  rect(0, 0, 458, 528, 0, grad(c, [0, 0], [458, 0], ['#a9b2b6', '#dfe3e3', '#d3d9d9', '#e2e5e5', '#a9b2b6'])); rect(8, 26, 442, 322, 20, '#0d161c');
  for (const x of [20, 310]) rect(x, 78, 128, 236, 10, glass); rect(160, 58, 138, 420, 6, '#0f191f', 2, '#3c474d'); rect(172, 82, 114, 226, 8, glass); rect(163, 350, 132, 126, 4, '#ccd3d4', 2, '#8b969b');
  rect(172, 34, 114, 22, 4, '#0a1116'); p.sign = [229, 45, 114, 22]; text(dest, 229, 45, 17, '#ff5a3a', 104, 600); path('#0b1016', 'M44 306 L56 302 L116 236 M50 294 L118 228', false, 4);
  mirror(c, () => { rect(60, 34, 56, 10, 4, '#ffcf5a'); path('#17252d', 'M14 366 L150 392 L136 420 L20 404Z'); lamp(58, 392, 10); lamp(92, 398, 10); circle(30, 384, 7, '#c0392f'); path('#58a8dc', 'M0 424 L152 432 V442 L0 436Z'); path('#e8cf4a', 'M0 440 L120 446 V451 L0 447Z'); });
  rect(0, 486, 458, 42, 0, '#1b242a');
}
export const wide = () => ({ band: '#c3cacc', accent: '#c3cacc', belts: [], mask: wideMask, lamp: [58, 392, 10] });

// ── 救援塗裝的 EMU900：白底綠帶，車頭下緣一塊黃 ──
export const rescue = () => ({ skin: '#eef0eb', band: '#2f9e57', accent: '#2f9e57', plain: true, mask(c, p, dest, pen, grad, glass) {
  const q = { ...p, mask: null }; mask137(c, q, dest, pen, (g, a, b, list) => list[0] === '#859198' ? '#eef0eb' : grad(g, a, b, list), glass); p.sign = q.sign; pen.rect(130, 392, 198, 112, 18, '#e6c33a', 2, '#a98d28');
} });

// ── 柴聯自強（DR2800、DR3000）：黃色車頭，橘色車頂與斜紋，中間是貫通門。光華號（DR2700）是整片不鏽鋼、棕色車頂 ──
const YOLK = '#f2c53d', PERSIMMON = '#ee7a35', CHROME = '#c6ccce', ROOF = '#7f5f52';
// 車頭下緣的黃黑斜紋
const hazard = (rect, path) => { rect(0, 490, 458, 38, 0, '#e4bd36'); for (let x = -30; x < 470; x += 48) path('#1d2225', `M${x} 528 L${x + 26} 490 H${x + 50} L${x + 24} 528Z`); };
const railcar = (hood, face, brow) => (c, p, dest, { rect, text, path, circle, lamp, frame }) => {
  rect(0, 0, 458, 528, 0, face); path(brow, 'M0 0 H458 V84 Q229 58 0 84Z');
  mirror(c, () => { if (face === YOLK) path(PERSIMMON, 'M20 312 H64 L142 476 H98Z M0 366 H52 L68 398 H0Z'); path('#fff4d0', 'M52 84 h14 v30 h-14z'); frame(30, 118, 124, 176, 12); circle(46, 432, 15, '#d8d3c4'); circle(46, 432, 10, '#b23329'); });
  rect(162, 88, 134, 392, 10, '#4a5054'); rect(174, 100, 110, 376, 8, face, 2, '#7d7a68'); frame(188, 118, 82, 178, 10); if (face === YOLK) rect(190, 404, 78, 60, 4, '#9a9170');
  if (face === YOLK) hazard(rect, path); if (hood) rect(170, 18, 118, 56, 12, '#262d31'); for (const x of [204, 254]) lamp(x, 46, 16); rect(44, 126, 62, 26, 4, '#0a1116'); p.sign = [75, 139, 62, 26]; text(dest, 75, 139, 18, '#ffe9b0', 56, 600); path('#0b1016', 'M60 288 L70 284 L130 218', false, 4);
};
export const railbus = hood => p => ({ band: PERSIMMON, accent: YOLK, belts: [[1.60, .2, PERSIMMON], [3.30, .08, YOLK]], lid: '#767c80', ...p.cab && { mask: railcar(hood, YOLK, PERSIMMON), lamp: [204, 46, 16] } });
export const bright = p => ({ band: CHROME, accent: CHROME, belts: [], lid: ROOF, ...p.cab && { mask: railcar(false, CHROME, ROOF), lamp: [204, 46, 16] } });

// ── 藍面的 EMU500：開列車的選單畫的是這個塗裝 ──
const COBALT = '#2f62bd', BARK = '#8b7263';
function cobaltMask(c, p, dest, { rect, text, path, circle, lamp, frame }) {
  rect(0, 0, 458, 528, 0, COBALT); mirror(c, () => { frame(28, 112, 124, 172, 12); path('#dfe6ee', 'M0 330 H52 L74 352 H150 V358 H70 L48 336 H0Z'); lamp(70, 398, 15); circle(112, 398, 13, '#d8d3c4'); circle(112, 398, 9, '#b23329'); });
  rect(158, 60, 142, 420, 8, BARK, 2, '#4c4038'); rect(172, 84, 114, 392, 6, COBALT, 2, '#24508f'); frame(186, 112, 86, 172, 10); rect(192, 318, 74, 44, 5, '#e8ebec');
  rect(168, 14, 122, 58, 12, '#262d31'); for (const x of [203, 255]) lamp(x, 43, 16); rect(42, 122, 62, 24, 4, '#0a1116'); p.sign = [73, 134, 62, 24]; text(dest, 73, 134, 17, '#ffb24d', 56, 600); path('#0b1016', 'M60 278 L70 274 L128 208', false, 4);
  hazard(rect, path);
}
export const cobalt = p => ({ band: COBALT, accent: COBALT, lid: BARK, belts: [[1.70, .07, COBALT], [1.53, .11, COBALT]], ...p.cab && { mask: cobaltMask, lamp: [70, 398, 15] } });

// ── 黃面的 EMU800：黃藍對調 ──
export const swapped = () => ({ mask(c, p, dest, { rect, text, path, circle, lamp, bolt }, grad, glass) {
  rect(0, 0, 458, 528, 0, grad(c, [0, 0], [458, 0], ['#9ca6ad', '#dbddd8', '#b3bfc2', '#d9dcda', '#969faa'])); path('#2f4fb0', 'M0 23 H458 V214 Q408 418 229 438 Q50 418 0 214Z'); path('#f3d02f', 'M0 43 Q229 -38 458 43 V202 Q391 389 229 393 Q67 389 0 202Z');
  path('#111d29', 'M17 83 Q229 17 441 83 L413 270 Q229 330 45 270Z'); path(glass, 'M30 108 Q229 52 428 108 L400 256 Q229 302 58 256Z'); rect(132, 39, 194, 53, 7, '#090f14'); p.sign = [229, 66, 194, 53]; text(dest, 229, 66, 37, '#ffb24d', 180);
  mirror(c, () => { lamp(73, 67, 14); rect(31, 316, 84, 55, 22, '#1b324a', 2, steel); lamp(84, 344, 17); circle(51, 344, 10, '#ad3029'); });
  rect(0, 478, 458, 50, 2, '#626e77'); rect(132, 422, 194, 101, 26, grad(c, [0, 423], [0, 524], ['#c5ced0', '#eceeeb', '#8b9599']), 2, '#636e72'); rect(228, 422, 2, 100, 0, '#626b73'); for (const x of [143, 312]) bolt(x, 478);
  for (const x of [106, 282]) path('#10171a', `M${x} 244 l60 -68 m-52 42 l83 -13`, false, 5);
} });

// ── 鳴日號、山海號、平原號：黑色車身，機車側面一道橘色弧線，正中央一條橘色 ──
const COAL = '#17191d', EMBER = '#ef6a2b';
function sunrise(g, c, fine, low) {
  shape137(g, { ...c, build: null }, fine, low); if (fine) return;
  const L = c.bodyLengthM / 2, x = c.width / 2 - .018, from = -L + .25, wide = L * 1.5, n = low ? 12 : 28, arc = (z, k) => 1.08 + 1.3 * k * Math.sqrt(Math.max(0, 1 - ((z - from) / (wide * k)) ** 2));
  for (const s of sides) for (const [k, thick] of [[.9, 0], [1, .055]]) for (let i = 0; i < n; i++) { const a = from + wide * k * i / n, b = from + wide * k * (i + 1) / n, A = arc(a, k), B = arc(b, k); g.face([s * x, A, a], [s * x, B, b], [s * x, thick ? B - thick : 1.08, b], [s * x, thick ? A - thick : 1.08, a], EMBER, 10, null, [s, 0, 0]); }
}
function sunriseMask(c, p, dest, { rect, path, circle, lamp, frame }) {
  rect(0, 0, 458, 528, 0, COAL); rect(196, 0, 66, 528, 0, EMBER); mirror(c, () => { frame(30, 92, 160, 150, 16); rect(21, 338, 102, 59, 25, '#0d1114', 3, '#4b5358'); circle(94, 366, 10, '#c04336'); path('#0b1016', 'M60 236 L70 232 L128 170', false, 4); });
  rect(186, 22, 86, 40, 18, '#0d1114'); for (const x of [209, 249]) lamp(x, 42, 11); circle(330, 300, 13, '#cda244');
}
export const sunriseTrain = p => p.power ? { skin: COAL, band: COAL, accent: COAL, build: sunrise, mask: sunriseMask } : { skin: COAL, band: COAL, accent: EMBER, belts: [[1.36, .26, EMBER], [1.58, .05, EMBER]] };

// ── 機車駕駛室裡面：地板、天花板、四面內牆、操作台與司機。r 是 HOOD 那種尺寸表 ──
export function cabHood(b, r) {
  const X = r.w / 2 - .035, A = r.z - r.d / 2 + .035, B = r.z + r.d / 2 - .035, floor = Math.max(r.lo + .04, r.y - 1.27), C = r.hi - .05, wall = '#7d8a86', G = '#4a4e52';
  const q = (p0, p1, y0, y1, n, col = wall) => y1 - y0 > .002 && b.quad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], col, 0, n);
  const run = (at, a, e, holes, y, h, n) => { let t = a; for (const [c, w] of holes) { const l = c - w / 2 + .03, k = c + w / 2 - .03; q(at(t), at(l), floor, C, n); q(at(l), at(k), floor, y - h / 2 + .03, n); q(at(l), at(k), y + h / 2 - .03, C, n); t = k; } q(at(t), at(e), floor, C, n); };
  for (const s of sides) { run(v => [s * X, v], A, B, r.sides || [[r.side[0], r.side[1]]], r.side[2], r.side[3], [-s, 0, 0]); run(v => [v, s > 0 ? B : A], -X, X, s > 0 ? r.ends : r.rear || r.ends, r.y, r.h, [0, 0, -s]); }
  b.quad([-X, floor, A], [-X, floor, B], [X, floor, B], [X, floor, A], '#33363a', 0, [0, 1, 0]); b.quad([-X, C, A], [-X, C, B], [X, C, B], [X, C, A], '#a9b0ad', 0, [0, -1, 0]);
  const desk = r.y - r.h / 2 - .06; b.box(-X * .9, X * .9, floor, desk, B - .4, B - .05, G); for (const x of [-.32, .04, .36]) b.quad([x - .11, desk + .004, B - .36], [x + .11, desk + .004, B - .36], [x + .11, desk + .05, B - .12], [x - .11, desk + .05, B - .12], '#5d8fb5', 1, [0, .95, -.3]);
  const x = Math.min(.42, X * .45), z = B - .98; b.pad((u, v, t) => [x + u, floor + .47 + v, z - .16 - v * .1 - t], .46, .56, .11, .08, '#2f3338'); b.pad((u, v, t) => [x + u, floor + .45 - t, z - .2 + v], .46, .46, .12, .06, '#2f3338'); b.box(x - .13, x + .13, floor, floor + .38, z - .1, z + .12, '#26282b');
  return { x, y: floor, z };
}
