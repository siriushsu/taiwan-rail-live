// 車外的台鐵貨車：石斗車、水泥斗車、穀斗車、篷車、平車、篷守車。照實車尺寸的簡單幾何，沒有座椅、旅客與車窗燈。
// 座標跟車身一樣：原點在車身中央的軌面，x 左右、y 向上、z 往車頭。單位公尺。一種車一份幾何，同款的節共用。
import { CANE, createCane } from './cane.mjs';
const { PI, cos, sin } = Math;
const DARK = '#2b3034', FRAME = '#3a4045', IRON = '#4a5055', STEEL = '#9aa0a3', RUST = '#7c5240';
const GREY = '#a9aba6', PALE = '#d9dbd5', CREAM = '#e8e6dc', ROCK = '#9da39b', ROCK2 = '#7f877f';
const WOOD = '#8a6a4c', CONCRETE = '#b8b6ae', YELLOW = '#f2b21f', RED = '#c6332a', GLASS = '#31485a';
export const LENGTH = { bh35: 13.4, ch35: 13.4, n35: 13.4, c35: 13.4, f35: 13.4, ck3: 7.85 };
const DECK = 1.12;

// 把一堆盒子、柱體、斷面併成一份頂點色幾何
function pen(T) {
  const P = [], N = [], C = [], color = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), at = new T.Vector3();
  const add = (g, hex) => {
    const flat = g.index ? g.toNonIndexed() : g, p = flat.attributes.position, n = flat.attributes.normal;
    color.set(hex);
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(color.r, color.g, color.b); }
    if (flat !== g) flat.dispose(); g.dispose();
  };
  const move = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(m.compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
  const k = {
    box: (x, y, z, w, h, d, hex, rx, ry, rz) => add(move(new T.BoxGeometry(w, h, d), x, y, z, rx, ry, rz), hex),
    // axis：圓柱的軸向
    cyl: (x, y, z, r, len, axis, hex, seg = 16) => add(move(new T.CylinderGeometry(r, r, len, seg), x, y, z, axis === 'z' ? PI / 2 : 0, 0, axis === 'x' ? PI / 2 : 0), hex),
    // 兩點之間的細桿
    rod: (a, b, r, hex) => { const va = new T.Vector3(...a), vb = new T.Vector3(...b), d = vb.clone().sub(va), g = new T.CylinderGeometry(r, r, d.length(), 6); g.applyQuaternion(q.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2); add(g, hex); },
    // 側面輪廓 [[z, y]…]（凸多邊形）沿 x 擠出寬 w
    side: (pts, w, hex, x = 0) => { const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(-z, y))), g = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.rotateY(PI / 2); g.translate(x - w / 2, 0, 0); add(g, hex); },
    // 斷面輪廓 [[x, y]…]（凸多邊形）沿 z 由 a 擠到 b
    end: (pts, a, b, hex) => { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), { depth: b - a, bevelEnabled: false }); g.translate(0, 0, a); add(g, hex); },
    geometry: () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeBoundingSphere(); return g; },
  };
  return k;
}
const sides = [1, -1];
const arch = (w, y, rise, n = 10) => [[-w, y - .08], [w, y - .08], ...Array.from({ length: n + 1 }, (_, i) => [w * cos(PI * i / n), y + rise * sin(PI * i / n)])];

