#!/usr/bin/env node
// 列車視角的月台：旁邊股道太近時，月台被擠到淨寬不足，主程式會直接報錯，那班車就進不了車窗。
// 停車點離車窗的站點太遠時月台會跟著挪，所以照整天每一班車的停車點與實際走行逐一重算，任何一站會報錯就不通過。
//
//   node scripts/dump_tra_day_positions.mjs …      先匯出整天的地圖位置
//   node scripts/verify_ride_platforms.mjs <匯出夾> <日期…>
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCab, loadPlatforms, project, readJoints, readMapYards, readYards, tm2} from './lib/ride-map-yards.mjs';
import {readDay, tripMaker, loadMap, dayRuns} from './lib/ride-map-day.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), [dir, ...dates] = process.argv.slice(2);
if (!dir || !dates.length || process.argv.some(a => a.startsWith('--'))) { console.error('用法見檔首'); process.exit(2); }
const FAR = 60, REACH = 500;   // FAR 同 ride/tra/runtime/trip/feed.mjs：停車點離站點超過這麼遠，月台才搬過去。REACH 以外就不是這一站的停車點
const mod = f => import(ROOT + '/ride/tra/runtime/trip/' + f), {around} = await mod('joint.mjs'), {steer} = await mod('feed.mjs'), {compile} = await mod('c15m-model.mjs');
const M = await loadMap(ROOT), cab = loadCab(ROOT), joints = readJoints(ROOT), make = tripMaker(ROOT), plan = loadPlatforms(ROOT), catalog = [...cab.lines.values()], routes = {yards1221: readYards(ROOT), yardsMap: readMapYards(ROOT + '/ride/tra/yards-map.js')};
const stops = new Map(), paths = new Map(), seen = new Set(), moved = new Set(); let bad = 0;
// 一條路線上每個停車點的平面座標
const stopsOf = id => { let v = stops.get(id); if (!v) { const r = M.route(id); stops.set(id, v = Array.from(r.offsets, m => tm2(...r.path.at(Math.max(0, Math.min(r.path.length - .01, m))).coordinate))); } return v; };
const pathOf = id => { let v = paths.get(id); if (!v) paths.set(id, v = JSON.parse(fs.readFileSync(ROOT + '/ride/tra/runtime/lines/' + id + '.js', 'utf8').slice('window.railPath='.length).replace(/;\s*$/, ''))); return v; };
for (const date of dates) {
  const J = readDay(dir, date), runs = dayRuns(J, M);
  for (const O of J.trains) {
    const {plan: trip, legs} = make(O); if (!O.count || !legs.length) continue;
    const check = (i, k, d) => {
      const {line, leg} = legs[i], ends = around(joints, legs, i), key = `${ends.id} ${k} ${Math.round(d)}`; if (seen.has(key)) return; seen.add(key); if (d) moved.add(key);
      const p = plan(line, leg, routes, ends, k ? [0, d] : [d, 0])[k], w = p.widths(); if (!p.code || w.center >= 1 && w.count >= 6) return;
      bad++; console.log(`進不了  ${date} ${O.no}次 ${ends.id} ${p.name}：月台中心只剩 ${w.center.toFixed(2)} m（${w.count} 格），月台挪了 ${d.toFixed(0)} m`);
    };
    // 1. 派到的每個停車點
    const used = new Set(); for (let k = 0; k < O.count; k++) used.add(J.at(O, k).route); const points = [...used].flatMap(i => stopsOf(J.routes[i]));
    legs.forEach(({line, leg}, i) => [leg, leg + 1].forEach((at, k) => {
      const L = cab.line(line), {s} = L.stations[at], c = L.at(s);
      for (const [E, N] of points) { if (Math.hypot(E - c[0], N - c[1]) > REACH) continue; const q = project(L, E, N, s, 800), d = q.s - s; if (q.d <= 60 && Math.abs(d) <= REACH && !L.stations.some(o => Math.abs(q.s - o.s) < Math.abs(d) - 1)) check(i, k, Math.abs(d) > FAR ? d : 0); }
    }));
    // 2. 派車表沒有的站與通過的站，照走行曲線上那一刻的位置。那一刻沒有紀錄可取的（誤點一跳，車直接換到下一段）不算
    const model = compile(trip, catalog, new URLSearchParams({line: legs[0].line, stop: legs[0].leg})), road = steer(model, model.parts.map(p => pathOf(p.line)), joints);
    for (const run of new Set([0, .25, .5, .75, 1].map(f => runs.at(O, J.at(O, Math.min(O.count - 1, Math.floor(O.count * f))).sec)).filter(Boolean))) {
      road.follow(run); const known = sec => run.t.some(t => Math.abs(t - sec) <= 10);
      for (const l of model.legs) [l.a.depSec, l.b.arrSec].forEach((sec, k) => { if (l.seat[k] && known(sec)) check(l.index, k, l.seat[k]); });
    }
  }
}
console.log(`${seen.size} 種月台位置（跟著停車點挪的 ${moved.size} 種），會讓車窗打不開的 ${bad} 種`); console.log(bad ? '未通過' : '通過'); process.exitCode = bad ? 1 : 0;
