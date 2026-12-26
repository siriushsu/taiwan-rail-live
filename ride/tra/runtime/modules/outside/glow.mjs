// 本車的窗光與車底暗部：把列車現在在軌道上的位置與每扇窗的位置交給 night/train-light.js，由窗外的材質自己算亮度。
const PAD = 8, STEPS = 24, WIDE = 2048, SOFT = [.14, .42, 1.1, 2.8];
// 整列車的窗：離車頭多遠、半寬、亮度。車門玻璃比較小，算暗一點
export function windowsOf(parts, mids, shapes, layout) {
  return parts.flatMap((p, i) => {
    const s = shapes?.[i]; if (s?.empty) return [];
    const o = s || layout(p), way = (p.flip ? -1 : 1) * (s?.m || 1), glass = s ? [...s.glass, ...s.tall] : o.panes.filter(q => q.role === 'seat'), dw = s ? s.dw : p.doors;
    return [...glass.map(q => [q.z, q.w / 2 - .04, .85]), ...o.doors.map(z => [z, dw / 2 - .2, .55])].map(([z, h, k]) => [mids[i] - z * way, h, k]);
  });
}
// 刻意拆成小函式：全部寫在同一個迴圈裡，較新的 Safari 引擎編譯時會整頁當掉
const edge = (x, r) => { const t = Math.min(1, Math.max(0, x / r / 2 + .5)); return t * t * (3 - 2 * t); };
function add(sum, step, at, h, k, r) {
  const from = Math.max(0, Math.floor((at + PAD - h - r) / step)), to = Math.min(WIDE, (at + PAD + h + r) / step + 1);
  for (let x = from; x < to; x++) { const z = (x + .5) * step - PAD - at; sum[x] += k * (edge(z + h, r) - edge(z - h, r)); }
}
export function tableOf(windows, length) {
  const out = new Uint8Array(WIDE * 4), step = (length + PAD * 2) / WIDE;
  for (let j = 0; j < SOFT.length; j++) {
    const sum = new Float32Array(WIDE);
    for (const w of windows) add(sum, step, w[0], w[1], w[2], SOFT[j]);
    for (let x = 0; x < WIDE; x++) out[x * 4 + j] = Math.min(255, sum[x] * 255);
  }
  return out;
}
// 這一處有多少是在橋上，0～1：前後十公尺平均，列車開過橋頭時地上的光才是慢慢變，不會一格一格跳
const decks = new WeakMap();
function deck(n, s) {
  let m = decks.get(n); if (!m) decks.set(n, m = new Map());
  const at = j => { let v = m.get(j); if (v === undefined) { v = 0; for (let k = -2; k <= 2; k++) if (n.kind?.((j + k) * 4) === 1) v += .2; m.set(j, v); } return v; }, i = Math.floor(s / 4), f = s / 4 - i;
  return at(i) * (1 - f) + at(i + 1) * f;
}
// 車頭到車尾拉一條水平直線，把它切成等長的小格，記下每一格軌道偏離直線多少。彎道再急，地上每一點也只要查一次
export function follow(n, s0, way, length, count, out) {
  const back = [], along = [], high = [], P = d => n.at(s0 - way * d);
  for (let L = length + PAD * 2; ; L -= 1.5) { // 繞圈的路段車尾會折回來，只留沒折回的那一截
    const p = P(-PAD), q = P(L - PAD), dx = q.x - p.x, dz = q.z - p.z, far = Math.hypot(dx, dz) || 1, ax = dx / far, az = dz / far; let ok = true;
    for (let k = 0; k <= STEPS; k++) { const d = L * k / STEPS - PAD, r = k === 0 ? p : k === STEPS ? q : P(d); back[k] = d; along[k] = (r.x - p.x) * ax + (r.z - p.z) * az; if (k && along[k] - along[k - 1] < L / STEPS * .2) ok = false; }
    if (!ok && L > 12) continue;
    const { nodes, o, a } = out, h = far / count; let k = 0, lo = 0, hi = 0;
    for (let j = 0; j <= count; j++) {
      while (k < STEPS - 1 && along[k + 1] < h * j) k++;
      const d = back[k] + (back[k + 1] - back[k]) * (h * j - along[k]) / (along[k + 1] - along[k]), r = P(d), side = (r.z - p.z) * ax - (r.x - p.x) * az, e = j * 4;
      nodes[e] = side; nodes[e + 1] = r.y - p.y; nodes[e + 2] = d; high[j] = Math.round(deck(n, s0 - way * d) * 63) * 8; lo = Math.min(lo, side); hi = Math.max(hi, side);
    }
    for (let j = 0; j <= count; j++) { const l = Math.max(0, j - 1), r = Math.min(count, j + 1); nodes[j * 4 + 3] = (nodes[r * 4] - nodes[l * 4]) / (h * (r - l)); }
    nodes[3] = 2 * nodes[3] - nodes[7]; nodes[count * 4 + 3] = 2 * nodes[count * 4 + 3] - nodes[count * 4 - 1];
    for (let j = 0; j <= count; j++) nodes[j * 4 + 3] = Math.max(-3.9, Math.min(3.9, nodes[j * 4 + 3])) + high[j];
    o[0] = p.x; o[1] = p.y; o[2] = p.z; a[0] = ax; a[1] = az; out.length = far * .9999; out.lo = lo; out.hi = hi; return out;
  }
}
export function createGlow(T, { parts, mids, shapes, layout, half, height }) {
  const G = window.RideTrainLight; if (!G || G.state.error) return null;
  const U = G.uniforms, D = G.data, at = G.at, count = G.state.n, length = mids.at(-1) + parts.at(-1).lengthM / 2, mine = { nodes: D, o: [0, 0, 0], a: [1, 0], length: 0, scene: null };
  const map = new T.DataTexture(tableOf(windowsOf(parts, mids, shapes, layout), length), WIDE, 1); map.minFilter = map.magFilter = T.LinearFilter; map.needsUpdate = true;
  return {
    place(scene, n, s0, way, light, dark) {
      follow(n, s0, way, length, count, mine); mine.scene = scene; G.state.train = mine;
      const r = light > 0 ? half + 9 : parts[0].width * .9; // 白天只有車底暗部，範圍小很多
      D[at + 7] = count / mine.length; D[at + 11] = mine.lo - r * 1.5; D[at + 15] = mine.hi + r * 1.5;
      D[at + 16] = light; D[at + 17] = half; D[at + 18] = height; D[at + 19] = dark;
      D[at + 20] = 1 / (length + PAD * 2); D[at + 21] = PAD * D[at + 20]; D[at + 22] = 1 / (parts[0].width * .875); D[at + 23] = PAD; U.tlT.value = map;
    },
    leave() { if (G.state.train === mine) G.state.train = null; },
    dispose() { this.leave(); if (U.tlT.value === map) U.tlT.value = null; map.dispose(); }
  };
}
