// 新幹線 0 系：圓鼻頭、白車身、深藍的窗帶與裙板。車長與車寬照公開諸元，鼻頭弧度與分色照臺南那輛 21 型的照片量。不畫公司標誌。
import { outline } from '../../fleet/c137/shape137.mjs';
import { plus, patch, twice, INK } from './shed-emu.mjs';
const { max, min, abs, PI, sin } = Math, sides = [-1, 1], SNOW = '#f2f1ec', NAVY = '#1f3f82', DEEP = '#173a80', ROOF = '#d3d6d5', N = 5.5, H = 3.9, F = .4;
// 車頭中線離鼻尖多遠（公尺），由下往上；同一高度往兩側是一條越來越陡的弧
const LINE = [[.2, 1.15], [.4, 1.0], [.7, .86], [.86, .72], [1.0, .4], [1.25, .1], [1.5, 0], [1.75, .06], [2.0, .26], [2.25, .64], [2.5, 1.32], [2.76, 2.2], [3.38, 3.18], [3.6, 3.85], [3.76, 4.6], [3.9, 5.4]];
const read = (T, y) => { for (let i = 1; i < T.length; i++) if (y <= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * max(0, (y - a) / (b - a)); } return T.at(-1)[1]; };
// 折線順一下，明暗才不會一格一格
const nose = y => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const v = 5 - abs(k); s += read(LINE, min(H, max(.2, y + k * .03))) * v; w += v; } return s / w; };
const bow = y => [nose(y) / N, 2.45 + .5 * max(0, min(1, (y - 2.4) / .8))];
const half = (c, y) => { const P = outline(c); for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [a, x] = P[i - 1], [b, u] = P[i]; return x + (u - x) * max(0, (y - a) / (b - a)); } return 0; };
// 車頭側面上的一點：高度 y、離鼻尖 d
const on = (c, s, y, d, lift = .012) => { const [k, e] = bow(y), t = max(0, (min(N, d) - k * N) / (N - k * N)) ** (1 / e); return [s * (half(c, y) * t + lift), y, c.bodyLengthM / 2 - d + (1 - t) * lift]; };
const face = (c, p, dest, { rect, path, circle }) => {
  rect(0, 0, 458, 528, 0, SNOW); const X = x => 229 + x / p.width * 458, Y = y => (H - y) / (H - F) * 528;
  rect(0, Y(.86), 458, 528, 0, DEEP); rect(0, Y(.875), 458, 3, 0, '#9ea3a4');
  twice(c, () => { // 前窗：中間一根柱，兩側各再接一片往後收的側窗
    path('#3b4043', `M${X(.028)} ${Y(3.41)} L${X(.84)} ${Y(3.39)} Q${X(1.0)} ${Y(3.05)} ${X(1.02)} ${Y(2.73)} L${X(.028)} ${Y(2.70)}Z`); path('#fc00ee', `M${X(.05)} ${Y(3.38)} L${X(.82)} ${Y(3.36)} Q${X(.96)} ${Y(3.05)} ${X(.985)} ${Y(2.76)} L${X(.05)} ${Y(2.73)}Z`);
    path('#3b4043', `M${X(.91)} ${Y(3.38)} L${X(1.17)} ${Y(3.3)} Q${X(1.34)} ${Y(3.1)} ${X(1.38)} ${Y(2.76)} L${X(1.05)} ${Y(2.73)} Q${X(1.03)} ${Y(3.05)} ${X(.91)} ${Y(3.38)}Z`); path('#fc00ee', `M${X(.945)} ${Y(3.34)} L${X(1.16)} ${Y(3.27)} Q${X(1.31)} ${Y(3.08)} ${X(1.345)} ${Y(2.79)} L${X(1.075)} ${Y(2.76)} Q${X(1.055)} ${Y(3.05)} ${X(.945)} ${Y(3.34)}Z`);
    path('#0b1016', `M${X(.3)} ${Y(2.72)} L${X(.36)} ${Y(2.72)} L${X(.62)} ${Y(3.2)}`, false, 3);
    path('#8f9596', `M${X(.68)} ${Y(1.82)} a34 27 0 1 0 68 0 a34 27 0 1 0 -68 0`); path('#2a3034', `M${X(.70)} ${Y(1.82)} a31 24 0 1 0 62 0 a31 24 0 1 0 -62 0`);
  });
  // 圓鼻可以打開的接縫，四邊各一個小扣
  const r = .56; path('#a9aeae', `M${X(-r)} ${Y(1.5)} A${r * 135.5} ${r * 150.9} 0 1 1 ${X(r)} ${Y(1.5)} A${r * 135.5} ${r * 150.9} 0 1 1 ${X(-r)} ${Y(1.5)}`, false, 1.8); for (const [x, y] of [[-.5, 1.78], [.5, 1.78], [-.5, 1.22], [.5, 1.22]]) circle(X(x), Y(y), 3, '#c3c7c7');
};
const BELTS = [[1.935, .11, NAVY], [2.555, .93, NAVY], [3.54, .09, NAVY], [F + .235, .47, DEEP]];
// 單片車門：窗帶直接漆過門板；乘務員門窄一點，窗長一點
const leaf = (c, p, name, { rect }, grad, glass, w, h) => { const crew = name === 'crew', Y = y => h * (1 - (y - p.base) / 1.886); rect(0, 0, w, h, 0, '#8e9596'); rect(3, 3, w - 6, h - 4, 7, SNOW); rect(3, Y(3.02), w - 6, Y(2.09) - Y(3.02), 0, NAVY); rect(3, Y(1.99), w - 6, Y(1.88) - Y(1.99), 0, NAVY); const m = crew ? .2 : .25, a = Y(crew ? 3.0 : 2.98), b = Y(crew ? 2.28 : 2.36); rect(w * m - 5, a - 5, w * (1 - 2 * m) + 10, b - a + 10, 20, INK); rect(w * m, a, w * (1 - 2 * m), b - a, 16, glass); if (crew) rect(6, Y(2.72), 6, Y(1.45) - Y(2.72), 2, '#c9cdcd'); else rect(w - 34, Y(2.0), 15, 26, 4, '#8f979b'); rect(3, h - 8, w - 6, 6, 0, '#a9aeae'); };
const zero = p => { const cab = p.i === 0 || p.last, bodyLengthM = cab ? 24.65 : 24.5, L = bodyLengthM / 2, r = L - (cab ? N : 0), at = cab ? r - 1.62 : 10.805; return { hsr: true, cab, cabEnd: cab ? 1 : 0, nose: cab ? N : 0, bow, rows: 34, lengthM: cab ? 25.15 : 25, bodyLengthM, width: 3.38, height: p.i % 2 ? 4.4 : 3.975, roof: H, floor: F, base: 1.3, pantograph: p.i % 2 === 1, skin: SNOW, band: NAVY, accent: NAVY, lid: ROOF, lidAt: .27, plain: true, belts: BELTS, paneY: 2.56, windowH: .7, round: .15, leaf, mask: face, lamp: [103, 316, 17],
  open: () => ({ doors: [cab ? -10.9 : -10.805, at], dw: .82, r, glass: Array.from({ length: cab ? 13 : 17 }, (_, i) => ({ z: (i - 8) * 1.04, w: .76 })), tall: cab ? [{ z: r - .5, y: 2.243, w: .74, h: 1.886 }] : [] }),
  // 車頂兩側一整排冷氣百葉
  pods: (g, c, fine, low) => { const n = Math.floor((r + L - 1.2) / 1.3); for (const s of sides) for (let i = 0; i < n; i++) { const z = -L + .75 + (i + .5) * 1.3, w = .56; if (!fine) patch(g, c, s, 3.655, 3.79, () => [z - w, z + w], '#aab0b0', .012); else if (!low) for (const y of [3.685, 3.722, 3.759]) patch(g, c, s, y - .011, y + .011, () => [z - w + .05, z + w - .05], '#343a3d', .017); } },
  build: plus((g, c, low) => {
    // 門板與下緣的漆再補一層，斜看才不會跟車身差太多
    if (!low) for (const s of sides) for (const z of c.open().doors) { for (const [a, b] of [[1.88, 1.99], [2.09, 2.31]]) patch(g, c, s, a, b, () => [z - .38, z + .38], NAVY, .018); for (const e of sides) patch(g, c, s, 2.31, 3.02, () => [z + min(e * .38, e * .245), z + max(e * .38, e * .245)], NAVY, .018); }
    if (!c.cab) return;
    // 窗帶與下面那條細線延伸到車頭側面，末端收成半個橢圓；車頂線與裙板也跟著弧度往前
    const end = y => N - 1.75 * Math.sqrt(max(0, 1 - ((y - 2.45) / .585) ** 2)), sweep = (lo, hi, to, col, n = 10) => { for (const s of sides) for (let j = 0; j < n; j++) { const a = lo + (hi - lo) * j / n, b = lo + (hi - lo) * (j + 1) / n, M = low ? 4 : 8; for (let i = 0; i < M; i++) { const D = (y, k) => N + (to(y) - N) * k / M; if (N - to(a) < .01 && N - to(b) < .01) continue; const P = [[b, i], [b, i + 1], [a, i + 1], [a, i]].map(([y, k]) => on(c, s, y, D(y, k))), u = [0, 1, 2].map(q => P[1][q] - P[3][q]), v = [0, 1, 2].map(q => P[0][q] - P[2][q]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) * (m[0] * s < 0 ? -1 : 1) || 1; g.face(...P, col, 10, null, m.map(e => e / l)); } } };
    sweep(2.09, 3.02, end, NAVY, 14); sweep(1.88, 1.99, end, NAVY, 3); sweep(3.495, 3.585, () => N - .5, NAVY, 2);
    // 裙板往前收成排障器；車頂一支短天線
    const L1 = c.bodyLengthM / 2; for (const s of sides) for (let i = 0; i < 10; i++) { const y0 = F, a = on(c, s, y0, N - (N - 1.0) * i / 10, 0), b = on(c, s, y0, N - (N - 1.0) * (i + 1) / 10, 0), d = p => [p[0] * .96, .2, p[2] - .06]; g.face(a, b, d(b), d(a), DEEP, 10, null, [s * .8, -.1, .6]); }
    g.box(0, H + .06, L1 - 5.0, .035, .3, .34, '#e6e7e3', 10);
  }) }; };
export const round = { shinkansen0: { n: 16, tint: zero } };
