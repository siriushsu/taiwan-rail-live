// 只畫看得到的那幾段。three 用包住整塊網格的球判斷要不要畫，一格 1280 公尺的房子球太大，整格都在畫面外也照畫。
// 房子先照位置排成一小區一小區（索引連續），畫之前用每一區的方框比對這次的鏡頭，把繪製範圍縮到看得到的區；沒分區的網格當成一整區。
const N = 8; // runs 每區 8 個數：索引起點、數量、方框 min xyz、max xyz（網格局部座標）
const hilbert = (n, x, y) => { let d = 0; for (let s = n >> 1; s > 0; s >>= 1) { const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0; d += s * s * ((3 * rx) ^ ry); if (!ry) { if (rx) { x = n - 1 - x; y = n - 1 - y; } [x, y] = [y, x]; } } return d; };
export function cellOf(ring, size, n) {
  let x = 0, y = 0; for (const p of ring) { x += p[0]; y += p[1]; }
  const c = (v) => Math.max(0, Math.min(n - 1, Math.floor(v / ring.length / size * n)));
  return hilbert(n, c(x), c(y));
}
// 相鄰的區排在一起；同一區維持原來的先後
export const byCell = (list, size, n) => list.map((b) => [b.rings[0]?.length ? cellOf(b.rings[0], size, n) : 0, b]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
// marks：[索引起點, 區號, 索引起點, 區號, …]，照索引順序
export function runsOf(pos, idx, marks) {
  const out = [];
  for (let i = 0; i < marks.length;) {
    let j = i + 2; while (j < marks.length && marks[j + 1] === marks[i + 1]) j += 2;
    const from = marks[i], to = j < marks.length ? marks[j] : idx.length; i = j;
    if (to <= from) continue;
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let k = from; k < to; k++) for (let d = 0, v = idx[k] * 3; d < 3; d++) { const u = pos[v + d]; if (u < b[d]) b[d] = u; if (u > b[d + 3]) b[d + 3] = u; }
    out.push(from, to - from, ...b);
  }
  return Float64Array.from(out);
}
const PAD = 0.5; // 公尺；方框多留一點，免得捨入誤差把邊上的面剔掉
export function geometryRuns(g) {
  if (g.userData.runs) return g.userData.runs;
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox;
  return g.userData.runs = Float64Array.of(0, g.index ? g.index.count : g.attributes.position.count, b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z);
}
const P = new Float64Array(24), MAX = 4, GAP = 6000;
// m＝局部座標 → 裁切空間（16 個數，欄優先）。回傳看得到的 [起點, 數量, …]。中間只隔一點點的併成一段，最多 MAX 段：多下一次繪製指令也要成本
export function visibleSpans(runs, m, out = []) {
  for (let k = 0; k < 6; k++) { const i = k >> 1, s = k & 1 ? -1 : 1; for (let c = 0; c < 4; c++) P[k * 4 + c] = m[3 + c * 4] + s * m[i + c * 4]; }
  out.length = 0;
  for (let r = 0; r < runs.length; r += N) {
    let see = true;
    for (let k = 0; k < 24 && see; k += 4) {
      const a = P[k], b = P[k + 1], c = P[k + 2];
      see = a * (a > 0 ? runs[r + 5] + PAD : runs[r + 2] - PAD) + b * (b > 0 ? runs[r + 6] + PAD : runs[r + 3] - PAD) + c * (c > 0 ? runs[r + 7] + PAD : runs[r + 4] - PAD) + P[k + 3] >= 0;
    }
    if (!see) continue;
    const n = out.length;
    if (n && runs[r] - out[n - 2] - out[n - 1] < GAP) out[n - 1] = runs[r] + runs[r + 1] - out[n - 2]; else out.push(runs[r], runs[r + 1]);
  }
  while (out.length > MAX * 2) {
    let at = 2, best = Infinity;
    for (let i = 2; i < out.length; i += 2) { const gap = out[i] - out[i - 2] - out[i - 1]; if (gap < best) { best = gap; at = i; } }
    out[at - 1] = out[at] + out[at + 1] - out[at - 2]; out.splice(at, 2);
  }
  return out;
}
// three 的網格：畫進畫面、畫進影子之前各算一次（兩次的鏡頭不同）。第一段交給 three 照常畫，其餘的在它畫完、狀態還在時補畫
export function cullSpans(THREE, mesh, runs) {
  if (!mesh) return mesh;
  if (runs?.length) mesh.geometry.userData.runs = runs;
  const M = cullSpans.m ||= new THREE.Matrix4(), S = [], before = (camera) => {
    const g = mesh.geometry;
    S.length = 0;
    if (!mesh.frustumCulled) return g.setDrawRange(0, Infinity); // 載入時先畫一次把資料送進顯示卡，要整塊
    visibleSpans(geometryRuns(g), M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld).elements, S);
    if (S.length) g.setDrawRange(S[0], S[1]); else g.setDrawRange(0, 0);
  }, after = (r, scene, camera, material) => {
    const g = mesh.geometry;
    for (let i = 2; i < S.length; i += 2) { g.setDrawRange(S[i], S[i + 1]); r.renderBufferDirect(camera, scene, g, material, mesh, null); }
    g.setDrawRange(0, Infinity);
  };
  mesh.onBeforeRender = (r, scene, camera) => before(camera);
  mesh.onAfterRender = (r, scene, camera, g, material) => after(r, scene, camera, material);
  mesh.onBeforeShadow = (r, o, camera, shadowCamera) => before(shadowCamera);
  mesh.onAfterShadow = (r, o, camera, shadowCamera, g, material) => after(r, null, shadowCamera, material);
  return mesh;
}
