#!/usr/bin/env node
// 列車視角（車窗 3D）的本線與鄰股，跟著 rail-3d/physical/realigned-tracks.js 搬到現在的位置。
// 車窗線形是另外打包的一份（ride/tra/runtime）。地圖改線後車窗還走舊位置，鄰車看起來就不在軌道上。
// 改寫各線兩個方向的 lines、physical、modules/curves/data/js：只換平面位置，里程與高度不變。
// 已經在新位置的不會再動，可以重跑。改完要重跑 spread_ride_parallels.mjs --list 與 build_ride_map_yards.mjs。
//
//   node scripts/realign_ride_lines.mjs            改寫
//   node scripts/realign_ride_lines.mjs --check    只檢查有沒有還留在舊位置的（有的話離開碼 1）
//   已經搬過一次、軌道又改了：FROM=<上一次搬線那一版的樹>，從那一版的位置搬到現在的位置
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {tm2, find, loadCab, section, keepCentre} from './lib/ride-map-yards.mjs';
import {withDirectionalTracks} from '../rail-3d/physical/directional-tracks.js';
import {withVerifiedSidings} from '../rail-3d/physical/verified-sidings.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), BASE = ROOT + '/ride/tra/runtime/', CHECK = process.argv.includes('--check');
const KNOT = 10;      // 搬過的地方每 10 m 一點（原本直線段 60 m 一點，跟不上臨時軌的彎）
const SOFT = 2;       // 地圖的線是一段一段直的，前後各 2 點平均，轉折才會圓
const EASE = 40;      // 只改真的移位的範圍，前後各用 40 m 漸漸接回原本的線
const MOVED = .6;     // 離新位置在這以內就算已經在新位置（轉折磨圓後會差一點）；要搬的範圍算到只差一半的地方
const ROUND = 1.6;    // --check：急彎磨圓、道岔旁邊會留下的差
const LOST = 8;       // 超出新線的盡頭這麼多，是站端改接後拆掉的那一截，沒有新位置可搬

