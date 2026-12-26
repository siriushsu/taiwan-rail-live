#!/usr/bin/env node
// 列車視角（車窗 3D）的高鐵對向股道補接：兩個方向的高架高度各自由地形推算，相差超過 4.5 m 的路段當初沒有收進鄰股，
// 對向的橋與鋼軌會整段消失幾百公尺到將近兩公里。缺口兩端在路網上是同一股（同一條 way，或首尾相接的幾條）就照路網的座標補起來，
// 高度取「離本線多高」在兩端之間平順過渡。直接加在前一條的尾巴，條數和序號不變。
// 台鐵則是雙線、三線隧道裡的另一條正線當初沒有收進鄰股（露天那一段由 yards-map.js 補畫），進洞後對向軌整條不見，見下方 BORES。
// 改寫 ride/all、ride/tra 的 runtime/physical/<線路>.js 與 modules/curves/data/js/<線路>.js 兩份的 parallel（點數要一致）。補過的不會再補。
// 台鐵有補的話要重跑 build_ride_map_yards.mjs（站外補畫的股道會讓開）。
//
//   node scripts/fill_ride_parallels.mjs          補接
//   node scripts/fill_ride_parallels.mjs --list   只列出缺口，不寫檔（有的話離開碼 1）
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {tm2, find} from './lib/ride-map-yards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), LINES = ['thsr-main-a', 'thsr-main-b'];
const GAP = 25;       // 比這短的由主程式直接接（curve90.js 的 stitch）
const FAR = 2500;     // 比這長的不是缺口
const SIDE = 12.2;    // 鄰股離本線最遠多少，跟原本收錄的範圍一樣
const net = JSON.parse(fs.readFileSync(ROOT + '/rail-3d/physical/network.json', 'utf8')), ways = new Map(), ends = new Map(), tra = new Map();
for (const w of net.ways) if (w.system === 'tra_sched') tra.set(String(w.id), w); else if (w.system === 'thsr_sched') {
  const id = String(w.id), xy = w.coordinates.map(c => tm2(...c)); ways.set(id, {id, xy, tags: w.tags || {}});
  for (const p of [xy[0], xy.at(-1)]) { const k = p.map(v => v.toFixed(1)).join(); ends.set(k, [...ends.get(k) || [], id]); }
}
const next = id => { const {xy} = ways.get(id); return [xy[0], xy.at(-1)].flatMap(p => ends.get(p.map(v => v.toFixed(1)).join())).filter(v => v !== id); };
// 從 a 走到 b 經過哪些 way（最多 8 條）
function chain(a, b) {
  if (!ways.has(a) || !ways.has(b)) return null;
  const from = new Map([[a, null]]), list = [a];
  for (const id of list) { if (id === b) { const out = []; for (let v = b; v; v = from.get(v)) out.unshift(v); return out.length <= 8 ? out : null; } for (const v of next(id)) if (!from.has(v)) from.set(v, id), list.push(v); }
  return null;
}
const read = (file, mark) => { const text = fs.readFileSync(file, 'utf8'), a = text.indexOf(mark) + mark.length, b = text.lastIndexOf('}') + 1; return {file, head: text.slice(0, a), tail: text.slice(b), v: JSON.parse(text.slice(a, b))}; };
const write = f => fs.writeFileSync(f.file, f.head + JSON.stringify(f.v) + f.tail);
const at = (p, s) => { const a = Math.min(p.length - 2, find(p, s, 3)), u = p[a], v = p[a + 1], k = (s - u[3]) / (v[3] - u[3] || 1); return u.slice(0, 3).map((x, i) => x + (v[i] - x) * k); };
const round = (v, k) => Math.round(v * k) / k;
// 平面上的點投影到本線：里程與橫距
function project(own, s0, s1, [x, y]) {
  let best = null;
  for (let i = Math.max(0, find(own, s0 - 60, 3)); i + 1 < own.length && own[i][3] < s1 + 60; i++) {
    const p = own[i], q = own[i + 1], X = q[0] - p[0], Y = q[1] - p[1], n = X * X + Y * Y; if (!n) continue;
    const t = Math.max(0, Math.min(1, ((x - p[0]) * X + (y - p[1]) * Y) / n)), d = Math.hypot(x - p[0] - X * t, y - p[1] - Y * t);
    if (!best || d < best.d) best = {d, s: p[3] + (q[3] - p[3]) * t};
  }
  return best;
}

