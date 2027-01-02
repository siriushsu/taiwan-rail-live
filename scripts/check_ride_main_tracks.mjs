// node scripts/check_ride_main_tracks.mjs [線頭]
// 台鐵車窗（列車視角、開列車共用）走的股道，要跟地圖派車表同方向的班次一致。
// 停站那一股、站間每 10 公尺的那一股，地圖上至少要有三分之一／七分之一的班次這樣走；不一致又有理由的列在 KNOWN。
// 修法：scripts/build_ride_main_tracks.mjs 的 CHAIN 加一列。汐止、松山停 2B 與瑞芳停 1B 待避的班次（station-tracks.mjs 的 xizhiYields、songshanYields、ruifangYields）要跟派車表逐班相同。
// 股道資料 © OpenStreetMap contributors，ODbL
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCab, loadPlatforms, loadNetwork, readJoints, readYards, readMapYards} from './lib/ride-map-yards.mjs';
import {withDirectionalTracks} from '../rail-3d/physical/directional-tracks.js';
import {withVerifiedSidings} from '../rail-3d/physical/verified-sidings.js';
import {around} from '../ride/tra/runtime/trip/joint.mjs';
import {ruifangYields, songshanYields, xizhiYields} from '../ride/tra/runtime/trip/station-tracks.mjs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), json = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'rail-3d/physical', f)));
const STOP = .34, RUN = .15, LONG = 200, NEAR = 900;
// 看過影像或月台用途表，兩邊各有根據，不改車窗的
const KNOWN = {
  'tra-coast-a/大甲': '三股都靠得到月台，車窗停第一月台',
  'tra-coast-a/日南': '進站後是同一股，渡線的位置差兩百公尺',
  'tra-coast-b/白沙屯': '月台用途表平常停 1B',
  'tra-jiji-a/車埕': '終點站，車窗停的那一股地圖的路網沒有',
  'tra-mountain-a/三義': '依月台用途表',
  'tra-mountain-b/成功': '依月台用途表停 1B',
  'tra-yilan-a/四腳亭': '依月台用途表停 1B',
  'tra-north-link-b/永樂': '單線交會站，兩股照當班交會調度',
  'tra-south-link-a/枋山': '一天只有四班，兩股都停過',
  'tra-south-link-b/加祿': '一天只有三班，兩股都停過',
  'tra-south-link-b/臺東': '終點站，同一座島式月台的兩側',
  'tra-taitung-b/臺東': '終點站，同一座島式月台的兩側',
  'tra-taitung-b/瑞穗': '兩條正線各有月台，往北往南都有走東、走西的影片',
  'tra-west-north-a/汐科': '同一條正線分段編號，兩邊站中心差三百公尺',
  'tra-west-north-b/汐科': '同一條正線分段編號，兩邊站中心差三百公尺',
};
const z = s => s.replaceAll('臺', '台'), only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const pack = withVerifiedSidings(withDirectionalTracks(json('network.json'))), net = await loadNetwork(ROOT), halts = new Map(), legs = new Map();
const WAITS = [['汐止', '汐科', '395582867', xizhiYields, new Map()], ['松山', '台北', '574543348', songshanYields, new Map()],
  ['瑞芳', '猴硐', '313511063', ruifangYields, new Map()]];   // 站、前站、待避股、車窗那份名單、派車表讀到的
