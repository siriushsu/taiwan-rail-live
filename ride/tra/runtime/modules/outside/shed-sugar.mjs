// 糖鐵五分車：日立柴油機車、德馬 B 型柴油機車，與四面敞開的觀光客車；單節的勝利號在 shed-victory.mjs。塗裝照路線換：溪湖、橋頭、蒜頭、烏樹林。
// 比例、門窗與塗裝照實車照片量，跟地圖上那一列同一組尺寸；車長沒有公開數字，是推估。不畫公司標誌與廠牌。
// 座標：原點在車身中央的軌面，x 左右、y 向上、z 往機房那一端（行進方向）。
import { tools, frameGeo, sides, PAINT, IRON, LENS, SOOT, STEEL } from './shed-kit.mjs';
import { finish } from './dl39.mjs';
import { victory, PLANK } from './shed-victory.mjs';
const { PI, sin, cos, abs, min, max } = Math, BLACK = '#17191b', FRAME = '#262b2e', HAND = '#e9e6dc', WOOD = '#8a6239';
// back：整台轉半圈，駕駛室那一端朝前
const wrap = (near, far, reach, back) => (g, c, fine, low) => { const from = g.p.length / 3, k = tools(g, low), N = low ? 10 : 22; (fine ? near : far)(k, N, low); finish(g, c, from, k.thin, fine, reach); if (back) for (let i = from * 3; i < g.p.length; i += 3) for (const a of [i, i + 2]) { g.p[a] *= -1; g.n[a] *= -1; } };

// ── 兩端共用：連結器、兩側的登車踏階 ──
function drawgear(k, z, e, y = .56) { k.box(0, y, z + e * .06, .3, .24, .16, SOOT, IRON, .02); k.box(0, y, z + e * .2, .18, .16, .18, '#24292c', IRON, .02); k.box(e * .05, y, z + e * .31, .16, .2, .08, '#2c3236', IRON, .02); }
// 弧形車頂：half 是屋簷半寬、eave 屋簷高、rise 弧高
const arcOf = (half, eave, rise, n, p = 2) => Array.from({ length: n + 1 }, (_, i) => { const x = half * (1 - i / n); return [x, eave + rise * (1 - (x / half) ** p)]; });
function vault(k, line, a, b, t, color, under, step = 2) {
  for (const s of sides) for (let i = 1; i < line.length; i++) { const [x0, y0] = line[i - 1], [x1, y1] = line[i], n = k.unit([s * (y1 - y0), x0 - x1, 0]); for (let j = 0; j < step; j++) { const p = a + (b - a) * j / step, q = a + (b - a) * (j + 1) / step; k.put([[s * x0, y0 + t, p], [s * x0, y0 + t, q], [s * x1, y1 + t, q], [s * x1, y1 + t, p]], n, color); k.put([[s * x0, y0, p], [s * x0, y0, q], [s * x1, y1, q], [s * x1, y1, p]], n.map(v => -v), under, IRON); } for (const [z, e] of [[a, -1], [b, 1]]) k.put([[s * x0, y0 + t, z], [s * x1, y1 + t, z], [s * x1, y1, z], [s * x0, y0, z]], [0, 0, e], color); }
  for (const s of sides) k.put([[s * line[0][0], line[0][1], a], [s * line[0][0], line[0][1], b], [s * line[0][0], line[0][1] + t, b], [s * line[0][0], line[0][1] + t, a]], [s, 0, 0], color);
}

// ── 輪子：三軸包在車架外側，用一支連桿連起來 ──
const CRANK = .13, phase = s => s > 0 ? 0 : PI / 2, GAUGE = .762;
const wheels = (R, crank, rim = '#8d9395') => (T, simple) => frameGeo(T, simple, k => { const N = simple ? 18 : 36, x = GAUGE / 2; k.lathe([-x, 0, 0], [1, 0, 0], [[.045, 0], [.045, x * 2]], 10, '#3a3f42', IRON);
  for (const s of sides) { const o = [s * x, 0, 0], ax = [s, 0, 0]; k.lathe(o, ax, [[R - .07, -.05], [R + .02, -.05], [R + .02, -.028], [R, -.02], [R - .004, .05], [R - .05, .055], [R - .07, .03], [.1, .02], [.09, .07], [0, .075]], N, i => i > 2 && i < 5 ? rim : '#2b3033', IRON); if (crank) { const a = phase(s), p = [s * (x + .16), CRANK * cos(a), CRANK * sin(a)]; k.box(s * (x + .13), p[1] / 2, p[2] / 2, .06, .12 + abs(p[1]), .12 + abs(p[2]), '#3f464a', IRON, .02); k.lathe(p, ax, [[.045, -.02], [.045, .12], [0, .125]], 10, '#8d9395', IRON); } } });
