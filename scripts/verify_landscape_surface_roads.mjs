// node scripts/verify_landscape_surface_roads.mjs
import assert from 'node:assert/strict';
// 這支量網站自己的道路畫法（沿圖資收線的黃線、橋面與護欄）：地景引擎的 tw2 標線、T 型墩全關（tw2=0），tw2 那套的畫面另外實拍看。
// shared/tw2.mjs 載入時就讀 location.search，所以要在匯入道路網格之前設好。
globalThis.location = { search: '?tw2=0' };
const { roadRibbons } = await import('../landscape-web/road-ribbons.mjs');
import { surfaceMarkings } from '../landscape-web/surface-markings.mjs';
import { COARSE_N, encodeTerrain } from '../landscape-web/engine/shared/terrain.mjs';

const road = (pts, cls = 'primary', w = 12) => ({ cls, w, pts });
const rank = cls => ({ primary: 6, residential: 3, motorway: 7 })[cls];
const runs = roads => [...surfaceMarkings(roads, rank)].map(run => run.map(p => p.slice(0, 2)));
const main = road([[0, 50], [100, 50]]);
const cross = road([[50, 0], [50, 100]], 'residential', 6);
const branch = road([[50, 50], [50, 100]], 'residential', 6);
const parallel = road([[70, 60], [30, 60]]);

