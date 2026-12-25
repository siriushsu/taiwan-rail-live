// 環狀線中和—中原上下疊（lib/stacked_viaducts.mjs）之後的層位檔：同一支建置程式在「沒有名單」與「有名單」各完整重算一次，
// 只把兩次結果不同的環狀線股道換進出貨檔，其餘逐筆保留出貨檔原值（理由同 splice_tainan_south_separation_1217.mjs）。
// 跑法：BEFORE=<沒有名單的輸出> AFTER=<有名單的輸出> node scripts/splice_y_stacked_levels_1225.mjs
//   build_rail_levels 只寫 rail-3d/physical/level-profiles.json；兩次各跑完另存，出貨檔還原後再跑本支。
import fs from 'node:fs';
import assert from 'node:assert/strict';
const file = 'rail-3d/physical/level-profiles.json', read = f => JSON.parse(fs.readFileSync(f));
const before = read(process.env.BEFORE), after = read(process.env.AFTER), ship = read(file);
const ways = new Map(read('rail-3d/physical/metro-network.json').ways.map(w => [String(w.id), w]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const NOISE_M = .0005; // 全網求解多跑幾輪造成的尾數
const moved = (a, b) => !a || !b || !same(a.distances, b.distances) || ['offsets', 'values', 'terrainValues', 'flatOffsets'].some(k => (a[k] || []).some((v, i) => Math.abs(v - b[k][i]) > NOISE_M));
const changed = Object.keys(after.entries).filter(id => moved(before.entries[id], after.entries[id]));
assert(same(Object.keys(before.entries).sort(), Object.keys(after.entries).sort()) && same(before.portals, after.portals), '股道清單或洞口變了');
assert(same(after.inputSha256, ship.inputSha256), '路網或 DEM 跟出貨檔不同');
for (const id of changed) {
  assert.equal(ways.get(id)?.tags.name, '捷運環狀線', `環狀線以外也變了 ${id}`);
  assert(same(ship.entries[id], before.entries[id]), `${id} 在出貨檔另有保留解`);
  ship.entries[id] = after.entries[id];
}
ship.incrementalSplice = {baseCommit: 'bfbe8cef9dff5165f4c8c6a4c3bdffb022d287b4', network: '環狀線中和—中原上下疊 lib/stacked_viaducts.mjs', replacedWays: changed, removedWays: [],
  method: '有無名單各完整重算一次，只換進結果不同的環狀線股道；其餘保留出貨檔原值。', previous: ship.incrementalSplice};
fs.writeFileSync(file, JSON.stringify(ship));
console.log({changed});
