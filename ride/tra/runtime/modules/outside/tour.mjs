// 海風號、山嵐號的外觀與車外看進去的客室。EMU500 改造：整車單色、下緣漸層到白，中間那對車門改成落地窗，車頂前後各一座斜面冷氣罩。
// 窗戶與家具的位置跟車內視角共用同一份（salon/lounge.mjs）。塗裝照官方設計示意圖與實車照片，車名用一般字型，不描車上的標準字。
import { CARS, WINDOWS, chairs } from '../../../../runtime/modules/salon/lounge.mjs';
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const css = n => '#' + n.toString(16).padStart(6, '0'), INK = '#12191d', DOORS = [-6.27, 6.41], TALL = 3;
const PAINT = {
  haifeng: { skin: '#92ddd2', fade: '#d2f2ea', line: '#6cc2b6', name: ['海', 'HAIFENG', '風'] },
  shanlan: { skin: '#d4e264', fade: '#eff1c4', line: '#b6c548', name: ['山', 'SHANLAN', '嵐'] }
};

// ── 車身：車門、車窗、落地窗 ──
function open(c) {
  const L = c.bodyLengthM / 2, r = L - c.nose, at = c.cab ? WINDOWS : [...WINDOWS, [8.2, WINDOWS[0][1]]];
  return { doors: DOORS, dw: 1.2, r, glass: at.filter((w, i) => i !== TALL).map(([z, w]) => ({ z, w: w + .06 })), tall: [{ z: WINDOWS[TALL][0], w: WINDOWS[TALL][1] + .06, y: 2.1625, h: 1.5 }] };
}
// 車門：每扇一片細長窗；crew 那一格借來畫落地窗
function leaf(P) {
  return (c, p, name, { rect, bolt }, grad, glass, w, h) => {
    const pane = (x, y, a, b, rx, ry) => { rect(x, y, a, b, { x: rx, y: ry }, '#59646a', 1.5, '#e6ece9'); rect(x + 2, y + 3, a - 4, b - 6, { x: rx - 1, y: ry - 2 }, INK); rect(x + 6, y + 9, a - 12, b - 18, { x: Math.max(2, rx - 5), y: Math.max(3, ry - 7) }, glass); };
    if (name === 'crew') { rect(0, 0, w, h, 0, P.skin); pane(2, 6, w - 4, h - 3 - 6, 17, 36); return; }
    rect(0, 0, w, h, 0, INK);
    for (const a of [0, w / 2]) {
      const b = w / 2, s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, P.skin); s.addColorStop(.66, P.skin); s.addColorStop(1, mix(P.skin, P.fade, .9));
      rect(a + 2.5, 3, b - 5, h - 6, 3, s, 1.5, P.line); pane(a + b / 2 - 29, 24, 58, 283, 15, 15);
      rect(a ? a + 3 : b - 6, 5, 3, h - 10, 1, '#4c585b'); for (const y of [13, 338]) bolt(a + 11, y);
    }
  };
}
// 車頭：三片同高的圓角窗、車名直排在中央窗下，兩側各一座燈
function mask(P) {
  return (c, p, dest, { rect, text, path, circle, lamp, bolt }, grad, glass) => {
    rect(0, 0, 458, 528, 0, grad(c, [0, 0], [0, 500], [P.skin, P.skin, P.skin, mix(P.skin, P.fade, .35), P.fade]));
    rect(161, 104, 136, 378, 10, null, 1.6, P.line);
    for (const [x, w] of [[18, 112], [177, 104], [328, 112]]) { rect(x - 4, 118, w + 8, 196, 25, INK, 2, P.line); rect(x + 5, 128, w - 10, 177, 17, glass); }
    for (const s of [0, 1]) {
      c.save(); if (s) { c.translate(458, 0); c.scale(-1, 1); }
      path(INK, 'M44 322 L52 318 L88 168 M60 314 L92 172', false, 4); circle(48, 324, 6, INK);
      rect(21, 354, 104, 78, 39, mix(P.skin, P.fade, .55), 2, P.line); circle(47, 394, 21, '#dfe6e3'); circle(47, 394, 14, '#7b2527'); circle(47, 394, 8, '#b5362f'); lamp(97, 394, 13); bolt(18, 470); rect(28, 448, 5, 26, 2, P.line);
      c.restore();
    }
    rect(350, 70, 52, 25, 12, INK); rect(352, 72, 48, 21, 10, '#eef3ee'); text('觀光專列', 376, 83, 12, INK, 42, 600);
    text(P.name[0], 229, 348, 40, '#8a6a3a', 60, 500); text(P.name[1], 229, 386, 12, '#8a6a3a', 58, 600); text(P.name[2], 229, 424, 40, '#8a6a3a', 60, 500);
    rect(0, 486, 458, 42, 0, '#1d2327'); rect(176, 462, 106, 66, 12, '#14191c', 2, '#59646a');
  };
}
// 車頂：斜面冷氣罩與車頭上緣的雙頭燈
function roof(g, c, fine, low) {
  const H = c.roof - .10, y1 = c.roof + .27, L = c.bodyLengthM / 2, top = '#474e54', side = '#b9c0c1';
  if (fine) return;
  for (const [z, l] of c.cab ? [[L - 2.0, 3.3], [-L + 2.4, 3.1]] : [[L - 2.4, 3.1], [-L + 2.4, 3.1]]) {
    const a = 1.12, b = .76, z0 = z - l / 2, z1 = z + l / 2, e = .34;
    g.face([-b, y1, z0 + e], [-b, y1, z1 - e], [b, y1, z1 - e], [b, y1, z0 + e], top, 10, null, [0, 1, 0]);
    for (const s of [-1, 1]) {
      g.face([s * a, H, z0], [s * a, H, z1], [s * b, y1, z1 - e], [s * b, y1, z0 + e], top, 10, null, [s * .72, .69, 0]);
      const zs = s > 0 ? z1 : z0; g.face([-a, H, zs], [a, H, zs], [b, y1, zs - s * e], [-b, y1, zs - s * e], side, 10, null, [0, .68, s * .73]);
      if (!low) for (let k = 0; k < 5; k++) { const q = (k + .5) / 5, x = a + (b - a) * .52, y = H + (y1 - H) * .52, zc = z0 + e + (l - 2 * e) * q, w = (l - 2 * e) / 5 * .42; g.face([s * (x + .10), y - .10, zc - w], [s * (x + .10), y - .10, zc + w], [s * (x - .09), y + .11, zc + w], [s * (x - .09), y + .11, zc - w], '#23282c', 0, null, [s * .72, .69, 0]); }
    }
  }
  if (!c.cab) return;
  const y = c.roof - .06, z = L - .10; g.box(0, y, z - .10, .60, .27, .36, c.skin, 10);
  for (const x of [-.145, .145]) { g.rod([x, y, z + .06], [x, y, z + .105], .108, '#c9cfd0', 1, low ? 8 : 16, true); const r = .088, w = z + .112; g.face([x - r, y + r, w], [x + r, y + r, w], [x + r, y - r, w], [x - r, y - r, w], c.edge && !c.last ? '#ffffff' : '#a9b0b2', c.edge && !c.last ? 7 : 1, null, [0, 0, 1]); g.tex.splice(-8, 8, 0, 0, 1, 0, 1, 1, 0, 1); }
}
export const tour = id => p => { const P = PAINT[id], F = p.floor + .13; return { skin: P.skin, band: P.skin, accent: P.skin, lid: '#565e64', lidAt: .27, plain: true, local: false, round: .13, paneY: 2.4375, windowH: .95, open, cabW: .80, cabT: .66, cabY: 2.585, leaf: leaf(P), mask: mask(P), pods: roof, lamp: p.last ? [47, 394, 13] : [97, 394, 13],
  belts: [...Array.from({ length: 7 }, (_, i) => [F + .045 + i * .09, .09, mix(P.fade, P.skin, (i + .5) / 7)]), ...[1.83, 1.70, 3.02].map(y => [y, .012, P.line])] }; };

