#!/usr/bin/env node
// 林鐵換表：替 data/afr_schedule_dense.json 的 periods 補派車計畫，寫回 rail-3d/physical/dispatch.json。
// 股道借既有計畫的路徑（同 plan-binding 的模板規則），不重解全網；只在其中一份表開行的計畫標 from／until，
// 兩份表時刻相同的班共用一筆、不標。重跑結果相同。班表先重產（scripts/build_afr.mjs）再跑這支。
import fs from 'node:fs';
import { createPlanBinding, physicalTrainKey, physicalStopSignature } from '../rail-3d/physical/plan-binding.js';
import { runInContext } from 'node:vm';
import { makeSandbox } from './build_run_profiles.mjs';
import { createRouteRuntime } from '../rail-3d/physical/route-runtime.js';

const FILE = 'rail-3d/physical/dispatch.json', read = f => JSON.parse(fs.readFileSync(f));
const dispatch = read(FILE), geometry = createRouteRuntime(read('rail-3d/physical/network.json'), null), sch = read('data/afr_schedule_dense.json');
const before = day => new Date(Date.parse(day + 'T00:00:00Z') - 86400e3).toISOString().slice(0, 10);
const period = sch.periods.find(p => p.from);
if (!period) throw new Error('班表沒有還沒生效的 periods');
// 先拿掉上一次補的，模板只用原本的計畫。
for (const [k, p] of Object.entries(dispatch.plans)) if (k.startsWith('afr_sched:')) { if (p.from) delete dispatch.plans[k]; else delete p.until; }
const own = t => ({ ...t, sys: 'afr_sched', stops: t.stops.map(s => ({ ...s })) }), keys = new Set(sch.trains.map(t => physicalTrainKey(own(t))));
const bind = createPlanBinding(dispatch, { canJoin: geometry.joinable, canReverse: geometry.stationReversal });
const added = [], kept = new Set();
// 通過站的時刻由前端的行車曲線算，停靠簽章要用算過的那一份。
const roster = period.trains.map(own), ctx = makeSandbox('index.html');
ctx.trains = roster; ctx.lines = read('data/afr.json').lines; runInContext('assignSchedShapePathsFor(trains, lines)', ctx);
for (const tr of roster) {
  const key = physicalTrainKey(tr), exact = dispatch.plans[key];
  if (exact?.stopSignature === physicalStopSignature(tr)) { kept.add(key); continue; }
  if (exact) throw new Error('新舊表同鍵但中途時刻不同，一個鍵放不下兩份：' + key);
  const b = bind(tr); if (!b) throw new Error('借不到股道：' + key);
  added.push([key, { pathIds: b.plan.pathIds, departureHolds: tr.stops.map(() => 0), officialDelaySec: 0, holds: tr.stops.map(() => ({ arrival: 0, departure: 0 })), stopSignature: physicalStopSignature(tr), from: tr.from || period.from }, b.sourceKeys || b.sourceKey]);
}
for (const key of keys) if (!kept.has(key) && dispatch.plans[key]) dispatch.plans[key].until = before(period.from);
for (const [key, plan, source] of added) { dispatch.plans[key] = plan; console.log(key, '←', String(source)); }
fs.writeFileSync(FILE, JSON.stringify(dispatch));
console.log(`新增 ${added.length} 筆、共用 ${kept.size} 筆、舊表專用 ${[...keys].length - kept.size} 筆`);
