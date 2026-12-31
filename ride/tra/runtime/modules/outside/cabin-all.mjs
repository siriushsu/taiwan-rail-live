// 新自強以外各款車的車廂內部。座椅、吊環的位置取自車內視角的座位表（seats.mjs），窗與門照車身模型，乘客跟車內是同一批人。
// 座標跟車身一樣：原點在車廂中央的軌面，x 左右、y 向上、z 沿車長，駕駛室在 +z。
import { createFolks } from './folks.mjs';
import { READ } from '../../../../runtime/modules/drive/own-doors.js';
import { wearOf } from '../../../../runtime/modules/people/real/riders.mjs';
import { moodAt } from '../../../../runtime/modules/people/real/moods.mjs';
import { blind } from '../../../../runtime/modules/salon/coach.mjs';
import { Bag, BASE, LIGHT, SHELL, RIDER, hex, rng } from './cabin.mjs';
import { SEATS } from './seats.mjs';
import { CUT } from './cars.mjs';
import { cabHood } from './loco.mjs';
import { loadCab, placeCab } from './cab-kit.mjs';
import { furnish, ceiling } from './tour.mjs';
import { outline } from '../../fleet/c137/shape137.mjs';
const ROOM = 1, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), avg = a => a.reduce((s, v) => s + v, 0) / a.length;

// ── 把車內的座位表排進每節車廂 ──
// s 是 cars.mjs 的 shapeOf；回傳的座位 { x, z, y（椅面離地）, rise, yaw, k（座位表第幾個）}，沿車長的方向以車身為準
// 車身斷面在某個高度的半寬（扣掉一點厚度）。車頂往內彎，車廂裡的牆與天花板照這個收，才不會戳出車身
function widthOf(p) {
  if (!p.ext && !p.outline) return () => Infinity; const a = outline(p);
  return y => { for (let j = 1; j < a.length; j++) if (y <= a[j][0]) { const [y0, x0] = a[j - 1], [y1, x1] = a[j]; return x0 + (x1 - x0) * Math.max(0, (y - y0) / (y1 - y0)) - .07; } return 0; };
}
export function fit(key, kit, shapes, mids) {
  const t = SEATS[kit.seats || key] || SEATS['e200-chukuang'], tram = t.kind === 'tram', rows = kit.rows = kit.seat === 'recline', total = shapes.reduce((a, s) => a + s.p.lengthM, 0);
  const dd = t.seats.map(s => s[1]), mid = tram ? avg([Math.min(...t.doors), Math.max(...t.doors)]) : t.doors.length > 1 && !rows ? avg([Math.min(...t.doors), Math.max(...t.doors)]) : (Math.min(...dd) + Math.max(...dd)) / 2;
  const lost = tram && new Map(), plans = shapes.map((s, i) => {
    const f = kit.own ? s.m : s.f * s.m, F = s.base, L = { i, s, t, f, F, key, seats: [], who: [], tram }; if (s.open) return Object.assign(L, { empty: true, open: true, W: s.skin, F: s.p.floor, C: s.p.roof, A: s.p.sitTo?.[0] ?? -2.5, B: s.p.sitTo?.[1] ?? 2.5, seats: s.p.sit.map(([x, z, yaw = 0]) => ({ x, z, y: s.p.sitY, rise: 0, yaw, wall: !!yaw })), straps: [], cab: s.p.driver && { driver: s.p.driver } }); if (s.empty) return Object.assign(L, { empty: true, loco: !!s.loco, W: s.skin - .06, C: s.p.roof - .42, A: s.back, B: s.front, F: s.p.floor + .3 });
    L.wide = widthOf(s.p); L.W = Math.min(t.W, s.skin - .06, L.wide(s.cy + s.ch / 2 + .05)); L.C = F + Math.min(t.H, s.p.roof - F - .13); L.A = s.back; L.B = kit.free && s.p.cab ? s.r - .05 : s.front;
    L.Y1 = L.C - .1; while (L.Y1 > F + 1.2 && L.wide(L.Y1) < L.W) L.Y1 -= .02; if (kit.tour) L.Y1 = Math.min(L.Y1, F + 1.78); // 直牆到這個高度，再往上順著車頂內縮。上面的車內寬度照窗頂那裡的車身收，直牆才到得了窗頂；到不了的話，內縮的那一段會橫在窗戶裡，把人的頭遮掉
    const kx = L.W / t.W, face = q => [0, Math.PI, Math.PI / 2, -Math.PI / 2][q], put = (k, z) => { const [x, , q, h, rise] = t.seats[k % 1000]; L.seats.push({ k, x: -x * f * kx, z, y: h, rise, yaw: q.length ? Math.atan2(-q[0] * f, q[1] * f) : q < 2 ? face(q) + (f > 0 ? 0 : Math.PI) : -f * face(q), wall: q.length ? Math.abs(q[0]) > .5 : q > 1 }); };
    // 車內沿車長的位置 → 這節車廂的位置
    if (tram) L.to = d => (mids[i] - (total / 2 - (d - mid))) * f;
    else if (rows) { // 對號車：一扇窗配一排，或一扇大窗配兩排
      const g = s.glass.map(a => a.z), pitch0 = (Math.max(...dd) - Math.min(...dd)) / (new Set(dd).size - 1), wp = g.length > 1 ? (g.at(-1) - g[0]) / (g.length - 1) : 1.1, per = Math.max(1, Math.round(wp / pitch0)), n = g.length * per, step = wp / per;
      const ds = [...new Set(dd)].sort((a, b) => a - b), off = Math.round((n - ds.length) / 2), zs = Array.from({ length: n }, (_, r) => g[0] - wp / 2 + step * (r + .5) - f * .08);
      L.rows = { z0: zs[0], pitch: step, n }; L.zs = zs; L.to = d => { const r = ds.findIndex(v => Math.abs(v - d) < .02), R = off + (r < 0 ? (d - ds[0]) / (ds[1] - ds[0]) : r), q = f > 0 ? R : n - 1 - R; return zs[0] + q * step; };
    } else { // 通勤車：車門對車門，兩扇門之間的椅子整組搬過去
      const D = s.doors, a = t.doors.map(d => (d - mid) * f).sort((p, q) => p - q), same = a.length === D.length;
      L.to = d => { const z = (d - mid) * f; if (!same) return z; const j = a.filter(v => v < z).length, lo = j ? D[j - 1] - a[j - 1] : D[0] - a[0], hi = j < a.length ? D[j] - a[j] : D.at(-1) - a.at(-1); return z + (j && j < a.length ? (lo + hi) / 2 : j ? lo : hi); };
    }
    const max = rows ? L.B - .3 : L.B - .05, min = rows ? L.A + .3 : L.A + .05;
    if (rows && L.zs.length > new Set(dd).size) { // 窗比座位表的排數多：多出來的排照最近的一排補
      const ds = [...new Set(dd)].sort((a, b) => a - b), n = L.zs.length, off = Math.round((n - ds.length) / 2);
      for (let r = 0; r < n; r++) { const R = f > 0 ? r : n - 1 - r, src = ds[clamp(R - off, 0, ds.length - 1)]; for (const [k, v] of t.seats.entries()) if (v[1] === src) put(R >= off && R < off + ds.length ? k : k + 1000 * (r + 1), L.zs[r]); }
    } else for (const [k, v] of t.seats.entries()) put(k, L.to(v[1]));
    if (kit.first?.car === i) L.seats = L.zs.flatMap(z => kit.first.x.map(x => ({ k: -1, x: -x * f, z, y: t.seats[0][3], rise: 0, yaw: f > 0 ? 0 : Math.PI, wall: false, first: kit.first }))); // 商務車廂：一排三張寬椅
    if (tram && !s.p.cab) for (const a of L.seats) { const z = clamp(a.z, min + .16, max - .16), far = Math.abs(a.z - z); if (far && far < .7 && !(lost.get(a.k)?.far < far)) lost.set(a.k, { L, far, seat: { ...a, z } }); }
    L.seats = L.seats.filter(a => a.z > min + .15 && a.z < max - .15 && !s.doors.some(z => Math.abs(a.z - z) < s.dw / 2 + (a.wall ? .2 : -.1) && (s.p.i || true)));
    L.straps = kit.strap ? t.holds.map(([x, d, h]) => ({ x: -x * f * kx, z: L.to(d), h })).filter(a => a.z > min && a.z < max) : [];
    return L;
  });
  // 輕軌的座位表是整列一張，有的椅子剛好落在兩節中間的接頭（Citadis 有八張），哪一節都沒收：往內挪幾十公分，放進中間那一節，坐在那裡的人才不會從車窗裡消失
  if (lost) for (const [k, { L, seat }] of lost) if (!plans.some(L => L.seats.some(a => a.k === k))) L.seats.push(seat);
  return plans;
}
// 車內那一頁寫的車款是不是同一種客室：EMU600 坐進去用 EMU500 那一份、EMU700 用 EMU800 那一份，座位表是同一張
export const fits = (key, id) => key === id || !!SEATS[id] && SEATS[id] === SEATS[key];
// 客室的地板高、天花板高與半寬
export function boxOf(key, shapes, kit = {}) { const t = SEATS[kit.seats || key] || SEATS['e200-chukuang'], s = shapes.find(s => !s.empty); return [s.base, s.base + Math.min(t.H, s.p.roof - s.base - .13), Math.min(t.W, s.skin - .06)]; }

