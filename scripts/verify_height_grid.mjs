// node scripts/verify_height_grid.mjs
import assert from 'node:assert/strict';
import { buildGrid } from '../landscape-web/engine/shared/terrain.mjs';
import { packHeightGrid, gridVertex, compactHeightAt } from '../landscape-web/height-grid.mjs';

const coarse = Float32Array.from({ length: 65 * 65 }, (_, i) => Math.sin(i * 127.452 - 27) * 250);
function block(seed, dense = false) {
  const delta = new Int16Array(17 * 17), tight = new Uint8Array(17 * 17);
  for (let i = 0; i < delta.length; i++) {
    if (dense || (i + seed) % 3 === 0) delta[i] = (i + seed) * 5 - 1901 || 1;
    if ((i + seed) % 7 === 0) tight[i] = 1;
  }
  return { delta, tight };
}
function check(keys) {
  const terrain = { coarse, blocks: new Map(keys.map(key => [key, block(key)])) };
  const h = buildGrid(terrain).h, grid = packHeightGrid(terrain, h);
  assert.ok(grid.coarse && grid.index && grid.blocks);
  for (let y = 0; y < 513; y++) for (let x = 0; x < 513; x++) assert.equal(gridVertex(grid, x, y), h[y * 513 + x]);
  // 對齊地形縫與端點，包含右界、下界、負高程及兩區塊的重疊修正。
  for (const j of [0, 1, 14, 15, 16, 17, 31, 490, 511]) for (const i of [0, 1, 7, 15, 16, 31, 32, 495, 511]) {
    for (const a of [0, 1/3, 0.999999]) for (const b of [0, 0.1, 0.7654321]) {
      const k = j * 513 + i;
      assert.equal(compactHeightAt(grid, i, j, a, b), (h[k]*(1-a) + h[k+1]*a)*(1-b) + (h[k+513]*(1-a) + h[k+514]*a)*b);
    }
  }
}
check([]);
check([1, 0, 31, 32, 33, 1023, 1022]);
check([33, 32, 0, 1, 31, 1022, 1023]);
const terrain = { coarse, blocks: new Map(Array.from({length: 1024}, (_, key) => [key, block(key, true)])) };
const heights = buildGrid(terrain).h;
assert.equal(packHeightGrid(terrain, heights), heights);
console.log('稀疏、重疊邊界與全部修正的高度格均通過');

const { encodeTerrain } = await import('../landscape-web/engine/shared/terrain.mjs');
const emptyTerrain = encodeTerrain(coarse, new Map());
globalThis.fetch = async request => {
  const path = new URL(request).pathname;
  if (path.endsWith('/terrain.bin')) return new Response(emptyTerrain);
  if (path.endsWith('/buildings.json')) return Response.json([]);
  if (path.endsWith('/roads.json')) return Response.json({ roads: [], context: [], piers: [] });
  return new Response(null, { status: 404 });
};
let delivered;
globalThis.self = { postMessage: (value, buffers) => { delivered = structuredClone(value, { transfer: buffers }); } };
await import('../landscape-web/engine/tile.worker.js');
async function job(type, params) {
  await self.onmessage({data: {id: 1, url: 'https://fixture.invalid/cell/', type, vf: { 'terrain.bin': {v:'fixture'} }, vsha: false, ...params}});
  assert.equal(delivered.error, undefined);
  return delivered.result;
}
const legacy = await job('base', { mid: true });
assert.ok(legacy.h instanceof Float32Array);
assert.equal(legacy.h[20 * 513 + 30], buildGrid({coarse, blocks: new Map()}).h[20 * 513 + 30]);
const base = await job('base', { mid: true, compactHeight: true });
assert.equal(gridVertex(base.h, 30, 20), buildGrid({coarse, blocks: new Map()}).h[20*513+30]);
for (const rdMode of [0, 3]) {
  const near = await job('near', {rdMode});
  assert.equal(near.roads.n, 0);
  assert.equal(Object.hasOwn(near, 'h'), false);
}
console.log('兩種近景建模均取用 base 的高程，worker 不再重送一份');
