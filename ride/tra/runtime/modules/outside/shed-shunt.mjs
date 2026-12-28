// 臺鐵的調車機車：駕駛室在一端、佔滿車寬，後面一整條比較窄的引擎蓋，兩側走道有扶手。
// 長、寬、高照公開諸元，門窗、腰帶與散熱網的位置照實車照片量。不畫鐵路公司的標誌。
import { tools, thick, decals, DECAL, castTruck, sooty, sides, PAINT, IRON, COAL, SOOT, STEEL, RAIL, ORANGE, CREAM, ROOF } from './shed-kit.mjs';
import { finish } from './dl39.mjs';
const { min, max, hypot } = Math, ease = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };

// z 往駕駛室那端。窗是 [中心, 寬, 中心高, 高]；drop 是腰帶從窗下降到走道邊的那一段
const SPEC = {
  s200: { no: 'S210', length: 12.16, width: 2.787, height: 3.665, L: 5.7, W: 1.39, deck: 1.5, skin: ORANGE, seam: '#8e3514', lid: ROOF,
    cab: { a: 3.2, b: 5.62, eave: 3.2, line: [[1.39, 3.2], [1.3, 3.4], [1.05, 3.55], [.6, 3.64], [0, 3.665]] }, hood: { X: 1.02, b: -5.5, y1: 3.42, r: [.22, .16] }, band: [2.25, 2.37], drop: [-2.06, -2.98],
    front: [[-.88, .6, 2.93, .68], [0, .54, 2.96, .76], [.88, .6, 2.93, .68]], side: [[3.86, .84, 2.8, .62], [4.86, .42, 2.8, .72]], door: [4.86, .66], rear: [[-1.2, .24, 2.9, .56], [1.2, .24, 2.9, .56]],
    grille: [-3.98, .98], vents: [2.35, 1.55, .85], raised: [-1.6, 2.9], truck: { z: 3.3, ax: [1.5, 0, -1.5], R: .457 }, foot: 1.72, plate: 2.46 },
  // S400：斜角車頂，窗下左右各一組燈與號碼燈箱，尾端是整片百葉
  s400: { no: 'S405', length: 12.08, width: 2.97, height: 3.7, L: 5.66, W: 1.42, deck: 1.42, skin: '#2450b0', seam: '#142e6c', lid: '#2450b0',
    cab: { a: 3.3, b: 5.58, eave: 3.06, line: [[1.42, 3.06], [.86, 3.6], [0, 3.7]] }, hood: { X: 1.04, b: -5.46, y1: 3.36, r: [.24, .14] }, band: [2.13, 2.27], drop: [-2.3, -3.2],
    front: [[-.93, .74, 2.68, .72], [0, .44, 2.8, .64], [.93, .74, 2.68, .72]], side: [[3.95, .42, 2.62, .74], [4.86, .8, 2.66, .66]], door: [3.95, .66], rear: [[-1.23, .24, 2.7, .56], [1.23, .24, 2.7, .56]],
    grille: [-4.0, 1.0], vents: [2.3, 1.4], raised: [-1.0, 2.2], truck: { z: 3.35, ax: [1.2, -1.2], R: .457 }, foot: 1.66, boards: true },
};