const rod = (R, D) => ({ make: (T, simple) => [{ geo: frameGeo(T, simple, k => { const a = min(...D), b = max(...D); k.box(0, 0, (a + b) / 2, .035, .075, b - a, '#6d7579', IRON, .008); for (const z of D) k.lathe([-.03, 0, z], [1, 0, 0], [[0, 0], [.07, .005], [.07, .055], [0, .06]], 12, '#7d868a', IRON); }), pose: (m, s, t) => { const q = t + phase(s); return m.makeTranslation(s * (GAUGE / 2 + .25), R + CRANK * cos(q), CRANK * sin(q)); } }] });
const lowFrame = (R, D, tank, paint) => (T, simple) => frameGeo(T, simple, k => { for (const s of sides) { k.box(s * .5, .66, 0, .05, .26, 4.3, FRAME, IRON, .01); for (const z of D) { k.box(s * .52, R + .04, z, .12, .26, .24, '#30363a', IRON, .015); k.box(s * .5, .62, z, .07, .16, .5, SOOT, IRON); } for (const z of D) k.box(s * .4, R, z - R - .05, .08, .34, .05, '#3a322c', IRON, .01); } for (const z of [-1.9, .5, 1.9]) k.box(0, .62, z, 1, .14, .12, SOOT, IRON); k.lathe([-.62, .5, tank], [1, 0, 0], [[0, -.03], [.1, -.02], [.13, 0], [.13, 1.24], [.1, 1.26], [0, 1.27]], simple ? 10 : 18, paint, IRON); });
const motorGear = (key, D, R, tank, paint, coupled) => { const mid = (D[0] + D.at(-1)) / 2, half = (D[0] - D.at(-1)) / 2, O = D.map(z => z - mid); return { key, z: [mid], R, axle: 2 * half, rail: GAUGE, chord: 1.6, wheels: O.map(z => z / half), wheel: wheels(R, coupled), make: lowFrame(R, O, tank - mid, paint), motion: coupled ? rod(R, O) : null }; };

// ── 日立柴油機車（溪湖）：前面是散熱器罩，中間窄機房，後面駕駛室；上紅下綠，一道白帶在正面折成 V 字 ──
const H = { L: 2.72, deck: .92, xf: 2.52, xm: 1.92, xc: -.55, xr: -2.46, fw: .86, hw: .70, cw: .90, b0: 1.62, b1: 1.71, top: 2.04, eave: 2.55, UP: '#a33a28', LOW: '#4e6e57', CAB: '#c4401f', LID: '#6e3327', SILL: '#e8b41e', no: '827' };
// 橋頭：上橘下酒紅，前窗上一對黃色遮簷
const HQ = { ...H, UP: '#dd861e', LOW: '#642729', CAB: '#dd861e', LID: '#b46c1b', VISOR: '#e8b41e', no: '' };
const hSide = [[-1.20, .70, 2.12, .58], [-2.02, .44, 2.12, .58]], hFront = [[-.55, .56, 2.26, .44], [.55, .56, 2.26, .44]], hRear = [[-.46, .54, 2.16, .50], [.46, .54, 2.16, .50]], hRoof = arcOf(.95, H.eave, .22, 7, 3.2);
// 黃黑斜紋的端板：兩個下角切掉，左右兩半的斜紋往中間往上靠
function hazard(k, z, e, hw, y0, y1) { k.box(0, (y0 + y1) / 2, z, 2 * hw, y1 - y0, .06, BLACK, PAINT); const Z = z + e * .034, h = y1 - y0; for (const s of sides) for (let i = -3; i < 9; i++) { const a = i * .21, P = []; for (let j = 0; j <= 6; j++) { const t = j / 6, m = a - t * h * .85, l = max(.004, min(hw - .01, m)), r = max(.004, min(hw - .01, m + .1)); P.push([l, r, y0 + .01 + t * (h - .02)]); } for (let j = 1; j < P.length; j++) { const [l, r, y] = P[j - 1], [u, v, w] = P[j]; if (r - l < .003 && v - u < .003) continue; k.flat([[s * l, y, Z], [s * r, y, Z], [s * v, w, Z], [s * u, w, Z]], [0, 0, e], '#e6b41c', PAINT); } } }
const cabWalls = (k, S, side, front, rear, skin, low, split) => { const { cw, xc, xr, deck, eave } = S; for (const s of sides) { const at = (z, y) => [s * cw, y, z]; if (split) k.wall(at, [s, 0, 0], xr, xc, deck, split, [], low); k.wall(at, [s, 0, 0], xr, xc, split || deck, eave, side, skin); for (const [z, w, y, h] of side) k.pane([s * cw, y, z], [0, 0, 1], [s, 0, 0], w, h, .035, skin, { gum: BLACK, wide: .034 }); }
  for (const [z, e, holes, y0] of [[xc, 1, front, S.top - .02], [xr, -1, rear, split || deck]]) { const at = (x, y) => [x, y, z]; if (e < 0 && split) k.wall(at, [0, 0, e], -cw, cw, deck, split, [], low); if (e > 0) for (const s of sides) k.wall(at, [0, 0, 1], ...(s > 0 ? [S.hw - .02, cw] : [-cw, .02 - S.hw]), deck, y0, [], split ? low : skin); k.wall(at, [0, 0, e], -cw, cw, e > 0 ? y0 : y0, eave, holes, skin); for (const [x, w, y, h] of holes) k.pane([x, y, z], [e, 0, 0], [0, 0, e], w, h, .06, skin, { gum: BLACK, wide: .032 }); } };