// ── 乘客名單 ──
// 站著的人離車廂兩端的牆留一步，背才不會穿到駕駛室裡
const aisle = (L, z) => clamp(z, L.A + .42, L.B - .42);
function fill(L, kit, rnd) {
  let last = -1; const cast = () => { let c; do c = Math.floor(rnd() * 20); while (c === last || (c === 6 || c === 7) && rnd() < .6); return last = c; }, who = () => ({ cast: cast(), look: rnd() * 4294967296 >>> 0 });
  for (const s of L.seats) s.who = rnd() < (kit.rows ? Math.abs(s.x) > .8 ? .62 : .4 : .5) ? who() : null;
  L.up = []; const busy = kit.strap ? L.tram ? 1 : 4 : 0; if (L.straps.length) for (let k = 0; k < busy; k++) { const h = L.straps[Math.floor(rnd() * L.straps.length)], x = h.x * .55; const z = aisle(L, h.z); if (L.up.every(u => Math.hypot(u.x - x, u.z - z) > .6)) L.up.push({ x, z, yaw: (h.x > 0 ? 1 : -1) * Math.PI / 2 + (rnd() - .5) * .5, who: who(), grip: h }); }
  L.first = { who: L.seats.map(s => s.who), up: L.up }; // 還沒換成車內名單以前的人
}
// 車內視角現在車上的人：坐著的換到同一張椅子，站著的換到同一個位置
// by：車內的位置沿車長挪多少才是這節車廂（月台上的車：人走的那扇門不一定是車內頁的那一扇，差幾扇門就挪幾扇門）。way：-1 是車廂倒過來。
// 挪過以後，車內名單管不到的那一頭留著原本的人
function board(L, list, now, by = 0, way = 1) {
  const put = p => ({ ...p, x: p.x * way, d: p.d * way + by }); if (by || way < 0) list = list.map(w => ({ ...put(w), a: way < 0 && w.a != null ? w.a + Math.PI : w.a, grip: w.grip && put(w.grip) })); const dd = L.t.seats.map(t => t[1]), ends = [Math.min(...dd) * way + by, Math.max(...dd) * way + by].map(L.to), out = z => (by || way < 0) && (z < Math.min(...ends) - .3 || z > Math.max(...ends) + .3);
  const near = w => { let best = null, d = .3; for (const [k, t] of L.t.seats.entries()) { const e = Math.hypot(t[0] - w.x, t[1] - w.d); if (e < d) d = e, best = k; } return best; }, sit = new Map(), rest = [], up = [], kx = L.W / L.t.W;
  for (const w of list) { const who = { cast: w.cast, look: w.look }; if (w.q > .5) { const k = near(w); if (k != null) sit.set(k, who); else if ((by || way < 0) && w.d > Math.min(...dd) - .3 && w.d < Math.max(...dd) + .3) rest.push([w, who]); } else if (w.q < .01) { const z = L.to(w.d); if (z > L.A + .2 && z < L.B - .2) up.push({ x: -w.x * L.f * kx, z: aisle(L, z), yaw: w.a != null ? w.a + (L.f > 0 ? Math.PI : 0) : w.look % 7, who, grip: w.grip && { x: -w.grip.x * L.f * kx, z: L.to(w.grip.d), h: w.grip.h } }); } }
  // 椅子不是照車門的間隔排的車（輕軌、一邊兩張一邊一張的林鐵），挪過去不會剛好落在椅子上：坐到旁邊最近的空位，同一側的優先
  for (const [w, who] of rest) { let best = null, d = 2; for (const [k, t] of L.t.seats.entries()) { const e = Math.abs(t[1] - w.d) + (t[0] * w.x < 0 ? .8 : 0); if (e < d && !sit.has(k)) d = e, best = k; } if (best != null) sit.set(best, who); }
  return { seats: L.seats.map((s, i) => ({ ...s, who: sit.get(s.k) || (out(s.z) ? L.first.who[i] : null) })), up: [...up, ...L.first.up.filter(u => out(u.z))] };
}

