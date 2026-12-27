#!/usr/bin/env node
// 列車視角（車窗 3D）的本線與鄰股修順。線形的點來自地圖，一點一點手畫的：本線有的彎只用兩三個點，變成十幾公尺內急轉一下；
// 鄰股（對向正線、側線）整條沒有修圓，從車頭看對向的鋼軌、道床、高架橋面就是一段一段折的。
//   本線：只在急轉的地方，讓彎度慢慢變（磨的是彎度的變化，圓弧和緩和曲線本身不變），最多離原位 OWN 公尺，站內幾乎不動。
//         兩個方向畫得太近、會車時車身會碰到的地方，兩條各往外讓一點（同高才算；共用一條軌、橫渡線前後不動）。
//   鄰股：換成「離本線多遠」再磨平。跟反方向自己的中心線是同一條軌的，直接照那條線放，兩個方向看到同一條軌；其餘離原位最多 LIMIT 公尺。
//         道岔接在別股上的那一端跟著那一股走，不會脫開。
//         島式月台旁邊的對向正線，照月台另一邊的邊緣擺平行、跟本線同高（月台寬度是固定的，地圖的軌距忽寬忽窄，會壓進月台或空一大塊）。
//   高度：只有層數或種類標示不同、其實同高的鄰股拉到跟本線同高；高鐵對向正線空著的幾段、起訖站差一小段的，照反方向補上。
// 其餘里程、高度、型別（橋、隧道）、條數和序號都不變。
// 改寫 ride、ride/tra、ride/all 的 runtime/modules/curves/data/js/<線路>.js（主程式只核對來源點數，點數可以變）。
// 從地圖原始的點只跑一次；要重來先把資料檔還原，疊著跑會越磨越多。改完要重跑 build_ride_platforms.mjs；台鐵另外要 spread_ride_parallels.mjs --list 與 build_ride_map_yards.mjs。
//
//   node scripts/smooth_ride_lines.mjs [線路…]          修（線路可寫開頭，例如 mrt- krtc-；不寫就是全部）
//   node scripts/smooth_ride_lines.mjs --list [線路…]   只列出還要動的，不寫檔（有的話離開碼 1）
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {tm2} from './lib/ride-map-yards.mjs';
import {withDirectionalTracks} from '../rail-3d/physical/directional-tracks.js';
import {withVerifiedSidings} from '../rail-3d/physical/verified-sidings.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), STEP = 2;
const KINK = 1.2;         // 4 m 內突然轉這麼多度就算折（本線自己的彎已扣掉）
const WAVE = 130;         // 比這短（公尺）的左右晃動磨掉
const SEAM = 24;          // 照反方向中心線放的地方：那條線已經順了，只抹掉接縫
const FORK = 45;          // 道岔前後：曲線本來就急，只磨掉手畫的抖動
const BENT = .5;          // 磨完方向差超過這麼多度的地方才算急轉
const SAME = 2.6;         // 跟反方向自己的中心線差這麼近的，就是同一條軌
const TIGHT = 3.4;       // 台鐵：反方向的本線在地圖上靠到比這還近、這一股原本畫得比較開，是地圖把兩條本線畫黏了，不照它放
const LIMIT = 1;          // 離地圖原本的位置最多這麼遠
const NEAR = 3.3;         // 磨平後兩股中心不會比這更近（原本就更近的維持原樣）
const OWN = .8;           // 本線離原位最多這麼遠
const MAP = 1.5;          // 台鐵改過線的地方，本線離地圖股道最多這麼遠（地圖自己的折角磨圓後會差一點；realign_ride_lines.mjs --check 的門檻是 1.6）
const CLEAR = {thsr: 3.7, mrt: 3.5, 'mrt-BR': 3, 'mrt-Y': 3, krtc: 3.5, 'krtc-C': 3, tymc: 3.4, tmrt: 3.3, sanying: 3, ntalrt: 3, ntdlrt: 3};   // 兩條正線中心至少隔這麼遠（車寬加三、四十公分）；台鐵、林鐵不管
const DECK = {under: [3.5, 3.5], open: [1, 2]}, EASE = 90;   // 島式月台旁的對向軌最多往內、往外移多少（地下站的地圖位置只是概略；地面和高架是照空照圖畫的，會壓到月台才多讓）；離開月台後多遠內接回原位
const PACE = {tra: 500}, SHARE = .3, DEEP = .8;   // 並行的兩個方向，間距每幾十公尺忽寬忽窄（兩條線是分開描的）：比 PACE 短的起伏磨掉，兩邊各讓一半、最多 SHARE；隧道裡空照看不到，地圖位置是估的，最多 DEEP
const HOLD = 90;          // 停車點前後這麼遠是月台，本線幾乎不動
const PINNED = {'afr-main-1-a': [1440]};   // 這幾股不磨：嘉義站場的岔道有一段寫死在車包裡，跟這一股頭尾相接，單獨磨它接點會變尖
const BEND = {thsr: 260, tra: 150, mrt: 110, 'mrt-BR': 70, 'mrt-Y': 70, krtc: 110, 'krtc-C': 45, tymc: 110, tmrt: 90, sanying: 80, ntalrt: 40, ntdlrt: 45, afr: 36};   // 本線彎度在多長的距離內慢慢變
// 地圖當初畫錯、列車跟著錯的：這一段不看原來的點，直接從兩頭接過去
const WRONG = {'mrt-BR-b': [[2440, 2550]]};   // 葫洲→東湖：順著橫渡線跨到對向軌又跨回來，實際是兩條直的高架軌
const TURN = .7 * Math.PI / 180, SAG = .02;   // 新的點多密：每一點最多轉 0.7 度、弦離弧 2 cm 內

const DIRS = {tra: 'ride/tra/runtime/', mrt: 'ride/runtime/'}, dirOf = id => ROOT + '/' + (DIRS[id.split('-')[0]] || 'ride/all/runtime/');
const round = (v, k) => Math.round(v * k) / k;
const find = (p, s) => { let a = 0, b = p.length - 1; while (a + 1 < b) { const m = a + b >> 1; if (p[m][3] <= s) a = m; else b = m; } return a; };
const along = (p, s, c) => { const a = find(p, s), u = p[a], v = p[a + 1]; return u[c] + (v[c] - u[c]) * Math.max(0, Math.min(1, (s - u[3]) / (v[3] - u[3] || 1))); };

function load(id) {
  const base = dirOf(id), file = `${base}modules/curves/data/js/${id}.js`, text = fs.readFileSync(file, 'utf8'), a = text.indexOf(']={') + 2, b = text.lastIndexOf('}') + 1, data = JSON.parse(text.slice(a, b));
  const win = {location: {search: ''}, document: {baseURI: 'http://x/', currentScript: null}, URL, URLSearchParams, console}; win.window = win; win.globalThis = win; vm.createContext(win);
  vm.runInContext(fs.readFileSync(base + 'modules/curves/curve90.js', 'utf8'), win); vm.runInContext(fs.readFileSync(`${base}physical/${id}.js`, 'utf8'), win);
  const curve = win.curve90.curve(data), n = Math.floor(data.p.at(-1)[3] / STEP) + 1;
  const cut = s => { const o = curve(s, s), f = curve(s + 5, s), k = curve(s - 5, s), x = f[0] - k[0], y = f[1] - k[1], r = Math.hypot(x, y) || 1; return {E: o[0], N: o[1], h: o[2], cs: y / r, sn: -x / r}; };
  const line = {}; line.window = line; vm.runInNewContext(fs.readFileSync(`${base}lines/${id}.js`, 'utf8'), line);
  return {id, file, curve, raw: {path: line.railPath, parallel: win.railPhysical.parallel}, head: text.slice(0, a), tail: text.slice(b), data, types: win.railPhysical.types, runs: win.railPhysical.runs, cut, axis: Array.from({length: n}, (_, i) => cut(i * STEP)), n};
}
const lateral = (c, E, N) => (E - c.E) * c.cs + (N - c.N) * c.sn;

// 一股在每 2 m 的橫距；兩端不滿一格的補到格子外面，磨的時候才不會漏掉端點
function sample(L, p, k) {
  const a = Math.max(0, Math.floor(p[0][3] / STEP)), b = Math.min(L.n - 1, Math.ceil(p.at(-1)[3] / STEP)); if (b - a < 2) return null;
  const x = Array.from({length: b - a + 1}, (_, i) => { const s = Math.max(p[0][3], Math.min(p.at(-1)[3], (a + i) * STEP)), c = Math.abs(s - (a + i) * STEP) > .01 ? L.cut(s) : L.axis[a + i]; return lateral(c, along(p, s, 0), along(p, s, 1)); });
  return {k, p, a, b, x};
}

