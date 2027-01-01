#!/usr/bin/env node
// 車窗線路檔跟多數班次走的不是同一股的路段，整段換成實際走的那一股。寫成 ride/tra/runtime/trip/main-tracks.mjs，由 joint.mjs 套上去。
// 汐止到七堵是三線：西正線只給不停的車走，五堵、百福的停靠車走中正線才靠得到月台，往南的停靠車走東正線。
//
//   node scripts/build_ride_main_tracks.mjs            重產
//   node scripts/build_ride_main_tracks.mjs --list     只列出每一段的長度、最急的彎與離兩旁股道多遠
//
// CHAIN 的每一列是實際走的股道，依行進方向排，頭尾兩條是線路檔本來就在走的。docks 是換過去之後的月台 [哪一側, 離股道, 寬]。
// calls 這幾站都不停的車不換，start 從這一站開出的車不換。改了之後要重跑的見 joint.mjs 的 mainline()。
// 走法：股道的點是一點一點手畫的，照長度取樣後磨平（渡線附近磨得少，其餘磨得多），圓弧的半徑不變。高度跟著旁邊最近的那條線。
// 里程：離線路檔近的地方就是投影；兩條分開走的地方按長度均分，兩端的里程不變，站點、速限與號誌都不用搬。
// 股道資料 © OpenStreetMap contributors（ODbL），經 rail-3d/physical/network.json。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCab, loadNetwork, project, section, smooth, typeAt} from './lib/ride-map-yards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = ROOT + '/ride/tra/runtime/trip/main-tracks.mjs', list = process.argv.includes('--list');
const CHAIN = {
  'tra-west-north-a': [
    // 七堵到百福走中正線，百福 1 公里外才由渡線回來 → 一路東正線
    {at: ['七堵', 900], beside: 'tra-west-north-b', ways: [194095474, 194095458, 194095460, 194095471]},
  ],
  'tra-west-north-b': [
    // 停在待避與始發用的 2B → 正線 2A。從樹林開出的車照舊
    {at: ['樹林', 0], beside: 'tra-west-north-a', start: '樹林', docks: {樹林: [-1, 1.78, 7.9]}, ways: [207285461, 1322881960, 1322881961, 746106070]},
    // 汐止南側渡線進中正線，百福過後 2.1 公里由渡線回西正線。五堵、百福都不停的車照線路檔走西正線
    {at: ['百福', 0], beside: 'tra-west-north-a', calls: ['五堵', '百福'], docks: {五堵: [1, 1.78, 7.3], 百福: [1, 1.78, 4.6]}, ways: [194089096, 395582836, 395582821, 194089095, 395582869, 194083787, 194083783, 194095473, 194095461, 194095464, 194095470, 395582833, 395582863]},
  ],
  'tra-yilan-a': [
    // 停在北迴線那側的第一月台 → 第二月台，出站後才併進往新馬的正線
    {at: ['蘇澳新', 0], beside: 'tra-yilan-b', docks: {蘇澳新: [1, 1.78, 6.2]}, ways: [830088707, 1543953782, 1033384958, 197196116]},
  ],
  'tra-west-south-a': [
    // 停在待避的側線 → 南下正線，月台跟北上正線合用
    {at: ['新營', 0], beside: 'tra-west-south-b', docks: {新營: [1, 1.78, 7.7]}, ways: [100978354]},
  ],
};
const STEP = 2, KNOT = 10;          // 取樣與輸出的間隔
const SOFT = [14, 40];              // 渡線附近與其餘路段磨平的寬度
const SPLIT = 16;                   // 離線路檔超過這麼遠，里程改按長度均分
const OWN = 120;                    // 岔出去之前、接回來之後各留多長
const STEEP = .02;                  // 坡度上限

