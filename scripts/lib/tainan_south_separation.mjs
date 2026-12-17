// 臺南地下化南端：北上銜接段（tainan-ug-link-w）與對向股道的分離。
// 2026-10-17 的銜接段是兩側各自用 Hermite 曲線接回地面線，沒看對向股道；西側往西收的時候切近東側，
// 兩軌中心最近只剩 2.64 m（車寬 2.9 m），會車時 3D 車身互穿。
// 做法：銜接段上離對向股道不到 SEP 的地方，沿原線形的局部法線往外（遠離對向）推出差額，
// 前後 TAPER 公尺用餘弦漸變；兩端點（OSM 地下線端點、地面線接點）不動，節點數不變。
// 只推西側一條：東側銜接段的內部節點同時是 2D 畫線（tra.json 縱貫線南段 shape）的點，推它會連帶改動
// 下游 16 站與 24 處平交道的里程；西側只在立體地圖用，推它不改 2D。
export const SEP_M = 4.0, TAPER_M = 60;

// coords：要推的線（[lon,lat]，端點不動）；others：對向股道的線（陣列的陣列）；toXY／toLL：公尺平面投影與反投影。
export function separateFromOpposing(coords, others, {toXY, toLL, sep = SEP_M, taper = TAPER_M, step = 0.5, maxIter = 40} = {}) {
  const P0 = coords.map(toXY), Q = others.map(o => o.map(toXY));
  const ptSeg = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)));
    const q = [a[0] + x * t, a[1] + y * t]; return {d: Math.hypot(p[0] - q[0], p[1] - q[1]), q}; };
  const nearest = p => { let best = {d: Infinity}; for (const P of Q) for (let i = 0; i < P.length - 1; i++) { const r = ptSeg(p, P[i], P[i + 1]); if (r.d < best.d) best = r; } return best; };
  const cum = P => P.reduce((a, p, i) => (a.push(i ? a[i - 1] + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), a), []);
  const s0 = cum(P0);
  // 每個內部節點的推移方向：原線形在該點的法線，朝遠離對向股道的一側
  const normal = P0.map((p, i) => {
    if (i === 0 || i === P0.length - 1) return [0, 0];
    const a = P0[i - 1], b = P0[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], q = nearest(p).q;
    return (p[0] - q[0]) * n[0] + (p[1] - q[1]) * n[1] >= 0 ? n : [-n[0], -n[1]];
  });
  const w = x => x >= taper ? 0 : 0.5 * (1 + Math.cos(Math.PI * x / taper));
  const off = P0.map(() => 0);
  const shape = () => P0.map((p, i) => [p[0] + normal[i][0] * off[i], p[1] + normal[i][1] * off[i]]);
  const deficits = P => { const out = [], s = cum(P);
    for (let i = 0; i < P.length - 1; i++) { const L = s[i + 1] - s[i];
      for (let k = 0; k * step <= L; k++) { const t = k * step / L, p = [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t], d = nearest(p).d;
        if (d < sep) out.push({s: s0[i] + (s0[i + 1] - s0[i]) * t, need: sep - d}); } }
    return out; };
  let iter = 0, def;
  for (; iter < maxIter; iter++) {
    def = deficits(shape()); if (!def.length) break;
    for (let i = 1; i < P0.length - 1; i++) off[i] += Math.max(0, ...def.map(x => (x.need + 0.002) * w(Math.abs(s0[i] - x.s))));
  }
  if (deficits(shape()).length) throw Error(`推 ${maxIter} 輪仍有地方離對向不到 ${sep} m`);
  const out = shape().map((p, i) => i === 0 || i === P0.length - 1 ? coords[i] : toLL(p));
  return {coordinates: out, offsetsM: off.map(v => +v.toFixed(3)), iterations: iter};
}
