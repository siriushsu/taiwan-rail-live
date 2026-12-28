// 臺鐵 E100 型電力機車。上半米黃、下半橘色，米色腰帶在車頭收成 V；兩端都有駕駛室，屋頂像帽簷往前伸。
// 長寬高照公開諸元，窗、燈、百葉與分色照實車照片量。不畫鐵路公司的標誌。
import { tools, decals, DECAL, castTruck, sooty, sides, PAINT, IRON, COAL, SOOT, STEEL } from './shed-kit.mjs';
import { finish } from './dl39.mjs';
const { max, min, abs } = Math, SKIN = '#d9672f', TOP = '#ecdcb4', LINE = '#b8501f';
const L = 7.02, W = 1.42, BASE = 1.4, SPLIT = 2.42, EAVE = 3.26, CROWN = 3.62, CAB = 5.05, BAND = [2.27, 2.4];
// 車頭由下往上：[高度, 正面的 z, 正面平的半寬, 轉角接到側面的 z]
const FACE = [[BASE, L, 1.16, L - .2], [SPLIT, L, 1.16, L - .2], [EAVE, L - .15, 1.14, L - .34]];
const zAt = y => { for (let i = 1; i < FACE.length; i++) if (y <= FACE[i][0] + 1e-6) { const [a, p] = FACE[i - 1], [b, q] = FACE[i]; return p + (q - p) * (y - a) / (b - a); } return FACE.at(-1)[1]; };
const zC = y => zAt(y) - .2 + (y > SPLIT ? .01 : 0), GLASS = [.64, .82, 2.86, .62], SIDE = [[6.35, .24, 2.84, .62], [5.92, .34, 2.82, .72], [5.42, .24, 2.84, .62]], VENTS = [[3.95, 1.5], [2.05, .74], [-.35, .5], [-3.9, .8]];
// 圓弧屋頂的斷面：從側牆上緣往中間
const ARC = [[W, EAVE], [1.34, 3.42], [1.14, 3.53], [.7, 3.6], [0, CROWN]];

function body(g, c, fine, low) {
  const from = g.p.length / 3, k = tools(g, low), N = low ? 10 : 20, reach = [1.55, 4.3, L + .6];
  if (fine) { details(k, low); return finish(g, c, from, k.thin, true, reach); }
  for (const s of sides) {
    const n = [s, 0, 0], end = zC(EAVE), holes = sides.flatMap(e => SIDE.map(([z, w, y, h]) => [e * z, w, y, h])).sort((a, b) => a[0] - b[0]);
    k.wall((z, y) => [s * W, y, z], n, -zC(BASE), zC(BASE), BASE, SPLIT, [], SKIN); k.wall((z, y) => [s * W, y, z], n, -end, end, SPLIT, EAVE, holes, TOP); for (const [z, w, y, h] of holes) k.pane([s * W, y, z], [0, 0, 1], n, w, h, .08, TOP);
    for (const e of sides) k.flat([[s * W, SPLIT, e * end], [s * W, SPLIT, e * zC(SPLIT + .01)], [s * W, EAVE, e * end]], n, TOP);
    k.ribbon((z, y) => [s * (W + .007), y, z], n, [[-zC(2.3), ...BAND], [zC(2.3), ...BAND]], TOP); k.seam([s * W, SPLIT, -zC(2.3)], [s * W, SPLIT, zC(2.3)], n, .022, LINE);
    for (const e of sides) k.decal([s * (W + .006), 1.72, e * 6.32], [0, 0, -s], n, .5, .2, DECAL.side, PAINT);
    for (let i = 1; i < ARC.length; i++) { const [x0, y0] = ARC[i - 1], [x1, y1] = ARC[i], q = k.unit([s * (y1 - y0), x0 - x1, 0]), M = 14, end = L + .1; for (let j = 0; j < M; j++) { const a = -end + 2 * end * j / M, b = -end + 2 * end * (j + 1) / M, cab = abs((a + b) / 2) > CAB - .4; k.put([[s * x0, y0, a], [s * x0, y0, b], [s * x1, y1, b], [s * x1, y1, a]], q, cab ? TOP : i === 1 ? TOP : '#8c8e88'); } }
    // 兩側百葉窗：深色底，一片片橫條
    if (!low) for (const [z, w] of VENTS) { const y0 = 2.18, y1 = 3.1; k.box(s * (W + .002), (y0 + y1) / 2, z, .02, y1 - y0, w, '#5a4a38', IRON); for (let i = 0; i < 13; i++) { const y = y0 + (i + .5) * (y1 - y0) / 13; k.box(s * (W + .016), y, z, .03, .042, w - .03, y < SPLIT ? '#b0602f' : '#cdbb91', PAINT); } }
  }
  for (const e of sides) front(k, e, N, low);
  // 底架與兩側的機器箱
  k.box(0, BASE - .15, 0, 2 * W - .06, .3, 2 * L - .3, COAL, IRON, .012); k.box(0, BASE - .5, 0, 1.7, .4, 2 * L - .8, SOOT, IRON); for (const s of sides) for (const [z, l] of [[-1.05, 1.7], [.95, 1.9]]) k.box(s * 1.06, .82, z, .56, .66, l, '#262b2e', IRON, .04); k.box(0, .7, 0, 1.3, .5, 3.5, SOOT, IRON);
  roof(k, low); finish(g, c, from, k.thin, false, reach);
}

