#!/usr/bin/env node
// 列車視角的中捷綠線北屯總站—四維國小：兩個方向各走自己那一股。
// 車窗線形當初照舊圖資打包，回程從四維國小南邊的橫渡線起，一路走在去程那條軌上（3.5 公里兩向同股）。
// 地圖的路網（rail-3d/physical/metro-network.json）已經是兩股，這裡照它重排：
//   去程：北屯總站—松竹換到新圖資的去程股，松竹以南逐點不動；里程以松竹為準往北算，起點因此是負的。
//   回程：從橫渡線前面起改走直的那一股到北屯總站，以南逐點不動；以北的里程照新長度。
//   鄰股：兩個方向互為對向正線，整段接成一條；軌頂高度沿用原本的線。
// 改 ride/all/runtime 的 lines、physical、modules/curves/data/js、catalog.js，還有場景包裡的月台側別。已經改過的不會再動，可以重跑。
// 改完要重跑 build_ride_switches.mjs（道岔里程）與 build_drive_track.mjs（開列車的軌道）。
//
//   node scripts/reroute_ride_beitun.mjs            改寫
//   node scripts/reroute_ride_beitun.mjs --dry      只算不寫，列出間距、偏差與站點
//   node scripts/reroute_ride_beitun.mjs --check    只檢查改過了沒（沒改的話離開碼 1）
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {tm2} from './lib/ride-map-yards.mjs';
import {repack} from './patch_ride_third_rail.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), BASE = ROOT + '/ride/all/runtime/', DRY = process.argv.includes('--dry'), CHECK = process.argv.includes('--check');
const DONE = '506832156';                  // 北屯總站回程那一股：路網、車窗有它就是兩股的版本
const STEP = 5, KEEP = 2;                  // 磨順用幾公尺一點；寫檔每 KEEP 點留一點
const OUT = 1200, GRID = 60;                // 線端外的鄰股畫到這麼遠（跟本線一樣）、幾公尺一點
const HOLD = 30;                           // 接頭這一段釘在原本的線上
const FORCE = 3.5, LIMIT = .8, STILL = .35, PLAT = 60;  // 磨順力道（10 的幾次方）；磨順後離地圖最多這麼遠，站點前後 PLAT 公尺是月台，最多 STILL
// join＝從哪個里程開始換（另一頭是北屯總站）；松竹在去程接頭外面，里程不變
const LINES = [{id: 'tmrt-TG-a', route: 'tmrt:TG:1', join: 1640, head: true}, {id: 'tmrt-TG-b', route: 'tmrt:TG:-1', join: 13350, head: false}];
// 兩個方向的月台都在右邊（對向軌在左邊）
const SIDES = {fixed: ['G4', 'G5'], open: ['tmrt-TG-b/G3', 'tmrt-TG-b/G0']};

const round = (v, k) => Math.round(v * k) / k, dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const load = (file, head) => { const t = fs.readFileSync(BASE + file, 'utf8'), i = t.indexOf(head) + head.length, j = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']')) + 1; if (i < head.length) throw Error(`${file} 找不到 ${head}`); return {file, before: t.slice(0, i), v: JSON.parse(t.slice(i, j)), after: t.slice(j)}; };
const save = o => fs.writeFileSync(BASE + o.file, o.before + JSON.stringify(o.v) + o.after);
// 折線上最近的一點：{d 距離, s 里程, i 線段}。r 是線上每一點的里程
function foot(L, p, r = v => v[3]) { let b = {d: Infinity}; for (let i = 1; i < L.length; i++) { const u = L[i - 1], v = L[i], x = v[0] - u[0], y = v[1] - u[1], t = Math.max(0, Math.min(1, ((p[0] - u[0]) * x + (p[1] - u[1]) * y) / (x * x + y * y || 1))), d = Math.hypot(u[0] + x * t - p[0], u[1] + y * t - p[1]); if (d < b.d) b = {d, i, t, s: r(u) + (r(v) - r(u)) * t, q: [u[0] + x * t, u[1] + y * t], h: u[2] + (v[2] - u[2]) * t}; } return b; }
// 解 Σ w(x−p)² ＋ force·Σ(三階差)²：離地圖的距離與彎度變化一起最小。帶狀對稱，直接消去。
function ease(P, W, force) {
  const n = P.length, A = P.map(() => new Float64Array(4)), k = [-1, 3, -3, 1], O = P[0], X = P.map((p, i) => [(p[0] - O[0]) * W[i], (p[1] - O[1]) * W[i]]);
  for (let i = 0; i < n; i++) A[i][0] = W[i];
  for (let i = 0; i + 3 < n; i++) for (let u = 0; u < 4; u++) for (let v = u; v < 4; v++) A[i + u][v - u] += force * k[u] * k[v];
  for (let i = 0; i < n; i++) for (let j = 1; j < 4 && i + j < n; j++) { const f = A[i][j] / A[i][0]; for (let v = j; v < 4; v++) A[i + j][v - j] -= f * A[i][v]; X[i + j][0] -= f * X[i][0]; X[i + j][1] -= f * X[i][1]; }
  for (let i = n - 1; i >= 0; i--) { for (let j = 1; j < 4 && i + j < n; j++) { X[i][0] -= A[i][j] * X[i + j][0]; X[i][1] -= A[i][j] * X[i + j][1]; } X[i][0] /= A[i][0]; X[i][1] /= A[i][0]; }
  return X.map(x => [x[0] + O[0], x[1] + O[1]]);
}

