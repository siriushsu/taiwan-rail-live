// 「這一點離軌道多遠」：蓋一塊場景要問幾萬次，原本每次都把整條軌道從頭比到尾。
// 這裡每 GROUP 段先記一個範圍盒，盒子比目前最近的還遠就整組跳過；每段的算式、比較順序都跟場景包裡的一樣，
// 所以距離與選中的軌道點一個位元都不差。場景包由 scripts/patch_ride_near.mjs 接到這裡；沒載入就照原本的算。
const GROUP = 12, { min, max, sqrt } = Math, lines = new WeakMap();
let last = null, map = null;
function survey(line) {
  const n = line.length, seg = new Float64Array(n * 4), box = [];
  for (let i = 0; i < n; i++) {
    const p = line[i], q = line[i + 1] || p;
    seg[i * 4] = p[0], seg[i * 4 + 1] = p[1], seg[i * 4 + 2] = q[0] - p[0], seg[i * 4 + 3] = q[1] - p[1];
    if (i % GROUP === 0) box.push(1 / 0, -1 / 0, 1 / 0, -1 / 0);
    const b = box.length - 4;
    box[b] = min(box[b], p[0], q[0]), box[b + 1] = max(box[b + 1], p[0], q[0]), box[b + 2] = min(box[b + 2], p[1], q[1]), box[b + 3] = max(box[b + 3], p[1], q[1]);
  }
  return { n, seg, box: Float64Array.from(box), hint: 0 };
}
function gap(seg, i, x, y) {
  const M = seg[i + 2], w = seg[i + 3], R = x - seg[i], U = y - seg[i + 1], F = max(0, min(1, (R * M + U * w) / (M * M + w * w || 1))), B = R - M * F, k = U - w * F;
  return B * B + k * k;
}
// 回傳最近的軌道點（沒有就 null），距離放在 near90.d
export function near(line, x, y) {
  if (line !== last || map.n !== line.length) {
    last = line, map = lines.get(line);
    if (map?.n !== line.length) lines.set(line, map = survey(line));
  }
  const { n, seg, box } = map;
  let D = 1 / 0, at = -1;
  if (n) {
    // 上次最近的那段先算一次，當作「不可能比這更遠」的上限；多留一點餘裕，捨入誤差才不會跳錯組
    let limit = gap(seg, map.hint * 4, x, y);
    limit += limit * 1e-9 + 1e-6;
    for (let g = 0, i = 0; i < n; g += 4) {
      const end = min(n, i + GROUP), dx = max(0, box[g] - x, x - box[g + 1]), dy = max(0, box[g + 2] - y, y - box[g + 3]);
      if (dx * dx + dy * dy > limit) { i = end; continue; }
      for (; i < end; i++) {
        const E = gap(seg, i * 4, x, y);
        if (E < D) D = E, at = i;
      }
      if (D < limit) limit = D + D * 1e-9 + 1e-6;
    }
  }
  near.d = sqrt(D);
  if (at < 0) return null;
  map.hint = at;
  const k = at * 4, M = seg[k + 2], w = seg[k + 3];
  return max(0, min(1, ((x - seg[k]) * M + (y - seg[k + 1]) * w) / (M * M + w * w || 1))) < .5 ? line[at] : line[at + 1] || line[at];
}
near.d = 1 / 0;
globalThis.near90 = near;
