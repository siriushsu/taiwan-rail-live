#!/usr/bin/env node
// 列車視角（車窗 3D）的本線與鄰股，跟著 rail-3d/physical/realigned-tracks.js 搬到現在的位置（內壢、平鎮的臨時軌，康樂往知本的改彎道）。
// 車窗線形是另外打包的一份（ride/tra/runtime）。地圖改線後車窗還走舊位置，鄰車看起來就不在軌道上。
// 改寫縱貫線北段、南迴線兩個方向的 lines、physical、modules/curves/data/js：只換平面位置，里程與高度不變。
// 已經搬過的不會再動，可以重跑。改完要重跑 build_ride_map_yards.mjs。
//
//   node scripts/realign_ride_lines.mjs            改寫
//   node scripts/realign_ride_lines.mjs --check    只檢查有沒有還留在舊位置的（有的話離開碼 1）
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {tm2, find, loadCab, section} from './lib/ride-map-yards.mjs';
import {withDirectionalTracks} from '../rail-3d/physical/directional-tracks.js';
import {withVerifiedSidings} from '../rail-3d/physical/verified-sidings.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), BASE = ROOT + '/ride/tra/runtime/', CHECK = process.argv.includes('--check');
const LINES = ['tra-west-north-a', 'tra-west-north-b', 'tra-south-link-a', 'tra-south-link-b'];
// 首尾相接的股道，照往中壢、往桃園、往知本的行進方向排
const GROUPS = [['736723268'], ['997334742', '194146301'], ['808215982', '757859911', '757859912'], ['757859914', '757859913', '736723269'],
  ['85729873', '146741701', '146741789', '146741763', '146741917']];
const KNOT = 10;      // 搬過的地方每 10 m 一點（原本直線段 60 m 一點，跟不上臨時軌的彎）
const SOFT = 2;       // 地圖的線是一段一段直的，前後各 2 點平均，轉折才會圓
const EASE = 40;      // 只改真的移位的範圍，前後各用 40 m 漸漸接回原本的線
const MOVED = .6;     // 差在這以內就算已經在新位置（轉折磨圓後會差一點）

const raw = JSON.parse(fs.readFileSync(ROOT + '/rail-3d/physical/network.json', 'utf8')), before = new Map(raw.ways.map(w => [w.id, w.coordinates])), after = new Map(withVerifiedSidings(withDirectionalTracks(raw)).ways.map(w => [w.id, w.coordinates]));
const join = (ids, from) => { const out = []; for (const id of ids) for (const c of from.get(id)) { const p = tm2(...c); if (!out.length || Math.hypot(p[0] - out.at(-1)[0], p[1] - out.at(-1)[1]) > .02) out.push(p); } return out; };
const tracks = GROUPS.map(ids => ({ids, old: join(ids, before), now: join(ids, after)})), groupOf = new Map(tracks.flatMap(g => g.ids.map(id => [id, g])));
const foot = (line, E, N) => { let best = {d: Infinity}; for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i], x = q[0] - p[0], y = q[1] - p[1], l = x * x + y * y || 1, t = Math.max(0, Math.min(1, ((E - p[0]) * x + (N - p[1]) * y) / l)), a = p[0] + x * t, b = p[1] + y * t, d = Math.hypot(a - E, b - N); if (d < best.d) best = {d, E: a, N: b, tx: x / Math.sqrt(l), ty: y / Math.sqrt(l)}; } return best; };
// 舊位置上的一點搬到新位置：離舊線的小偏差（曲線平滑留下的）照樣留著
const shift = (g, E, N) => { const o = foot(g.old, E, N), n = foot(g.now, o.E, o.N), side = (E - o.E) * o.ty - (N - o.N) * o.tx; return [n.E + side * n.ty, n.N - side * n.tx]; };
const gap = (g, E, N) => { const o = foot(g.old, E, N); return foot(g.now, o.E, o.N).d; };
const active = (g, a, b, at) => { let lo, hi; for (let s = a; s <= b; s += KNOT / 2) { const p = at(s); if (gap(g, p[0], p[1]) > .05) { lo ??= s; hi = s; } } return lo == null ? null : [Math.max(a, lo - EASE), Math.min(b, hi + EASE), lo - EASE > a, hi + EASE < b]; };
// 範圍的盡頭如果是跟下一股相接（那裡也已經移位），就不用接回
const ease = (s, [lo, hi, soft0, soft1]) => { const f = Math.max(0, Math.min(1, soft0 ? (s - lo) / EASE : 1, soft1 ? (hi - s) / EASE : 1)); return f * f * (3 - 2 * f); };
const lerp = (list, s) => { const i = Math.min(list.length - 2, find(list, s, 3)), p = list[i], q = list[i + 1], f = (s - p[3]) / (q[3] - p[3] || 1); return [0, 1, 2].map(k => p[k] + (q[k] - p[k]) * f); };
const stale = (g, E, N) => { const o = foot(g.old, E, N).d, n = foot(g.now, E, N).d; return n > MOVED && o < n ? n : 0; };

