// 重釘 scripts/fixtures/remaining-routes-0913.json 的 afterPlans：F2c（repair_tra_pass_main.mjs）把驗收進路在「驗收站與鄰站以外」
// 的通過站搬回正線之後，閘門 verify_remaining_station_routes.mjs 第一條逐份比 afterPlans 會紅。這支只做這一種重釘：
//   * 只換 pathIds；其餘欄位（stopSignature、holds…）不同就中止。
//   * 四份受保護模板不得有任何不同（fixture 的恆等式 beforePlans===afterPlans）。
//   * 驗收站（changes 的 station）的進站段與出站段不得不同（F2c 不搬驗收站與它前後各一站，這兩段就不會變）。
//   * 例外（2026-12-15，issue #137）：站座標修正清單（scripts/fixtures/tra-station-coord-overrides.json）的站，
//     relocate_physical_station_stops.mjs 把停車點／通過切點從月台外搬回月台。受保護模板與驗收站前後的段只准有這一種不同：
//     新舊路徑的另一端相同，清單站那一端從離清單座標 > maxGapM 的節點換成清單 evidence 的 OSM 停車點。
//   * beforePlans、newPaths、changes、sourceStops、waysSha256 不動；閘門的動態判準（道岔不倒車、進出站不跳、每秒位移）照舊對新進路驗。
//   * 例外（2027-01-02）：--release=車次@站名 先把那一站標成 released，之後它不再算驗收站，派車可以照月台用途換股；
//     那一班與動態判準都還在。只給「當初換股是為了避開的那班車，後來自己改走別股」的站用。
// 用法：node scripts/repin_remaining_routes.mjs <dispatch.json> "<重釘說明，會接在 refreshed 後面>"
//       node scripts/repin_remaining_routes.mjs --release=車次@站名 "<理由>"
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { stationKey } from '../rail-3d/physical/timing.js';
import { restorePhysicalRoutes } from './lib/restore_physical_routes.mjs';
import { distanceM } from '../rail-3d/integration/train-path.js';

const [dispatchFile, note] = process.argv.slice(2);
assert.ok(dispatchFile && note, '用法：node scripts/repin_remaining_routes.mjs <dispatch.json> "<重釘說明>"');
const file = new URL('./fixtures/remaining-routes-0913.json', import.meta.url), proof = JSON.parse(fs.readFileSync(file, 'utf8'));
if (dispatchFile.startsWith('--release=')) {
  const [no, station] = dispatchFile.slice(10).split('@'), hit = proof.changes.filter(c => c.train === no && c.station === station && !c.released);
  assert.equal(hit.length, 1, `驗收名冊裡要正好有一筆 ${no}@${station}`); hit[0].released = note; fs.writeFileSync(file, JSON.stringify(proof)); console.log(`${hit[0].key} ${station} 不再算驗收站`); process.exit(0);
}
const plans = JSON.parse(fs.readFileSync(dispatchFile, 'utf8')).plans, templates = new Set(proof.protectedTemplates), guardedOf = new Map();
for (const c of proof.changes) { const set = guardedOf.get(c.key) || guardedOf.set(c.key, new Set()).get(c.key); if (!c.released) for (const n of c.station.split(/[—→]/)) set.add(stationKey('tra_sched', n)); }
const { g, paths } = restorePhysicalRoutes(JSON.parse(fs.readFileSync(process.env.NETWORK || 'rail-3d/physical/network.json', 'utf8')));
const fixes = JSON.parse(fs.readFileSync(new URL('./fixtures/tra-station-coord-overrides.json', import.meta.url), 'utf8')).stations;
// 第 k 段從 pa 換成 pb，是不是只把清單站那一端搬回月台（names[k]→names[k+1]）
const relocatedOnly = (pa, pb, from, to) => {
  const a = paths[pa], b = paths[pb]; if (!a || !b) return false;
  const moved = (st, o, n) => { const f = fixes.find(f => stationKey('tra_sched', f.name) === st); if (!f) return false; const C = [f.lon, f.lat];
    return distanceM(g.nodes.get(o).coordinate, C) > f.maxGapM && f.evidence.osmStopNodes.includes(n); };
  return (a.from === b.from || moved(from, a.from, b.from)) && (a.to === b.to || moved(to, a.to, b.to)) && (a.from !== b.from || a.to !== b.to);
};
const sameOrRelocated = (key, a, b, names) => {
  assert.equal(b.length, a.length, key + ' 段數不同');
  a.forEach((p, k) => assert.ok(p === b[k] || relocatedOnly(p, b[k], names[k], names[k + 1]), `${key} 第 ${k} 段不同，而且不是清單站的停車點搬遷（${p}→${b[k]}）`));
};
const changed = [];
for (const [key, was] of Object.entries(proof.afterPlans)) {
  const now = plans[key]; assert.ok(now, '派車表少了驗收計畫 ' + key);
  if (templates.has(key)) {
    const { pathIds: a, ...restA } = was, { pathIds: b, ...restB } = now;
    assert.deepEqual(restB, restA, '受保護模板被改了 ' + key); sameOrRelocated(key, a, b, JSON.parse(was.stopSignature).map(x => x[0]));
    if (a.some((p, k) => p !== b[k])) { proof.afterPlans[key] = now; changed.push(`${key}(模板，清單站搬遷)`); }
    continue;
  }
  const { pathIds: a, ...restA } = was, { pathIds: b, ...restB } = now;
  assert.deepEqual(restB, restA, key + ' 除了 pathIds 以外的欄位不同'); assert.equal(b.length, a.length, key + ' 段數不同');
  const names = JSON.parse(was.stopSignature).map(x => x[0]), guard = guardedOf.get(key); assert.ok(guard, key + ' 沒有驗收站');
  names.forEach((n, j) => { if (guard.has(n)) for (const k of [j - 1, j]) if (k >= 0 && k < a.length) assert.ok(b[k] === a[k] || relocatedOnly(a[k], b[k], names[k], names[k + 1]), `${key} 驗收站 ${n} 前後的路徑不同（第 ${k} 段）`); });
  const diff = a.reduce((n, p, k) => n + (p !== b[k] ? 1 : 0), 0);
  if (diff) { proof.afterPlans[key] = now; changed.push(`${key}(${diff})`); }
}
if (!changed.length) { console.log('afterPlans 與派車表相同，不用重釘'); process.exit(0); }
proof.refreshed += ` ${note}（重釘 afterPlans ${changed.length} 份；beforePlans／newPaths／changes／protectedTemplates／sourceStops／waysSha256 不動）`;
fs.writeFileSync(file, JSON.stringify(proof));
console.log(`重釘 afterPlans ${changed.length} 份（計畫鍵(換掉的段數)）：${changed.join('、')}`);