const hFar = H => (k, N, low) => {
  const { deck, xf, xm, xc, xr, fw, hw, cw, b0, b1, top, UP, LOW, CAB, LID } = H, mid = (xf + xm) / 2;
  k.box(0, deck - .03, 0, 1.82, .06, 5.36, FRAME, IRON); k.box(0, .78, 0, 1.1, .2, 5.2, SOOT, IRON); for (const s of sides) k.box(s * .915, deck - .055, 0, .045, .11, 5.36, H.SILL, PAINT);
  for (const e of sides) { const z = e * 2.7; hazard(k, z, e, .94, .3, .92); drawgear(k, z, e); for (const s of sides) { k.box(s * .8, .74, z + e * .08, .14, .05, .1, BLACK, IRON); k.box(s * .86, .44, z - e * .2, .14, .03, .26, BLACK, IRON); k.marker(s * .72, 1.03, z - e * .1, e, .05, '#8a1a16'); k.tube([[s * .72, deck, z - e * .12], [s * .72, 1.0, z - e * .12]], .014, BLACK, IRON, 5); } }
  // 散熱器罩比機房寬；兩段都是上紅下綠
  const skin = [[b0, LOW], [b1, HAND], [9, UP]]; k.hull({ X: fw, a: xm, b: xf, y0: deck, y1: top, r: [.09, .09], layers: skin, roof: UP, both: true, corner: .025 }); k.hull({ X: hw, a: xc, b: xm + .02, y0: deck, y1: top, r: [.09, .09], layers: skin, roof: UP, corner: .02 }); k.box(0, top + .02, (xc + xm) / 2, 2 * hw - .3, .05, xm - xc - .1, LID, PAINT);
  // 正面的橫條百葉，白帶在上面折成 V 字
  k.box(0, 1.46, xf + .012, 1.32, .86, .03, BLACK, IRON); const rows = low ? 9 : 14; for (let i = 0; i < rows; i++) { const y = 1.10 + .73 * i / (rows - 1), h = .73 / rows * .66, yo = y >= b0 + .06 ? .64 : max(0, (y - 1.10) / (b0 + .06 - 1.10)) * .64, yi = min(yo, y >= b1 + .03 ? .64 : max(0, (y - 1.27) / (b1 + .03 - 1.27)) * .64); for (const [a, b, col] of [[-.64, -yo, LOW], [-yo, -yi, HAND], [-yi, yi, UP], [yi, yo, HAND], [yo, .64, LOW]]) if (b - a > .006) k.box((a + b) / 2, y, xf + .045, b - a, h, .04, col, PAINT); }
  // 機房側面的百葉門
  for (const s of sides) for (let q = 0; q < 4; q++) { const z = 1.56 - q * .56; k.louvers([s * hw, 1.43, z], [0, 0, 1], [s, 0, 0], .42, .28, 7, () => LOW); k.louvers([s * hw, 1.86, z], [0, 0, 1], [s, 0, 0], .42, .16, 5, () => UP); }
  for (const s of sides) k.box(s * (hw + .1), 1.24, xc + .2, .2, .6, .3, LOW, PAINT, .02);
  // 駕駛室、弧形車頂
  cabWalls(k, H, hSide, hFront, hRear, CAB, LOW, b1); for (const s of sides) k.ribbon((z, y) => [s * (cw + .006), y, z], [s, 0, 0], [[xr, b0, b1], [xc, b0, b1]], HAND); k.ribbon((x, y) => [x, y, xr - .006], [0, 0, -1], [[-cw, b0, b1], [cw, b0, b1]], HAND);
  if (H.VISOR) for (const [z, e, holes] of [[xc, 1, hFront], [xr, -1, hRear]]) for (const [x, w, y, h] of holes) { const t = y + h / 2 + .015, a = x - w / 2 - .02, b = x + w / 2 + .02; k.flat([[a, t, z + e * .02], [b, t, z + e * .02], [b, t - .10, z + e * .15], [a, t - .10, z + e * .15]], [0, .8, e * .6], H.VISOR, PAINT); k.flat([[a, t - .012, z + e * .02], [b, t - .012, z + e * .02], [b, t - .112, z + e * .15], [a, t - .112, z + e * .15]], [0, -.8, -e * .6], H.VISOR, PAINT); }
  vault(k, hRoof, xr - .1, xc + .1, .04, CAB, '#c9c2b0'); for (const [z, e] of [[xr, -1], [xc, 1]]) for (let i = 1; i < hRoof.length; i++) { const [x0, y0] = hRoof[i - 1], [x1, y1] = hRoof[i], a = min(cw, x0), b = min(cw, x1); k.put([[-a, y0, z], [a, y0, z], [b, y1, z], [-b, y1, z]], [0, 0, e], CAB); }
  // 進氣筒、排氣口、喇叭、頭燈
  k.lathe([0, top, xc + .24], [0, 1, 0], [[.2, 0], [.2, .98], [.21, .985], [.21, 1.01], [.17, 1.02], [0, 1.0]], N, CAB); k.lathe([0, 2.28, xc + .24], [0, 1, 0], [[.2, 0], [.212, .005], [.212, .03], [.2, .035]], N, CAB); k.lathe([0, top + .04, .4], [0, 1, 0], [[.1, 0], [.1, .06], [.17, .065], [.17, .14], [0, .15]], N, '#b0763a', IRON);
  k.lathe([-.34, 2.78, xc + .02], [0, 0, 1], [[0, 0], [.035, .01], [.04, .26], [.06, .3], [.095, .4], [.08, .395], [.03, .3]], low ? 8 : 14, CAB);
  k.light(0, top + .24, xf - .36, 1, .1, { lit: true, rim: '#b9bec0', deep: .1 }); for (const s of sides) k.tube([[s * .14, top + .02, xf - .4], [s * .05, top + .16, xf - .38]], .014, BLACK, IRON, 5); k.light(0, 2.55, xr - .04, -1, .08, { rim: '#b9bec0', deep: .05 }); for (const s of sides) k.marker(s * .76, 1.04, xr - .01, -1, .045, '#a3201a');
  for (const s of sides) { const x = s * .93; k.tube([[x, 1.02, xf + .05], [x, 1.92, xf + .05], [s * .84, 1.98, xf - .05]], .017, HAND, IRON, 6, .06); k.tube([[s * .6, top + .1, xm - .1], [s * .6, top + .1, xc + .3]], .016, HAND, IRON, 6); }
};
const hNear = H => (k, N, low) => {
  const { deck, xf, xm, xc, xr, fw, hw, cw, top, LOW, UP, CAB } = H;
  for (const s of sides) {
    const n = [s, 0, 0]; for (const z of [-2.36, -1.68]) k.tube([[s * (cw + .05), 1.02, z], [s * (cw + .05), 2.10, z]], .016, HAND, IRON, 6); for (const y of [.34, .62]) k.box(s * .9, y, -2.02, .16, .035, .44, BLACK, IRON); for (const z of [-2.2, -1.84]) k.box(s * .95, .6, z, .03, .6, .03, BLACK, IRON);
    for (const d of [-.29, .29]) k.seam([s * cw, deck + .05, -2.02 + d], [s * cw, H.eave - .06, -2.02 + d], n, .012, '#5a1c10'); k.box(s * (cw + .02), 1.5, -1.8, .03, .03, .1, STEEL, IRON); k.box(s * (cw + .012), 1.42, -1.10, .02, .14, .26, '#a3201a', PAINT, .008); k.box(s * (cw + .012), 2.12, -1.20, .022, .54, .03, CAB, PAINT);
    k.tube([[s * (fw + .05), 1.02, xm + .1], [s * (fw + .05), 1.92, xm + .1]], .015, HAND, IRON, 6);
    for (let q = 0; q < 4; q++) { const z = 1.56 - q * .56; k.seam([s * hw, deck + .06, z - .28], [s * hw, top - .1, z - .28], n, .011, '#2a1512'); if (!low) for (const y of [1.02, 1.22]) k.box(s * (hw + .01), y, z - .2, .018, .03, .07, LOW, PAINT); k.box(s * (hw + .015), 1.16, z + .18, .03, .04, .05, STEEL, IRON); k.tube([[s * .6, top - .02, xm - .16 - q * .62], [s * .6, top + .1, xm - .16 - q * .62]], .012, HAND, IRON, 5); }
    k.lathe([s * .8, 2.5, xc + .1], [0, 0, 1], [[0, 0], [.03, .005], [.03, .04], [0, .045]], 8, '#c42a22', LENS); k.tube([[s * .62, 1.06, xr - .05], [s * .62, 1.52, xr - .05]], .014, HAND, IRON, 5);
    for (const [z, e] of [[xc + .02, 1], [xr - .02, -1]]) k.tube([[s * .55, 2.46, z], [s * .55, 2.42, z + e * .04], [s * .43, 2.18, z + e * .03]], .008, SOOT, IRON, 4);
  }
  for (const e of sides) k.tube([[.42, .8, e * 2.75], [.4, .55, e * 2.9], [.2, .42, e * 2.88]], .02, '#1a1c1d', IRON, 6, .08);
};