const cab = loadCab(ROOT), net = await loadNetwork(ROOT), dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), mix = (a, b, u) => a + (b - a) * u;
function blur(list, sigma) {
  return list.map((_, i) => { const c = typeof sigma === 'number' ? sigma : sigma[i], h = Math.ceil(3 * c / STEP); let x = 0, w = 0; for (let m = -h; m <= h; m++) { const k = Math.exp(-((m * STEP) ** 2) / (2 * c * c)); x += list[Math.max(0, Math.min(list.length - 1, i + m))] * k; w += k; } return x / w; });
}
const round = (list, sigma) => { const g = blur(list, sigma), h = blur(g, sigma); return g.map((v, i) => 2 * v - h[i]); };   // 磨兩次相減，彎道不會往內縮
// 依序接成一條折線，每 STEP 公尺一點，記著是哪一條股道
function chain(ways) {
  const all = ways.map(w => net.ways.get(String(w)) ?? (() => { throw Error('路網沒有股道 ' + w); })()), out = [];
  all.forEach((w, i) => {
    let xy = w.xy; const last = out.at(-1), next = all[i + 1]?.xy, near = (p, line) => Math.min(...line.map(q => dist(p, q)));
    if (last ? dist(xy[0], last.p) > dist(xy.at(-1), last.p) : next && near(xy[0], next) < near(xy.at(-1), next)) xy = [...xy].reverse();
    if (last && dist(xy[0], last.p) > .5) throw Error(`股道 ${ways[i - 1]} 與 ${w.id} 不相接`);
    for (const p of xy) if (!out.length || dist(p, out.at(-1).p) > .05) out.push({p, w});
  });
  const rows = []; let d = 0, next = 0;
  for (let i = 1; i < out.length; i++) { const a = out[i - 1].p, b = out[i].p, l = dist(a, b); for (; next <= d + l; next += STEP) rows.push({p: [0, 1].map(k => mix(a[k], b[k], (next - d) / l)), w: out[i].w}); d += l; }
  return rows;
}