// 前一條的尾巴接後一條的頭：同一股在橋頭、換路段的地方拆成好幾條，要接起來一起磨
function chains(rows, main) {
  const next = new Map(), prev = new Map(), pairs = [];
  for (const u of rows) for (const v of rows) {
    if (u === v) continue; const ds = v.p[0][3] - u.p.at(-1)[3]; if (ds < -4.1 || ds > (main(u) && main(v) ? 25.1 : 12) || v.p.at(-1)[3] <= u.p.at(-1)[3]) continue;
    const w = Math.abs(v.x[0] - u.x.at(-1)); if (w < 1.2) pairs.push([w + Math.abs(ds) * .03, u, v]);
  }
  for (const [, u, v] of pairs.sort((p, q) => p[0] - q[0])) if (!next.has(u) && !prev.has(v)) next.set(u, v), prev.set(v, u);
  return rows.filter(u => !prev.has(u)).map(u => { const list = [u]; while (next.has(list.at(-1))) list.push(next.get(list.at(-1))); return list; });
}

// 使 Σ w(y−x)² ＋ Σ λ(二階差)² 最小：五對角方程，直接解。λ 可以一段一段不同（越大越平）
function flat(x, w, lam) {
  const n = x.length; if (n < 5) return x.slice();
  const D = new Float64Array(n), E = new Float64Array(n), F = new Float64Array(n), z = new Float64Array(n), y = new Array(n), l = i => i > 0 && i < n - 1 ? lam[i] : 0;
  for (let i = 0; i < n; i++) {
    const p = i > 0 ? E[i - 1] * D[i - 1] : 0, q = i > 1 ? F[i - 2] * D[i - 2] : 0;
    D[i] = w[i] + l(i - 1) + 4 * l(i) + l(i + 1) - (i > 0 ? p * E[i - 1] : 0) - (i > 1 ? q * F[i - 2] : 0);
    E[i] = i < n - 1 ? (-2 * (l(i) + l(i + 1)) - (i > 0 ? p * F[i - 1] : 0)) / D[i] : 0; F[i] = i < n - 2 ? l(i + 1) / D[i] : 0;
    z[i] = w[i] * x[i] - (i > 0 ? E[i - 1] * z[i - 1] : 0) - (i > 1 ? F[i - 2] * z[i - 2] : 0);
  }
  for (let i = n - 1; i >= 0; i--) y[i] = z[i] / D[i] - (i < n - 1 ? E[i] * y[i + 1] : 0) - (i < n - 2 ? F[i] * y[i + 2] : 0);
  return y;
}
const kinks = x => { const a = x.slice(1).map((v, i) => Math.atan((v - x[i]) / STEP) * 180 / Math.PI), out = []; for (let i = 1; i + 1 < a.length; i++) out.push(a[i + 1] - a[i - 1]); return out; };
const worst = x => kinks(x).reduce((m, v) => Math.max(m, Math.abs(v)), 0);

