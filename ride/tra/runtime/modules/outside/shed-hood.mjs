// 臺鐵的罩式柴電機車：R20、R100、R150、R180 與調車用的 DHL100。尺寸照公開諸元，門窗、燈具、腰帶照實車照片量。
// 同一套畫法、每款一張尺寸表：台框與走道、前後引擎蓋、凸在中間的駕駛室。不畫鐵路公司的標誌。
import { tools, thick, decals, DECAL, castTruck, sooty, sides, PAINT, IRON, COAL, SOOT, STEEL, GUM, RAIL, ORANGE, CREAM, ROOF } from './shed-kit.mjs';
import { finish } from './dl39.mjs';
const { abs, max, min, hypot } = Math, ease = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); }, SEAM = '#8e3514', PLOW = '#474f56';

// ── 尺寸表。z 往車頭；窗是 [中心, 寬, 中心高, 高] ──
const roofLine = (W, eave, T, hi) => [[W, eave], [T, hi], [0, hi]];
const G22 = { // R100 那一族：矮短鼻、駕駛室前緣有燈與號碼燈箱、長引擎室
  L: 7.4, deck: 1.5, band: [2.3, 2.43], drop: [-2.3, -4.1], cab: { z: 3.75, d: 2.3, w: 2.8, eave: 3.42, hi: 3.92, line: roofLine(1.4, 3.42, .98, 3.92) },
  nose: { X: .97, b: 6.72, y1: 2.72, r: [.2, .16], point: .17 }, tail: { X: .92, b: -6.72, y1: 3.74, r: [.3, .2] },
  side: [[3.62, .52, 3.06, .56], [4.24, .52, 3.06, .56]], ends: [[-1.15, .32, 2.95, .7], [-.45, .66, 3.07, .47], [.45, .66, 3.07, .47], [1.15, .32, 2.95, .7]], rear: [[-1.17, .3, 3, .56], [1.17, .3, 3, .56]],
  truck: { z: 4.45, ax: [1.6, 0, -1.6], R: .457 }, tank: [0, 3.1], fans: [-5.0, -6.05], grille: [-5.55, 1.7], stacks: [-.9], doors: [1.95, -4.3, .62],
};
const SPEC = {
  r100: { ...G22, no: 'R126', length: 15.8, width: 2.8 },
  r150: { ...G22, no: 'R158', L: 7.27, length: 15.507, width: 2.819, tail: { ...G22.tail, b: -6.6 }, nose: { ...G22.nose, b: 6.6 }, grille: [-5.35, 1.9], fans: [-4.85, -5.9], filter: true },
  r180: { ...G22, no: 'R182', L: 7.7, length: 16.38, width: 2.819, cab: { ...G22.cab, z: 4.0, hi: 3.975, line: roofLine(1.4, 3.42, .98, 3.975) }, side: [[3.87, .52, 3.06, .56], [4.49, .52, 3.06, .56]], nose: { ...G22.nose, b: 7.02 }, tail: { ...G22.tail, b: -7.02 }, truck: { ...G22.truck, z: 4.7 }, grille: [-5.75, 1.9], fans: [-5.25, -6.3], cooler: true, filter: true, doors: [2.2, -4.5, .62], drop: [-2.5, -4.3] },
  // R20：短鼻跟引擎室一樣高，燈與號碼燈箱都在短鼻正面，駕駛室只從兩旁看得到前方
  r20: { no: 'R42', L: 6.62, length: 14.226, width: 2.787, deck: 1.42, band: [2.2, 2.32], drop: [-1.6, -3.2], cab: { z: 2.15, d: 2.2, w: 2.78, eave: 3.18, hi: 3.665, line: roofLine(1.39, 3.18, 1.0, 3.665) },
    nose: { X: .9, b: 5.95, y1: 3.45, r: [.24, .17], point: 0 }, tail: { X: .9, b: -5.95, y1: 3.45, r: [.28, .18] }, high: true,
    side: [[2.35, 1.06, 2.84, .58]], ends: [[-1.14, .34, 2.76, .66], [1.14, .34, 2.76, .66]], rear: [[-1.14, .34, 2.76, .66], [1.14, .34, 2.76, .66]],
    truck: { z: 3.85, ax: [1.55, 0, -1.55], R: .457 }, tank: [0, 2.3], fans: [-4.35, -5.3], grille: [-4.95, 1.5], stacks: [-.8], doors: [.6, -3.9, .6], noseDoor: 4.75 },
  // DHL100：液力傳動的調車機車，駕駛室在中段偏一端、圓弧屋頂，兩端都有 V 字，頭燈在端樑上
  dhl100: { no: 'DHL108', L: 6.5, length: 14.0, width: 2.8, deck: 1.24, band: [2.28, 2.43], drop: null, cab: { z: 1.5, d: 2.15, w: 2.8, eave: 3.38, hi: 3.92, line: [[1.4, 3.38], [1.37, 3.52], [1.24, 3.68], [.95, 3.82], [.5, 3.9], [0, 3.92]], round: true },
    nose: { X: .98, b: 5.85, y1: 2.95, r: [.1, .08], point: 0 }, tail: { X: .98, b: -5.85, y1: 2.95, r: [.1, .08] }, shunter: true,
    side: [[1.5, 1.86, 2.95, .72]], ends: [[-1.17, .32, 2.9, .76], [-.44, .66, 3.17, .34], [.44, .66, 3.17, .34], [1.17, .32, 2.9, .76]], rear: [[-1.17, .32, 2.9, .76], [-.44, .66, 3.17, .34], [.44, .66, 3.17, .34], [1.17, .32, 2.9, .76]],
    truck: { z: 3.75, ax: [1.05, -1.05], R: .43 }, tank: [-.1, 2.6], fans: [-4.3], grille: [-4.6, 1.7], stacks: [.15], doors: [.1, -3.5, .72] },
};