// ── 椅子 ──
const DARK = '#2b2d31', TRIM = '#b9bfc1';
// 椅子自己的座標（u 左右、v 上下、t 往後）轉到車廂裡
const seatFrame = s => { const S = Math.sin(s.yaw), C = Math.cos(s.yaw); return (u, y, t) => [s.x + u * C - t * S, y, s.z - u * S - t * C]; };
function slab(b, at, u0, u1, y0, y1, t0, t1, col, skip = '') {
  const P = (u, y, t) => at(u, y, t), q = (...a) => b.quad(...a, col, 0);
  q(P(u0, y0, t0), P(u1, y0, t0), P(u1, y1, t0), P(u0, y1, t0)); if (!skip.includes('b')) q(P(u1, y0, t1), P(u0, y0, t1), P(u0, y1, t1), P(u1, y1, t1));
  q(P(u1, y0, t0), P(u1, y0, t1), P(u1, y1, t1), P(u1, y1, t0)); q(P(u0, y0, t1), P(u0, y0, t0), P(u0, y1, t0), P(u0, y1, t1)); if (!skip.includes('t')) q(P(u0, y1, t0), P(u1, y1, t0), P(u1, y1, t1), P(u0, y1, t1));
}
function chair(b, L, s, kit, w, n) {
  const at = seatFrame(s), F = L.F, Y = F + s.y, cloth = kit.alt && (s.k >> 1) % 2 ? kit.alt : kit.cloth;
  // 椅背：有 cover 的上下兩種顏色
  const two = (back, H, d, r, rear, k) => { if (!kit.cover) return b.pad(back, w, H, d, r, cloth, rear, k); b.pad(back, w, H * .5, d, .03, cloth, cloth, k); b.pad((u, v, t) => back(u, v + H * .5, t), w, H * .5, d, .03, kit.cover, kit.cover, k); };
  if (kit.seat === 'recline') { // 對號座椅
    const H = kit.back || .73, back = (u, v, t) => at(u, Y - .03 + v, .165 + v * .11 + t), skin = kit.shell;
    b.pad(back, w, H, .1, .07, cloth, skin); if (kit.cover) b.pad((u, v, t) => back(u, v + H - .235, t - .012), w * .9, .225, .034, .05, kit.cover);
    const face = (u0, u1, v0, v1, t, c) => b.quad(back(u1, v0, t), back(u0, v0, t), back(u0, v1, t), back(u1, v1, t), c, 0);
    if (kit.back == null) { face(-w * .39, w * .39, .06, H - .26, .106, skin); face(-w * .33, w * .33, .33, .46, .113, TRIM); face(-w * .33, w * .33, .08, .24, .112, DARK); }
    if (kit.edge) for (const e of [-1, 1]) b.pad((u, v, t) => back(u + e * (w / 2 - .02), v + .04, t - .004), .045, H - .2, .078, .02, kit.edge);
    b.pad((u, v, t) => at(u, Y - t, .17 - v), w, .49, .13, .06, cloth);
    const e = w / 2 + .02; for (const k of [-1, 1]) slab(b, at, k * e - .022, k * e + .022, Y + .17, Y + .21, -.22, .17, kit.arm || DARK);
    slab(b, at, -.17, .17, F + s.rise, Y - .12, -.14, .16, DARK, 't');
  } else if (s.wall) { // 靠牆的長椅
    const soft = kit.seat === 'bench', wall = L.W - Math.abs(s.x) - .02, H = soft ? .46 : .42, back = (u, v, t) => at(u, Y + .02 + v, wall - (soft ? .125 : .092) + v * (soft ? .1 : .07) + t);
    two(back, H, soft ? .08 : .045, soft ? .03 : .09, cloth, soft ? 2 : 0); b.pad((u, v, t) => at(u, Y + (soft ? .02 : .005) - t - (soft ? 0 : .012), wall - .1 - v), w, .46, soft ? .11 : .05, soft ? .04 : .07, cloth, cloth, soft ? 2 : 0);
    slab(b, at, -n / 2, n / 2, F + .07, Y - .07, wall - .46, wall - .02, '#c3c9cb', 't');
  } else { // 橫排椅
    const soft = kit.seat === 'tub' && !L.tram, H = soft ? .56 : .5, back = (u, v, t) => at(u, Y + v, .15 + v * .12 + t);
    two(back, H, .06, soft ? .05 : .09, soft ? cloth : '#8b9297', soft ? 2 : 0); b.pad((u, v, t) => at(u, Y - t + .01, .19 - v), w, .44, .07, .07, cloth, cloth, soft ? 2 : 0); slab(b, at, -w * .4, w * .4, F, Y - .06, -.12, .16, '#aeb5b8', 't');
  }
}