// 反方向自己走的那條線（已經修圓）在每一刀的橫距；沒有交到的是 null。對向正線其實就是它，兩個方向要看到同一條軌
function reverse(L) {
  const other = L.id.replace(/-(a|b)$/, (m, c) => c === 'a' ? '-b' : '-a'); if (other === L.id || !fs.existsSync(`${dirOf(other)}modules/curves/data/js/${other}.js`)) return () => null;
  const B = load(other).axis, G = 20, m = new Map(), key = (x, y) => Math.floor(x / G) * 1e6 + Math.floor(y / G); B.forEach((q, i) => { const k = key(q.E, q.N); m.has(k) ? m.get(k).push(i) : m.set(k, [i]); });
  const wrong = WRONG[other] || [], fixed = j => wrong.some(([a, b]) => j * STEP > a - 40 && j * STEP < b + 40);
  return (i, near) => {
    const c = L.axis[i]; if (!c) return null; const x = c.E + c.cs * near, y = c.N + c.sn * near; let best = null, was = false, high = 0;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const j of m.get(key(x + a * G, y + b * G)) || []) {
      const p = B[j], q = B[j + 1]; if (!q) continue; const u = (p.E - c.E) * -c.sn + (p.N - c.N) * c.cs, v = (q.E - c.E) * -c.sn + (q.N - c.N) * c.cs; if (u * v > 0 || u === v) continue;
      const t = u / (u - v), w = lateral(c, p.E, p.N) * (1 - t) + lateral(c, q.E, q.N) * t; if (best == null || Math.abs(w - near) < Math.abs(best - near)) best = w, was = fixed(j), high = p.h + (q.h - p.h) * t;
    }
    return best == null ? null : [best, was, high];
  };
}
// 高鐵的對向正線在站前後有幾段是空的，車包用寫死的座標補；線形修順後就對不上。照反方向的中心線補進資料，車包的補段看到接得起來就不會再補。
// 台鐵只補兩頭都在隧道裡的（view.js 用寫死的橫距接，跟前後對不上會歪一下）；露天的由 yards-map.js 補
function bridge(L, rev) {
  const P = L.data.parallel, x = (s, v) => { const c = L.cut(s); return lateral(c, v[0], v[1]); }; let n = 0;
  for (const u of P) {
    if (u.length < 2) continue; const s0 = u.at(-1)[3], x0 = x(s0, u.at(-1)), others = P.filter(v => v !== u && v.length > 1); if (others.some(v => v[0][3] < s0 + 4 && v.at(-1)[3] > s0 + 4 && Math.abs(x(s0 + 4, [along(v, s0 + 4, 0), along(v, s0 + 4, 1)]) - x0) < 2)) continue;
    let r = x0, hit = null; const add = []; for (let i = Math.ceil(s0 / STEP); i < L.n && i * STEP < s0 + 600; i++) {
      const q = rev(i, r); if (!q || Math.abs(q[0] - r) > (add.length ? .6 : 2.4)) break; r = q[0]; const s = i * STEP; hit = others.find(v => v[0][3] >= s - STEP && v[0][3] < s + STEP && v[0][3] > s0 + 4 && Math.abs(x(v[0][3], v[0]) - r) < 2.4); if (hit) break; if (s > s0 + 1) add.push([s, r, q[2]]);
    }
    if (!hit || !add.length || L.id.startsWith('tra-') && [u.at(-1), hit[0]].some(q => L.types[q[4]].kind !== 2 || L.types[q[4]].service)) continue; const v = hit[0], own = s => L.types[L.runs.findLast(k => k[0] <= s)?.[2] ?? L.runs[0][2]].kind, a = L.types[u.at(-1)[4]].kind, b = L.types[v[4]].kind, d0 = u.at(-1)[2] - add[0][2], d1 = v[2] - add.at(-1)[2], type = u.at(-1)[4];
    for (const [s, w, h] of add) { const c = L.cut(s), f = (s - s0) / (v[3] - s0), first = L.id.startsWith('tra-') || (a === b ? f < .5 : own(s) === a); u.push([round(c.E + c.cs * w, 1000), round(c.N + c.sn * w, 1000), round(h + d0 + (d1 - d0) * f, 1000), s, first ? type : v[4]]); }
    u.push(v.slice()); n++; console.log(L.id, `補對向空缺 ${s0}~${v[3]}`);
  }
  return n;
}
// 起訖站：對向正線差一小段沒畫到線端，照反方向的中心線補滿。淡海兩線在紅樹林是同一座月台，停車點在里程 0 之前，那一段照綠山線的資料補
const TWIN = {'ntdlrt-VB-a': 'ntdlrt-V-a'};
function reach(L, rev) {
  const main = p => p.length > 1 && !L.types[p[p.length >> 1][4]].service, P = L.data.parallel, end = L.data.p.at(-1)[3], x = q => { const c = L.cut(q[3]); return lateral(c, q[0], q[1]); }, own = s => along(L.data.p, s, 2);
  for (const u of P) for (const dir of [-1, 1]) {
    if (!main(u)) continue; const tip = dir < 0 ? u[0] : u.at(-1), gap = dir < 0 ? tip[3] : end - tip[3]; if (gap < 2 || gap > 40 || P.some(v => v !== u && main(v) && (dir < 0 ? v[0][3] < tip[3] - 1 : v.at(-1)[3] > tip[3] + 1))) continue;
    let r = x(tip); const add = [], dh = tip[2] - own(tip[3]); for (let i = dir < 0 ? Math.ceil(tip[3] / STEP) - 1 : Math.floor(tip[3] / STEP) + 1; i >= 0 && i < L.n; i += dir) { const q = rev(i, r); if (!q || Math.abs(q[0] - r) > .6 || Math.abs(r) < 1.8) break; r = q[0]; const s = i * STEP, c = L.axis[i]; add.push([round(c.E + c.cs * r, 1000), round(c.N + c.sn * r, 1000), round(own(s) + dh, 1000), s, tip[4]]); }
    if (!add.length) continue; dir < 0 ? u.unshift(...add.reverse()) : u.push(...add); console.log(L.id, `線端的對向軌補 ${add.length * STEP} m`);
  }
  if (!TWIN[L.id]) return; const u = P.find(main), v = load(TWIN[L.id]).data.parallel[0].filter(q => q[3] < Math.min(0, u[0][3])); if (v.length && Math.hypot(v.at(-1)[0] - u[0][0], v.at(-1)[1] - u[0][1]) < 30) { u.unshift(...v.map(q => [...q.slice(0, 4), u[0][4]])); console.log(L.id, `站後的對向軌補 ${Math.round(-v[0][3])} m`); }
}
// 反方向那條線走錯橫渡線的地方（WRONG）：這邊的對向軌也被拉到本線來、斷成兩條。照接直後的線放回去，中間補滿
function mend(L, rev) {
  const P = L.data.parallel.filter(p => p.length > 1), x = q => { const c = L.cut(q[3]); return lateral(c, q[0], q[1]); }, put = (s, X, q) => { const i = Math.round(s / STEP), r = rev(i, X); if (!r?.[1]) return null; const c = L.axis[i], h = q[2]; return [round(c.E + c.cs * r[0], 1000), round(c.N + c.sn * r[0], 1000), h, s, q[4]]; };
  const lost = P.flatMap(p => [0, 1].map(e => { const s = e ? p.at(-1)[3] : p[0][3], j = e ? p.at(-1)[3] - 100 : p[0][3] + 100; if (Math.abs(x(e ? p.at(-1) : p[0])) > 1.5 || j <= p[0][3] || j >= p.at(-1)[3]) return null; const X = lateral(L.cut(j), along(p, j, 0), along(p, j, 1)); return rev(Math.round(s / STEP), X)?.[1] ? {p, e, X} : null; }).filter(Boolean));
  for (const {p, X} of lost) p.forEach((q, i) => { const c = L.axis[Math.round(q[3] / STEP)], n = c && put(q[3], X, q); if (n) { const k = L.cut(q[3]), r = lateral(c, n[0], n[1]); p[i] = [round(k.E + k.cs * r, 1000), round(k.N + k.sn * r, 1000), q[2], q[3], q[4]]; } });
  for (const u of lost.filter(v => v.e)) { const v = lost.filter(v => !v.e && v.p[0][3] > u.p.at(-1)[3]).sort((a, b) => a.p[0][3] - b.p[0][3])[0], a = u.p.at(-1), b = v?.p[0]; if (!b || b[3] - a[3] > 60) continue; for (let s = Math.ceil(a[3] / STEP + .5) * STEP; s < b[3] - 1; s += 4) { const q = put(s, u.X, [0, 0, round(a[2] + (b[2] - a[2]) * (s - a[3]) / (b[3] - a[3]), 1000), s, a[4]]); if (q) u.p.push(q); } u.p.push(b.slice()); }
  if (lost.length) console.log(L.id, `對向軌從橫渡線放回原位 ${lost.length} 端`);
}
// 層數或種類標示不同的一段（一邊標 1、一邊標 2；隧道口一邊先進洞），畫的時候不會跟本線拉到同高；差不到 0.7 m 的只是標示不同，畫出來會突然高一階。照畫圖的規則先拉好：7.2 m 內同高，到 12.2 m 回到自己的高度
function even(L) {
  let n = 0; const own = s => L.types[L.runs.findLast(k => k[0] <= s)?.[2] ?? L.runs[0][2]], P = L.data.p; let last = 0;
  const high = s => { while (last && P[last][3] > s) last--; while (last < P.length - 2 && P[last + 1][3] < s) last++; const a = P[last], b = P[last + 1]; return a[2] + (b[2] - a[2]) * Math.max(0, Math.min(1, (s - a[3]) / (b[3] - a[3]))); };
  for (const p of L.data.parallel) { const apart = p.map((v, i) => { if (i === p.length - 1) return false; const a = L.types[v[4]], s = [v[3] + .01]; for (const [k] of L.runs) if (k > v[3] && k < p[i + 1][3]) s.push(k + .01); return s.map(own).some(b => !a.fly && !b.fly && (a.kind !== b.kind || a.layer != null && b.layer != null && a.layer !== b.layer)); });
    // 同一股在這裡換了標示、拆成前後兩條，中間不到 4 m 的接縫，車包在前後幾公尺也不會拉
    const seam = v => L.data.parallel.some(q => q !== p && q.length > 1 && (v[3] - p[0][3] < 8 && Math.abs(q.at(-1)[3] - p[0][3]) < 4 || p.at(-1)[3] - v[3] < 8 && Math.abs(q[0][3] - p.at(-1)[3]) < 4));
    const gap = p.map((v, i) => { if (!apart[i] && !apart[i - 1] && !(p.length > 1 && !L.types[v[4]].fly && seam(v))) return null; const c = L.cut(v[3]), u = Math.abs(lateral(c, v[0], v[1])), r = Math.max(0, Math.min(1, (12.2 - u) / 5)); return r ? [high(v[3]) - v[2], r * r * (3 - 2 * r)] : null; });
    // 一整段差距都小的才拉；中間差到 0.7 m 以上的是真的一上一下，整段不動
    for (let i = 0; i < p.length; i++) if (gap[i]) { let j = i; while (gap[j + 1]) j++; const g = gap.slice(i, j + 1); if (g.every(([d]) => Math.abs(d) <= .7) && g.some(([d]) => Math.abs(d) > .05)) for (let m = i; m <= j; m++) { p[m][2] = round(p[m][2] + gap[m][0] * gap[m][1], 1000); n++; } i = j; } }
  return n;
}
// 這一股哪幾段就是反方向的線：差距一直在 SAME 內、而且兩頭收在 0.3 公尺內（差越來越大是它走別股去了，不算）
function snap(c, rev, tra) {
  const d = c.x.map((v, i) => { const [r, fixed] = rev(c.a + i, v) || []; return r == null || Math.abs(r) < 1.8 || Math.abs(v) < 1.8 && !fixed || Math.abs(r - v) > (fixed ? 6 : 2.5 * SAME) || tra && !fixed && Math.abs(r) < TIGHT && Math.abs(v) - Math.abs(r) > .3 ? null : r - v; }), n = d.length, on = new Uint8Array(n);
  // 道岔處地圖畫得急，短短一段會差得比較多；差超過 SAME 又走了一百多公尺的是另一股
  for (let i = 0; i < n; i++) if (d[i] != null && Math.abs(d[i]) > SAME) { let j = i; while (j + 1 < n && d[j + 1] != null && Math.abs(d[j + 1]) > SAME) j++; if (j - i > (i && j < n - 1 ? 60 : c.side ? 0 : 20) || i && d[i - 1] == null || j < n - 1 && d[j + 1] == null) d.fill(null, i, j + 1); i = j; }
  for (let i = 0; i < n; i++) { if (d[i] == null) continue; let a = i, b = i; while (b + 1 < n && d[b + 1] != null && Math.abs(d[b + 1] - d[b]) < 1.6) b++; i = b; if (a > 0) while (a < b && Math.abs(d[a]) > .3) a++; if (b < n - 1) while (b > a && Math.abs(d[b]) > .3) b--; if (b - a >= 20) on.fill(1, a, b + 1); }
  // 換過去的量往外 60 公尺慢慢放掉；兩段中間很短的空隙直接連
  const out = new Array(n).fill(0); let last = -1; for (let i = 0; i < n; i++) if (on[i]) { if (last >= 0 && i - last > 1 && i - last < 60) for (let k = last + 1; k < i; k++) out[k] = d[last] + (d[i] - d[last]) * (k - last) / (i - last); else if (i - last > 1) { for (let k = 1; k < 30; k++) { if (last >= 0 && last + k < i) out[last + k] = d[last] * (1 - k / 30) ** 2 * (1 + 2 * k / 30); if (i - k > last) out[i - k] = d[i] * (1 - k / 30) ** 2 * (1 + 2 * k / 30); } } out[i] = d[i]; last = i; }
  if (last >= 0) for (let k = 1; k < 30 && last + k < n; k++) out[last + k] = d[last] * (1 - k / 30) ** 2 * (1 + 2 * k / 30);
  return {on, shift: out};
}

