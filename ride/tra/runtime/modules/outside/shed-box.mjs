// 臺鐵的箱形機車：E500 電力機車與 R200 柴電機車。兩端都有駕駛室，前窗往後斜，側面是整片平板。
// 尺寸照公開諸元，窗、燈具與分色照實車照片量。不畫鐵路公司的標誌。
import { tools, decals, DECAL, castTruck, sooty, sides, PAINT, IRON, COAL, SOOT, STEEL, WHITE } from './shed-kit.mjs';
import { finish } from './dl39.mjs';
const { max, min } = Math, cutAt = (a, b, cuts) => { const y = [a, ...cuts.filter(c => c > a + .01 && c < b - .01), b]; return y.slice(1).map((v, i) => [y[i], v]); };

// faces：車頭由下往上每一層 [高度, 正面的 z, 正面平的半寬, 轉角接到側面的 z]。side 是側牆的 [上緣, 斜肩內緣, 頂]
const SPEC = {
  e500: { no: 'E514', length: 20.77, L: 9.86, W: 1.38, base: 1.12, roof: [3.42, 1.0, 3.86, 3.93], height: 4.28, skin: '#f06a2e', trim: '#2e3236', lid: '#9faab6',
    faces: [[1.72, 9.74, 1.0, 9.4], [2.58, 9.86, 1.0, 9.47], [3.42, 9.46, 1.0, 9.17], [3.86, 9.25, .98, 9.02]], glass: [0, 1.82, 3.2, .96], window: [8.62, .72, 3.02, .8], door: [7.55, .72], cab: 6.95, truck: { z: 6.1, ax: [1.95, 0, -1.95], R: .462 }, electric: true },
  r200: { no: 'R203', length: 20.01, L: 9.5, W: 1.426, base: 1.18, roof: [3.36, 1.02, 3.82, 3.9], height: 4.08, skin: '#173660', trim: '#f2f3f1', lid: '#173660',
    faces: [[1.18, 9.42, 1.16, 9.2], [2.5, 9.5, 1.16, 9.26], [3.36, 9.135, 1.12, 8.98], [3.82, 8.94, .99, 8.76]], glass: [0, 1.9, 3.06, .94], window: [8.3, .82, 2.86, .78], door: [7.25, .7], cab: 6.65, truck: { z: 5.9, ax: [1.75, 0, -1.75], R: .457 } },
};