function body(S) {
  const { L, W, deck, cab: K, hood: H, band, drop, skin, lid } = S, reach = [1.55, 4.0, L + .6], foot = S.foot, line = K.line, rim = thick(line, .025), over = .1;
  const lo = z => band[0] - (band[0] - deck - .01) * ease((drop[0] - z) / (drop[0] - drop[1])), wing = t => [band[0] - (band[0] - foot) * t ** 1.8, band[1] - (band[1] - foot - .1) * t ** 2.6];
  return (g, c, fine, low) => {
    const from = g.p.length / 3, k = tools(g, low), N = low ? 10 : 20, o = { X: H.X, a: K.a, b: H.b, y0: deck, y1: H.y1, r: H.r, corner: .1 };
    if (fine) { details(k, S, low, lo); return finish(g, c, from, k.thin, true, reach); }
    k.hull({ ...o, layers: [[9, skin]], roof: lid }); k.around(o, z => [lo(z), lo(z) + band[1] - band[0]], CREAM);
    // 駕駛室：側牆、前後牆、圓弧屋頂
    for (const s of sides) {
      k.wall((z, y) => [s * W, y, z], [s, 0, 0], K.a, K.b, deck, K.eave, S.side, skin); for (const [z, w, y, h] of S.side) k.pane([s * W, y, z], [0, 0, 1], [s, 0, 0], w, h, .05, skin);
      k.ribbon((z, y) => [s * (W + .007), y, z], [s, 0, 0], [[K.a, ...band], [K.b, ...band]], CREAM); k.decal([s * (W + .006), (deck + band[0]) / 2, S.side[0][0]], [0, 0, -s], [s, 0, 0], .74, .3, DECAL.side, PAINT);
      k.put([[s * (H.X + .01), band[0], K.a - .007], [s * W, band[0], K.a - .007], [s * W, band[1], K.a - .007], [s * (H.X + .01), band[1], K.a - .007]], [0, 0, -1], CREAM);
      k.eave(s, line, rim, K.a - over, K.b + over, lid);
      const M = 14, pts = Array.from({ length: M + 1 }, (_, i) => [s * W * (1 - i / M), ...wing(i / M)]); k.ribbon((x, y) => [x, y, K.b + .007], [0, 0, 1], pts, CREAM);
      for (let i = 1; i < line.length; i++) { const [x0, y0] = line[i - 1], [x1, y1] = line[i], l = hypot(x1 - x0, y1 - y0), n = [s * (y1 - y0) / l, (x0 - x1) / l, 0], P = z => [rim[i - 1], rim[i]].map(([x, y]) => [s * x, y, z]), a = K.a - over, b = K.b + over; for (let j = 0; j < 3; j++) { const p = P(a + (b - a) * j / 3), q = P(a + (b - a) * (j + 1) / 3); k.put([p[0], q[0], q[1], p[1]], n, lid); } for (const [z, e] of [[a, -1], [b, 1]]) { const [p, q] = P(z); k.put([p, q, [q[0], q[1] - .05, z], [p[0], p[1] - .05, z]], [0, 0, e], lid); } }
    }
    for (const [z, e, holes] of [[K.b, 1, S.front], [K.a, -1, S.rear]]) {
      k.wall((x, y) => [x, y, z], [0, 0, e], -W, W, deck, K.eave, holes.map(([x, w, y, h]) => [x, w, min(y, K.eave - h / 2 - .02), h]), skin); for (const [x, w, y, h] of holes) k.pane([x, min(y, K.eave - h / 2 - .02), z], [e, 0, 0], [0, 0, e], w, h, .1, skin);
      for (let i = 1; i < line.length; i++) { const [x0, y0] = line[i - 1], [x1, y1] = line[i]; k.put([[-x0, y0, z], [x0, y0, z], [x1, y1, z], [-x1, y1, z]], [0, 0, e], skin); }
    }
    if (S.plate) k.decal([0, S.plate, K.b + .008], [1, 0, 0], [0, 0, 1], .5, .16, DECAL.board);
    else for (const s of sides) { k.box(s * .94, 2.13, K.b + .05, .88, .32, .12, skin, PAINT, .03); k.box(s * .8, 2.13, K.b + .115, .5, .25, .02, SOOT, IRON, .01); k.decal([s * .8, 2.13, K.b + .128], [1, 0, 0], [0, 0, 1], .46, .2, DECAL.board); k.marker(s * 1.2, 2.13, K.b + .1, 1, .075, '#3a3f42'); }
    // 前面：正中央上緣兩顆頭燈，兩旁各一顆標誌燈
    for (const s of sides) { k.light(s * .115, K.line.at(-1)[1] - .22, K.b, 1, .085, { lit: true, rim: '#d2d5d0', deep: .06 }); if (S.plate) k.marker(s * .8, K.eave + .1, K.b, 1, .06, '#7a1a16'); k.light(s * .115, H.y1 - .3, H.b, -1, .085, { rim: '#d2d5d0', deep: .06 }); k.marker(s * .72, H.y1 - .3, H.b, -1, .06, '#7a1a16'); }
    // 台框、兩端的黃黑斜紋板、排障板與連結器
    k.box(0, deck - .14, 0, 2.7, .28, 2 * L, COAL, IRON, .012); k.box(0, deck + .004, 0, 2.66, .012, 2 * L - .06, '#2e3437', IRON); k.box(0, deck - .4, 0, 1.7, .4, 2 * L - .3, SOOT, IRON);
    for (const e of sides) { const z = e * (L + .02), top = deck - .02, bot = .42; k.box(0, (top + bot) / 2, z, 2.72, top - bot, .1, COAL, IRON, .01); for (const s of sides) k.box(s * 1.35, (top + bot) / 2 + .1, z - e * .5, .03, top - bot - .22, .92, COAL, IRON); k.decal([0, (top + bot) / 2, z + e * .052], [e, 0, 0], [0, 0, e], 2.7, top - bot - .02, DECAL.hazard, IRON); k.box(0, .3, z, 2.5, .26, .06, SOOT, IRON); for (const s of sides) k.decal([s * 1.372, (top + bot) / 2 + .1, z - e * .5], [0, 0, -s], [s, 0, 0], .9, top - bot - .24, DECAL.hazard, IRON); k.coupler(z + e * .04, e, .88); for (const s of sides) { k.hose(s * .5, z + e * .04, e);
      const q = e * (L - .34); for (const d of sides) k.box(s * 1.25, deck / 2 + .1, q + d * .28, .26, deck - .5, .03, COAL, IRON); for (let i = 0; i < 3; i++) k.box(s * 1.25, .36 + i * (deck - .5) / 3, q, .26, .035, .55, '#33393c', IRON); } }
    k.box(0, deck - .72, 0, 2.3, .6, 2.1, '#1f2426', IRON, .12); for (const s of sides) k.lathe([s * 1.16, deck - .32, -1.1], [0, 0, 1], [[0, 0], [.09, .03], [.13, .1], [.13, 2.1], [.09, 2.17], [0, 2.2]], N, '#262c2f', IRON);
    // 車頂：引擎蓋上墊高的一段、風扇、排氣管；駕駛室頂的冷氣與喇叭
    const [rz, rl] = S.raised; k.box(0, H.y1 + .05, rz, 1.1, .12, rl, lid, PAINT, .03); for (const z of [rz - rl * .28, rz + rl * .2]) k.decal([0, H.y1 + .112, z], [1, 0, 0], [0, 1, 0], .86, .86, DECAL.fan, IRON);
    k.box(0, H.y1 + .1, rz + rl / 2 + .7, .3, .2, .5, '#3b3532', IRON, .02); const top = line.at(-1)[1]; if (S.plate) k.box(-.2, top + .14, K.a + 1.1, 1.0, .26, .9, lid, PAINT, .04); for (const [d, l] of [[.62, .42], [.78, .34]]) k.lathe([d, top + .1, K.a + .7], [0, 0, 1], [[.02, 0], [.03, l * .5], [.055, l * .8], [.095, l], [.08, l - .005], [.03, l * .6]], low ? 8 : 14, STEEL, IRON);
    // 尾端兩側的直條散熱網
    const [z, w] = S.grille, y0 = deck + .1, y1 = H.y1 - .3; for (const s of sides) { const x = s * (H.X + .012); k.box(x, (y0 + y1) / 2, z, .03, y1 - y0, w, '#33201a', IRON); for (let i = 0; i <= 13; i++) S.plate ? k.box(x + s * .018, (y0 + y1) / 2, z + (i / 13 - .5) * w, .02, y1 - y0, .03, skin, PAINT) : k.box(x + s * .018, y0 + (y1 - y0) * (i + .5) / 14, z, .02, .035, w - .04, '#23282b', IRON); }
    finish(g, c, from, k.thin, false, reach);
  };
}

