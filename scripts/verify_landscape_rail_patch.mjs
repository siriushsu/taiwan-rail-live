// 地景地圖的鐵軌修正檔（landscape-web/rail-patch.json）有沒有跟上列車走的路網。離線讀檔，不連圖磚站。
// 台鐵軌道改了卻沒重產，地景地圖上的列車會開在鐵軌旁邊。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyRailPatch, movePlatforms, railsKey } from '../landscape-web/rail-patch.mjs';
import { networkDigest } from './landscape_rail_network.mjs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), patch = JSON.parse(read('landscape-web/rail-patch.json'));
assert.equal(patch.network, networkDigest(), '台鐵路網改過，鐵軌修正檔還是舊的。重產：node scripts/build_landscape_rail_patch.mjs <圖磚快取資料夾>');
assert.match(read('landscape-web/engine/main.js'), /patchRails\(id, json\(url \+ "rails\.json"/, '地景引擎沒有接上鐵軌修正檔');

// 圖磚的鐵軌跟當初比對的那一份相同才套；對不上就原封不動
const tile = () => ({
  tracks: [{ system: 'tra_sched', way: 1, p: [0, 0, 5, 0, 0, 100, 5, 100] }, { system: 'tra_sched', way: 2, p: [9, 0, 5, 0, 9, 100, 5, 100] }, { system: 'mrt', way: 1, p: [50, 0, 5, 0, 50, 9, 5, 9] }],
  piers: [{ way: 1, p: [0, 50, 4] }, { way: 2, p: [9, 50, 4] }], levelCrossings: [[4.5, 50, 1, 0, 6, 8, 0, -4.5, 4.5]],
});
const row = [6, 50, 1, 0, 6, 6.5, 0, -3, 3];
const p = { key: railsKey(tile()), drop: ['1'], add: [{ way: '1', kind: 1, s: 40, p: [3, 0, 5, 3, 25, 5.3, 3, 30, 5] }], piers: [{ way: 1, p: [3, 50, 4] }], lx: [[4.5, 50, row]] };
const out = applyRailPatch(p, tile());
assert.deepEqual(out.tracks.map(t => [t.system, String(t.way), t.p[0]]), [['tra_sched', '2', 9], ['mrt', '1', 50], ['tra_sched', '1', 3]]);
assert.deepEqual(out.tracks[2].p.map(v => +v.toFixed(2)), [[3, 0, 5, 40], [3, 8.33, 5.1, 48.33], [3, 16.67, 5.2, 56.67], [3, 25, 5.3, 65], [3, 30, 5, 70]].flat()); // 直線上省掉的點每 10 公尺補一點
assert.deepEqual(out.piers.map(q => q.p[0]), [9, 3]);
assert.deepEqual(out.levelCrossings, [row]);
const moved = tile(); moved.tracks[1].p[0] = 12;
assert.deepEqual(applyRailPatch(p, structuredClone(moved)), moved);
assert.deepEqual(applyRailPatch(undefined, tile()), tile());

// 車站的月台照最近那一股的位移搬：靠近搬過的股道跟著走，靠近沒搬的留在原地；跟別的部件共用的頂點、別的系統的車站不動
const pos = () => new Float32Array([1.8, 20, 0, 7.2, 20, 0, 1.8, 28, 0]), parts = [{ component: 'platform-0', start: 0, count: 2 }, { component: 'platform-0', start: 2, count: 1 }, { component: 'main', start: 3, count: 1 }], index = [0, 1, 2, 2];
const shifted = id => { const v = pos(); movePlatforms({ id, platformShift: out.platformShift }, parts, v, index); return [...v].map(x => +x.toFixed(2)); };
assert.deepEqual(shifted('tra-guanshan'), [4.8, 20, 0, 7.2, 20, 0, 1.8, 28, 0]);
assert.deepEqual(shifted('hsr-zuoying'), [...pos()].map(x => +x.toFixed(2)));
assert.match(read('landscape-web/engine/main.js'), /movePlatforms\(site, parts, pos, index2\)[\s\S]*s\.platformShift = rails\.platformShift/, '地景引擎沒有接上月台位移');

const add = Object.values(patch.tiles).flatMap(t => t.add);
assert(add.length > 0 && add.every(t => t.p.length >= 6 && t.p.length % 3 === 0 && t.p.every(Number.isFinite) && Number.isFinite(t.s)), '修正檔有空的或壞掉的股道');
console.log(`地景鐵軌修正檔：${Object.keys(patch.tiles).length} 格、${add.length} 段，跟現行路網一致`);