function body(S) {
  const { L, W, base, roof: [eave, T, top, crown], faces, skin, trim, lid } = S, E = !!S.electric, reach = [1.55, 4.4, L + .6], black = '#15191d', shell = E ? skin : trim;
  const zAt = y => { for (let i = 1; i < faces.length; i++) if (y <= faces[i][0] + 1e-6) { const [a, p] = faces[i - 1], [b, q] = faces[i]; return p + (q - p) * (y - a) / (b - a); } return faces.at(-1)[1]; }, half = y => y <= eave ? W : W + (T - W) * (y - eave) / (top - eave);
  const bodyTone = (z, y) => { if (E) return y < base + .16 ? trim : skin; if (Math.abs(z) > S.cab) return y < base + .12 ? skin : trim; return y > 3.02 || y < 1.82 && (y > 1.52 || y < base + .12) ? trim : skin; };
  return (g, c, fine, low) => {
    const from = g.p.length / 3, k = tools(g, low), N = low ? 10 : 20, [sx, sw, sy, sh] = S.window, [dz, dw] = S.door, tilt = k.unit([0, -(zAt(top) - zAt(2.6)) / (top - 2.6), 1]), up = [0, tilt[2], -tilt[1]];
    if (!fine) {
      // 側牆：分高度上色，兩端各一扇駕駛室側窗和一扇門
      const levels = E ? [base, base + .16, eave] : [base, base + .12, 1.52, 1.82, 3.02, eave], zs = [-1, 1].flatMap(e => [e * S.cab]), z1 = y => { for (let i = 1; i < faces.length; i++) if (y <= faces[i][0] + 1e-6) { const [a, , , p] = faces[i - 1], [b, , , q] = faces[i]; return p + (q - p) * (y - a) / (b - a); } return faces.at(-1)[3]; };
      for (const s of sides) {
        const holes = sides.flatMap(e => [[e * sx, sw, sy, sh], [e * dz, .4, sy + .04, .62]]), end = faces.at(-2)[3] - .02;
        // 側牆到車頭轉角之間的斜邊
        for (const e of sides) for (let i = 1; i < faces.length - 1; i++) for (const [p, q] of cutAt(faces[i - 1][0], faces[i][0], E ? [base + .16] : [base + .12, 1.52, 1.82, 3.02])) k.flat([[s * W, p, e * end], [s * W, q, e * end], [s * W, q, e * z1(q)], [s * W, p, e * z1(p)]], [s, 0, 0], bodyTone(end, (p + q) / 2));
        for (const [a, b] of [[-end, -S.cab], [-S.cab, S.cab], [S.cab, end]]) for (let i = 1; i < levels.length; i++) { const [p, q] = [levels[i - 1], levels[i]], cut = holes.filter(h => h[0] > a && h[0] < b).map(([z, w, y, h]) => { const lo = max(p, y - h / 2), hi = min(q, y + h / 2); return hi > lo ? [z, w, (lo + hi) / 2, hi - lo] : null; }).filter(Boolean); k.wall((z, y) => [s * W, y, z], [s, 0, 0], a, b, p, q, cut, bodyTone((a + b) / 2, (p + q) / 2)); }
        for (const [z, w, y, h] of holes) k.pane([s * W, y, z], [0, 0, 1], [s, 0, 0], w, h, .06, shell, { gum: black, wide: .035 });
        // 斜肩：電力機車的駕駛室一段是深色，中間是灰色艙蓋
        const slope = k.unit([s * (top - eave), W - T, 0]), n = 14, e1 = faces.at(-1)[3]; for (const e of sides) k.flat([[s * W, eave, e * e1], [s * W, eave, e * faces.at(-2)[3]], [s * T, top, e * e1]], slope, trim); for (let i = 0; i < n; i++) { const a = -e1 + 2 * e1 * i / n, b = -e1 + 2 * e1 * (i + 1) / n, dark = E && Math.abs((a + b) / 2) > S.cab - .3, col = dark ? trim : E ? lid : Math.abs((a + b) / 2) > S.cab ? trim : lid; k.put([[s * W, eave, a], [s * W, eave, b], [s * T, top, b], [s * T, top, a]], slope, col); k.put([[s * T, top, a], [s * T, top, b], [0, crown, b], [0, crown, a]], k.unit([s * (crown - top), T, 0]), col); }
      }
      if (E) for (const s of sides) for (const e of sides) for (const [p, q, col] of [[base, base + .16, trim], [base + .16, faces[0][0], skin]]) k.flat([[s * W, p, e * (faces.at(-2)[3] - .02)], [s * W, q, e * (faces.at(-2)[3] - .02)], [s * W, q, e * faces[0][3]], [s * W, p, e * faces[0][3]]], [s, 0, 0], col);
      for (const e of sides) front(k, S, e, { zAt, half, tilt, up, black, shell, N, low });
      // 底盤、器材箱、轉向架上方的陰影
      k.box(0, base - .1, 0, 2 * W - .1, .2, 2 * L - .7, COAL, IRON, .01); k.box(0, base - .32, 0, 1.7, .3, 2 * L - 1, SOOT, IRON);
      const room = S.truck.z - S.truck.ax[0] - .9; for (const s of sides) for (const [a, b] of E ? [[-room, -room * .4], [-room * .34, room * .3], [room * .36, room]] : [[-room * .95, room * .95]]) k.box(s * (E ? 1.02 : .95), base - .5, (a + b) / 2, E ? .62 : .8, .62, b - a, '#262b2e', IRON, .04); k.box(0, base - .55, 0, 1.3, .55, room * 1.8, SOOT, IRON);
      roofs(k, S, N, low); return finish(g, c, from, k.thin, false, reach);
    }
    for (const s of sides) for (const e of sides) {
      const n = [s, 0, 0]; for (const d of sides) k.seam([s * W, base + .1, e * dz + d * dw / 2], [s * W, eave - .06, e * dz + d * dw / 2], n, .016, '#1d1f21'); for (const y of [base + .1, eave - .06]) k.seam([s * W, y, e * dz - dw / 2], [s * W, y, e * dz + dw / 2], n, .012, '#1d1f21');
      for (const d of sides) k.grab([s * W, base + .16, e * dz + d * (dw / 2 + .11)], [s * W, base + 1.75, e * dz + d * (dw / 2 + .11)], n, .06, .017); k.box(s * (W + .014), 2.2, e * dz - dw / 2 + .1, .028, .14, .06, STEEL, 1);
      for (let i = 0; i < 3; i++) k.box(s * (W - .12), .42 + i * .25, e * dz, .26, .035, .5, '#33393c', IRON); for (const d of sides) k.box(s * (W - .1), .72, e * dz + d * .26, .2, .72, .025, COAL, IRON);
      k.tube([[s * W, 3.3, e * (sx + .5)], [s * (W + .14), 3.3, e * (sx + .52)], [s * (W + .14), 2.72, e * (sx + .52)]], .012, SOOT, IRON, 5, .04); k.box(s * (W + .15), 2.95, e * (sx + .52), .05, .42, .16, SOOT, IRON, .015);
      // 前窗雨刷
      const at = (x, y) => [x, y, e * (zAt(y) + .03)]; k.tube([at(s * .5, 2.63), at(s * .34, 2.74), at(s * -.18, 2.9)], .01, SOOT, IRON, 4); k.tube([at(s * .02, 2.86), at(s * -.42, 2.98)], .013, SOOT, IRON, 4);
    }
    if (!low) for (const s of sides) { const n = [s, 0, 0], span = S.cab - .1; if (E) for (let i = -3; i <= 3; i++) k.seam([s * W, base + .16, i * span / 3.4], [s * W, eave - .02, i * span / 3.4], n, .008, '#a8481c'); else { for (let i = -4; i <= 4; i++) k.seam([s * W, 1.82, i * span / 4.4], [s * W, 3.02, i * span / 4.4], n, .012, '#0b1626'); for (const [z, w] of [[-4.6, 1.3], [-2.9, 1.3], [3.7, 1.2]]) for (let i = 0; i < 13; i++) k.seam([s * W, 1.96 + i * .075, z - w / 2], [s * W, 1.96 + i * .075, z + w / 2], n, .03, '#0b1626'); } }
    finish(g, c, from, k.thin, true, reach);
  };
}

