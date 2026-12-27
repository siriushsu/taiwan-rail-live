#!/usr/bin/env node
// 列車視角與開列車的臺南段有兩個版本：
//   地下＝2026-10-17 通車後，預設。大橋南方約 455 m 下引道，經臺南地下站，到臺南南方約 4.4 km 出地面。
//   地面＝2026-10-16 以前，存在 ride/tra/runtime/ground/，網址帶 tainan=ground 才載入。
// 這支把縱貫線南段兩個方向的線形換成地下版：本線取 scripts/fixtures/ride-tainan-underground.json，對向正線照另一個方向的本線放。
// 換的範圍以外每一點、每個里程都不變，各站里程只有臺南換成地下站的停車點；鄰股條數與序號不變（場景包用序號認股道）。
// 引道 2.5% 下坡、洞口軌面低 7.5 m 是依隧道斷面推估，官方沒有公布縱斷面。
//
//   node scripts/build_ride_tainan.mjs [--raw <資料夾>]
//     第一次跑會把現在的線形存成地面版。--raw 指定磨順前的曲線檔，接著要跑
//     smooth_ride_lines.mjs tra-west-south- → spread_ride_parallels.mjs → 本支 --seal，再照台鐵重做順序往下。
//   node scripts/build_ride_tainan.mjs --seal
//     磨順會重新取點，臺南段以外差不到 1 公釐；把那些點換回地面版（也就是原本）的，其他路段才一個位元都不變。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {find} from './lib/ride-map-yards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), BASE = ROOT + '/ride/tra/runtime/', GROUND = BASE + 'ground/';
const RAW = process.argv.includes('--raw') ? process.argv[process.argv.indexOf('--raw') + 1] : null;
const SRC = JSON.parse(fs.readFileSync(ROOT + '/scripts/fixtures/ride-tainan-underground.json', 'utf8')), IDS = Object.keys(SRC);
const FILES = {lines: 'lines/', physical: 'physical/', curves: 'modules/curves/data/js/'};
const GRID = 10, EASE = 60;   // 對向正線每 10 m 一點；接點前後 60 m 收掉幾公分的差
const round = (v, k) => Math.round(v * k) / k;
const at = (p, s) => { const i = Math.min(p.length - 2, find(p, s, 3)), a = p[i], b = p[i + 1], f = (s - a[3]) / (b[3] - a[3] || 1); return [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * f); };
const parse = (file, mark) => { const t = fs.readFileSync(file, 'utf8'), i = t.indexOf(mark) + mark.length; return {head: t.slice(0, i), v: JSON.parse(t.slice(i).trim().replace(/;$/, ''))}; };
const save = (file, o) => fs.writeFileSync(file, o.head + JSON.stringify(o.v) + ';\n');

for (const [kind, dir] of Object.entries(FILES)) for (const id of IDS) {
  fs.mkdirSync(GROUND + kind, {recursive: true});
  if (!fs.existsSync(`${GROUND}${kind}/${id}.js`)) fs.copyFileSync(`${BASE}${dir}${id}.js`, `${GROUND}${kind}/${id}.js`);
}
const L = Object.fromEntries(IDS.map(id => [id, {src: SRC[id],
  line: parse(`${GROUND}lines/${id}.js`, 'window.railPath='), body: parse(`${GROUND}physical/${id}.js`, 'window.railPhysical='),
  bend: parse(RAW ? path.join(RAW, id + '.js') : `${GROUND}curves/${id}.js`, `["${id}"]=`)}]));

if (process.argv.includes('--seal')) {
  const keep = (a, b, {lo, hi}) => [...b.filter(p => p[3] < lo), ...a.filter(p => p[3] >= lo && p[3] <= hi), ...b.filter(p => p[3] > hi)];
  for (const id of IDS) { const src = SRC[id], file = `${BASE}modules/curves/data/js/${id}.js`, now = parse(file, `["${id}"]=`), was = parse(`${GROUND}curves/${id}.js`, `["${id}"]=`).v, D = now.v;
    for (const k of ['p', 'c']) D[k] = keep(D[k], was[k], src);
    D.parallel = D.parallel.map((u, i) => keep(u, was.parallel[i], src)); save(file, now); console.log(id, `本線 ${D.p.length} 點，範圍外照原本`); }
  process.exit();
}