// ── 車廂的殼 ──
function* shell(T, L, kit, seed, front) {
  const b = new Bag(), { s, F, C, W, A, B } = L; if (L.loco) { loco(b, L, kit, front); return b.geometry(T); } if (L.open) { b.quad([-.01, F, -.01], [.01, F, -.01], [.01, F, .01], [-.01, F, .01], '#8a6239', 0, [0, 1, 0]); return b.geometry(T); }
  const hole = [], deep = s.skin, metro = !kit.rows, top = s.cy + s.ch / 2;
  for (const [k, g] of s.glass.entries()) hole.push([g.z, g.w / 2 - .03, s.cy - s.ch / 2 + .04, top - .04, k]); for (const o of s.tall || []) hole.push([o.z, o.w / 2 - .03, o.y - o.h / 2 + .04, o.y + o.h / 2 - .04, 0]); for (const z of s.doors) hole.push([z, s.dw / 2 - .02, F, Math.min(C - .12, F + s.doorH), -1]); hole.sort((a, c) => a[0] - c[0]);
  const sill = s.cy - s.ch / 2 - .04;
  for (const e of [-1, 1]) {
    const X = e * W, lip = y => e * Math.min(W, L.wide(y)), rim = (y, k = 0) => e * Math.max(Math.min(W, L.wide(y)), k < 0 ? Math.min(deep - .02, L.wide(y) + .01) : Math.min(deep, L.wide(y) + .02)), // 窗洞門洞往外只到玻璃後面
      wall = (z0, z1, y0, y1) => { if (z1 - z0 < .005) return; for (const [a, c, col] of [[y0, Math.min(y1, sill), kit.low], [Math.max(y0, sill), y1, kit.wall]]) if (c - a > .004) e > 0 ? b.quad([X, a, z0], [X, a, z1], [X, c, z1], [X, c, z0], col, 0, [-1, 0, 0]) : b.quad([X, a, z1], [X, a, z0], [X, c, z0], [X, c, z1], col, 0, [1, 0, 0]); };
    let z = A; const Y1 = L.Y1;
    for (const [c0, h, lo, hi, k] of hole) {
      const l = clamp(c0 - h, A, B), r = clamp(c0 + h, A, B); if (r <= l) continue; wall(z, l, F, Y1); z = r; wall(l, r, F, lo); wall(l, r, hi, Y1);
      const O = rim(lo, k), P = rim(hi, k), Xh = lip(hi), q = (a, d, g, m, n) => b.quad(a, d, g, m, k < 0 ? '#7f8689' : '#94999a', 0, n);
      if (k >= 0) q([X, lo, l], [X, lo, r], [O, lo, r], [O, lo, l], [0, 1, 0]); q([Xh, hi, l], [Xh, hi, r], [P, hi, r], [P, hi, l], [0, -1, 0]); q([X, lo, l], [Xh, hi, l], [P, hi, l], [O, lo, l], [0, 0, 1]); q([X, lo, r], [Xh, hi, r], [P, hi, r], [O, lo, r], [0, 0, -1]);
      if (k < 0) continue;
      for (const [y0, y1, z0, z1] of [[lo - .08, lo, l - .07, r + .07], [hi, hi + .08, l - .07, r + .07], [lo, hi, l - .07, l], [lo, hi, r, r + .07]]) { const a = rim(y0, k), c = rim(y1, k); b.quad([a, y0, z0], [a, y0, z1], [c, y1, z1], [c, y1, z0], '#5e6468', 0, [e, 0, 0]); } // 窗框朝外的那一圈，從玻璃邊看不到牆板背面
      if (kit.rows) b.box(Math.min(X - e * .06, X - e * .004), Math.max(X - e * .06, X - e * .004), lo - .03, lo, l - .02, r + .02, kit.low);
      const drop = kit.shade === true ? blind(seed + L.i - ROOM, L.f > 0 ? k : s.glass.length - 1 - k, (e > 0 ? 1 : -1) * L.f) * (hi - lo) : (kit.shade || 0) * (hi - lo);
      if (drop > .01) { const x = X + e * .02; for (const n of [-1, 1]) b.quad([x, hi - drop, l], [x, hi - drop, r], [x, hi, r], [x, hi, l], '#cfcab9', 2, [n, 0, 0]); b.box(x - .012, x + .012, hi - drop - .02, hi - drop, l, r, TRIM); }
      // 收在窗戶兩邊的窗簾，布有皺褶
      if (kit.drape) for (const g of [-1, 1]) { const foot = metro ? Math.max(lo - .05, F + .94) : lo - .05, from = g < 0 ? l - .03 : r + .03, w = Math.min(.2, (r - l) * .12); for (let j = 0; j < 4; j++) { const z0 = from - g * j * w / 4, z1 = from - g * (j + 1) * w / 4, x0 = X - e * (j % 2 ? .055 : .02), x1 = X - e * (j % 2 ? .02 : .055), n = [-e * .8, 0, (j % 2 ? 1 : -1) * g * .6]; b.quad([x0, foot, z0], [x1, foot, z1], [x1, hi + .05, z1], [x0, hi + .05, z0], kit.drape, 2, n); } }
    }
    wall(z, B, F, Y1);
    // 牆頂收圓接到天花板，兩道燈帶
    const strip = (x0, y0, x1, y1, c, k = 0, z0 = A, z1 = B) => { let n = [y0 - y1, x1 - x0]; const l = Math.hypot(...n) || 1, to = n[0] * -x0 + n[1] * (F + 1 - y0) < 0 ? -1 : 1; n = n.map(v => v / l * to); b.quad([e * x0, y0, z0], [e * x0, y0, z1], [e * x1, y1, z1], [e * x1, y1, z0], c, k, [e * n[0], n[1], 0]); };
    if (kit.tour) ceiling(strip, L, kit); else { const N = Y1 < C - .12 ? 4 : 1, at = j => { const y = Y1 + (C - .03 - Y1) * j / N; return [Math.min(W - .16 * j / N, L.wide(y)), y]; }; for (let j = 0; j < N; j++) strip(...at(j), ...at(j + 1), kit.ceil); strip(at(N)[0], C - .03, .6, C, kit.ceil); } const glow = kit.warm ? '#fff0d2' : '#fffdf6';
    if (kit.tour) ; else if (kit.lamp === 'tube') { strip(.6, C, 0, C + .01, kit.ceil); for (let q = A + 1.4; q < B - 1; q += 2.3) b.box(Math.min(e * .34, e * .42), Math.max(e * .34, e * .42), C - .06, C - .03, q - .3, q + .3, glow, 1); }
    else { strip(.6, C, .42, C, glow, 1); strip(.42, C, 0, C, kit.ceil); }
    if (kit.rack) { const y = Math.min(C - .3, Math.max(top + .07, F + 1.72)), d = Math.min(.42, W * .32); strip(Math.min(W, L.wide(y + .03)), y + .03, W - d, y, kit.rack); b.box(Math.min(e * (W - d), e * (W - d - .03)), Math.max(e * (W - d), e * (W - d - .03)), y - .02, y + .05, A + .4, B - .1, kit.rack); }
    if (kit.strap && L.straps.length) { const side = L.straps.filter(h => h.x * e > 0); if (side.length) { const x = side[0].x, zs = side.map(h => h.z), y = F + 1.86; b.box(x - .016, x + .016, y - .016, y + .016, Math.min(...zs) - .25, Math.max(...zs) + .25, kit.pole); for (const h of side) { b.box(h.x - .012, h.x + .012, F + h.h + .06, y, h.z - .02, h.z + .02, kit.strap); for (const [y0, y1, z0, z1] of [[.055, .08, -.055, .055], [-.05, -.028, -.065, .065], [-.04, .07, -.07, -.05], [-.04, .07, .05, .07]]) b.box(h.x - .01, h.x + .01, F + h.h + y0, F + h.h + y1, h.z + z0, h.z + z1, kit.strap); } } }
    yield;
    if (metro && kit.pole) for (const d of s.doors) for (const g of [-1, 1]) { const q = d + g * (s.dw / 2 + .1), x = e * (W - .52); if (q < A || q > B) continue; b.box(x - .017, x + .017, F, C, q - .017, q + .017, kit.pole); b.box(Math.min(X, x), Math.max(X, x), F + .35, F + .95, q - .012, q + .012, '#c9d2d6'); }
  }
  b.quad([-W, F, A], [-W, F, B], [W, F, B], [W, F, A], kit.floor, 0, [0, 1, 0]);
  // 電車的車廂之間是貫通的，地板與天花板接到隔壁那節
  if (L.tram) for (const [z0, z1] of [[-s.L - .2, A], ...s.p.cab ? [] : [[B, s.L + .2]]]) for (const [y, n, c] of [[F, 1, kit.floor], [C - .16, -1, kit.ceil]]) b.quad([-1.12, y, z0], [-1.12, y, z1], [1.12, y, z1], [1.12, y, z0], c, 0, [0, n, 0]);
  // 車廂兩端與客室隔板。對號車的隔板中間是自動門，通勤車的車端是貫通道
  const end = (z, gap, col) => { for (const n of [-1, 1]) { const q = z + n * .012; for (const e of [-1, 1]) { const top = Math.max(gap, Math.min(W, L.wide(C))); b.quad([e * gap, F, q], [e * W, F, q], [e * W, L.Y1, q], [e * gap, L.Y1, q], col, 0, [0, 0, n]); b.quad([e * gap, L.Y1, q], [e * W, L.Y1, q], [e * top, C, q], [e * gap, C, q], col, 0, [0, 0, n]); } if (gap) b.quad([-gap, F + 1.95, q], [gap, F + 1.95, q], [gap, C, q], [-gap, C, q], col, 0, [0, 0, n]); } };
  const cabAt = s.p.cab ? 1 : 0, open = L.tram ? W - .12 : metro ? .62 : 0; end(A, s.p.edge && !cabAt || s.p.d ? 0 : open, kit.end); if (!(kit.free && cabAt)) end(B, cabAt ? 0 : open, cabAt ? '#8b9092' : kit.end);
  if (kit.rows) { const z = L.zs; if (z[0] - .75 > A + .2) end(z[0] - .72, .4, kit.end); if (z.at(-1) + .75 < B - .2) end(z.at(-1) + .75, .4, kit.end); }
  if (kit.tour) furnish(b, L, kit); const pitch = kit.rows ? 0 : .47; if (!kit.tour) for (const q of L.seats) { chair(b, L, q, q.first ? { ...kit, cloth: q.first.cloth } : kit, q.first ? q.first.w : kit.rows ? Math.min(.47, L.W * .335) : .44, pitch); yield; }
  L.cab = null; if (cabAt && front) cabRoom(b, L, kit, front);
  return b.geometry(T);
}
// 機車：駕駛室看得進去，其餘是封閉的機械室
function loco(b, L, kit, front) {
  const { s, F, C, W } = L; if (s.hood) { L.cab = { z: -99, driver: cabHood(b, s.hood, L.desk) }; return; }
  // 橫隔板的上緣照車頂的弧度收，不能方方正正頂出肩膀
  const wide = widthOf(s.p); let Y1 = C; while (Y1 > F + 1.2 && wide(Y1) < W) Y1 -= .02; const top = Math.min(W, Math.max(.1, wide(C))), board = (z, n) => { q([-W, z], [W, z], F, Y1, n); if (Y1 < C) b.quad([-W, Y1, z], [W, Y1, z], [top, C, z], [-top, C, z], '#5d6467', 0, n); };
  if (front) cabRoom(b, L, kit, front); const c = L.cab, z0 = -s.L + .1, z1 = -s.L + 2.4, q = (p, r, y0, y1, n) => b.quad([p[0], y0, p[1]], [r[0], y0, r[1]], [r[0], y1, r[1]], [p[0], y1, p[1]], '#5d6467', 0, n);
  for (const n of [-1, 1]) q([n * .3, z0], [n * .3, z1], F, C, [n, 0, 0]); board(z1, [0, 0, -1]); board(L.B, [0, 0, 1]); b.quad([-W, F, z0], [-W, F, z1], [W, F, z1], [W, F, z0], '#2c2e32', 0, [0, 1, 0]);
  L.cab = { ...c, z: -99 };
}
// 車頭裡面：照車款的駕駛室（cab-kit.mjs），加上地板、天花板與側牆。at(y) 是車頭中央在高度 y 的前緣，half 是半寬，glass 是前窗上下緣
function cabRoom(b, L, kit, { at, half, glass }) {
  const { s, F, W, C } = L, B = L.B, r = s.r, desk = Math.min(glass[0] - .03, glass[1] - .5), nose = at(desk) - .12;
  const X = W - .02, { floor, driver } = placeCab(b, L.desk, { at, half, sill: glass[0], low: F, high: kit.free ? F : F + .75, back: B, wall: X }), wide = L.wide || widthOf(s.p), Xc = Math.min(X, wide(C)), Yt = L.Y1 ?? (() => { let y = C; while (y > F + 1.2 && wide(y) < X) y -= .02; return y; })();
  // 從 z0 到 z1 的一片，寬度跟著車頭收窄；ys 是要避開的高度
  const slab = (z0, z1, y0, y1, w, ys, col, n) => { const K = 8, row = j => { const z = z0 + (z1 - z0) * j / K; return [Math.max(0, Math.min(w, ...ys.map(y => half(y, z) - .07))), y0 + (y1 - y0) * j / K, z]; };
    for (let j = 0; j < K; j++) { const [x0, a, p] = row(j), [x1, c, q] = row(j + 1); b.quad([-x0, a, p], [x0, a, p], [x1, c, q], [-x1, c, q], col, 0, n); } };
  slab(B, nose, floor, floor, X, [floor], '#2c2e32', [0, 1, 0]); const zc = Math.max(B, at(C - .1) - .2); let Cn = C; while (Cn > C - .6 && at(Cn + .04) < zc) Cn -= .01; Cn = Math.min(Cn, kit.brow ?? C);   // 長鼻車頭的車頂往前降，天花板跟著斜下去；brow 是車頂燈的凹槽底下
  slab(B, zc, C, Cn, Xc, [C], '#6d7276', [0, -1, 0]);
  for (const e of [-1, 1]) { const w = (z0, z1, y0, y1) => z1 > z0 && b.quad([e * X, y0, z0], [e * X, y0, z1], [e * X, y1, z1], [e * X, y1, z0], '#7b8085', 0, [-e, 0, 0]); const D = s.doorGlass, holes = [...s.crews ? D.spans.filter(a => a[0] > 0).map(a => [...a, D.lo, D.hi]) : [], ...s.cabs.filter(g => g.z - g.w / 2 > B).map(({ z, w, y = s.cabY, h = s.cabH }) => [z - w / 2, z + w / 2, y - h / 2 + .03, Math.min(Yt, y + h / 2 - .03)])].sort((p, q) => p[0] - q[0]); let t = B; for (const [z0, z1, y0, y1] of holes) { if (z0 < t) continue; w(t, z0, F, Yt); w(z0, z1, F, y0); w(z0, z1, y1, Yt); t = z1; } w(t, r, F, Yt); if (Yt < C) b.quad([e * X, Yt, B], [e * X, Yt, r], [e * Xc, C, r], [e * Xc, C, B], '#7b8085', 0, [-e, 0, 0]); }
  L.cab = { z: kit.free ? 99 : B + .02, driver };
}