// 一端的車頭：一層層斜面、前窗、燈組、下面的連結器與排障板
function front(k, S, e, { zAt, half, tilt, up, black, shell, N, low }) {
  const { faces, W, trim, skin } = S, E = !!S.electric, n0 = [0, tilt[1], e * tilt[2]], [gx, gw, gy, gh] = S.glass, tone = i => E ? i ? trim : skin : i ? trim : trim, ZF = (x, y) => [e * x, y, e * zAt(y)], u = [e, 0, 0], U = [up[0], up[1], e * up[2]];
  for (let i = 1; i < faces.length; i++) {
    const [y0, p0, a0, q0] = faces[i - 1], [y1, p1, a1, q1] = faces[i], col = tone(i - 1), n = k.unit([0, (p0 - p1) / (y1 - y0), e]);
    if (i === 1) k.wall((x, y) => [x, y, e * (p0 + (p1 - p0) * (y - y0) / (y1 - y0))], n, -a0, a0, y0, y1, [], col);
    for (const s of sides) k.flat([[s * a0, y0, e * p0], [s * half(y0), y0, e * q0], [s * half(y1), y1, e * q1], [s * a1, y1, e * p1]], [s, .1, e], col);
  }
  // 前窗那一整片斜面留洞，外圍是深色面罩
  const lo = faces[1][0], hi = faces.at(-1)[0], a = faces[1][2], mask = E ? trim : black; k.wall((x, y) => [x, y, e * zAt(y)], n0, -faces.at(-1)[2], faces.at(-1)[2], lo, hi, [[0, gw, gy, gh * up[1]]], mask); for (const s of sides) k.flat([[s * faces.at(-1)[2], lo, e * zAt(lo)], [s * a, lo, e * zAt(lo)], [s * faces.at(-2)[2], faces.at(-2)[0], e * zAt(faces.at(-2)[0])], [s * faces.at(-1)[2], hi, e * zAt(hi)]], [0, .3, e], mask);
  k.pane([0, gy, e * zAt(gy)], u, n0, gw, gh, .14, mask, { gum: black, wide: .03, up: U });
  const [, , aT, qT] = faces.at(-1), crown = S.roof[3]; for (const s of sides) k.flat([[0, hi, e * zAt(hi)], [s * aT, hi, e * zAt(hi)], [s * half(hi), hi, e * qT], [0, crown, e * qT]], [0, 1, .3 * e], E ? trim : trim);
  k.decal([e * -.62, hi - .075, e * (zAt(hi - .075) + .006)], u, n0, .34, .1, DECAL.glass, IRON);
  const zl = e * (zAt(2.1) + .004);
  if (E) {
    // 面罩下緣兩角收圓：補回車身色
    for (const s of sides) for (let i = 0; i < 4; i++) { const t = v => { const q = v * Math.PI / 2; return [1 - Math.sin(q), 1 - Math.cos(q)]; }, [p, r] = [t(i / 4), t((i + 1) / 4)], P = ([x, y]) => { const Y = lo + y * .34, m = 1 - x * .55, f = (Y - lo) / (faces[2][0] - lo), A = [s * (a + (half(Y) - a) * m), Y, e * ((faces[1][1] + (faces[2][1] - faces[1][1]) * f) + ((faces[1][3] + (faces[2][3] - faces[1][3]) * f) - (faces[1][1] + (faces[2][1] - faces[1][1]) * f)) * m + .008)]; return A; }, C = P([0, 0]); k.flat([C, P(p), P(r)], [s, .3, e], skin); }
    for (const s of sides) { k.box(s * .8, 2.14, zl, .52, .27, .05, black, PAINT, .02); k.light(s * .93, 2.14, zl + e * .02, e, .092, { lit: e > 0, rim: '#c9cdca', deep: .03 }); k.light(s * .69, 2.14, zl + e * .02, e, .08, { rim: '#8d9498', glass: '#8a1a18', deep: .03 }); }
    for (const s of sides) k.light(s * .1, S.roof[3] + .02, e * (faces.at(-1)[3] - .02), e, .075, { lit: e > 0, rim: '#d2d5d0', deep: .06 }); k.box(0, S.roof[3] + .01, e * (faces.at(-1)[3] - .12), .46, .2, .3, trim, PAINT, .03);
    // 下巴兩側的車身色護板，中間露出連結器與管線
    for (const s of sides) k.box(s * 1.2, 1.42, e * (faces[0][3] + .04), .34, .62, .5, skin, PAINT, .05); k.box(0, 1.4, e * (faces[0][1] - .5), 2.1, .66, .3, SOOT, IRON); k.box(0, 1.68, e * (faces[0][1] - .1), 1.96, .06, .3, SOOT, IRON);
    for (const s of sides) for (const [x, c] of [[.5, '#2d5f8e'], [.66, SOOT], [.82, '#2a2f32']]) k.tube([[s * x, 1.6, e * (faces[0][1] - .2)], [s * x, 1.45, e * faces[0][1]], [s * (x + .05), .98, e * (faces[0][1] + .05)], [s * (x - .05), .8, e * (faces[0][1] - .06)]], .026, c, IRON, low ? 5 : 7, .1);
  } else {
    // 斜角的黑框燈組、車頭下方的散熱格柵、上緣中央的燈箱
    for (const s of sides) { k.flat([[s * .62, 1.98, zl + e * .006], [s * 1.12, 2.06, zl + e * .006], [s * 1.12, 1.8, zl + e * .006], [s * .7, 1.76, zl + e * .006]], [0, 0, e], black); k.light(s * .96, 1.92, zl, e, .085, { lit: e > 0, deep: .025 }); k.light(s * .78, 1.89, zl, e, .062, { rim: '#6d7478', glass: '#8a1a18', deep: .025 }); }
    k.box(0, 1.48, e * (zAt(1.48) - .02), 1.36, .46, .08, black, PAINT, .02); for (let i = 0; i < 7; i++) k.box(0, 1.3 + i * .06, e * (zAt(1.48) + .024), 1.28, .022, .02, '#3a4146', IRON);
    k.box(0, hi - .04, e * (zAt(hi - .04) - .05), .52, .17, .16, black, PAINT, .02); for (const s of sides) k.light(s * .12, hi - .04, e * (zAt(hi - .04) + .02), e, .062, { lit: e > 0, rim: '#c9cdca', deep: .03 });
  }
  // 連結器、軟管與排障板
  const z = e * (faces[0][1] - .05), z9 = E ? .5 : .62; k.box(0, z9 + .27, z - e * .2, 2.4, .32, .3, COAL, IRON, .02); k.coupler(z, e, .88); for (const s of sides) { k.hose(s * .45, z, e); const P = [[0, z9, z + e * .16], [s * 1.2, z9, z - e * .06], [s * 1.26, .14, z], [0, .14, z + e * .28]]; k.flat(P, [0, .2, e], E ? '#6b7278' : SOOT, IRON); k.flat(P.map(([x, y, q]) => [x, y, q - e * .03]), [0, 0, -e], SOOT, IRON); }
}