// 近看才畫：門縫、百葉、扶手、雨刷
function details(k, S, low, lo) {
  const { L, W, deck, cab: K, hood: H, band, skin, seam } = S, roof = H.y1 - H.r[1] - .06, tone = (z, y) => y > lo(z) && y < lo(z) + band[1] - band[0] ? CREAM : skin;
  for (const s of sides) {
    const n = [s, 0, 0], x = s * H.X, [dz, dw] = S.door;
    for (const d of sides) k.seam([s * W, deck + .05, dz + d * dw / 2], [s * W, K.eave - .05, dz + d * dw / 2], n, .012, seam); k.seam([s * W, K.eave - .05, dz - dw / 2], [s * W, K.eave - .05, dz + dw / 2], n, .01, seam); k.box(s * (W + .012), 2.42, dz - dw / 2 + .09, .024, .12, .05, STEEL, 1);
    for (const d of sides) k.tube([[s * (W + .06), deck - .5, dz + d * (dw / 2 + .12)], [s * (W + .06), deck + 1.6, dz + d * (dw / 2 + .12)], [s * W, deck + 1.66, dz + d * (dw / 2 + .12)]], .018, RAIL, IRON, low ? 5 : 7, .05);
    // 走道外側的白扶手與立柱
    const y = deck + .92, z0 = K.a - .05, z1 = -L + .06; k.tube([[s * 1.31, y, z0], [s * 1.31, y, z1], [s * (H.X - .1), y, z1]], .019, RAIL, IRON, low ? 5 : 7, .1); const m = 5; for (let i = 0; i <= m; i++) { const z = z0 - .3 + (z1 - z0 + .3) * i / m; k.tube([[s * 1.31, deck - .2, z], [s * 1.31, y, z]], .019, RAIL, IRON, low ? 5 : 7); }
    if (!low) {
      for (let i = 0, z = K.a - .5; z > S.grille[0] + S.grille[1] / 2 + .3; z -= .72, i++) { k.seam([x, deck + .06, z], [x, roof, z], n, .01, seam); for (const h of [deck + .35, roof - .3]) k.box(x + s * .008, h, z - .05, .016, .07, .05, skin, PAINT); } k.seam([x, roof, K.a - .2], [x, roof, H.b + .15], n, .01, seam);
      for (const z of S.vents) k.louvers([x, roof - .34, z], [0, 0, 1], n, .5, .5, 9, y => tone(z, y));
      for (let i = 0; i < 4; i++) k.tube([[x, deck + .4 + i * .42, H.b + .3], [x + s * .07, deck + .4 + i * .42, H.b + .3], [x + s * .07, deck + .4 + i * .42, H.b + .62], [x, deck + .4 + i * .42, H.b + .62]], .012, skin, PAINT, 5, .02);
      for (const h of [deck - .36, deck - .44]) k.tube([[s * 1.33, h, L - .9], [s * 1.33, h, -L + .9]], .02, '#30363a', IRON, 6);
    }
  }
  for (const [cx, w, y, h] of S.front) k.tube([[cx, min(y, K.eave - h / 2 - .02) + h / 2 + .02, K.b + .03], [cx, min(y, K.eave - h / 2 - .02) + h / 2, K.b + .06], [cx - .13, y - h * .28, K.b + .04]], .008, SOOT, IRON, 4);
}

