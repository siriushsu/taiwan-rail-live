#!/usr/bin/env node
// 列車視角（車窗 3D）補畫股道：把地圖路網中列車實際走過、但車窗沒有畫的股道投影成側線折線。
// 輸出 ride/tra/yards-map.js，鍵是「線路/站間」，由 ride/tra/view.js 的 yard1221() 與既有側線合併後繪製。
// 換線車站與線路端點的中心線不同（ride/tra/joints.js，先跑 build_ride_joints.mjs），另有「前一站間>站間>後一站間」的鍵。
//
//   node scripts/build_ride_map_yards.mjs                     重產全部
//   node scripts/build_ride_map_yards.mjs --jobs 1            只用一個程序（約一分鐘；預設七個，約十秒）
//   加上 --ground <車窗地形磚資料夾>（E235_N2166.js…）時，高度會避開地面；沒有給也能跑，但有些股道會被地面蓋住
//   node scripts/build_ride_map_yards.mjs --lines tra-west-north-b --out /tmp/a.js   只算部分線路（試做用）
//
// 股道資料：© OpenStreetMap contributors（ODbL），經 rail-3d/physical/network.json。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {STEP, BACK, ahead, smooth, valueAt, loadCab, readYards, readJoints, joined, variants, section, axis, onAxis, sceneFactory, loadNetwork, usedSet, projectWays, buildChains, wayTable, sceneTracks, place, chainAt, loadPlatforms, overrun, seats, tm2, beforeMove, loadGround, groundBeside} from './lib/ride-map-yards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const USED = ROOT + '/scripts/fixtures/ride-map-used-tracks-1214-1220.json', PARKED = ROOT + '/scripts/fixtures/ride-parked-ways.json';   // 一週內走過的股道、停著車的側線
const TOL = .5;       // 橫距差在這以內視為已經有股道
const MATCH = 3;      // 既有側線與走過的股道差在這以內（且持續 50 m 以上），視為同一股
const DRIFT = .35;    // 同一股但位置差超過這個值，改用地圖的位置重畫
const BLEND = 40;     // 接點差距攤平的長度
const GAP = 3.15;     // 不在道岔附近的兩股，中心至少相隔這麼遠
const CLEAR = 1.97;   // 月台背面到股道中心的淨空（與主程式相同）
const WIDTH = 1.8;    // 月台被股道擠壓時保留的寬度
const NEAR = [6, 16]; // 隔壁股道在 6 m 內時高度完全跟著它，到 16 m 完全不受影響（本線是 4 m 到 7 m）
const CLIMB = .1;     // 為了避開隔壁股道而升降時，每 2 m 的高度變化
const FAR = [20, 40]; // 離本線 20 m 內與本線同高，40 m 外照地面走
const ABOVE = .5;     // 鋼軌至少高出地面這麼多，道床才不會時隱時現
const GONE = {'tra-west-north-a/19': [1], 'tra-west-north-a/20': [0], 'tra-west-north-b/15': [2], 'tra-west-north-b/16': [0]};   // 主程式包裡現場已經沒有的側線（第幾條）：內壢舊第一股，2023-06 拆除（realigned-tracks.js）
const MARGIN = 120;   // 計算範圍比輸出的兩端各多這麼長，範圍外的道岔才看得到

const args = process.argv.slice(2), option = name => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const GROUND = loadGround(option('--ground'));
// 端點互相對齊預設兩輪。三條側線互接、兩輪還差十幾公分的站間在這裡多給幾輪。
const SETTLE = {'tra-west-south-a/7': 20};

// 走過的股道若停在半路，沿最直的方向接到下一股走過的股道或軌道盡頭。
export function connected(net, used) {
  const all = new Map(), edges = new Map([...used].map(([k, v]) => [k, new Set(v)])), hit = new Map(), added = [];
  const push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  for (const w of net.ways.values()) for (let i = 0; i + 1 < w.nodes.length; i++) for (const n of [w.nodes[i], w.nodes[i + 1]]) { push(all, n, [w.id, i]); if (used.get(w.id)?.has(i)) push(hit, n, [w.id, i]); }
  const leave = (id, i, node) => { const w = net.ways.get(id), a = w.nodes[i] === node ? i : i + 1, b = a === i ? i + 1 : i, p = w.xy[a], q = w.xy[b], r = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return {v: [(q[0] - p[0]) / r, (q[1] - p[1]) / r], to: w.nodes[b]}; };
  for (const [start, list] of hit) {
    if (list.length !== 1 || all.get(start).length === 1) continue;
    let [id, i] = list[0], node = start, dir = leave(id, i, node).v;
    for (let k = 0; k < 400; k++) {
      const next = all.get(node).filter(([a, b]) => a !== id || b !== i).map(([a, b]) => ({a, b, h: leave(a, b, node)})).map(q => ({...q, dot: q.h.v[0] * dir[0] + q.h.v[1] * dir[1]})).filter(q => q.dot < -.9).sort((x, y) => x.dot - y.dot)[0];
      if (!next || edges.get(next.a)?.has(next.b)) break;
      if (!edges.has(next.a)) edges.set(next.a, new Set()); edges.get(next.a).add(next.b); added.push([next.a, next.b]);
      id = next.a; i = next.b; node = next.h.to; dir = leave(id, i, node).v; if (hit.has(node)) break;
    }
  }
  return {edges, added};
}
// 橫距誤差 eps 內（高度差放寬到 1.5 倍）的折線化簡。
function simplify(p, eps) {
  if (p.length < 3) return p; const [a, b] = p[0], [c, d] = p.at(-1); let worst = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) { const f = (p[i][0] - a) / (c - a || 1), e = Math.max(Math.abs(p[i][1] - b - (d - b) * f), Math.abs(p[i][2] - p[0][2] - (p.at(-1)[2] - p[0][2]) * f) / 1.5); if (e > worst) { worst = e; at = i; } }
  return worst <= eps ? [p[0], p.at(-1)] : [...simplify(p.slice(0, at + 1), eps).slice(0, -1), ...simplify(p.slice(at), eps)];
}
const round = (v, k) => Math.round(v * k) / k + 0;
// 沿線高度：缺的（NaN）沿用最近的值，前後各 w 格平均；給了 step 就把每 2 m 的升降限制在 step 內（高處削、低處填各半）。
function level(v, w, step) {
  const n = v.length, x = Float64Array.from(v); let last = NaN; for (let k = 0; k < n; k++) Number.isNaN(x[k]) ? x[k] = last : last = x[k]; last = 0; for (let k = n - 1; k >= 0; k--) Number.isNaN(x[k]) ? x[k] = last : last = x[k];
  if (w) { const sum = new Float64Array(n + 1); for (let k = 0; k < n; k++) sum[k + 1] = sum[k] + x[k]; for (let k = 0; k < n; k++) { const a = Math.max(0, k - w), b = Math.min(n, k + w + 1); x[k] = (sum[b] - sum[a]) / (b - a); } }
  if (!step) return x; const up = x.slice(), down = x.slice(), pull = (k, j) => { up[k] = Math.min(up[k], up[j] + step); down[k] = Math.max(down[k], down[j] - step); };
  for (let k = 1; k < n; k++) pull(k, k - 1); for (let k = n - 2; k >= 0; k--) pull(k, k + 1); return x.map((_, k) => (up[k] + down[k]) / 2);
}