// 車頂的艙蓋、集電弓（電力）與排氣管、風扇（柴電）
function roofs(k, S, N, low) {
  const top = S.roof[3], E = !!S.electric, lid = E ? '#9faab6' : S.lid;
  if (E) {
    for (const [z, l] of [[-2.9, 2.5], [0, 2.7], [2.9, 2.5]]) { k.box(0, top + .035, z, 1.7, .11, l, lid, PAINT, .03); for (const s of sides) k.decal([s * .4, top + .094, z], [1, 0, 0], [0, 1, 0], .66, l - .5, DECAL.mesh, IRON); }
    for (const [z, up, e] of [[5.35, .3, 1], [-5.35, 1.02, -1]]) arm(k, top, z, up, e, low);
    for (const z of [-4.35, 4.35]) for (const s of sides) insulator(k, s * .55, top, z, low);
  } else {
    k.box(0, top + .07, 1.6, 1.5, .18, 4.2, lid, PAINT, .05); k.box(.1, top + .2, 1.9, .5, .16, .9, '#2b2f32', IRON, .02); k.lathe([.1, top + .28, 1.9], [0, 1, 0], [[.1, 0], [.1, .14], [.08, .14], [.07, .04]], N, '#1a1c1e', IRON);
    for (const z of [-3.1, -4.4, -5.7]) { k.lathe([0, top - .01, z], [0, 1, 0], [[.56, 0], [.56, .08], [.51, .09], [.5, .05]], low ? 14 : 30, '#6d757a', IRON); k.decal([0, top + .052, z], [1, 0, 0], [0, 1, 0], 1.0, 1.0, DECAL.fan, IRON); }
  }
}
function insulator(k, x, y, z, low) { k.lathe([x, y, z], [0, 1, 0], low ? [[.05, 0], [.05, .2]] : Array.from({ length: 9 }, (_, i) => [i % 2 ? .07 : .04, i * .026]), low ? 6 : 10, '#a5705a', PAINT); }
// 單臂集電弓：四個礙子撐著底框，下臂往一端、上臂折回來，上面是集電舟
export function arm(k, y, z, h, e, low) {
  const b = y + .22, up = b + .12 + h * .52, hi = b + .16 + h, N = low ? 5 : 8, iron = '#3b4246'; for (const s of sides) for (const d of sides) insulator(k, s * .5, y, z + d * .42, low);
  k.box(0, b, z, 1.1, .05, .06, iron, IRON); for (const s of sides) k.box(s * .5, b, z, .05, .05, .95, iron, IRON); for (const d of sides) k.box(0, b, z + d * .44, 1.05, .05, .05, iron, IRON);
  const reach = Math.sqrt(max(.05, 1.35 ** 2 - (h * .52) ** 2)), knee = [0, up, z + e * reach - e * .4], head = [0, hi, z + e * (reach - .4) - e * Math.sqrt(max(.05, 1.4 ** 2 - (h * .5) ** 2))];
  k.tube([[0, b + .04, z - e * .4], knee], .04, iron, IRON, N); for (const s of sides) k.tube([knee, [s * .28, hi - .04, head[2]]], .022, iron, IRON, N); k.tube([[0, b + .04, z - e * .15], [0, up - .1, knee[2] - e * .1]], .016, iron, IRON, 5);
  for (const d of [-.16, .16]) k.tube([[-.8, hi - .13, head[2] + d], [-.62, hi, head[2] + d], [.62, hi, head[2] + d], [.8, hi - .13, head[2] + d]], .022, '#4a3f36', IRON, N, .08); for (const s of sides) k.box(s * .3, hi - .03, head[2], .04, .03, .36, iron, IRON);
}