// ── 德馬 B 型（蒜頭、烏樹林）：機房正面整片散熱器、頂上一對圓頭燈，駕駛室倒角車頂。烏樹林是駕駛室那一端朝前拉，橘褐車身、酒紅車架 ──
const D = { L: 2.78, deck: .90, xf: 2.52, xc: -.62, xr: -2.42, hw: .70, cw: .82, top: 2.0, eave: 2.46, SKIN: '#e5a01c', SKIRT: '#b5281f', no: '148' };
const DW = { ...D, SKIN: '#c9802a', SKIRT: '#7b2331', no: '', back: true, REAR: [[-.41, .58, 2.12, .54], [.41, .58, 2.12, .54]] };
const dSide = [[-1.08, .56, 2.06, .52], [-1.92, .42, 2.06, .52]], dFront = [[-.42, .54, 2.22, .36], [.42, .54, 2.22, .36]], dRear = [[-.42, .5, 2.10, .46], [.42, .5, 2.10, .46]], dRoof = [[.85, 2.46], [.84, 2.54], [.62, 2.70], [0, 2.72]];
const dFar = D => (k, N, low) => {
  const { deck, xf, xc, xr, hw, cw, top, SKIN, SKIRT, back } = D;
  k.box(0, deck - .03, -.02, 1.8, .06, 5.36, FRAME, IRON); for (const s of sides) { k.box(s * .905, .76, -.02, .05, .26, 5.36, SKIRT, PAINT); for (const z of [-1.9, -.9, .1, 1.1, 2.1]) k.box(s * .934, .76, z, .016, .22, .05, SKIRT, PAINT); }
  for (const e of sides) { const z = e * 2.72; k.box(0, .64, z, 1.9, .6, .1, SKIRT, PAINT, .015); drawgear(k, z, e); for (const s of sides) { k.lathe([s * .78, .8, z + e * .05], [0, 0, e], [[.04, 0], [.04, .06], [.055, .07], [.055, .12], [0, .125]], 10, FRAME, IRON); k.box(s * .84, .36, z - e * .12, .16, .03, .24, BLACK, IRON); } }
  k.hull({ X: hw, a: xc, b: xf, y0: deck, y1: top, r: [.16, .14], layers: [[9, SKIN]], roof: SKIN, corner: .03 }); k.box(0, top + .015, .95, 1.24, .05, 2.0, SKIN, PAINT, .01);
  k.box(0, 1.31, xf + .012, 1.1, .72, .03, BLACK, IRON); const rows = low ? 7 : 11; for (let i = 0; i < rows; i++) k.box(0, 1.015 + .59 * i / (rows - 1), xf + .045, .98, .026 * 11 / rows, .035, '#4a5054', IRON);
  for (const y of [1.60, 1.70]) { for (const s of sides) { k.box(s * (cw + .004), y + .017, (xr + xc) / 2, .012, .035, xc - xr, BLACK, PAINT); k.box(s * (hw + .004), y + .017, (xc + xf) / 2, .012, .035, xf - xc, BLACK, PAINT); } k.box(0, y + .017, xf + .005, 2 * hw, .035, .012, BLACK, PAINT); }
  cabWalls(k, D, dSide, dFront, D.REAR || dRear, SKIN, SKIN, 0); vault(k, dRoof, xr - .03, xc + .03, .02, SKIN, '#c9c2b0'); for (const [z, e] of [[xr - .03, -1], [xc + .03, 1]]) for (let i = 1; i < dRoof.length; i++) { const [x0, y0] = dRoof[i - 1], [x1, y1] = dRoof[i]; k.put([[-x0, y0, z], [x0, y0, z], [x1, y1, z], [-x1, y1, z]], [0, 0, e], SKIN); }
  for (const s of sides) { for (let q = 0; q < 4; q++) k.louvers([s * hw, 1.30, 2.14 - q * .62], [0, 0, 1], [s, 0, 0], .46, .40, 9, () => SKIN); k.box(s * (hw + .008), 1.30, -.42, .02, .52, .30, BLACK, IRON);
    k.light(s * .13, 2.14, xf - .3, 1, .09, { lit: !back, rim: '#b9bec0', deep: .08 }); k.box(s * .13, 2.03, xf - .34, .05, .08, .1, BLACK, IRON); k.light(s * .62, 1.0, xf - .01, 1, .045, { rim: BLACK, deep: .03 }); k.light(s * .14, 2.56, xr - .02, -1, .075, { lit: !!back, rim: '#b9bec0', deep: .05 }); k.marker(s * .68, 1.06, xr, -1, .045, '#a3201a');
    k.tube([[s * .86, deck, xf + .14], [s * .86, 1.62, xf + .14], [s * .74, 1.72, xf - .16]], .017, BLACK, IRON, 6, .06); k.tube([[s * .72, 1.84, xf - .1], [s * .72, 1.88, -.5]], .014, BLACK, IRON, 6); }
  k.lathe([.34, 2.15, -.28], [0, 0, 1], [[0, 0], [.025, .01], [.025, .3], [.055, .4], [.045, .395], [.02, .3]], 12, '#b5281f'); k.lathe([0, 2.72, -1.05], [0, 1, 0], [[.09, 0], [.09, .03], [.075, .035], [.075, .13], [.05, .16], [0, .165]], 14, '#c42a22', LENS); k.lathe([-.32, top, -.42], [0, 1, 0], [[.055, 0], [.055, .5], [.075, .505], [.075, .54], [0, .55]], 12, BLACK, IRON);
};
const dNear = D => (k, N, low) => { const { deck, xf, xc, xr, hw, cw } = D; for (const s of sides) { const n = [s, 0, 0]; for (const z of [-2.28, -1.56]) k.tube([[s * (cw + .05), 1.10, z], [s * (cw + .05), 2.0, z]], .016, BLACK, IRON, 6); for (const d of [-.28, .28]) k.seam([s * cw, deck + .05, -1.92 + d], [s * cw, D.eave - .06, -1.92 + d], n, .012, '#7a4f08'); k.box(s * (cw + .02), 1.52, -1.7, .03, .03, .1, STEEL, IRON); k.louvers([s * cw, 1.28, -1.08], [0, 0, 1], n, .36, .26, 5, () => '#2b2f31'); for (const y of [.34, .60]) k.box(s * .9, y, -1.92, .16, .035, .42, BLACK, IRON);
  if (!low) for (let q = 0; q < 4; q++) { const z = 2.14 - q * .62; k.seam([s * hw, .98, z - .31], [s * hw, 1.58, z - .31], n, .011, '#7a4f08'); for (const y of [1.02, 1.54]) k.box(s * (hw + .01), y, z - .28, .018, .03, .06, FRAME, IRON); k.box(s * (hw + .015), 1.3, z + .27, .03, .04, .05, STEEL, IRON); } k.tube([[s * .42, 2.44, xr - .02], [s * .42, 2.4, xr - .06], [s * .3, 2.14, xr - .05]], .008, SOOT, IRON, 4); } };