const at = n => new Set((net.nodes.get(String(n)) || []).map(x => String(x[0])));
const count = (map, key, ways) => { const o = map.get(key) || map.set(key, {n: 0, w: new Map()}).get(key); o.n++; for (const w of ways) o.w.set(w, (o.w.get(w) || 0) + 1); };
for (const [key, p] of Object.entries(json('dispatch.json').plans)) {
  if (!key.startsWith('tra_sched:')) continue;
  const calls = JSON.parse(p.stopSignature), names = calls.map(c => z(c[0].slice(10))), ends = p.pathIds.map(id => pack.paths[id]);
  if (calls.length !== ends.length + 1) continue;
  names.forEach((name, i) => { if (i && i < names.length - 1 && !(calls[i][2] > calls[i][1])) return; count(halts, [names[i - 1] || '', name, names[i + 1] || ''].join('|'), at(i < ends.length ? ends[i]?.from : ends[i - 1]?.to)); });
  for (const [here, before, way, , found] of WAITS) { const x = names.indexOf(here); if (x > 0 && x < names.length - 1 && names[x - 1] === before && calls[x][2] > calls[x][1] && ends[x - 1]?.walk.some(([w]) => String(pack.ways[w]?.id) === way)) found.set(key.split(':')[1], calls[x][2] / 60); }
  ends.forEach((e, i) => count(legs, names[i] + '|' + names[i + 1], new Set((e?.walk || []).map(([w]) => String(pack.ways[w]?.id)))));
}
if (legs.size < 400) throw new Error('派車表只讀到 ' + legs.size + ' 個區間');
// 離某一點最近的股道
const G = 50, grid = new Map();
for (const w of net.ways.values()) for (let i = 1; i < w.xy.length; i++) {
  const a = w.xy[i - 1], b = w.xy[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 25) || 1, seen = new Set();
  for (let k = 0; k <= n; k++) { const c = [Math.floor((a[0] + (b[0] - a[0]) * k / n) / G), Math.floor((a[1] + (b[1] - a[1]) * k / n) / G)].join(); if (!seen.has(c)) { seen.add(c); (grid.get(c) || grid.set(c, []).get(c)).push([String(w.id), a, b]); } }
}
function nearest([E, N], max) {
  const out = new Map(), cx = Math.floor(E / G), cy = Math.floor(N / G);
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [w, a, b] of grid.get([cx + i, cy + j].join()) || []) {
    const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((E - a[0]) * x + (N - a[1]) * y) / (x * x + y * y || 1))), d = Math.hypot(a[0] + x * t - E, a[1] + y * t - N);
    if (d < max && d < (out.get(w) ?? 9)) out.set(w, d);
  }
  return [...out].sort((p, q) => p[1] - q[1]);
}
const cab = loadCab(ROOT), joints = readJoints(ROOT), make = loadPlatforms(ROOT, {scene: true}), yards = {yards1221: readYards(ROOT), yardsMap: readMapYards(path.join(ROOT, 'ride/tra/yards-map.js'))};
const ids = fs.readdirSync(path.join(ROOT, 'ride/tra/runtime/lines')).map(f => f.slice(0, -3)).filter(id => !only.length || only.some(o => id.startsWith(o))).sort();
const bad = [], used = new Set(); let stops = 0, runs = 0;
const fault = (id, name, text) => { const key = id + '/' + name; if (KNOWN[key]) used.add(key); else bad.push(`${id} ${name} ${text}`); };
const top = o => [...o.w].sort((p, q) => q[1] - p[1]).slice(0, 2).map(([w, c]) => `${w}（${c}/${o.n}）`).join('、');
for (const id of ids) {
  const st = cab.line(id).stations, route = st.slice(1).map((_, i) => ({line: id, leg: i, index: i, serviceNo: 'drive', a: {stop: true}, b: {stop: true}}));
  let last = null;
  for (let i = 0; i < st.length - 1; i++) {
    const t = make(id, i, yards, around(joints, route, i)).trip, head = t.position(0);
    if (last && Math.hypot(head[0] - last[0], head[1] - last[1]) > .05) bad.push(`${id} ${st[i].name} 前後兩段接不起來，差 ${Math.hypot(head[0] - last[0], head[1] - last[1]).toFixed(2)} 公尺`);
    last = t.position(t.length);
    for (const [k, p] of i === st.length - 2 ? [[i, head], [i + 1, last]] : [[i, head]]) {
      const a = k ? z(st[k - 1].name) : null, b = st[k + 1] ? z(st[k + 1].name) : null, o = {n: 0, w: new Map()};
      for (const [key, v] of halts) { const [p0, n0, q0] = key.split('|'); if (n0 !== z(st[k].name) || a && p0 !== a || b && q0 !== b) continue; o.n += v.n; for (const [w, c] of v.w) o.w.set(w, (o.w.get(w) || 0) + c); }
      if (!o.n) continue; stops++;
      const way = nearest(p, 4)[0]?.[0]; if ((o.w.get(way) || 0) / o.n < STOP) fault(id, st[k].name, `停在 ${way}，地圖上的車停 ${top(o)}`);
    }
    const o = legs.get(z(st[i].name) + '|' + z(st[i + 1].name)); if (!o) continue; runs++;
    let from = null, seen = new Map();
    for (let s = 0; s <= t.length + 10; s += 10) {
      const near = s <= t.length ? nearest(t.position(s), 1.9) : [], off = near.length && Math.max(...near.map(([w]) => o.w.get(w) || 0)) / o.n < RUN;
      if (off) { from ??= s; seen.set(near[0][0], (seen.get(near[0][0]) || 0) + 1); continue; }
      if (from !== null && s - from >= LONG) { const end = s - 10; fault(id, from < NEAR ? st[i].name : t.length - end < NEAR ? st[i + 1].name : `${st[i].name}～${st[i + 1].name}`, `${st[i].name}開出 ${from}～${end} 公尺走 ${[...seen].sort((p, q) => q[1] - p[1])[0][0]}，地圖上沒有車這樣走`); }
      from = null; seen = new Map();
    }
  }
}
for (const key of Object.keys(KNOWN)) if (!used.has(key) && ids.includes(key.split('/')[0])) bad.push(`${key} 已經一致，從 KNOWN 拿掉`);
for (const [here, , , listed, found] of WAITS) for (const no of new Set([...found.keys(), ...Object.keys(listed)])) if (found.get(no) !== listed[no]) bad.push(`${here}待避 ${no}：派車表 ${found.get(no) ?? '不在待避股'}、station-tracks.mjs ${listed[no] ?? '沒有'}`);
if (!stops || !runs) throw new Error('沒有比到任何站');
console.log(`台鐵車窗股道：${ids.length} 條方向、${stops} 個停站、${runs} 個區間，${used.size} 處有理由不同`);
for (const b of bad) console.log('✗ ' + b);
if (bad.length) { console.error(`${bad.length} 處跟地圖派車走的股道不同`); process.exitCode = 1; } else console.log('✓ 都跟地圖派車走同一股');
