// 地景地圖的鐵軌修正檔（landscape-web/rail-patch.json）有沒有跟上列車走的路網。離線讀檔，不連圖磚站。
// 台鐵軌道改了卻沒重產，地景地圖上的列車會開在鐵軌旁邊。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyRailPatch, movePlatforms, platformShift, railsKey } from '../landscape-web/rail-patch.mjs';
import { networkDigest } from './landscape_rail_network.mjs';
import { metroDigest } from './landscape_metro_rail_patch.mjs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), patch = JSON.parse(read('landscape-web/rail-patch.json'));
assert.equal(patch.network, networkDigest(), '台鐵路網改過，鐵軌修正檔還是舊的。重產：node scripts/build_landscape_rail_patch.mjs <圖磚快取資料夾>');
assert.equal(patch.metro, metroDigest(), '捷運站內股道改過，鐵軌修正檔還是舊的。重產：node scripts/landscape_metro_rail_patch.mjs <圖磚快取資料夾>');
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
// 捷運新補的股道帶自己的 system；圖磚已經有同一條就不重複加
const metro = { key: railsKey(tile()), drop: [], add: [{ system: 'mrt', gauge: 1435, way: '7', kind: 1, s: 0, p: [50, 0, 5, 50, 9, 5] }, { system: 'mrt', gauge: 1435, way: '1', kind: 1, s: 0, p: [50, 0, 5, 50, 9, 5] }] };
assert.deepEqual(applyRailPatch(metro, tile()).tracks.map(t => [t.system, String(t.way), t.gauge]).slice(3), [['mrt', '7', 1435]]);
// 捷運站的月台照橫斷面換位置：原本 0～2 的一座換到 4～10，中間照比例、外面平移；別的部件不動
const wide = applyRailPatch({ ...metro, plat: { 'x-1': [['platform-0', [[0, 0, 2, 0, 4, 0, 10, 0], [0, 50, 2, 50, 4, 50, 10, 50]]]] } }, tile()), spots = new Float32Array([0, 10, 0, 1, 25, 0, 2.5, 40, 0, 1, 25, 0]);
movePlatforms({ id: 'x-1', platformShift: wide.platformShift }, [{ component: 'platform-0', start: 0, count: 3 }, { component: 'roof', start: 3, count: 1 }], spots, [0, 1, 2, 3]);
assert.deepEqual([...spots], [4, 10, 0, 7, 25, 0, 10.5, 40, 0, 1, 25, 0]);
const moved = tile(); moved.tracks[1].p[0] = 12;
assert.deepEqual(applyRailPatch(p, structuredClone(moved)), moved);
assert.deepEqual(applyRailPatch(undefined, tile()), tile());