const wing = ([lo, hi], foot) => t => t == null ? [lo, hi] : [lo - (lo - foot) * t ** 1.45, hi - (hi - foot - .02) * t ** 2.1]; // 腰帶在端面往中間收成 V

function body(S) {
  const { L, deck, cab: K, nose, tail, band, truck } = S, X = 1.37, W = K.w / 2, back = K.z - K.d / 2, face = K.z + K.d / 2, N0 = { ...nose, a: face, y0: deck, corner: S.shunter ? .06 : .13 }, T0 = { ...tail, a: back, y0: deck, corner: S.shunter ? .06 : .13 }, reach = [1.55, 4.2, L + .6];
  const foot = deck + (S.shunter ? .12 : .26), top = [deck - .02, .5];
  return (g, c, fine, low) => {
    const from = g.p.length / 3, k = tools(g, low), N = low ? 10 : 20;
    if (!fine) {
      // 引擎蓋與短鼻、腰帶
      for (const o of [N0, T0]) k.hull({ ...o, layers: [[9, ORANGE]], roof: o === T0 || S.high || S.shunter ? ROOF : null });
      k.around(N0, (z, t) => wing(band, foot)(t), CREAM);
      if (S.drop) { const [z0, z1] = S.drop, lo = z => band[0] - (band[0] - deck - .01) * ease((z0 - z) / (z0 - z1)); k.around(T0, z => [lo(z), lo(z) + band[1] - band[0]], CREAM); } else k.around(T0, (z, t) => wing(band, foot)(t), CREAM);
      cabin(k, S, W, back, face, low);
      // 台框、走道、端樑
      k.box(0, deck - .13, 0, 2 * X, .26, 2 * L, COAL, IRON, .012); k.box(0, deck + .004, 0, 2 * X - .06, .012, 2 * L - .06, '#2e3437', IRON); k.box(0, deck - .36, 0, 1.7, .3, 2 * L - .3, SOOT, IRON);
      for (const e of sides) {
        const z = e * (L + .02), h = top[0] - top[1]; k.box(0, (top[0] + top[1]) / 2, z, 2.74, h, .1, COAL, IRON, .01); k.decal([0, (top[0] + top[1]) / 2, z + e * .052], [e, 0, 0], [0, 0, e], 2.72, h - .02, DECAL.hazard, IRON);
        // 排障鋼板：中間往前、下緣外推
        for (const s of sides) { const P = [[0, top[1] + .03, z + e * .2], [s * 1.2, top[1] + .03, z + e * .02], [s * 1.28, .15, z + e * .1], [0, .15, z + e * .34]]; k.flat(P, [0, .2, e], PLOW, IRON); k.flat(P.map(([x, y, q]) => [x, y, q - e * .03]), [0, 0, -e], SOOT, IRON); }
        k.coupler(z + e * .04, e, .86); for (const s of sides) k.hose(s * .52, z + e * .04, e);
        // 四角的踏階
        for (const s of sides) { const q = e * (L - .36); k.box(s * 1.1, (deck + .3) / 2 - .06, q, .03, deck - .5, .56, SOOT, IRON); for (const d of sides) k.box(s * 1.25, (deck + .3) / 2 - .04, q + d * .29, .28, deck - .42, .03, COAL, IRON); for (let i = 0; i < 3; i++) k.box(s * 1.25, .36 + i * (deck - .5) / 3, q, .28, .035, .56, '#33393c', IRON); }
      }
      // 油箱與兩側的風缸
      const [tz, tl] = S.tank; k.box(0, deck - .74, tz, 2.46, .66, tl, '#1f2426', IRON, .14); for (const s of sides) { k.lathe([s * 1.2, deck - .33, tz - tl / 2 - .1], [0, 0, 1], [[0, 0], [.09, .03], [.13, .1], [.13, tl + .1], [.09, tl + .17], [0, tl + .2]], N, '#262c2f', IRON); }
      endings(k, S, N, low); return finish(g, c, from, k.thin, false, reach);
    }
    details(k, S, W, back, face, low); finish(g, c, from, k.thin, true, reach);
  };
}