const make = id => { const S = SPEC[id], { cab: K, hood: H, truck: t } = S, d = K.b - K.a, z = (K.a + K.b) / 2, main = S.front[1];
  const spec = { lengthM: S.length, bodyLengthM: 2 * S.L, width: S.width, roof: S.height, height: S.height, skin: S.skin, band: CREAM, accent: CREAM, lid: S.lid, nose: 0, belts: [], pantograph: false, build: body(S), no: S.no, mask: decals({ skin: S.skin }),
    hood: { z, w: 2 * S.W, d, lo: S.deck, hi: K.eave, side: [...S.side[0]], sides: S.side, ends: S.front, rear: S.rear, y: main[2], h: main[3] },
    gear: { z: [t.z, -t.z], R: t.R, axle: t.ax[0] - t.ax.at(-1), rail: 1.067, three: t.ax.length > 2, make: castTruck(t.ax, t.R, 1.067 / 2), tone: sooty }, tag: { x: H.X + .02, y: 2.8, z: -.6, wide: 2.2 },
    cast: [[z, d, 2 * S.W, .5, S.height], [(H.b + K.a) / 2, K.a - H.b, H.X * 2, .5, H.y1], [0, 2 * S.L, 2.7, .5, S.deck]], splash: (mid, length) => [mid - K.b, mid - K.a, length, H.y1, S.height] };
  return p => p.i ? {} : spec; };
export const shunters = Object.fromEntries(Object.keys(SPEC).map(id => [id, make(id)]));