const list = process.argv.includes('--list'); let left = 0;
for (const id of LINES) {
  const dir = ROOT + '/ride/all/runtime/', body = read(`${dir}physical/${id}.js`, 'window.railPhysical='), bend = read(`${dir}modules/curves/data/js/${id}.js`, `["${id}"]=`);
  const {types, runs} = body.v, own = bend.v.c || bend.v.p, paths = bend.v.parallel, order = paths.map((p, i) => i).filter(i => paths[i].length > 1).sort((a, b) => paths[a][0][3] - paths[b][0][3]);
  let e = order[0], n = 0;
  for (const j of order.slice(1)) {
    const a = paths[e].at(-1), b = paths[j][0], gap = b[3] - a[3], i = e; if (paths[j].at(-1)[3] > a[3]) e = j;
    if (gap <= GAP || gap > FAR) continue;
    // 本線整段都在隧道裡的看不到對向，不補
    if (!runs.some(r => types[r[2]].kind !== 2 && Math.min(r[1], b[3]) - Math.max(r[0], a[3]) > 1)) continue;
    const last = paths[i].at(-2)[4], way = chain(String(types[last].way), String(types[b[4]].way)), where = `${id} 股${i}→${j} ${a[3].toFixed(0)}~${b[3].toFixed(0)}（${gap.toFixed(0)} m）`;
    if (!way) { console.log(where, '路網上接不起來，不補'); continue; }
    const add = [], lift = s => (a[2] - at(own, a[3])[2]) * (b[3] - s) / gap + (b[2] - at(own, b[3])[2]) * (s - a[3]) / gap;
    for (const w of way) {
      const {xy, tags} = ways.get(w), row = [];
      for (let q = 0; q + 1 < xy.length; q++) { const L = Math.hypot(xy[q + 1][0] - xy[q][0], xy[q + 1][1] - xy[q][1]), m = Math.max(1, Math.ceil(L / 25)); for (let f = q ? 1 : 0; f <= m; f++) { const P = xy[q].map((v, c) => v + (xy[q + 1][c] - v) * f / m), o = project(own, a[3], b[3], P); if (o) row.push([...P, o.s, o.d]); } }
      if (row.at(-1)[2] < row[0][2]) row.reverse();
      let k = types.findIndex(t => String(t.way) === w);
      if (k < 0) {
        // 路網沒標橋也沒標隧道的，照旁邊的本線算
        const mid = row[row.length >> 1][2], beside = types[(runs.findLast(r => r[0] <= mid) || runs[0])[2]].kind;
        types.push({...types[last], way: w, kind: tags.tunnel ? 2 : tags.bridge ? 1 : beside, layer: tags.layer == null ? null : Number(tags.layer)}); k = types.length - 1;
      }
      for (const [x, y, s, d] of row) if (s > a[3] + 1 && s < b[3] - .5 && s > (add.at(-1) ?? a)[3] + .5) { if (d > SIDE) throw Error(where + ` 離本線 ${d.toFixed(1)} m`); add.push([round(x, 1000), round(y, 1000), round(at(own, s)[2] + lift(s), 1000), round(s, 100), k]); } else if (add.length && Math.abs(s - add.at(-1)[3]) <= .5) add.at(-1)[4] = k;
    }
    let jump = 0; [a, ...add, b].reduce((p, q) => { jump = Math.max(jump, Math.abs(Math.hypot(q[0] - p[0], q[1] - p[1]) - (q[3] - p[3]))); return q; });
    if (jump > 1.5) throw Error(where + ` 補出來的點跟里程對不上 ${jump.toFixed(2)} m`);
    console.log(where, `way ${way.join('→')}，補 ${add.length} 點`); left++; n++;
    const end = [b[0], b[1], b[2], round(b[3] - .01, 100), b[4]], tail = [...a.slice(0, 4), add[0]?.[4] ?? last];
    for (const f of [body, bend]) { const p = f.v.parallel[i]; p.pop(); p.push(tail, ...add, end); }
    bend.v.parallelSource[i] = body.v.parallel[i].length;
  }
  if (n && !list) { write(body); write(bend); }
}