const raw = JSON.parse(fs.readFileSync(ROOT + '/rail-3d/physical/network.json', 'utf8')), pack = withVerifiedSidings(withDirectionalTracks(raw));
if (!pack.stretched) throw Error('改線沒有套用');
const FROM = process.env.FROM, mod = f => import(pathToFileURL(path.join(FROM, 'rail-3d/physical', f)).href), now = new Map(pack.ways.map(w => [w.id, JSON.stringify(w.coordinates)]));
const old = FROM ? (await mod('verified-sidings.js')).withVerifiedSidings((await mod('directional-tracks.js')).withDirectionalTracks(JSON.parse(fs.readFileSync(path.join(FROM, 'rail-3d/physical/network.json'), 'utf8')))) : raw;
const touched = FROM ? Object.fromEntries(old.ways.filter(w => now.has(w.id) && now.get(w.id) !== JSON.stringify(w.coordinates)).map(w => [w.id, 1])) : pack.stretched;
const project = ways => new Map(ways.filter(w => touched[w.id]).map(w => [w.id, w.coordinates.map(c => tm2(...c))])), before = project(old.ways), after = project(pack.ways), all = new Map([...(FROM ? pack : raw).ways.filter(w => !touched[w.id])].map(w => [w.id, w.coordinates]));
const lineOf = (id, from) => { if (from.has(id)) return from.get(id); if (!all.has(id)) return null; const v = all.get(id).map(c => tm2(...c)); from.set(id, v); return v; };
// 最近點；稍微超出線的盡頭就順著最後一段延伸，over＝超出多少公尺
const foot = (line, E, N) => { let best = {d: Infinity}; for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i], x = q[0] - p[0], y = q[1] - p[1], l = x * x + y * y || 1, r = Math.sqrt(l), t = ((E - p[0]) * x + (N - p[1]) * y) / l, over = i === 1 && t < 0 ? -t * r : i === line.length - 1 && t > 1 ? (t - 1) * r : 0, u = over && over < LOST ? t : Math.max(0, Math.min(1, t)), e = p[0] + x * u, n = p[1] + y * u, d = Math.hypot(E - e, N - n); if (d < best.d) best = {d, E: e, N: n, tx: x / r, ty: y / r, over}; } return best; };
// 沿途依序走的股道 ways；第 i 股上的一點，最近點落在股道盡頭外面時改看接著的前後那一股
const joins = (u, v, E, N, over) => [u[0], u.at(-1), v[0], v.at(-1)].some(c => Math.hypot(c[0] - E, c[1] - N) < over + 50 && foot(u, ...c).d < .02 && foot(v, ...c).d < .02);
const near = (from, ways, i, E, N) => { let best = foot(lineOf(ways[i], from), E, N); if (best.over) for (const j of [i - 1, i + 1]) { const v = ways[j] && lineOf(ways[j], from), f = v && joins(lineOf(ways[i], from), v, E, N, best.over) && foot(v, E, N); if (f && f.over < best.over) best = f; } return best; };
const lost = q => q.over > LOST;
const stale = (ways, i, E, N) => { if (!touched[ways[i]]) return 0; const n = near(after, ways, i, E, N); return n.d > MOVED / 2 && !lost(n) && near(before, ways, i, E, N).d < n.d - .1 ? n.d : 0; };
// 整條線的盡頭（鄰股一段一段分開存，下一段也搬了）不用接回
const ease = (s, [lo, hi, soft0, soft1]) => { const f = Math.max(0, Math.min(1, soft0 ? (s - lo) / EASE : 1, soft1 ? (hi - s) / EASE : 1)); return f * f * (3 - 2 * f); };
const lerp = (list, s) => { const i = Math.min(list.length - 2, find(list, s, 3)), p = list[i], q = list[i + 1], f = (s - p[3]) / (q[3] - p[3] || 1); return [0, 1, 2].map(k => p[k] + (q[k] - p[k]) * f); };
// runs＝[起, 迄, 股道]…；回傳要搬的里程範圍，與這段裡離新位置最遠多少
// --check 不量只有一個點的股段：那是換股的端點，道岔搬走後它標的是還沒走到的那一股
const active = (runs, at) => { const ways = runs.map(r => r[2]), out = []; let worst = 0; runs.forEach(([a, b], i) => { if (!touched[ways[i]] || CHECK && b - a < .01) return; for (let s = a; s <= b; s += KNOT / 2) { const p = at(s), d = stale(ways, i, p[0], p[1]); if (!d) continue; worst = Math.max(worst, d); const v = out.at(-1); if (v && s - v[1] < 4 * EASE) { v[1] = s; v[2] = Math.max(v[2], d); } else out.push([s, s, d]); } });
  const end = runs.at(-1)[1], start = runs[0][0]; return {worst: worst > MOVED ? worst : 0, ways, ranges: out.filter(v => v[2] > MOVED).map(([a, b]) => [Math.max(start, a - EASE), Math.min(end, b + EASE), a - EASE > start, b + EASE < end])}; };
// 道岔可能沿線搬了幾十公尺：前後兩股的交界改到共用節點的新位置
const rejoin = (runs, at) => { for (let i = 1; i < runs.length; i++) { const [p, q] = [runs[i - 1], runs[i]]; if (!touched[p[2]] || !touched[q[2]]) continue; const o = at(q[0]), u = lineOf(p[2], after), v = lineOf(q[2], after); let node = null, near = 200;
    for (const c of [u[0], u.at(-1), v[0], v.at(-1)]) { const d = Math.hypot(c[0] - o[0], c[1] - o[1]); if (d < near && [u, v].every(l => foot(l, ...c).d < .02)) { near = d; node = c; } }
    if (!node || near < 5) continue; let best = [near, q[0]]; for (let s = Math.max(p[0] + 1, q[0] - 200); s < Math.min(q[1] - 1, q[0] + 200); s++) { const c = at(s), d = Math.hypot(c[0] - node[0], c[1] - node[1]); if (d < best[0]) best = [d, s]; } p[1] = q[0] = best[1]; } return runs; };
const runAt = (runs, s) => { let i = 0; while (i < runs.length - 1 && s >= runs[i][1]) i++; return i; };