// 底架、轉向架（或兩軸）、車輪與連結器
function under(k, L, two) {
  k.box(0, DECK - .09, 0, 2.5, .16, L - .1, FRAME);
  for (const s of sides) { k.box(s * 1.24, DECK - .12, 0, .1, .26, L - .05, DARK); k.box(0, DECK - .15, s * (L / 2 - .08), 2.55, .3, .14, DARK); }
  const axles = two ? [L / 2 - 1.6, -(L / 2 - 1.6)] : sides.flatMap(e => [e * (L / 2 - 2.1) - .8, e * (L / 2 - 2.1) + .8]);
  for (const z of axles) {
    k.cyl(0, .43, z, .08, 1.35, 'x', IRON, 8);
    for (const s of sides) { k.cyl(s * .57, .43, z, .43, .11, 'x', IRON, 20); k.cyl(s * .64, .43, z, .3, .05, 'x', STEEL, 16); k.box(s * .86, .46, z, .14, .24, .36, DARK); }
  }
  if (two) for (const z of axles) for (const s of sides) { k.box(s * .9, .72, z, .08, .2, 1.3, RUST); k.box(s * .9, .88, z, .1, .2, .3, DARK); }
  else for (const e of sides) { const c = e * (L / 2 - 2.1); k.box(0, .72, c, 1.9, .24, .5, FRAME); for (const s of sides) { k.side([[c - 1.1, .42], [c - .5, .76], [c + .5, .76], [c + 1.1, .42], [c + .5, .34], [c - .5, .34]], .12, DARK, s * .98); for (const d of [-.16, .16]) k.cyl(s * 1.05, .53, c + d, .11, .3, 'y', RUST, 8); } }
  k.cyl(.35, .66, .6, .2, 1.5, 'z', FRAME, 12);
  for (const e of sides) { k.box(0, .88, e * (L / 2 + .14), .26, .24, .4, DARK); k.box(0, .88, e * (L / 2 + .34), .34, .28, .14, IRON); }
}
const brake = (k, x, y, z) => { k.rod([x, DECK - .1, z], [x, y, z], .025, STEEL); for (let i = 0; i < 12; i++) { const a = PI * i / 6, b = a + PI / 6; k.rod([x + .24 * cos(a), y, z + .24 * sin(a)], [x + .24 * cos(b), y, z + .24 * sin(b)], .025, RED); } };
const ladder = (k, x, z, y0, y1) => { for (const s of sides) k.rod([x + s * .2, y0, z], [x + s * .2, y1, z], .022, STEEL); for (let y = y0 + .2; y < y1; y += .28) k.rod([x - .2, y, z], [x + .2, y, z], .016, STEEL); };

