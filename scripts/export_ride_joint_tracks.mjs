#!/usr/bin/env node
// 換線車站與線路端點，多數班次在地圖上走的是哪一股：存成 build_ride_joints.mjs 的輸入。
// 地圖改了股道、車站位置或派車之後要重取，再依序跑
//   build_ride_joints.mjs → spread_ride_parallels.mjs → build_ride_map_yards.mjs → verify_ride_map_yards.mjs
//
//   node scripts/export_ride_joint_tracks.mjs <整日匯出夾> <日期…> [--out 檔案]
//
// 整日匯出由 scripts/dump_tra_day_positions.mjs 產生。平日、週六、週日各取一天就夠。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {tm2} from '../ride/tra/runtime/trip/track.mjs';
import {loadCab, loadNetwork, gaps, project} from './lib/ride-map-yards.mjs';
import {readDay, tripMaker, loadMap, dayRuns, spots} from './lib/ride-map-day.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), o = args.indexOf('--out');
const out = o < 0 ? ROOT + '/scripts/fixtures/ride-joint-tracks.json' : args.splice(o, 2)[1], [dir, ...dates] = args;
if (!dir || !dates.length) { console.log('用法：node scripts/export_ride_joint_tracks.mjs <整日匯出夾> <日期…> [--out 檔案]'); process.exit(2); }
const REACH = 1500, STEP = 5, WIDE = 5.4;     // 離站多遠、多密；月台要放得下，隔壁股道至少離這麼遠
const cab = loadCab(ROOT), net = await loadNetwork(ROOT), M = await loadMap(ROOT), make = tripMaker(ROOT), pairs = new Map();
const mix = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], dist = (p, x, y) => Math.hypot(p[0] - x, p[1] - y);

// 折線：離一點最近處的里程、某里程的位置
function polyline(track) {
  const {xy, m} = track, pts = m.map((_, j) => tm2(xy[2 * j], xy[2 * j + 1]));
  return {end: m.at(-1), near([E, N]) {
    let d = Infinity, c = 0;
    for (let j = 0; j + 1 < pts.length; j++) {
      const p = pts[j], q = pts[j + 1], x = q[0] - p[0], y = q[1] - p[1], f = Math.max(0, Math.min(1, ((E - p[0]) * x + (N - p[1]) * y) / (x * x + y * y || 1))), e = Math.hypot(p[0] + x * f - E, p[1] + y * f - N);
      if (e < d) { d = e; c = m[j] + (m[j + 1] - m[j]) * f; }
    }
    return {c, d};
  }, at(c) { let j = 0; while (j < m.length - 2 && m[j + 1] < c) j++; return mix(pts[j], pts[j + 1], (c - m[j]) / (m[j + 1] - m[j] || 1)); }};
}

for (const date of dates) {
  const J = readDay(dir, date), runs = dayRuns(J, M), spot = spots(J, M);
  for (const t of J.trains) {
    const {legs} = make(t); if (!legs.length) continue;
    for (let i = 0; i <= legs.length; i++) {
      // 換線車站；行程頭尾剛好是線路端點的車站也要，端點外沒有線形
      const p = legs[i - 1], q = legs[i], A = p && cab.line(p.line), B = q && cab.line(q.line);
      if (p && q ? p.line === q.line : p ? p.leg !== A.stations.length - 2 : q.leg !== 0) continue;
      const sa = p && A.stations[p.leg + 1].s, sb = q && B.stations[q.leg].s, a = p ? A.at(sa) : B.at(sb), b = q ? B.at(sb) : a;
      // 停在這一站的那一刻（整列車中心離站點最近）
      let hit = null;
      for (let k = 0; k < t.count; k += 5) { const v = J.at(t, k); if (v.stop !== i) continue; const xy = spot(v.route, v.chain), d = Math.min(dist(xy, a[0], a[1]), dist(xy, b[0], b[1])); if (!hit || d < hit.d) hit = {d, sec: v.sec}; }
      const run = hit && hit.d <= 300 && runs.at(t, hit.sec); if (!run) continue;
      const line = polyline(run.track), ca = line.near(a), cb = line.near(b), track = [];
      for (let x = -REACH; x <= REACH; x += STEP) { const c = ca.c + x; track.push(c < 0 || c > line.end ? null : line.at(c)); }
      // 站前後幾處離本線的橫距相同，就是同一股
      const lat = x => { const e = track[(x + REACH) / STEP], [L, s] = x < 0 ? [A, sa] : [B, sb]; return e && L ? project(L, e[0], e[1], s + x, 400).x : NaN; }, sig = [-600, -300, -150, 0, 150, 300, 600].map(x => lat(x).toFixed(0)).join(',');
      const key = `${p ? p.line + '/' + p.leg : ''}>${q ? q.line + '/' + q.leg : ''}`, P = pairs.get(key) || {key, name: (B ? B.stations[q.leg] : A.stations[p.leg + 1]).name, n: 0, groups: new Map()};
      pairs.set(key, P); P.n++; const g = P.groups.get(sig) || {n: 0, no: t.no, date, track, da: ca.d, db: cb.d, shift: cb.c - ca.c}; g.n++; P.groups.set(sig, g);
    }
  }
}

const result = {};
for (const P of [...pairs.values()].sort((a, b) => a.key < b.key ? -1 : 1)) {
  const list = [...P.groups].map(([sig, g]) => {
    const at = x => { const u = (x + REACH) / STEP, i = Math.max(0, Math.min(g.track.length - 2, Math.floor(u))), p = g.track[i], q = g.track[i + 1]; return p && q && mix(p, q, u - i); }, w = [-45, 45].every(at) ? gaps(net, at) : {1: 99};
    return {...g, sig, off: Math.min(g.da, g.db), room: Math.max(w[1], w[-1] ?? 0) >= WIDE};
  }).sort((a, b) => b.room - a.room || (a.off > 1) - (b.off > 1) || b.n - a.n), g = list[0];
  console.log(P.key, P.name, `共 ${P.n} 班、${list.length} 種走法｜選 ${g.no}（${g.date.slice(5)}，${g.n} 班）離前線站點 ${g.da.toFixed(1)}、離後線站點 ${g.db.toFixed(1)}、沿線差 ${g.shift.toFixed(1)}｜${g.sig}`, list.some(v => v.room !== g.room) ? '｜有月台放不下的股道，沒選' : '', '｜其他', list.slice(1, 4).map(v => `${v.no}×${v.n}[${v.sig}]`).join(' '));
  result[P.key] = {name: P.name, train: g.no, date: g.date, n: g.n, of: P.n, from: -REACH, step: STEP, track: g.track.map(p => p && [+p[0].toFixed(2), +p[1].toFixed(2)])};
}
fs.writeFileSync(out, JSON.stringify(result));
console.log(`寫出 ${Object.keys(result).length} 處：${out}`);
