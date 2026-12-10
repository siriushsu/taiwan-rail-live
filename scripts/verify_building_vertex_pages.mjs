// 從 repo 根目錄執行 node scripts/verify_building_vertex_pages.mjs。
import assert from 'node:assert/strict';
import { appendBuildingVertex, finishBuildingChunk } from '../landscape-web/building-vertex-pages.mjs';
import { packChunk } from '../landscape-web/engine/buildings.worker.js';

function check(count, checkBoundaries = false) {
  const raw = { data: [], index: [], n: 0 };
  const chunk = { data: null, used: 0, pages: [], index: [], n: 0 };
  const vertex = new Float64Array(28);

  function emit(id, difference = 0) {
    vertex[0] = id;
    for (let k = 1; k < vertex.length; k++) vertex[k] = ((id + 3 * k) % 67 - 8) / 43;
    vertex[1] = difference;
    // 參照演算法保留所有 double，只比對最後六個相異頂點。
    let match = raw.n;
    for (let q = raw.n - 1; q >= Math.max(0, raw.n - 6); q--) {
      if (vertex.every((value, k) => value === raw.data[q * vertex.length + k])) {
        match = q;
        break;
      }
    }
    if (match === raw.n) {
      raw.data.push(...vertex);
      raw.n++;
    }
    raw.index.push(match);
    appendBuildingVertex(chunk, vertex, packChunk);
  }

  for (let i = 0; i < count; i++) emit(i);
  if (checkBoundaries) {
    // 518 個相異頂點後，512 還在六個之內。加入 518 觸發換頁後，513 留著而 512 過期。
    emit(512); emit(518); emit(513); emit(512);
    // 前兩個輸出到 float32 會相等，在去重時仍要分開。NaN 與正負零照 JS 的 ===。
    emit(600, 1); emit(600, 1 + Number.EPSILON); emit(600, 1);
    emit(601, NaN); emit(601, NaN); emit(602, -0); emit(602, 0);
    assert.deepEqual(raw.index.slice(count), [512, 518, 513, 519, 520, 521, 520, 522, 523, 524, 524]);
  }

  if (count === 4) assert.ok(chunk.data.byteLength <= 4096, '單一四邊形配置了整頁暫存');
  const expected = packChunk(raw), actual = finishBuildingChunk(chunk, packChunk);
  assert.equal(chunk.data, null, '完成的區塊仍保留原始 double 頂點');
  assert.equal(actual.n, raw.n);
  assert.equal(actual.bytes, expected.bytes);
  assert.equal(actual.idx.constructor, raw.n > 65535 ? Uint32Array : Uint16Array);
  assert.deepEqual(Object.keys(actual), Object.keys(expected));
  for (const [key, attribute] of Object.entries(expected)) {
    if (!ArrayBuffer.isView(attribute)) continue;
    const out = actual[key];
    assert.equal(out.constructor, attribute.constructor, key);
    const bytes = view => Buffer.from(view.buffer, view.byteOffset, view.byteLength);
    assert.ok(bytes(out).equals(bytes(attribute)), `頂點數 ${raw.n} 的 ${key} 位元組不同`);
  }
}

for (const count of [0, 1, 4, 16, 64, 256, 511, 512, 517, 518, 519, 1025, 65535, 65536]) check(count);
check(518, true);
console.log('建物頂點的分頁、跨頁去重、精度與索引寬度皆與參照逐位元組相同。');