function front(k, e, N, low) {
  const u = [e, 0, 0], [gx, gw, gy, gh] = GLASS, tilt = k.unit([0, FACE[1][1] - FACE[2][1], e * (EAVE - SPLIT)]), up = [0, tilt[2] * e, -tilt[1] * e];
  k.wall((x, y) => [x, y, e * L], [0, 0, e], -1.16, 1.16, BASE, SPLIT, [], SKIN); k.wall((x, y) => [x, y, e * zAt(y)], tilt, -1.14, 1.14, SPLIT, EAVE, sides.map(s => [s * gx, gw, gy, gh * up[1]]), TOP);
  for (const s of sides) { for (let i = 1; i < FACE.length; i++) { const [y0, p0, a0] = FACE[i - 1], [y1, p1, a1] = FACE[i], M = 4, P = (y, p, a, t) => { const q = t * Math.PI / 2; return [s * (a + (W - a) * Math.sin(q)), y, e * (p - (p - zC(y)) * (1 - Math.cos(q)))]; }; for (let j = 0; j < M; j++) { const q = (j + .5) / M * Math.PI / 2; k.put([P(y1, p1, a1, j / M), P(y1, p1, a1, (j + 1) / M), P(y0, p0, a0, (j + 1) / M), P(y0, p0, a0, j / M)], [s * Math.sin(q), 0, e * Math.cos(q)], i === 1 ? SKIN : TOP); } }
    k.flat([[s * 1.14, SPLIT, e * L], [s * 1.16, SPLIT, e * L], [s * 1.14, EAVE, e * zAt(EAVE)]], tilt, TOP); // 上半部的牆比轉角窄 2 公分，補到齊
    k.pane([s * gx, gy, e * zAt(gy)], u, tilt, gw, gh, .13, TOP, { gum: '#1c2022', wide: .035, up });
    // V 字腰帶：側面的帶子繞過角落，往中間往下收
    const lo = t => BAND[0] - .74 * t ** 1.35, hi = t => BAND[1] - .86 * t ** 1.8 + .1 * t, M = 16; k.ribbon((x, y) => [x, y, e * (L + .007)], [0, 0, e], Array.from({ length: M + 1 }, (_, i) => { const t = i / M; return [s * 1.16 * (1 - t), max(BASE + .03, lo(t)), max(BASE + .05, hi(t))]; }), TOP);
    for (let j = 0; j < 4; j++) { const P = (t, y) => { const q = t * Math.PI / 2; return [s * (1.16 + (W - 1.16) * Math.sin(q) + .006 * Math.sin(q)), y, e * (L - .2 * (1 - Math.cos(q)) + .006 * Math.cos(q))]; }, q = (j + .5) / 4 * Math.PI / 2; k.put([P(j / 4, BAND[1]), P((j + 1) / 4, BAND[1]), P((j + 1) / 4, BAND[0]), P(j / 4, BAND[0])], [s * Math.sin(q), 0, e * Math.cos(q)], TOP); }
    // 尾燈、扶手與屋頂上的喇叭
    k.light(s * 1.0, 1.7, e * L, e, .085, { rim: SKIN, glass: '#5e1512', deep: .05 }); k.tube([[s * .88, 1.98, e * L], [s * .88, 1.98, e * (L + .07)], [s * 1.12, 1.98, e * (L + .07)], [s * 1.12, 1.98, e * L]], .012, SKIN, PAINT, 5, .02);
    k.lathe([s * .37, 3.42, e * (L - .16)], [0, 0, e], [[.03, 0], [.045, .1], [.085, .19], [.07, .185], [.02, .1]], low ? 8 : 14, TOP, PAINT);
  }
  k.seam([-1.16, SPLIT, e * L], [1.16, SPLIT, e * L], [0, 0, e], .022, LINE); k.decal([-e * .02, 2.26, e * (L + .009)], u, [0, 0, e], .5, .13, DECAL.side, PAINT);
  // 帽簷：屋頂伸出車頭，底下補一片
  for (const s of sides) for (let i = 1; i < ARC.length; i++) { const [x0, y0] = ARC[i - 1], [x1, y1] = ARC[i], z = e * (L + .1), b = e * zC(EAVE); k.put([[s * x0, y0, z], [s * x1, y1, z], [s * x1, y1 - .05, z], [s * x0, y0 - .05, z]], [0, 0, e], TOP); k.put([[s * x0, y0 - .05, z], [s * x1, y1 - .05, z], [s * x1, y1 - .05, b], [s * x0, y0 - .05, b]], [0, -1, 0], '#b9a884'); k.put([[s * x0, EAVE, e * zAt(EAVE)], [s * x0, y0, e * zAt(EAVE)], [s * x1, y1, e * zAt(EAVE)], [s * x1, EAVE, e * zAt(EAVE)]], [0, 0, e], TOP); }
  // 頭燈箱突出在兩扇前窗中間上方
  k.box(0, 3.4, e * (L - .02), .5, .3, .26, TOP, PAINT, .04); k.box(0, 3.4, e * (L + .115), .42, .21, .02, SOOT, IRON, .01); for (const s of sides) k.light(s * .095, 3.4, e * (L + .1), e, .072, { lit: e > 0, rim: '#8d9498', deep: .03 });
  // 三個電氣連接座與一條跨接線
  for (const [x, y] of [[-.42, 1.98], [0, 2.02], [.42, 2.2]]) { k.box(e * x, y, e * (L + .06), .16, .2, .13, SKIN, PAINT, .025); k.box(e * x, y + .1, e * (L + .09), .19, .035, .17, SKIN, PAINT, .01); }
  k.tube([[0, 1.92, e * (L + .09)], [e * .02, 1.66, e * (L + .16)], [e * .2, 1.52, e * (L + .16)], [e * .38, 1.7, e * (L + .15)], [e * .42, 2.1, e * (L + .1)]], .02, SOOT, IRON, low ? 5 : 8, .12);
  // 端樑：黃黑斜紋板、連結器、軟管、排障器
  const z = e * (L + .02); k.box(0, 1.1, z - e * .05, 2.7, .6, .1, COAL, IRON, .01); k.decal([0, 1.1, z + e * .004], u, [0, 0, e], 2.68, .58, DECAL.hazard, IRON); k.coupler(z - e * .04, e, .88); for (const s of sides) { k.hose(s * .5, z, e); k.hose(s * .72, z - e * .02, e); const P = [[0, .62, z + e * .2], [s * 1.2, .66, z - e * .02], [s * 1.24, .17, z + e * .04], [0, .15, z + e * .32]]; k.flat(P, [0, .2, e], '#33393c', IRON); k.flat(P.map(([x, y, q]) => [x, y, q - e * .03]), [0, 0, -e], SOOT, IRON); }
}

