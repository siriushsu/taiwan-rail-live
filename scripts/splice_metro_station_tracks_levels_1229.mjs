// 捷運車站補第二股（add_metro_station_tracks_1229.mjs）之後的層位檔：改動前後各完整重算一次，只換進結果差 1 公釐以上的
// 股道（都是補了股道那幾站的本線、渡線與相交的環狀線），其餘逐筆保留出貨檔原值（理由同 splice_beitun_levels_1229.mjs）。
// 之後同類的改動也用這支：SYSTEMS（准許受影響的系統，逗號分隔）、BASE（出貨檔所在的 commit）、WHY（改了什麼）用環境變數換掉。12-30 高雄輕軌大順路補停車點就是這樣跑的。
// 跑法：BEFORE=<改動前路網的輸出> AFTER=<改動後路網的輸出> SHIP=<出貨檔> node scripts/splice_metro_station_tracks_levels_1229.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
const file = 'rail-3d/physical/level-profiles.json', read = f => JSON.parse(fs.readFileSync(f));
const before = read(process.env.BEFORE), after = read(process.env.AFTER), ship = read(process.env.SHIP);
const ways = new Map(read('rail-3d/physical/metro-network.json').ways.map(w => [String(w.id), w]));
const at = (e, s, k) => { let i = 1; while (i < e.distances.length - 1 && e.distances[i] < s) i++; const a = e.distances[i - 1], b = e.distances[i], t = (s - a) / (b - a || 1); return e[k][i - 1] * (1 - t) + e[k][i] * t; };
const gap = (a, b) => { let m = 0; for (const k of ['offsets', 'values', 'flatOffsets', 'terrainValues']) if (a[k] && b[k]) for (const s of a.distances) m = Math.max(m, Math.abs(at(a, s, k) - at(b, s, k))); return m; };
assert.deepEqual(before.portals, after.portals, '洞口變了');
assert.deepEqual(Object.keys(before.entries).filter(id => !after.entries[id]), []);
const changed = []; let kept = 0;
for (const [id, e] of Object.entries(after.entries)) {
  const old = before.entries[id]; if (JSON.stringify(old) === JSON.stringify(e)) continue;
  if (old && old.distances.length === e.distances.length && gap(old, e) < .001) { kept++; continue; } // 全網求解的尾數
  assert((process.env.SYSTEMS || 'mrt,tymc,ntalrt').split(',').includes(ways.get(id)?.system), `${id} 不該受影響`);
  ship.entries[id] = e; changed.push(id);
}
// 捷運的出貨檔沒跟著 12-25 插入的停車節點重算，跟改前重算本來就差幾公分到半公尺：換進來的股道往外接的那幾條，接點對不上就一起換。
const ends = new Map();
for (const w of ways.values()) for (const [node, i] of [[w.nodes[0], 0], [w.nodes.at(-1), -1]]) (ends.get(node) || ends.set(node, []).get(node)).push([w.id, i]);
const KEYS = ['offsets', 'values', 'flatOffsets', 'terrainValues'], linked = [];
for (let i = 0; i < changed.length; i++) for (const [node, end] of [[ways.get(changed[i]).nodes[0], 0], [ways.get(changed[i]).nodes.at(-1), -1]]) for (const [id, at] of ends.get(node)) {
  const a = ship.entries[changed[i]], b = ship.entries[id]; if (changed.includes(id) || !KEYS.some(k => a[k] && b[k] && Math.abs(a[k].at(end) - b[k].at(at)) > .005)) continue;
  ship.entries[id] = after.entries[id]; changed.push(id); linked.push(id);
}
ship.inputSha256 = after.inputSha256;
ship.incrementalSplice = {baseCommit: process.env.BASE || '04c1e2511', network: process.env.WHY || '捷運車站同方向第二股 add_metro_station_tracks_1229.mjs', replacedWays: changed, removedWays: [],
  method: '改動前後各完整重算一次，只換進差 1 公釐以上的股道，以及往外相連、接點高度對不上的股道；其餘保留出貨檔原值。', previous: ship.incrementalSplice};
fs.writeFileSync(file, JSON.stringify(ship));
console.log({changed, linked, kept});
