// 全解析度高度只需保留有修正的區塊，其他頂點和地形建模用同一組粗網格。
const BLOCK = 16, BLOCKS = 32, WIDTH = 513, COARSE = 65, BLOCK_ROW = BLOCKS + 1;

export function packHeightGrid(terrain, heights) {
  const index = new Uint16Array(BLOCK_ROW * BLOCK_ROW);
  let count = 0;
  function mark(cell) { if (!index[cell]) index[cell] = ++count; }
  for (const [key, { delta }] of terrain.blocks) {
    const x = key % BLOCKS, y = Math.floor(key / BLOCKS), cell = y * BLOCK_ROW + x;
    for (let j = 0; j <= BLOCK; j++) for (let i = 0; i <= BLOCK; i++) {
      if (delta[j * (BLOCK + 1) + i]) mark(cell + (i === BLOCK ? 1 : 0) + (j === BLOCK ? BLOCK_ROW : 0));
    }
  }
  const blockValues = count * BLOCK * BLOCK;
  if (terrain.coarse.byteLength + index.byteLength + blockValues * Float32Array.BYTES_PER_ELEMENT >= heights.byteLength) return heights;
  const blocks = new Float32Array(blockValues);
  for (let cell = 0; cell < index.length; cell++) {
    const page = index[cell];
    if (!page) continue;
    const x = cell % BLOCK_ROW * BLOCK, y = Math.floor(cell / BLOCK_ROW) * BLOCK;
    const rowWidth = Math.min(BLOCK, WIDTH - x), end = Math.min(BLOCK, WIDTH - y);
    for (let j = 0; j < end; j++) {
      const start = (y + j) * WIDTH + x;
      blocks.set(heights.subarray(start, start + rowWidth), ((page - 1) * BLOCK + j) * BLOCK);
    }
  }
  return { coarse: terrain.coarse, index, blocks };
}

export function gridVertex(grid, x, y) {
  const page = grid.index[(y >>> 4) * BLOCK_ROW + (x >>> 4)];
  if (page) return grid.blocks[((page - 1) * BLOCK + (y & 15)) * BLOCK + (x & 15)];
  const ci = Math.min(COARSE - 2, x >>> 3), cj = Math.min(COARSE - 2, y >>> 3);
  const a = x / 8 - ci, b = y / 8 - cj, k = cj * COARSE + ci, q = grid.coarse;
  return Math.fround((q[k] * (1 - a) + q[k + 1] * a) * (1 - b) +
    (q[k + COARSE] * (1 - a) + q[k + COARSE + 1] * a) * b);
}

export function compactHeightAt(grid, i, j, a, b) {
  return (gridVertex(grid, i, j) * (1 - a) + gridVertex(grid, i + 1, j) * a) * (1 - b) +
    (gridVertex(grid, i, j + 1) * (1 - a) + gridVertex(grid, i + 1, j + 1) * a) * b;
}
