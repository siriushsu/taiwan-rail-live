// 每條外圈邊至多建四個牆頂點、一個屋頂頂點。簡化或略過短邊只會減少用量。
export function simpleBuildingBuffers(list, i8) {
  let maxVertices = 0, maxIndices = 0;
  for (const b of list) {
    const length = b.rings[0]?.length || 0;
    if (length < 3) continue;
    maxVertices += length * 5;
    maxIndices += length * 6 + (length - 2) * 3;
    // 大樓屋頂上的構造物
    for (const [ring] of b.tower?.prims || []) {
      maxVertices += ring.length * 5;
      maxIndices += ring.length * 6 + (ring.length - 2) * 3;
    }
  }
  const pos = new Float32Array(maxVertices * 3);
  const nor = new Int8Array(maxVertices * 4);
  const col = new Uint8Array(maxVertices * 4);
  const indices = maxVertices > 65535 ? new Uint32Array(maxIndices) : new Uint16Array(maxIndices);
  let used = 0;

  function put(v, x, y, z, nx, ny, nz, color, shade) {
    const p = v * 3, a = v * 4;
    pos[p] = x;
    pos[p + 1] = z;
    pos[p + 2] = -y;
    nor[a] = i8(nx);
    nor[a + 1] = i8(nz);
    nor[a + 2] = i8(-ny);
    col[a] = Math.round(Math.min(1, color[0] * shade) * 255);
    col[a + 1] = Math.round(Math.min(1, color[1] * shade) * 255);
    col[a + 2] = Math.round(Math.min(1, color[2] * shade) * 255);
    col[a + 3] = 255;
    return v;
  }
  const idx = {
    get length() { return used; },
    push(a, b, c, d, e, f) {
      indices[used++] = a;
      indices[used++] = b;
      indices[used++] = c;
      if (d !== undefined) {
        indices[used++] = d;
        indices[used++] = e;
        indices[used++] = f;
      }
    }
  };
  const trim = (array, length) => length === array.length ? array : array.slice(0, length);
  function finish(n) {
    const idx = n <= 65535 && indices instanceof Uint32Array
      ? new Uint16Array(indices.subarray(0, used))
      : trim(indices, used);
    return { pos: trim(pos, n * 3), nor: trim(nor, n * 4), col: trim(col, n * 4), idx, n, count: list.length };
  }
  return { nor, col, idx, put, finish };
}
