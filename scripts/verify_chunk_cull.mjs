// 新地景只畫看得到的那幾段（landscape-web/chunk-cull.mjs）。被略過的每一個三角形，三個頂點都要落在同一個裁切面外側；少畫了就紅。
//   node scripts/verify_chunk_cull.mjs
import assert from 'node:assert/strict';
import { byCell, cellOf, runsOf, visibleSpans } from '../landscape-web/chunk-cull.mjs';
import * as THREE from '../landscape-web/engine/vendor/three.module.js';

let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const SIZE = 1280, houses = Array.from({ length: 6000 }, (_, i) => { const x = rnd() * SIZE, y = rnd() * SIZE, w = 4 + rnd() * 12, d = 6 + rnd() * 20; return { id: i, h: 3 + rnd() * (i % 50 ? 15 : 120), rings: [[[x, y], [x + w, y], [x + w, y + d], [x, y + d]]] }; });
const list = byCell(houses, SIZE, 8), pos = [], idx = [], marks = [];
assert.deepEqual(new Set(list.map(b => b.id)), new Set(houses.map(b => b.id)), '排序不能漏掉房子');
for (const b of list) {
  marks.push(idx.length, cellOf(b.rings[0], SIZE, 8));
  const r = b.rings[0], v = pos.length / 3;
  for (const z of [0, b.h]) for (const [x, y] of r) pos.push(x, z, -y);
  for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; idx.push(v + k, v + n, v + n + 4, v + k, v + n + 4, v + k + 4); }
  idx.push(v + 4, v + 5, v + 6, v + 4, v + 6, v + 7);
}
const runs = runsOf(pos, idx, marks);
for (let i = 0, at = 0; i < runs.length; i += 8) { assert.equal(runs[i], at, '各區要首尾相接'); at += runs[i + 1]; if (i + 8 >= runs.length) assert.equal(at, idx.length, '各區合起來是整塊'); }

const center = new THREE.Vector3(SIZE / 2, 0, -SIZE / 2);
let drawn = 0, needed = 0, total = 0, most = 0;
for (let n = 0; n < 240; n++) {
  const shadow = n % 3 === 0, cam = shadow ? new THREE.OrthographicCamera(-300, 300, 300, -300, 1, 3000) : new THREE.PerspectiveCamera(20 + rnd() * 50, .55, 1, 4000);
  const at = center.clone().add(new THREE.Vector3((rnd() - .5) * 2200, 0, (rnd() - .5) * 2200)), a = rnd() * 6.283, far = 60 + rnd() * 1400;
  cam.position.set(at.x + Math.cos(a) * far, 30 + rnd() * 900, at.z + Math.sin(a) * far); cam.lookAt(at); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const m = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).elements, spans = visibleSpans(runs, m), keep = new Uint8Array(idx.length / 3);
  most = Math.max(most, spans.length / 2);
  for (let i = 0; i < spans.length; i += 2) { if (i) assert.ok(spans[i] >= spans[i - 2] + spans[i - 1], '各段不能重疊'); keep.fill(1, spans[i] / 3, (spans[i] + spans[i + 1]) / 3); }
  const clip = new Float64Array(pos.length / 3 * 4);
  for (let v = 0; v < pos.length / 3; v++) for (let c = 0; c < 4; c++) clip[v * 4 + c] = m[c] * pos[v * 3] + m[c + 4] * pos[v * 3 + 1] + m[c + 8] * pos[v * 3 + 2] + m[c + 12];
  for (let t = 0; t < keep.length; t++) {
    let gone = false;
    for (let k = 0; k < 6 && !gone; k++) { const s = k & 1 ? -1 : 1, c = k >> 1; gone = [0, 1, 2].every(q => { const v = idx[t * 3 + q] * 4; return clip[v + 3] + s * clip[v + c] < 0; }); }
    if (!gone) { needed++; assert.ok(keep[t], `第 ${n} 個鏡頭少畫了看得到的三角形 ${t}`); }
    drawn += keep[t];
  }
  total += keep.length;
}
assert.ok(most <= 4, '一塊網格最多分 4 段畫');
assert.ok(drawn < total * .6, '應該明顯少畫');
console.log(`240 個鏡頭都沒有少畫；看得到的 ${(needed / total * 100).toFixed(1)}%，實際送出 ${(drawn / total * 100).toFixed(1)}%（原本 100%），最多 ${most} 段`);
