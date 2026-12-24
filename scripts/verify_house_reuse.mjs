// 近處房子的細節一棟一棟留著重用（engine/buildings.worker.js 的 reuse）：鏡頭怎麼走，結果都要跟整批重建逐位元組相同，而且真的少建。
//   node scripts/verify_house_reuse.mjs
import assert from 'node:assert/strict';
import { buildDetailed, roadsNear } from '../landscape-web/engine/buildings.worker.js';

let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const roads = Array.from({ length: 16 }, (_, i) => i % 2 ? [[0, i * 80], [1280, i * 80]] : [[i * 80, 0], [i * 80, 1280]]), types = ['townhouse', 'townhouse', 'apartment', 'shed', 'school', 'civic'], walls = ['#c7c6c0', '#b98f72', '#e3dfd4'];
const houses = Array.from({ length: 900 }, (_, i) => { const x = 20 + rnd() * 1200, y = 20 + rnd() * 1200, w = 5 + rnd() * 10, d = 9 + rnd() * 14, floors = 1 + Math.floor(rnd() * (i % 9 ? 6 : 18)), h = floors * 3.2; return { id: 'house-' + i, type: types[i % types.length], floors, h, wall: walls[i % 3], roof: 'flat', finish: i % 5, addon: .5, style: 'city', illustrative: i % 4 === 0, floorsFrom: 'rule', rc: '#e3dfd4', rings: [[[x, y], [x + w, y], [x + w, y + d], [x, y + d]]] }; });
const groundAt = (x, y) => 20 + Math.sin(x / 90) * 3 + y / 200, made = new Map(), r = 350;
const same = (a, b, at) => { assert.deepEqual(a.chunks.map(c => c.key), b.chunks.map(c => c.key), at); for (const [i, c] of a.chunks.entries()) for (const [k, v] of Object.entries(c)) { const o = b.chunks[i][k]; if (!ArrayBuffer.isView(v)) { assert.equal(o, v, `${at} ${k}`); continue; } assert.equal(o.constructor, v.constructor, `${at} ${k}`); assert.ok(Buffer.from(o.buffer, o.byteOffset, o.byteLength).equals(Buffer.from(v.buffer, v.byteOffset, v.byteLength)), `${at} ${k} 位元組不同`); } };
let verts = 0, looked = 0, built = 0;
const walk = [...Array.from({ length: 18 }, (_, i) => [640 + 260 * Math.sin(i / 18 * 6.283), 640 + 260 * Math.sin(i / 9 * 6.283)]), [0, 0], [1280, 300], [640, 640]];
for (const [cx, cy] of walk) {
  const opt = { buildings: houses, roads, groundAt, chunkSize: 320, mode: 2, ctr: [cx, cy], only: (x, y) => Math.hypot(x - cx, y - cy) <= r };
  const all = buildDetailed(opt), had = made.size, some = buildDetailed({ ...opt, reuse: made });
  same(all, some, `鏡頭 ${cx.toFixed(0)},${cy.toFixed(0)}`); verts += all.verts; looked += all.chunks.reduce((s, c) => s + c.buildings, 0); built += made.size - had;
}
assert.ok(verts > 1e5, '測試的房子要真的長出細節'); assert.ok(built < looked / 3, '應該大多重用');
console.log(`${walk.length} 個鏡頭位置都逐位元組相同；${looked} 棟次裡新加入 ${built} 棟，頂點 ${verts}`);

// 離馬路多遠：跳過方格的版本，要跟前後兩格全部老實查一遍的結果一模一樣（含範圍外才最近、完全沒有馬路）
const lanes = Array.from({ length: 260 }, () => { let x = rnd() * 1500 - 110, y = rnd() * 1500 - 110; return Array.from({ length: 2 + Math.floor(rnd() * 5) }, () => [x += (rnd() - .5) * 90, y += (rnd() - .5) * 90]); });
const near = roadsNear(lanes), cell = v => Math.floor(v / 20), segs = lanes.flatMap(l => l.slice(1).map((b, i) => [l[i], b])); let far = 0, none = 0;
for (let n = 0; n < 4000; n++) {
  const p = [rnd() * 1700 - 210, rnd() * 1700 - 210]; let best = Infinity;
  for (const [a, b] of segs) {
    if (cell(Math.max(a[0], b[0])) < cell(p[0]) - 2 || cell(Math.min(a[0], b[0])) > cell(p[0]) + 2 || cell(Math.max(a[1], b[1])) < cell(p[1]) - 2 || cell(Math.min(a[1], b[1])) > cell(p[1]) + 2) continue;
    const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
  }
  assert.equal(near(p), best, `第 ${n} 點離馬路的距離不同`); if (best === Infinity) none++; else if (best > 40) far++;
}
assert.ok(far > 50 && none > 50, '範圍外才最近、沒有馬路兩種都要測到');
console.log(`4000 個點離馬路的距離都相同（其中 ${far} 點超過 40 公尺、${none} 點附近沒有馬路）`);
