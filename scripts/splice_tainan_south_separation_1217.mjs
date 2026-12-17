// separate_tainan_south_links_1217.mjs 之後的顯示高度與層位檔：同一支建置程式在「改動前」與「改動後」兩份網路各完整重算一次，
// 只把兩次結果不同的 entry 換進出貨檔，其餘逐筆保留出貨檔原值（理由同 splice_tainan_underground_profiles_1017.mjs：
// 出貨檔有刻意保留的高程解，完整重算會連帶換掉那些）。換進的 way 必須都在臺南南端（REGION 方框內）。
// 跑法（BEFORE／AFTER 是兩次完整重算的輸出檔）：
//   OUT=<before> NETWORK=<改動前 network.json> node scripts/build_physical_display_profiles.mjs
//   OUT=<after> node scripts/build_physical_display_profiles.mjs
//   BEFORE=<before> AFTER=<after> node scripts/splice_tainan_south_separation_1217.mjs display
//   level 一樣：build_rail_levels 只寫 rail-3d/physical/level-profiles.json，改動前、改動後各跑一次後把檔案另存成 BEFORE／AFTER，
//   出貨檔先還原成改動前那份再跑本支 level。
import fs from 'node:fs';
import assert from 'node:assert/strict';
const kind = process.argv[2]; assert(['display', 'level'].includes(kind), '參數是 display 或 level');
const file = `rail-3d/physical/${kind}-profiles.json`;
const before = JSON.parse(fs.readFileSync(process.env.BEFORE)), after = JSON.parse(fs.readFileSync(process.env.AFTER)), ship = JSON.parse(fs.readFileSync(file));
const net = JSON.parse(fs.readFileSync('rail-3d/physical/network.json'));
const REGION = [120.2185, 22.9475, 120.2215, 22.9520]; // 南端銜接段一帶（west, south, east, north）
const inRegion = id => { const w = net.ways.find(x => String(x.id) === id); return !!w && w.coordinates.some(([x, y]) => x >= REGION[0] && x <= REGION[2] && y >= REGION[1] && y <= REGION[3]); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keys = new Set([...Object.keys(before.entries), ...Object.keys(after.entries)]);
const changed = [...keys].filter(k => !same(before.entries[k], after.entries[k]));
for (const id of changed) assert(inRegion(id), `完整重算在臺南南端以外改了 ${id}`);
for (const id of changed) assert(after.entries[id] && ship.entries[id], `${id} 不是兩邊都有的 entry`);
const entries = {...ship.entries}; for (const id of changed) entries[id] = after.entries[id];
const out = {...ship, entries};
if (kind === 'display') assert.deepEqual(after.source, ship.source, 'DEM 或方法跟出貨檔不同');
else {
  // 洞口與輸入雜湊：換進南端的洞口（落在換進 way 的端點上），其餘保留；兩次重算的洞口差異必須只在南端
  const pk = p => p[0].toFixed(6) + ',' + p[1].toFixed(6);
  const bP = new Set(before.portals.map(pk)), aP = new Set(after.portals.map(pk));
  const moved = [...before.portals.filter(p => !aP.has(pk(p))), ...after.portals.filter(p => !bP.has(pk(p)))];
  for (const p of moved) assert(p[0] >= REGION[0] && p[0] <= REGION[2] && p[1] >= REGION[1] && p[1] <= REGION[3], `南端以外的洞口變了 ${pk(p)}`);
  out.portals = [...ship.portals.filter(p => aP.has(pk(p)) || !bP.has(pk(p))), ...after.portals.filter(p => !bP.has(pk(p)))];
  out.inputSha256 = after.inputSha256;
  out.incrementalSplice = {baseCommit: '11d9fca4d34696a70e6bfce72f5f25a1a0e3e4b3', network: '臺南南端對向分離 separate_tainan_south_links_1217.mjs', replacedWays: changed, removedWays: [],
    method: '改動前後各完整重算一次，只換進兩次結果不同的 way（全在臺南南端）；其餘保留出貨檔原值。', previous: ship.incrementalSplice};
}
fs.writeFileSync(file, kind === 'display' ? JSON.stringify(out) : JSON.stringify(out));
console.log(JSON.stringify({file, changed, portalsChanged: kind === 'level' ? out.portals.length - ship.portals.length : undefined}));