// 車頂：菱形集電弓在一端，後面是主斷路器、礙子和電阻箱
function roof(k, low) {
  const y = CROWN, iron = '#3b4246', post = (x, z, h = .24) => k.lathe([x, y - .02, z], [0, 1, 0], low ? [[.05, 0], [.05, h]] : Array.from({ length: 9 }, (_, i) => [i % 2 ? .068 : .038, i * h / 8]), low ? 6 : 10, '#7a3f33', PAINT);
  const z = 3.7, b = y + .24, h = .82; for (const s of sides) for (const d of sides) { post(s * .55, z + d * .5); k.box(s * .55, b, z, .05, .05, 1.1, iron, IRON); k.box(0, b, z + d * .5, 1.15, .05, .05, iron, IRON);
    const foot = [s * .45, b + .04, z + d * .25], knee = [s * .62, b + h * .48, z + d * .98], head = [s * .34, b + h, z + d * .16]; k.tube([foot, knee], .026, iron, IRON, low ? 5 : 7); k.tube([knee, head], .02, iron, IRON, low ? 5 : 7); k.tube([[-.62, b + h * .48, z + d * .98], [.62, b + h * .48, z + d * .98]], .018, iron, IRON, 6); if (s > 0) for (const q of sides) k.tube([[q * .62, b + h * .48, z + d * .98], [-q * .34, b + h, z + d * .16]], .01, iron, IRON, 4);
    k.tube([[-.8, b + h - .1, z + d * .16], [-.62, b + h + .04, z + d * .16], [.62, b + h + .04, z + d * .16], [.8, b + h - .1, z + d * .16]], .022, '#4a3f36', IRON, low ? 5 : 8, .08); }
  k.box(0, y + .1, 1.55, .8, .3, .7, '#8c8e88', PAINT, .04); for (const [x, p] of [[-.5, 2.35], [.5, 2.35], [-.45, .75], [.45, .75], [0, .2], [-.4, -.4], [.4, -1.0], [-.1, -1.6]]) post(x, p, .34); k.tube([[-.5, y + .34, 2.35], [-.45, y + .36, .75], [-.4, y + .34, -.4], [-.1, y + .34, -1.6]], .018, '#b7714c', IRON, 6, .05); k.tube([[.5, y + .34, 2.35], [.45, y + .36, .75], [.4, y + .34, -1.0]], .018, '#b7714c', IRON, 6, .05);
  k.box(0, y + .06, -2.9, 1.7, .2, 2.0, '#8c8e88', PAINT, .04); for (const s of sides) k.decal([s * .42, y + .164, -2.9], [1, 0, 0], [0, 1, 0], .7, 1.7, DECAL.mesh, IRON); k.box(.35, y + .1, 5.0, .7, .24, .55, '#8d857a', PAINT, .03);
}

