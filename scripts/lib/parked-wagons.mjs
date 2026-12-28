// 台鐵貨車的外形：水泥斗車、石斗車、篷車、平車、守車。照實車尺寸，樣子對過 Commons 上的實車照片（只比對、不收進專案）：
// TRA P35CH2509（百福）、P35BH1032、35C23055、3CK1573（車埕）、35F20106。
// 座標：原點在車身中央的軌面，x 左右、y 向上、z 往前，單位公尺。
const {PI, cos, sin, hypot, abs, sign} = Math, two = [1, -1];
export const LENGTH = {ch35: 13.4, bh35: 13.4, c35: 13.4, f35: 13.4, ck3: 7.85};
// 表面：0 烤漆、2 鐵件、3 亮的金屬、6 看不進去的玻璃、11 粗糙的漆面、18 白字的底板
const PAINT = 0, IRON = 2, METAL = 3, GLASS = 6, ROUGH = 11, LABEL = 18;
const BLACK = '#25282b', COAL = '#2d3135', FRAME = '#33373a', SHAFT = '#4a4b4a', WORN = '#8b8f90', RUST = '#6e4a36', CEMENT = '#a3a39c', CEMENT2 = '#b4b4ac', BOARD = '#8f8d84', WOOD = '#76685a', STONE = '#a9aca5', STONE2 = '#8d918b', CONCRETE = '#b2afa5', YELLOW = '#e0a21c', BLUE = '#2b5f9c', RED = '#b3342b', CURTAIN = '#a9834f', DECK = 1.1;