// ── 從車外看進去的客室 ──
export const kitOf = id => { const S = CARS[id]; return { model: 'emu500', form: id, n: 4, room: 0, own: true, tour: id, tint: tour(id), seat: 'tub', cloth: css(S.cloth), floor: css(S.floor), wall: css(S.wall), low: css(S.wall), end: css(S.end), ceil: css(S.duct), roof: css(S.roof), warm: true }; };
export function furnish(b, L, kit) {
  const S = CARS[kit.tour], F = L.F, X = x => -x * L.f * L.W / 1.319, cloth = kit.cloth, post = css(S.post), clear = (d, l) => { const z = L.to(d); return z - l / 2 > L.A + .1 && z + l / 2 < L.B - .1; };
  const box = (x, d, w, l, y0, y1, col, kind = 0) => { const z = L.to(d); b.box(X(x) - w / 2, X(x) + w / 2, F + y0, F + y1, z - l / 2, z + l / 2, col, kind); };
  // 圓桶椅與沙發：扶手繞過椅背連成一圈
  for (const [x, d, yaw, n] of chairs(S)) {
    const w = n > 1 ? 1.13 : .66, dp = n > 1 ? .72 : .67; if (!clear(d, dp)) continue;
    const fx = -Math.sin(yaw) * L.f, fz = -Math.cos(yaw) * L.f, cx = X(x), cz = L.to(d), at = (u, y, t) => [cx + fz * u - fx * t, F + y, cz - fx * u - fz * t], dir = (u, t) => [fz * u - fx * t, 0, -fx * u - fz * t];
    const r = Math.min(w / 2, .32), P = [[w / 2, -dp / 2 + .13, 1, 0]], q = 4; for (const [ox, t0] of [[w / 2 - r, 0], [-w / 2 + r, Math.PI / 2]]) for (let i = 0; i <= q; i++) { const e = t0 + i / q * Math.PI / 2; P.push([ox + r * Math.cos(e), dp / 2 - r + r * Math.sin(e), Math.cos(e), Math.sin(e)]); } P.push([-w / 2, -dp / 2 + .13, -1, 0]);
    const H = p => .61 + .14 * Math.min(1, Math.max(0, (p[1] + dp / 2 - .13) / (dp - .2)));
    for (let i = 1; i < P.length; i++) { const p = P[i - 1], o = P[i], I = v => [v[0] - v[2] * .10, v[1] - v[3] * .10], pi = I(p), oi = I(o), A = dir(p[2], p[3]), B = dir(o[2], o[3]), neg = v => v.map(e => -e);
      b.quad(at(p[0], .17, p[1]), at(o[0], .17, o[1]), at(o[0], H(o), o[1]), at(p[0], H(p), p[1]), cloth, 2, [A, B, B, A]); b.quad(at(p[0], H(p), p[1]), at(o[0], H(o), o[1]), at(oi[0], H(o), oi[1]), at(pi[0], H(p), pi[1]), cloth, 2, [0, 1, 0]); b.quad(at(pi[0], .42, pi[1]), at(oi[0], .42, oi[1]), at(oi[0], H(o), oi[1]), at(pi[0], H(p), pi[1]), cloth, 2, [neg(A), neg(B), neg(B), neg(A)]); }
    for (const e of [-1, 1]) b.quad(at(e * w / 2, .17, -dp / 2 + .13), at(e * (w / 2 - .1), .17, -dp / 2 + .13), at(e * (w / 2 - .1), .61, -dp / 2 + .13), at(e * w / 2, .61, -dp / 2 + .13), cloth, 2, dir(0, -1));
    b.pad((u, v, t) => at(u, .46 - t, dp / 2 - .10 - v), w - .2, dp - .12, .28, .10, cloth, cloth); b.box(cx - .06, cx + .06, F, F + .19, cz - .06, cz + .06, post, 0, 'y');
  }
  const TOP = css(S.top), RIM = css(S.rim), board = (x, d, w, l, y = .725) => { box(x, d, w, l, y - .036, y - .004, RIM); box(x, d, w - .012, l - .012, y - .004, y, TOP); };
  for (const [s, kind, d, a] of S.plan) {
    if (!clear(d, a > 1 ? a : .7)) continue; const wall = 1.29;
    if (kind === 'four') { board(s * .77, d, 1.04, .66); box(s * .47, d, .13, .30, 0, .69, post); }
    else if (kind === 'two') { board(s * 1.02, d, .55, .62); box(s * 1.02, d, .13, .22, 0, .69, post); }
    else if (kind === 'table') { board(s * .77, d, 1.04, .70); box(s * .6, d, .15, .30, 0, .69, post); }
    else if (kind === 'side') { board(s * 1.12, d, .35, .48); box(s * 1.12, d, .10, .10, 0, .69, post); }
    else if (kind === 'desk') board(s * (wall - .15), d, .30, a);
    else if (kind === 'delta') board(s * (wall - .22), d, .44, .80);
    else if (kind === 'cabinet') { box(s * (wall - .255), d, .51, a, 0, .912, css(S.box)); box(s * (wall - .26), d, .53, a + .03, .912, .94, css(S.lid)); }
    else if (kind === 'stool') { box(s * .84, d, .09, .09, 0, .33, post); const z = L.to(d); b.pad((u, v, t) => [X(s * .84) + u, F + .455 - t, z - .18 + v], .36, .36, .13, .16, cloth, cloth); }
    else if (kind === 'arch') { const z = L.to(d), r = .59, y1 = .74, P = [[-r, .03]]; for (let i = 0; i <= 10; i++) { const t = Math.PI - i / 10 * Math.PI; P.push([r * Math.cos(t), y1 + r * Math.sin(t)]); } P.push([r, .03]); const xm = X(s * .69);
      for (const n of [-1, 1]) for (let i = 1; i < P.length; i++) { const [p, o] = [P[i - 1], P[i]], q = z + n * .02, k = v => [xm + v[0] * .93, F + (v[1] > y1 ? y1 + (v[1] - y1) * .93 : v[1]), q]; b.quad([xm + p[0], F + p[1], q], [xm + o[0], F + o[1], q], k(o), k(p), css(S.gold), 0, [0, 0, n]); b.quad(k(p), k(o), [xm, F + .7, q], [xm, F + .7, q], '#cbd3d0', 0, [0, 0, n]); }
      for (let i = 1; i < P.length; i++) { const [p, o] = [P[i - 1], P[i]], n = [p[1] + o[1] > 2 * y1 ? (p[0] + o[0]) / 2 : Math.sign(p[0]), Math.max(0, (p[1] + o[1]) / 2 - y1), 0]; b.quad([xm + p[0], F + p[1], z - .02], [xm + p[0], F + p[1], z + .02], [xm + o[0], F + o[1], z + .02], [xm + o[0], F + o[1], z - .02], css(S.gold), 0, n); } }
  }
}
// 牆頂的燈槽、兩側風管與天花板。strip 是 cabin-all 的沿車長長條
export function ceiling(strip, L, kit) {
  const F = L.F, S = CARS[kit.tour], P = [[1.312, 1.845], [1.225, 1.793], [1.14, 1.782], [1.05, 1.796], [.965, 1.838], [.895, 1.905], [.85, 1.985], [.835, L.C - F]].map(([x, y]) => [Math.min(x, L.W, L.wide(F + y)), F + y]);
  strip(Math.min(L.W, L.wide(L.Y1)), Math.min(L.Y1, F + 1.78), P[0][0], P[0][1], css(S.warm), 1); for (let j = 1; j < P.length; j++) strip(...P[j - 1], ...P[j], kit.ceil); strip(P.at(-1)[0], L.C, .30, L.C, kit.roof); strip(.30, L.C, 0, L.C, css(S.warm), S.stars > .5 ? 1 : 0);
}