// ---- 地圖的股道 ----
const net = JSON.parse(fs.readFileSync(process.env.METRO_NETWORK || ROOT + '/rail-3d/physical/metro-network.json', 'utf8'));
if (!net.ways.some(w => w.id === DONE)) throw Error('metro-network.json 還是北屯單股的版本，先併入地圖的北屯雙軌修正（scripts/extend_beitun_physical.mjs）');
function mapLine(key) { // 一個方向的折線 [E,N,股道,里程] 與各站停車點
  const r = net.routes[key], xy = [], stops = {};
  r.pathIds.forEach((id, i) => { let first = true; for (const [wi, ix, n] of net.paths[id].walk) { const w = net.ways[wi], a = n > 0 ? ix : ix + 1, b = a + n; for (let j = a; ; j += Math.sign(n)) {
    const c = tm2(...w.coordinates[j]), last = xy.at(-1), gap = last ? dist(last, c) : 1; if (gap > .01) xy.push([...c, w.id, last ? last[3] + gap : 0]); if (first) stops[r.stationNames[i]] = c; first = false; if (j === b) break; } } });
  stops[r.stationNames.at(-1)] = xy.at(-1).slice(0, 2); return {xy, stops};
}

const curve90 = (() => { const win = {location: {search: ''}, document: {baseURI: 'http://x/', currentScript: null}, URL, URLSearchParams, console}; win.window = win; win.globalThis = win; vm.createContext(win); vm.runInContext(fs.readFileSync(BASE + 'modules/curves/curve90.js', 'utf8'), win); return win.curve90; })();
const catalog = load('catalog.js', 'window.catalog='), index = load('modules/curves/data/js/index.js', 'window.curve90Index=');
const all = LINES.map(o => ({...o, map: mapLine(o.route), line: load(`lines/${o.id}.js`, 'window.railPath='), body: load(`physical/${o.id}.js`, 'window.railPhysical='), bend: load(`modules/curves/data/js/${o.id}.js`, `["${o.id}"]=`), row: catalog.v.find(l => l.id === o.id)}));
let left = 0;