const parse = (f, head) => { const t = fs.readFileSync(BASE + f, 'utf8'), i = t.indexOf(head) + head.length; return {f, head: t.slice(0, i), v: JSON.parse(t.slice(i).trim().replace(/;$/, ''))}; };
const save = o => fs.writeFileSync(BASE + o.f, o.head + JSON.stringify(o.v) + ';\n');
const round = (v, k) => Math.round(v * k) / k;
const soften = P => { const out = P.map(p => p.slice()); for (let i = 0; i < P.length; i++) { const w = Math.min(SOFT, i, P.length - 1 - i); let E = 0, N = 0; for (let k = -w; k <= w; k++) { E += P[i + k][0]; N += P[i + k][1]; } out[i][0] = E / (2 * w + 1); out[i][1] = N / (2 * w + 1); } return out; };
const resample = (range, at, to) => { const [a, b] = range, n = Math.max(1, Math.round((b - a) / KNOT)), was = [], P = []; for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n, p = at(s); was.push(p); P.push([...to(s, p), p[2], s]); } return soften(P).map((p, i) => { const f = ease(p[3], range); return [was[i][0] + (p[0] - was[i][0]) * f, was[i][1] + (p[1] - was[i][1]) * f, p[2], p[3]]; }); };
const on = (P, s) => { const i = Math.min(P.length - 2, find(P, s, 3)), p = P[i], q = P[i + 1], f = (s - p[3]) / (q[3] - p[3]); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
const cab = loadCab(ROOT); let left = 0;
for (const id of cab.ids) {
  const L = cab.line(id), wayOf = k => String(L.types[k].way), runs = []; for (const [a, b, k] of L.runs) { const v = runs.at(-1), w = wayOf(k); if (v && v[2] === w) v[1] = b; else runs.push([a, b, w]); }
  rejoin(runs, s => L.at(s)); const main = active(runs, s => L.at(s)), body = parse(`physical/${id}.js`, 'window.railPhysical='), bend = parse(`modules/curves/data/js/${id}.js`, `["${id}"]=`), D = bend.v;
  // 一條鄰股可能接著走好幾股
  const sides = D.parallel.map(u => { if (u.length < 2) return null; const runs = []; u.forEach((p, i) => { const w = String(body.v.types[p[4]].way), v = runs.at(-1), b = (u[i + 1] ?? p)[3]; if (v && v[2] === w) v[1] = b; else runs.push([p[3], b, w]); }); rejoin(runs, s => lerp(u, s)); return {runs, ...active(runs, s => lerp(u, s))}; });
  const worst = Math.max(main.worst, ...sides.map(v => v?.worst || 0)); if (worst <= (CHECK ? ROUND : 0)) continue;
  left++; console.log(id, `本線 ${main.ranges.length} 段 ${(main.ranges.reduce((t, [a, b]) => t + b - a, 0) / 1000).toFixed(1)} km、鄰股 ${sides.reduce((t, v) => t + (v?.ranges.length || 0), 0)} 段，離新位置最多 ${worst.toFixed(2)} m`); if (CHECK) continue;

  const line = parse(`lines/${id}.js`, 'window.railPath=');
  // 本線：每 10 m 一點搬到新位置，平均一下再寫回
  // 範圍到整條線的盡頭時，盡頭那一點也要跟著搬
  const moved = main.ranges.map(range => ({a: range[0], b: range[1], lo: range[2] ? range[0] : -Infinity, hi: range[3] ? range[1] : Infinity, P: resample(range, s => L.at(s), (s, p) => { const i = runAt(runs, s), q = touched[main.ways[i]] ? near(after, main.ways, i, p[0], p[1]) : null; return q && !lost(q) ? [q.E, q.N] : [p[0], p[1]]; })}));
  const replace = (list, digits) => { const out = list.filter(p => !moved.some(v => p[3] > v.lo && p[3] < v.hi)); for (const v of moved) for (const p of v.P.slice(v.lo === v.a ? 1 : 0, v.hi === v.b ? -1 : undefined)) { const i = Math.min(list.length - 2, find(list, p[3], 3)), a = list[i], b = list[i + 1], f = (p[3] - a[3]) / (b[3] - a[3] || 1); out.push([round(p[0], digits), round(p[1], digits), round(a[2] + (b[2] - a[2]) * f, 1000), round(p[3], 1000), a[4]]); } return out.sort((p, q) => p[3] - q[3]); };
  if (moved.length) {
    for (const p of line.v) { const v = moved.find(v => p[3] > v.lo && p[3] < v.hi); if (v) { const q = on(v.P, p[3]); p[0] = round(q[0], 100); p[1] = round(q[1], 100); } }
    D.p = replace(D.p, 10000); if (D.c) D.c = replace(D.c, 10000);
    D.source.sum = round(line.v.reduce((t, v) => t + v[0] + v[1] + (v[2] || 0) + v[3], 0), 100);
  }
  // 鄰股：在搬過的本線橫斷面上，取它自己新位置的交點
  const own = s => { const v = moved.find(v => s >= v.a && s <= v.b); if (!v) return section(L, s); const p = on(v.P, s), f = on(v.P, Math.min(v.b, s + 5)), b = on(v.P, Math.max(v.a, s - 5)), dx = f[0] - b[0], dy = f[1] - b[1], r = Math.hypot(dx, dy) || 1; return {E: p[0], N: p[1], tx: dx / r, ty: dy / r}; };
  sides.forEach((v, k) => {
    if (!v?.ranges.length) return;
    const u = D.parallel[k], src = body.v.parallel[k], at = s => lerp(u, s);
    const cross = (s, p) => { const i = runAt(v.runs, s); if (!touched[v.ways[i]]) return [p[0], p[1]]; const c = own(s); let q = near(after, v.ways, i, p[0], p[1]); if (lost(q)) return [p[0], p[1]];
      for (let n = 0; n < 6; n++) { const e = (q.E - c.E) * c.tx + (q.N - c.N) * c.ty, w = Math.sign(q.tx * c.tx + q.ty * c.ty); if (Math.abs(e) < .005) break; q = near(after, v.ways, i, q.E - e * q.tx * w, q.N - e * q.ty * w); } return [q.E, q.N]; };
    const mine = v.ranges.filter(([a, b]) => b - a > 1).map(range => ({a: range[0], b: range[1], P: resample(range, at, cross)}));
    for (const v of mine) for (const p of src) if (p[3] >= v.a - .02 && p[3] <= v.b + .02) { const q = on(v.P, p[3]); p[0] = round(q[0], 100); p[1] = round(q[1], 100); }
    const type = s => u[Math.min(u.length - 1, find(u, s, 3))][4];
    D.parallel[k] = [...u.filter(p => !mine.some(v => p[3] >= v.a - .02 && p[3] <= v.b + .02)), ...mine.flatMap(v => v.P.map(p => [round(p[0], 1000), round(p[1], 1000), round(p[2], 1000), round(p[3], 100), type(p[3])]))].sort((p, q) => p[3] - q[3]);
  });
  for (const v of moved) keepCentre(ROOT, id, v.a, v.b, L.at);
  if (moved.length) (D.notes ??= []).push({kind: 'realign', groups: moved.map(v => [round(v.a, 10), round(v.b, 10)])});
  save(line); save(body); save(bend);
}
// 場景包的隧道列兩端寫死了高度，跟線形差 0.01 mm 以上車窗就會停住（verify_ride_tunnel_rows.mjs）。重新取樣差的幾 mm 補回旁邊的節點。
if (!CHECK) {
  const cab = loadCab(ROOT), PACKS = ROOT + '/ride/tra/packs/', ends = new Map();
  for (const f of fs.readdirSync(PACKS).filter(f => f.endsWith('.js'))) for (const m of fs.readFileSync(PACKS + f, 'utf8').matchAll(/\{"id":"([a-z0-9-]+)","stop":(\d+),"a":\[([^\]]+)\],"v":\[([^\]]+)\],"absolute":true/g)) {
    const a = m[3].split(',').map(Number), v = m[4].split(',').map(Number); for (const i of [0, a.length - 1]) ends.set([m[1], m[2], a[i]].join('/'), {id: m[1], stop: +m[2], r: a[i], h: v[i]});
  }
  for (const {id, stop, r, h} of ends.values()) {
    const L = cab.line(id), s0 = L.stations[stop].s, span = L.stations[stop + 1].s - s0, z = r => L.at(s0 + r)[2], d = h - (z(r) + (z(r - 6) + z(r + 6) - 2 * z(r)) * Math.min(1, r / 10, (span - r) / 10) * .25);
    if (Math.abs(d) < .000005) continue; if (Math.abs(d) > .02) throw Error(`${id} ${L.stations[stop].name} 隧道端高度差 ${d.toFixed(3)} m，不是取樣誤差`);
    const bend = parse(`modules/curves/data/js/${id}.js`, `["${id}"]=`);
    for (const list of [bend.v.p, bend.v.c]) if (list) for (let i = find(list, s0 + r - 6, 3); i <= find(list, s0 + r + 6, 3) + 1; i++) list[i][2] = round(list[i][2] + d, 1e7);
    save(bend); console.log(id, `${L.stations[stop].name} 隧道端高度補回 ${(d * 1000).toFixed(3)} mm`);
  }
}
process.exitCode = CHECK && left ? 1 : 0;