// ── 材質：光照與新自強同一套，窗戶改查開孔表 ──
const light = LIGHT.replace('uniform vec4 weather,bay90;', 'uniform vec4 weather,win9;uniform vec3 box9;uniform float car9,turn9,cabz9;' + CUT)
  .replace(/float t=\(\(sun9\.x[\s\S]*?\n\}/, `float t=((sun9.x>0.?box9.z:-box9.z)-p.x)/sun9.x;if(t<0.)return 0.;vec3 q=p+sun9*t;vec4 c=cut90(q.z*turn9,int(car9));
 return max(smoothstep(.02,.07,-c.x)*(1.-smoothstep(win9.y*.5-.08,win9.y*.5-.03,abs(q.y-win9.x))),smoothstep(.0,.04,-c.y)*(1.-smoothstep(win9.w-.05,win9.w,abs(q.y-win9.z))))*mix(1.,.45,min(1.,t/2.6));
}`).replace('smoothstep(1.2,2.05,p.y)', 'smoothstep(box9.x+.05,box9.x+.9,p.y)').replace('d=1.4-s*p.x', 'd=max(0.,box9.z-s*p.x)');
if (light.includes('bay90')) throw Error('車內光照對不上');
const swap = (s, list) => { for (const [a, b] of list) { if (!s.includes(a)) throw Error('車內材質對不上：' + a.slice(0, 40)); s = s.replace(a, () => b); } return s; };
// 位置要用車廂自己的座標乘 modelViewMatrix：離線路起點幾十公里時，先算出世界座標再乘，顯示卡的小數只剩公釐，面與面的交界會抖
const SHELL2 = { v: swap(SHELL.v, [['projectionMatrix*viewMatrix*w', 'projectionMatrix*(modelViewMatrix*vec4(position,1.))']]), f: swap(SHELL.f, [[LIGHT, light], ['step(5.97,at9.z)*step(3.,bay90.z)*cab90', 'step(cabz9,at9.z)']]) }, RIDER2 = { v: swap(RIDER.v, [['projectionMatrix*viewMatrix*w4', 'projectionMatrix*(modelViewMatrix*vec4(p,1.))']]), f: swap(RIDER.f, [[LIGHT, light], ['step(5.97,at9.z)*cab90', 'step(cabz9,at9.z)']]) };

// 車身材質畫遠處車廂用的座位表。wear(who) 是這個人的上衣顏色
function chart(T, plans, kit, wear) {
  // 車身材質畫遠處車廂用的座位表：一格一個座位，rgb 上衣、a 有沒有人與髮色
  const N = 256, seats = new Uint8Array(N * 16 * 4), bays = Array.from({ length: 16 }, () => new T.Vector4(0, 1, 0, 1)), table = new T.DataTexture(seats, N, 16), live0 = plans.find(L => !L.empty || L.open);
  const cols = kit.rows ? [...new Set(live0.seats.map(s => +s.x.toFixed(2)))].sort((a, b) => a - b).slice(0, 5) : (() => { const x = Math.max(...plans.flatMap(L => L.seats || []).map(s => Math.abs(s.x))); return [-x, x, -.3, .3]; })();
  const mirror = cols.every(x => cols.some(y => Math.abs(x + y) < .03)); // 左右座位數不同的車，尾車的排列是反的，遠處看不出來
  function mark(i) {
    const L = plans[i], n = cols.length, o0 = i * N * 4; seats.fill(0, o0, o0 + N * 4); if (L.empty) { bays[i].set(0, 1, 0, 1); table.needsUpdate = true; return; }
    const zs = L.seats.map(s => s.z * L.s.m), step = kit.rows ? L.rows.pitch : .5, z0 = Math.min(...zs), count = Math.min(Math.floor(N / n), Math.round((Math.max(...zs) - z0) / step) + 1); bays[i].set(z0, step, count, L.s.f);
    const dot = (x, z, w) => { let c = 0, d = 9; for (const [k, v] of cols.entries()) { const e = Math.abs(v - x * L.s.m); if (e < d) d = e, c = k; } const o = o0 + (clamp(Math.round((z * L.s.m - z0) / step), 0, count - 1) * n + c) * 4; hex(wear?.(w) || BASE[w.cast], o, seats); seats[o + 3] = 100 + w.look % 155; };
    for (const s of L.seats) if (s.who) dot(s.x, s.z, s.who); for (const u of L.up) dot(clamp(u.x, -.3, .3), u.z, u.who); table.needsUpdate = true;
  }
  return { table, bays, cols, mirror, mark };
}
/** 旁邊的車只畫得到窗裡的椅子與人影：不載人物模型，只要這張表 */
export function createCrowd(T, key, kit, shapes, mids, seed) {
  const rnd = rng(seed), plans = fit(key, kit, shapes, mids); for (const L of plans) if (!L.empty) fill(L, kit, rnd);
  const c = chart(T, plans, kit, w => wearOf(w.cast, w.look).top); for (const i of plans.keys()) c.mark(i); return c;
}

// stage 是月台上的車（near.mjs）：
//   crew(i) 這節車廂指定要坐哪一批人 { list, people, cabin, on：哪幾節各挪多少, way }，沒有就照自己排的；reach、most、keep 是幾公尺內、同時最多幾節、暫時看不到的留幾節；
//   uniforms 是車門那一份數值（form-doors.mjs）：客室跟著車身的門窗挪，人正要從哪扇門走進真的車廂，那扇門裡就不畫這一份
const STAGE = `${READ}uniform vec4 door9[16];uniform float half137,real137[16];uniform vec3 eye137[16];uniform vec2 span137[16];varying float move9;`;
const staged = (q, rider) => { const at = rider ? 'p' : 'position', from = rider ? 'texelFetch(who9,ivec2(0,int(aux.y+.5)),0).z' : 'position.z'; return {
  v: 'uniform float car9,turn9;varying float move9;' + READ + swap(q.v, [['void main(){', `void main(){move9=move137*slide9(${from}*turn9,int(car9)).x*turn9;`]]).replaceAll(`vec4(${at},1.)`, `vec4(${at}+vec3(0.,0.,move9),1.)`),
  // 門洞裡的這一份在透明度記 .5：真的車廂畫上去的時候，擋在前面的人要留著、這一份不擋（見 seat/cabin.mjs 的 CUT）
  f: STAGE + swap(q.f, [['void main(){', `void main(){
 int i9=int(car9);if(real137[i9]>=1.){vec3 e=eye137[i9],d=vec3(at9.x*turn9,at9.y,(at9.z+move9)*turn9)-e;float t=(side137[i9]*half137-e.x)/d.x;vec3 c=e+d*t;
  if(t>0.&&t<1.&&c.z>span137[i9].x&&c.z<span137[i9].y&&c.y>door9[i9].y-.05&&c.y<door9[i9].z+.05&&slide9(c.z+move137*slide9(c.z,i9).y,i9).z<0.)discard;}`]]).replace(/(gl_FragColor=vec4\(.*?),1\.\);/g, '$1,real137[i9]>0.?.5:1.);') }; };
let ONSTAGE = null;
export async function createCabin({ T, key, kit, shapes, mids, uniforms: U, holes, seed, lite, front, stage = null }) {
  const rnd = rng(seed), plans = fit(key, kit, shapes, mids), [folks, desk] = await Promise.all([createFolks(T, lite), loadCab(key)]), sec = () => window.trip23?.feed?.at?.() ?? window.RideEnv?.state?.offset ?? 36000, kind = SEATS[kit.seats || key]?.kind || 'end';
  for (const L of plans) { L.desk = desk; if (!L.empty || L.open) fill(L, kit, rnd); }
  const { table, bays, cols, mirror, mark } = chart(T, plans, kit, w => folks.wearOf(w.cast, w.look).top);
  const live0 = plans.find(L => !L.empty || L.open); for (const i of plans.keys()) mark(i);
  const crewIn = i => plans[0].tram || i === (plans.length > 1 ? kit.room ?? ROOM : 0);
  let manned = true;
  function crowd(i) {
    const L = plans[i], driver = manned && L.cab?.driver && i === 0 ? { cast: 4, look: 37, wear: { top: '#34425f', bottom: '#23262c' }, kind: 'plain', driver: true, side: 0, turn: 0, ...L.cab.driver, f: 1, seat: .45 } : null; if (L.empty && !L.open) return driver ? [driver] : [];
    const from = stage ? stage.crew(i) : crewIn(i) && !L.open && window.riders9?.aboard?.().length ? window.riders9.now : null;
    if (from || stage && L.met) { // 車內的人換上來；這一節不再對到車內那一節時，換回原本的人
      const list = from ? [...from.list].filter(O => Math.abs(O.x) < 1.5).map(O => ({ cast: (from.people[O.pid].cast ?? O.pid) % 20, look: O.look >>> 0, x: O.x, d: O.d, q: O.q, a: O.a, grip: O.hold > .5 ? O.grip : null })) : [], sig = a => a.seats.map(s => s.who?.look ?? '').join() + a.up.map(u => u.who.look + ':' + u.z.toFixed(1)).join();
      const next = !from ? { seats: L.seats.map((s, k) => ({ ...s, who: L.first.who[k] })), up: L.first.up } : list.length && fits(key, from.cabin?.id) ? board(L, list, from.cabin, from.on?.get(i), from.way) : null; if (next) { L.met = !!from; if (sig(next) !== sig(L)) { Object.assign(L, next); mark(i); } }
    }
    // 緊貼車端牆的位子不坐人，腿會伸到牆外
    const out = L.seats.filter(s => s.who && (kit.rows || L.tram || s.z > L.A + .36 && s.z < L.B - .36)).map(s => { const mood = moodAt(s.who.look, sec(), kind), near = L.W - Math.abs(s.x) < .5 && !s.wall; return { ...s.who, wear: folks.wearOf(s.who.cast, s.who.look), kind: mood, side: near ? Math.sign(s.x) * (Math.cos(s.yaw) > 0 ? 1 : -1) : 0, yaw: s.yaw, turn: (s.who.look % 97 / 97 - .5) * .1, x: s.x - (s.wall ? Math.sign(s.x) * clamp(.365 - L.W + Math.abs(s.x), 0, .07) : 0), y: L.F, z: s.z, f: 1, seat: s.y }; }); // 靠牆的椅子淺，人往前坐，背才不會從椅背後面穿出來
    for (const u of L.up) { const S = Math.sin(u.yaw), C = Math.cos(u.yaw), g = u.grip, X = g ? g.x - u.x : 0, Z = g ? g.z - u.z : 0, near = g && Math.hypot(X, Z) < .55; out.push({ ...u.who, wear: folks.wearOf(u.who.cast, u.who.look), kind: 'phone', stand: true, grip: near ? [X * C - Z * S, g.h, X * S + Z * C] : null, side: 0, yaw: u.yaw, turn: 0, x: u.x, y: L.F, z: u.z, f: 1, seat: 0 }); }
    if (driver) out.push(driver);
    return out;
  }
  const shared = { holes90: { value: holes } }; for (const k of ['sunDir90', 'sunCol90', 'hemiSky90', 'hemiLand90', 'haze90', 'mist90', 'rain90', 'clock90', 'weather']) shared[k] = U[k];
  const FAR = lite ? 9 : 22, spot = new T.Vector3(), back = new T.Matrix4(); let second = false; // 離這麼遠（公尺）就用粗的人物
  const away = (i, m, eye) => { const L = plans[i], q = spot.copy(eye).applyMatrix4(back.copy(m).invert()), z = q.z * L.s.m; return Math.hypot(q.x, q.y - 1.6, Math.max(0, L.A - z, z - L.B) || 0); };
  const rooms = new Map(), half = new T.Matrix4().makeRotationY(Math.PI), looks = stage ? ONSTAGE ||= { shell: staged(SHELL2), rider: staged(RIDER2, true) } : { shell: SHELL2, rider: RIDER2 }; let look = 0, work = null, worked = 0;
  function* make(i) {
    const L = plans[i], g = yield* shell(T, L, kit, seed, front(i));
    if (rooms.has(i)) { g.dispose(); return rooms.get(i); } // 途中已經先切到車外、蓋好了
    const s = L.s, D = s.doorGlass, u = { ...shared, box9: { value: new T.Vector3(L.F, L.C, s.skin) }, win9: { value: new T.Vector4(s.cy, s.ch, (D.lo + D.hi) / 2, (D.hi - D.lo) / 2) }, car9: { value: i }, turn9: { value: s.m }, cabz9: { value: L.cab?.z ?? 99 } }, mat = (q, o) => new T.ShaderMaterial({ vertexShader: q.v, fragmentShader: q.f, uniforms: { ...u, ...stage?.uniforms, ...o }, side: T.DoubleSide });
    const r = new T.Group(), a = new T.Mesh(g, mat(looks.shell, {})); let b = null; r.name = `車廂內 ${i + 1}`; r.matrixAutoUpdate = false; const own = m => { r.add(m); m.frustumCulled = false; m.matrixAutoUpdate = false; }; own(a);
    const drop = () => { if (!b) return; b.removeFromParent(); b.geometry.dispose(); b.material.dispose(); b.data.dispose(); b = null; };
    r.check = () => { const list = crowd(i), k = list.map(w => w.look + w.kind + (w.stand ? w.z.toFixed(1) : '')).join(); if (k !== r.who) { r.who = k; r.job = folks.job(list); } };
    r.step = ms => { const w = r.job?.step(ms); if (!w) return; r.job = null; drop(); b = new T.Mesh(w.g, mat(looks.rider, { who9: { value: w.data }, cloth9: { value: folks.map } })); b.data = w.data; own(b); r.detail = w.detail; r.updateMatrixWorld(true); r.ready = true; r.count = w.n; };
    r.free = () => { r.removeFromParent(); drop(); a.geometry.dispose(); a.material.dispose(); }; r.check(); rooms.set(i, r); return r;
  }
  function room(i) { const steps = make(i); let s; do s = steps.next(); while (!s.done); return s.value; }
  return { plans, table, bays, cols, rooms, crowd, box: [live0.F, live0.C, live0.W],
    frame(root, near, objects, eye) {
      const want = stage ? near.filter(i => (!plans[i].empty || plans[i].loco || plans[i].open) && away(i, objects[i].matrixWorld, eye) < stage.reach + (rooms.has(i) ? 3 : 0)).slice(0, stage.most) : plans[0].tram ? [...plans.keys()] : near.filter(i => !plans[i].empty || plans[i].loco || plans[i].open).slice(0, lite ? 2 : 3), now = performance.now();
      // 手機上明顯較遠的那一節用畫在玻璃上的簡化版
      if (lite && !stage && want.length === 2 && !plans[0].tram) { const [near, far] = want.map(i => away(i, objects[i].matrixWorld, eye)); second = far < Math.max(13, near + 8) + (second ? 2 : 0); if (!second) want.pop(); }
      const next = want.find(i => !rooms.has(i)); if (next != null && !stage) room(next);
      if (now - look > 2000) { look = now; for (const i of want) rooms.get(i)?.check(); if (stage && plans[0].tram) for (const i of plans.keys()) if (!rooms.has(i)) crowd(i); } // 輕軌整列是同一間客室：還沒蓋出立體車內的那幾節，窗上畫的簡化旅客也換成同一批人
      const busy = want.map(i => rooms.get(i)).find(r => r?.job);
      if (!stage) busy?.step(lite ? 5 : 6);
      else if (now - worked > 8) { // 車一邊開進來一邊蓋，一格只做一點；人先做完再蓋下一節的殼
        const ms = lite ? 4 : 6; if (busy) busy.step(ms); else if (next != null) { if (work?.i !== next) work = { i: next, steps: make(next) }; while (!work.steps.next().done) if (performance.now() - now > ms) break; if (rooms.has(next)) work = null; } worked = performance.now();
      }
      // 第一次露面前先在背景編好，切到車外那一格才不會頓；編好之前照樣畫沒有立體車內的窗
      const live = want.filter(i => { const r = rooms.get(i); return r?.ready && (r.sent ||= globalThis.ready90?.(r) !== false); });
      for (const [i, r] of rooms) { const on = live.includes(i); if (on) { if (r.parent !== root) root.add(r); r.matrix.copy(objects[i].matrix); if (plans[i].s.m < 0) r.matrix.multiply(half); r.matrixWorldNeedsUpdate = true; r.updateMatrixWorld(true); r.detail(r.rough = away(i, objects[i].matrixWorld, eye) > (r.rough ? FAR - 1 : FAR)); } r.visible = on; if (!want.includes(i) && rooms.size > (stage?.keep ?? 5)) { r.free(); rooms.delete(i); } }
      return live;
    },
    // 整趟都是同一列車：切到車外以前先把車頭這幾節蓋好，一小步一小步做，切過去那一格才不會停住
    *ahead() {
      for (const i of plans[0].tram ? plans.keys() : [...plans.keys()].filter(i => !plans[i].empty || plans[i].loco || plans[i].open).slice(0, lite ? 2 : 3)) {
        const r = rooms.get(i) || (yield* make(i));
        while (r.job) { r.step(4); yield; }
      }
    },
    // 駕駛室裡有沒有人：交班的時候，下車的走了、接班的還沒上去
    driving(on) { manned = on; rooms.get(0)?.check(); },
    // 馬上重看一次車上是誰（名單換了）
    recheck() { look = 0; },
    // 車開走、先收起來：蓋好的客室放掉。換一班車再開出來時是另一批人
    rest(seed) { for (const r of rooms.values()) r.free(); rooms.clear(); work = null; if (seed != null) { const rnd = rng(seed); for (const L of plans) if (!L.empty) { fill(L, kit, rnd); mark(L.i); } } },
    dispose() { for (const r of rooms.values()) r.free(); rooms.clear(); folks.dispose(); table.dispose(); } };
}
