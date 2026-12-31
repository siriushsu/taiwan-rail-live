// 糖鐵新營線的單節柴油客車「勝利號」：窗上白、窗下藍，中間一條白腰帶在正面收成 V 字；兩端各一間駕駛室，車內一片湖水綠。
// 門窗、塗裝、長椅與駕駛台照實車照片量，跟地圖上那一節同一組尺寸；車長寬沒有公開數字，是推估。不畫標誌、車名與編號。
// 座標跟其他糖鐵車一樣：原點在車身中央的軌面，x 左右（+x 是行進方向的左側，司機坐這一側）、y 向上、z 往車頭。
import { sides, PAINT, IRON, LENS, SOOT, STEEL } from './shed-kit.mjs';
const { PI, sin, cos, abs, min, max, sqrt } = Math, BLUE = '#2450a4', CREAM = '#f2efe4', DARK = '#22262a', TEAL = '#22b09a', DEEP = '#1c9886', SKY = '#a6ddcf', GREY = '#767d80', BLACK = '#17191b', FRAME = '#262b2e';
export const PLANK = ['#6b5440', '#5f4a39', '#745c46'];
export const CAR = { L: 4.28, half: 1.075, r: .26, base: .74, floor: .95, eave: 2.64, rise: .34, sill: 1.68, head: 2.30, band: [1.46, 1.62],
  side: [3.70, 3.12, ...Array.from({ length: 8 }, (_, i) => 1.80 - i * .60), -3.68], pane: .50, doors: [2.48, -3.02], gap: .33, bench: [-2.58, 2.0], seat: .42, driver: [.56, 3.40] };
const { L, half: X, r: R, base, floor: F, eave, sill, head, band, doors, gap } = CAR, Z = L - R, W = X - R, IN = X - .055, END = L - .055, mid = (sill + head) / 2, tall = head - sill;
const SKIN = [[base, band[0], BLUE], [...band, CREAM], [band[1], head, BLUE], [head, eave, CREAM]];
const WIN = CAR.side.map(z => [z, CAR.pane, mid, tall]), LEAF = [0, .34, 2.0, .76];
// 正面三片窗：中間貫通門、左邊（+x）司機的圓角窗與底下一條細長的通風窗、右邊一片
const FRONT = [[0, .40, 2.04, .84], [.53, .50, 2.05, .52], [.53, .46, 1.69, .10], [-.545, .46, mid, tall]];
const clip = (holes, y0, y1) => holes.map(([u, w, y, h]) => { const a = max(y0, y - h / 2), b = min(y1, y + h / 2); return b > a + .001 ? [u, w, (a + b) / 2, b - a] : null; }).filter(Boolean);
const spans = (() => { const D = [...doors].sort((a, b) => a - b), out = []; let t = -Z; for (const d of D) { out.push([t, d - gap]); t = d + gap; } out.push([t, Z]); return out; })();
// 車頂：兩端跟著圓角收窄、往下彎
const reach = (z, r) => { const q = max(0, abs(z) - Z) / r; return sqrt(max(0, 1 - q * q)); };
function dome(k, { wide, end, y, rise, color, mode, out, n, m }) {
  const zs = [], from = end - .46, r = end - Z; for (let i = 0; i <= m; i++) zs.push(from * i / m); for (let i = 1; i <= m + 2; i++) zs.push(from + (end - from) * sin(PI / 2 * i / (m + 2)));
  const all = [...zs.slice(1).reverse().map(z => -z), ...zs], P = all.map(z => { const w = (wide - r) + r * reach(z, r), q = max(0, abs(z) - from) / (end - from), e = sqrt(max(0, 1 - q * q)); return Array.from({ length: n + 1 }, (_, i) => { const u = -1 + 2 * i / n; return [u * w, y + rise * (1 - abs(u) ** 2.6) * e, z]; }); });
  const sub = (a, b) => a.map((v, i) => v - b[i]), N = P.map((row, j) => row.map((_, i) => { const a = sub(P[min(j + 1, P.length - 1)][i], P[max(0, j - 1)][i]), b = sub(row[min(n, i + 1)], row[max(0, i - 1)]), v = k.unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]); return v[1] * out < 0 ? v.map(e => -e) : v; }));
  for (let j = 1; j < P.length; j++) for (let i = 1; i <= n; i++) k.put([P[j - 1][i - 1], P[j - 1][i], P[j][i], P[j][i - 1]], [N[j - 1][i - 1], N[j - 1][i], N[j][i], N[j][i - 1]], color, mode);
}
// 圓角：從側牆繞到端牆
const bend = (k, s, e, r, x, z, y0, y1, color, out, n, mode = PAINT) => { for (let i = 0; i < n; i++) { const p = [i, i + 1].map(t => { const a = PI / 2 * t / n; return [[s * (x + r * cos(a)), e * (z + r * sin(a))], [out * s * cos(a), 0, out * e * sin(a)]]; }); k.put([[p[0][0][0], y0, p[0][0][1]], [p[1][0][0], y0, p[1][0][1]], [p[1][0][0], y1, p[1][0][1]], [p[0][0][0], y1, p[0][0][1]]], [p[0][1], p[1][1], p[1][1], p[0][1]], color, mode); } };
// 窗洞四邊的厚度
const reveal = (k, at, n, u, [c, w, y, h], deep, color) => { const q = (a, b, m) => k.put([at(...a, 0), at(...b, 0), at(...b, deep), at(...a, deep)], m, color, IRON), l = c - w / 2, r = c + w / 2, b = y - h / 2, t = y + h / 2; q([l, b], [r, b], [0, 1, 0]); q([l, t], [r, t], [0, -1, 0]); q([l, b], [l, t], u); q([r, b], [r, t], u.map(v => -v)); };

