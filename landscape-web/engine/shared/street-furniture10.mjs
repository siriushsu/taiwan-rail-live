export const trialNames = {
  busflag: "路側公車站牌",
  stoproof: "有遮棚紀錄的公車候車亭",
  postbox: "路邊郵筒",
  railpanel: "平交道嵌軌鋪面"
};
const steel = [0.39, 0.43, 0.44], trim = [0.065, 0.22, 0.25], light = [0.85, 0.85, 0.79], dark = [0.055, 0.07, 0.075];
const green = [0.038, 0.28, 0.12], red = [0.51, 0.075, 0.052], seat = [0.39, 0.27, 0.17];
export function furnitureLevel(coarse, extraR) {
  if (extraR <= 0) return 0;
  if (!coarse) return 3;
  return extraR <= 150 ? 1 : extraR <= 250 ? 2 : 3;
}
export function addFurniture(rows, active, camera, drawBox) {
  const { cx, cy, dist, level, coarse } = camera;
  if (!rows?.length || !level || dist > (coarse ? 215 : 285)) return 0;
  const radius = coarse ? [0, 38, 66, 95][level] : 150;
  let boxes = 0;
  for (const [kind, x10, y10, deg, variant, z] of rows) {
    const x = x10 / 10, y = y10 / 10, d = Math.hypot(x - cx, y - cy);
    if (d > radius || kind === 3 && (level < 2 || d > (coarse ? 48 : 80))) continue;
    if (!(kind === 1 ? active.busflag : kind === 2 ? active.stoproof : active.postbox)) continue;
    const a = deg * Math.PI / 180, nx = Math.sin(a), ny = Math.cos(a), detailed = level >= 2 && d < (coarse ? 48 : 80);
    const box = (u, v, base, w, h, depth, color) => {
      drawBox(x + u * ny + v * nx, y - u * nx + v * ny, z + base, nx, ny, w, h, depth, color);
      boxes++;
    };
    if (kind === 1) {
      box(0, 0, -0.12, 0.095, 2.99, 0.1, steel);
      box(0, 0, 1.16, 0.52, 1.65, 0.115, light);
      box(0, 0, 2.46, 0.54, 0.39, 0.14, trim);
      if (detailed) {
        for (const h of [2.16, 1.92, 1.68]) box(0, -0.063, h, 0.36, 0.046, 0.025, trim);
        box(0, -0.078, 2.6, 0.31, 0.052, 0.018, light);
      }
    } else if (kind === 2) {
      for (const u of [-1.57, 1.57]) box(u, 0.57, -0.17, 0.13, 2.79, 0.15, steel);
      box(0, 0, 2.57, 3.84, 0.15, 1.64, light);
      if (level >= 2) {
        box(0, -0.81, 2.49, 3.86, 0.16, 0.085, trim);
        box(0, 0.34, 0.45, 2.26, 0.11, 0.39, seat);
        for (const u of [-0.8, 0.8]) box(u, 0.34, -0.04, 0.1, 0.52, 0.24, steel);
      }
      if (detailed) box(0, 0.52, 0.65, 2.26, 0.25, 0.08, seat);
    } else {
      const body = variant ? red : green;
      box(0, 0, -0.1, 0.19, 0.92, 0.19, steel);
      box(0, 0, 0.76, 0.62, 0.82, 0.46, body);
      box(0, -0.02, 1.55, 0.65, 0.105, 0.53, body);
      box(0, -0.237, 1.37, 0.43, 0.076, 0.024, dark);
      if (detailed) box(0, -0.238, 1.12, 0.23, 0.095, 0.024, light);
    }
  }
  return boxes;
}