// 一個站間場景：回傳要拿掉的既有側線序號與要加上的折線。platforms 是起訖站的月台尺寸，idle 是沒走過的股道，
// fresh 表示既有側線已換過座標，全部重出；shifted(起, 迄) 問這一段的本線有沒有往旁邊搬到地圖的股道上；搬過的，旁邊沒走過的側線也一起對到地圖，間距才對得起來。
export function buildScene(t, net, chains, table, old, platforms, idle = [], fresh = false, shifted = () => false) {
  const range = {from: -BACK - MARGIN, to: t.length + ahead(t) + MARGIN, old, reach: overrun(t, platforms)}, S = sceneTracks(t, net, chains, table, range), R = S.rows, n = R.length, first = R[0].r, base = t.a.s, notes = [];
  const cellOf = r => Math.max(0, Math.min(n - 1, Math.round((r - first) / STEP)));
  // 不能動的股道：本線、主程式會畫的鄰股、view.js 寫死的站場。
  const fixed = new Map(), lift = new Map(), put = (id, i, x, y = 0) => { if (!fixed.has(id)) { fixed.set(id, new Float64Array(n).fill(NaN)); lift.set(id, new Float64Array(n)); } fixed.get(id)[i] = x; lift.get(id)[i] = y; };
  R.forEach((q, i) => { let k = 0; for (const v of [...q.list].sort((a, b) => a.x - b.x)) if (v.id === 'yard') put('h' + k++, i, v.x); else if (v.id[0] !== 'y') put(v.id, i, v.x, v.y); });
  const lines = [], gone = new Set(GONE[t.key]); let serial = 0;
  // 把保留的既有側線搬到它對應的地圖股道上：位移沿線內插，兩端沿用最近的值，再做 20 m 平均。
  // 夾在兩股中間時配對會來回跳，所以先挑出現最多的那一股，其他股只用在它沒有涵蓋的地方。
  const seat = l => {
    const hits = new Map(); for (let i = l.a; i <= l.b; i++) { const v = pairs[l.k][i]; if (v && !v.used) { if (!hits.has(v.T)) hits.set(v.T, []); hits.get(v.T).push([i, v.e]); } }
    const d = [], spans = []; for (const list of [...hits.values()].sort((p, q) => q.length - p.length)) { const a = list[0][0], b = list.at(-1)[0]; if (list.length < 5 || spans.some(([p, q]) => a <= q && b >= p)) continue; spans.push([a, b]); d.push(...list); }
    d.sort((p, q) => p[0] - q[0]); l.seated = true; if (!d.length) return false;
    const at = i => { let j = 0; while (j < d.length && d[j][0] < i) j++; if (!j) return d[0][1]; if (j === d.length) return d.at(-1)[1]; const [p, u] = d[j - 1], [q, v] = d[j]; return u + (v - u) * (i - p) / (q - p); };
    const move = i => { let sum = 0; for (let e = -5; e <= 5; e++) sum += at(Math.max(l.a, Math.min(l.b, i + e))); return sum / 11; };
    const x = l.x.slice(); for (let i = l.a; i <= l.b; i++) x[i] += move(i); l.tips = l.tips.map((p, side) => p && [p[0], p[1] + move(side ? l.b : l.a)]); l.x = x; return true;
  };
  // 地圖節點之間是直線，前後 6 m 平均一下，轉折才不會是一個尖角；兩端不動。
  const soften = l => { const x = l.x.slice(); for (let i = l.a + 1; i < l.b; i++) { const w = Math.min(3, i - l.a, l.b - i); let sum = 0; for (let k = -w; k <= w; k++) sum += x[i + k]; l.x[i] = sum / (2 * w + 1); } };
  const make = o => { const l = {id: 'L' + serial++, x: new Float64Array(n).fill(NaN), tips: [null, null], ends: [null, null], ways: [], ...o}; lines.push(l); return l; };

  // 1. 既有側線逐格對應到地圖股道（一對一，由近到遠）。對到走過的股道而且位置偏掉，就改用地圖的位置，
  //    沒走過的剩餘部分保留並接回。對到沒走過的股道時先留著，之後股距不足才搬到地圖的位置（seat）。
  const pairs = old.map(() => new Array(n).fill(null)), spare = sceneTracks(t, net, idle, table, range).tracks;
  const lying = i => [...S.tracks.map(T => ({T, used: true})), ...spare.map(T => ({T}))].filter(({T}) => i >= T.a && i <= T.b && T.ok[i - T.a] && [...fixed.values()].every(x => !(Math.abs(x[i] - T.x[i - T.a]) <= TOL)));
  for (let i = 0; i < n && old.length; i++) {
    const here = old.map((p, k) => ({k, x: valueAt(p, R[i].r)})).filter(v => v.x != null && !gone.has(v.k)); if (!here.length) continue; const list = [];
    for (const {T, used} of lying(i)) for (const v of here) { const e = T.x[i - T.a] - v.x; if (Math.abs(e) < MATCH) list.push({k: v.k, T, used, e}); }
    const taken = new Set(); for (const v of list.sort((p, q) => Math.abs(p.e) - Math.abs(q.e))) if (!pairs[v.k][i] && !taken.has(v.T)) { pairs[v.k][i] = v; taken.add(v.T); }
  }
  const kept = [], swapped = new Map(), drop = new Set(gone);
  old.forEach((line, k) => {
    if (gone.has(k)) return;
    const a = Math.max(0, Math.ceil((line[0][0] - first) / STEP)), b = Math.min(n - 1, Math.floor((line.at(-1)[0] - first) / STEP));
    // 每一股走過的股道各自收成連續區段（中段偏得較多時仍是同一股：150 m 內、差 4.5 m 內），長的優先，重疊的部分讓給長的。
    const hulls = [], far = (T, a, b) => { let m = 0; for (let i = a; i <= b; i++) m = Math.max(m, Math.abs(T.x[i - T.a] - (valueAt(line, R[i].r) ?? Infinity))); return m; }, last = new Map();
    pairs[k].forEach((v, i) => { if (!v?.used) return; const l = last.get(v.T); if (l && (i - l.b <= 8 || i - l.b <= 75 && far(v.T, l.b, i) < 4.5)) l.b = i; else { const o = {T: v.T, a: i, b: i}; last.set(v.T, o); hulls.push(o); } });
    const same = []; for (const q of hulls.sort((p, q) => (q.b - q.a) - (p.b - p.a))) { for (const o of same) { if (q.a <= o.b && q.b >= o.a) { if (q.a < o.a && q.b <= o.b) q.b = o.a; else if (q.b > o.b && q.a >= o.a) q.a = o.b; else q.b = q.a - 1; } } if (q.b > q.a && ((q.b - q.a) * STEP >= 50 || q.b - q.a >= (b - a) * .8 || far(q.T, q.a, q.b) <= 1)) same.push(q); }
    // 龍井南下舊外側線在月台中段往西偏，末端與 338019674 同在 +164 m 併入
    // 338019673。若把同股的尾端當成另一條 rest，後續間距調整會擠出懸空的第五股。
    if (t.id === 'tra-coast-a' && (t.i === 13 || t.i === 14) && same.length === 1) {
      const q = same[0], s = t.i === 13 ? t.length : 0;
      if (q.T.way.includes('338019674') && q.T.way.includes('338019673') &&
          Math.abs(R[b].r - s - 164) < 1 && Math.abs(R[q.b].r - s + 34) < 1) q.b = b;
    }
    same.sort((p, q) => p.a - q.a); let off = 0; for (const q of same) for (let i = q.a; i <= q.b; i++) if (Math.abs(q.T.x[i - q.T.a] - (valueAt(line, R[i].r) ?? NaN)) > DRIFT) off++;
    if (off < 5) { const l = make({src: 'old', k, a, b, tips: [line[0], line.at(-1)]}); for (let i = a; i <= b; i++) l.x[i] = valueAt(line, R[i].r); l.x0 = l.x.slice(); kept.push(l); return; }
    drop.add(k); swapped.set(k, {line, same}); notes.push(['swap', k, same.map(q => [q.T.chain.index, R[q.a].r, R[q.b].r])]);
    let at = a, left = null; const rest = (a, b, l0, l1) => {
      if ((b - a) * STEP < 28) return; const l = make({src: 'rest', k, a, b, tips: [l0 ? null : line[0], l1 ? null : line.at(-1)]}); let far = 0;
      for (let i = a; i <= b; i++) { l.x[i] = valueAt(line, R[i].r); far = Math.max(far, Math.min(...R[i].list.filter(v => v.id !== 'y' + k).map(v => Math.abs(v.x - l.x[i])), ...S.tracks.filter(T => i >= T.a && i <= T.b).map(T => Math.abs(T.x[i - T.a] - l.x[i])))); }
      let basis = 0; for (let i = a; i <= b; i++) if (pairs[k][i] && !pairs[k][i].used) basis++;
      if (far < 1.3 || (b - a) * STEP < 150 && basis < (b - a) / 2) { lines.pop(); return; } seat(l); soften(l); if (l0) l.ends[0] = {r: R[a].r, track: l0}; if (l1) l.ends[1] = {r: R[b].r, track: l1};
    };
    for (const q of same) { if (q.a > at) rest(at, q.a, left, q.T); left = q.T; at = q.b; } if (b > at) rest(at, b, left, null);
  });

  // 保留的既有側線：端點原本接著哪一股就一直接著那一股，那一股換了位置就跟著移動（off 是原本就有的小誤差）。
  for (const l of lines) if (l.src !== 'map') l.tips.forEach((tip, side) => {
    if (!tip) return; const [r, x] = tip, i = cellOf(r); if (r < first || r > R.at(-1).r) return; let best = null, d = .35;
    const near = (v, e) => { if (v != null && Math.abs(v - x) < d) { d = Math.abs(v - x); best = {r, off: x - v, ...e}; } };
    for (const [id, v] of fixed) near(Number.isNaN(v[i]) ? null : v[i], {id});
    // 兩條停在同一點、誰也沒有再往前：先記著，後面能延伸到別股就延伸
    for (const o of kept) if (o !== l) { const e = side ? old[o.k].at(-1) : old[o.k][0]; near(valueAt(old[o.k], r), {line: o, both: Math.abs(e[0] - r) < 4 && Math.abs(e[1] - x) < 1}); }
    for (const [k, q] of swapped) { if (k === l.k) continue; const T = q.same.find(p => i >= p.a - 2 && i <= p.b + 2)?.T; if (T) near(valueAt(q.line, r), {track: T}); }
    if (!best) { d = 1; for (const T of S.tracks) if (i >= T.a && i <= T.b && T.ok[i - T.a]) near(T.x[i - T.a], {track: T}); }
    if (best) { if (best.track) best.off = 0; l.ends[side] = best; }
  });
  // 剩餘段的兩端若都接回同一股、離它又不到 4.5 m，就是同一股被另一條既有側線搶走配對後剩下的，丟掉。
  for (const l of [...lines]) { const T = l.ends[0]?.track; if (l.src === 'rest' && T && T === l.ends[1]?.track && [...l.x.keys()].every(i => i < l.a || i > l.b || !(Math.abs(l.x[i] - T.x[i - T.a]) >= 4.5))) lines.splice(lines.indexOf(l), 1); }

  // 2. 走過、該畫、但 0.5 m 內沒有股道的區段
  const drawn = R.map((q, i) => { const list = []; for (const [id, x] of fixed) if (!Number.isNaN(x[i])) list.push({id, x: x[i]}); for (const l of lines) if (!Number.isNaN(l.x[i])) list.push({id: l.id, x: l.x[i], line: l}); return list; });
  // 線路端點外的本線是直伸的示意段。枋寮在那裡已有 view.js 寫死的整組股道，也是沿著示意段排的，
  // 和地圖的彎道對不起來：有寫死股道的地方就不再補，範圍外的線接到最近的那一條。
  const hard = [...fixed].filter(([id]) => id[0] === 'h'), stand = R.map((q, i) => {
    if (base + q.r >= 0 && base + q.r <= t.L.length) return null; const list = hard.filter(([, x]) => !Number.isNaN(x[i])).map(([id, x]) => ({id, x: x[i]})); return list.length ? list : null;
  });
  for (const T of S.tracks) {
    const m = T.x.length, gap = new Float64Array(m).fill(Infinity), near = new Array(m);
    for (let j = 0; j < m; j++) for (const v of drawn[T.a + j]) { const d = Math.abs(v.x - T.x[j]); if (d < gap[j]) { gap[j] = d; near[j] = v; } }
    for (let j = 0; j < m; j++) if (stand[T.a + j]) { gap[j] = 0; near[j] = stand[T.a + j].reduce((p, q) => Math.abs(p.x - T.x[j]) < Math.abs(q.x - T.x[j]) ? p : q); }
    const runs = []; for (let j = 0; j < m; j++) if (T.ok[j] && gap[j] > TOL) { const l = runs.at(-1); if (l && j - l[1] <= 11 && T.ok.slice(l[1], j).every(Boolean)) l[1] = j; else runs.push([j, j]); }
    T.lines = []; let done = -1;
    for (const [j0, j1] of runs) {
      let worst = 0; for (let j = j0; j <= j1; j++) worst = Math.max(worst, Math.min(gap[j], 99));
      const reach = (j, dir) => { // 往兩端走到真正碰到已畫股道、線的盡頭或不該畫的地方
        for (let k = 0; k < 60; k++) { const q = j + dir; if (q < 0 || q >= m) return {j, end: 'chain'}; if (!T.ok[q]) return {j, end: T.why[q]}; if (gap[q] <= .05) return {j: q, end: 'join', to: near[q]}; if (gap[j] <= TOL && gap[q] >= gap[j] - .003) return {j, end: 'join', to: near[j]}; j = q; }
        return {j, end: gap[j] <= TOL ? 'join' : 'open', to: near[j]};
      };
      const A = reach(j0, -1), B = reach(j1, 1); if (A.j < done) { A.j = done; A.end = 'join'; A.to = near[done]; }
      if (worst < 1.2 && A.end === 'join' && B.end === 'join' && A.to.id === B.to.id) { notes.push(['same', R[T.a + j0].r, R[T.a + j1].r, round(worst, 100), T.way[j0]]); continue; }
      done = B.j; const l = make({src: 'map', a: T.a + A.j, b: T.a + B.j, ways: [...new Set(T.way.slice(A.j, B.j + 1))], worst, track: T}); for (let j = A.j; j <= B.j; j++) l.x[T.a + j] = T.x[j]; soften(l); T.lines.push(l);
      [A, B].forEach((e, side) => {
        l.kinds ??= []; l.kinds[side] = e.end; if (e.end === 'join') { l.ends[side] = {r: R[T.a + e.j].r, id: e.to.id, line: e.to.line}; return; }
        if (e.end !== 'chain') return; const node = (side ? T.chain.pts.at(-1) : T.chain.pts[0]).node, s = side ? T.chain.to : T.chain.from, r = s - base; if (r < first || r > R.at(-1).r) { l.kinds[side] = 'edge'; return; }
        // 線的盡頭常落在兩格之間：記下節點本身的位置，若別的走過股道也經過這個節點就接上去
        const v = chainAt(T.chain, s), tip = [r, place(S.anchors[cellOf(r)], v.x, v.way).x + S.bend[cellOf(r)]]; if (Math.abs(r - R[T.a + e.j].r) > .05) l.tips[side] = tip;
        const other = S.tracks.find(U => U !== T && node && U.chain.pts.some(p => p.node === node)); if (other) l.ends[side] = {r, track: other}; else l.kinds[side] = 'stop';
      });
    }
  }
  // 主程式的鄰股離本線不到 1.45 m 就不畫，匯入本線的那一截由這裡補。鄰股自己的資料一路畫到岔心的照它走（它磨順過，岔心會比地圖的節點遠），
  // 照地圖走的話，兩邊差的一公尺多會擠在幾公尺內接起來。
  for (const [id, v] of fixed) if (id[0] === 'p') for (const dir of [1, -1]) for (let i = 1; i < n - 1; i++) {
    if (Number.isNaN(v[i]) || !Number.isNaN(v[i + dir]) || Math.abs(v[i]) > 2.4) continue;
    const got = new Map([[i, v[i]]]), sign = Math.sign(v[i]), at = k => got.get(k); let j = i;
    for (let now = id; R[j + dir] && R[j + dir].kind !== 2; j += dir) { // 同一股在這裡換了編號的，順著位置接下一段
      const x = at(j), list = R[j + dir].next, q = list.find(q => q.id === now) || list.filter(q => q.id[0] === 'p' && Math.abs(q.x - x) < .3).sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))[0];
      if (!q || q.x * sign < .02 || Math.abs(q.x) > Math.abs(x) + .02) break; now = q.id; got.set(j + dir, q.x);
    }
    if (j === i || Math.abs(at(j)) > .3) continue; const a = Math.min(i, j), b = Math.max(i, j), cells = Array.from({length: b - a + 1}, (_, k) => a + k);
    const over = (x, d) => cells.filter(k => Math.abs(x[k] - at(k)) < d).length >= cells.length - 1; if ([...fixed].some(([o, x]) => o !== id && o !== 'own' && over(x, .25)) || lines.some(l => over(l.x, .1))) continue;
    const side = dir > 0 ? 0 : 1, small = l => { for (let k = l.a; k <= l.b; k++) if (l.x[k] * sign < -.3 || Math.abs(l.x[k]) > 3.2) return false; return l.a <= b + 8 && l.b >= a - 8; };
    const l = lines.find(l => l.src === 'map' && !l.fixed && small(l) && l.ends.some(e => e?.id === id)) || make({src: 'map', ways: [R[i].next.find(q => q.id === id).way]});
    notes.push(['frog', id, R[a].r, R[b].r, l.kinds ? 'map' : 'new']); l.x = new Float64Array(n).fill(NaN); for (const k of cells) l.x[k] = at(k); Object.assign(l, {a, b, fixed: true, tips: [null, null], kinds: ['join', 'join'], worst: Math.abs(v[i])});
    l.ends = []; l.ends[side] = {r: R[i].r, id}; l.ends[1 - side] = {r: R[j].r, id: 'own'};
  }
  // 原有側線多半只畫到站中心前後 180 m，常常停在道岔前。同一股往外 120 m 內就接上別股的，延伸過去接好。
  for (const l of lines) if (l.src !== 'map') l.tips.forEach((tip, side) => {
    if (!tip || l.ends[side] && !l.ends[side].both) return; const dir = side ? 1 : -1, c = side ? l.b : l.a, votes = new Map(); if (R[c].r < -BACK || R[c].r > t.length + ahead(t)) return;
    for (let k = 0; k < 12; k++) { const T = pairs[l.k][c - dir * k]?.T; if (T) votes.set(T, (votes.get(T) || 0) + 1); }
    const T = [...votes].sort((p, q) => q[1] - p[1])[0]?.[0]; if (!T) return; const at = i => i >= T.a && i <= T.b && T.ok[i - T.a] ? T.x[i - T.a] : NaN, e = l.x[c] - at(c); if (!(Math.abs(e) < MATCH)) return;
    for (let i = c + dir; i >= 0 && i < n && (i - c) * dir <= 60; i += dir) {
      const x = at(i); if (Number.isNaN(x)) return; let to = null, d = .3; const see = (y, o) => { if (Math.abs(y - x) < d) { d = Math.abs(y - x); to = o; } };
      for (const [id, v] of fixed) see(v[i], {id}); for (const o of lines) if (o !== l) see(o.x[i], {line: o}); if (!to) continue;
      for (let k = c + dir; k !== i + dir; k += dir) l.x[k] = at(k) + e; if (side) l.b = i; else l.a = i; l.tips[side] = null; l.ends[side] = {r: R[i].r, ...to}; l.grown = true; return;
    }
  });
  // 某一股在里程 r 的最終位置：先看它自己的新折線，再看它貼著的已畫股道
  const where = (e, r, self) => {
    const i = Math.max(0, Math.min(n - 2, Math.floor((r - first) / STEP))), f = (r - R[i].r) / STEP, mix = x => Number.isNaN(x[i]) ? x[i + 1] : Number.isNaN(x[i + 1]) ? x[i] : x[i] + (x[i + 1] - x[i]) * f;
    if (e.line) return mix(e.line.x); if (e.id) return mix(fixed.get(e.id));
    const T = e.track, l = T.lines?.find(q => q.a <= i + 1 && q.b >= i); if (l) return mix(l.x);
    // 這一股本來就畫了（或線路端點外與本線視為同一股）：取那條已畫股道，兩格之間內插
    const at = k => { const j = Math.max(0, Math.min(T.x.length - 1, k - T.a)), x = T.x[j]; let best = NaN; for (const v of drawn[T.a + j]) if (!(v.line && v.line === self) && Math.abs(v.x - x) <= 1.2 && !(Math.abs(v.x - x) >= Math.abs(best - x))) best = v.line ? v.line.x[T.a + j] : v.x; return Number.isNaN(best) ? x : best; };
    return at(i) + (at(i + 1) - at(i)) * f;
  };
  const attach = l => l.ends.forEach((e, side) => {
    if (!e) return; const goal = where(e, e.r, l) + (e.off || 0); if (Number.isNaN(goal)) return; const i = side ? l.b : l.a, now = l.tips[side] ? l.tips[side][1] : l.x[i], d = goal - now; if (Math.abs(d) < .005) return;
    const L = Math.min(BLEND, (l.b - l.a) * STEP * .49) || 1; for (let k = l.a; k <= l.b; k++) l.x[k] += d * smooth(1 - Math.abs(R[k].r - e.r) / L); if (l.tips[side]) l.tips[side] = [l.tips[side][0], goal];
  });
  for (let k = 0; k < 2; k++) for (const l of lines) attach(l);

  // 3. 股距：不在道岔附近的兩股至少相隔 GAP（從接上的那一端的寬度，以每公尺 4.5 公分慢慢張開）；月台那一側的股道要讓出最窄月台
  const near = new Map(), joints = (a, b) => {
    const key = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id; if (near.has(key)) return near.get(key);
    const d = new Float64Array(n).fill(Infinity); for (let i = 0; i < n; i++) if (Math.abs(a.x[i] - b.x[i]) < .6) d[i] = 0;
    for (const [p, q] of [[a, b], [b, a]]) p.ends?.forEach((e, side) => { if (!e) return; const c = cellOf(e.r), w = Math.abs(where(e, e.r, p) - q.x[c]); if (w < GAP) d[c] = Math.min(d[c], w < .3 ? 0 : w / .045); });
    // 其中一股半路上與主程式的鄰股重合時，寬度同樣從那條鄰股的寬度開始張開
    for (const [p, q] of [[a, b], [b, a]]) if (!p.fixed && q.fixed) for (const f of base0) if (f !== q) for (let i = p.a; i <= p.b; i++) if (Math.abs(f.x[i] - p.x[i]) < .35) { const w = Math.abs(f.x[i] - q.x[i]); if (w < GAP) d[i] = Math.min(d[i], w / .045); }
    // 主程式的鄰股離本線不到 1.45 m 就不畫了：夾在它和本線之間的股道在那裡一起匯入，照原本的寬度收窄
    for (const [p, q] of [[a, b], [b, a]]) if (!p.fixed && q.fixed) for (const i of q.stops || []) if (p.x[i] * q.x[i] > 0 && Math.abs(p.x[i]) < Math.abs(q.x[i])) d[i] = Math.min(d[i], Math.abs(p.x[i] - q.x[i]) / .045);
    for (let i = 1; i < n; i++) d[i] = Math.min(d[i], d[i - 1] + STEP); for (let i = n - 2; i >= 0; i--) d[i] = Math.min(d[i], d[i + 1] + STEP);
    near.set(key, d); return d;
  };
  const base0 = [...fixed].map(([id, x]) => ({id, x, w: 0, fixed: true, stops: id[0] === 'p' ? [...x.keys()].filter(i => Math.abs(x[i]) < 2.4 && (Number.isNaN(x[i - 1]) || Number.isNaN(x[i + 1]))) : []}));
  const bound = (r) => platforms.map(p => { const a = p.s - p.back - 5, b = p.s + p.front + 5, d = r < a ? a - r : r > b ? r - b : 0; return {side: p.side, edge: p.d + CLEAR + Math.min(WIDTH, p.width) - .08 * d, inside: !d, d: p.d}; }).filter(p => p.edge > 1.2);
  // 逐格推開，再把位移的坡度限制在每公尺 6 公分（往外多推、不往回縮），來回三次，股道就不會突然折一下。
  const relax = () => {
    for (const l of lines) { l.w = l.fixed ? 0 : l.src === 'map' ? .2 : 1; l.x1 = l.x.slice(); l.x = l.x.slice(); l.tips1 = l.tips.map(p => p && [...p]); } const bodies = [...base0, ...lines];
    for (let round = 0; round < 3; round++) { near.clear(); if (round) for (const l of lines) ease(l); spread(bodies); }
    for (const l of lines) l.tips = l.tips1.map((p, side) => { const i = side ? l.b : l.a; return p && [p[0], p[1] + l.x[i] - l.x1[i]]; });
  };
  const ease = l => { for (const sign of [1, -1]) { let v = 0; const d = new Float64Array(n); for (let i = l.a; i <= l.b; i++) d[i] = v = Math.max(v - .06 * STEP, (l.x[i] - l.x1[i]) * sign, 0); v = 0; for (let i = l.b; i >= l.a; i--) { v = Math.max(v - .06 * STEP, d[i]); if (v > Math.max(0, (l.x[i] - l.x1[i]) * sign)) l.x[i] = l.x1[i] + v * sign; } } };
  // 折角處車身是歪的，車角會掃到股道外側：前後 8 m 的中點離這一格多遠，讓開它的三分之一多一點
  const swing = b => { const x = b.x1 || b.x; return b.swing ||= Float64Array.from(x, (v, i) => Math.min(.25, .35 * Math.abs((x[i - 4] + x[i + 4]) / 2 - v) || 0)); };
  const spread = bodies => {
    for (let i = 0; i < n; i++) {
      const list = bodies.filter(b => !Number.isNaN(b.x[i])).map(b => ({b, x: b.x[i], o: (b.x1 || b.x)[i]})).sort((p, q) => p.o - q.o); if (list.every(v => v.b.fixed)) continue;
      const pairs = []; for (let k = 1; k < list.length; k++) for (let j = k - 1; j >= 0 && list[k].x - list[j].x < 4.5; j--) { const p = list[j], q = list[k]; if (p.b.fixed && q.b.fixed) continue; let m = Math.min(GAP + swing(p.b)[i] + swing(q.b)[i], .045 * joints(p.b, q.b)[i]); if (p.b.src !== 'map' && q.b.src !== 'map' && !p.b.seated && !q.b.seated) m = Math.min(m, q.o - p.o); pairs.push([p, q, m]); }
      const walls = bound(R[i].r);
      for (let step = 0; step < 60; step++) {
        let worst = 0;
        for (const v of list) if (!v.b.fixed) for (const p of walls) { const x = v.o * p.side; if (x < 1.2) continue; const need = Math.min(p.edge, .1 * joints(v.b, base0[0])[i]) - v.x * p.side; if (need > .001) { v.x += need * p.side; worst = Math.max(worst, need); } }
        for (const [p, q, m] of pairs) { const e = m - (q.x - p.x); if (e <= .001) continue; const w = (p.b.w || 0) + (q.b.w || 0); p.x -= e * p.b.w / w; q.x += e * q.b.w / w; worst = Math.max(worst, e); }
        if (worst < .005) break;
      }
      for (const v of list) if (!v.b.fixed) v.b.x[i] = v.x;
    }
  };
  // 既有側線原本就跟旁邊的鄰股疊在一起（不到 2.2 m、合計 60 m 以上），地圖上卻隔得開的，先搬到地圖的位置。
  const squeezed = l => { let c = 0; for (let i = l.a; i <= l.b; i++) { const v = pairs[l.k][i]; if (v && !v.used && [...fixed].some(([id, x]) => id !== 'own' && Math.abs(l.x[i] - x[i]) < 2.2 && Math.abs(l.x[i] + v.e - x[i]) >= 2.6)) c++; } return c >= 30; };
  const tight = lines.filter(l => l.src === 'old' && (shifted(R[l.a].r, R[l.b].r) || squeezed(l))); tight.forEach(seat); if (tight.length) for (let k = 0; k < 2; k++) for (const l of lines) attach(l);
  for (let pass = 0; pass < 4; pass++) {
    relax(); const moved = lines.filter(l => l.src === 'old' && !l.seated && l.x.some((x, i) => Math.abs(x - l.x1[i]) > .1)); if (!moved.length || pass === 3) break;
    for (const l of lines) { l.x = l.x1; l.tips = l.tips1; } for (const l of moved) seat(l); for (let k = 0; k < 2; k++) for (const l of lines) attach(l);
  }
  // 位置沒變的既有側線不重出，端點原有的小誤差照舊；要重出的就接準。
  const moved = l => fresh || l.src !== 'old' || l.grown || l.x.some((x, i) => Math.abs(x - l.x0[i]) >= .03);
  for (let k = 0; k < (SETTLE[t.key] || 2); k++) for (const l of lines) { if (moved(l)) for (const e of l.ends) if (e) e.off = 0; attach(l); }

  // 高度：主程式的鄰股各有自己的高度，和本線可差到幾公尺。補畫的股道取左右兩股之間的內插，最外側的跟著隔壁那股
  // （隔得遠就回到本線高度），沿線平滑後，再推進「不蓋住隔壁鋼軌、也不被隔壁道床蓋住」的範圍；兩者衝突時以不蓋住隔壁為準。
  // 鋼軌已經交疊的那一股最優先，要同高才接得上。兩端都接鄰股的是鄰股中間缺的一段，附近沒有別股時照兩端高度連過去。
  // 被別股接上的先算，接在它身上的後算；同樣條件時長的先算，短的配合已經算好的。有地形磚時，埋在地下的鄰股不拿來當參考，補畫的股道盡量不低於地面。
  const soil = groundBeside(GROUND, t, R), solid = [...fixed].map(([id, x]) => { const y = lift.get(id); return {x: id === 'own' ? x : x.map((d, i) => { const g = Number.isNaN(d) || R[i].kind ? null : soil(i, d); return g != null && y[i] < g ? NaN : d; }), y, main: true, near: id === 'own' ? [4, 7] : NEAR}; });
  const hosts = new Map(lines.map(l => [l, l.ends.map(e => e?.line || e?.track?.lines?.find(q => q.a <= cellOf(e.r) + 1 && q.b >= cellOf(e.r) - 1)).filter(o => o && o !== l)])), rest = new Set(lines);
  const waits = l => hosts.get(l).filter(o => rest.has(o)).length, bears = l => [...rest].filter(o => hosts.get(o).includes(l)).length;
  while (rest.size) {
    const l = [...rest].sort((p, q) => waits(p) - waits(q) || bears(q) - bears(p) || q.b - q.a - p.b + p.a)[0]; rest.delete(l);
    const m = l.b - l.a + 1, pair = [], tip = [null, null], lo = new Float64Array(m).fill(-99), hi = new Float64Array(m).fill(99), y = l.y = new Float64Array(n);
    for (let i = l.a; i <= l.b; i++) {
      const k = i - l.a; let p = null, q = null, near = 1.35;
      for (const s of solid) {
        const c = !Number.isNaN(s.x[i]) ? i : i === l.b && !Number.isNaN(s.x[i + 1]) ? i + 1 : i === l.a && !Number.isNaN(s.x[i - 1]) ? i - 1 : -1; if (c < 0) continue; // 接的那一股可能從下一格才開始畫
        const d = s.x[c] - l.x[i], h = s.y[c], e = Math.abs(d); if (d <= 0 && !(p?.d <= -d)) p = {d: -d, h, s}; if (d >= 0 && !(q?.d <= d)) q = {d, h, s};
        const rail = e - .62, bed = s.main && rail < (R[i].kind === 1 ? 2.28 : 3.19) ? .1 + Math.max(0, R[i].kind === 1 ? 0 : (rail - 2.05) * .526) : null;
        if (e < near) { near = e; lo[k] = h - .04; hi[k] = h + .04; for (const z of [0, 1]) if (i === (z ? l.b : l.a)) tip[z] = e < .3 && s.main && s.near === NEAR ? h : null; } else if (near === 1.35) { if (e < 2.26) hi[k] = Math.min(hi[k], h + .13); if (bed != null) lo[k] = Math.max(lo[k], h - bed); else if (e < 2.26) lo[k] = Math.max(lo[k], h - .13); }
      }
      pair.push([p, q]);
    }
    // 旁邊沒有別股時的高度：近的與本線同高（或照兩端連過去），遠的照地面（地面 200 m 平均，坡度 3% 以內）
    const land = Float64Array.from({length: m}, (_, k) => { const i = l.a + k, g = R[i].kind ? null : soil(i, l.x[i]); return g ?? NaN; }), away = Float64Array.from({length: m}, (_, k) => smooth((Math.abs(l.x[l.a + k]) - FAR[0]) / (FAR[1] - FAR[0])));
    const even = level(land.map((g, k) => R[l.a + k].kind ? 0 : g + .64 + (l.track?.h[l.a + k - l.track.a] || 0)), 50), bases = level(even.map((g, k) => { const line = tip[0] == null || tip[1] == null ? 0 : tip[0] + (tip[1] - tip[0]) * k / (m - 1 || 1); return line + (g - line) * away[k]; }), 0, .06);
    // 鋼軌不能低於這個高度：兩側路肩下的地面也算，前後 16 m 取最高再平均，升降才平緩。地面比本線高很多的地方（山坡）不跟
    const rim = land.map((g, k) => { const i = l.a + k; return g < 1.2 + (bases[k] + 1.3) * away[k] ? Math.max(g, soil(i, l.x[i] - 1.6) ?? g, soil(i, l.x[i] + 1.6) ?? g) + ABOVE : NaN; }), pass = (v, use) => v.map((_, k) => { const c = v.subarray(Math.max(0, k - 8), k + 9).filter(g => !Number.isNaN(g)); return c.length ? use(c) : NaN; }), crest = pass(pass(rim, v => Math.max(...v)), v => v.reduce((a, b) => a + b, 0) / v.length);
    const raw = pair.map(([p, q], k) => {
      const base = bases[k], side = o => { if (!o) return base; const [a, b] = o.s.near ?? NEAR, f = Math.max(0, Math.min(1, (o.d - a) / (b - a))); return o.h * (1 - f) + base * f; };
      const u = p?.d ?? 99, v = q?.d ?? 99; return u + v < .01 ? p.h : (side(p) * v + side(q) * u) / (u + v);
    });
    // 鄰股換編號處有幾公尺空洞，先取中位數再平均；兩端保持原值才接得上
    const over = (f, w, use) => f.map((_, k) => { const c = Math.min(w, k, m - 1 - k); return use(f.slice(k - c, k + c + 1)); }), flat = over(over(raw, 5, v => v.sort((a, b) => a - b)[v.length >> 1]), 15, v => v.reduce((a, b) => a + b, 0) / v.length), low = lo.map((v, k) => Number.isNaN(rim[k]) ? v : Math.max(v, crest[k])), high = hi.slice();
    for (let k = 1; k < m; k++) { low[k] = Math.max(low[k], low[k - 1] - CLIMB); high[k] = Math.min(high[k], high[k - 1] + CLIMB); } for (let k = m - 2; k >= 0; k--) { low[k] = Math.max(low[k], low[k + 1] - CLIMB); high[k] = Math.min(high[k], high[k + 1] + CLIMB); }
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)); for (let k = 0; k < m; k++) y[l.a + k] = clamp(clamp(flat[k], low[k], high[k]), lo[k], hi[k]);
    // 接在高低差很大的兩股之間的渡線，升降會擠在一兩格裡：攤成 8% 的斜坡，再把兩端拉回原來的高度
    const v = y.slice(l.a, l.b + 1), s = .08 * STEP; if (v.some((h, k) => k && Math.abs(h - v[k - 1]) > .2)) {
      const w = level(v, 0, s); for (const z of [0, m - 1]) { const d = v[z] - w[z], far = Math.min(m - 1, Math.max(1, Math.abs(d) / s)); for (let k = 0; k < m; k++) w[k] += d * Math.max(0, 1 - Math.abs(k - z) / far); }
      y.set(w, l.a);
    }
    if (!moved(l)) { if (y.some(v => Math.abs(v) > .12)) l.grown = true; else y.fill(0); } solid.push({x: l.x, y}); // 只差一點的既有側線維持原樣
  }
  for (const l of lines) { if (l.grown) for (const e of l.ends) if (e) e.off = 0; attach(l); }

  // 4. 輸出
  const out = [];
  for (const l of lines) {
    if (!moved(l)) continue; if (l.src === 'old') drop.add(l.k);
    const lo = -BACK, hi = t.length + ahead(t), pts = []; for (let i = l.a; i <= l.b; i++) if (R[i].r >= lo && R[i].r <= hi) pts.push([R[i].r, l.x[i], l.y[i]]); if (pts.length < 2) continue;
    l.tips.forEach((tip, side) => { if (!tip || tip[0] < lo || tip[0] > hi) return; const e = side ? pts.at(-1) : pts[0]; if (Math.abs(tip[0] - e[0]) < .05) return; const x = tip[1]; side ? pts.push([tip[0], x, e[2]]) : pts.unshift([tip[0], x, e[2]]);
      // 接的那一股從下一格才開始畫：再往前接一格
      const c = side ? Math.ceil((tip[0] - first) / STEP) : Math.floor((tip[0] - first) / STEP), b = c - (side ? 1 : -1); for (const [id, v] of fixed) if (l.ends[side] && Number.isNaN(v[b]) && Math.abs(v[c] - x) < .3 && Math.abs(R[c].r - tip[0]) > .05) { const h = lift.get(id)[c], p = [R[c].r, v[c], Math.abs(h - e[2]) < .3 ? h : e[2]]; side ? pts.push(p) : pts.unshift(p); break; }
    });
    let shift = 0; if (l.src === 'map') for (let i = l.a; i <= l.b; i++) shift = Math.max(shift, Math.abs(l.x[i] - l.x1[i]));
    out.push({pts, src: l.src, ways: l.ways, kinds: l.kinds, worst: l.worst, shift});
  }
  return {S, drop: [...drop].sort((a, b) => a - b), lines: out, notes, first};
}