const todo = all.filter(o => !o.body.v.types.some(t => t.way === DONE && t.power));
if (todo.length && todo.length < all.length) throw Error('兩個方向只改了一個，先還原再跑');
if (!todo.length) console.log('兩個方向都已經走自己那一股'); else if (CHECK) { left++; console.log('兩個方向還疊在同一股'); }
else {
  // 一、新的中心線：由接頭往北屯總站磨順
  for (const o of all) {
    const {map, bend: {v: D}, join, head} = o, old = curve90.curve(D), dir = head ? -1 : 1, on = (s, r = s) => old(s, r);
    const M = map.xy.map(p => [p[0], p[1], 0, p[3]]), m0 = foot(M, on(join)).s, far = head ? 0 : M.at(-1)[3], n = Math.round(Math.abs(far - m0) / STEP), h = (far - m0) / n, k0 = Math.ceil(HOLD / STEP);
    const mark = Object.entries(map.stops).map(([name, c]) => ({name, m: foot(M, c).s})), spot = m => { let i = 1; while (i < M.length - 1 && M[i][3] < m) i++; const u = M[i - 1], v = M[i], t = (m - u[3]) / (v[3] - u[3]); return [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]; };
    // 接頭外 HOLD 公尺取原本的線，以內取地圖
    const P = [], W = [], still = []; for (let k = -k0; k <= n; k++) { const m = m0 + k * h, plat = k > 0 && mark.some(v => Math.abs(v.m - m) < PLAT); P.push(k <= 0 ? on(join + dir * k * STEP).slice(0, 2) : spot(m)); W.push(k <= 0 ? 1e6 : plat ? 4 : 1); still.push(plat); }
    // 太遠的點才加重，其他地方照樣用力磨；加重後還壓不進去就少用點力
    let Q, force = FORCE; for (let ok = false; !ok; force -= .2) { const w = W.slice(); for (let k = 0; k < 80 && !ok; k++) { Q = ease(P, w, 10 ** force); ok = true; Q.forEach((v, i) => { const d = dist(v, P[i]) / (still[i] ? STILL : LIMIT); if (d > 1) { ok = false; w[i] *= 1 + Math.min(1, d - .9); } }); } o.force = force; }
    // 里程從接頭累加
    let s = join; const pts = [[...Q[k0], join]]; for (let i = k0 + 1; i < Q.length; i++) { s += dir * dist(Q[i], Q[i - 1]); pts.push([...Q[i], s]); }
    const keep = pts.filter((p, i) => i % KEEP === 0 || i === pts.length - 1), was = []; for (let s = D.p[0][3]; s < D.p.at(-1)[3]; s += 2) was.push(on(s)); was.push(on(D.p.at(-1)[3]));
    const knots = keep.map(([E, N, s]) => [round(E, 1e4), round(N, 1e4), round(foot(was, [E, N]).h, 1e3), round(s, 100), 1]).slice(1); if (head) knots.reverse();
    const splice = list => head ? [...knots, ...list.filter(p => p[3] >= join)] : [...list.filter(p => p[3] <= join), ...knots];
    o.off = Math.max(...Q.map((q, i) => dist(q, P[i]))); o.line2 = splice(o.line.v).map(p => [round(p[0], 100), round(p[1], 100), round(p[2], 100), p[3], p[4]]);
    o.line2 = head ? [...o.line2.slice(0, knots.length), ...o.line.v.filter(p => p[3] >= join)] : [...o.line.v.filter(p => p[3] <= join), ...o.line2.slice(-knots.length)];
    o.p2 = splice(D.p); o.c2 = D.c && splice(D.c);
    // 換掉的那一端，端點切線跟著改
    const [u, v] = head ? [o.p2[0], o.p2[1]] : [o.p2.at(-2), o.p2.at(-1)], t = [0, 1].map(k => round((v[k] - u[k]) / (v[3] - u[3]), 1e6)); o.ends2 = head ? [t, D.ends[1]] : [D.ends[0], t];
    const now = curve90.curve({p: o.p2, ends: o.ends2}); o.now = now; o.from = o.p2[0][3]; o.to = o.p2.at(-1)[3]; o.fine = []; for (let s = o.from; s < o.to; s += 2) o.fine.push(now(s, s)); o.fine.push(now(o.to, o.to));
  }
  // 二、站點里程：地圖停車點的正對面
  for (const o of all) { const inside = s => o.head ? s < o.join : s > o.join; for (const t of o.row.stations) { const c = o.map.stops[t.name]; if (!inside(t.s) || !c) continue; const f = foot(o.fine, c); o.moved = [...(o.moved || []), `${t.name} ${t.s}→${round(f.s, 100)}（離停車點 ${f.d.toFixed(2)}）`]; t.s = round(f.s, 100); } o.row.stations[o.head ? 0 : o.row.stations.length - 1].s = o.head ? o.from : o.to; }
  // 三、股道標示與鄰股
  const others = [all[1], all[0]];
  all.forEach((o, k) => {
    const other = others[k], T = o.body.v.types, runs = o.body.v.runs, inside = s => o.head ? s < o.join : s > o.join, wayAt = (L, p) => { const f = foot(L.map.xy.map(q => [q[0], q[1], 0, q[3]]), p); return L.map.xy[f.i][2]; };
    // 自己這一股：換股的地方照地圖節點
    const seg = []; for (const p of o.fine) { if (!inside(p[3])) continue; const w = wayAt(o, p); if (seg.at(-1)?.way !== w) seg.push({way: w, s: p[3]}); }
    const mine = new Set(o.map.xy.map(p => p[2])), theirs = new Set(other.map.xy.map(p => p[2])), used = new Set(runs.filter(r => o.head ? r[1] > o.join : r[0] < o.join).map(r => r[2])); for (const u of o.bend.v.parallel) for (const p of u) if (theirs.has(T[p[4]].way)) used.add(p[4]);
    const like = T.find(t => t.way === '647135864'), free = T.map((t, i) => i).filter(i => !used.has(i) && !mine.has(T[i].way) && !theirs.has(T[i].way));
    const type = way => { let i = T.findIndex(t => t.way === way); const t = {...like, way}; if (i < 0) { i = free.length ? free.shift() : T.length; T[i] = t; } else if (!T[i].power) T[i] = t; return i; };
    const add = seg.map((g, i) => [g.s, i + 1 < seg.length ? seg[i + 1].s : null, type(g.way), 0]), body = o.body.v;
    if (o.head) { const next = runs.filter(r => r[1] > o.join).map(r => r.slice()); add[0][0] = o.from; next[0][0] = add.at(-1)[0]; if (next[0][2] !== add.at(-1)[2]) throw Error(o.id + ' 接頭兩邊不是同一股'); body.runs = [...add.slice(0, -1), ...next]; }
    else { const prev = runs.filter(r => r[0] < o.join).map(r => r.slice()); if (prev.at(-1)[2] !== add[0][2]) throw Error(o.id + ' 接頭兩邊不是同一股'); prev.at(-1)[1] = add[0][1]; body.runs = [...prev, ...add.slice(1)]; body.runs.at(-1)[1] = o.to; }
    body.runs = body.runs.map(r => [round(r[0], 100), round(r[1], 100), r[2], 0]).filter((r, i, L) => !(i && L[i - 1][2] === r[2])).map((r, i, L) => [r[0], i + 1 < L.length ? L[i + 1][0] : r[1], r[2], r[3]]);
    // 對向正線：接頭以南留著原本的，以北照對方的新中心線放在自己的橫斷面上
    const edge = o.head ? foot(o.fine, other.now(other.join, 0)).s : o.join;
    const mainNo = o.head ? 0 : 1, rows = [o.bend.v.parallel, body.parallel], fresh = [];
    for (const p of other.fine.filter((p, i, L) => i % 5 === 0 || i === L.length - 1)) { const f = foot(o.fine, p); if (o.head ? f.s < edge : f.s > edge) fresh.push([round(p[0], 1e3), round(p[1], 1e3), round(f.h, 1e3), round(f.s, 100), type(wayAt(other, p))]); }
    fresh.sort((p, q) => p[3] - q[3]); const line = fresh.filter((p, i) => !i || p[3] > fresh[i - 1][3] + 1);
    // 車頭停在北屯總站時已經超過線端，本線往外照直線畫，鄰股也照同樣的間距接出去，不然橋面會少一股
    const tip = o.head ? o.from : o.to, dir = o.head ? -1 : 1, e = o.head ? line[0] : line.at(-1), c = o.now(e[3], 0), out = []; for (let u = GRID; u <= OUT; u += GRID) { const q = o.now(tip + dir * u, 0); out.push([round(q[0] + e[0] - c[0], 1e3), round(q[1] + e[1] - c[1], 1e3), round(q[2], 1e3), round(tip + dir * u, 100), e[4]]); }
    if (o.head) line.unshift(...out.reverse()); else line.push(...out);
    for (const list of rows) { const u = list[mainNo], keep = u.filter(p => o.head ? p[3] > line.at(-1)[3] + 1 : p[3] < line[0][3] - 1); list[mainNo] = o.head ? [...line.map(p => p.slice()), ...keep] : [...keep, ...line.map(p => p.slice())]; if (list.length !== 3) throw Error(`${o.id} 鄰股有 ${list.length} 條，應該是 3 條，先看過再改`); list.length = 2; }
    const D = o.bend.v; D.p = o.p2; if (D.c) D.c = o.c2; D.ends = o.ends2; D.parallelSource = body.parallel.map(u => u.length); D.source = {n: o.line2.length, sum: round(o.line2.reduce((t, v) => t + v[0] + v[1] + v[2] + v[3], 0), 100)};
    (D.notes ??= []).push({kind: 'two-tracks', groups: [o.head ? [o.from, o.join] : [o.join, o.to]]}); o.line.v = o.line2; index.v[o.id] = {n: D.source.n, sum: D.source.sum, points: (D.c || D.p).length};
    // 量給人看的
    let sharp = 0, at = 0; const region = o.fine.filter(p => inside(p[3])); for (let i = 5; i + 5 < region.length; i++) { const a = region[i - 5], b = region[i], c = region[i + 5], x = [b[0] - a[0], b[1] - a[1]], y = [c[0] - b[0], c[1] - b[1]], r = Math.abs(Math.atan2(x[0] * y[1] - x[1] * y[0], x[0] * y[0] + x[1] * y[1])) / dist(a, b); if (r > sharp) { sharp = r; at = b[3]; } }
    const gaps = region.map(p => [p[3], foot(other.fine, p).d]).sort((p, q) => p[1] - q[1]), tell = q => gaps[Math.floor((gaps.length - 1) * q)][1].toFixed(2);
    console.log(`${o.id}：${o.from}～${o.to}，力道 ${o.force.toFixed(1)}，離地圖最多 ${o.off.toFixed(2)} 公尺，最小半徑 ${(1 / sharp).toFixed(0)}（${at.toFixed(0)}）`); console.log('  站點', o.moved.join('、')); console.log(`  兩股相距 最小 ${tell(0)}、中位 ${tell(.5)}、九成 ${tell(.9)}、最大 ${tell(1)}（里程 ${gaps.at(-1)[0].toFixed(0)}）；超過 8 公尺 ${gaps.filter(g => g[1] > 8).length * 2} 公尺`); console.log('  股道', body.runs.map(r => `${r[0]}~${r[1]}:${T[r[2]].way}`).join(' ')); console.log('  鄰股', D.parallel.map(u => `${u[0][3]}~${u.at(-1)[3]}（${u.length} 點）`).join('、'));
  });
  if (!DRY) { for (const o of all) { save(o.line); save(o.body); save(o.bend); } save(index); save(catalog); }
}
// 四、月台側別。回程原本借去程的軌，四維國小、松竹的月台因此放在左邊；舊社、北屯總站側別待考，預設也在左邊
const {changed} = repack(ROOT, [['ride/all/packs', /^tmrt-/]], src => {
  const at = src.indexOf('"tmrt-TG-b":[{code:"G17"'); if (at < 0 || src.indexOf('"tmrt-TG-b":[{code:"G17"', at + 1) > 0) throw Error('回程的車站設定找不到，或不只一份');
  for (const code of SIDES.fixed) { const i = src.indexOf(`{code:"${code}",`, at), j = src.indexOf('side:', i), m = src.slice(j).match(/^side:(-?1),/); if (i < 0 || j - i > 200 || !m) throw Error(code + ' 的月台側別找不到'); src = src.slice(0, j) + 'side:1,' + src.slice(j + m[0].length); }
  if (src.includes(`"${SIDES.open[0]}",`)) return src;
  const list = '=["tmrt-TG-a/G0","tmrt-TG-a/G3",'; if (src.split(list).length !== 2) throw Error('放右邊的月台名單找不到，先跑 add_ride_lost_tracks.mjs');
  return src.replace(list, list + SIDES.open.map(v => `"${v}",`).join(''));
}, !CHECK && !DRY);
if (CHECK) left += changed;
console.log(changed ? `月台改右邊：${CHECK || DRY ? '還沒改' : '已改'} ${changed} 包` : '月台已經在右邊'); if (CHECK && left) process.exitCode = 1;