function build(id, {at: [near, past], beside, ways}) {
  const L = cab.line(id), O = cab.line(beside), all = chain(ways), from = L => project(L, ...all[0].p, L.stations.find(s => s.name === near).s, 9000).s;
  const walk = (L, list, a, keep) => list.forEach(r => { const u = project(L, ...r.p, a, 1500); a = u.s; keep(r, u); });
  walk(L, all, from(L), (r, u) => { r.s = u.s; r.x = u.x; });
  // 中間不一樣的那一段：從頭一條最後貼著線路檔的地方，到尾一條開始貼著的地方；前後接線路檔自己磨平過的位置
  if (all[0].s > all.at(-1).s) all.reverse();
  const home = L.stations.find(s => s.name === near).s + past, here = all.findIndex(r => r.s >= home), along = (r, w) => r.w.id === String(w) && Math.abs(r.x) < 1.3;
  const i0 = all.findLastIndex((r, i) => i < here && along(r, ways[0])) + 1, i1 = all.findIndex((r, i) => i > here && along(r, ways.at(-1))) - 1;
  const lead = (s, dir) => Array.from({length: OWN / STEP}, (_, k) => { const at = s + dir * (k + 1) * STEP, c = section(L, at); return {p: [c.E, c.N], w: net.ways.get(String(typeAt(L, at).way))}; });
  const rows = [...lead(all[i0].s, -1).reverse(), ...all.slice(i0, i1 + 1), ...lead(all[i1].s, 1)], n = rows.length;
  const wide = rows.map((_, i) => mix(...SOFT, smooth((Math.min(i, n - 1 - i) * STEP - OWN - 120) / 250))), [E, N] = [0, 1].map(k => round(rows.map(r => r.p[k]), wide));
  rows.forEach((r, i) => { r.p = [E[i], N[i]]; });
  walk(L, rows, all[i0].s - OWN, (r, u) => { r.s = u.s; r.x = u.x; r.own = section(L, u.s).h; });
  walk(O, rows, project(O, ...rows[0].p, O.stations.find(s => s.name === near).s, 9000).s, (r, u) => { r.other = section(O, u.s).h; });
  // 里程：分開走的那幾段（前後多留一點，讓兩邊的換算率接得起來）按長度均分
  const apart = []; for (let i = 0; i < n; i++) if (Math.abs(rows[i].x) > SPLIT) { const k = Math.max(0, i - 50), v = apart.at(-1); if (v && k <= v[1]) v[1] = Math.min(n - 1, i + 50); else apart.push([k, Math.min(n - 1, i + 50)]); }
  for (const [i, j] of apart) { const s0 = rows[i].s, s1 = rows[j].s; for (let k = i; k <= j; k++) rows[k].s = mix(s0, s1, (k - i) / (j - i)); }
  // 高度：分開走的地方跟旁邊那條線，爬上去、降下來都不超過 STEEP
  const lean = blur(rows.map(r => +(Math.abs(r.x) > SPLIT)), 60), h = rows.map((r, i) => mix(r.own, r.other, smooth(lean[i] * 1.6 - .1))), low = (i, j) => { if (lean[i] > .005) h[i] = Math.min(h[i], h[j] + STEEP * STEP); };
  for (let i = 1; i < n; i++) low(i, i - 1); for (let i = n - 2; i >= 0; i--) low(i, i + 1);
  const even = blur(h, 15); rows.forEach((r, i) => { r.h = apart.some(([a, b]) => i > a - 30 && i < b + 30) ? even[i] : r.own; });
  return {rows, apart};
}
// 旁邊對向那條正線：線路檔離得遠，鄰股資料裡常常缺這一段，補上才不會只剩自己一股
function mate(id, {at: [near], beside}, rows) {
  const L = cab.line(id), O = cab.line(beside), moved = out[beside] ?? [], first = O.stations.find(s => s.name === near).s, list = []; let hint = project(O, ...rows[0].p, first, 9000).s;
  const spot = s => { const v = moved.find(v => s > v.from + 60 && s < v.to - 60); if (!v) { const c = section(O, s), t = typeAt(O, s); return {p: [c.E, c.N], type: t}; } const i = Math.min(v.path.length / 4 - 2, Math.floor((s - v.from) / KNOT)), u = (s - v.from) / KNOT - i, g = k => mix(v.path[i * 4 + k], v.path[i * 4 + 4 + k], u) / 100 + v.o[k - 1]; return {p: [g(1), g(2)], type: v.kind.find(k => s - v.from < k[1])[2]}; };
  // 已經畫著的鄰股（含原來那條線）
  const drawn = L.parallel.filter(v => v.length > 1).map(v => ({v, box: [0, 1].flatMap(k => [Math.min(...v.map(p => p[k])) - 3, Math.max(...v.map(p => p[k])) + 3])}));
  const close = p => drawn.some(({v, box}) => p[0] > box[0] && p[0] < box[1] && p[1] > box[2] && p[1] < box[3] && v.some((a, i) => { const b = v[i + 1]; if (!b) return false; const x = b[0] - a[0], y = b[1] - a[1], u = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(a[0] + x * u - p[0], a[1] + y * u - p[1]) < 1.6; }));
  let part = null; const from = Math.ceil(rows[2].s);
  for (let i = OWN / STEP; i < rows.length - OWN / STEP; i += 4) {
    const r = rows[i]; hint = project(O, ...r.p, hint, 800).s; const p = spot(hint);
    const gap = dist(p.p, r.p); if (gap < 2.2 || gap > 12 || close(p.p)) { part = null; continue; }
    if (!part) list.push(part = []); part.push([Math.round((r.s - from) * 10), ...p.p, r.h, p.type]);
  }
  return list.filter(v => v.length > 6);
}
const at = (rows, s, get) => { let i = 1; while (i < rows.length - 1 && rows[i].s < s) i++; const p = rows[i - 1], q = rows[i]; return mix(get(p), get(q), (s - p.s) / (q.s - p.s)); };

