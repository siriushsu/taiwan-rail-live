#!/usr/bin/env node
// 列車視角與開列車的臺鐵高雄地下段（新左營以南到鳳山以東）：軌面高換成有引道的縱斷面。
// 原本兩個洞口都跟地面一樣高，進洞以後才往下掉；改成從引道頂一路下坡進洞，車站是平的，兩個方向、兩股、高雄站兩條線都同高。
// 蘇澳到蘇澳新也用同一套：原本的軌面高照地形推，把跨在軌道上面的路面當成軌面，3.2 公里上上下下三次、兩個方向還不一樣高；北迴線只改蘇澳新站這一端，接到同一個高度。
// 高度在 scripts/fixtures/ride-khh-grade.json、ride-suao-grade.json（來源與哪些是推的也寫在那裡）。平面位置、里程、股道型別不變，只有豎曲線那幾段補點。
// 改的檔：runtime 的 lines、physical、modules/curves/data/js，以及臺南地面版 ground/ 底下的同名檔。
// 之後要照順序重跑：build_ride_joints.mjs、build_ride_main_tracks.mjs、patch_ride_khh.mjs --write、patch_ride_ports.mjs --write、build_drive_track.mjs、build_ride_marks.mjs、build_line_offline.mjs。
// 用法：node scripts/build_ride_khh_grade.mjs [--check]   --check 只檢查：有檔還沒換就回 1。可以重複跑。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {PLAN, SUAO, curves, height} from './lib/khh-grade.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), BASE = ROOT + '/ride/tra/runtime/', CHECK = process.argv.includes('--check');
const GRID = 10;   // 豎曲線裡每 10 m 一點：弦離弧 3 mm
const round = (v, k) => Math.round(v * k) / k, mix = (a, b, f) => a + (b - a) * f;
const parse = (file, mark) => { const t = fs.readFileSync(file, 'utf8'), i = t.indexOf(mark) + mark.length; return {file, head: t.slice(0, i), v: JSON.parse(t.slice(i).trim().replace(/;$/, ''))}; };
const open = (dir, id) => { const g = dir ? BASE + 'ground/' : BASE; return {line: parse(`${g}lines/${id}.js`, 'window.railPath='), body: parse(`${g}physical/${id}.js`, 'window.railPhysical='), bend: parse(`${g}${dir ? 'curves' : 'modules/curves/data/js'}/${id}.js`, `["${id}"]=`)}; };
const win = {location: {search: ''}, document: {baseURI: 'http://x/', currentScript: null}, URL, URLSearchParams, console}; win.window = win; win.globalThis = win;
vm.createContext(win); vm.runInContext(fs.readFileSync(BASE + 'modules/curves/curve90.js', 'utf8'), win);

// 某一點在 line 這條線的里程
const onto = (line) => { const grid = new Map, key = (x, y) => `${Math.floor(x / 100)},${Math.floor(y / 100)}`;
  for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 50); for (let k = 0; k <= n; k++) { const q = key(mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (!grid.has(q)) grid.set(q, new Set); grid.get(q).add(i); } }
  return ([x, y]) => { let best = {d: 60}; const X = Math.floor(x / 100), Y = Math.floor(y / 100);
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const i of grid.get(`${X + u},${Y + v}`) ?? []) { const a = line[i - 1], b = line[i], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (d < best.d) best = {d, s: mix(a[3], b[3], t)}; }
    return best.s; }; };

let stale = 0;
for (const [kind, zone] of [['khh-grade', PLAN.north], ['khh-grade', PLAN.south], ['suao-grade', SUAO.yilan], ['suao-grade', SUAO.north]]) {
  const master = open('', zone.line).bend.v, side = Math.sign(zone.own[1] - zone.own[0]), bends = curves(zone.pvi).filter(c => c.half > 0), end = master.p.at(-1)[3];
  // 只拿要改的那一截比位置，里程用它的；own 是從「照原本」漸變到「照新縱斷面」的範圍
  const lo = side > 0 ? zone.own[0] - 200 : 0, hi = side > 0 ? end : zone.own[0] + 200, s = onto(master.p.filter(p => p[3] >= lo && p[3] <= hi));
  const weight = m => { const f = Math.max(0, Math.min(1, (m - zone.own[0]) / (zone.own[1] - zone.own[0]))); return f * f * (3 - 2 * f); };
  const curved = (a, b) => bends.some(c => Math.max(a, b) > c.s - c.half && Math.min(a, b) < c.s + c.half);
  // place 給 (前一點, 後一點, 比例) 回傳補的點；unit 是高度的精度
  const lay = (list, unit, place) => { const M = list.map(s), out = [];
    list.forEach((p, i) => {
      const m = M[i], q = list[i - 1], k = M[i - 1];
      if (q && m !== undefined && k !== undefined && curved(k, m)) for (let n = Math.ceil((p[3] - q[3]) / GRID - .01), j = 1; j < n; j++) { const v = place(q, p, j / n); out.push([v[0], v[1], round(mix(v[2], height(zone.pvi, s(v)), weight(s(v))), unit), v[3], q[4]]); }
      const w = m === undefined ? 0 : weight(m); out.push(w ? [p[0], p[1], round(mix(p[2], height(zone.pvi, m), w), unit), ...p.slice(3)] : p);
    }); return out; };
  const chord = (xy, unit) => (a, b, f) => [round(mix(a[0], b[0], f), xy), round(mix(a[1], b[1], f), xy), mix(a[2], b[2], f), round(mix(a[3], b[3], f), unit)];
  for (const id of [zone.line, zone.back]) for (const dir of ['', 'ground']) {
    if (dir && !fs.existsSync(`${BASE}ground/lines/${id}.js`)) continue;
    const {line, body, bend} = open(dir, id), D = bend.v;
    if ((D.notes ?? []).some(n => n.kind === kind)) continue;
    stale++; if (CHECK) { console.log('還沒換', dir, id); continue; }
    const at = win.curve90.curve({...D, p: D.p.map(p => [...p])}), arc = (a, b, f) => { const u = round(mix(a[3], b[3], f), 100), v = at(u, u); return [round(v[0], 1e4), round(v[1], 1e4), v[2], u]; };
    const before = [line.v.length, D.p.length];
    line.v = lay(line.v, 100, chord(100, 100));
    for (const k of ['p', 'c']) D[k] = lay(D[k], 1000, arc);
    const touch = v => v.some(p => s(p) !== undefined);
    body.v.parallel = body.v.parallel.map(v => touch(v) ? lay(v, 100, chord(100, 100)) : v);
    D.parallel = D.parallel.map(v => touch(v) ? lay(v, 1000, chord(1000, 100)) : v);
    D.source = {n: line.v.length, sum: round(line.v.reduce((t, v) => t + v[0] + v[1] + (v[2] || 0) + v[3], 0), 100)};
    D.parallelSource = body.v.parallel.map(v => v.length);
    (D.notes ??= []).push({kind});
    for (const o of [line, body, bend]) fs.writeFileSync(o.file, o.head + JSON.stringify(o.v) + ';\n');
    console.log(dir || '現行', id, `線路 ${before[0]}→${line.v.length} 點，磨順 ${before[1]}→${D.p.length} 點`);
  }
}
console.log(CHECK ? `${stale} 份還沒換` : `換了 ${stale} 份`);
if (CHECK && stale) process.exitCode = 1;
