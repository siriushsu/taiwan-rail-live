// 保留最近六個未轉換精度的頂點，供跨頁的逐值去重使用。
const RECENT = 6, PAGE_VERTICES = 512;
const MAX_VERTICES = PAGE_VERTICES + RECENT;

export function appendBuildingVertex(chunk, vertex, pack) {
  const stride = vertex.length;
  let data = chunk.data ??= new Float64Array(4 * stride);
  const first = Math.max(0, chunk.used - RECENT);
  for (let local = chunk.used - 1; local >= first; local--) {
    const offset = local * stride;
    let k = 0;
    while (k < stride && data[offset + k] === vertex[k]) k++;
    if (k === stride) {
      chunk.index.push(chunk.n - chunk.used + local);
      return;
    }
  }
  if (chunk.used * stride === data.length) {
    if (chunk.used === MAX_VERTICES) {
      chunk.pages.push(pack({ data, n: PAGE_VERTICES, index: [] }));
      data.copyWithin(0, PAGE_VERTICES * stride);
      chunk.used = RECENT;
    } else {
      const capacity = Math.min(MAX_VERTICES, chunk.used * 4);
      const grown = new Float64Array(capacity * stride);
      grown.set(data);
      chunk.data = data = grown;
    }
  }
  data.set(vertex, chunk.used * stride);
  chunk.used++;
  chunk.index.push(chunk.n++);
}

export function finishBuildingChunk(chunk, pack) {
  if (!chunk.pages.length) {
    const result = pack(chunk);
    chunk.data = null;
    return result;
  }
  chunk.pages.push(pack({ data: chunk.data, n: chunk.used, index: [] }));
  chunk.data = null;
  const n = chunk.n, idx = n > 65535 ? Uint32Array.from(chunk.index) : Uint16Array.from(chunk.index);
  const result = {};
  let bytes = idx.byteLength;
  for (const [key, first] of Object.entries(chunk.pages[0])) {
    if (key === 'idx' || !ArrayBuffer.isView(first)) continue;
    const components = first.length / chunk.pages[0].n;
    const merged = new first.constructor(n * components);
    let offset = 0;
    for (const page of chunk.pages) {
      const part = page[key];
      merged.set(part, offset);
      offset += part.length;
      page[key] = null;
    }
    result[key] = merged;
    bytes += merged.byteLength;
  }
  chunk.pages.length = 0;
  return { ...result, idx, n, bytes };
}

// 把一棟一棟分開打包的結果接成一塊，跟一口氣建出來的逐位元相同
export function mergeBuildingParts(parts, n, indices) {
  const result = {}, idx = n > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  let bytes = idx.byteLength;
  for (const [key, first] of Object.entries(parts[0])) {
    if (key === 'idx' || !ArrayBuffer.isView(first)) continue;
    const merged = new first.constructor(first.length / parts[0].n * n);
    let offset = 0;
    for (const part of parts) { merged.set(part[key], offset); offset += part[key].length; }
    result[key] = merged;
    bytes += merged.byteLength;
  }
  let vertex = 0, at = 0;
  for (const part of parts) {
    for (let i = 0; i < part.idx.length; i++) idx[at++] = part.idx[i] + vertex;
    vertex += part.n;
  }
  return { ...result, idx, n, bytes };
}
