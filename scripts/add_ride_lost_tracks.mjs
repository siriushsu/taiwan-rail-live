#!/usr/bin/env node
// 列車視角（車窗 3D）少畫的對向正線：地圖的路網沒收到那條軌，兩個方向都看不到旁邊還有一條。這裡照實際間距補一條鄰股。
// 列車自己走哪一條跟地圖一致，這裡不動。
//   中捷綠線 四維國小→北屯總站：回程（b）在四維國小過橫渡線後，一路走在去程那條軌上；實際上旁邊還有回程自己的正線。
//   間距量自 OpenStreetMap（2026-12-26，ODbL）的 647135863、506314055、1594772897、1594772899、1594772900、506832156 對 647135864 等去程各段。
//   舊社過後約 300 公尺兩條真的分開走，最遠 28 公尺。
//   台鐵 南港→松山：對向正線在換路段編號的地方斷掉，隧道裡看得到軌頭。照反方向自己的中心線接下去，接到離本線夠遠、藏在隧道牆後面為止。
// 補了軌以後，往高鐵臺中站方向的北屯總站、舊社，左邊那座月台會壓在對向軌上。兩站都是側式月台（兩條軌在中間），改放右邊；其他站本來就在右邊。
// 寫進 physical/<線路>.js（來源）與 curves/data/js/<線路>.js，月台側別寫在場景包裡；已經補過就不動。補完要跑 smooth_ride_lines.mjs。
//
//   node scripts/add_ride_lost_tracks.mjs          補
//   node scripts/add_ride_lost_tracks.mjs --check  只檢查有沒有補（沒補的話離開碼 1）
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {repack} from './patch_ride_third_rail.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), check = process.argv.includes('--check');
// on＝量間距的方向；gap＝[那個方向的里程, 往右幾公尺]；way＝補的軌在型別表裡的編號（橋），ground 那一段照本線
const LOST = [{line: 'tmrt-TG', dir: 'ride/all/runtime/', on: 'b', way: '647135863', gap: [[13446, 0], [13488, 5.24], [15560, 5.24], [15900, 5.4], [15940, 5.6], [15980, 6.04], [16020, 6.84], [16060, 7.8], [16100, 9.9], [16140, 12.6], [16160, 14.8], [16180, 19], [16200, 23.2], [16220, 26.4], [16240, 28.1], [16260, 28.1], [16280, 26.2], [16300, 22.4], [16320, 17.9], [16340, 13], [16360, 8.6], [16380, 6.2], [16400, 5.5], [16460, 5.45], [16520, 5.15], [16580, 4.8], [16660, 4.7], [16760, 4.23], [16964, 4.16]]}];
const round = (v, k) => Math.round(v * k) / k;
const parse = text => { const a = text.indexOf('={', text.indexOf(']') + 1) + 1, b = text.lastIndexOf('}') + 1; return {head: text.slice(0, a), v: JSON.parse(text.slice(a, b)), tail: text.slice(b)}; };
const whole = text => { const a = text.indexOf('{'), b = text.lastIndexOf('}') + 1; return {head: text.slice(0, a), v: JSON.parse(text.slice(a, b)), tail: text.slice(b)}; };
function load(dir, id) {
  const base = `${ROOT}/${dir}`, files = [`${base}physical/${id}.js`, `${base}modules/curves/data/js/${id}.js`], body = whole(fs.readFileSync(files[0], 'utf8')), bend = parse(fs.readFileSync(files[1], 'utf8'));
  const win = {location: {search: ''}, document: {baseURI: 'http://x/', currentScript: null}, URL, URLSearchParams, console}; win.window = win; win.globalThis = win; vm.createContext(win); vm.runInContext(fs.readFileSync(`${base}modules/curves/curve90.js`, 'utf8'), win);
  const curve = win.curve90.curve(bend.v), end = bend.v.p.at(-1)[3]; return {id, files, body, bend, end, at: s => { const o = curve(s, s), f = curve(Math.min(end, s + 2), s), k = curve(Math.max(0, s - 2), s), r = Math.hypot(f[0] - k[0], f[1] - k[1]); return {E: o[0], N: o[1], h: o[2], x: (f[1] - k[1]) / r, y: -(f[0] - k[0]) / r}; }};
}
let left = 0;
for (const t of LOST) {
  const lines = ['a', 'b'].map(c => load(t.dir, `${t.line}-${c}`)), base = lines.find(l => l.id.endsWith(t.on)), g = t.gap, pts = [];
  // 間距慢慢變：每段用平滑的插值
  const slope = i => i && i < g.length - 1 ? (g[i + 1][1] - g[i - 1][1]) / (g[i + 1][0] - g[i - 1][0]) : 0, gap = s => { const i = Math.min(g.length - 2, Math.max(0, g.findLastIndex(v => v[0] <= s))), [s0, a] = g[i], [s1, b] = g[i + 1], d = s1 - s0, u = (s - s0) / d; return (2 * u ** 3 - 3 * u * u + 1) * a + (u ** 3 - 2 * u * u + u) * d * slope(i) + (3 * u * u - 2 * u ** 3) * b + (u ** 3 - u * u) * d * slope(i + 1); };
  // 岔心到橫渡線走完這一小段，補的軌是直的；之後照間距
  const put = (s, w) => { const c = base.at(s); return [c.E + c.x * w, c.N + c.y * w, c.h]; }, P = put(g[0][0], 0), Q = put(g[1][0], g[1][1]);
  for (let u = 0; u < 1; u += 1 / 6) pts.push([0, 1, 2].map(k => P[k] + (Q[k] - P[k]) * u)); for (let s = g[1][0]; s < base.end; s += 10) pts.push(put(s, gap(s))); pts.push(put(base.end, g.at(-1)[1]));
  for (const L of lines) {
    const {v: body} = L.body, {v: bend} = L.bend, type = body.types.findIndex(q => q.way === t.way);
    // 已經有一股落在同一條線上就是補過了
    const mid = pts[pts.length >> 1]; if (body.parallel.some(p => p.some(q => Math.hypot(q[0] - mid[0], q[1] - mid[1]) < 8))) { console.log(L.id, '補過了'); continue; }
    left++; if (check) { console.log(L.id, '還沒補'); continue; }
    const axis = []; for (let s = 0; s <= L.end; s += 2) axis.push([s, L.at(s)]); axis.push([L.end, L.at(L.end)]);
    const out = pts.map(([E, N]) => { let b = [1e9]; for (let i = 1; i < axis.length; i++) { const [s0, u] = axis[i - 1], [s1, v] = axis[i], dx = v.E - u.E, dy = v.N - u.N, r = Math.max(0, Math.min(1, ((E - u.E) * dx + (N - u.N) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(u.E + dx * r - E, u.N + dy * r - N); if (d < b[0]) b = [d, s0 + (s1 - s0) * r, u.h + (v.h - u.h) * r]; } const own = body.types[(body.runs.findLast(q => q[0] <= b[1]) || body.runs[0])[2]], k = own.kind === 1 ? type : body.types.indexOf(own); return [round(E, 1000), round(N, 1000), round(b[2], 1000), round(b[1], 100), k]; }).sort((p, q) => p[3] - q[3]).filter((p, i, o) => !i || p[3] > o[i - 1][3] + 1);
    body.parallel.push(out.map(p => p.slice())); bend.parallel.push(out); bend.parallelSource.push(out.length);
    fs.writeFileSync(L.files[0], L.body.head + JSON.stringify(body) + L.body.tail); fs.writeFileSync(L.files[1], L.bend.head + JSON.stringify(bend) + L.bend.tail); console.log(L.id, `補對向正線 ${out[0][3]}~${out.at(-1)[3]}，${out.length} 點`);
  }
}
const TAIL = [{id: 'tra-west-north-a', dir: 'ride/tra/runtime/', like: 'tra-west-north-b', path: 23, end: 21483.55, to: 21573.55}];
for (const t of TAIL) {
  const L = load(t.dir, t.id), other = load(t.dir, t.like), {v: bend} = L.bend, p = bend.parallel[t.path], last = p.at(-1);
  if (last[3] > t.end + 1) { console.log(t.id, '接過了'); continue; }
  if (Math.abs(last[3] - t.end) > 1) throw Error(`${t.id} 第 ${t.path} 股的尾巴在 ${last[3]}，不是 ${t.end}，先看過再改`);
  left++; if (check) { console.log(t.id, '還沒接'); continue; }
  const axis = []; for (let s = 0; s <= other.end; s++) axis.push(other.at(s));
  for (let s = t.end + 10; s <= t.to + .1; s += 10) {
    const o = L.at(s), near = axis.filter(q => Math.hypot(q.E - o.E, q.N - o.N) < 20).sort((a, b) => Math.abs((a.E - o.E) * o.y - (a.N - o.N) * o.x) - Math.abs((b.E - o.E) * o.y - (b.N - o.N) * o.x))[0];
    if (!near) throw Error(`${t.id} ${s} 旁邊找不到反方向的本線`);
    p.push([round(near.E, 1000), round(near.N, 1000), round(o.h, 1000), round(s, 100), last[4]]);
  }
  fs.writeFileSync(L.files[1], L.bend.head + JSON.stringify(bend) + L.bend.tail); console.log(t.id, `接長到 ${p.at(-1)[3]}`);
}
// 高鐵嘉義往北：站南邊不停的車走的中間那股，開頭少了約 170 公尺，照南下方向的同一條軌往回接到本線
const HEAD = [{id: 'thsr-main-b', dir: 'ride/all/runtime/', like: 'thsr-main-a', way: '706686414', first: 93097.14, from: 92918}];
for (const t of HEAD) {
  const L = load(t.dir, t.id), other = load(t.dir, t.like), {v: bend} = L.bend, p = bend.parallel.find(u => Math.abs(u[0][3] - t.first) < 1 && u.length > 9);
  if (!p) { if (bend.parallel.some(u => Math.abs(u[0][3] - t.from) < 40)) { console.log(t.id, '接過了'); continue; } throw Error(`${t.id} 找不到從 ${t.first} 開始的那一股，先看過再改`); }
  left++; if (check) { console.log(t.id, '還沒接'); continue; }
  const type = other.body.v.types.findIndex(q => q.way === t.way), track = other.bend.v.parallel.find(u => u.some(q => q[4] === type)), join = p[0], add = [];
  for (let s = t.from; s < t.first - 5; s += 10) {
    const o = L.at(s); let hit = null;   // 本線這一點往旁邊看，那條軌在幾公尺外
    for (let i = 1; i < track.length; i++) { const [u, v] = [track[i - 1], track[i]], f = q => (q[0] - o.E) * -o.y + (q[1] - o.N) * o.x, a = f(u), b = f(v); if (a * b > 0 || a === b || Math.hypot(u[0] - o.E, u[1] - o.N) > 200) continue; const r = a / (a - b), w = (u[0] + (v[0] - u[0]) * r - o.E) * o.x + (u[1] + (v[1] - u[1]) * r - o.N) * o.y; if (hit === null || Math.abs(w) < Math.abs(hit)) hit = w; }
    if (hit !== null && Math.abs(hit) < 12) add.push([round(o.E + o.x * hit, 1000), round(o.N + o.y * hit, 1000), round(o.h, 1000), round(s, 100), join[4]]);
  }
  p.unshift(...add); fs.writeFileSync(L.files[1], L.bend.head + JSON.stringify(bend) + L.bend.tail); console.log(t.id, `往回接到 ${p[0][3]}，補 ${add.length} 點`);
}
// 側別待考的站，場景包預設放左邊；另有一份放右邊的名單，把這兩站加進去
const RIGHT = ['tmrt-TG-a/G0', 'tmrt-TG-a/G3'], side = src => {
  if (src.includes(`"${RIGHT[0]}"`)) return src; const hit = [...src.matchAll(/=\["tymc-A-a\/A16",/g)]; if (hit.length !== 1) throw Error(`右側月台的名單找到 ${hit.length} 份，應該是 1 份`);
  return src.replace('=["tymc-A-a/A16",', `=[${RIGHT.map(v => `"${v}",`).join('')}"tymc-A-a/A16",`);
};
const {changed} = repack(ROOT, [['ride/all/packs', /^tmrt-/]], side, !check); left += check ? changed : 0; console.log(changed ? `月台改右邊：${check ? '還沒改' : '已改'} ${changed} 包` : '月台已經在右邊');
if (check && left) process.exitCode = 1;
