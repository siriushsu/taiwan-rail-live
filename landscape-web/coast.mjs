// 近景挖掉第一級遠景的某格時，若留下的遠景較高，近景向下的裙邊蓋不住裂縫。
// 只在穿過海平面的內格線加兩側裙邊。保留格線交點及沙灘落到海平面的兩個樣點，
// 其餘沿用 RTIN 的選點，避免把全部 40 m 格點都塞進平坦海面。
export function coastCuts(h, n) {
  const g = (n - 1) / 4, lines = [];
  // 內陸也有零高程。至少一條內格線有連續半格（16 個 40 m 跨距）的海平面才處理。
  let force = null, openSea = false;
  for (let c = g; c < n - 1; c += g) for (const vertical of [true, false]) {
    const stride = vertical ? n : 1;
    let a = vertical ? c : c * n, active = false, spans = 0;
    for (let k = 1; k < n; k++) {
      const b = a + stride;
      spans = h[a] === 0 && h[b] === 0 ? spans + 1 : 0;
      if (spans >= g / 2) openSea = true;
      if ((h[a] === 0 && h[b] > 0) || (h[b] === 0 && h[a] > 0)) {
        force ??= new Uint8Array(n * n);
        force[a] = force[b] = 1;
        active = true;
      }
      a = b;
    }
    if (active) lines.push(vertical ? { x: c } : { y: c });
  }
  if (!openSea || !force) return null;
  for (let y = 0; y < n; y += g) for (let x = 0; x < n; x += g) force[y * n + x] = 1;
  return { force, lines };
}

export function coastSkirtLines(mesh, cuts, step) {
  const lines = [];
  for (const line of cuts.lines) {
    const vertical = line.x !== undefined, points = [];
    for (let i = 0; i < mesh.verts; i++) {
      const x = mesh.pos[i * 3] / step, y = -mesh.pos[i * 3 + 2] / step;
      if (vertical ? x === line.x : y === line.y) points.push(vertical ? y : x);
    }
    points.sort((a, b) => a - b);
    for (const side of [-.5, .5]) lines.push({ ...line, points, side });
  }
  return lines;
}
