#!/usr/bin/env node
// 台鐵列車一週內車身蓋過哪些地圖股道、停在哪些停車點：存成 build_ride_map_yards.mjs 與 verify_ride_map_yards.mjs 的輸入。
// 路網加了節點或股道、派車改了之後都要重取（段落用節點序號記，中間插一個道岔後面就全部位移）。
//
//   node scripts/export_ride_used_tracks.mjs <整日匯出夾> <第一天> <最後一天> [--out 檔案]
//
// 整日匯出由 scripts/dump_tra_day_positions.mjs 產生。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readDay, loadMap} from './lib/ride-map-day.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), o = args.indexOf('--out');
const out = o < 0 ? ROOT + '/scripts/fixtures/ride-map-used-tracks-1214-1220.json' : args.splice(o, 2)[1], [dir, from, to] = args;
if (!dir || !from || !to) { console.log('用法：node scripts/export_ride_used_tracks.mjs <整日匯出夾> <第一天> <最後一天> [--out 檔案]'); process.exit(2); }
const M = await loadMap(ROOT), used = new Map(), stops = new Set();
for (let day = Date.parse(from); day <= Date.parse(to); day += 86400000) {
  const date = new Date(day).toISOString().slice(0, 10), J = readDay(dir, date), cover = new Map();
  for (const t of J.trains) {
    let last = null;
    for (let k = 0; k < t.count; k++) {
      const p = J.at(t, k); if (last && last.route === p.route && last.chain === p.chain) continue; last = p;
      let c = cover.get(p.route); if (!c) { const {path: q} = M.route(J.routes[p.route]); cover.set(p.route, c = {d: q.d, n: new Int32Array(q.d.length + 1)}); }
      // 車身兩端各落在哪一段：頭尾之間的每一段都算蓋過
      const seat = s => { let a = 0, b = c.d.length - 1; while (b - a > 1) { const m = a + b >> 1; if (c.d[m] <= s) a = m; else b = m; } return a; };
      c.n[seat(p.chain - t.len / 2)]++; c.n[seat(p.chain + t.len / 2) + 1]--;
    }
  }
  for (const [r, c] of cover) {
    const {edges, offsets, path: q} = M.route(J.routes[r]); let on = 0;
    for (const m of offsets) stops.add(q.at(Math.max(0, Math.min(q.length - .01, m))).coordinate.slice(0, 2).map(v => +v.toFixed(6)).join());
    for (let i = 0; i < edges.length; i++) { on += c.n[i]; if (!on) continue; const [, way, j] = edges[i].edgeId.match(/^(.*):(\d+)$/); if (!used.has(way)) used.set(way, new Set()); used.get(way).add(+j); }
  }
  console.log(date, `${J.trains.length} 班、${J.routes.length} 條路線，累計 ${used.size} 股、${stops.size} 個停車點`);
}
const ways = {};
for (const way of [...used.keys()].sort((a, b) => a.localeCompare(b, 'en', {numeric: true}))) {
  const rows = []; for (const j of [...used.get(way)].sort((a, b) => a - b)) if (rows.length && rows.at(-1).at(-1) === j - 1) rows.at(-1)[1] = j; else rows.push([j]);
  ways[way] = rows;
}
// 一股一行，重產時看得出哪幾股變了
const note = `${from} 至 ${to} 台鐵重播中，車身實際蓋過的地圖股道段（第幾段，從 0 起，含頭含尾），以及用到的停車點（經緯度）。由 export_ride_used_tracks.mjs 產生。`;
fs.writeFileSync(out, `{"note":${JSON.stringify(note)},\n"from":"${from}","to":"${to}",\n"ways":{\n${Object.entries(ways).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n')}\n},\n"stops":[\n${[...stops].sort().map(v => `[${v}]`).join(',\n')}\n]}\n`);
console.log(`寫出 ${Object.keys(ways).length} 股、${stops.size} 個停車點：${out}`);