// ---- 台鐵：同一座隧道裡的另一條正線 ----
// [洞外的 way, 隧道裡的 way…, 洞外的 way]，順序不拘方向；兩頭的 way 讓補的那一段多畫到洞口外，寫 '' 就停在隧道裡的 way 的盡頭（那裡已經有股道）。
// 只列現在雙線（三線）營運、兩股同在一座洞的：臺東線 臺東～山里、瑞穗～三民、萬榮～鳳林，南迴線 中央號誌站～古莊，
// 宜蘭線 三貂嶺～牡丹，縱貫線 七堵～百福～五堵、汐科～南港。兩股各走一座單線洞的（永樂～東澳～南澳、和仁～崇德）看不到對向，不補。
const BORES = {
  'tra-taitung-a tra-taitung-b': [['133059611', '700495282', '700495281'], ['801832772', '801832777', '801832773']],
  'tra-taitung-a': [['1021846213', '1175170145', '1021846211', '1021846212']], 'tra-taitung-b': [['840665185', '840665184', '132937561', '132937588']],
  'tra-south-link-a tra-south-link-b': [['1517438107', '575059356', '575059358'], ['575059357', '575059359', '575070550'], ['871814576', '575070551', '667349526'], ['667349524', '575070553', '575070554'], ['575070554', '575070555', '575070556'], ['575070556', '575070557', '846680891']],
  'tra-yilan-a': [['1181895949', '1181895950', '193939707', '107276819']], 'tra-yilan-b': [['107276819', '107276824', '107276827', '1181895948']],
  'tra-west-north-a': [['194095458', '194095460', '194095471'], ['194083783', '194083787', '395582869'], ['194089105', '194118032', '365993922', ''], ['', '194118029', '']], 'tra-west-north-b': [['194118010', '194118020', '']]
};
const OUT = 24;               // 洞口外多畫這一段，跟露天的股道接上
const [LOW, HIGH] = [3.4, 8.4];   // 兩股的間距照地圖，忽寬忽窄的先磨平再收進這個範圍。超過 5.85 m 的要在 ride/tra/view.js 的 ranges 登記，洞才會跟著開寬
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const frame = (own, s) => { const f = at(own, s + 5), b = at(own, s - 5), r = Math.hypot(f[0] - b[0], f[1] - b[1]), [E, N, h] = at(own, s); return {E, N, h, cs: (f[1] - b[1]) / r, sn: (b[0] - f[0]) / r}; };
// 折線在 5 cm 內可以省略的點拿掉
function thin(p, keep) { const out = [p[0]]; for (let i = 0; i < p.length - 1;) { let j = Math.min(p.length - 1, i + 12); for (; j > i + 1; j--) { const a = p[i], b = p[j]; if (p.slice(i + 1, j).every(v => { const k = (v[3] - a[3]) / (b[3] - a[3]); return !keep(v) && Math.hypot(a[0] + (b[0] - a[0]) * k - v[0], a[1] + (b[1] - a[1]) * k - v[1]) < .02 && Math.abs(a[2] + (b[2] - a[2]) * k - v[2]) < .02; })) break; } out.push(p[j]); i = j; } return out; }
for (const [ids, chains] of Object.entries(BORES)) for (const id of ids.split(' ')) {
  const dir = ROOT + '/ride/tra/runtime/', body = read(`${dir}physical/${id}.js`, 'window.railPhysical='), bend = read(`${dir}modules/curves/data/js/${id}.js`, `["${id}"]=`);
  const {types, runs} = body.v, own = bend.v.c || bend.v.p, run = s => runs.findLast(r => r[0] <= s) || runs[0], kind = s => types[run(s)[2]].kind; let n = 0;
  for (const chain of chains) {
    const inner = chain.slice(1, -1); if (types.some(t => t.bore && inner.includes(t.way))) continue;
    // 每條 way 每 2 m 取一點投影到本線：[里程, 橫距, way]
    const shots = chain.filter(Boolean).flatMap(w => { const xy = tra.get(w).coordinates.map(c => tm2(...c)), out = []; for (let i = 0; i + 1 < xy.length; i++) { const [p, q] = [xy[i], xy[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.ceil(L / 2)); for (let k = 0; k <= m; k++) out.push([p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m, w]); } return out; });
    const line = shots.map(([x, y, w]) => { const o = project(own, 0, own.at(-1)[3], [x, y]); if (!o || o.d > 60) return null; const c = frame(own, o.s); return [o.s, (x - c.E) * c.cs + (y - c.N) * c.sn, w]; }).filter(Boolean).sort((p, q) => p[0] - q[0]);
    const mid = line.filter(v => inner.includes(v[2])); if (!mid.length) throw Error(id + ' 找不到 ' + inner);
    // 範圍：隧道裡的 way 走到的地方，兩頭多畫一點；碰到已經有的同一股就接上去
    let s0 = Math.max(line[0][0], mid[0][0] - OUT), s1 = Math.min(line.at(-1)[0], mid.at(-1)[0] + OUT), from = null, to = null;
    const raw = s => { let a = 0, b = line.length - 1; while (a + 1 < b) { const m = a + b >> 1; if (line[m][0] <= s) a = m; else b = m; } const [p, q] = [line[a], line[b]]; return p[1] + (q[1] - p[1]) * Math.max(0, Math.min(1, (s - p[0]) / (q[0] - p[0] || 1))); };
    const side = Math.sign(raw((s0 + s1) / 2)), lat = v => { const c = frame(own, v[3]); return (v[0] - c.E) * c.cs + (v[1] - c.N) * c.sn; }, mates = new Set(chain);
    bend.v.parallel.forEach((p, i) => {
      if (p.length < 2) return; const a = p[0], b = p.at(-1), near = v => Math.abs(lat(v)) < 7 && lat(v) * side > 0 && (mates.has(String(types[v[4]].way)) || mates.has('') && Math.abs(lat(v) - raw(v[3])) < 1.2);
      if (b[3] > s0 - 5 && b[3] < s1 - 50 && a[3] < s0 + 2 && near(b)) from = i, s0 = b[3];
      if (a[3] < s1 + 5 && a[3] > s0 + 50 && b[3] > s1 - 60 && near(a)) to = i, s1 = a[3] - .01;
    });
    const d0 = from == null ? raw(s0) : lat(bend.v.parallel[from].at(-1)), d1 = to == null ? raw(s1) : lat(bend.v.parallel[to][0]), h0 = from == null ? 0 : bend.v.parallel[from].at(-1)[2] - at(own, s0)[2], h1 = to == null ? 0 : bend.v.parallel[to][0][2] - at(own, s1)[2];
    // 兩頭接上的股道跟地圖差多少（本線整段移過位的地方），中間照比例帶過去
    const fix = s => ((d0 - raw(s0)) * (s1 - s) + (d1 - raw(s1)) * (s - s0)) / (s1 - s0), wide = [], N = Math.ceil((s1 - s0) / 5);
    for (let k = 0; k <= N; k++) { const s = s0 + (s1 - s0) * k / N; wide.push(raw(s) + fix(s)); }
    const calm = wide.map((_, k) => { let t = 0, c = 0; for (let j = Math.max(0, k - 16); j <= Math.min(N, k + 16); j++) t += wide[j], c++; return side * Math.max(LOW, Math.min(HIGH, side * t / c)); });
    const S = new Set(); for (let k = 0; k <= Math.ceil((s1 - s0) / 5); k++) S.add(s0 + (s1 - s0) * k / N); const edges = runs.map(r => r[0]).filter(s => s > s0 + .5 && s < s1 - 5); edges.forEach(s => S.add(s));
    const rows = [...S].sort((p, q) => p - q), slot = new Map(), type = s => {
      const o = types[run(s)[2]], w = (o.kind === 2 ? mid : line).reduce((p, q) => Math.abs(q[0] - s) < Math.abs(p[0] - s) ? q : p)[2], key = [w, o.kind, o.layer].join();
      // 兩股貼在一起，結構照本線；地圖把露天的引道標成地下、或只標其中一股的，才不會一股在洞裡一股在外面
      if (!slot.has(key)) { slot.set(key, types.length); const tag = tra.get(w).tags; types.push({way: w, gauge: 1067, power: tag.electrified || null, voltage: Number(tag.voltage) || null, kind: o.kind, layer: o.layer, service: null, usage: tag.usage || null, frequency: null, ...o.kind === 2 ? {bore: 1} : {}}); } return slot.get(key);
    };
    const span = d => Math.min((s1 - s0) / 2, Math.max(60, Math.abs(d) * 75)), g0 = span(d0 - calm[0]), g1 = span(d1 - calm[N]);
    const pts = rows.map((s, i) => {
      const f = (s - s0) / (s1 - s0) * N, k = Math.min(N - 1, Math.floor(f)), t = calm[k] + (calm[k + 1] - calm[k]) * (f - k), u = 1 - ease((s - s0) / g0), v = 1 - ease((s1 - s) / g1), d = t + (d0 - t) * u + (d1 - t) * v, c = frame(own, s);
      return [round(c.E + c.cs * d, 1000), round(c.N + c.sn * d, 1000), round(c.h + h0 * (1 - ease((s - s0) / 120)) + h1 * (1 - ease((s1 - s) / 120)), 1000), round(s, 100), type(Math.min(s1 - 5, s + .05))];
    });
    const path = thin(pts, v => edges.some(s => Math.abs(s - v[3]) < .02)), gaps = pts.map(v => Math.abs(lat(v)));
    console.log(id, inner.join('→'), `${s0.toFixed(0)}~${s1.toFixed(0)}（${(s1 - s0).toFixed(0)} m）`, from != null ? '接在股' + from + '後面' : to == null ? '新的一條' : '接在股' + to + '前面', from != null && to != null ? '到股' + to : '', `橫距 ${d0.toFixed(2)}→${d1.toFixed(2)}，${Math.min(...gaps).toFixed(2)}～${Math.max(...gaps).toFixed(2)}，${path.length} 點`); left++; n++;
    for (const f of [body, bend]) { const P = f.v.parallel; if (from != null) { P[from].at(-1)[4] = path[0][4]; P[from].push(...path.slice(1).map(v => [...v])); } else if (to != null) P[to].unshift(...path.slice(0, -1).map(v => [...v])); else P.push(path.map(v => [...v])); }
    const i = from ?? to ?? bend.v.parallel.length - 1; bend.v.parallelSource[i] = body.v.parallel[i].length;
  }
  if (n && !list) { write(body); write(bend); }
}

// ---- 北捷淡水信義線 奇岩～北投～復興崗：兩個方向上下交叉兩次 ----
// 從頭上跨過去（或從底下穿過去）的那一段高差超過 4.5 m，當初沒有收進鄰股，對向的高架憑空斷掉、憑空開始。
// 照對向自己的本線補起來，全部加在兩次交叉之間的那一條（北投站那一條）的兩頭。型別標 fly：packs/mrt-R.js 對 fly 的股道不看高差、
// 不拉到跟本線同高，橋墩跨在下面那一股的兩旁；meet139.js 的對向來車跟著它換邊。
// 本線的點隔 25 m 左右，中間照車包的做法走三次曲線；補的股道是直線相接的，先切成 5 m 一段
const smooth = p => { const m = (i, c) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; return (b[c] - a[c]) / (b[3] - a[3] || 1); }; return p.slice(1).flatMap((q, i) => { const o = p[i], L = q[3] - o[3], n = Math.max(1, Math.ceil(L / 5)); return Array.from({length: n}, (_, k) => { const t = k / n, u = t * t, w = u * t; return [0, 1, 2].map(c => o[c] * (2 * w - 3 * u + 1) + m(i, c) * L * (w - 2 * u + t) + q[c] * (3 * u - 2 * w) + m(i + 1, c) * L * (w - u)).concat(o[3] + L * t, o[4]); }); }).concat([p.at(-1)]); };
const CROSS = {'mrt-R-a': ['mrt-R-b', 5, 6, 7], 'mrt-R-b': ['mrt-R-a', 3, 4, 5]};
for (const [id, [other, before, mid, after]] of Object.entries(CROSS)) {
  const dir = ROOT + '/ride/runtime/', file = v => [`${dir}physical/${v}.js`, 'window.railPhysical = '], body = read(...file(id)), bend = read(`${dir}modules/curves/data/js/${id}.js`, `["${id}"]=`), {types} = body.v;
  if (types.some(t => t.fly)) continue;
  const own = bend.v.c || bend.v.p, far = read(`${dir}modules/curves/data/js/${other}.js`, `["${other}"]=`).v, line = smooth(far.c || far.p), theirs = read(...file(other)).v, P = bend.v.parallel;
  const slot = new Map(), type = t => { const k = [t.way, t.kind, t.layer].join(); if (!slot.has(k)) slot.set(k, types.length), types.push({...t, fly: 1}); return slot.get(k); };
  const high = v => v[2] - at(own, v[3])[2], wide = v => { const c = at(own, v[3]); return Math.hypot(v[0] - c[0], v[1] - c[1]); };
  for (const [i, j] of [[before, mid], [mid, after]]) {
    const a = P[i].at(-1), b = P[j][0];
    // 對向本線在這兩點之間的每一個點，換成本線的里程
    const row = line.map(v => { const o = v[0] > Math.min(a[0], b[0]) - 200 && v[0] < Math.max(a[0], b[0]) + 200 && Math.abs(v[1] - (a[1] + b[1]) / 2) < 600 ? project(own, a[3], b[3], v) : null; return o && {v, s: o.s, t: theirs.types[(theirs.runs.findLast(r => r[0] <= v[3]) || theirs.runs[0])[2]]}; }).filter(o => o && o.s > a[3] + 1 && o.s < b[3] - 1).sort((p, q) => p.s - q.s);
    // 兩頭接上已有的那兩條，差幾公分的在中間照比例帶過去
    const off = v => { const o = project(line, line[0][3], line.at(-1)[3], v), c = at(line, o.s); return [0, 1, 2].map(k => v[k] - c[k]); }, [p, q] = [off(a), off(b)];
    if (Math.hypot(...p) > .6 || Math.hypot(...q) > .6) throw Error(`${id} 股${i}→${j} 接不上對向本線 ${p.map(v => v.toFixed(2))} ${q.map(v => v.toFixed(2))}`);
    const add = row.map(({v, s, t}) => { const k = (s - a[3]) / (b[3] - a[3]); return [...[0, 1, 2].map(c => round(v[c] + p[c] * (1 - k) + q[c] * k, 1000)), round(s, 100), type(t)]; });
    console.log(id, `股${i}→${j} ${a[3].toFixed(0)}~${b[3].toFixed(0)}（${(b[3] - a[3]).toFixed(0)} m）`, `補 ${add.length} 點，高差 ${Math.min(...add.map(high)).toFixed(2)}～${Math.max(...add.map(high)).toFixed(2)}`); left++;
    // 兩頭還在爬升的地方也不能拉到跟本線同高：離本線 14 m 內、差 0.3 m 以上的一路標過去，高度也改照對向本線（原本的在坡腳有折角）
    const real = v => at(line, project(line, line[0][3], line.at(-1)[3], v).s)[2], mark = (n, path, step) => {
      let k = step > 0 ? 0 : path.length - 1, s = path[k][3]; const from = s; for (; path[k] && wide(path[k]) < 14 && (Math.abs(high(path[k])) > .3 || Math.abs(path[k][2] - real(path[k])) > .05); k += step) s = path[k][3];
      for (const f of [body, bend]) for (const v of f.v.parallel[n]) if (v[3] >= Math.min(s, from) - .01 && v[3] <= Math.max(s, from) + .01 && !types[v[4]].fly) v[2] = round(real(v), 1000), v[4] = type(types[v[4]]);
    };
    mark(i, P[i], -1); mark(j, P[j], 1);
    for (const f of [body, bend]) { const Q = f.v.parallel; if (j === mid) Q[mid].unshift([...a.slice(0, 4), add[0][4]], ...add.map(v => [...v])); else Q[mid].at(-1)[4] = add[0][4], Q[mid].push(...add.map(v => [...v]), [b[0], b[1], b[2], round(b[3] - .01, 100), add.at(-1)[4]]); }
    bend.v.parallelSource[mid] = body.v.parallel[mid].length;
  }
  if (!list) { write(body); write(bend); }
}
if (list && left) process.exitCode = 1;