function shell(k, N, low) {
  for (const s of sides) {
    const n = [s, 0, 0], at = (z, y) => [s * X, y, z];
    for (const [a, b] of spans) { const H = WIN.filter(h => h[0] > a && h[0] < b); for (const [y0, y1, c] of SKIN) k.wall(at, n, a, b, y0, y1, clip(H, y0, y1), c); }
    for (const h of WIN) { reveal(k, (z, y, t) => [s * (X - t), y, z], n, [0, 0, 1], h, .03, CREAM); k.box(s * (X - .024), sill + .055, h[0], .022, .11, h[1], CREAM, PAINT); if (h[0] > 2.9 || h[0] < -3.4) { for (const d of sides) k.box(s * (X + .004), mid, h[0] + d * (h[1] / 2 + .012), .02, tall + .06, .035, CREAM, PAINT); for (const y of [sill - .01, head + .012]) k.box(s * (X + .004), y, h[0], .02, .035, h[1] + .06, CREAM, PAINT); } }
    // 車門：關著，跟車身同色，比車身凹進去一點，窗是圓角
    for (const d of doors) { const to = (z, y) => [s * (X - .035), y, z], H = [[d, LEAF[1], LEAF[2], LEAF[3]]]; for (const [y0, y1, c] of SKIN) k.wall(to, n, d - gap, d + gap, y0 + (y0 === base ? .06 : 0), min(y1, 2.52), clip(H, y0, y1), c); for (const e of sides) k.put([[s * X, base, d + e * gap], [s * X, 2.52, d + e * gap], [s * (X - .035), 2.52, d + e * gap], [s * (X - .035), base, d + e * gap]], [0, 0, -e], CREAM); k.put([[s * X, 2.52, d - gap], [s * X, 2.52, d + gap], [s * (X - .035), 2.52, d + gap], [s * (X - .035), 2.52, d - gap]], [0, -1, 0], CREAM); k.wall(at, n, d - gap, d + gap, 2.52, eave, [], CREAM); k.pane([s * (X - .035), LEAF[2], d], [0, 0, 1], n, LEAF[1], LEAF[3], .09, BLUE, { gum: BLACK, wide: .028 }); }
    for (const e of sides) for (const [y0, y1, c] of SKIN) bend(k, s, e, R, W, Z, y0, y1, c, 1, low ? 4 : 8);
  }
  for (const e of sides) {
    const n = [0, 0, e], at = (x, y) => [x, y, e * L], f = x => x * e;   // 兩端對稱：轉半圈，司機都坐在自己的左手邊
    const H = FRONT.map(([x, ...h]) => [f(x), ...h]); for (const [y0, y1, c] of SKIN) k.wall(at, n, -W, W, y0, y1, clip(H, y0, y1), c);
    // 腰帶往中間收成 V 字，貫通門兩旁是白的
    const V = [], out = x => [x, 1.46 - .44 * max(0, 1 - abs(x) / .66) ** 1.7, band[1]]; for (let i = 0; i <= (low ? 12 : 24); i++) V.push(out(-W + 2 * W * i / (low ? 12 : 24))); k.ribbon((x, y) => [x, y, e * (L + .006)], n, V, CREAM);
    k.wall((x, y) => [x, y, e * (L + .012)], n, -.265, .265, 1.55, 2.52, [[0, .40, 2.04, .84]], CREAM); for (const d of sides) k.box(d * .272, 2.03, e * (L + .006), .014, .96, .02, '#cfcabb', PAINT);
    const [door, wind, slot, left] = H; reveal(k, (x, y, t) => [x, y, e * (L + .012 - t)], n, [1, 0, 0], door, .05, CREAM); k.pane([wind[0], wind[2], e * L], [e, 0, 0], n, wind[1], wind[3], .13, BLUE, { gum: BLACK, wide: .034, round: 6 }); k.pane([slot[0], slot[2], e * L], [e, 0, 0], n, slot[1], slot[3], .04, BLUE, { gum: BLACK, wide: .018 }); reveal(k, (x, y, t) => [x, y, e * (L - t)], n, [1, 0, 0], left, .04, CREAM);
    for (const d of sides) k.box(left[0] + d * (left[1] / 2 + .008), mid, e * (L + .008), .035, tall + .05, .02, CREAM, PAINT); for (const y of [sill - .008, head + .008]) k.box(left[0], y, e * (L + .008), left[1] + .05, .035, .02, CREAM, PAINT); k.box(left[0], sill + .05, e * (L - .02), left[1], .10, .02, CREAM, PAINT);
    for (const s of sides) { k.lathe([s * .72, 2.565, e * (L - .01)], [0, 0, e], [[.05, 0], [.05, .025], [.036, .05], [0, .058]], 10, '#e8821e', LENS); k.tube([[s * .29, 1.50, e * (L + .01)], [s * .29, 1.50, e * (L + .06)], [s * .29, 2.34, e * (L + .06)], [s * .29, 2.34, e * (L + .01)]], .015, CREAM, IRON, 6, .03); }
    k.box(0, 1.03, e * (L + .045), .46, .15, .09, BLACK, IRON, .015); for (const x of [-.16, -.05, .06, .17]) k.box(x, 1.03, e * (L + .095), .05, .08, .02, SOOT, IRON);
  }
  // 車頂、簷邊、通風器、車頭的支架燈
  dome(k, { wide: X + .04, end: L + .04, y: eave, rise: CAR.rise, color: DARK, mode: PAINT, out: 1, n: low ? 10 : 20, m: low ? 3 : 6 });
  for (const s of sides) { k.put([[s * (X + .04), eave - .05, -Z], [s * (X + .04), eave - .05, Z], [s * (X + .04), eave, Z], [s * (X + .04), eave, -Z]], [s, 0, 0], DARK); k.put([[s * X, eave - .05, -Z], [s * X, eave - .05, Z], [s * (X + .04), eave - .05, Z], [s * (X + .04), eave - .05, -Z]], [0, -1, 0], DARK); }
  for (const e of sides) { k.put([[-W, eave - .05, e * (L + .04)], [W, eave - .05, e * (L + .04)], [W, eave, e * (L + .04)], [-W, eave, e * (L + .04)]], [0, 0, e], DARK); for (const s of sides) bend(k, s, e, R + .04, W, Z, eave - .05, eave, DARK, 1, low ? 4 : 8); }
  for (let i = 0; i < 5; i++) { const z = -2.7 + i * 1.35; k.box(0, eave + CAR.rise + .03, z, .36, .10, .56, DARK, PAINT, .015); k.box(0, eave + CAR.rise + .085, z, .42, .02, .62, '#1a1d20', PAINT, .006); }
  k.box(0, eave + CAR.rise - .01, 3.84, .42, .05, .08, BLACK, IRON); for (const s of sides) k.tube([[s * .19, eave + CAR.rise, 3.84], [s * .05, eave + CAR.rise + .12, 3.84]], .014, BLACK, IRON, 5); k.light(0, eave + CAR.rise + .19, 3.82, 1, .1, { lit: true, rim: '#c3c8c8', deep: .1 });
}
// 車底：大梁、柴油引擎、銀灰的消音筒、踏階、兩端的排障框
function under(k, N, low, drawgear) {
  k.box(0, .70, 0, 1.96, .07, 2 * L - .3, FRAME, IRON); for (const s of sides) k.box(s * .42, .62, 0, .09, .16, 2 * L - .6, SOOT, IRON);
  k.box(0, .46, .25, 1.2, .36, 1.5, '#2b3033', IRON, .02); for (const s of sides) for (let i = 0; i < (low ? 3 : 6); i++) k.box(s * .61, .46, -.32 + i * 1.14 / (low ? 2 : 5), .03, .26, .05, FRAME, IRON);
  k.lathe([.82, .43, -1.30], [0, 0, 1], [[0, 0], [.1, .01], [.125, .05], [.125, .72], [.1, .76], [0, .77]], N, '#b9bdb9', IRON); k.tube([[.82, .43, -.54], [.82, .44, -.36], [.70, .5, -.26], [.55, .5, -.2]], .035, '#9aa09d', IRON, 8, .08); k.tube([[.82, .43, -1.3], [.82, .38, -1.42], [.92, .30, -1.5]], .03, '#8b908c', IRON, 7, .05);
  k.box(-.78, .50, -.95, .34, .30, .9, SOOT, IRON, .015); k.lathe([-.82, .46, 1.35], [0, 0, 1], [[0, 0], [.13, .01], [.13, .6], [0, .61]], N, '#b0793a', IRON);
  for (const s of sides) for (const z of doors) { k.box(s * .99, .42, z, .22, .035, .58, BLACK, IRON); for (const e of sides) k.box(s * .98, .56, z + e * .27, .04, .28, .03, BLACK, IRON); }
  for (const e of sides) { const z = e * (L + .18); for (const s of sides) { k.box(s * .97, .68, z, .055, .78, .05, BLACK, IRON); k.tube([[s * .97, .92, z], [s * .97, .92, e * (L - .04)]], .022, BLACK, IRON, 6); k.tube([[s * .62, .34, z], [s * .55, .66, e * (L - .1)]], .02, BLACK, IRON, 6); } for (const y of [.33, .50]) k.box(0, y, z, 1.94, .055, .045, BLACK, IRON); drawgear(k, e * L, e, .66); }
}
// 車內：木條地板、兩側沿牆的長條木椅、行李架、兩端的駕駛台。車外從窗戶看進來的，跟坐在車裡看到的是同一套
function inside(k, N, low) {
  const n = low ? 7 : 14, wide = 2 * IN / n; for (let i = 0; i < n; i++) { const x = -IN + (i + .5) * wide; k.put([[x - wide / 2, F, -END], [x + wide / 2, F, -END], [x + wide / 2, F, END], [x - wide / 2, F, END]], [0, 1, 0], PLANK[i * 7 % 3], IRON); if (!low && i) k.box(x - wide / 2, F + .001, 0, .006, .004, 2 * END, '#2f251d', IRON); }
  dome(k, { wide: IN, end: END, y: eave - .03, rise: CAR.rise - .05, color: SKY, mode: IRON, out: -1, n: low ? 8 : 16, m: low ? 3 : 5 });
  for (const s of sides) {
    const m = [-s, 0, 0], at = (z, y) => [s * IN, y, z], D = doors.map(d => [d, LEAF[1], LEAF[2], LEAF[3]]); k.wall(at, m, -Z, Z, F, eave - .02, [...WIN, ...D], TEAL, IRON); for (const h of [...WIN, ...D]) reveal(k, (z, y, t) => [s * (IN + t), y, z], m, [0, 0, 1], h, .05, DEEP);
    for (const [z, w] of WIN) { k.box(s * (IN - .012), sill + .05, z, .024, .10, w, TEAL, IRON); for (const e of sides) k.box(s * (IN - .012), mid, z + e * (w / 2 + .02), .026, tall + .04, .045, TEAL, IRON); }
    for (const [a, b] of spans) { k.box(s * (IN - .02), sill - .02, (a + b) / 2, .055, .045, b - a, TEAL, IRON); k.box(s * (IN - .014), head + .03, (a + b) / 2, .035, .05, b - a, TEAL, IRON); }
    for (const e of sides) bend(k, s, e, END - Z, IN - (END - Z), Z, F, eave - .02, TEAL, -1, 4, IRON);
    for (const d of doors) { for (const e of sides) k.box(s * (IN - .01), 1.75, d + e * gap, .03, 1.56, .04, DEEP, IRON); k.box(s * (IN - .02), 1.42, d + .2, .03, .03, .12, STEEL, IRON); }
    // 長椅：椅面兩塊、前面的立板、直條護牆板當椅背，兩頭各一支圓管扶手
    const [a, b] = CAR.bench, c = (a + b) / 2, l = b - a, x0 = IN - .40; k.box(s * (IN - .20), F + CAR.seat - .018, c, .42, .036, l, TEAL, IRON, .006); k.box(s * (x0 + .035), F + (CAR.seat - .03) / 2, c, .022, CAR.seat - .03, l, DEEP, IRON); for (const z of [a, b]) k.box(s * (IN - .19), F + CAR.seat / 2, z, .36, CAR.seat, .022, DEEP, IRON);
    k.flat([[s * (IN - .055), F + CAR.seat, a], [s * (IN - .055), F + CAR.seat, b], [s * (IN - .016), sill - .04, b], [s * (IN - .016), sill - .04, a]], [-s, .1, 0], TEAL, IRON); if (!low) for (let i = 1; i < 38; i++) { const z = a + l * i / 38; k.flat([[s * (IN - .057), F + CAR.seat, z - .004], [s * (IN - .057), F + CAR.seat, z + .004], [s * (IN - .018), sill - .04, z + .004], [s * (IN - .018), sill - .04, z - .004]], [-s, .1, 0], '#127766', IRON); }
    k.box(s * (IN - .20), F + CAR.seat + .001, a + l * .52, .41, .004, .006, '#127766', IRON); for (const z of [a + .03, b - .03]) k.tube([[s * (x0 + .02), F + CAR.seat, z], [s * (x0 + .02), F + CAR.seat + .30, z], [s * (IN - .02), F + CAR.seat + .30, z]], .016, TEAL, IRON, 7, .09);
    // 行李架：兩支長鐵條，中間一排細條
    for (const x of [IN - .02, IN - .30]) k.box(s * x, 2.40, c, .018, .022, l, DEEP, IRON); const r = low ? 12 : 40; for (let i = 0; i <= r; i++) k.box(s * (IN - .16), 2.40, a + l * i / r, .28, .008, .010, DEEP, IRON); for (let i = 0; i < 5; i++) { const z = a + l * i / 4; k.tube([[s * (IN - .01), 2.34, z], [s * (IN - .16), 2.36, z], [s * (IN - .30), 2.44, z]], .010, DEEP, IRON, 5); }
  }
  // 地板的檢修蓋：黑色角鐵框
  for (const [z, w, l] of [[-1.35, .86, 1.15], [.25, .56, .72], [1.35, .50, .52]]) { for (const s of sides) { k.box(s * w / 2, F + .006, z, .03, .012, l, BLACK, IRON); k.box(0, F + .006, z + s * l / 2, w, .012, .03, BLACK, IRON); } k.box(0, F + .008, z + l * .3, .07, .010, .05, GREY, IRON); }
  for (const e of sides) {
    const f = x => x * e, H = FRONT.map(([x, ...h]) => [f(x), ...h]), w = IN - (END - Z); k.wall((x, y) => [x, y, e * END], [0, 0, -e], -w, w, F, eave - .02, H, TEAL, IRON); for (const h of H) reveal(k, (x, y, t) => [x, y, e * (END + t)], [0, 0, -e], [1, 0, 0], h, .05, DEEP);
    // 貫通門的格子窗
    k.box(0, 2.04, e * (END - .008), .018, .84, .016, CREAM, IRON); for (const y of [1.84, 2.04, 2.24]) k.box(0, y, e * (END - .008), .40, .016, .016, CREAM, IRON); for (const d of sides) k.box(d * .235, 1.75, e * (END - .012), .05, 1.56, .03, DEEP, IRON);
    // 司機背後的半高隔板，旁邊一張短椅
    const back = e * 2.98, x0 = f(.30), x1 = f(IN - .02); k.box((x0 + x1) / 2, F + .48, back, abs(x1 - x0), .96, .03, TEAL, IRON); k.box(x0, F + .48, back + e * .22, .03, .96, .46, TEAL, IRON); for (const x of [.42, .62, .82]) k.box(f(x), F + .48, back - e * .018, .15, .74, .010, DEEP, IRON); k.box((x0 + x1) / 2, F + .975, back, abs(x1 - x0) + .03, .03, .05, DEEP, IRON);
    k.box(f(-.80), F + CAR.seat - .018, e * 3.52, .42, .036, .90, TEAL, IRON, .006); k.box(f(-.62), F + .2, e * 3.52, .022, .38, .90, DEEP, IRON);
    // 駕駛台：灰色斜面儀表板、兩支拉桿、立著的軔機閥，側牆一塊蛋形的手軔機飾板
    const [dx, dz] = CAR.driver, face = e * (END - .30); k.flat([[f(.26), F + .60, e * (END - .42)], [f(.94), F + .60, e * (END - .42)], [f(.94), F + .70, e * (END - .02)], [f(.26), F + .70, e * (END - .02)]], [0, 1, -e * .25], GREY, IRON); k.flat([[f(.26), F + .60, e * (END - .42)], [f(.94), F + .60, e * (END - .42)], [f(.94), F + .54, e * (END - .42)], [f(.26), F + .54, e * (END - .42)]], [0, 0, -e], '#5b6265', IRON); k.box(f(.60), F + .27, e * (END - .22), .62, .54, .34, DEEP, IRON);
    for (const [x, d, r] of [[.72, .14, .06], [.60, .10, .036], [.86, .12, .045]]) k.lathe([f(x), F + .69 - d * .25, e * (END - d)], [0, 1, -e * .25], [[r, 0], [r, .012], [r * .86, .014], [0, .012]], N, i => i > 1 ? '#eceade' : BLACK, IRON); k.box(f(.56), F + .645, e * (END - .24), .13, .01, .16, TEAL, IRON); for (const x of [.53, .59]) k.box(f(x), F + .72, e * (END - .25), .018, .16, .03, TEAL, IRON); for (const [i, c] of ['#c8322a', '#d9a32a', '#2f8f4a', '#2f5fa8'].entries()) k.lathe([f(.42 - i * .035), F + .665, e * (END - .16)], [0, 1, 0], [[.012, 0], [.012, .018], [0, .02]], 7, c, IRON);
    k.lathe([f(.34), F + .58, e * (END - .36)], [0, 1, 0], [[.035, 0], [.05, .05], [.03, .09], [.045, .15], [.03, .19], [.05, .22], [0, .24]], N, TEAL, IRON); k.box(f(.30), F + .80, e * (END - .40), .14, .018, .022, '#b08a3e', IRON);
    const px = f(IN - .02); k.lathe([px, F + .82, e * (dz + .22)], [-Math.sign(px), 0, 0], [[.17, 0], [.17, .035], [.15, .05], [0, .05]], N, TEAL, IRON); k.box(px - Math.sign(px) * .02, F + .50, e * (dz + .22), .05, .5, .15, TEAL, IRON); k.box(px - Math.sign(px) * .07, F + .74, e * (dz + .22), .03, .24, .035, DEEP, IRON); k.lathe([px - Math.sign(px) * .08, F + .63, e * (dz + .22)], [-Math.sign(px), 0, 0], [[.017, 0], [.022, .05], [.014, .10], [0, .105]], 8, '#4a3524', IRON);
    k.box(f(dx), F + .43, e * (dz - .02), .36, .07, .34, '#23282a', IRON, .015); k.box(f(dx), F + .20, e * (dz - .02), .07, .40, .07, SOOT, IRON);
  }
}
const nearParts = (k, N, low) => {
  for (const s of sides) { const n = [s, 0, 0]; for (const d of doors) { for (const e of sides) k.tube([[s * X, 1.18, d + e * .42], [s * (X + .055), 1.18, d + e * .42], [s * (X + .055), 1.95, d + e * .42], [s * X, 1.95, d + e * .42]], .015, CREAM, IRON, 6, .03); k.box(s * (X - .02), 1.42, d - .24, .03, .1, .03, '#b08a3e', IRON); } k.box(s * (X + .012), head + .02, 0, .02, .022, 2 * Z, CREAM, PAINT); }
  for (const e of sides) { const x = e * .53; k.tube([[x, 2.29, e * (L + .03)], [x + e * .05, 1.98, e * (L + .035)]], .007, BLACK, IRON, 4); k.lathe([x, 2.30, e * L], [0, 0, e], [[.018, 0], [.018, .03], [0, .034]], 7, BLACK, IRON); for (let i = 0; i < 6; i++) k.lathe([-.35 + i * .14, .92, e * (L + .002)], [0, 0, e], [[.011, 0], [.008, .008], [0, .01]], 6, '#1d4288', IRON); k.tube([[.3, .74, e * (L + .02)], [.28, .5, e * (L + .15)], [.12, .42, e * (L + .16)]], .018, '#1a1c1d', IRON, 6, .07); }
};
/** base、包裝函式、輪子、轉向架、連結器跟其他糖鐵車共用，由 shed-sugar.mjs 傳進來 */
export const victory = ({ base: common, wrap, wheels, bogie, drawgear, gauge }) => {
  const seats = (() => { const [a, b] = CAR.bench, n = 9; return sides.flatMap(s => Array.from({ length: n }, (_, i) => [s * (IN - .20), a + .28 + (b - a - .56) * i / (n - 1), -s * PI / 2])); })();
  return { ...common, power: false, cab: false, lengthM: 2 * L + .4, bodyLengthM: 2 * L, width: 2 * X, floor: F, roof: eave + CAR.rise, height: 3.2, skin: CREAM, build: wrap(nearParts, (k, N, low) => { shell(k, N, low); under(k, N, low, drawgear); inside(k, N, low); }, [1.35, 3.4, 4.7]), inner: wrap(() => {}, inside, [1.35, 3.4, 4.7]),
    sit: seats, sitY: CAR.seat, sitTo: [CAR.bench[0] - .4, CAR.bench[1] + .4], driver: { x: CAR.driver[0], y: F, z: CAR.driver[1] - .04, hands: [[-.10, .72, .42], [.16, .72, .40]] },
    gear: { key: 'tscvictory', z: [2.85, -2.85], R: .30, axle: .95, rail: gauge, wheels: [1, -1], wheel: wheels(.30, false), make: bogie(.30, .475) }, open: () => ({ doors: [], dw: .8, r: L - .2, glass: [], tall: [] }), cast: [[0, 2 * L, 2.1, .74, eave], [0, 2 * L - .3, 1.7, eave, eave + CAR.rise]], splash: (m, length) => [m - L, m + L, length, eave, eave + CAR.rise], tag: { x: X + .012, y: 1.12, z: -.3, wide: 2.2 } };
};