// 使 Σ w(y−x)² ＋ Σ λ(三階差)² 最小：七對角。彎度固定的圓弧、慢慢變的緩和曲線不受影響，只壓掉彎度突然變的地方
function bendy(cols, w, lam) {
  const n = w.length, l = i => i >= 0 && i < n - 3 ? lam[i] : 0, c = [-1, 3, -3, 1], B = [0, 1, 2, 3].map(() => new Float64Array(n)), D = new Float64Array(n), U = [0, 1, 2, 3].map(() => new Float64Array(n));
  for (let i = 0; i < n; i++) for (let k = 0; k < 4 && i + k < n; k++) { let v = k ? 0 : w[i]; for (let r = 0; r + k < 4; r++) v += l(i - r) * c[r] * c[r + k]; B[k][i] = v; }
  for (let i = 0; i < n; i++) { let d = B[0][i]; for (let m = 1; m < 4 && m <= i; m++) d -= U[m][i - m] ** 2 * D[i - m]; D[i] = d; for (let k = 1; k < 4 && i + k < n; k++) { let v = B[k][i]; for (let m = 1; m + k < 4 && m <= i; m++) v -= U[m][i - m] * U[m + k][i - m] * D[i - m]; U[k][i] = v / d; } }
  return cols.map(x => { const z = new Float64Array(n), y = new Array(n); for (let i = 0; i < n; i++) { let v = w[i] * x[i]; for (let m = 1; m < 4 && m <= i; m++) v -= U[m][i - m] * z[i - m]; z[i] = v; } for (let i = n - 1; i >= 0; i--) { let v = z[i] / D[i]; for (let k = 1; k < 4 && i + k < n; k++) v -= U[k][i] * y[i + k]; y[i] = v; } return y; });
}
// 兩個方向太近的地方，本線要往旁邊讓多少（往右為正）。只看地圖原本的位置，兩個方向各讓一半
function apart(L, stops) {
  const sys = L.id.split('-'), want = CLEAR[sys.slice(0, 2).join('-')] ?? CLEAR[sys[0]], out = new Float64Array(L.n); if (!want && !PACE[sys[0]]) return out;
  const rev = reverse(L), W = 45, most = want ? null : share(L), gap = L.axis.map((c, i) => { let best = null; for (const near of [-4, 4, 0]) { const q = rev(i, near); if (q && Math.abs(q[2] - c.h) < (most?.[i] > SHARE ? 15 : 2) && (best == null || Math.abs(q[0]) < Math.abs(best))) best = q[0]; } return best; });
  if (!want) return pace(L, gap, stops, PACE[sys[0]], most);
  const need = new Float64Array(L.n); for (let i = 0; i < L.n; i++) if (gap[i] != null && Math.abs(gap[i]) < want) {
    let j = i; while (j + 1 < L.n && gap[j + 1] != null && Math.abs(gap[j + 1]) < want) j++;
    // 前後一段內併成同一條軌、或左右互換的，是橫渡線或道岔，不動
    const around = gap.slice(Math.max(0, i - W), j + W + 1).filter(v => v != null), one = around.every(v => v > 1.4) || around.every(v => v < -1.4);
    if (one) for (let k = i; k <= j; k++) need[k] = Math.sign(gap[k]) * -Math.min(OWN, (want - Math.abs(gap[k])) / 2); i = j;
  }
  // 月台那一段整段平移，漸漸讓開的部分放到月台外
  for (const s of stops) { const a = Math.max(0, Math.round((s - 40) / STEP)), b = Math.min(L.n - 1, Math.round((s + 40) / STEP)); let v = 0; for (let k = a; k <= b; k++) if (Math.abs(need[k]) > Math.abs(v)) v = need[k]; if (v) need.fill(v, a, b + 1); }
  for (let i = 0; i < L.n; i++) if (need[i]) for (let k = Math.max(0, i - W); k <= Math.min(L.n - 1, i + W); k++) { const v = need[i] * Math.cos(Math.PI / 2 * (k - i) / W) ** 2; if (Math.abs(v) > Math.abs(out[k])) out[k] = v; }
  return out.map((v, i) => { let t = 0, n = 0; for (let k = Math.max(0, i - 6); k <= Math.min(L.n - 1, i + 6); k++) t += out[k], n++; return t / n; });
}
// 每一刀最多讓多少：露天 SHARE，進隧道 60 m 內放寬到 DEEP。隧道裡兩個方向的高度是各自推的，會差好幾公尺，不拿來判斷是不是並排
function share(L) {
  const out = new Float64Array(L.n).fill(SHARE); for (const [a, b, k] of L.runs) if (L.types[k].kind === 2) for (let i = Math.max(0, Math.ceil(a / STEP)); i < L.n && i * STEP <= b; i++) out[i] = SHARE + (DEEP - SHARE) * Math.min(1, Math.min(i * STEP - a, b - i * STEP) / 60);
  return out;
}
// 兩個方向並排走的長段（間距 2.8～7 m、連續、同一邊），間距磨順以後本線該往旁邊挪多少（往右為正）。月台那一段不動，段落兩頭 60 m 內漸漸放掉
function pace(L, gap, stops, size, most) {
  const out = new Float64Array(L.n), ok = i => gap[i] != null && Math.abs(gap[i]) > (most[i] > SHARE ? 2 : 2.8) && Math.abs(gap[i]) < 7, hold = new Uint8Array(L.n);
  for (const s of stops) hold.fill(1, Math.max(0, Math.round((s - HOLD) / STEP)), Math.min(L.n, Math.round((s + HOLD) / STEP) + 1));
  for (let i = 0; i < L.n; i++) {
    if (!ok(i)) continue; let j = i; while (j + 1 < L.n && ok(j + 1) && Math.abs(gap[j + 1] - gap[j]) < .3) j++;
    const x = gap.slice(i, j + 1), n = x.length; if (n * STEP >= 200) {
      const w = x.map((_, k) => hold[i + k] ? 60 : k < 3 || k > n - 4 ? 400 : 1), wave = new Float64Array(n).fill(size); let y;
      for (let round = 0; round < 60; round++) { y = flat(x, w, wave.map(v => (v / 2 / Math.PI / STEP) ** 4)); let far = 0; const m = new Float64Array(n).fill(1); for (let k = 0; k < n; k++) if (Math.abs(y[k] - x[k]) > 2 * most[i + k]) { far++; for (let q = Math.max(0, k - 20); q <= Math.min(n - 1, k + 20); q++) m[q] = .92; } if (!far) break; for (let k = 0; k < n; k++) wave[k] = Math.max(30, wave[k] * m[k]); }
      // 間距裡短的尖點是其中一條線自己的折角，各自的磨順會處理，不要搬一半到另一條
      const z = flat(x, w, new Float64Array(n).fill((60 / 2 / Math.PI / STEP) ** 4)); for (let k = 0; k < n; k++) { const e = Math.min(1, Math.min(k, n - 1 - k) * STEP / 60); out[i + k] = Math.max(-most[i + k], Math.min(most[i + k], (z[k] - y[k]) / 2 * e * e * (3 - 2 * e))); }
    } i = j;
  }
  return out;
}
// 台鐵改過線的股道，本線離地圖多遠（realign_ride_lines.mjs --check 量的就是這個）。回傳 [量的函式, 每一格最多可以多遠]，原本就超過 MAP 的維持原樣
function offMap(L) {
  if (!L.id.startsWith('tra-')) return null; const near = [], cap = new Float64Array(L.n).fill(Infinity);
  const runs = L.runs.map(([a, b, k]) => [a, b, realigned.get(String(L.types[k].way))]);
  const foot = (i, E, N) => { let d = Infinity; for (const [p, q] of near[i]) { const x = q[0] - p[0], y = q[1] - p[1], t = Math.max(0, Math.min(1, ((E - p[0]) * x + (N - p[1]) * y) / (x * x + y * y || 1))); d = Math.min(d, Math.hypot(p[0] + x * t - E, p[1] + y * t - N)); } return d; };
  for (let i = 0; i < L.n; i++) {
    const s = i * STEP, [E, N] = L.curve(s, s), list = near[i] = []; for (const [a, b, xy] of runs) if (xy && a < s + 30 && b > s - 30) for (let k = 1; k < xy.length; k++) { const p = xy[k - 1], q = xy[k]; if (Math.min(p[0], q[0]) < E + 20 && Math.max(p[0], q[0]) > E - 20 && Math.min(p[1], q[1]) < N + 20 && Math.max(p[1], q[1]) > N - 20) list.push([p, q]); }
    if (runs.some(([a, b, xy]) => xy && a <= s && b >= s)) cap[i] = Math.max(MAP, foot(i, E, N));
  }
  return [foot, cap];
}
// 本線：回傳要換的里程範圍和新位置
function straighten(L, stops, aside) {
  const map = offMap(L); if (map) { // 讓間距的量也不能把線推到離地圖太遠
    const [foot, cap] = map, t = new Float64Array(L.n).fill(1); L.axis.forEach((c, i) => { if (!aside[i]) return; const p = L.curve(i * STEP, i * STEP); while (t[i] > 0 && foot(i, p[0] + c.cs * aside[i] * t[i], p[1] + c.sn * aside[i] * t[i]) > cap[i]) t[i] = Math.max(0, t[i] - .1); });
    for (let i = 1; i < L.n; i++) t[i] = Math.min(t[i], t[i - 1] + 1 / 30); for (let i = L.n - 2; i >= 0; i--) t[i] = Math.min(t[i], t[i + 1] + 1 / 30); for (let i = 0; i < L.n; i++) aside[i] *= t[i] * t[i] * (3 - 2 * t[i]);
  }
  const n = L.n, P = L.axis.map((c, i) => { const p = L.curve(i * STEP, i * STEP); return [p[0] + c.cs * aside[i], p[1] + c.sn * aside[i]]; }), ox = P[0][0], oy = P[0][1], X = P.map(p => p[0] - ox), Y = P.map(p => p[1] - oy), w = new Float64Array(n).fill(1), sys = L.id.split('-'), size = BEND[sys.slice(0, 2).join('-')] ?? BEND[sys[0]];
  for (const s of stops) for (let i = Math.max(0, Math.ceil((s - HOLD) / STEP)); i <= Math.min(n - 1, (s + HOLD) / STEP); i++) w[i] = 40;
  const wrong = WRONG[L.id] || []; for (const [a, b] of wrong) for (let i = a / STEP; i <= b / STEP; i++) w[i] = 1e-7;
  w[0] = w[1] = w[n - 1] = w[n - 2] = 1e4;
  const wave = new Float64Array(n).fill(size), bad = i => wrong.some(([a, b]) => i * STEP >= a && i * STEP <= b); let x, y;
  for (let round = 0; round < 60; round++) {
    [x, y] = bendy([X, Y], w, wave.map(v => (v / 2 / Math.PI / STEP) ** 6)); const m = new Float64Array(n).fill(1), pull = new Float64Array(n).fill(1); let far = 0;
    for (let i = 0; i < n; i++) { const d = Math.hypot(x[i] - X[i], y[i] - Y[i]); if (bad(i)) continue;
      // 離地圖太遠的地方往原位拉近一點；縮短彎長會擠出新的急彎
      if (d > .02 && map && map[1][i] < Infinity && map[0](i, x[i] + ox, y[i] + oy) > map[1][i] + .01) { far++; for (let k = Math.max(0, i - 15); k <= Math.min(n - 1, i + 15); k++) pull[k] = Math.max(pull[k], 1 + .25 * Math.cos(Math.PI / 2 * (k - i) / 16) ** 2); }
      if (d <= OWN) continue; far++; for (let k = Math.max(0, i - 12); k <= Math.min(n - 1, i + 12); k++) m[k] = .9; }
    if (!far) break; for (let k = 0; k < n; k++) { wave[k] = Math.max(12, wave[k] * m[k]); w[k] *= pull[k]; }
  }
  // 只換真的有急轉的地方：方向差得夠多才算，前後各留一段漸漸接回原來的線
  const h = (U, V, i) => Math.atan2(V[Math.min(n - 1, i + 1)] - V[Math.max(0, i - 1)], U[Math.min(n - 1, i + 1)] - U[Math.max(0, i - 1)]), turn = i => { let v = h(x, y, i) - h(X, Y, i); if (v > Math.PI) v -= 2 * Math.PI; if (v < -Math.PI) v += 2 * Math.PI; return Math.abs(v) * 180 / Math.PI; };
  const pad = Math.round(size * .4 / STEP), f = new Float64Array(n), out = []; for (let i = 0; i < n; i++) if (turn(i) > BENT || bad(i)) for (let k = Math.max(0, i - 2 * pad); k <= Math.min(n - 1, i + 2 * pad); k++) { const t = Math.min(1, 2 - Math.abs(k - i) / pad); f[k] = Math.max(f[k], t * t * (3 - 2 * t)); }
  let far = 0; for (let i = 0; i < n; i++) { if (!f[i] && (PACE[sys[0]] ? !aside[i] : Math.abs(aside[i]) < .002)) continue; if (!bad(i)) far = Math.max(far, f[i] * Math.hypot(x[i] - X[i], y[i] - Y[i])); X[i] += (x[i] - X[i]) * f[i]; Y[i] += (y[i] - Y[i]) * f[i]; const v = out.at(-1); if (v && v[1] >= i - (PACE[sys[0]] ? 20 : 1)) v[1] = i; else out.push([i, i]); }   // 台鐵：隔不到 40 m 的併成一段換，接縫太密曲線會被扯歪
  const at = s => { const i = Math.max(0, Math.min(n - 2, Math.floor(s / STEP))), t = s / STEP - i, one = (v, o) => { if (t > 1) return o + v[n - 1] + (t - 1) * (v[n - 1] - v[n - 2]); const m = k => k > 0 && k < n - 1 ? (v[k + 1] - v[k - 1]) / 2 : k ? v[k] - v[k - 1] : v[1] - v[0]; return o + (2 * t ** 3 - 3 * t * t + 1) * v[i] + (t ** 3 - 2 * t * t + t) * m(i) + (3 * t * t - 2 * t ** 3) * v[i + 1] + (t ** 3 - t * t) * m(i + 1); }; return [one(X, ox), one(Y, oy)]; };
  // 線尾不滿一格的那一小段也要跟著移，不然最後會折一下
  return {ranges: out.map(([a, b]) => [a * STEP, b === n - 1 ? L.data.p.at(-1)[3] : b * STEP]), at, far};
}