// ── 觀光客車：四邊立柱、弧形薄頂、腰高側板與管狀欄杆、橫排木條長椅，一端開口加踏階與鏈條 ──
export const OPEN = { floor: .74, half: 2.5, wide: .9, eave: 2.18, rise: .22, hang: 1.02, posts: [-2.46, -1.55, 1.55, 2.46], door: [1.62, 2.4], bench: [-2.05, -1.35, -.65, .05, .75, 1.45], seat: .39,
  POST: '#e6dfc8', RAIL: '#2e9aa0', ROOF: '#c4c9c8', SILL: '#8e8470', TONES: [['#8c5e5a', '#c9a98a', '#d8cdb0'], ['#6f7f5c', '#d8cdb0', '#4e6a78'], ['#4e6a78', '#c9a98a', '#d8cdb0']] };
// 烏樹林：橘色立柱、深綠直條欄杆、白色圓弧頂，每側中間掛一幅圖框
const OPENW = { ...OPEN, POST: '#e08a2a', RAIL: '#1f6b52', ROOF: '#dde3e4', SILL: '#e08a2a', rise: .34, TONES: null, BARS: ['#edebdd', '#7fa9c4', '#d98c8c', '#a9c08a'] };
// 蒜頭：白色立柱與直條欄杆、深綠屋簷、木板天花與綠色長椅，車側大半是一整幅圖框
const OPENS = { ...OPEN, POST: '#ecebe4', RAIL: '#ecebe4', ROOF: '#4d6a5c', EDGE: '#1f5a3c', SILL: '#1b1d1c', rise: .16, TONES: null, CEIL: '#a07a55', BENCH: '#2f7458', PIC: 2.6, BARS: ['#cfd3cb', '#a7855f', '#7e97a6', '#6d8a58'] };
// 橋頭：側板與欄杆都是米黃色，側板是細橫條，沒有圖面
const OPENQ = { ...OPEN, POST: '#dccda2', RAIL: '#e2d6b0', ROOF: '#8e9a94', SILL: '#b9a878', TONES: null };
const cFar = OPEN => (k, N, low) => {
  const { floor: F, half: E, wide: W, eave, rise, hang, posts, door: [d0, d1], bench, POST, RAIL, ROOF, SILL, TONES, BARS, EDGE = ROOF, CEIL = '#d9d4c2', BENCH = WOOD, PIC = 1.24 } = OPEN, line = arcOf(hang, eave, rise, low ? 4 : 7);
  k.box(0, F - .08, 0, 1.7, .12, 5.06, FRAME, IRON); k.box(0, F, 0, 1.76, .03, 5.0, WOOD, IRON); for (const s of sides) { k.box(s * .885, F - .07, 0, .05, .18, 5.06, SILL, PAINT); for (const z of [-1.9, -.9, .1, 1.1, 2.0]) k.box(s * .9, F - .12, z, .06, .1, .05, FRAME, IRON); }
  vault(k, line, -2.635, 2.635, .035, ROOF, CEIL, 3); for (const e of sides) for (const [z, n] of [[e * 2.67, e], [e * 2.635, -e]]) for (const s of sides) for (let i = 1; i < line.length; i++) { const [x0, y0] = line[i - 1], [x1, y1] = line[i]; k.put([[s * x0, y0 + .035, z], [s * x1, y1 + .035, z], [s * x1, eave - .03, z], [s * x0, eave - .03, z]], [0, 0, n], EDGE); }
  for (let i = 0; i < (low ? 5 : 9); i++) { const z = -2.32 + i * 4.64 / (low ? 4 : 8); for (const s of sides) for (let j = 1; j < line.length; j++) { const [x0, y0] = line[j - 1], [x1, y1] = line[j]; k.put([[s * x0, y0 - .035, z - .018], [s * x1, y1 - .035, z - .018], [s * x1, y1 - .035, z + .018], [s * x0, y0 - .035, z + .018]], [0, -1, 0], POST); for (const e of sides) k.put([[s * x0, y0 - .035, z + e * .018], [s * x1, y1 - .035, z + e * .018], [s * x1, y1, z + e * .018], [s * x0, y0, z + e * .018]], [0, 0, e], POST); } }
  for (const s of sides) {
    k.box(s * (hang - .01), eave + .015, 0, .03, .07, 5.36, EDGE, PAINT); k.box(s * W, eave - .02, 0, .06, .08, 5.0, POST, PAINT); for (const z of posts) k.box(s * W, (F + eave) / 2, z, .075, eave - F, .075, POST, PAINT);
    // 側板：木框裡幾塊素色圖面。照片與彩繪不照抄
    const a = -E + .05, w = d0 - a, cell = (w - .1) / 3; const z0 = (a + d0) / 2, n5 = low ? 5 : 7;
    if (BARS) { const n = Math.round(w / .13); for (let i = 1; i < n; i++) k.box(s * W, 1.13, a + w * i / n, .022, .74, .022, RAIL, IRON); for (const y of [.80, 1.50]) k.tube([[s * W, y, a], [s * W, y, d0]], .024, RAIL, IRON, n5); for (const z of [a, d0, d1]) k.tube([[s * W, F, z], [s * W, z === d1 ? 1.7 : 1.54, z]], .024, RAIL, IRON, n5); for (const e of sides) { const x = s * (W + e * .03); const q = PIC / 1.24; k.box(x, 1.11, z0, .018, .58, PIC, BARS[0], PAINT); k.box(x + s * e * .012, 1.02, z0 - .18 * q, .006, .26, .62 * q, BARS[1], PAINT); k.box(x + s * e * .012, 1.18, z0 + .34 * q, .006, .26, .34 * q, BARS[2], PAINT); k.box(x + s * e * .014, .95, z0 + .30 * q, .006, .12, .40 * q, BARS[3], PAINT); } }
    else k.box(s * W, 1.07, z0, .035, .54, w, POST, PAINT); if (BARS); else if (!TONES) { const n = low ? 6 : 12; for (const e of sides) for (let i = 0; i < n; i++) k.box(s * W + e * .022, .84 + .46 * i / (n - 1), z0, .012, .46 / n * .62, w - .08, '#cbbb8c', PAINT); for (const e of [-1, 0, 1]) k.box(s * (W + .026), 1.07, z0 + e * (w / 3), .02, .54, .05, POST, PAINT); }
    else for (const [i, t] of TONES.entries()) { const z = a + .05 + cell * (i + .5); for (const e of sides) { k.box(s * W + e * .022, 1.07, z, .012, .45, cell - .05, t[0], PAINT); k.box(s * W + e * .03, .96, z - cell * .16, .006, .16, cell * .52, t[1], PAINT); k.box(s * W + e * .03, 1.14, z + cell * .24, .006, .18, cell * .26, t[2], PAINT); } }
    if (!BARS) for (const y of [1.42, 1.54]) k.tube([[s * W, y, a], [s * W, y, d0]], .022, RAIL, IRON, low ? 5 : 7); if (!BARS) for (const z of [a, d0, d1]) k.tube([[s * W, F, z], [s * W, z === d1 ? 1.7 : 1.54, z]], .022, RAIL, IRON, low ? 5 : 7);
    k.box(s * .93, .46, (d0 + d1) / 2, .2, .035, .52, FRAME, IRON); for (const z of [d0 + .12, d1 - .12]) k.box(s * .86, .56, z, .05, .22, .03, FRAME, IRON);
  }
  for (const e of sides) { const z = e * E; if (BARS) for (let i = -6; i <= 6; i++) k.box(i * .13, 1.13, z, .022, .78, .022, RAIL, IRON); else k.box(0, 1.02, z, 1.7, .5, .04, POST, PAINT); for (const y of BARS ? [.80, 1.54] : [1.30, 1.54]) k.tube([[-W, y, z], [W, y, z]], .021, RAIL, IRON, low ? 5 : 7); drawgear(k, e * 2.52, e); for (const s of sides) k.marker(s * .76, 1.14, z + e * .02, e, .04, '#a3201a'); }
  for (const z of bench) { for (let j = 0; j < 3; j++) { k.box(-.0, F + .385, z - .12 + j * .12, 1.36, .025, .1, BENCH, PAINT); k.box(-.0, F + .52 + j * .12, z - .2 - j * .018, 1.36, .09, .022, BENCH, PAINT); } for (const x of [-.6, .6]) k.box(x, F + .19, z, .03, .37, .3, FRAME, IRON); }
};
const cNear = OPEN => (k, N, low) => {
  const { floor: F, half: E, wide: W, eave, posts, door: [d0, d1], bench, POST } = OPEN;
  for (const s of sides) { for (const z of posts) for (const q of sides) if (abs(z + q * .2) < E) k.tube([[s * W, eave - .26, z + q * .03], [s * W, eave - .05, z + q * .24]], .013, POST, IRON, 5); const n = 6, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [s * W, 1.38 - .14 * 4 * t * (1 - t), d0 + (d1 - d0) * t]; }); k.tube(P, .011, '#d9a820', IRON, 5); k.tube([[s * .96, 1.0, d0 + .03], [s * .96, 1.7, d0 + .03]], .015, OPEN.RAIL, IRON, 5); }
  for (const z of bench) for (const x of [-.6, .6]) k.tube([[x, F + .36, z - .17], [x, F + .84, z - .235]], .013, FRAME, IRON, 5);
  k.tube([[.52, .8, -E - .06], [.52, 1.52, -E - .06]], .017, BLACK, IRON, 6); k.lathe([.52, 1.53, -E - .06], [0, 1, 0], [[.13, 0], [.135, .012], [.13, .025], [.11, .02], [.11, .005]], 16, BLACK, IRON); for (let i = 0; i < 3; i++) { const a = i / 3 * PI; k.box(.52, 1.54, -E - .06, .22 * abs(cos(a)) + .015, .014, .22 * abs(sin(a)) + .015, BLACK, IRON); }
  for (const e of sides) k.tube([[.4, .68, e * 2.52], [.38, .5, e * 2.66], [.2, .42, e * 2.68]], .02, '#1a1c1d', IRON, 6, .08);
};
// 小轉向架：兩軸，外側一片鋼板側框
const bogie = (R = .25, h = .4) => (T, simple) => frameGeo(T, simple, k => { for (const s of sides) { const x = s * .55; k.box(x, R + .16, 0, .05, .1, 2 * h + .44, FRAME, IRON, .01); for (const e of sides) { k.box(x, R + .02, e * h, .09, .22, .2, '#30363a', IRON, .015); k.lathe([x + s * .04, R, e * h], [s, 0, 0], [[.06, 0], [.06, .03], [0, .04]], 10, '#4a5054', IRON); } for (const d of [-.09, .09]) k.lathe([x, R + .02, d], [0, 1, 0], simple ? [[.045, 0], [.045, .16]] : Array.from({ length: 9 }, (_, i) => [i % 2 ? .05 : .036, i * .02]), simple ? 6 : 10, '#4d4239', IRON); k.box(x, R - .02, 0, .08, .03, .34, FRAME, IRON); } k.box(0, R + .2, 0, 1.2, .1, .26, SOOT, IRON); for (const e of sides) k.box(0, R + .14, e * (h + .2), 1.1, .07, .05, SOOT, IRON); });