// 車站的月台照最近那一股的位移搬：靠近搬過的股道跟著走，靠近沒搬的留在原地；跟別的部件共用的頂點、別的系統的車站不動
const pos = () => new Float32Array([1.8, 20, 0, 7.2, 20, 0, 1.8, 28, 0]), parts = [{ component: 'platform-0', start: 0, count: 2 }, { component: 'platform-0', start: 2, count: 1 }, { component: 'main', start: 3, count: 1 }], index = [0, 1, 2, 2];
const shifted = id => { const v = pos(); movePlatforms({ id, platformShift: out.platformShift }, parts, v, index); return [...v].map(x => +x.toFixed(2)); };
assert.deepEqual(shifted('tra-guanshan'), [4.8, 20, 0, 7.2, 20, 0, 1.8, 28, 0]);
assert.deepEqual(shifted('hsr-zuoying'), [...pos()].map(x => +x.toFixed(2)));
// 天橋跟著月台走；接站房的那一端（STAY）留在原地；壓到軌道的站房（WHOLE）整棟搬、不變形
const line = (way, ...p) => ({ system: 'tra_sched', way, p: p.flatMap(([x, y]) => [x, y, 5, 0]) }), at2 = v => +v.toFixed(2);
const shiftOf = (before, after, near) => platformShift(before, [...before.filter(t => !after.some(k => k.way === t.way)), ...after], near);
const run = (id, shift, comps) => { // comps＝[部件, x, y]，一個點一個部件；回傳各點搬了多少
  const v = new Float32Array(comps.flatMap(c => [c[1], c[2], 0])), was = [...v]; movePlatforms({ id, platformShift: shift }, comps.map((c, i) => ({ component: c[0], start: i, count: 1 })), v, comps.map((_, i) => i));
  return comps.map((_, i) => [at2(v[i * 3] - was[i * 3]), at2(v[i * 3 + 1] - was[i * 3 + 1])]);
};
const one = shiftOf([line('1', [0, 0], [0, 100])], [line('1', [3, 0], [3, 100])]);
assert.deepEqual(run('tra-x', one, [['platform-0', 1.8, 20], ['bridge-0', 3, 20], ['main', 9, 20]]), [[3, 0], [3, 0], [0, 0]]);
assert.deepEqual(run('tra-nanping', one, [['platform-0', 1.8, 20], ['main', 9, 20], ['main', 14, 30]]), [[3, 0], [3, 0], [3, 0]]);
const far = shiftOf([line('1', [730, 600], [730, 700])], [line('1', [727, 600], [727, 700])]);
assert.deepEqual(run('tra-sicheng', far, [['platform-0', 732, 640], ['bridge-0', 736, 638], ['bridge-0', 742, 638]]), [[-3, 0], [0, 0], [-3, 0]]);
// 月台伸到隔壁格：照附上的隔壁股道走，不是把格邊的方向直直延長
const near = { old: [['1', 0, 100, 0, 160]], now: [['1', 3, 100, 8, 160]] };
assert.deepEqual(run('tra-x', shiftOf([line('1', [0, 0], [0, 100])], [line('1', [3, 0], [3, 100])], near), [['platform-0', 1.8, 20], ['platform-0', 1.8, 158]]).map(d => Math.round(d[0])), [3, 8]);
// 原本的股道與月台之間補了一股新的：月台讓到新的那一股外面（正南北向的窄月台也要取得到旁邊的股道）
assert.deepEqual(run('tra-x', shiftOf([line('1', [0, 0], [0, 100]), line('2', [9, 0], [9, 100])], [line('3', [4, 0], [4, 100])]), [['platform-0', 1.8, 20], ['platform-0', 4.5, 28]])[0], [4, 0]);
// 另一側補了一股、到月台端點才收過來（四城）：月台留在兩股中間、縮到新股道外面，不會被推到新股道的另一邊
const pinched = shiftOf([line('1', [0, 0], [0, 100])], [line('9', [9, 0], [9, 80], [4.4, 100])]);
assert.deepEqual(run('tra-x', pinched, [['platform-0', 1.8, 20], ['platform-0', 4.4, 20], ['platform-0', 1.8, 100], ['platform-0', 4.4, 100]]).map(d => at2(d[0])).slice(0, 3), [0, 0, 0]);
const squeezed = 4.4 + run('tra-x', pinched, [['platform-0', 1.8, 20], ['platform-0', 4.4, 100]])[1][0];
assert(squeezed > 1.8 && squeezed < 4.4 - 1.6, `月台端點沒有縮到新股道外面：${squeezed}`);
assert.match(read('landscape-web/engine/main.js'), /movePlatforms\(site, parts, pos, index2\)[\s\S]*s\.platformShift = rails\.platformShift/, '地景引擎沒有接上月台位移');

const add = Object.values(patch.tiles).flatMap(t => t.add);
assert(add.length > 0 && add.every(t => t.p.length >= 6 && t.p.length % 3 === 0 && t.p.every(Number.isFinite) && Number.isFinite(t.s)), '修正檔有空的或壞掉的股道');
const reach = Object.values(patch.tiles).filter(t => t.near);
assert(reach.length > 0 && reach.every(t => [...t.near.old, ...t.near.now].every(r => typeof r[0] === 'string' && r.length >= 5 && r.length % 2 === 1 && r.slice(1).every(Number.isFinite))), '月台伸到隔壁格的車站沒有附上隔壁的股道，或內容壞掉');
console.log(`地景鐵軌修正檔：${Object.keys(patch.tiles).length} 格、${add.length} 段，跟現行路網一致`);