// 既有側線是照站間自己的中心線記錄的，換到共用路徑上重新量一次。與共用路徑重合的那一段就是本車走的股道，拿掉，兩頭接回本線。
// 剩下的若全程離本線不到 2.9 m（車身寬），兩股不可能並存，也是同一股：舊側線畫偏而已，留著會貼著月台多一股。
export const moveYards = (L, V, i, old) => old.flatMap(line => {
  const ax = axis(V), a = L.stations[i].s, out = []; let hint = null;
  for (let r = line[0][0], end = line.at(-1)[0]; ; r = Math.min(end, (Math.floor(r / STEP + 1e-6) + 1) * STEP)) { const c = section(L, a + r), x = valueAt(line, r), v = onAxis(ax, c.E + x * c.cs, c.N + x * c.sn, hint ?? Math.max(0, Math.min(ax.count - 1, Math.round((a + r + ax.pad) / STEP)))); if (v && !(v.s - a <= out.at(-1)?.[0])) { hint = v.i; out.push([v.s - a, v.x]); } if (r >= end) break; }
  const parts = []; let from = 0;
  for (let j = 0; j < out.length; j++) if (Math.abs(out[j][1]) < 1.5) { let k = j; while (k + 1 < out.length && Math.abs(out[k + 1][1]) < 1.5) k++; if (out[k][0] - out[j][0] >= 44) { const near = (u, d) => { let q = u; while (q + d >= j && q + d <= k && Math.abs(out[q + d][1]) < Math.abs(out[q][1])) q += d; return q; }; parts.push([from, near(j, 1)]); from = near(k, -1); } j = k; }
  parts.push([from, out.length - 1]);
  return parts.map(([u, v]) => out.slice(u, v + 1)).filter(p => p.length > 1 && p.at(-1)[0] - p[0][0] > 8 && Math.max(...p.map(q => Math.abs(q[1]))) > 2.9);
});