// 本線
for (const {src, line, bend} of Object.values(L)) {
  line.v = [...line.v.filter(p => p[3] < src.from - .01), ...src.path, ...line.v.filter(p => p[3] > src.to + .01)];
  const D = bend.v, old = D.p;
  const blend = p => { const f = Math.min(1, (p[3] - src.lo) / EASE, (src.hi - p[3]) / EASE), o = at(old, p[3]); return [...[0, 1, 2].map(k => round(o[k] + (p[k] - o[k]) * f, k < 2 ? 1e4 : 1e3)), p[3], p[4]]; };
  for (const k of ['p', 'c']) D[k] = [...D[k].filter(p => p[3] < src.lo), ...src[k].map(blend), ...D[k].filter(p => p[3] > src.hi)];
}
// 對向正線：在本線的橫斷面上，取另一個方向本線的交點。依序換掉原來那五條，條數不變
const WAYS = {'tra-west-south-a': [141, 'tra-west-south-b'], 'tra-west-south-b': [28, 'tra-west-south-a']};
for (const [id, [first, other]] of Object.entries(WAYS)) {
  const {src, line, body, bend} = L[id], P = body.v, D = bend.v, O = L[other], N = P.parallel.length;
  const type = t => { let i = P.types.findIndex(v => v.way === t.way && v.kind === t.kind); if (i < 0) { i = P.types.length; P.types.push(t); } return i; };
  P.runs = [...P.runs.filter(r => r[0] < src.from).map(r => [r[0], Math.min(r[1], src.from), ...r.slice(2)]), ...src.runs.map(([a, b, t]) => [a, b, type(t), 0]), ...P.runs.filter(r => r[1] > src.to).map(r => [Math.max(r[0], src.to), ...r.slice(1)])];
  const cross = s => { const p = at(D.p, s), f = at(D.p, s + 5), b = at(D.p, s - 5), x = f[0] - b[0], y = f[1] - b[1]; let best = null;
    for (let i = 1; i < O.bend.v.p.length; i++) { const a = O.bend.v.p[i - 1], c = O.bend.v.p[i]; if (Math.abs(a[0] - p[0]) + Math.abs(a[1] - p[1]) > 120) continue; const u = (a[0] - p[0]) * x + (a[1] - p[1]) * y, v = (c[0] - p[0]) * x + (c[1] - p[1]) * y; if (u * v > 0 || u === v) continue;
      const t = u / (u - v), q = [0, 1, 2, 3].map(k => a[k] + (c[k] - a[k]) * t), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!best || d < best.d) best = {d, q}; }
    return best?.q; };
  // 兩個方向對開：本線往前走，另一個方向的里程一路變小，依序是接點外、引道、隧道、引道、接點外
  const own = s => O.src.runs.find(([a, b]) => s >= a && s <= b)[2], tunnel = O.src.runs.find(r => r[2].kind === 2);
  const five = [0, 1, 2, 3, 4].map(k => [D.parallel[first + k], P.parallel[first + k]]), begin = five[0][1][0], end = five[4][1].at(-1), list = [[], [], [], [], []];
  for (let s = Math.max(src.lo, begin[3]); s <= Math.min(src.hi, end[3]); s += GRID) {
    const q = cross(s), o = q?.[3]; if (!q) throw Error(`${id} ${s} 找不到對向正線`);
    const g = o > O.src.to ? 0 : o > tunnel[1] ? 1 : o >= tunnel[0] ? 2 : o >= O.src.from ? 3 : 4;
    list[g].push([...q.slice(0, 3), s, g === 0 ? begin[4] : g === 4 ? end[4] : type(own(o))]);
  }
  // 下一條從這一條的終點接著走，中間不留縫
  list.forEach((v, i) => { const next = list[i + 1]?.[0]; if (next) v.push([...next.slice(0, 3), next[3] - .2, v.at(-1)[4]]); });
  list.forEach((v, i) => [1000, 100].forEach((k, j) => {
    const mine = v.map(p => [round(p[0], k), round(p[1], k), round(p[2], k), round(p[3], 100), p[4]]);
    [D, P][j].parallel[first + i] = [...i ? [] : five[0][j].filter(p => p[3] < mine[0][3] - .01), ...mine, ...i < 4 ? [] : five[4][j].filter(p => p[3] > mine.at(-1)[3] + .01)];
  }));
  if (P.parallel.length !== N) throw Error('鄰股條數變了');
  D.source.n = line.v.length; D.source.sum = round(line.v.reduce((t, v) => t + v[0] + v[1] + (v[2] || 0) + v[3], 0), 100); D.parallelSource = P.parallel.map(v => v.length);
  (D.notes ??= []).push({kind: 'tainan-underground', from: src.from, to: src.to});
  console.log(id, `${line.v.length} 點，對向正線`, P.parallel.slice(first, first + 5).map((v, i) => `${first + i}:${v[0][3]}→${v.at(-1)[3]}（${P.types[v.at(-1)[4]].way}）`).join(' '));
}
// 站里程：臺南換成地下站的停車點，其餘不動
{ const file = BASE + 'catalog.js'; let t = fs.readFileSync(file, 'utf8'); for (const {src} of Object.values(L)) t = t.replace(`{"name":"臺南","code":"4220","s":${src.station.old},`, `{"name":"臺南","code":"4220","s":${src.station.s},`); if (Object.values(L).some(({src}) => !t.includes(`"code":"4220","s":${src.station.s},`))) throw Error('目錄裡的臺南站里程對不上'); fs.writeFileSync(file, t); }
for (const [id, {line, body, bend}] of Object.entries(L)) { save(`${BASE}lines/${id}.js`, line); save(`${BASE}physical/${id}.js`, body); save(`${BASE}modules/curves/data/js/${id}.js`, bend); }