const parse = (f, head) => { const t = fs.readFileSync(BASE + f, 'utf8'), i = t.indexOf(head) + head.length; return {f, head: t.slice(0, i), v: JSON.parse(t.slice(i).trim().replace(/;$/, ''))}; };
const save = o => fs.writeFileSync(BASE + o.f, o.head + JSON.stringify(o.v) + ';\n');
const round = (v, k) => Math.round(v * k) / k;
let left = 0;
for (const id of LINES) {
  const line = parse(`lines/${id}.js`, 'window.railPath='), body = parse(`physical/${id}.js`, 'window.railPhysical='), bend = parse(`modules/curves/data/js/${id}.js`, `["${id}"]=`), D = bend.v, types = body.v.types;
  const L = loadCab(ROOT).line(id), gauge = k => groupOf.get(String(types[k].way));
  // 本線要搬的里程範圍：從股道換成改線的那一組開始，到換出去為止
  const spans = []; for (const [a, b, k] of L.runs) { const g = gauge(k); if (!g) continue; const v = spans.at(-1); if (v && v.g === g && Math.abs(v.b - a) < 1) v.b = b; else spans.push({g, a, b}); }
  let worst = 0; for (const {g, a, b} of spans) for (let s = a; s <= b; s += KNOT) { const p = L.at(s); worst = Math.max(worst, stale(g, p[0], p[1])); }
  for (const u of D.parallel) for (const p of u) { const g = u.length > 1 && gauge(p[4]); if (g) worst = Math.max(worst, stale(g, p[0], p[1])); }
  console.log(id, '改線範圍', spans.map(v => `${v.a.toFixed(0)}–${v.b.toFixed(0)}`).join('、'), `離新位置最多 ${worst.toFixed(2)} m`);
  if (!worst) continue; left++; if (CHECK) continue;

  // 本線：每 10 m 一點搬過去，平均一下再寫回
  const soften = P => { const out = P.map(p => p.slice()); for (let i = 0; i < P.length; i++) { const w = Math.min(SOFT, i, P.length - 1 - i); let E = 0, N = 0; for (let k = -w; k <= w; k++) { E += P[i + k][0]; N += P[i + k][1]; } out[i][0] = E / (2 * w + 1); out[i][1] = N / (2 * w + 1); } return out; };
  const resample = (range, at, to) => { const [a, b] = range, n = Math.max(1, Math.round((b - a) / KNOT)), was = [], P = []; for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n, p = at(s); was.push(p); P.push([...to(s, p), p[2], s]); } return soften(P).map((p, i) => { const f = ease(p[3], range); return [was[i][0] + (p[0] - was[i][0]) * f, was[i][1] + (p[1] - was[i][1]) * f, p[2], p[3]]; }); };
  const moved = spans.flatMap(({g, a, b}) => { const at = s => L.at(s), range = active(g, a, b, at); return range ? [{g, a: range[0], b: range[1], P: resample(range, at, (s, p) => shift(g, p[0], p[1]))}] : []; });
  const on = (P, s) => { const i = Math.min(P.length - 2, find(P, s, 3)), p = P[i], q = P[i + 1], f = (s - p[3]) / (q[3] - p[3]); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
  const replace = (list, digits) => { const out = []; for (const p of list) if (!moved.some(v => p[3] > v.a && p[3] < v.b)) out.push(p); for (const v of moved) for (const p of v.P.slice(1, -1)) { const i = Math.min(list.length - 2, find(list, p[3], 3)), a = list[i], b = list[i + 1], f = (p[3] - a[3]) / (b[3] - a[3] || 1); out.push([round(p[0], digits), round(p[1], digits), round(a[2] + (b[2] - a[2]) * f, 1000), round(p[3], 1000), a[4]]); } return out.sort((p, q) => p[3] - q[3]); };
  for (const p of line.v) { const v = moved.find(v => p[3] > v.a && p[3] < v.b); if (v) { const q = on(v.P, p[3]); p[0] = round(q[0], 100); p[1] = round(q[1], 100); } }
  D.p = replace(D.p, 10000); if (D.c) D.c = replace(D.c, 10000);
  D.source.sum = round(line.v.reduce((t, v) => t + v[0] + v[1] + (v[2] || 0) + v[3], 0), 100);

  // 鄰股：在搬過的本線橫斷面上，取它自己那一組新位置的交點
  const own = s => { const v = moved.find(v => s >= v.a && s <= v.b); if (!v) return section(L, s); const p = on(v.P, s), f = on(v.P, Math.min(v.b, s + 5)), b = on(v.P, Math.max(v.a, s - 5)), dx = f[0] - b[0], dy = f[1] - b[1], r = Math.hypot(dx, dy) || 1; return {E: p[0], N: p[1], tx: dx / r, ty: dy / r}; };
  const cross = (g, s) => { const c = own(s); let q = foot(g.now, c.E, c.N); for (let k = 0; k < 6; k++) { const e = (q.E - c.E) * c.tx + (q.N - c.N) * c.ty; if (Math.abs(e) < .005) break; q = foot(g.now, q.E - e * q.tx * Math.sign(q.tx * c.tx + q.ty * c.ty), q.N - e * q.ty * Math.sign(q.tx * c.tx + q.ty * c.ty)); } return q; };
  D.parallel.forEach((u, k) => {
    if (u.length < 2) return;
    // 一條鄰股可能接著走好幾股，只搬屬於改線那幾組的部分
    const parts = []; u.forEach((p, i) => { const g = gauge(p[4]), v = parts.at(-1); if (v && v.g === g) v.b = (u[i + 1] ?? p)[3]; else parts.push({g, a: p[3], b: (u[i + 1] ?? p)[3]}); });
    const src = body.v.parallel[k], at = s => lerp(u, s), mine = parts.flatMap(v => { const range = v.g && v.b - v.a > 1 && active(v.g, v.a, v.b, at); return range ? [{g: v.g, a: range[0], b: range[1], P: resample(range, at, s => { const c = cross(v.g, s); return [c.E, c.N]; })}] : []; });
    if (!mine.length) return;
    for (const v of mine) for (const p of src) if (p[3] >= v.a - .02 && p[3] <= v.b + .02) { const q = on(v.P, p[3]); p[0] = round(q[0], 100); p[1] = round(q[1], 100); }
    const type = s => { let i = find(u, s, 3); return u[Math.min(u.length - 1, i)][4]; };
    D.parallel[k] = [...u.filter(p => !mine.some(v => p[3] >= v.a - .02 && p[3] <= v.b + .02)), ...mine.flatMap(v => v.P.map(p => [round(p[0], 1000), round(p[1], 1000), round(p[2], 1000), round(p[3], 100), type(p[3])]))].sort((p, q) => p[3] - q[3]);
  });
  (D.notes ??= []).push({kind: 'realign', groups: moved.map(v => [round(v.a, 10), round(v.b, 10)])});
  save(line); save(body); save(bend);
}
process.exitCode = CHECK && left ? 1 : 0;