function details(k, low) {
  for (const s of sides) for (const e of sides) {
    const n = [s, 0, 0], [dz, dw] = [SIDE[1][0], .6]; for (const d of sides) k.seam([s * W, BASE + .05, e * dz + d * dw / 2], [s * W, EAVE - .04, e * dz + d * dw / 2], n, .013, '#8a5a32'); k.seam([s * W, EAVE - .04, e * dz - dw / 2], [s * W, EAVE - .04, e * dz + dw / 2], n, .011, '#8a5a32'); k.box(s * (W + .012), 2.3, e * dz - dw / 2 + .08, .024, .12, .05, STEEL, 1);
    for (const d of sides) k.grab([s * W, BASE + .12, e * dz + d * (dw / 2 + .09)], [s * W, 2.9, e * dz + d * (dw / 2 + .09)], n, .06, .016); for (let i = 0; i < 3; i++) k.box(s * (W - .1), .44 + i * .28, e * dz, .24, .035, .5, '#33393c', IRON); for (const d of sides) k.box(s * (W - .09), .78, e * dz + d * .26, .2, .76, .025, COAL, IRON);
    const [gx, gw, gy, gh] = GLASS, z = y => e * (zAt(y) + .03); k.tube([[s * gx + .12, gy + gh / 2 + .03, z(3.1)], [s * gx + .1, gy + gh / 2, z(3.1) + e * .03], [s * gx - .2, gy - .12, z(gy)]], .01, SOOT, IRON, 4);
  }
  if (!low) for (const s of sides) for (const z of [-4.5, -2.6, 1.2, 2.75]) k.seam([s * W, BASE + .05, z], [s * W, EAVE - .03, z], [s, 0, 0], .008, '#b58a56');
}

const t = { z: 3.95, ax: [1.4, -1.4], R: .533 };
const spec = { lengthM: 15.12, bodyLengthM: 2 * L, width: 2.995, roof: CROWN, height: 4.0, skin: SKIN, band: TOP, accent: TOP, lid: '#8c8e88', nose: 0, belts: [], pantograph: false, build: body, no: 'E101', mask: decals({ skin: SKIN }),
  hood: { z: CAB + (L - .2 - CAB) / 2, w: 2 * W - .05, d: L - .2 - CAB, lo: BASE, hi: EAVE, floor: BASE + .24, twin: true, side: [...SIDE[1]], sides: SIDE, ends: sides.map(s => [s * GLASS[0], GLASS[1], GLASS[2], GLASS[3]]), rear: [], y: GLASS[2], h: GLASS[3] },
  gear: { z: [t.z, -t.z], R: t.R, axle: t.ax[0] * 2, rail: 1.067, three: false, make: castTruck(t.ax, t.R, 1.067 / 2), tone: sooty }, tag: { x: W + .012, y: 1.86, z: 0, wide: 2.6 }, cast: [[0, 2 * L, 2 * W, .5, CROWN]], splash: (mid, length) => [mid - L, mid + L, length, CROWN, CROWN] };
export const e100 = p => p.i ? {} : spec;