const make = id => { const S = SPEC[id], [sx, sw, sy, sh] = S.window, [dz] = S.door, t = S.truck, gy = S.glass[2], zW = S.faces.at(-1)[1], d = zW - S.cab - .05;
  const HOOD = { z: S.cab + .05 + d / 2, w: S.W * 2 - .05, d, lo: S.base + .16, hi: S.roof[0], floor: S.base + .5, twin: true, side: [sx, sw, sy, sh], sides: [[dz, .4, sy + .04, .62], [sx, sw, sy, sh]], ends: [[0, S.glass[1], gy, S.glass[3]]], rear: [], y: gy, h: S.glass[3] };
  const spec = { lengthM: S.length, bodyLengthM: 2 * S.L, width: S.W * 2, roof: S.roof[3], height: S.height, skin: S.skin, band: S.trim, accent: S.trim, lid: S.lid, nose: 0, belts: [], pantograph: false, build: body(S), hood: HOOD, no: S.no, mask: decals({ skin: S.electric ? S.skin : S.trim, letter: S.electric ? WHITE : S.skin }),
    gear: { z: [t.z, -t.z], R: t.R, axle: t.ax[0] * 2, rail: 1.067, three: true, make: castTruck(t.ax, t.R, 1.067 / 2), tone: sooty }, tag: { x: S.W + .012, y: S.electric ? 2.45 : 2.45, z: 0, wide: 2.8 }, cast: [[0, 2 * S.L - .5, S.W * 2 - .1, .5, S.roof[2]]], splash: (mid, length) => [mid - S.L, mid + S.L, length, S.roof[3], S.roof[3]] };
  return spec; };
// E500 前後拉推拉式自強號客車（不是另一台機車），所以最後一節換成客車的規格；R200 後面是莒光號客車
const COACH = { power: false, cab: false, nose: 0, roof: 3.69, floor: .91, lengthM: 20.3, bodyLengthM: 19.74, nd: 2, nw: 7, pantograph: false };
export const boxes = { e500: (s => p => p.i === 0 ? s : p.power ? COACH : {})(make('e500')), r200: (s => p => p.i ? {} : s)(make('r200')) };