// 駕駛室：留窗洞的牆、斜角或圓弧屋頂、四面的窗
function cabin(k, S, W, back, face, low) {
  const { deck, band, cab: K, nose, tail } = S, line = K.line, lid = S.shunter ? '#c9ced0' : ROOF, over = K.round ? .16 : .05, a = back - over, b = face + over;
  for (const s of sides) {
    k.wall((z, y) => [s * W, y, z], [s, 0, 0], back, face, deck, K.eave, S.side, ORANGE);
    for (const [z, w, y, h] of S.side) k.pane([s * W, y, z], [0, 0, 1], [s, 0, 0], w, h, S.shunter ? .03 : .05, ORANGE, S.shunter ? { gum: '#b9bfc0', wide: .035, round: 1 } : {});
    if (S.shunter) for (const d of [-.31, .31]) k.box(s * (W + .002), S.side[0][2], S.side[0][0] + d, .02, S.side[0][3] - .06, .045, '#b9bfc0', 1);
    k.ribbon((z, y) => [s * (W + .007), y, z], [s, 0, 0], [[back, ...band], [face, ...band]], CREAM); for (const [z, e, o] of [[face, 1, nose], [back, -1, tail]]) k.put([[s * (o.X + .01), band[0], z + e * .007], [s * W, band[0], z + e * .007], [s * W, band[1], z + e * .007], [s * (o.X + .01), band[1], z + e * .007]], [0, 0, e], CREAM);
    k.decal([s * (W + .006), (deck + band[0]) / 2 + .02, S.cab.z - .1], [0, 0, -s], [s, 0, 0], S.shunter ? .86 : .74, .3, DECAL.side, PAINT);
  }
  for (const [z, e, holes] of [[face, 1, S.ends], [back, -1, S.rear]]) {
    k.wall((x, y) => [x, y, z], [0, 0, e], -W, W, deck, K.eave, holes, ORANGE); for (const [x, w, y, h] of holes) k.pane([x, y, z], [e, 0, 0], [0, 0, e], w, h, min(.09, h * .2), ORANGE);
    for (let i = 1; i < line.length; i++) { const [x0, y0] = line[i - 1], [x1, y1] = line[i]; if (y1 - y0 < .001) continue; k.put([[-x0, y0, z], [x0, y0, z], [x1, y1, z], [-x1, y1, z]], [0, 0, e], ORANGE); }
  }
  // 屋頂：薄簷往前後伸出去
  const top = thick(line, .028); for (const s of sides) k.eave(s, line, top, a, b, K.round ? lid : ORANGE);
  for (const s of sides) for (let i = 1; i < line.length; i++) { const [x0, y0] = line[i - 1], [x1, y1] = line[i], l = hypot(x1 - x0, y1 - y0), n = [s * (y1 - y0) / l, (x0 - x1) / l, 0], P = z => [top[i - 1], top[i]].map(([x, y]) => [s * x, y, z]), M = 3; for (let j = 0; j < M; j++) { const p = P(a + (b - a) * j / M), q = P(a + (b - a) * (j + 1) / M); k.put([p[0], q[0], q[1], p[1]], n, K.round || i > 1 ? lid : ORANGE); }
    for (const [z, e] of [[a, -1], [b, 1]]) { const [p, q] = P(z); k.put([p, q, [q[0], q[1] - .05, z], [p[0], p[1] - .05, z]], [0, 0, e], K.round || i > 1 ? lid : ORANGE); } k.put([[s * x0, y0 - .012, face], [s * x0, y0 - .012, b], [s * x1, y1 - .012, b], [s * x1, y1 - .012, face]], [0, -1, 0], SOOT, IRON); }
  k.box(0, line.at(-1)[1] + .05, K.z - .2, .9, .07, .8, lid, PAINT, .012);
}