export function pen(T, mesh) {
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), at = new T.Vector3(); let fine = false;
  const add = (g, hex, mode, uv) => { mesh.geometry(g, hex, mode, fine, uv); g.dispose(); }, move = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(m.compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
  return {
    fine(run) { fine = true; run(); fine = false; },   // 近看才畫的小零件
    box: (x, y, z, w, h, d, hex, mode = PAINT, rx, ry, rz) => add(move(new T.BoxGeometry(w, h, d), x, y, z, rx, ry, rz), hex, mode),
    cyl: (x, y, z, r, len, axis, hex, mode = IRON, n = 16, r2 = r) => add(move(new T.CylinderGeometry(r, r2, len, n), x, y, z, axis === 'z' ? PI / 2 : 0, 0, axis === 'x' ? PI / 2 : 0), hex, mode),
    rod: (a, b, r, hex, mode = IRON, n = 6) => { const va = new T.Vector3(...a), vb = new T.Vector3(...b), d = vb.clone().sub(va), g = new T.CylinderGeometry(r, r, d.length(), n, 1, true); g.applyQuaternion(q.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2); add(g, hex, mode); },
    ring: (x, y, z, r, tube, axis, hex, mode = IRON, n = 18) => add(move(new T.TorusGeometry(r, tube, n < 12 ? 4 : 6, n), x, y, z, axis === 'y' ? PI / 2 : 0, axis === 'x' ? PI / 2 : 0), hex, mode),
    lathe: (pts, x, y, z, rz, hex, mode = IRON, n = 24) => add(move(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n), x, y, z, 0, 0, rz), hex, mode),
    side: (pts, w, hex, x = 0, mode = PAINT) => { const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(-z, y))), g = new T.ExtrudeGeometry(s, {depth: w, bevelEnabled: false}); g.rotateY(PI / 2); g.translate(x - w / 2, 0, 0); add(g, hex, mode); },
    // 斷面沿車長拉出去。弧面照弧度算法線，光才會順著走
    loaf(ring, a, b, hex, mode = PAINT, caps = true) {
      const n = ring.length, N = ring.map((p, i) => { const r = ring[(i + 1) % n], l = hypot(r[0] - p[0], r[1] - p[1]) || 1; return [(r[1] - p[1]) / l, (p[0] - r[0]) / l]; }), soft = (i, j) => { const u = N[i], v = N[j]; if (u[0] * v[0] + u[1] * v[1] < .8) return u; const x = u[0] + v[0], y = u[1] + v[1], l = hypot(x, y); return [x / l, y / l]; };
      for (let i = 0; i < n; i++) { const p = ring[i], r = ring[(i + 1) % n], u = soft(i, (i + n - 1) % n), v = soft(i, (i + 1) % n); mesh.quad([p[0], p[1], a], [r[0], r[1], a], [r[0], r[1], b], [p[0], p[1], b], [[...u, 0], [...v, 0], [...v, 0], [...u, 0]], hex, mode, fine); }
      if (caps) for (const [z, s] of [[a, -1], [b, 1]]) { const g = new T.ShapeGeometry(new T.Shape(ring.map(([x, y]) => new T.Vector2(x, y)))); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 0, s); g.translate(0, 0, z); add(g, hex, mode); }
    },
    // 白字：貼在車側的底板，字在執行期畫。s 是哪一側
    label: (s, x, y, z, w, h, hex, tilt = 0, part = [0, 0, 1, 1]) => { const X = v => s * (x + (v - y) * tilt), l = hypot(1, tilt); mesh.quad([X(y + h / 2), y + h / 2, z + s * w / 2], [X(y + h / 2), y + h / 2, z - s * w / 2], [X(y - h / 2), y - h / 2, z - s * w / 2], [X(y - h / 2), y - h / 2, z + s * w / 2], Array(4).fill([s / l, -tilt / l, 0]), hex, LABEL, false, [[part[0], part[1]], [part[2], part[1]], [part[2], part[3]], [part[0], part[3]]]); },
  };
}
// 輪對。遠看是一片圓盤，近看有輪緣、踏面、輻板
function wheels(k, z, R = .43) {
  k.cyl(0, R, z, .075, 1.3, 'x', SHAFT, IRON, 8);
  for (const s of two) {
    k.cyl(s * .57, R, z, R - .012, .1, 'x', '#4b443e', IRON, 18); k.cyl(s * .625, R, z, R - .1, .02, 'x', '#37322e', IRON, 14);
    k.fine(() => { k.lathe([[R - .1, .06], [R - .06, .064], [R - .005, .058], [R, .045], [R + .004, -.03], [R + .028, -.045], [R + .026, -.068], [R - .05, -.068]], s * .57, R, z, s * -PI / 2, '#5a534d', IRON, 22); k.lathe([[R - .003, .046], [R + .0055, 0], [R + .0075, -.03]], s * .57, R, z, s * -PI / 2, '#b9bdbd', METAL, 22); k.cyl(s * .645, R, z, .1, .05, 'x', '#7a3a30', IRON, 14); });
  }
}
// 三片式轉向架：鑄鋼側架中間露出一組彈簧
function truck(k, c) {
  const g = .84, x = 1.0; for (const d of two) wheels(k, c + d * g);
  k.box(0, .62, c, 1.9, .2, .34, BLACK, IRON); k.cyl(0, .8, c, .24, .16, 'y', FRAME, IRON, 16);
  for (const s of two) {
    const X = s * x, w = .12;
    k.side([[c - 1.04, .5], [c - .98, .62], [c - .48, .82], [c + .48, .82], [c + .98, .62], [c + 1.04, .5], [c + .92, .5], [c + .44, .68], [c - .44, .68], [c - .92, .5]], w, BLACK, X, IRON);
    k.side([[c - .92, .5], [c - .46, .25], [c + .46, .25], [c + .92, .5], [c + 1.02, .42], [c + .5, .15], [c - .5, .15], [c - 1.02, .42]], w, BLACK, X, IRON);
    for (const d of two) { k.box(X, .47, c + d * .34, w, .46, .1, BLACK, IRON); k.box(X, .46, c + d * g, .17, .24, .26, COAL, IRON); k.cyl(X + s * .1, .43, c + d * g, .1, .07, 'x', SHAFT, IRON, 16); k.fine(() => { for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; k.cyl(X + s * .145, .43 + .055 * sin(a), c + d * g + .055 * cos(a), .014, .02, 'x', WORN, METAL, 6); } }); }
    for (const d of [-.2, 0, .2]) { k.cyl(X, .45, c + d, .062, .34, 'y', RUST, IRON, 10); k.fine(() => { for (let i = 0; i < 4; i++) k.ring(X, .33 + i * .08, c + d, .07, .016, 'y', '#8b563c', IRON, 9); }); }
    k.fine(() => { for (const d of two) { k.box(s * .57, .5, c + d * (g - .5), .1, .3, .06, RUST, IRON); k.rod([s * .57, .52, c + d * (g - .5)], [s * .3, .7, c + d * .2], .02, SHAFT); } });
  }
}
// 底架：邊梁、中梁、風缸、煞車拉桿、車鉤、軟管、踏階
function under(k, L, {two: axles, belly = true, rim = BLACK} = {}) {
  k.box(0, DECK - .1, 0, 2.44, .1, L - .14, FRAME, IRON); k.box(0, DECK - .3, 0, .36, .34, L - .3, BLACK, IRON);
  for (const s of two) {
    k.box(s * 1.26, DECK - .12, 0, .09, .26, L - .06, rim, ROUGH); k.box(s * 1.3, DECK - .235, 0, .1, .03, L - .06, rim, ROUGH);
    if (belly) k.side([[-3.4, DECK - .24], [3.4, DECK - .24], [2.2, DECK - .5], [-2.2, DECK - .5]], .05, rim, s * 1.24, ROUGH);
    k.box(0, DECK - .15, s * (L / 2 - .07), 2.6, .32, .12, rim, ROUGH);
    k.fine(() => {
      for (const e of two) { const z = e * (L / 2 - .42), x = s * 1.18; for (const d of two) k.rod([x, DECK - .2, z + d * .17], [x, .42, z + d * .17], .018, SHAFT); for (const y of [.44, .68]) k.box(x, y, z, .16, .03, .36, SHAFT, IRON); }
      k.rod([s * .9, DECK - .25, s * (L / 2)], [s * 1.0, .62, s * (L / 2 + .06)], .012, SHAFT);
    });
  }
  if (axles) for (const z of axles) { wheels(k, z); for (const s of two) { k.box(s * .9, .56, z, .08, .62, .5, BLACK, IRON); k.box(s * .98, .44, z, .16, .24, .26, COAL, IRON); for (let i = 0; i < 5; i++) k.box(s * .98, .62 + i * .03, z, .1, .026, 1.36 - i * .22, i % 2 ? RUST : SHAFT, IRON); for (const d of two) k.rod([s * .98, .63, z + d * .67], [s * 1.02, .88, z + d * .76], .025, SHAFT); } }
  else for (const e of two) truck(k, e * (L / 2 - 2.05));
  k.cyl(.62, .74, .55, .2, 1.15, 'z', BLACK, IRON, 18); k.cyl(-.6, .72, -.5, .15, .62, 'z', COAL, IRON, 16); k.box(-.62, .78, .55, .3, .26, .4, BLACK, IRON);
  k.fine(() => { k.rod([.1, .58, -L * .28], [-.1, .58, L * .28], .022, SHAFT); k.rod([-.6, .72, -.8], [-.2, .6, -1.7], .02, SHAFT); k.rod([.95, .82, -L / 2 + .3], [.95, .82, L / 2 - .3], .02, SHAFT); k.rod([.62, .74, 1.12], [.95, .82, 1.5], .016, SHAFT); });
  for (const e of two) {
    const z = e * L / 2; k.box(0, .9, z + e * .05, .34, .28, .26, BLACK, IRON); k.box(0, .88, z + e * .26, .2, .2, .3, SHAFT, IRON); k.box(.06, .88, z + e * .43, .24, .26, .14, '#5c5650', IRON);
    k.fine(() => { k.rod([-.5, .98, z + e * .06], [.02, 1.0, z + e * .3], .014, SHAFT); for (const s of two) { k.rod([s * .42, .95, z], [s * .42, .72, z + e * .18], .024, '#1a1b1c'); k.rod([s * .42, .72, z + e * .18], [s * .3, .58, z + e * .3], .024, '#1a1b1c'); } });
  }
}
const wheel = (k, x, y, z, e) => k.fine(() => { k.rod([x, DECK, z], [x, y, z], .022, SHAFT); k.ring(x, y, z + e * .03, .2, .017, 'z', '#7c776e', IRON, 20); for (const a of [0, PI / 3, 2 * PI / 3]) k.rod([x + .2 * cos(a), y + .2 * sin(a), z + e * .03], [x - .2 * cos(a), y - .2 * sin(a), z + e * .03], .01, SHAFT); });
// 端面的爬梯。hoop 是翻過車頂的扶手
const ladder = (k, x, z, y0, y1, hex, hoop) => { for (const s of two) { k.rod([x + s * .19, y0, z], [x + s * .19, y1, z], .02, hex, IRON, 6); if (hoop) for (let i = 0; i < 8; i++) { const p = a => [x + s * .19, y1 + .26 * sin(a), z - hoop * (.24 - .24 * cos(a))]; k.rod(p(PI * i / 8), p(PI * (i + 1) / 8), .02, hex); } } for (let y = y0 + .16; y < y1; y += .29) k.rod([x - .19, y, z], [x + .19, y, z], .015, hex); };