const out = {};
for (const [id, specs] of Object.entries(CHAIN)) for (const spec of specs) {
  const {rows, apart} = build(id, spec), L = cab.line(id), index = name => L.stations.findIndex(s => s.name === name), O = cab.line(spec.beside), from = Math.ceil(rows[2].s), to = Math.floor(rows.at(-3).s), o = rows[0].p.map(Math.round), knots = [];
  for (let s = from; ; s = Math.min(to, s + KNOT)) { knots.push(s); if (s >= to) break; }
  const line = knots.flatMap(s => [Math.round((s - from) * 10), ...[0, 1].map(k => Math.round((at(rows, s, r => r.p[k]) - o[k]) * 100)), Math.round(at(rows, s, r => r.h) * 100)]);
  // 走在哪一條股道、是地面、橋還是隧道
  const kind = []; for (const r of rows) { const k = [0, 0, {way: r.w.id, usage: r.w.tags.usage ?? 'main', service: null, kind: r.w.kind, layer: r.w.layer ?? null}], v = kind.at(-1); if (v?.[2].way !== r.w.id) { if (v) v[1] = Math.round(r.s - from); k[0] = Math.round(r.s - from); kind.push(k); } } kind[0][0] = 0; kind.at(-1)[1] = to - from;
  (out[id] ??= []).push({o, from, to, ...(spec.calls && {calls: spec.calls.map(index)}), ...(spec.start && {start: index(spec.start)}), ...(spec.docks && {docks: Object.fromEntries(Object.entries(spec.docks).map(([name, v]) => [index(name), v]))}), apart: apart.map(([i, j]) => [rows[i].s, rows[j].s].map(s => Math.round(s - from))), kind, path: line, beside: mate(id, spec, rows).map(v => ({type: v.reduce((list, p) => { if (list.at(-1)?.[1] !== String(p[4].way)) list.push([p[0] / 10, String(p[4].way), p[4].kind, p[4].layer ?? null]); return list; }, []), path: v.flatMap(p => [p[0], ...[0, 1].map(k => Math.round((p[1 + k] - o[k]) * 100)), Math.round(p[3] * 100)])}))});
  const bend = (i, h = 5) => { const [p, q, r] = [rows[i - h], rows[i], rows[i + h]].map(v => v.p), x = q[0] - p[0], y = q[1] - p[1], u = r[0] - q[0], v = r[1] - q[1]; return Math.abs(Math.atan2(x * v - y * u, x * u + y * v)) / (h * STEP); };
  let worst = [0, 0], steep = [0, 0]; for (let i = 5; i < rows.length - 5; i++) { if (bend(i) > worst[0]) worst = [bend(i), rows[i].s]; } for (let i = 25; i < rows.length; i++) { const g = Math.abs(rows[i].h - rows[i - 25].h) / (25 * STEP); if (g > steep[0]) steep = [g, rows[i].s]; }
  const home = s => { const c = L.stations.reduce((p, q) => Math.abs(q.s - s) < Math.abs(p.s - s) ? q : p); return `${c.name}${s < c.s ? '−' : '+'}${Math.abs(s - c.s).toFixed(0)}`; };
  console.log(`${id} ${home(from)}～${home(to)}：${rows.length * STEP} m，最急 R${(1 / worst[0]).toFixed(0)}（${home(worst[1])}），最陡 ${(steep[0] * 1000).toFixed(0)}‰（${home(steep[1])}），分開走 ${apart.map(([i, j]) => `${home(rows[i].s)}～${home(rows[j].s)} 長 ${((j - i) * STEP / (rows[j].s - rows[i].s)).toFixed(3)} 倍`).join('、') || '無'}，補對向正線 ${out[id].at(-1).beside.map(v => `${home(from + v.path[0] / 10)}～${home(from + v.path.at(-4) / 10)}`).join('、') || '無'}`);
  if (list) for (let i = 0; i < rows.length; i += 25) console.log('  ', home(rows[i].s).padEnd(10), rows[i].w.id, '離原本', rows[i].x.toFixed(2), '高', rows[i].h.toFixed(1), '原本', rows[i].own.toFixed(1), '旁邊', rows[i].other.toFixed(1), 'R', (1 / (bend(Math.max(5, Math.min(rows.length - 6, i))) || 1e-9)).toFixed(0));
}
if (!list) fs.writeFileSync(OUT, `// 車窗線路檔跟多數班次走的不是同一股的路段，改走這條中心線。scripts/build_ride_main_tracks.mjs 產生，不要手改。
// from、to 是線路里程；path 是 [離 from 幾公尺（0.1 公尺）, 東, 北, 高（公分，東北相對 o）]；apart 是跟線路檔分開走、里程按長度均分的範圍；kind 是走在哪一條股道。
// docks 是 {站序: [月台在哪一側, 離股道, 寬]}；calls 的站都不停、或從 start 開出的車不走這條。
// beside 是原本的鄰股資料缺的那幾段對向正線：type [從幾公尺起, 股道, 地面 0 橋 1 隧道 2, 層]，path 同上。
// 股道資料 © OpenStreetMap contributors（ODbL）。
export const mainTracks = {\n${Object.entries(out).map(([id, v]) => `  '${id}': [\n${v.map(x => '    ' + JSON.stringify(x)).join(',\n')},\n  ],`).join('\n')}\n};\n`);