for (const reverse of [false, true]) {
  const travel = r => reverse ? { ...r, pts: [...r.pts].reverse() } : r;
  const spans = r => runs([travel(main), travel(r)]).filter(run => run.every(p => p[1] === 50))
    .map(run => [run[0][0], run.at(-1)[0]].sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
  for (const other of [cross, branch]) assert.deepEqual(spans(other), [[0, 46.5], [53.5, 100]]);
  assert.deepEqual(spans(parallel), [[0, 30], [70, 100]]);
  assert.deepEqual(spans(road([[25, 85], [75, 85]])), [[0, 100]]);
  const bend = [main, road([[100, 50], [100, 110]])].map(travel);
  assert.deepEqual(runs(bend), bend.map(r => r.pts));
}
assert.deepEqual(runs([road([[0, 50], [2, 50]])]), [[[0, 50], [2, 50]]]);
assert.deepEqual(runs([road([[0, 50], [100, 50]], 'motorway', 13)]), []);

// 不同高度的道路可以相交，兩層的標線各自連續。
const over = road([[0, 50, 8], [100, 50, 8]]);
assert.deepEqual([...surfaceMarkings([over], rank, [over, cross])], [over.pts]);
const elevatedCross = road([[50, 0, 8], [50, 100, 8]], 'residential', 6);
assert.equal([...surfaceMarkings([over], rank, [over, elevatedCross])].length, 2);

// 有橫坡的彎橋：護欄必須接在本段兩端真正的橋緣上；路面左右共用橋面高。
const curve = road([[0, 0, 8], [9, 0, 8], [9, 0, 8], [17, 5, 8], [17, 35, 8]]);
const geometry = roadRibbons([curve], (x, y) => x * 0.2 + y * 0.1);
const points = channel => Array.from({ length: geometry.n }, (_, i) => i)
  .filter(i => geometry.col[i * 4] === channel)
  .map(i => Array.from(geometry.pos.subarray(i * 3, i * 3 + 3)));
const rims = points(22), walls = points(150);
assert.ok(rims.length > 0 && walls.length > 0);
for (let i = 0; i < rims.length; i += 2) assert.equal(rims[i][1], rims[i + 1][1]);
for (const [x, y, z] of walls) assert.ok(rims.some(([rx, ry, rz]) =>
  rx === x && rz === z && Math.min(Math.abs(y - ry - 0.9), Math.abs(y - ry + 1.4)) < 1e-5));
// 分成兩筆的直角彎，中間一對斷面頂點應完全對上，包括把第二筆反向儲存。
for (const reverse of [false, true]) {
  const turn = road([[20, 0], [20, 20]]);
  if (reverse) turn.pts.reverse();
  const bendMesh = roadRibbons([road([[0, 0], [20, 0]]), turn], () => 0, 0, 0, [], 1, 0, 0, 3);
  const endA = Array.from(bendMesh.pos.slice(12,18));
  const endB = Array.from(reverse ? bendMesh.pos.slice(-6) : bendMesh.pos.slice(18,24));
  if (reverse) endB.push(...endB.splice(0,3));
  assert.deepEqual(endA, endB);
}
const masked = roadRibbons([{ ...over, edgeSkip: [[1, 25, 75]] }], () => 0);
const white = Array.from(masked.idx).filter(i => masked.col[4*i] === 204 && masked.pos[3*i+2] < -50);
assert.ok(white.some(i => masked.pos[3*i] === 25) && white.some(i => masked.pos[3*i] === 75));
assert.ok(white.every(i => masked.pos[3*i] <= 25 || masked.pos[3*i] >= 75));

// 從正式 near 工作入口量路面。重現直路在中段遇到並行匝道，並在路口上方跨過一座橋。
const terrain = encodeTerrain(new Float32Array(COARSE_N ** 2), new Map());
const bridge = road([[10, 10, 8], [90, 90, 8]]);
globalThis.fetch = async url => {
  const name = new URL(url).pathname.split('/').at(-1);
  if (name === 'terrain.bin') return new Response(terrain);
  if (name === 'buildings.json') return Response.json([]);
  if (name === 'roads.json') return Response.json({ roads: [main, parallel, cross, bridge], context: [] });
  return new Response(null, { status: 404 });
};
let message;
globalThis.self = { postMessage: value => { message = value; } };
await import('../landscape-web/engine/tile.worker.js');
await self.onmessage({ data: { type: 'near', url: 'https://tiles.invalid/test/', rdMode: 3, vf: { 'terrain.bin': { v: 'test' } } } });
assert.ok(!message.error, message.error);
const { flat, roads: deck } = message.result;
assert.ok(deck.n > 0);
assert.ok(Math.max(...deck.pos.filter((_, i) => i % 3 === 1)) > 8);
let asphalt = 0, paint = 0;
for (let i = 0; i < flat.n; i += 2) {
  const x = (flat.pos[i * 3] + flat.pos[i * 3 + 3]) / 2;
  const y = -(flat.pos[i * 3 + 2] + flat.pos[i * 3 + 5]) / 2;
  const onRoad = Math.abs(y - 50) < 1e-4 || Math.abs(x - 50) < 1e-4 || Math.abs(y - 60) < 1e-4 && x >= 30 && x <= 70;
  assert.ok(onRoad, '路面或標線偏離圖資 ' + [x, y]);
  if (flat.col[i * 4] > flat.col[i * 4 + 2]) {
    assert.ok(y === 50 && (x <= 30 || x >= 70), '匝道旁或路口有多餘黃線');
    paint++;
  } else asphalt++;
}
assert.ok(asphalt > 0 && paint > 0);
console.log('通過：路面與標線對齊、雙方向、十字／丁字路口、分段彎道、並行匝道、短線接邊與高架橋。');

// 標線開啟時，車道用附加欄傳遞半寬。橋、人行小徑、虛線不能誤認成路肩。
const { TW2 } = await import('../landscape-web/engine/shared/tw2.mjs');
const { roadUnderpassGeometry } = await import('../landscape-web/engine/integration/road-underpass.js');
TW2.lane = true;
for (const reverse of [false, true]) {
  const pts = [[10, 20], [30, 20], [34, 28]];
  if (reverse) pts.reverse();
  const surface = attrs => roadRibbons([{ pts, w: 6, cls: 'primary', ...attrs }], () => 0, 1, 0, [], 1, 0, 0, 3);
  const roadMesh = surface({});
  assert.deepEqual(surface({bridge: true}).mk, roadMesh.mk, '全段貼地時不受整條道路橋梁標籤影響');
  const unmarked = roadRibbons([{pts, w: 6, cls: 'primary'}], () => 0, 0, 0, [], 1, 0, 0, 3);
  assert.deepEqual(roadMesh.pos.slice(0, unmarked.pos.length), unmarked.pos, '路肩著色不改變路面座標');
  let edges = 0;
  for (let i = 0; i < roadMesh.mk.length; i += 4) {
    if (roadMesh.mk[i+1] >= 0) continue;
    assert.deepEqual([...roadMesh.mk.slice(i, i+4)], [3, -3, -3, -3]);
    edges++;
  }
  assert.ok(edges >= pts.length, '漏掉車道橫斷面');
  for (const other of [surface({ w: 2.5 }), surface({ cls: 'service' })])
    assert.ok(!other.mk.some((v, i) => i % 2 && v < 0));
  // 同一條標成橋的道路可以同時有貼地與離地的路段。檢查真正的高架網格與兩端接頭。
  const ramp = Array.from({length: 11}, (_, i) => [10 * i, 30, i < 6 ? 0 : 5]);
  if (reverse) ramp.reverse();
  const r = {pts: ramp, cls: 'primary', w: 6, bridge: true};
  const deckMesh = roadRibbons([r], () => 0, 0, 0, [], 1, 0, 0, 0, [r]);
  const high = {...r, pts: ramp.map(([x, y]) => [x, y, 5])};
  const onlyBridge = roadRibbons([high], () => 0, 0, 0, [], 1, 0, 0, 0, [high]);
  assert.ok(!onlyBridge.mk?.some((v, i) => i % 2 && v < 0));
  assert.ok(deckMesh.mk, '橋頭貼地路段缺少路肩座標');
  for (let i = 0; i < deckMesh.n; i++) {
    const x = deckMesh.pos[3*i];
    assert.equal(deckMesh.mk[2*i+1], x < 50 ? -3 : 0, '橋頭接縫與高架橋面不染路肩色，x=' + x);
  }
  const [x0, x1] = reverse ? [24, 10] : [10, 24];
  const { wall } = roadUnderpassGeometry({ roadWalls: [[x0, 30, x1, 30, 0, 0, 3, 3, 0, 1, 1]] });
  assert.equal(wall.col.length, wall.n * 4);
  for (let i = 0; i < wall.n; i++) {
    const top = wall.nor[4*i+1] > 0, foot = wall.pos[3*i+1] < 4;
    assert.equal(wall.col[4*i], top ? 255 : foot ? 132 : 239, '牆腳、牆頂與蓋板的方向');
  }
}
TW2.lane = false;
console.log('通過：兩方向車道路肩、窄路排除、橋頭轉接、擋牆明暗與上蓋。');