// 道岔：甲股轉出去的彎修圓以後，在岔心已經離開一段；直著走的乙股不能跟著被拉過去，要順著地圖原本的直線往回畫到甲股還沒轉出去的地方
function grow(L, c, end, on) {
  const dir = end ? 1 : -1, u = end ? c.list.at(-1) : c.list[0], tip = end ? u.p.at(-1) : u.p[0], v = L.raw.parallel[u.k], s0 = tip[3], host = on ? on.list.map(o => L.raw.parallel[o.k]).find(q => q[0][3] < s0 + dir * 5 && q.at(-1)[3] > s0 + dir * 5) : L.raw.path; if (!host || v.length < 2) return;
  const got = s => s >= host[0][3] && s <= host.at(-1)[3] && (!on || s >= on.a * STEP && s <= on.b * STEP), at = (q, s) => [along(q, s, 0), along(q, s, 1)], far = Math.min(30, Math.abs(v.at(-1)[3] - v[0][3]) / 2), O = at(v, s0), P = at(v, s0 - dir * far), Q = got(s0 + dir * 30) && at(host, s0 + dir * 30); if (!Q) return;
  const turn = Math.abs(Math.atan2((O[0] - P[0]) * (Q[1] - O[1]) - (O[1] - P[1]) * (Q[0] - O[0]), (O[0] - P[0]) * (Q[0] - O[0]) + (O[1] - P[1]) * (Q[1] - O[1]))) * 180 / Math.PI; if (turn > 2.5) return;
  const off = i => { const s = i * STEP; return i > 0 && i < L.n && got(s) ? lateral(L.axis[i], ...at(host, s)) - (on ? on.y[i - on.a] : 0) : null; };
  let i = dir > 0 ? Math.ceil(s0 / STEP) : Math.floor(s0 / STEP), first = off(i), n = 0; if (first == null || Math.abs(first) < .2 || Math.abs(first) > 9) return;
  // 台鐵不往回延長進隧道：洞裡不補畫岔心，鋼軌會在洞口斷掉
  const inside = s => L.types[L.runs.findLast(k => k[0] <= s)?.[2] ?? tip[4]].kind === 2, stay = L.id.startsWith('tra-') && !inside(s0);
  while (n < 90 && off(i + dir) != null && Math.abs(off(i)) > .08 && !(stay && inside((i + dir) * STEP))) i += dir, n++; if (n < 4) return;
  // 岔心前後 90 m 改回地圖原本的直線（之前被拉去接甲股），再往回接到 i
  const s1 = i * STEP, lo = Math.min(s0, s1), hi = Math.max(s0, s1), type = (w, k) => L.types[w].kind === L.types[tip[4]].kind ? tip[4] : w, own = s => L.runs.findLast(k => k[0] <= s)?.[2] ?? tip[4], h0 = along(host, s0, 2), dh = tip[2] - h0;
  const S = [s1, ...host.map(q => q[3]).filter(s => s > lo + 1 && s < hi - 1), s0 + dir].sort((p, q) => p - q), add = S.map(s => [...at(host, s), along(on ? host : L.data.p, s, 2) + (on ? dh : 0), s, type(on ? host[find(host, s)][4] : own(s))]);
  const turned = q => dir < 0 ? q[3] < s0 + 90 : q[3] > s0 - 90, keep = u.p.filter(q => !turned(q)), near = v.filter(turned).map(q => [q[0], q[1], along(u.p, q[3], 2), q[3], q[4]]).filter(q => q[3] >= u.p[0][3] && q[3] <= u.p.at(-1)[3]);
  u.p = (dir < 0 ? [...add, ...near, ...keep] : [...keep, ...near, ...add]).filter((q, k, o) => !k || q[3] > o[k - 1][3] + .02); const w = sample(L, u.p, u.k); if (!w) return; Object.assign(u, w);
  const a = Math.min(c.a, u.a), b = Math.max(c.b, u.b), x = Array.from({length: b - a + 1}, (_, k) => k + a >= u.a && k + a <= u.b ? u.x[k + a - u.a] : c.x[k + a - c.a]), W = Array.from({length: b - a + 1}, (_, k) => c.w[k + a - c.a] ?? 1);
  c.a = a; c.b = b; c.x = x; c.w = W; c.grown[end ? 1 : 0] = on ? on.y[(end ? b : a) - on.a] : 0; L.count = (L.count || 0) + 1;
}
function smooth(L, decks) {
  const rev = reverse(L); if (/^(thsr|tra)-/.test(L.id)) bridge(L, rev); mend(L, rev); if (!/^(tra|afr)-/.test(L.id)) reach(L, rev);
  const rows = L.data.parallel.map((p, k) => p.length > 1 ? sample(L, p, k) : null).filter(Boolean), side = u => !!L.types[u.p[u.p.length >> 1][4]].service;
  const all = chains(rows, u => !side(u)).map(list => {
    const a = list[0].a, b = Math.max(...list.map(u => u.b)), x = new Array(b - a + 1).fill(null), w = new Array(b - a + 1).fill(0);
    for (const u of list) u.x.forEach((v, i) => { const j = u.a - a + i; x[j] = w[j] ? (x[j] * w[j] + v) / (w[j] + 1) : v; w[j]++; });
    for (let i = 0; i < x.length; i++) if (x[i] == null) { let j = i; while (x[j] == null) j++; const p = x[i - 1], q = x[j]; for (let k = i; k < j; k++) x[k] = p + (q - p) * (k - i + 1) / (j - i + 1); i = j; }
    return {list, a, b, x, grown: [null, null], w: w.map(v => v ? 1 : .02), side: list.filter(side).reduce((t, u) => t + u.b - u.a, 0) * 2 > b - a};
  }).sort((p, q) => p.side - q.side || q.b - q.a - p.b + p.a);
  const done = [], docks = beside(L, all, decks);
  for (const c of all) {
    if ((PINNED[L.id] || []).some(s => s >= c.a * STEP && s <= c.b * STEP)) { c.y = c.x.slice(); c.same = 0; done.push(c); continue; }
    // 端點搭在別股上的：那一股磨完移了多少，這一端就跟著移多少，往外 60 m 漸漸放掉
    const host = i => done.filter(o => c.a + i >= o.a && c.a + i <= o.b && Math.abs(o.x[c.a + i - o.a] - c.x[i]) < .9).sort((p, q) => Math.abs(p.x[c.a + i - p.a] - c.x[i]) - Math.abs(q.x[c.a + i - q.a] - c.x[i]))[0];
    for (const end of [0, 1]) { const i = end ? c.x.length - 1 : 0, on = host(i); if ((on || Math.abs(c.x[i]) < 1.5) && !L.id.startsWith('afr-')) grow(L, c, end, on); }   // 林鐵站場的道岔本來就又短又急，照原樣
    const x = c.x.slice(), w = c.w.slice(), n = x.length; const ends = [0, 0], same = snap(c, rev, L.id.startsWith('tra-')); for (let i = 0; i < n; i++) x[i] += same.shift[i]; const moved = same.on.some(v => v);
    for (const end of [0, n - 1]) {
      const grown = c.grown[end ? 1 : 0]; if (grown != null) { ends[end ? 1 : 0] = 1; w[end] = 400; x[end] = grown; continue; }
      const s = c.a + end, on = host(end), own = Math.abs(c.x[end]) < 1.5;
      if (!on && !own) continue; ends[end ? 1 : 0] = 1; w[end] = 400;
      if (on && !same.on[end]) { const d = on.y[s - on.a] - on.x[s - on.a] - same.shift[end]; for (let i = 0; i < n; i++) { const t = Math.max(0, 1 - Math.abs(i - end) * STEP / 60); x[i] += d * t * t * (3 - 2 * t); } }
    }
    let y = x;
    if (moved || worst(x) >= KINK) {
      // 平常照 WAVE；道岔（端點搭在別股上、貼到本線的地方）前後照 FORK。磨完離原位太遠的地方表示真的在彎，局部放鬆
      const wave = new Float64Array(n).fill(WAVE), loose = (i, m) => { for (let k = Math.max(0, i - m); k <= Math.min(n - 1, i + m); k++) { const t = Math.abs(k - i) / m; wave[k] = Math.min(wave[k], FORK + (WAVE - FORK) * t * t); } };
      if (ends[0]) loose(0, 40); if (ends[1]) loose(n - 1, 40); c.x.forEach((v, i) => { if (Math.abs(v) < 1.8) loose(i, 25); });
      for (const [from, to, by] of [[0, n, 1], [n - 1, -1, -1]]) for (let i = from, k = 99; i !== to; i += by) { k = same.on[i] ? 0 : k + 1; if (k < 30) wave[i] = Math.min(wave[i], SEAM + (WAVE - SEAM) * (k / 30) ** 2); }
      const solve = () => flat(x, w, wave.map(v => (v / 2 / Math.PI / STEP) ** 4));
      for (let round = 0; round < 60; round++) {
        y = solve(); const far = []; for (let i = 0; i < n; i++) if (Math.abs(y[i] - x[i]) > LIMIT && (!i || Math.abs(y[i] - x[i]) >= Math.abs(y[i - 1] - x[i - 1])) && (i === n - 1 || Math.abs(y[i] - x[i]) >= Math.abs(y[i + 1] - x[i + 1]))) far.push(i);
        if (!far.length) break; const m = new Float64Array(n).fill(1); for (const i of far) for (let k = Math.max(0, i - 25); k <= Math.min(n - 1, i + 25); k++) m[k] = Math.min(m[k], .88 + .12 * (Math.abs(k - i) / 25) ** 2); for (let k = 0; k < n; k++) wave[k] = Math.max(16, wave[k] * m[k]);
      }
      // 太靠近本線的推回去（原本就更近的維持原本的距離）。台鐵的岔心本來就要併攏，不推；其他地方留 15 公分修圓角，硬推會推出折角
      const tra = L.id.startsWith('tra-');
      for (let round = 0; round < 30; round++) { let near = 0; for (let i = 0; i < n; i++) { const m = Math.min(NEAR, Math.abs(c.x[i])), e = m - y[i] * Math.sign(c.x[i]); if (tra && m < 2.6) continue; if (c.w[i] && e > (tra ? .15 : .02)) x[i] = Math.sign(c.x[i]) * (Math.abs(x[i]) + e), near++; } if (!near) break; y = solve(); }
    }
    c.y = y; if (docks.has(c)) { L.dock = Math.max(L.dock || 0, dock(c, docks.get(c))); c.flush = level(L, c, docks.get(c)); L.flush = Math.max(L.flush || 0, c.flush); }
    c.same = same.on.reduce((t, v) => t + v, 0) * STEP; done.push(c);
  }
  return all;
}