// 這個站間的既有側線，照現在的中心線量。fresh＝換過座標（共用路徑，或本線後來往旁邊搬過），車包裡的那幾條全部換掉重出。
export const packYards = (L, V, i, old, ends) => {
  const s = L.stations[i].s, at = old.flat().map(p => p[0]), was = at.length ? beforeMove(ROOT, L, s + Math.min(...at), s + Math.max(...at)) : null, fresh = !!ends || !!was;
  return {fresh, shifted: (a, b) => !ends && !!was?.moved.some(([p, q]) => s + b > p && s + a < q), base: fresh ? moveYards(was || L, V, i, old) : old};
};

async function work(ids, file) {
  const cab = loadCab(ROOT), net = await loadNetwork(ROOT), {edges} = connected(net, usedSet(USED, PARKED)), yards = readYards(ROOT), scene = sceneFactory(ROOT, cab, {yards: {}}), plan = loadPlatforms(ROOT), out = {}, spots = variants(cab, readJoints(ROOT)), stops = JSON.parse(fs.readFileSync(USED, 'utf8')).stops.map(p => tm2(...p));
  const rail = L => { const P = projectWays(L, net); return {chains: buildChains(net, P, edges), idle: buildChains(net, P, new Map([...P].map(([k, e]) => [k, new Set([...e.keys()].filter(i => !edges.get(k)?.has(i)))]))), table: wayTable(P)}; };
  const one = (t, {chains, idle, table}, {base: old, fresh, shifted}, ends) => {
    // 停車點離站點很遠的車站，月台會搬過去：那裡也要讓出來
    const at = move => plan(t.id, t.i, fresh ? {yardsMap: {[t.key]: [old]}} : {yards1221: yards}, ends, move).map(p => ({...p, width: p.widths().center})), far = k => [...new Set(seats(cab.line(t.id), t.i + k, stops).map(d => Math.round(d / 5) * 5))].filter(Boolean);
    const platforms = [...at(), ...far(0).map(d => at([d, 0])[0]), ...far(1).map(d => at([0, d])[1])], q = buildScene(t, net, chains, table, old, platforms, idle, fresh, shifted);
    if (fresh) q.drop = [...(yards[t.id + '/' + t.i] || []).keys()]; if (!q.lines.length && !q.drop.length && !ends) return;
    out[t.key] = {drop: q.drop, add: q.lines.map(l => simplify(l.pts, .04).map(([r, x, y]) => [round(r, 10), round(x, 100), ...(round(y, 20) ? [round(y, 20)] : [])])), info: q.lines.map(l => ({src: l.src, ways: l.ways, ends: l.kinds, worst: l.worst && round(l.worst, 100), shift: round(l.shift, 100)})), notes: q.notes};
  };
  for (const id of ids) {
    const L = cab.line(id), own = rail(L);
    for (let i = 0; i < L.stations.length - 1; i++) one(scene(id, i), own, packYards(L, L, i, yards[id + '/' + i] || []));
    for (const {i, ends} of spots.filter(v => v.line === id)) { const t = scene(id, i, ends); one(t, rail(t.L), packYards(L, t.L, i, yards[id + '/' + i] || [], ends), ends); }
  }
  fs.writeFileSync(file, JSON.stringify(out));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // 認不得的參數不能當沒看到：會照樣整份重產，少了 --ground 還會蓋掉對的那份
  const odd = args.find((v, i) => !(i % 2) && !['--ground', '--lines', '--jobs', '--out', '--debug', '--worker', '--file'].includes(v)); if (odd) { console.error('不認得的參數：' + odd + '（用法見檔頭）'); process.exit(2); }
  if (option('--worker')) { await work(option('--worker').split(','), option('--file')); process.exit(0); }
  const ids = option('--lines')?.split(',') || loadCab(ROOT).ids, tmp = fs.mkdtempSync(os.tmpdir() + '/ride-yards-'), n = Math.min(+option('--jobs') || 7, ids.length), groups = Array.from({length: n}, () => []);
  ids.forEach((id, i) => groups[i % n].push(id));
  await Promise.all(groups.map((g, i) => new Promise((ok, no) => spawn(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), '--worker', g.join(','), '--file', `${tmp}/${i}.json`, ...(option('--ground') ? ['--ground', option('--ground')] : [])], {stdio: 'inherit'}).on('exit', c => c ? no(Error('子程序失敗')) : ok()))));
  const all = Object.assign({}, ...groups.map((_, i) => JSON.parse(fs.readFileSync(`${tmp}/${i}.json`, 'utf8')))); fs.rmSync(tmp, {recursive: true});
  const keys = Object.keys(all).sort((a, b) => a.localeCompare(b, 'en', {numeric: true})), rows = keys.map(k => JSON.stringify(k) + ':' + JSON.stringify([all[k].add, ...(all[k].drop.length ? [all[k].drop] : [])]));
  const text = '// 由 scripts/build_ride_map_yards.mjs 產生，請勿手改。鍵＝線路/站間，值＝[補畫折線[[里程,橫距,與本線的高度差（同高省略）],…], 要換掉的既有側線序號]。\n// 股道來源：© OpenStreetMap contributors（ODbL）。\n(globalThis.rideRoutes??={}).yardsMap={\n' + rows.join(',\n') + '\n};\n';
  const file = option('--out') || ROOT + '/ride/tra/yards-map.js'; fs.writeFileSync(file, text);
  if (option('--debug')) fs.writeFileSync(option('--debug'), JSON.stringify(all));
  let count = 0, km = 0, dropped = 0; for (const k of keys) { dropped += all[k].drop.length; for (const p of all[k].add) { count++; km += (p.at(-1)[0] - p[0][0]) / 1000; } }
  console.log(`站間 ${keys.length}，折線 ${count}，合計 ${km.toFixed(1)} 公里，換掉既有側線 ${dropped}，檔案 ${(text.length / 1024).toFixed(0)} KB`);
}