// ── 車款資料 ──
const base = { band: HAND, accent: HAND, nose: 0, belts: [], pantograph: false, gauge: true, number: '' };
const cabOf = (S, side, front, rear, lid) => ({ z: (S.xc + S.xr) / 2, w: 2 * S.cw, d: S.xc - S.xr, lo: S.deck, hi: S.eave, floor: 1.0, side: [...side[0]], sides: side, ends: front, rear, y: front[0][2], h: front[0][3], wall: '#b9bfae', lid });
const turned = ([z, l, ...o]) => [-z, l, ...o];
const loco = (S, key, o) => { const car = locoOf(S, key, o), h = car.hood; if (!S.back) return car;
  return { ...car, hood: { ...h, z: -h.z, side: turned(h.side), sides: h.sides.map(turned), ends: h.rear, rear: h.ends, y: h.rear[0][2], h: h.rear[0][3] }, cast: car.cast.map(turned), splash: (m, length) => [m + S.xr, m + S.xc, length, S.top, o.hi], tag: { ...car.tag, z: 1.5 } }; };
const locoOf = (S, key, o) => ({ ...base, lengthM: 6, bodyLengthM: 2 * S.L, width: 1.9, roof: o.hi, height: o.hi, skin: S.UP || S.SKIN, build: o.build, hood: o.hood, no: S.no, gear: o.gear, cast: [[(S.xf + S.xc) / 2, S.xf - S.xc, 2 * S.hw, .5, S.top], [(S.xc + S.xr) / 2, S.xc - S.xr, 2 * S.cw, .5, o.hi], [0, 2 * S.L, 1.86, .34, S.deck]], splash: (m, length) => [m - S.xc, m - S.xr, length, S.top, o.hi], tag: { x: S.cw + .02, y: 1.3, z: -1.5, wide: 1.2 } });
// 這一頁開的是哪條線
const LINE = /[?&]line=tsc-(\w+)/.exec(globalThis.location?.search)?.[1], HERE = LINE === 'qiaotou' ? HQ : H, COACH = { qiaotou: OPENQ, suantou: OPENS, wushulin: OPENW }[LINE] || OPEN, DIEMA = LINE === 'wushulin' ? DW : D;
const hitachi = loco(HERE, 'tschitachi', { hi: 2.8, build: wrap(hNear(HERE), hFar(HERE), [1.2, 3.3, 3.2]), hood: cabOf(HERE, hSide, hFront, hRear, '#c9c2b0'), gear: motorGear('tschitachi', [1.10, -.10, -1.30], .33, 1.62, FRAME, true) });
const diema = loco(DIEMA, 'tscdiema', { hi: 2.74, build: wrap(dNear(DIEMA), dFar(DIEMA), [1.2, 3.2, 3.2], DIEMA.back), hood: cabOf(DIEMA, dSide, dFront, DIEMA.REAR || dRear, '#c9c2b0'), gear: motorGear('tscdiema', [1.35, 0, -1.35], .33, DIEMA.back ? -.68 : .68, DIEMA.SKIRT, false) });
// open：四面敞開，人直接畫在椅子上。sit 每個位子 [x, z]，都面向前方
export const openCar = { ...base, power: false, cab: false, lengthM: 5.6, bodyLengthM: 5.34, width: 1.9, floor: OPEN.floor, roof: 2.45, height: 2.45, skin: COACH.POST, build: wrap(cNear(COACH), cFar(COACH), [1.2, 2.7, 3]), sit: OPEN.bench.flatMap(z => [-.45, 0, .45].map(x => [x, z - .02])), sitY: OPEN.seat, gear: { key: 'tscopen', z: [1.55, -1.55], R: .25, axle: .8, rail: GAUGE, wheels: [1, -1], wheel: wheels(.25, false), make: bogie() }, open: () => ({ doors: [], dw: .8, r: 2.5, glass: [], tall: [] }), cast: [[0, 5.3, 2, 2.2, 2.44], [0, 5, 1.8, .5, 1.36]], splash: (m, length) => [m - 2.6, m + 2.6, length, 2.4, 2.44], tag: { x: .92, y: .68, z: -.4, wide: 1.6 } };
export const railcar = victory({ base, wrap, wheels, bogie, drawgear, gauge: GAUGE });
export const sugars = { tschitachi: p => p.i ? openCar : hitachi, tscdiema: p => p.i ? openCar : diema, tscvictory: () => railcar };
const planks = new Set(PLANK);
// 坐在客車裡看得到的那幾節（自己這節、前一節、機車）：跟車外同一個模型。縫隙的暗處直接乘進顏色，貼圖的字樣略過
// room：坐在這節車裡面看，窗戶挖空、地板是順著車長的木條
export function solid(T, part, low = false, room = false) {
  const col = [], kind = [], C = new T.Color(), g = { p: [], n: [], tex: [], faces: [], tags: [], face(a, b, c, d, tint, mode, map, n) { const L = d ? [a, b, c, d] : [a, b, c], o = this.p.length / 3; C.set(map ? '#000000' : tint); for (const [i, v] of L.entries()) { this.p.push(...v); this.n.push(...(Array.isArray(n[0]) ? n[i] : n)); col.push(C.r, C.g, C.b); kind.push(map ? -1 : room && planks.has(tint) ? 4 : tint === WOOD ? 1 : mode === IRON ? 2 : mode === LENS ? 3 : 0); this.tags.push(0, 0, map ? 1 : 0, 0); } for (const t of d ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) this.faces.push(...t.map(i => o + i)); } };
  for (const fine of low ? [false] : [false, true]) (room ? part.inner : part.build)(g, part, fine, low); if (room) g.faces = g.faces.filter((_, i) => kind[g.faces[i - i % 3]] >= 0);
  return { p: g.p, n: g.n, col, kind, shade: Array.from(kind, (_, i) => Math.min(1, g.tags[i * 4 + 2] / .49)), faces: g.faces };
}
