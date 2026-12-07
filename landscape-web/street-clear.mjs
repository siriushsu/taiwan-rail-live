// 路邊機車（tile.worker.js streetObjects 推估的 moto）不要停進街景四項的公車站牌、候車亭、郵筒裡。
// 機車是推估的、街具有來源，重疊時拿掉機車。只看開著的那幾種街具（TW2.busflag／stoproof／postbox）。
// moto：Float32Array，每台 [x, y, z, 車頭方位弧度, 色]，格內公尺；furniture：roads.json street10 每筆 [種類, 東分米, 北分米, 法線方位度, 色款, 地面高]。
// 尺寸照 engine/shared/street-furniture10.mjs 的盒子（u＝沿街半寬、v＝沿法線半深，含一點餘裕）；機車照 street-mesh.mjs（長 1.75、寬 0.6）。
const HALF = { 1: [.3, .1], 2: [1.95, .88], 3: [.36, .3] }, MOTO = [.875, .3], GAP = .1;

// 兩個有方向的矩形（中心、兩軸單位向量、兩軸半長）在平面上有沒有重疊：分離軸檢查
function overlap(ax, ay, a1, a2, ah, bx, by, b1, b2, bh) {
  const dx = bx - ax, dy = by - ay;
  for (const [lx, ly] of [a1, a2, b1, b2]) {
    const r = ah[0] * Math.abs(a1[0] * lx + a1[1] * ly) + ah[1] * Math.abs(a2[0] * lx + a2[1] * ly)
      + bh[0] * Math.abs(b1[0] * lx + b1[1] * ly) + bh[1] * Math.abs(b2[0] * lx + b2[1] * ly);
    if (Math.abs(dx * lx + dy * ly) > r + GAP) return false;
  }
  return true;
}

export function clearMoto(moto, furniture, on) {
  const items = furniture.filter(([k]) => k === 1 ? on.busflag : k === 2 ? on.stoproof : k === 3 && on.postbox);
  if (!items.length) return moto;
  const keep = [];
  for (let i = 0; i < moto.length; i += 5) {
    const x = moto[i], y = moto[i + 1], a = moto[i + 3], m1 = [Math.cos(a), Math.sin(a)], m2 = [-m1[1], m1[0]];
    const hit = items.some(([k, x10, y10, deg]) => {
      const fx = x10 / 10, fy = y10 / 10;
      if (Math.hypot(fx - x, fy - y) > 3) return false;
      const r = deg * Math.PI / 180, nx = Math.sin(r), ny = Math.cos(r);   // street-furniture10.mjs：u 軸 (ny, −nx) 沿街、v 軸 (nx, ny) 往人行道
      return overlap(fx, fy, [ny, -nx], [nx, ny], HALF[k], x, y, m1, m2, MOTO);
    });
    if (!hit) keep.push(i);
  }
  if (keep.length * 5 === moto.length) return moto;
  const out = new Float32Array(keep.length * 5);
  keep.forEach((i, q) => out.set(moto.subarray(i, i + 5), q * 5));
  return out;
}
