// 同一面外牆被兩棟建築各畫一次（大樓範圍內另有一塊較小的建築，外牆貼在同一條線上、朝同一側）時，兩套窗戶會互搶、一格一格閃。
// 把面積較小那棟的共用牆往內縮 INSET 公尺；其他牆、棟數與順序都不動（店面資料靠索引對應）。只處理同一塊圖磚內。
const INSET = 0.15, CELL = 10, MIN_LEN = 1.5, MAX_GAP = 0.06, PAR = 0.999;
const area2 = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
export function separateCoplanarWalls(buildings) {
  const grid = new Map(), info = [], cut = new Map();
  buildings.forEach((b, bi) => {
    const r = b.rings?.[0]; if (!r || r.length < 3) return;
    const a = area2(r), s = Math.sign(a) || 1, closed = r.length > 3 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1];
    info[bi] = { r, s, a: Math.abs(a), n: closed ? r.length - 1 : r.length, closed };
    for (let i = 0, n = info[bi].n; i < n; i++) {
      const p = r[i], q = r[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < MIN_LEN) continue;
      const e = { bi, i, p, q, L, ux: (q[0] - p[0]) / L, uy: (q[1] - p[1]) / L }, seen = new Set();
      for (let d = 0; d <= L + CELL / 2; d += CELL / 2) { const t = Math.min(d, L), k = Math.floor((p[0] + e.ux * t) / CELL) + ',' + Math.floor((p[1] + e.uy * t) / CELL); if (seen.has(k)) continue; seen.add(k); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(e); }
    }
  });
  for (const l of grid.values()) for (let x = 0; x < l.length; x++) for (let y = x + 1; y < l.length; y++) {
    const A = l[x], B = l[y]; if (A.bi === B.bi) continue;
    if ((A.ux * B.ux + A.uy * B.uy) * info[A.bi].s * info[B.bi].s < PAR) continue;           // 背對背的共用牆藏在兩棟中間，看不到
    const off = (P) => Math.abs((P[0] - A.p[0]) * A.uy - (P[1] - A.p[1]) * A.ux); if (off(B.p) > MAX_GAP || off(B.q) > MAX_GAP) continue;
    const at = (P) => (P[0] - A.p[0]) * A.ux + (P[1] - A.p[1]) * A.uy, u = at(B.p), v = at(B.q);
    if (Math.min(A.L, Math.max(u, v)) - Math.max(0, Math.min(u, v)) < MIN_LEN) continue;
    const S = info[A.bi].a < info[B.bi].a || (info[A.bi].a === info[B.bi].a && A.bi > B.bi) ? A : B; let c = cut.get(S.bi); if (!c) cut.set(S.bi, c = new Set()); c.add(S.i);
  }
  for (const [bi, edges] of cut) {
    const { r, s, n, closed } = info[bi], line = (i) => { const p = r[i], q = r[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, d = edges.has(i) ? INSET : 0, ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L; return { x: p[0] - uy * s * d, y: p[1] + ux * s * d, ux, uy, ox: -uy * s * d, oy: ux * s * d }; };
    const out = []; for (let i = 0; i < n; i++) {
      const a = line((i + n - 1) % n), b = line(i), k = a.ux * b.uy - a.uy * b.ux;
      if (Math.abs(k) < 0.2) { const o = Math.hypot(a.ox, a.oy) > Math.hypot(b.ox, b.oy) ? a : b; out.push([r[i][0] + o.ox, r[i][1] + o.oy, ...r[i].slice(2)]); continue; }
      const t = ((b.x - a.x) * b.uy - (b.y - a.y) * b.ux) / k; out.push([a.x + a.ux * t, a.y + a.uy * t, ...r[i].slice(2)]);
    }
    if (closed) out.push([...out[0]]); buildings[bi].rings = [out, ...buildings[bi].rings.slice(1)];
  }
  return cut.size;
}