const BUILD = {
  // 石斗車：黑色鋼斗、下緣一整排卸料門、斗裡堆石料
  bh35(k, L) {
    under(k, L); const a = L / 2 - .75;
    for (const s of sides) {
      k.box(s * 1.32, 2.33, 0, .08, 1.25, 2 * a, DARK); k.box(s * 1.36, 2.98, 0, .16, .12, 2 * a + .1, FRAME);
      k.box(s * 1.38, 1.46, 0, .07, .62, 2 * a - .1, FRAME, 0, 0, s * .2); k.box(s * 1.4, 1.74, 0, .08, .08, 2 * a, STEEL);
      for (let i = 0; i < 9; i++) { const z = -a + .08 + (2 * a - .16) * i / 8; k.box(s * 1.39, 2.34, z, .08, 1.2, .12, FRAME); k.box(s * 1.45, 1.45, z, .05, .62, .08, DARK, 0, 0, s * .2); }
    }
    for (const e of sides) { k.box(0, 2.33, e * a, 2.66, 1.25, .08, DARK); k.box(0, 2.98, e * a, 2.86, .12, .14, FRAME); for (const x of [-.8, 0, .8]) k.box(x, 2.2, e * (a + .07), .12, 1.55, .08, FRAME); k.side([[e * (a - .1), 1.72], [e * a, 1.72], [e * (a - .8), 1.05], [e * (a - .9), 1.05]], 2.4, FRAME); }
    k.box(0, 1.45, 0, 2.5, .6, 2 * a - 1.7, FRAME);
    k.end([[-1.26, 2.6], [1.26, 2.6], [1.26, 2.9], [.5, 3.3], [-.5, 3.3], [-1.26, 2.9]], -a + .1, a - .1, ROCK2);
    for (let i = 0; i < 70; i++) { const u = (i * .618) % 1 * 2 - 1, v = (i * .414) % 1 * 2 - 1, r = .15 + (i % 5) * .035; k.box(u * 1.02, 3.02 + (1 - Math.abs(u)) * .3, v * (a - .35), r * 2, r * 1.3, r * 1.8, i % 3 ? ROCK : ROCK2, i * .7, i * 1.3, i * .4); }
    ladder(k, .9, a + .14, 1.15, 3); ladder(k, -.9, -a - .14, 1.15, 3); brake(k, .6, 1.95, L / 2 - .25);
  },
  // 水泥斗車：淺灰密閉車體、車頂四個圓形裝料口、底部兩個漏斗
  ch35(k, L) {
    under(k, L); const a = L / 2 - .7;
    const ring = [[-1.36, 1.14], [1.36, 1.14], [1.36, 2.6], [1.26, 3.05], [.95, 3.4], [.5, 3.54], [-.5, 3.54], [-.95, 3.4], [-1.26, 3.05], [-1.36, 2.6]];
    k.end(ring, -a, a, GREY);
    for (let i = 0; i < 11; i++) { const z = -a + .06 + (2 * a - .12) * i / 10; k.end(ring.map(([x, y]) => [x * 1.025, y > 1.2 ? y + .035 : y]), z - .05, z + .05, GREY); }
    for (const s of sides) { k.box(s * 1.39, 1.18, 0, .08, .14, 2 * a, IRON); k.box(s * 1.41, 2.05, 0, .03, .62, 2.2, PALE); k.box(s * .72, 3.58, 0, .34, .05, 2 * a - .5, IRON); }
    for (const z of [-4.2, -1.4, 1.4, 4.2]) { k.cyl(0, 3.62, z, .46, .24, 'y', IRON, 20); k.cyl(0, 3.79, z, .52, .12, 'y', PALE, 20); k.box(0, 3.88, z, .6, .05, .08, DARK); }
    for (const e of sides) { const c = e * 2.3; k.side([[c - 1.7, 1.12], [c + 1.7, 1.12], [c + .5, .5], [c - .5, .5]], 2.1, FRAME); k.box(0, .48, c, 1.5, .14, .7, IRON); ladder(k, e * .9, e * (a + .12), 1.15, 3.75); }
    brake(k, -.7, 1.9, L / 2 - .25);
  },
  // 穀斗車：米白車身、兩端斜底、弧形車頂上長形裝料口
  n35(k, L) {
    under(k, L); const a = L / 2 - .4, low = a - 2.1;
    k.side([[-low, 1.14], [low, 1.14], [a, 2.2], [a, 3.28], [-a, 3.28], [-a, 2.2]], 2.78, CREAM);
    k.end(arch(1.43, 3.28, .26), -a - .06, a + .06, PALE);
    for (const s of sides) { k.box(s * 1.41, 3.24, 0, .06, .12, 2 * a, GREY); for (const z of [-low, -low / 2, 0, low / 2, low]) k.box(s * 1.4, 2.2, z, .04, 2.05, .09, GREY); k.box(s * .5, 3.62, 0, .28, .05, 2 * a - .2, IRON); for (const e of sides) { k.rod([s * 1.3, DECK, e * (L / 2 - .2)], [s * 1.3, 2.25, e * (a - .05)], .05, PALE); k.rod([s * 1.3, DECK + .05, e * (L / 2 - .2)], [s * 1.3, 1.5, e * (low + .5)], .035, PALE); } }
    for (const z of [-4.2, -1.4, 1.4, 4.2]) { k.box(0, 3.6, z, .56, .16, 2.1, GREY); k.box(0, 3.69, z, .1, .05, 2.1, IRON); }
    for (const e of sides) { const c = e * 1.8; k.side([[c - 1.45, 1.14], [c + 1.45, 1.14], [c + .45, .52], [c - .45, .52]], 2.2, GREY); k.box(0, .5, c, 1.5, .14, .62, IRON); ladder(k, e * .9, e * (a + .12), 1.15, 3.5); }
    brake(k, .55, 1.95, L / 2 - .2);
  },
  // 篷車：黑色車體、弧形車頂、兩側各兩扇大拉門
  c35(k, L) {
    under(k, L); const a = L / 2 - .15;
    k.box(0, 2.19, 0, 2.66, 2.2, 2 * a, DARK);
    k.end(arch(1.4, 3.3, .34), -a - .05, a + .05, IRON);
    for (let i = 0; i < 9; i++) { const z = -a + .3 + (2 * a - .6) * i / 8; k.end(arch(1.43, 3.3, .365), z - .04, z + .04, FRAME); }
    for (const s of sides) {
      for (const c of [-3.1, 3.1]) {
        k.box(s * 1.36, 2.15, c, .06, 2.05, 3.1, '#454c51');
        for (const y of [1.45, 2.15, 2.85]) k.box(s * 1.41, y, c, .05, .09, 3, STEEL);
        for (const d of [-1.52, 1.52]) k.box(s * 1.4, 2.15, c + d, .05, 2.05, .1, STEEL);
      }
      for (const y of [3.22, 1.1]) k.box(s * 1.39, y, 0, .08, .09, 2 * a - .2, STEEL);
      for (const z of [-a + .2, -1.2, 0, 1.2, a - .2]) k.box(s * 1.35, 2.19, z, .06, 2.2, .09, FRAME);
    }
    for (const e of sides) { for (const x of [-.75, 0, .75]) k.box(x, 2.19, e * (a + .03), .1, 2.15, .06, FRAME); for (const x of [-1.15, 1.15]) k.rod([x, 1.5, e * (a + .1)], [x, 2.5, e * (a + .1)], .025, STEEL); }
    brake(k, -.5, 2.2, L / 2 + .02);
  },
  // 平車：木板車面、側立柱，載鋼軌與水泥枕
  f35(k, L) {
    under(k, L);
    k.box(0, DECK + .02, 0, 2.74, .1, L - .1, WOOD);
    for (let z = -L / 2 + .6; z < L / 2 - .4; z += .55) k.box(0, DECK + .075, z, 2.7, .006, .02, '#5e4632');
    for (const s of sides) for (let i = 0; i < 7; i++) { const z = -L / 2 + .5 + (L - 1) * i / 6; k.box(s * 1.4, DECK - .08, z, .1, .2, .18, STEEL); k.box(s * 1.4, DECK + .5, z, .09, 1, .09, DARK); }
    for (const z of [-4.6, -1.5, 1.6, 4.6]) k.box(0, DECK + .14, z, 2.3, .12, .2, '#5e4632');
    for (const [row, n, y] of [[0, 7, DECK + .2], [1, 6, DECK + .45]]) for (let j = 0; j < n; j++) { const x = (j - (n - 1) / 2) * .34, z = row ? -.12 : .12; k.box(x, y + .02, z, .17, .04, L - 1.2, RUST); k.box(x, y + .11, z, .05, .15, L - 1.2, RUST); k.box(x, y + .21, z, .09, .06, L - 1.2, STEEL); }
    for (const z of [-3, 3.1]) {
      for (let j = 0; j < 6; j++) k.box(0, DECK + .82, z + (j - 2.5) * .36, 2.2, .22, .27, CONCRETE);
      for (const s of sides) k.rod([s * 1.36, DECK + .1, z], [s * 1.14, DECK + .96, z], .03, YELLOW);
      k.rod([-1.14, DECK + .96, z], [1.14, DECK + .96, z], .03, YELLOW);
    }
    brake(k, -1.05, 1.9, L / 2 - .2);
  },
  // 篷守車：兩軸，前段是車長室，尾端（-z）是開放平台、黃黑斜紋端板與尾燈
  ck3(k, L) {
    under(k, L, true); const front = L / 2 - .12, back = -L / 2 + 1.5, rear = -L / 2 + .12;
    k.box(0, 2.21, (front + back) / 2, 2.56, 2.22, front - back, DARK);
    k.end(arch(1.36, 3.36, .42), rear - .08, front + .08, IRON);
    k.box(0, DECK + .02, (back + rear) / 2, 2.56, .1, back - rear, WOOD);
    for (const s of sides) {
      for (const z of [-.9, .1, 1.1]) { k.box(s * 1.29, 2.55, z, .05, .78, .66, STEEL); k.box(s * 1.32, 2.55, z, .03, .64, .52, GLASS); }
      k.box(s * 1.32, 2.14, 2.6, .05, 2.02, 1.15, '#454c51'); for (const y of [1.4, 2.14, 2.9]) k.box(s * 1.36, y, 2.6, .03, .08, 1.08, STEEL);
      k.box(s * 1.36, 3.08, .1, .2, .06, 3, FRAME, 0, 0, -s * .4);
      k.box(s * 1.22, 2.22, rear + .08, .1, 2.2, .1, DARK); k.box(s * 1.24, 1.55, rear + .5, .06, .8, .9, DARK);
      k.rod([s * 1.32, 1.3, back - .12], [s * 1.32, 2.4, back - .12], .028, STEEL);
      for (let i = 0; i < 3; i++) k.box(s * (1.24 + .05 * i), 1 - .26 * i, back - .45, .3, .05, .6, STEEL);
      k.box(s * .98, 3.0, rear + .02, .2, .28, .14, DARK); k.cyl(s * .98, 3.0, rear - .06, .09, .04, 'z', RED);
    }
    // 端板：黑底上的黃色斜紋
    k.box(0, 1.62, rear + .02, 2.4, .9, .06, DARK);
    for (let i = -3; i <= 3; i++) k.box(i * .33, 1.62, rear - .02, .15, i * i === 9 ? .8 : 1.02, .02, YELLOW, 0, 0, -.5);
    for (let i = 0; i < 16; i++) { const a = PI * i / 8, b = a + PI / 8; k.rod([.3 * cos(a), 1.85 + .3 * sin(a), rear - .14], [.3 * cos(b), 1.85 + .3 * sin(b), rear - .14], .035, '#2f6ea8'); }
    k.box(0, 2.17, back - .03, .9, 2, .05, FRAME); k.box(0, 2.62, back - .07, .6, .7, .03, GLASS);
    k.cyl(.7, 3.95, .9, .09, .45, 'y', FRAME); k.cyl(.7, 4.2, .9, .16, .07, 'y', FRAME); for (const z of [-.9, 2.2]) k.cyl(-.45, 3.82, z, .17, .18, 'y', FRAME);
  },
};

/** 掛 count 節 coach，後面再加一節篷守車（coach 本身是篷守車就不加）。回傳 { wagons: [{ object, mid, half }], length, dispose } */
export function createFreight(T, { coach, count }) {
  if (CANE.has(coach)) return createCane(T, { coach, count });
  const types = [...Array(Math.max(1, Math.min(16, count | 0))).fill(BUILD[coach] ? coach : 'c35'), ...(coach === 'ck3' ? [] : ['ck3'])];
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .15 }), shapes = new Map();
  let length = 0;
  const wagons = types.map(type => {
    if (!shapes.has(type)) { const k = pen(T); BUILD[type](k, LENGTH[type]); shapes.set(type, k.geometry()); }
    const object = new T.Mesh(shapes.get(type), material), L = LENGTH[type], mid = length + .35 + L / 2;
    length += L + .7; object.name = '貨車 ' + type; object.matrixAutoUpdate = false; object.castShadow = object.receiveShadow = true;
    return { object, mid, half: L / 2 - 2.1 > 1 ? L / 2 - 2.1 : L / 2 - 1.6 };
  });
  return { wagons, length, dispose() { for (const g of shapes.values()) g.dispose(); material.dispose(); } };
}