// 每一座島式月台另一邊的軌道該離本線多遠。月台的寬度寫在車包的站表；地下站的月台模型最窄 6.97 m，用模型真正的寬度
function islands() {
  const grab = (t, i) => { let d = 0, q = null, j = i; for (; j < t.length; j++) { const c = t[j]; if (q) { if (c === '\\') j++; else if (c === q) q = null; } else if (c === '"' || c === "'" || c === '`') q = c; else if (c === '{' || c === '[') d++; else if ((c === '}' || c === ']') && !--d) break; } return vm.runInNewContext(`(${t.slice(i, j + 1)})`); };
  const base = `${ROOT}/ride/all/runtime/modules/stations/`, win = {}, spec = {}; win.window = win; vm.runInNewContext(fs.readFileSync(`${base}station91-list.js`, 'utf8'), win);
  const text = fs.readFileSync(`${base}line91.js`, 'utf8'), size = grab(text, text.indexOf('{', text.search(/= \{ "trtc-/)));
  for (const d of ['ride/packs', 'ride/all/packs']) for (const f of fs.readdirSync(`${ROOT}/${d}`)) if (f.endsWith('.js')) { const t = fs.readFileSync(`${ROOT}/${d}/${f}`, 'utf8'); for (const m of t.matchAll(/\{"[a-z]+-\w+-a":\[\{code:/g)) { const g = grab(t, m.index); for (const id in g) spec[id] ??= g[id]; } }
  return new Map(Object.entries(spec).map(([id, list]) => [id, list.map(v => { const key = win.station91list[id.replace(/-[ab]$/, '')]?.[v.code], w = key && !win.station91kind?.[key] && size[key]?.width || v.w; return v.layout === 'island' ? {far: v.side * (2 * v.d + w), front: v.front, back: v.back, max: v.kind === 2 ? DECK.under : DECK.open} : null; })]));
}
// 每座島式月台旁邊是哪一股對向正線（地圖原本最接近月台另一邊的那股；差太多的是上下疊層或別條線，不管）
function beside(L, all, decks) {
  const out = new Map(); for (const v of decks) {
    const a = Math.max(0, Math.round((v.s - v.back) / STEP)), b = Math.min(L.n - 1, Math.round((v.s + v.front) / STEP)), hit = [];
    for (const c of all) { const x = c.x.slice(Math.max(0, a - c.a), Math.max(0, b - c.a + 1)); if (c.side || x.length < 8) continue; const far = Math.max(...x.map(x => Math.abs(x - v.far))); if (far <= 2 * v.max[1]) hit.push([far, c]); }
    if (hit.length) { const c = hit.sort((p, q) => p[0] - q[0])[0][1]; out.set(c, [...out.get(c) || [], {...v, a, b}]); }
  }
  return out;
}
// 那一股移到跟月台另一邊平行，離開月台後 EASE 公尺內接回原位
function dock(c, decks) {
  const n = c.y.length, before = c.y.slice(); for (const v of decks) {
    const lo = Math.max(0, v.a - c.a), hi = Math.min(n - 1, v.b - c.a), R = EASE / STEP, d = i => { const m = v.far - before[i], most = v.max[+(m * v.far > 0)]; return Math.max(-most, Math.min(most, m)); }, from = Math.max(0, lo - R), to = Math.min(n - 1, hi + R), y = [];
    for (let i = from; i <= to; i++) y.push(c.y[i] + (i < lo ? d(lo) * Math.cos(Math.PI / 2 * (lo - i) / R) ** 2 : i > hi ? d(hi) * Math.cos(Math.PI / 2 * (i - hi) / R) ** 2 : d(i)));
    flat(y, y.map((_, i) => i < 2 && from || i > y.length - 3 && to < n - 1 ? 1e5 : i + from >= lo && i + from <= hi ? 4 : 1), y.map(() => (50 / 2 / Math.PI / STEP) ** 4)).forEach((x, i) => { c.y[from + i] = x; });
  }
  return c.y.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
}
// 同一座月台兩邊的軌道一樣高：月台那一段跟本線同高，往外 EASE 公尺內接回原來的高度；差太多的不是同一層，不動
function level(L, c, decks) {
  let most = 0; const own = s => along(L.data.p, s, 2); for (const v of decks) {
    const s0 = v.a * STEP, s1 = v.b * STEP, S = []; for (let s = s0 - EASE; s <= s1 + EASE; s += 10) S.push(s);
    const off = S.filter(s => s >= s0 && s <= s1).flatMap(s => c.list.filter(u => u.p[0][3] <= s && u.p.at(-1)[3] >= s).map(u => own(s) - along(u.p, s, 2))), far = off.reduce((m, d) => Math.max(m, Math.abs(d)), 0); if (far < .03 || far > 1.2) continue; most = Math.max(most, far);
    for (const u of c.list) {
      const a = u.p[0][3], b = u.p.at(-1)[3], q = [...u.p, ...S.filter(s => s > a + .5 && s < b - .5 && !u.p.some(v => Math.abs(v[3] - s) < .5)).map(s => [along(u.p, s, 0), along(u.p, s, 1), along(u.p, s, 2), s, u.p[find(u.p, s)][4]])].sort((x, y) => x[3] - y[3]);
      for (const w of q) { const e = Math.max(0, s0 - w[3], w[3] - s1) / EASE; if (e < 1) w[2] = round(w[2] + (own(Math.max(0, w[3])) - w[2]) * Math.cos(Math.PI / 2 * e) ** 2, 1000); }
      u.p = q;
    }
  }
  return most;
}

// 同一條軌在地圖上中間缺一小段：照磨好的線形補到下一股前面。留白的話，列車視角會拉一條直線接過去
function fill(L, c) {
  let n = 0;
  c.list.forEach((u, i) => {
    const v = c.list[i + 1]; if (!v) return; const p = L.data.parallel[u.k], q = L.data.parallel[v.k], a = p.at(-1), b = q[0], ds = b[3] - a[3]; if (ds < 3 || ds > 25.1 || Math.abs(b[2] - a[2]) > .6 + ds * .05) return;
    const m = Math.ceil(ds / STEP), S = Array.from({length: m - 1}, (_, k) => a[3] + ds * (k + 1) / m), at = shifted(L, c);
    for (const s of S) p.push([...at(s).map(w => round(w, 1000)), round(a[2] + (b[2] - a[2]) * (s - a[3]) / ds, 1000), round(s, 100), a[4]]); n++;
  });
  return n;
}
// 同一條軌分成兩段，接頭高度差一截：兩邊各讓一半，RAMP 公尺內漸漸接回原來的高度
const RAMP = 50;
function seam(L, c) {
  c.list.forEach((u, i) => {
    const v = c.list[i + 1]; if (!v) return; const s0 = (u.p.at(-1)[3] + v.p[0][3]) / 2, d = v.p[0][2] - u.p.at(-1)[2]; if (Math.abs(v.p[0][3] - u.p.at(-1)[3]) > 12 || Math.abs(d) < .1 || Math.abs(d) > 1.2) return;
    for (const [w, half] of [[u, d / 2], [v, -d / 2]]) {
      const a = w.p[0][3], b = w.p.at(-1)[3], S = Array.from({length: 21}, (_, k) => s0 + (k - 10) * 5).filter(s => s > a + .5 && s < b - .5 && !w.p.some(q => Math.abs(q[3] - s) < .5));
      w.p = [...w.p, ...S.map(s => [along(w.p, s, 0), along(w.p, s, 1), along(w.p, s, 2), s, w.p[find(w.p, s)][4]])].sort((x, y) => x[3] - y[3]).map(q => { const e = Math.abs(q[3] - s0) / RAMP; return e < 1 ? [q[0], q[1], round(q[2] + half * Math.cos(Math.PI / 2 * e) ** 2, 1000), q[3], q[4]] : q; });
    }
    c.flush = Math.max(c.flush || 0, Math.abs(d)); L.seams = (L.seams || 0) + 1;
  });
}
// 磨好的橫距放回折線：端點、換型別的點、高度轉折的點留著，其餘照彎的急緩重新取點
function shifted(L, c) {
  const shift = s => { const f = Math.max(0, Math.min(c.y.length - 1.001, s / STEP - c.a)), i = Math.floor(f), t = f - i, y = c.y, m = k => k > 0 && k < y.length - 1 ? (y[k + 1] - y[k - 1]) / 2 : k ? y[k] - y[k - 1] : y[1] - y[0]; return (2 * t ** 3 - 3 * t * t + 1) * y[i] + (t ** 3 - 2 * t * t + t) * m(i) + (3 * t * t - 2 * t ** 3) * y[i + 1] + (t ** 3 - t * t) * m(i + 1); };
  return s => { const o = L.cut(s), d = shift(s); return [o.E + o.cs * d, o.N + o.sn * d]; };
}
const rewrite = (L, c, u) => resample(u.p, shifted(L, c), 1000);
// own＝本線：車包會核對高度，原來每一點的里程和高度都留著，只換平面位置
function resample(p, at, unit, own = false) {
  const s0 = p[0][3], s1 = p.at(-1)[3], keep = new Set(own ? p.map(v => v[3]) : [s0, s1]);
  if (!own) p.forEach((v, i) => { if (i && v[4] !== p[i - 1][4]) keep.add(v[3]); });
  for (const [a, b] of (() => { const k = [...keep].sort((x, y) => x - y); return k.slice(1).map((v, i) => [k[i], v]); })()) {
    const split = (i, j) => { let m = -1, d = .004; for (let k = i + 1; k < j; k++) { const e = Math.abs(p[k][2] - p[i][2] - (p[j][2] - p[i][2]) * (p[k][3] - p[i][3]) / (p[j][3] - p[i][3] || 1)); if (e > d) d = e, m = k; } if (m < 0) return; keep.add(p[m][3]); split(i, m); split(m, j); };
    split(p.findIndex(v => v[3] === a), p.findIndex(v => v[3] === b));
  }
  const fixed = [...keep].sort((x, y) => x - y), S = [s0];
  for (let i = 1; i < fixed.length; i++) for (let s = fixed[i - 1]; ;) {
    let d = 60; for (;;) { const e = Math.min(fixed[i], s + d), [A, M, B] = [at(s), at((s + e) / 2), at(e)], q = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, sag = Math.abs((M[0] - A[0]) * (B[1] - A[1]) - (M[1] - A[1]) * (B[0] - A[0])) / q; if (d <= STEP || sag < SAG && 8 * sag / q < TURN) { s = e; break; } d *= .8; }
    if (fixed[i] - s < 1) { S.push(fixed[i]); break; } S.push(s);
  }
  return S.map(s => { const j = p.findIndex(v => v[3] === s), i = j < 0 ? find(p, s) : j, [E, N] = at(s); return [round(E, unit), round(N, unit), own ? j < 0 ? along(p, Math.round(s * 100) / 100, 2) : p[j][2] : round(j < 0 ? along(p, s, 2) : p[j][2], 1000), j < 0 ? round(s, 100) : s, p[i][4]]; }).filter((v, i, o) => !i || v[3] > o[i - 1][3]);
}
// 本線的點：範圍內重新取，範圍外照舊
function replace(list, {ranges, at}) {
  let out = list; for (const [a, b] of ranges) { const pick = s => [0, 1, 2].map(c => along(out, s, c)), lo = Math.max(out[0][3], a), hi = Math.min(out.at(-1)[3], b), i = out.findIndex(v => v[3] >= lo), j = out.findLastIndex(v => v[3] <= hi), type = s => out[find(out, s)][4]; const mid = out.slice(i, j + 1); if (!mid.length || mid[0][3] > lo) mid.unshift([...pick(lo), lo, type(lo)]); if (mid.at(-1)[3] < hi) mid.push([...pick(hi), hi, type(hi)]); out = [...out.slice(0, i), ...resample(mid, at, 10000, true), ...out.slice(j + 1)]; }
  return out;
}

const stops = new Map(); for (const d of ['ride/runtime/', 'ride/tra/runtime/', 'ride/all/runtime/']) { const win = {}; win.window = win; vm.runInNewContext(fs.readFileSync(`${ROOT}/${d}catalog.js`, 'utf8'), win); for (const l of win.catalog) stops.set(l.id, l.stations.map(v => v.s)); }
const wide = islands(), decks = id => (wide.get(id) || []).map((v, i) => v && {...v, s: stops.get(id)[i]}).filter(Boolean);
const args = process.argv.slice(2), list = args.includes('--list'), want = args.filter(v => !v.startsWith('-')); let left = 0;
const ids = Object.values({...DIRS, all: 'ride/all/runtime/'}).flatMap(d => fs.readdirSync(`${ROOT}/${d}modules/curves/data/js`)).filter(f => f.endsWith('.js') && f !== 'index.js').map(f => f.slice(0, -3)).filter(id => !want.length || want.some(w => id.startsWith(w)));
// 先全部本線、再全部鄰股：鄰股要照反方向修好的本線放
const pack = ids.some(id => id.startsWith('tra-')) ? withVerifiedSidings(withDirectionalTracks(JSON.parse(fs.readFileSync(`${ROOT}/rail-3d/physical/network.json`, 'utf8')))) : {ways: []};
const realigned = new Map(pack.ways.filter(w => pack.stretched[w.id]).map(w => [String(w.id), w.coordinates.map(c => tm2(...c))]));
const aside = new Map(ids.map(id => [id, apart(load(id), stops.get(id) || [])]));
for (const id of ids) {
  const L = load(id), fix = straighten(L, stops.get(id) || [], aside.get(id)), gap = aside.get(id).reduce((m, v) => Math.max(m, Math.abs(v)), 0); if (!fix.ranges.length) continue; const km = fix.ranges.reduce((t, [a, b]) => t + b - a, 0) / 1000;
  console.log(id, `本線 ${fix.ranges.length} 處共 ${km.toFixed(2)} km，最多移 ${fix.far.toFixed(2)} m${gap > .02 ? `；兩線太近，最多讓 ${gap.toFixed(2)} m` : ''}`); if (list) { left += fix.ranges.length; console.log('   ', fix.ranges.map(v => v.join('~')).join(' ')); continue; }
  L.data.p = replace(L.data.p, fix); if (L.data.c) L.data.c = replace(L.data.c, fix); fs.writeFileSync(L.file, L.head + JSON.stringify(L.data) + L.tail);
  const index = `${dirOf(id)}modules/curves/data/js/index.js`; fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace(new RegExp(`("${id}":\\s*\\{[^}]*"points":\\s*)\\d+`), (_, h) => h + (L.data.c || L.data.p).length));
}
for (const id of ids) {
  const L = load(id), all = smooth(L, decks(id)), hit = all.filter(c => worst(c.x) >= KINK || c.grown.some(v => v != null) || c.y.some((v, i) => Math.abs(v - c.x[i]) > .05)); if (!hit.length) { console.log(id, '都是順的'); continue; }
  const count = (c, y, k) => kinks(y).filter(v => Math.abs(v) >= k).length, sum = (f) => hit.reduce((t, c) => t + f(c), 0), where = c => `股${c.list.map(u => u.k).join('+')} ${c.a * STEP}~${c.b * STEP}`;
  if (list) { left += hit.length; for (const c of hit) console.log(id, where(c), `最大 ${worst(c.x).toFixed(1)}°，差 ${c.y.reduce((m, v, i) => Math.max(m, Math.abs(v - c.x[i])), 0).toFixed(2)} m`); continue; }
  if (id.startsWith('tra-')) for (const c of all) seam(L, c); if (L.seams) console.log(id, `接頭高低差接順 ${L.seams} 處`);
  let before = 0, after = 0; for (const c of all) if (c.flush || c.y.some((v, i) => Math.abs(v - c.x[i]) > .005)) for (const u of c.list) { const q = rewrite(L, c, u); before += u.p.length; after += q.length; L.data.parallel[u.k] = q; }
  const gaps = all.reduce((t, c) => t + (c.list.length > 1 && !c.list.every(u => u.p === L.data.parallel[u.k]) ? fill(L, c) : 0), 0); if (gaps) console.log(id, `同一條軌中間的缺口補 ${gaps} 處`);
  if (L.count) console.log(id, `道岔往回接 ${L.count} 處`);
  if (L.dock > .02) console.log(id, `對向軌跟月台擺平行，最多移 ${L.dock.toFixed(2)} m${L.flush ? `、高低差最多 ${L.flush.toFixed(2)} m` : ''}`);
  const lift = even(L); if (lift) console.log(id, `標示不同、拉到跟本線同高 ${lift} 點`);
  fs.writeFileSync(L.file, L.head + JSON.stringify(L.data) + L.tail);
  const far = Math.max(...hit.map(c => c.y.reduce((m, v, i) => Math.max(m, Math.abs(v - c.x[i])), 0))), top = hit.filter(c => worst(c.y) >= KINK);
  console.log(id, `${hit.length} 股（照反方向 ${(hit.reduce((t, c) => t + c.same, 0) / 1000).toFixed(1)} km）；折 ${sum(c => count(c, c.x, KINK))} → ${sum(c => count(c, c.y, KINK))} 格，最大 ${Math.max(...hit.map(c => worst(c.x))).toFixed(1)}° → ${Math.max(...hit.map(c => worst(c.y))).toFixed(1)}°；最多移 ${far.toFixed(2)} m；點 ${before} → ${after}`);
  for (const c of top.sort((p, q) => worst(q.y) - worst(p.y)).slice(0, 4)) console.log('   還有折的', where(c), c.side ? '側線' : '正線', `${worst(c.x).toFixed(1)}° → ${worst(c.y).toFixed(1)}°`);
}
if (list && left) process.exitCode = 1;
