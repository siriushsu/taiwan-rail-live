export const TW_HOUSES_VERSION = 1;
const lerp = (T, v) => {
  if (v <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (v <= T[i][0]) {
    const a = T[i - 1], b = T[i];
    return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]);
  }
  return T.at(-1)[1];
};
const LOW = [[0, 1.7], [6, 2.2], [9, 2.7], [12, 3.1], [15, 3.7], [18, 4.2], [22, 4.6], [30, 5]];
const P_TALL = [[6, 0], [9, 0.03], [12, 0.07], [15, 0.12], [18, 0.2], [22, 0.32], [26, 0.45], [30, 0.6], [36, 0.7]];
const TALL = [[9, 7], [12, 7.6], [18, 10], [22, 12], [30, 15.5], [40, 20], [62, 26]];
export function floorsOf({ type, area, anbh, g, t }) {
  const low = lerp(LOW, anbh);
  if (type === "townhouse") return Math.max(1, Math.min(5, Math.round(Math.min(low, 4.4) - 0.1 + g * 0.7)));
  const k = area < 120 ? 0.15 : area < 250 ? 0.5 : area < 500 ? 1 : 1.4, pTall = Math.min(0.9, lerp(P_TALL, anbh) * k);
  if (t < pTall) return Math.max(7, Math.min(anbh >= 26 ? 30 : 16, Math.round(lerp(TALL, anbh) + g * 2.5)));
  return Math.max(2, Math.min(6, Math.round(low + 0.5 + g * 0.8)));
}
export const ROOF_PAL = [
  ["#e6e2d6", 16, "white"],
  ["#dcd7c9", 14, "white"],
  ["#efece4", 6, "white"],
  ["#d8c9a8", 9, "beige"],
  ["#cbb98f", 5, "beige"],
  ["#bfae8c", 4, "beige"],
  ["#c4c4bc", 11, "light"],
  ["#b2b3ac", 8, "light"],
  ["#93948f", 5, "grey"],
  ["#75777a", 3, "grey"],
  ["#b5462f", 5, "red"],
  ["#a23d2c", 3, "red"],
  ["#c65f3e", 3, "red"],
  ["#8e5b46", 3, "brown"],
  ["#a8806a", 3, "brown"],
  ["#a8c3ad", 3, "green"],
  ["#7ba58c", 3, "green"],
  ["#5b8f70", 2, "green"],
  ["#7397bd", 1.5, "blue"],
  ["#4f79a6", 1, "blue"],
  ["#d0d4d3", 5, "silver"]
];
export const SHEET_PAL = [
  ["#d0d4d3", 14, "silver"],
  ["#b9bcbb", 12, "silver"],
  ["#e3e3dd", 9, "white"],
  ["#a0a5a6", 7, "grey"],
  ["#6b7072", 3, "grey"],
  ["#4f79a6", 8, "blue"],
  ["#6f93b8", 6, "blue"],
  ["#8fb0cc", 3, "blue"],
  ["#b5462f", 8, "red"],
  ["#a23d2c", 5, "red"],
  ["#8a5a3c", 3, "brown"],
  ["#5b8f70", 5, "green"],
  ["#7ba58c", 4, "green"],
  ["#c8c0b0", 5, "beige"]
];
const REGION_K = {
  north: { grey: 1.6, light: 1.2, beige: 1.3, white: 0.8, red: 0.8, brown: 1.2 },
  south: { red: 1.7, brown: 1.3, white: 1.1 },
  east: { white: 1.3, light: 1.2, green: 1.2 }
};
export const regionOf = (county) => /臺北|台北|新北|基隆|桃園/.test(county || "") ? "north" : /宜蘭|花蓮|臺東|台東/.test(county || "") ? "east" : "south";
const rgb255 = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const lcc = (c) => {
  const L = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  return [L, c[0] - L, c[2] - L];
};
export function roofColorOf({ obs, n, metal, region, r, j }) {
  if (obs && n >= 8) {
    const [L, cr, cb] = lcc(obs), k2 = Math.max(96, Math.min(232, L)) / Math.max(1, L), s = 1.15;
    return toHex([L + cr * s, L - (0.3 * cr + 0.11 * cb) * s / 0.59, L + cb * s].map((v) => v * k2));
  }
  const pal = metal ? SHEET_PAL : ROOF_PAL, K = REGION_K[region] || {}, o = obs ? lcc(obs) : null, trust = !o ? 0 : n >= 4 ? 1 : n >= 2 ? 0.6 : 0.3;
  const w = pal.map(([hex, pw, cls]) => {
    let x = pw * (K[cls] ?? 1);
    if (o) {
      const c = lcc(rgb255(hex)), d2 = ((c[0] - o[0]) / 60) ** 2 + ((c[1] - o[1]) ** 2 + (c[2] - o[2]) ** 2) / (14 * 14);
      x *= Math.exp(-d2 * 0.5 * trust);
    }
    return x;
  });
  let t = r * w.reduce((s, x) => s + x, 0), i = 0;
  for (; i < w.length - 1; i++) if ((t -= w[i]) < 0) break;
  const k = 1 + (j - 0.5) * 0.1;
  return toHex(rgb255(pal[i][0]).map((v) => v * k));
}
export const looksSheet = (hex) => {
  const [, cr, cb] = lcc(rgb255(hex));
  return Math.hypot(cr, cb) > 16;
};
// 衛星量到的屋頂色提亮過頭時，紅、橘會亮得像螢光；有顏色的屋頂壓回曬過的亮度，白灰屋頂不動
const sunned = (hex) => {
  const c = rgb255(hex), hi = Math.max(...c);
  return hi > 205 && hi - Math.min(...c) > 48 ? toHex(c.map((v) => v * 205 / hi)) : hex;
};
export const rcOf = (b) => b.tw2Roof || b.tw2T || b.tw2Tank || b.tw2Gh || b.tw2Gym || b.tw2Stand || b.tw2Plain ? null : b.rc ? sunned(b.rc) : null;
export function roofPaint(rc, sheetAll, deckOf, sheetRoofOf) {
  if (!rc) return { deck: deckOf, sheet: sheetRoofOf };
  return { deck: () => rc, sheet: sheetAll || looksSheet(rc) ? (key, k = 0) => k ? toHex(rgb255(rc).map((v) => v * (0.96 + k * 37 % 7 * 0.0133))) : rc : sheetRoofOf };
}