// 前後端的燈、號碼燈箱、標誌燈，車頂的風扇與排氣管，兩側散熱網
function endings(k, S, N, low) {
  const { cab: K, nose, tail, L, deck, band } = S, face = K.z + K.d / 2, back = K.z - K.d / 2, board = (x, y, z, e, w = .5) => { k.box(x, y, z + e * .012, w + .02, .235, .04, SOOT, IRON, .01); k.decal([x, y, z + e * .034], [e, 0, 0], [0, 0, e], w, .215, DECAL.board); };
  const pair = (y, z, e, gap = .105) => { for (const d of sides) k.light(0, y + d * gap, z, e, .082, { lit: e > 0 && d < 0 || e > 0, rim: '#d2d5d0', deep: .06 }); };
  const front = nose.b + (nose.point || 0);
  if (S.shunter) {
    for (const [z, e] of [[nose.b, 1], [tail.b, -1]]) { board(0, 2.66, z, e, .62); for (const s of sides) { k.light(s * .62, deck - .2, e * (L + .07), e, .1, { lit: e > 0, rim: '#c9cdca', deep: .09 }); k.marker(s * 1.02, deck - .2, e * (L + .07), e, .075, '#7a1a16'); } }
    // 長的那端車頂上另有一座雙燈
    const z = tail.b + .22; k.box(0, 3.14, z, .86, .38, .3, '#5f666b', PAINT, .05); for (const s of sides) k.light(s * .2, 3.15, z - .15, -1, .13, { deep: .03 });
  } else {
    if (S.high) { pair(2.98, front, 1); for (const s of sides) { board(s * .46, 2.98, front, 1); k.marker(s * .7, 3.2, front, 1, .055, '#5e1512'); } }
    else { pair(3.63, face + .005, 1); for (const s of sides) { board(s * .47, 3.62, face + .005, 1, .52); k.marker(s * .8, 2.4, nose.b + .03, 1, .07, '#5e1512'); } }
    const y = S.high ? 2.98 : 3.28; pair(y, tail.b, -1); for (const s of sides) { board(s * .47, y, tail.b, -1); k.marker(s * .7, y + .22, tail.b, -1, .055, '#5e1512'); }
    // 喇叭：右前方一支朝前
    const q = S.high ? [-.74, 3.72, K.z + .5] : [-1.16, 3.8, face - .05]; for (const [d, l] of [[0, .36], [.13, .3]]) k.lathe([q[0] + d, q[1] + .02, q[2]], [0, 0, 1], [[.02, 0], [.03, l * .5], [.055, l * .8], [.095, l], [.08, l - .005], [.03, l * .6]], low ? 8 : 14, '#c4502a', PAINT);
  }
  // 車頂：散熱風扇、排氣管、檢修蓋
  for (const z of S.fans) { k.lathe([0, tail.y1 - .01, z], [0, 1, 0], [[.52, 0], [.52, .09], [.47, .1], [.46, .05]], low ? 14 : 30, '#7e868a', IRON); k.decal([0, tail.y1 + .062, z], [1, 0, 0], [0, 1, 0], .94, .94, DECAL.fan, IRON); }
  for (const z of S.stacks) { k.box(0, tail.y1 + .07, z, .36, .16, .62, '#3b3532', IRON, .02); k.box(0, tail.y1 + .155, z, .24, .02, .48, '#0c0d0e', IRON); }
  for (const z of S.shunter ? [-1.6, -2.7] : [-2.2, -3.3]) if (z > tail.b + 1.4) k.box(0, tail.y1 + .02, z, .94, .045, .86, ROOF, PAINT, .012);
  if (S.cooler) { k.box(0, K.hi - .02, back - .5, 1.24, .42, .9, ROOF, PAINT, .05); for (const s of sides) k.decal([s * .623, K.hi - .02, back - .5], [0, 0, -s], [s, 0, 0], .74, .3, DECAL.mesh, IRON); }
  // 引擎室兩側靠尾端的散熱網，外圈一道框
  const [z, w] = S.grille, y0 = deck + .32, y1 = min(tail.y1 - .5, deck + 1.55), m = (y0 + y1) / 2, h = y1 - y0; for (const s of sides) { const x = s * (tail.X + .012); for (const d of sides) { k.decal([x + s * .004, m, z + d * w / 4], [0, 0, -s], [s, 0, 0], w / 2 - .07, h - .06, DECAL.mesh, IRON); } for (const d of [-1, 0, 1]) k.box(x, m, z + d * (w / 2 - .02), .04, h, .055, ORANGE, PAINT, .008); for (const d of sides) k.box(x, m + d * h / 2, z, .04, .055, w + .02, ORANGE, PAINT, .008); }
  if (S.noseDoor) for (const s of sides) k.decal([s * (nose.X + .008), 2.55, S.noseDoor + .55], [0, 0, -s], [s, 0, 0], .62, 1.1, DECAL.mesh, IRON);
}