const BUILD = {
  // 水泥斗車：車側往內收、一排直筋、弧形車頂上四個帶搖臂的裝料口，兩端是平台
  ch35(k, L) {
    under(k, L, {rim: '#6b6963'}); const a = L / 2 - .82, y0 = 1.13, y1 = 2.94, lo = 1.33, hi = 1.2, lean = (hi - lo) / (y1 - y0), X = y => lo + (y - y0) * lean, top = Array.from({length: 15}, (_, i) => [hi * cos(PI * i / 14), y1 + .04 + .4 * sin(PI * i / 14)]);
    k.loaf([[lo, y0], [hi, y1], ...top, [-hi, y1], [-lo, y0]], -a, a, CEMENT, ROUGH);
    for (const s of two) {
      k.box(s * (lo + .03), y0 + .01, 0, .1, .1, 2 * a + .04, CEMENT, ROUGH); k.box(s * (hi + .025), y1 + .03, 0, .09, .07, 2 * a + .06, CEMENT2, ROUGH);
      k.box(s * (X(2.12) + .05), 2.13, 0, .035, .5, 1.02, CEMENT2, ROUGH, 0, 0, -s * lean); k.box(s * (X(1.68) + .05), 1.68, 0, .035, .34, 1.7, BOARD, ROUGH, 0, 0, -s * lean); k.label(s, X(2.13) + .072, 2.13, 0, .96, .46, CEMENT2, lean);
      k.fine(() => { for (const z of [-3.9, 4.3]) { for (const d of two) { k.box(s * (X(1.5) + .03), 1.5 + d * .13, z, .03, .02, .34, CEMENT2, ROUGH); k.box(s * (X(1.5) + .03), 1.5, z + d * .16, .03, .28, .02, CEMENT2, ROUGH); } } for (const e of two) k.rod([s * (lo + .07), 1.3, e * (a - .25)], [s * (X(2) + .07), 2, e * (a - .25)], .016, SHAFT); });
    }
    for (let i = 0; i < 14; i++) { const z = -a + .05 + (2 * a - .1) * i / 13; if (abs(z) < .5) continue; for (const s of two) { const r = [[X(y0), y0], [X(y0) + .055, y0], [hi + .055, y1], [hi, y1]].map(([x, y]) => [s * x, y]); k.loaf(s > 0 ? r : r.reverse(), z - .04, z + .04, CEMENT2, ROUGH); } }
    for (const e of two) {
      for (const x of [-1.15, -.42, .42, 1.15]) k.box(x * .97, (y0 + y1) / 2 + .02, e * (a + .035), .07, y1 - y0 + .06, .08, CEMENT2, ROUGH); k.box(0, 1.98, e * (a + .03), .8, .05, .06, CEMENT2, ROUGH);
      k.box(0, DECK + .02, e * (L / 2 - .43), 2.5, .05, .76, CEMENT2, ROUGH); ladder(k, e * .86, e * (a + .13), DECK, y1 + .32, '#9a9a94', e);
      k.fine(() => { for (const s of two) { k.rod([s * 1.18, DECK, e * (L / 2 - .12)], [s * 1.18, DECK + .72, e * (L / 2 - .12)], .02, SHAFT); k.rod([s * 1.18, DECK + .72, e * (L / 2 - .12)], [s * 1.18, DECK + .9, e * (a + .08)], .02, SHAFT); } });
      const c = e * 2.35; k.side([[c - 1.5, 1.08], [c + 1.5, 1.08], [c + .42, .46], [c - .42, .46]], 1.7, COAL, 0, IRON); k.cyl(0, .44, c, .16, 1.9, 'x', SHAFT, IRON, 14); for (const s of two) k.cyl(s * .98, .44, c, .2, .05, 'x', RUST, IRON, 16);
    }
    for (const [i, z] of [-4.35, -1.45, 1.45, 4.35].entries()) {
      const r = y1 + .43; k.cyl(0, r + .1, z, .29, .32, 'y', CEMENT, ROUGH, 24); k.cyl(0, r - .03, z, .36, .05, 'y', CEMENT2, ROUGH, 24); k.lathe([[0, .1], [.12, .09], [.24, .055], [.33, 0], [.33, -.05], [.29, -.05]], 0, r + .3, z, 0, CEMENT2, ROUGH, 24);
      k.fine(() => { const s = i % 2 ? 1 : -1; for (let j = 0; j < 4; j++) { const t = j * PI / 2 + .6; k.box(.33 * cos(t), r + .24, z + .33 * sin(t), .07, .16, .07, SHAFT, IRON); } k.box(0, r + .42, z, .74, .04, .06, SHAFT, IRON); k.rod([s * .34, r + .1, z], [s * .34, r + .62, z], .02, SHAFT); k.rod([s * .34, r + .62, z], [s * .34, r + .62, z + .24], .017, SHAFT); k.rod([s * .34, r + .62, z + .24], [s * .34, r + .74, z + .24], .017, SHAFT); });
    }
    for (const s of two) { k.box(s * .56, y1 + .42, 0, .26, .03, 2 * a - .5, '#8d8d86', ROUGH); k.fine(() => { for (let i = 0; i < 9; i++) k.box(s * .56, y1 + .36, -a + .5 + (2 * a - 1) * i / 8, .3, .1, .04, SHAFT, IRON); }); }
    wheel(k, -.75, 1.78, L / 2 - .2, 1);
  },
  // 石斗車：上半是整片黑鋼板，下半一排往外翻的卸料門，斗裡堆石灰石
  bh35(k, L, rand) {
    under(k, L, {belly: false}); const a = L / 2 - .6, w = 1.34, mid = 1.92, top = 2.74;
    for (const s of two) {
      k.box(s * w, (mid + top) / 2, 0, .05, top - mid, 2 * a, BLACK, PAINT); k.box(s * (w + .03), top, 0, .15, .07, 2 * a + .1, COAL, PAINT); k.box(s * (w + .04), mid, 0, .13, .06, 2 * a + .04, COAL, PAINT);
      for (let i = 0; i < 6; i++) k.box(s * (w + .055), (mid + top) / 2, -a + .06 + (2 * a - .12) * i / 5, .07, top - mid, .07, COAL, PAINT);
      const r = [[w - .03, 1.14], [w + .1, 1.14], [w + .06, mid - .03], [w - .03, mid - .03]].map(([x, y]) => [s * x, y]); k.loaf(s > 0 ? r : r.reverse(), -a + .04, a - .04, BLACK, PAINT);
      for (let i = 0; i < 12; i++) { const z = -a + .07 + (2 * a - .14) * i / 11; k.box(s * (w + .11), 1.52, z, .05, .76, .05, COAL, PAINT, 0, 0, s * .055); }
      k.box(s * (w + .12), 1.15, 0, .06, .07, 2 * a - .06, COAL, PAINT); k.label(s, w + .029, 2.33, 0, 1.5, .62, BLACK);
      k.fine(() => { for (let i = 0; i < 11; i++) { const z = -a + .6 + (2 * a - 1.2) * i / 10; k.cyl(s * (w + .12), mid + .01, z, .045, .2, 'z', SHAFT, IRON, 8); k.box(s * (w + .12), mid - .08, z, .04, .16, .09, SHAFT, IRON); } for (const e of two) k.rod([s * (w + .1), 1.3, e * (a - .3)], [s * (w + .1), 1.85, e * (a - .3)], .016, SHAFT); });
    }
    for (const e of two) { k.box(0, (1.5 + top) / 2, e * a, 2 * w, top - 1.5, .06, BLACK, PAINT); k.box(0, top, e * (a + .02), 2 * w + .2, .08, .13, COAL, PAINT); for (const x of [-.95, -.32, .32, .95]) k.box(x, (1.25 + top) / 2, e * (a + .06), .08, top - 1.25, .09, COAL, PAINT); k.side([[e * a, 1.52], [e * (a - .85), 1.12], [e * (a - .95), 1.12], [e * (a - .1), 1.52]], 2.5, COAL, 0, IRON); ladder(k, e * .62, e * (a + .16), DECK, top, SHAFT); k.box(0, DECK + .01, e * (L / 2 - .32), 2.4, .04, .5, FRAME, IRON); }
    k.box(0, 1.3, 0, 2.5, .4, 2 * a - 1.6, COAL, IRON); k.heap(-a + .06, a - .06, w - .04, 2.3, .52, rand, [STONE, STONE2]); wheel(k, .75, 1.75, L / 2 - .18, 1);
  },
  // 篷車：黑色平鋼板車身、圓角車頂，兩側各兩扇拉門
  c35(k, L) {
    under(k, L); const a = L / 2 - .12, w = 1.32, r = .2, y0 = 1.02, y1 = 3.2; const corner = s => Array.from({length: 6}, (_, i) => { const t = PI / 2 * (s > 0 ? i / 5 : 1 - i / 5); return [s * (w - r + r * cos(t)), y1 + r * sin(t)]; });
    k.loaf([[w, y0], [w, y1], ...corner(1).slice(1), [.5, y1 + r + .05], [0, y1 + r + .07], [-.5, y1 + r + .05], ...corner(-1).slice(0, -1), [-w, y1], [-w, y0]], -a, a, BLACK, PAINT);
    for (const s of two) {
      k.box(s * (w + .02), y0 + .03, 0, .05, .09, 2 * a, COAL, PAINT); k.box(s * (w + .07), 3.14, 0, .1, .06, 9.4, COAL, PAINT);
      for (const c of [-3.2, 3.2]) { k.box(s * (w + .045), 2.08, c, .05, 2.06, 2.66, BLACK, PAINT); for (const y of [1.76, 2.44]) k.box(s * (w + .075), y, c, .022, .05, 2.62, COAL, PAINT); for (const d of two) { k.box(s * (w + .07), 2.08, c + d * 1.31, .05, 2.06, .06, COAL, PAINT); k.box(s * (w + .08), 3.1, c + d * 1.0, .07, .16, .12, SHAFT, IRON); } k.box(s * (w + .05), 1.03, c, .09, .05, 2.8, SHAFT, IRON); k.fine(() => { k.rod([s * (w + .12), 1.6, c + 1.12], [s * (w + .12), 2.1, c + 1.12], .016, SHAFT); k.box(s * (w + .1), 1.86, c - 1.24, .05, .1, .24, SHAFT, IRON); for (const d of two) for (const y of [1.2, 1.76, 2.44, 2.9]) k.cyl(s * (w + .1), y, c + d * 1.31, .02, .02, 'x', SHAFT, IRON, 6); }); }
      k.label(s, w + .004, 1.95, 0, 1.3, .54, BLACK); k.fine(() => { for (const z of [-a + 1.62, -1.62, 1.62, a - 1.62]) k.box(s * (w + .004), 2.1, z, .012, 2.1, .03, COAL, PAINT); for (const e of two) { k.rod([s * (w + .06), 1.3, e * (a - .2)], [s * (w + .06), 1.9, e * (a - .2)], .016, SHAFT); k.box(s * (w + .015), 1.35, e * (a - .62), .03, .2, .3, COAL, IRON); } });
    }
    for (const e of two) { for (const x of [-.8, 0, .8]) k.box(x, 2.15, e * (a + .02), .09, 2.2, .05, COAL, PAINT); ladder(k, e * 1.02, e * (a + .09), 1.1, 3.15, SHAFT); }
    wheel(k, -.55, 2.0, L / 2 + .02, 1);
  },
  // 平車：木板車面、魚腹邊梁，載鋼軌與水泥枕
  f35(k, L) {
    under(k, L); const n = 46; for (let i = 0; i < n; i++) k.box(0, DECK + .02 + (i * 7 % 5) * .003, -L / 2 + .1 + (L - .2) * (i + .5) / n, 2.62, .07, (L - .2) / n - .012, i % 3 ? WOOD : i % 2 ? '#84776a' : '#6a5d50', IRON);
    for (const s of two) { for (let i = 0; i < 9; i++) { const z = -L / 2 + .5 + (L - 1) * i / 8; k.box(s * 1.34, DECK - .1, z, .1, .18, .16, COAL, ROUGH); if (i % 2 === 0) k.box(s * 1.36, DECK + .36, z, .08, .74, .08, RUST, IRON); } k.label(s, 1.306, DECK - .12, 0, .9, .2, BLACK); }
    for (const z of [-4.7, -1.6, 1.6, 4.7]) k.box(0, DECK + .12, z, 2.2, .12, .18, WOOD, IRON);
    for (const [row, m] of [[0, 7], [1, 6]]) for (let j = 0; j < m; j++) { const x = (j - (m - 1) / 2) * .32, y = DECK + .19 + row * .22, z = row ? -.15 : .1, l = L - 1.3; k.box(x, y + .012, z, .14, .024, l, RUST, IRON); k.box(x, y + .085, z, .022, .13, l, RUST, IRON); k.box(x, y + .165, z, .068, .045, l, '#80604a', IRON); }
    for (const z of [-3.1, 3.2]) { for (let r = 0; r < 2; r++) for (let j = 0; j < 7; j++) { const c = z + (j - 3) * .33, y = DECK + .64 + r * .25; k.side([[c - .13, y], [c + .13, y], [c + .1, y + .19], [c - .1, y + .19]], 2.05, CONCRETE, 0, IRON); } for (const s of two) k.box(s * .7, DECK + .86, z, .08, .035, 2.3, WOOD, IRON); k.fine(() => { for (const d of [-.8, .8]) { const y = DECK + 1.1; k.rod([-1.32, DECK, z + d], [-1.04, y, z + d], .014, YELLOW); k.rod([-1.04, y, z + d], [1.04, y, z + d], .014, YELLOW); k.rod([1.04, y, z + d], [1.32, DECK, z + d], .014, YELLOW); } }); }
    wheel(k, -1.02, 1.8, L / 2 - .2, 1);
  },
  // 守車：兩軸，車長室三扇小窗，尾端（-z）開放平台、黃黑斜紋端板
  ck3(k, L) {
    under(k, L, {two: [2.05, -2.05], belly: false}); const f = L / 2 - .1, b = -L / 2 + 1.35, r = -L / 2 + .1, w = 1.27, y1 = 3.3, y0 = 1.02, top = Array.from({length: 11}, (_, i) => [(w + .05) * cos(PI * i / 10), y1 + .3 * sin(PI * i / 10)]);
    k.loaf([[w, y0], [w, y1], [-w, y1], [-w, y0]], b, f, BLACK, PAINT); k.loaf([[w + .05, y1 - .04], ...top, [-w - .05, y1 - .04]], r - .04, f + .04, COAL, PAINT); k.box(0, DECK + .03, (b + r) / 2, 2.5, .06, b - r, WOOD, IRON);
    for (const s of two) {
      for (const z of [-1.35, -.55, .25]) { k.box(s * (w + .012), 2.42, z, .03, .82, .66, COAL, PAINT); k.box(s * (w + .02), 2.42, z, .03, .7, .54, CURTAIN, ROUGH); k.box(s * (w + .034), 2.42, z, .012, .7, .54, '#6d6250', GLASS); }
      k.box(s * (w + .09), 2.93, -.55, .2, .035, 2.7, COAL, PAINT, 0, 0, -s * .42); k.box(s * (w + .03), 2.1, 2.3, .05, 2.1, 1.2, BLACK, PAINT); k.box(s * (w + .06), 3.16, 1.9, .08, .06, 2.5, COAL, PAINT); for (const d of two) k.box(s * (w + .05), 2.1, 2.3 + d * .58, .05, 2.1, .06, COAL, PAINT);
      k.label(s, w + .004, 1.5, -.55, 1.1, .46, BLACK); k.box(s * (w - .06), 2.2, r + .06, .1, 2.2, .1, BLACK, PAINT); k.box(s * (w - .05), 2.2, (b + r) / 2 + .1, .07, 2.2, .07, BLACK, PAINT); k.box(s * (w - .05), 3.2, (b + r) / 2, .08, .14, b - r, BLACK, PAINT);
      k.fine(() => { k.rod([s * (w + .06), 1.2, b - .1], [s * (w + .06), 2.3, b - .1], .02, SHAFT); k.box(s * 1.28, .72, (b + r) / 2, .26, .04, .62, SHAFT, IRON); k.box(s * 1.36, .44, (b + r) / 2, .26, .04, .62, SHAFT, IRON); });
    }
    k.box(0, 1.6, r + .03, 2.46, .96, .05, BLACK, PAINT); for (let i = -3; i <= 3; i++) { const h = .47, x = i * .36, p = v => [Math.max(-1.21, Math.min(1.21, x + v * .3)), 1.6 + v * h]; const [A, B] = [p(1), p(-1)]; k.quadZ([[A[0] - .09, A[1]], [A[0] + .09, A[1]], [B[0] + .09, B[1]], [B[0] - .09, B[1]]], r - .002, -1, YELLOW); }
    k.cyl(0, 1.6, r - .03, .17, .04, 'z', BLUE, PAINT, 24); k.cyl(0, 1.6, r - .06, .09, .06, 'z', RED, PAINT, 18); k.box(0, 2.12, b - .02, .8, 2.0, .05, COAL, PAINT); k.box(0, 2.6, b - .05, .5, .6, .02, '#6d6250', GLASS);
    k.cyl(.6, 3.72, 1.1, .08, .36, 'y', SHAFT, IRON, 12); k.cyl(.6, 3.92, 1.1, .15, .06, 'y', SHAFT, IRON, 12); wheel(k, -.8, 1.9, r + .25, -1);
  },
};
export function wagon(T, mesh, id) {
  let seed = 9; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647, k = pen(T, mesh), L = LENGTH[id];
  k.quadZ = (p, z, s, hex) => mesh.quad(...(s > 0 ? p : [...p].reverse()).map(([x, y]) => [x, y, z]), Array(4).fill([0, 0, s]), hex, PAINT, false);
  // 一堆石料：起伏的底，再撒大小不一的石塊
  k.heap = (a, b, w, y, rise, r, [c1, c2]) => {
    const X = 14, Z = 56, H = Array.from({length: (X + 1) * (Z + 1)}, (_, i) => { const u = (i % (X + 1)) / X * 2 - 1, v = (i / (X + 1) | 0) / Z * 2 - 1; return y + rise * (1 - abs(u) ** 2.2) * (1 - abs(v) ** 6) * (.82 + .3 * sin(v * 9 + 1) ** 2) + (r() - .5) * .07 * (abs(u) < .99); }), P = (i, j) => [(i / X * 2 - 1) * w, H[j * (X + 1) + i], a + (b - a) * j / Z];
    for (let j = 0; j < Z; j++) for (let i = 0; i < X; i++) { const q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], u = [0, 1, 2].map(n => q[1][n] - q[0][n]), v = [0, 1, 2].map(n => q[3][n] - q[0][n]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n) || 1; mesh.quad(...q, Array(4).fill(n.map(e => e / l)), r() < .5 ? c1 : c2, IRON, false); }
    k.fine(() => { for (let i = 0; i < 200; i++) { const s = .06 + r() * .1, g = new T.IcosahedronGeometry(s, 0), x = (r() * 2 - 1) * (w - .1), j = Math.min(Z - 1, r() * Z | 0), h = H[j * (X + 1) + Math.round((x / w + 1) / 2 * X)]; g.scale(1, .6 + r() * .4, .7 + r() * .6); g.rotateY(r() * 6); g.translate(x, h + s * .3, a + (b - a) * j / Z); mesh.geometry(g, r() < .5 ? c1 : r() < .5 ? '#c2c4bd' : c2, IRON, true); } });
  };
  BUILD[id](k, L, rand); return L;
}
