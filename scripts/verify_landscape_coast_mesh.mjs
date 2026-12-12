// node scripts/verify_landscape_coast_mesh.mjs
// 用實際的遠景 worker 分別從四面接近岸邊。只模擬 terrain.bin，不需下載圖磚。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { coastCuts } from '../landscape-web/coast.mjs';

globalThis.location = { search: '' };
let message, terrain;
globalThis.self = { postMessage: m => { message = m; } };
globalThis.fetch = async () => new Response(terrain);
await import('../landscape-web/engine/tile.worker.js');

const n = 129;
async function build(h, id, cells = 0) {
  terrain = h;
  message = null;
  await self.onmessage({ data: { type: 'far', n, url: 'https://tiles.invalid/' + id + '/',
    step: cells ? 160 : 40, cells, vf: { 'terrain.bin': { v: id } } } });
  assert.ok(message && !message.error, message?.error);
  const { mesh } = message.result;
  // 原始網格的 tris 只數地表，補過內裙邊的網格則含裙邊。以實際繪製的索引為準。
  assert.equal(mesh.idx.length % 3, 0);
  assert.ok(mesh.idx.every(i => i < mesh.pos.length / 3));
  assert.ok(mesh.pos.every(Number.isFinite));
  return mesh;
}

for (const z of [0, 8]) {
  const flat = new Float32Array(n * n).fill(z);
  assert.equal(coastCuts(flat, n), null);
  const { pos } = await build(flat, 'flat' + z);
  assert.equal(pos.length / 3, 12); // 四角及四邊各兩個底點
}
const inland = new Float32Array(n * n).fill(1);
for (let y = 40; y <= 49; y++) inland[y * n + 32] = 0;
assert.equal(coastCuts(inland, n), null);
assert.equal((await build(inland, 'inland')).pos.length / 3, 12);
for (const axis of [0, 1]) for (const coast of [0, n - 1]) {
  const h = new Float32Array(n * n);
  for (let k = 0; k < n; k++) h[axis ? k * n + coast : coast * n + k] = 9.7;
  const { pos, idx } = await build(h, 'shore-' + axis + '-' + coast);
  for (const side of [-.5, .5]) for (let k = 0; k <= 1; k++) {
    const along = (coast ? coast - k : k) * 40;
    const onCut = [...idx].filter(i => (axis ? -pos[i * 3 + 2] : pos[i * 3]) === 1280 + side &&
      (axis ? pos[i * 3] : -pos[i * 3 + 2]) === along);
    const heights = onCut.map(i => pos[i * 3 + 1]);
    assert.ok(heights.includes(k ? 0 : Math.fround(9.7)) && heights.some(z => z < -100),
      '岸邊少了連接面 ' + [axis, coast, side, along]);
  }
}
// 第二級遠景保持既有完整內格線，即使這一塊完全沒有海岸。
const coarse = await build(new Float32Array(n * n), 'far2', 1);
assert.equal(coarse.pos.length / 3 - coarse.verts, 4 * n + 12 * n * 2);

// 可選帶入第一級遠景的本機 terrain.bin，方便比較不同海岸的加密量。
for (const file of process.argv.slice(2)) {
  const h = new Float32Array(Uint8Array.from(await readFile(file)).buffer);
  assert.equal(h.length, n * n);
  const { idx, verts } = await build(h, 'local-' + process.argv.indexOf(file));
  console.log(file, { lines: coastCuts(h, n)?.lines.length || 0, verts, tris: idx.length / 3 });
}
console.log('通過平原與海面、四向海陸交界與第二級遠景格線。');
