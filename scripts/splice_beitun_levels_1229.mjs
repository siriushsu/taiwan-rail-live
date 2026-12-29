// 台中捷運北段補回第二股（extend_beitun_physical.mjs）之後的層位檔：改動前後各完整重算一次，只換進重算結果不同的
// 中捷股道，以及從中捷高架下方穿過的台鐵台中線兩股（交叉淨距是成對解出來的，只換一邊會少幾公分），
// 其餘逐筆保留出貨檔原值（理由同 splice_y_stacked_levels_1225.mjs）。
// 跑法：BEFORE=<改動前路網的輸出> AFTER=<改動後路網的輸出> SHIP=<出貨檔> node scripts/splice_beitun_levels_1229.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
const file = 'rail-3d/physical/level-profiles.json', read = f => JSON.parse(fs.readFileSync(f));
const before = read(process.env.BEFORE), after = read(process.env.AFTER), ship = read(process.env.SHIP);
const ways = new Map(read('rail-3d/physical/metro-network.json').ways.map(w => [String(w.id), w]));
const UNDER = new Set(['442204146', '442204147']); // 台中線，跟文心崇德一帶的中捷高架相交
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const removed = Object.keys(before.entries).filter(id => !after.entries[id]), changed = [], kept = [];
assert(same(before.portals, after.portals), '洞口變了');
for (const id of Object.keys(after.entries)) {
  if (same(before.entries[id], after.entries[id])) continue;
  if (ways.get(id)?.system !== 'tmrt' && !UNDER.has(id)) { kept.push(id); continue; } // 全網求解的尾數，沒有共用節點，保留出貨檔
  assert(!before.entries[id] || same(ship.entries[id], before.entries[id]), `${id} 在出貨檔另有保留解`);
  ship.entries[id] = after.entries[id]; changed.push(id);
}
for (const id of removed) delete ship.entries[id];
for (const id of kept) for (const k of ['offsets', 'values', 'terrainValues', 'flatOffsets'])
  (after.entries[id][k] || []).forEach((v, i) => assert(Math.abs(v - before.entries[id][k][i]) < .001, `${id} ${k} 差超過 1 公釐`));
ship.inputSha256 = after.inputSha256;
ship.incrementalSplice = {baseCommit: 'aee98b4a2', network: '台中捷運北屯總站—四維國小第二股 extend_beitun_physical.mjs', replacedWays: changed, removedWays: removed,
  method: '改動前後各完整重算一次，只換進結果不同的中捷股道與底下相交的台中線兩股；其餘保留出貨檔原值。', previous: ship.incrementalSplice};
fs.writeFileSync(file, JSON.stringify(ship));
console.log({changed, removed, kept});