// 近看才畫：門縫、門把、百葉、扶手、雨刷、走道下的管線
function details(k, S, W, back, face, low) {
  const { cab: K, nose, tail, L, deck, band, drop } = S, [d0, d1, step] = S.doors, tone = (z, y) => { if (!drop) return y > band[0] && y < band[1] ? CREAM : ORANGE; const lo = band[0] - (band[0] - deck - .01) * ease((drop[0] - z) / (drop[0] - drop[1])); return y > lo && y < lo + .13 ? CREAM : ORANGE; }, roof = tail.y1 - tail.r[1] - .06;
  for (const s of sides) {
    const n = [s, 0, 0], x = s * tail.X;
    if (!low) {
      let i = 0; for (let z = d0; z > d1; z -= step, i++) { k.seam([x, deck + .06, z], [x, roof, z], n, .01, SEAM); for (const y of [deck + .35, roof - .4]) k.box(x + s * .008, y, z - .05, .016, .07, .05, ORANGE, PAINT); if (i % 2) k.box(x + s * .02, (deck + roof) / 2 + .25, z - step + .07, .03, .12, .035, STEEL, 1); }
      k.seam([x, roof, d0], [x, roof, d1], n, .01, SEAM); k.seam([x, roof, S.grille[0] - S.grille[1] / 2 - .04], [x, roof, tail.b + .15], n, .01, SEAM);
      // 上排的進氣百葉
      for (const j of S.filter ? [0, 1, 2, 3, 5, 6] : S.shunter ? [1, 3] : [0, 1, 4, 5]) { const z = d0 - step * (j + .5); if (z < d1) continue; k.louvers([x, roof - .24, z], [0, 0, 1], n, step - .16, .34, 8, (y) => tone(z, y)); }
      if (!S.high && !S.shunter) { const m = (face + nose.b) / 2; for (const z of [m - .42, m + .3]) k.seam([s * nose.X, deck + .08, z], [s * nose.X, nose.y1 - .24, z], n, .01, SEAM); }
      if (S.shunter || S.high) for (let z = face + .2; z < nose.b - .3; z += .72) { k.seam([s * nose.X, deck + .06, z], [s * nose.X, nose.y1 - .26, z], n, .01, SEAM); if (z + .4 < nose.b - .6 && S.shunter) k.louvers([s * nose.X, nose.y1 - .36, z + .36], [0, 0, 1], n, .5, .22, 5, () => ORANGE); }
      // 台框側面的管線與吊架
      for (const [y, r] of [[deck - .33, .024], [deck - .41, .016]]) k.tube([[s * (X0 - .03), y, L - .9], [s * (X0 - .03), y, -L + .9]], r, '#30363a', IRON, 6); for (let z = -L + 1.2; z < L - 1; z += 1.3) k.box(s * (X0 - .06), deck - .34, z, .05, .2, .05, COAL, IRON);
    }
    // 駕駛室的門、扶手、後照鏡
    for (const [z, e, o] of [[face, 1, nose], [back, -1, tail]]) { if (!S.shunter) { k.seam([s * (o.X + .06), deck + .04, z], [s * (o.X + .06), K.eave - .06, z], [0, 0, e], .012, SEAM); k.seam([s * (W - .04), deck + .04, z], [s * (W - .04), K.eave - .06, z], [0, 0, e], .012, SEAM); } k.tube([[s * (W + .05), deck + .15, z + e * .06], [s * (W + .05), deck + 1.35, z + e * .06], [s * (W - .02), deck + 1.42, z + e * .02]], .017, RAIL, IRON, 6, .05); }
    // 端部走道的扶手：外側直桿往上，彎回引擎蓋角落
    for (const [o, e] of [[nose, 1], [tail, -1]]) { const z = e * (L - .02), y = deck + .98, q = o.b - e * .1; k.tube([[s * 1.33, deck - .75, z], [s * 1.33, y, z], [s * (o.X + .02), y, q]], .019, RAIL, IRON, low ? 5 : 7, .12); k.tube([[s * 1.33, deck, e * (L - .72)], [s * 1.33, y, e * (L - .72)], [s * (o.X + .02), y, e * (L - .72)]], .019, RAIL, IRON, low ? 5 : 7, .12); if (S.shunter) k.tube([[s * 1.3, y, z], [s * .1, y, z]], .017, RAIL, IRON, 6); }
    // 引擎蓋上的橫扶手
    if (!S.shunter) k.tube([[x, deck + .86, -4.4], [x + s * .07, deck + .86, -4.35], [x + s * .07, deck + .86, d0 - .1], [x, deck + .86, d0]], .014, ORANGE, PAINT, 5, .03);
    // 前窗雨刷由上往下掛
    for (const [cx, w, y, h] of S.ends.filter(a => a[0] * s > 0 && abs(a[0]) < 1)) k.tube([[cx, y + h / 2 + .02, face + .03], [cx, y + h / 2, face + .06], [cx - s * .16, y - h * .3, face + .04]], .008, SOOT, IRON, 4);
    if (S.shunter) for (const [cx, w, y, h] of S.rear.filter(a => a[0] * s > 0 && abs(a[0]) < 1)) k.tube([[cx, y + h / 2 + .02, back - .03], [cx, y + h / 2, back - .06], [cx - s * .16, y - h * .3, back - .04]], .008, SOOT, IRON, 4);
  }
  // 端面：扶手環、門縫
  for (const [o, e] of [[nose, 1], [tail, -1]]) { const z = o.b + e * (o.point ? .1 : 0); if (!o.point && !S.shunter) for (const y of [deck + .3, deck + .72, deck + 1.14]) k.tube([[-.17, y, z], [-.17, y, z + e * .08], [.17, y, z + e * .08], [.17, y, z]], .013, RAIL, IRON, 5, .03); }
}
const X0 = 1.37;

// ── 每款機車的車頭規格；後面的客車維持原樣 ──
const make = id => { const S = SPEC[id], K = S.cab, t = S.truck, mainEnd = S.ends[S.ends.length > 2 ? 1 : 0], HOOD = { z: K.z, w: K.w, d: K.d, lo: S.deck, hi: K.eave, side: [...S.side[0]], sides: S.side, ends: S.ends, rear: S.rear, y: S.high ? S.ends[0][2] : S.shunter ? 2.98 : mainEnd[2], h: S.high ? S.ends[0][3] : S.shunter ? .5 : mainEnd[3] };
  const half = 1.067 / 2, spec = { lengthM: S.length, bodyLengthM: 2 * S.L, width: S.width, roof: K.hi, height: K.hi, skin: ORANGE, band: CREAM, accent: CREAM, lid: ROOF, nose: 0, belts: [], pantograph: false, build: body(S), hood: HOOD, no: S.no, mask: decals({ skin: ORANGE }),
    gear: { z: [t.z, -t.z], R: t.R, axle: t.ax[0] * 2, rail: 1.067, three: t.ax.length > 2, make: castTruck(t.ax, t.R, half), tone: sooty }, tag: { x: S.tail.X + .02, y: S.shunter ? 1.8 : S.high ? 2.62 : 2.86, z: -1.1, wide: 2.6 },
    cast: [[K.z, K.d, K.w, .5, K.hi], [(S.nose.b + K.z + K.d / 2) / 2, S.nose.b - K.z - K.d / 2, S.nose.X * 2, .5, S.nose.y1], [(S.tail.b + K.z - K.d / 2) / 2, K.z - K.d / 2 - S.tail.b, S.tail.X * 2, .5, S.tail.y1], [0, 2 * S.L, 2.7, .5, S.deck]], splash: (mid, length) => [mid - K.z - K.d / 2, mid - K.z + K.d / 2, length, S.tail.y1, K.hi] };
  return p => p.i ? {} : spec; };
export const hoods = Object.fromEntries(Object.keys(SPEC).map(id => [id, make(id)]));
