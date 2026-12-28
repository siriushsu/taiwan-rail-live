// 台灣大樓的外觀款式：七層以上的住宅、辦公、旅館、百貨，一棟歸到一種立面，近景與中景用同一套規則畫，拉近拉遠不會變樣。
// 款式（st）
//   1 小口磚住宅（直條兩色、方窗、陽台一直條）  2 石材豪宅（粗柱、深色窗間牆）      3 深色磚配淺色陽台
//   4 直條格柵住宅                              5 環繞陽台（一層一片樓板）          6 玻璃帷幕
//   7 石材直窗辦公、旅館                        8 橫帶窗舊辦公                      9 石材大框配玻璃
//  10 早年大廈（水泥、鐵窗、外推陽台）         11 百貨賣場（大片實牆）             12 裙樓（石柱配大玻璃）      15 素面（屋頂上的構造物）
import { vhash } from "./tw-variety.mjs";
import { orientedBox } from "../kit-building-appearance.js";
import { TOWER_HINTS } from "./tw-tower-hints.mjs";
export const TOWER_PLAIN = 15, TOWER_CODE = 4;
const pick = (list, r) => {
  let t = r * list.reduce((s, x) => s + x[1], 0);
  for (const x of list) if ((t -= x[1]) < 0) return x[0];
  return list.at(-1)[0];
};
const mul = (hex, k) => "#" + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, "0")).join("");
// 各款的牆面主色
const WALLS = {
  1: [["#cdbfa8", 10], ["#c4a898", 10], ["#a9a7a0", 8], ["#b89f84", 7], ["#d8cfbd", 10], ["#a8705a", 4], ["#8d7264", 6], ["#a5adb0", 4], ["#d9d8d2", 9], ["#97816e", 5]],
  2: [["#d3ccbf", 9], ["#c6bcab", 9], ["#bdb6aa", 8], ["#dad5ca", 8], ["#a89c8b", 6], ["#8f857a", 5], ["#b7b0a8", 6]],
  3: [["#5b5855", 7], ["#6b635c", 9], ["#7a7169", 9], ["#53585c", 6], ["#8b837b", 8], ["#7d6656", 7], ["#6a7276", 6], ["#96918a", 5]],
  4: [["#dedcd6", 10], ["#d2d0ca", 8], ["#c9c5bd", 7], ["#e3e0d9", 7], ["#b9aa95", 4]],
  5: [["#ddd6c8", 9], ["#e0ddd6", 9], ["#cfc9be", 7], ["#d6c9b2", 6]],
  6: [["#5f7f93", 7], ["#4d6a7a", 6], ["#557a74", 7], ["#39454d", 5], ["#7790a0", 6], ["#6f7f86", 7], ["#4a5f58", 4], ["#6e5b48", 7], ["#574a3f", 4], ["#8a7a66", 4]],
  7: [["#b8b0a6", 9], ["#9d9892", 7], ["#8a7a70", 7], ["#c5bfb4", 8], ["#7b7672", 5], ["#a08a78", 5]],
  8: [["#cfc9bc", 8], ["#b9b4a8", 7], ["#c3a88f", 6], ["#a28672", 5], ["#d7d5cf", 9], ["#8c7f74", 4]],
  9: [["#8a6f5c", 6], ["#c9c2b6", 8], ["#7d7a76", 6], ["#b5a894", 6], ["#d4d1c9", 7]],
  10: [["#b8b5ac", 9], ["#c4c0b5", 9], ["#a9a79e", 8], ["#c9bfae", 7], ["#b3a99c", 6], ["#c7b3a4", 4]],
  12: [["#c6bfb4", 9], ["#a89c8b", 6]],
  11: [["#d0cdc6", 9], ["#b9b5ae", 7], ["#c2b7a8", 7], ["#a8adb0", 5], ["#8f8b86", 4], ["#dcd8cf", 8]]
};
// 款式比重：看樓層（大致等於年代），新重劃區、辦公區另外配
const MIX = {
  old: { a: [[1, 38], [10, 22], [8, 11], [7, 6], [3, 6], [5, 6], [2, 5], [6, 3], [9, 3]], b: [[1, 40], [10, 10], [3, 12], [2, 11], [5, 8], [8, 5], [4, 5], [7, 5], [6, 2], [9, 2]], c: [[1, 26], [2, 22], [3, 18], [4, 11], [5, 11], [7, 5], [6, 4], [9, 3]], d: [[2, 28], [3, 21], [4, 17], [5, 10], [6, 10], [7, 7], [9, 7]] },
  new: { a: [[3, 26], [2, 20], [4, 14], [5, 16], [1, 14], [7, 5], [9, 5]], b: [[3, 27], [2, 23], [4, 17], [5, 16], [1, 11], [9, 3], [7, 3]], c: [[2, 28], [3, 26], [4, 20], [5, 15], [1, 6], [9, 3], [6, 2]], d: [[2, 31], [3, 25], [4, 22], [5, 10], [6, 6], [9, 3], [7, 3]] },
  office: { a: [[8, 20], [7, 20], [6, 18], [9, 15], [1, 13], [10, 7], [2, 7]], b: [[6, 21], [7, 20], [9, 15], [8, 13], [1, 14], [2, 10], [3, 7]], c: [[6, 30], [7, 22], [9, 16], [2, 16], [3, 8], [1, 8]], d: [[6, 38], [7, 20], [9, 15], [2, 17], [4, 10]] }
};
// 台鐵老站前：六○到九○年代的商業大樓為主，樓上是補習班、旅館、保險公司，招牌一層疊一層
MIX.station = { a: [[8, 32], [10, 26], [1, 20], [7, 12], [9, 4], [6, 6]], b: [[8, 27], [7, 18], [1, 22], [10, 14], [9, 6], [6, 9], [4, 4]], c: [[7, 21], [6, 18], [1, 20], [8, 8], [4, 9], [2, 9], [9, 8], [3, 7]], d: [[6, 25], [2, 20], [4, 18], [7, 16], [3, 11], [5, 10]] };
const FRONTS = [[324453, 2780592], [308428, 2771360], [302177, 2771166], [300453, 2769569], [292844, 2764873], [285864, 2760790], [281748, 2764583], [272810, 2760673], [247126, 2743800], [237898, 2731064], [232004, 2718164], [221948, 2683223], [218179, 2670262], [203080, 2664156], [206214, 2650601], [203196, 2623186], [192914, 2597453], [180763, 2578411], [169314, 2544146], [178135, 2521447], [178351, 2504528], [183952, 2503616], [197198, 2507728], [202282, 2494538], [326668, 2738806], [328396, 2730324], [311182, 2654340], [316699, 2773461], [264785, 2756290], [254457, 2755038], [227075, 2701630], [205064, 2681344], [206257, 2684289], [212154, 2693225], [191978, 2605881]];
// 離老站多近（0 遠～1 站前），決定招牌多密
export const stationFront = (x, y) => FRONTS.reduce((m, [sx, sy]) => Math.max(m, Math.min(1, (480 - Math.hypot(x - sx, y - sy)) / 190)), 0);
const HINT = { office: [[6, 34], [7, 27], [9, 20], [8, 19]], hotel: [[7, 38], [9, 18], [8, 16], [2, 16], [6, 12]], home: null };
// 新市鎮與重劃區（TWD97 公尺、半徑）；第四欄 o＝辦公大樓為主
const ZONES = [
  [306900, 2769700, 900, "o"], [305000, 2771500, 800, "o"], [303600, 2771600, 900, "o"], [308700, 2774400, 1500, "o"], [312500, 2771600, 900, "o"],
  [297100, 2767700, 700, "n"], [298000, 2769600, 900, "n"], [292600, 2772700, 1500, "n"], [286000, 2774700, 2700, "n"], [293600, 2787600, 2300, "n"],
  [275700, 2767900, 2200, "n"], [280000, 2768200, 900, "n"], [279200, 2766600, 1100, "n"], [252600, 2744400, 2000, "n"], [251200, 2741600, 1200, "n"],
  [213600, 2672600, 1300, "n"], [214900, 2674700, 1700, "n"], [220100, 2675900, 1700, "n"], [211800, 2667200, 1600, "n"], [287000, 2760200, 1500, "n"],
  [299400, 2763200, 900, "n"], [176000, 2536200, 1500, "n"], [165600, 2546600, 1300, "n"], [170600, 2546000, 900, "n"],
  [176300, 2505700, 1100, "n"], [177600, 2505000, 900, "n"], [177500, 2500700, 900, "o"], [176800, 2509900, 1500, "n"], [175300, 2517700, 1500, "n"]
];
const zoneOf = (x, y) => {
  for (const [zx, zy, r, k] of ZONES) if (Math.hypot(x - zx, y - zy) < r) return k === "o" ? "office" : "new";
  return stationFront(x, y) > 0 ? "station" : "old";
};
const OLD = new Set([4, 6]);
const ok = (b) => b.rings?.[0]?.length >= 3 && !b.mark && !OLD.has(b.finish) && b.style !== "villa" && (!b.roof || b.roof === "flat") && (b.type === "apartment" || b.type === "hall") && !b.tw2Plain && !b.tw2T && !b.tw2Tank && !b.tw2Gym && !b.tw2Stand && !b.tw2Gh;
const areaOf = (r) => r.reduce((s, p, i) => s + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0) / 2;
const inside = (ring, x, y) => {
  let yes = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], c = ring[j];
    if (a[1] > y !== c[1] > y && x < (c[0] - a[0]) * (y - a[1]) / (c[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
};
// 輪廓往內縮 d 公尺；縮壞了（翻面、太小、跑到外面）就回 null
export function insetRing(ring, d) {
  const s = areaOf(ring) >= 0 ? 1 : -1, n = ring.length, out = [], lines = [];
  for (let i = 0; i < n; i++) {
    const a = ring[i], c = ring[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (l < 0.6) continue;
    const u = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
    lines.push({ p: [a[0] - u[1] * d * s, a[1] + u[0] * d * s], u });
  }
  if (lines.length < 3) return null;
  for (let i = 0; i < lines.length; i++) {
    const a = lines[(i + lines.length - 1) % lines.length], b = lines[i], k = a.u[0] * b.u[1] - a.u[1] * b.u[0];
    if (Math.abs(k) < 0.08) out.push([b.p[0], b.p[1]]);
    else {
      const t = ((b.p[0] - a.p[0]) * b.u[1] - (b.p[1] - a.p[1]) * b.u[0]) / k;
      out.push([a.p[0] + a.u[0] * t, a.p[1] + a.u[1] * t]);
    }
  }
  for (let i = 0; i < out.length; i++) {
    const p = out[i], q = out[(i + 1) % out.length];
    if ((q[0] - p[0]) * lines[i].u[0] + (q[1] - p[1]) * lines[i].u[1] < 0.4 || !inside(ring, p[0], p[1])) return null;
  }
  return Math.abs(areaOf(out)) > 0.3 * Math.abs(areaOf(ring)) ? out : null;
}
const boxRing = (o, cu, cv, l, w) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
  const du = cu + a * l / 2, dv = cv + b * w / 2;
  return [o.center[0] + o.u[0] * du + o.v[0] * dv, o.center[1] + o.u[1] * du + o.v[1] * dv];
});
const ROOFCAP = [["#5d6a62", 4], ["#4a4f55", 5], ["#7a5a4a", 3], ["#6f8278", 3]];
// 屋頂上的構造物：電梯機房、角柱框架、斜頂。每件 [底輪廓, 頂輪廓, 離屋頂的起點, 終點, 顏色]
export function crownOf(t, F, ring) {
  const k = t.k;
  const o = orientedBox(ring), out = [];
  if (!o) return out;
  const L = o.length, W = o.width, r = (s) => vhash(k, "crown", s), fits = (rg) => rg.every((p) => inside(ring, p[0], p[1])), add = (rg, z0, z1, col, topRing = null) => out.push([rg, topRing || rg, z0, z1, col]);
  if (L < 7 || W < 7) return out;
  const wall = t.st === 6 ? "#8d979b" : t.st === 3 ? r(1) < 0.5 ? "#cfcac0" : mul(t.wall, 1.12) : mul(t.wall, 0.97), big = F >= 15;
  // 高塔頂端的圓盤餐廳：下緣外張、一圈窗、上面一片圓頂
  if (t.crown === 7) {
    const c = o.center, disc = (R) => Array.from({ length: 16 }, (_, i) => [c[0] + R * Math.cos(i * Math.PI / 8), c[1] + R * Math.sin(i * Math.PI / 8)]);
    add(disc(5.5), -15, -11, "#b9bcba", disc(10.5)); add(disc(10.5), -11, -7.5, "#57636b"); add(disc(11.2), -7.5, -6.4, "#c6c8c5"); add(disc(5), -6.4, -2.5, "#b9bcba"); add(disc(0.6), -2.5, 9, "#b05a4c", disc(0.2));
    return out;
  }
  // 輪廓缺角、凹凸的樓，機房放不進原本的位置就往旁邊找，再不行縮小一點
  const seat = (u, v, a, b) => {
    for (const k2 of [1, 0.75, 0.55]) for (const [du, dv] of [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.22], [0, -0.22], [0.3, 0.22], [-0.3, 0.22], [0.3, -0.22], [-0.3, -0.22]]) {
      const a2 = Math.max(3.4, a * k2), b2 = Math.max(3.4, b * k2), cu = k2 === 1 && !du && !dv ? u : du * L, cv = k2 === 1 && !du && !dv ? v : dv * W;
      if (fits(boxRing(o, cu, cv, a2, b2))) return [cu, cv, a2, b2];
    }
    return null;
  };
  // 早年的大樓：小小一間樓梯機房靠一邊，旁邊一排水塔，長的另一頭再一間樓梯間
  if (F < 17 && (t.st === 1 || t.st === 8 || t.st === 10 || t.st === 7)) {
    const a0 = Math.max(3.6, Math.min(L * 0.3, 7.5)), b0 = Math.max(3.6, Math.min(W * 0.42, 6)), side = r(3) < 0.5 ? -1 : 1, h = 3 + r(2) * 1.6, at = seat(side * (L - a0) * (0.08 + r(9) * 0.26), (r(10) - 0.5) * (W - b0) * 0.55, a0, b0);
    if (at) {
      const [u, v, a, b] = at, body = boxRing(o, u, v, a, b);
      add(body, 0, h, wall);
      if (r(5) < 0.45) add(boxRing(o, u + (r(6) - 0.5) * a * 0.3, v, a * 0.45, b * 0.6), h, h + 2.4, mul(wall, 0.95));
      const n = 1 + Math.floor(r(7) * 3), R = 0.95 + r(8) * 0.35, steel = r(11) < 0.75 ? "#c2c9cc" : "#6f94ab";
      for (let i = 0; i < n; i++) {
        const q = boxRing(o, u - side * (a / 2 + 1.5 + i * (2 * R + 0.35)), v + (r(12) - 0.5) * b * 0.5, R * 2, R * 2), c = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], ring8 = Array.from({ length: 7 }, (_, j) => [c[0] + R * Math.cos(j * 0.8976), c[1] + R * Math.sin(j * 0.8976)]);
        if (!fits(q)) break;
        add(q, 0, 0.9, "#8c908f"); add(ring8, 0.9, 3.1, steel); add(ring8, 3.1, 3.5, steel, ring8.map((p) => [c[0] + (p[0] - c[0]) * 0.3, c[1] + (p[1] - c[1]) * 0.3]));
      }
      const far = boxRing(o, -side * (L / 2 - 3.2), -v * 0.5, 3.4, Math.min(5, b));
      if (L > 24 && fits(far)) add(far, 0, 2.8, mul(wall, 0.98));
    }
    if (t.crown !== 5) return out;
  }
  // 電梯機房：一到兩階
  const lA = Math.max(4.5, Math.min(L * 0.46, 16)), wA = Math.max(4.5, Math.min(W * 0.5, 13)), hA = big ? 5.2 + r(2) * 2.4 : 3.4 + r(2) * 1.4, room = seat((r(3) - 0.5) * (L - lA) * 0.35, 0, lA, wA);
  if (t.crown === 5 && fits(boxRing(o, 0, 0, L * 0.9, W * 0.9))) {
    const hh = Math.min(7, 2.6 + W * 0.2), cap = pick(ROOFCAP, r(4));
    add(boxRing(o, 0, 0, L * 0.94, W * 0.94), 0, hh, cap, boxRing(o, 0, 0, L * 0.94 - hh * 1.1, W * 0.94 - hh * 1.1));
    if (big) add(boxRing(o, 0, 0, L * 0.3, W * 0.3), 0, hh + 3, wall);
    return out;
  }
  if (room) {
    const [su, sv, a, b] = room;
    add(boxRing(o, su, sv, a, b), 0, hA, wall);
    if (F >= 12 && r(5) < 0.7) {
      const m2 = boxRing(o, su + (r(6) - 0.5) * a * 0.4, sv, a * 0.5, b * 0.7);
      add(m2, hA, hA + 2.6 + r(7) * 1.6, mul(wall, 0.96));
    }
  }
  if (t.crown === 1 && big) {
    // 四角立柱加橫樑
    const p = Math.min(2.2, W * 0.12), hh = 3.6 + r(8) * 3.4, eu = L / 2 - p / 2 - 0.4, ev = W / 2 - p / 2 - 0.4, col = t.st === 3 ? "#d3cfc6" : mul(t.wall, 1.05);
    const posts = [[-eu, -ev], [eu, -ev], [eu, ev], [-eu, ev]].map(([a, c]) => boxRing(o, a, c, p, p));
    if (posts.every(fits)) {
      for (const q of posts) add(q, 0, hh, col);
      add(boxRing(o, 0, -ev, L - 0.8, p * 0.6), hh - 0.9, hh, col);
      add(boxRing(o, 0, ev, L - 0.8, p * 0.6), hh - 0.9, hh, col);
      add(boxRing(o, -eu, 0, p * 0.6, W - 0.8), hh - 0.9, hh, col);
      add(boxRing(o, eu, 0, p * 0.6, W - 0.8), hh - 0.9, hh, col);
    }
  }
  return out;
}
const CROWN = { 1: [[0, 62], [1, 26], [5, 12]], 2: [[1, 48], [0, 32], [5, 20]], 3: [[1, 55], [0, 45]], 4: [[1, 62], [0, 38]], 5: [[0, 70], [1, 30]], 6: [[0, 100]], 7: [[0, 75], [5, 12], [1, 13]], 8: [[0, 100]], 9: [[0, 70], [1, 30]], 10: [[0, 100]], 11: [[0, 100]], 12: [[0, 100]] };
export function styleOf(k, F, zone, hint) {
  if (hint?.st) return hint.st;
  const list = hint && HINT[hint.use] || MIX[zone][F <= 11 ? "a" : F <= 15 ? "b" : F <= 24 ? "c" : "d"];
  return pick(list, vhash(k, "tower", "style"));
}
// 亂數的鑰匙用位置（四公尺一格），地圖和列車視角各自載入同一棟，挑到的樣子才會相同
export const towerKey = (E, N) => Math.round(E / 4) + "_" + Math.round(N / 4);
// 同一個建案常有好幾棟一樣的：樓層相同、長寬相近、離得近的用同一把鑰匙。seen 每格圖磚一份
export function estateKey(seen, o, F, key) {
  if (F < 10 || !o) return key;
  for (const s of seen) if (Math.abs(s.F - F) <= 1 && Math.abs(s.l / o.length - 1) < 0.14 && Math.abs(s.w / o.width - 1) < 0.14 && Math.hypot(s.x - o.center[0], s.y - o.center[1]) < 110) return s.k;
  seen.push({ F, l: o.length, w: o.width, x: o.center[0], y: o.center[1], k: key });
  return key;
}
export const tileOrigin = (tile) => {
  const m = /E(\d+)_N(\d+)/.exec(tile || "");
  return m ? { E: m[1] * 1280, N: m[2] * 1280, hints: TOWER_HINTS[m[0]] || [] } : { E: 0, N: 0, hints: [] };
};
// 哪些款式會掛滿招牌
const AD = { 1: 0.6, 4: 0.3, 6: 0.45, 7: 0.65, 8: 1, 9: 0.6, 10: 1 };
// 一棟大樓的款式、牆色、屋頂。ring 是圖磚內座標（東、北，公尺），F 總樓層，key 亂數鑰匙（沒給就用位置）
export function towerSpec({ ring, F, type, org, seen, key }) {
  const o = orientedBox(ring), cx = o ? o.center[0] : ring[0][0], cy = o ? o.center[1] : ring[0][1];
  const hint = org.hints.find((h) => inside(ring, h[0], h[1]) || Math.hypot(h[0] - cx, h[1] - cy) < 6);
  const hx = hint ? { st: hint[2] > 0 ? hint[2] : 0, use: hint[2] === -1 ? "office" : hint[2] === -2 ? "hotel" : "home", wall: hint[3] || null, crown: hint[4] ?? null, round: hint[5] || 0 } : null;
  const at = towerKey(org.E + cx, org.N + cy), k = key || (hx ? at : estateKey(seen, o, F, at));
  let st = styleOf(k, F, zoneOf(org.E + cx, org.N + cy), hx);
  // 登記成零售的小樓不是百貨：整面不開窗的盒子只留給大塊的
  if (st === 11 && !hx?.wall && o && o.length * o.width < 1100) st = pick([[8, 40], [10, 30], [6, 15], [7, 15]], vhash(k, "tower", "shop"));
  if (type === "hall" && !hx && st !== 6 && st !== 7 && st !== 9) st = [6, 7, 8, 9][Math.floor(vhash(k, "tower", "hall") * 4)];
  const wall = hx?.wall || mul(pick(WALLS[st], vhash(k, "tower", "wall")), 1 + (vhash(k, "tower", "j") - 0.5) * 0.1);
  return { k, st, sd: Math.floor(vhash(k, "tower", "sd") * 256), wall, crown: hx?.crown ?? pick(CROWN[st], vhash(k, "tower", "crown")), ad: F < 17 && AD[st] && !hx?.st ? AD[st] * stationFront(org.E + cx, org.N + cy) * (vhash(k, "tower", "ad") < 0.78 ? 1 : 0) : 0, round: hx?.round ? Array.from({ length: 24 }, (_, i) => [cx + hx.round * Math.cos(i * Math.PI / 12), cy + hx.round * Math.sin(i * Math.PI / 12)]) : null, prims: null };
}
// 量體：佔地大的高樓下面幾層照原輪廓當裙樓、上面的塔樓往內縮；石材豪宅這類最上面幾層再縮一圈
export function towerMass(t, ring, F) {
  const r = (s) => vhash(t.k, "tower", s), area = Math.abs(areaOf(ring)), out = { pod: null, body: ring, cap: null, capF: 0 };
  if (t.crown === 9) return out;
  if (area > 620 && F >= 12 && t.st !== 11 && t.st !== 10 && r("pod") < Math.min(0.85, 0.3 + area / 3200)) {
    const tr = insetRing(ring, Math.min(6, Math.max(2.2, Math.sqrt(area) * 0.09)));
    if (tr) out.pod = { ring, floors: 2 + Math.floor(r("podF") * 3) }, out.body = tr;
  }
  if (F >= 17 && (t.st === 2 || t.st === 7 || t.st === 1 || t.st === 9 || t.st === 4) && r("step") < (t.st === 2 ? 0.7 : 0.4)) {
    const sr = insetRing(out.body, 1.6 + r("stepD") * 1.8);
    if (sr) out.cap = sr, out.capF = 2 + Math.floor(r("stepF") * 3);
  }
  return out;
}
// 一格圖磚的建物讀進來之後跑一次：替大樓定款式、顏色、屋頂，並把一部分拆成裙樓＋塔樓＋頂部退縮
export function dressTowers(list, tile) {
  const org = tileOrigin(tile), kept = [], seen = [], group = new Map();
  const baseOf = (b) => b.id.replace(/#\d+$/, "");
  for (const b of list) if (b.tw2Part) {
    const g = group.get(baseOf(b));
    if (!g) group.set(baseOf(b), { F: b.floors || 1, key: towerKey(org.E + b.rings[0][0][0], org.N + b.rings[0][0][1]) });
    else g.F = Math.max(g.F, b.floors || 1);
  }
  for (const b of list) {
    // 圖資拆塊留下的薄片（不到一公尺厚、整面牆那麼寬）貼在大樓正面，會把窗戶整片遮掉，不畫
    if (b.tw2Part && b.rings.length === 1 && (b.floors || 1) > 6) { const r = b.rings[0], per = r.reduce((s, p, i) => s + Math.hypot(r[(i + 1) % r.length][0] - p[0], r[(i + 1) % r.length][1] - p[1]), 0); if (2 * Math.abs(areaOf(r)) / per < 0.9) continue; }
    const F = b.floors || 1, g = b.tw2Part ? group.get(baseOf(b)) : null, top = g ? g.F : F;
    if (!ok(b) || top < (b.type === "hall" ? 6 : 7)) {
      if (!b.mark && (b.type === "apartment" || b.type === "townhouse") && b.rings?.[0]?.length >= 3) b.frontAds = frontAds({ ring: b.rings[0], F, org });
      kept.push(b);
      continue;
    }
    let ring = b.rings[0];
    const t = towerSpec({ ring, F: top, type: b.type, org, seen, key: g?.key });
    if (t.round) ring = t.round, b.rings = [ring];
    if (g || b.rings.length > 1 || t.crown === 9) {
      const pod = g && F <= 6 && top - F >= 3;
      b.tower = pod ? { ...t, st: 12 } : t;
      if (!pod && F === top && b.rings.length === 1) t.prims = crownOf(t, F, ring);
      kept.push(b);
      continue;
    }
    const uh = Math.max(3, b.h || 6) / F, m = towerMass(t, ring, F);
    b.tower = t;
    let body = b;
    if (m.pod) {
      body = { ...b, id: b.id + "~t", rings: [m.body], towerRoof: 0, addon: 0 };
      b.tower = { ...t, st: 12 };
      b.towerRoof = 1;
      b.floors = m.pod.floors;
      b.h = m.pod.floors * uh * 1.06;
      kept.push(b);
    }
    kept.push(body);
    if (m.cap) {
      kept.push({ ...body, id: b.id + "~s", rings: [m.cap], tower: t, towerRoof: 0, addon: 0 });
      body.tower = { ...t, prims: null };
      body.towerRoof = 1;
      body.h -= m.capF * uh;
      body.floors = F - m.capF;
    }
    t.prims = crownOf(t, F, m.cap || m.body);
  }
  if (kept.length !== list.length) list.splice(0, list.length, ...kept);
  return list;
}
// 開間：左右對稱，從牆面正中央往兩邊數；太短的牆不分開間
export const towerBays = (len) => len < 3 ? 0 : 2 * Math.max(1, Math.round(len / 6.6));

const fr = Math.fround, fract = (x) => fr(x - Math.floor(x));
// 跟著色器同一個亂數，立體的陽台、柱子才會對準牆面上畫的
export const towerHash = (px, py) => {
  let x = fract(fr(px * fr(0.1031))), y = fract(fr(py * fr(0.1031))), z = x;
  const c = fr(33.33), d = fr(fr(fr(x * fr(y + c)) + fr(y * fr(z + c))) + fr(z * fr(x + c)));
  x = fr(x + d);
  y = fr(y + d);
  z = fr(z + d);
  return fract(fr(fr(x + y) * z));
};
// 著色器裡的四個種子、一組幾個開間、第二色（線性色），給近景的立體部件用
export function towerLook(t, w) {
  const s = t.sd, r = [3, 11, 23, 37].map((k) => towerHash(s, k)), [r1, r2, r3, r4] = r, P = 3 + Math.floor(r1 * 2.999), off = Math.floor(r2 * P), k = (v) => w.map((c) => c * v);
  const a = t.st === 1 ? r3 < 0.28 ? k(0.55) : r3 < 0.46 ? [0.27, 0.15, 0.1] : r3 < 0.62 ? [0.42, 0.35, 0.27] : r3 < 0.82 ? [0.62, 0.6, 0.55] : [0.2, 0.19, 0.18] : t.st === 3 ? r3 < 0.45 ? [0.5, 0.49, 0.46] : r3 < 0.8 ? [0.42, 0.385, 0.33] : [0.58, 0.575, 0.56] : w;
  return { r1, r2, r3, r4, P, a, q: (m) => (m + off) % P };
}

// 近看才有的立體零件：陽台、柱子、樓板、直條。put(s0, s1, z0, z1, 凸出多少, 顏色, 要不要兩端) 由兩邊各自畫成方塊
// s 沿牆從一端量起；level(k) 是第 k 層樓板的高度，top 牆頂，foot 牆腳
export function towerRelief(T, w, len, { F, level, top, uh, foot }, put) {
  const L = towerLook(T, w), nb = towerBays(len), bw = len / nb, half = nb / 2, z1 = level(1), st = T.st, shade = (c, k) => c.map((v) => v * k);
    // 第 m 個開間（從正中央往外數）在左右兩側的起訖；t0、t1 是開間裡的比例，0 靠中央
  const span = (m, sg, t0, t1) => sg > 0 ? [(half + m + t0) * bw, (half + m + t1) * bw] : [(half - m - t1) * bw, (half - m - t0) * bw];
  const each = (f) => {
    for (let m = 0; m < half; m++) for (const sg of [-1, 1]) f(m, sg, L.q(m));
  };
  const balcony = (m, sg, t0, t1, d, hh, col) => {
    const [s0, s1] = span(m, sg, t0, t1);
    for (let k = 1; k < F; k++) put(s0, s1, level(k) - 0.12, level(k) + hh * uh, d, col);
  };
  if (st === 1) each((m, sg, q) => q === 0 && balcony(m, sg, 0.07, 0.93, 0.95, 0.36, shade(L.a, 1.04)));
  else if (st === 3) {
    const n = L.r4 < 0.5 ? 0 : 1;
    each((m, sg, q) => {
      if (q > n) return;
      balcony(m, sg, 0.03, 0.97, 1.05, 0.35, L.a);
      if (L.r2 > 0.4) for (const [t0, t1] of [[-0.02, 0.05], [0.95, 1.02]]) {
        const [s0, s1] = span(m, sg, t0, t1);
        put(s0, s1, z1, top, 1.15, L.a);
      }
    });
  } else if (st === 2) each((m, sg, q) => {
    const pw = q === 0 ? 0.2 : 0.1, [s0, s1] = q === 0 ? span(m, sg, 0, 1) : span(m, sg, 0, pw);
    if (q === 0) {
      for (const [t0, t1] of [[0, 0.3], [0.72, 1]]) put(...span(m, sg, t0, t1), z1, top, 0.45, shade(w, 1.02));
    } else put(s0, s1, z1, top, 0.4, shade(w, 1.03));
  });
  else if (st === 4) {
    const e = 0.17 + 0.11 * L.r2;
    each((m, sg, q) => {
      if (q === 0 && L.r4 >= 0.35) return balcony(m, sg, 0.04, 0.96, 0.5, 0.3, shade(w, 0.92));
      for (const [t0, t1] of [[0, e], [1 - e, 1]]) put(...span(m, sg, t0, t1), z1, top, 0.5, w);
    });
  } else if (st === 5) {
    const D = 1.2, rail = L.r4 >= 0.55 ? [0.3, 0.36, 0.38] : shade(w, 0.93);
    for (let k = 1; k < F; k++) {
      const z = level(k);
      put(-D * 0.7, len + D * 0.7, z - 0.05, z + 0.13 * uh, D, w, true);
      put(-D * 0.7, len + D * 0.7, z + 0.13 * uh, z + 0.38 * uh, D - 0.08, rail);
    }
  } else if (st === 6) each((m, sg) => put(...span(m, sg, 0, 0.035), z1, top, 0.14, [0.42, 0.44, 0.45]));
  else if (st === 7) {
    const e = 0.2 + 0.1 * L.r2;
    each((m, sg) => {
      for (const [t0, t1] of [[0, e], [1 - e, 1]]) put(...span(m, sg, t0, t1), z1, top, 0.42, w);
    });
  } else if (st === 8) for (let k = 1; k < F; k++) put(0, len, level(k) + 0.27 * uh, level(k) + 0.35 * uh, 0.22, shade(w, 1.02));
  else if (st === 9) {
    const e = 2 * (0.1 + 0.07 * L.r2);
    for (let m = 0; m <= half; m += 2) for (const sg of m ? [-1, 1] : [1]) {
      const c = half * bw + sg * m * bw, s0 = Math.max(0, c - e * bw), s1 = Math.min(len, c + e * bw);
      if (s1 - s0 > 0.2) put(s0, s1, z1, top, 0.55, w);
    }
    for (let k = 1; k < F; k += 2) put(0, len, level(k) - 0.02, level(k) + e * uh, 0.55, shade(w, 1.01));
  } else if (st === 10) each((m, sg, q) => q === 0 && balcony(m, sg, 0.06, 0.94, 0.9, 0.36, shade(w, 0.88)));
  else if (st === 12) for (let m = 0; m <= half; m += 2) for (const sg of m ? [-1, 1] : [1]) {
    const c = half * bw + sg * m * bw, s0 = Math.max(0, c - 0.2 * bw), s1 = Math.min(len, c + 0.2 * bw);
    if (s1 - s0 > 0.2) put(s0, s1, foot, top, 0.4, shade(w, 0.96));
  }
}

// 不到七層、輪不到大樓款式的老房子，離站前近的也掛樓上的招牌。回傳可直接交給 towerAds 的小物件
export function frontAds({ ring, F, org }) {
  const x = org.E + ring[0][0], y = org.N + ring[0][1], a = stationFront(x, y);
  if (a <= 0 || F < 3) return null;
  const k = towerKey(x, y);
  return vhash(k, "tower", "ad") < 0.62 ? { k, ad: a * 0.75 } : null;
}
// 站前大樓的招牌：窗下整條的橫招、轉角一整串直招、屋頂的看板。put(種類, s0, s1, z0, z1, 離牆多遠, 亂數)
// 種類 h 橫條、v 直招（凸出牆面）、r 屋頂看板。臨路的那幾面才呼叫，字由兩邊各自的招牌貼圖畫
export function towerAds(T, len, { F, level, top, uh }, put) {
  if (!T.ad || len < 5) return;
  const tag = Math.round(len * 2), r = (...s) => vhash(T.k, "ad", tag, ...s), n = Math.max(1, Math.round(len / 7.2)), w = len / n, up = Math.min(F - 1, 2 + Math.floor(r("up") * Math.max(1, F - 1)));
  // 掛在牆上的大看板：上下兩排字，靠一邊
  let bd = null;
  if (F > 5 && len > 9 && r("wall") < T.ad * 0.5) {
    const L = Math.min(len * 0.6, 7 + r("wl") * 4), a = r("wa") < 0.5 ? 0.4 : len - L - 0.4, z = level(Math.min(F - 1, 2 + Math.floor(r("wz") * (F - 3))));
    bd = [a, a + L, z, z + L / 2];
    for (const k of [0, 1]) put("h", a, a + L, z + k * L / 4, z + (k + 1) * L / 4, 0.42, r("ws", k));
  }
  const free = (s0, s1, z0, z1) => !bd || s1 < bd[0] || s0 > bd[1] || z1 < bd[2] - 0.2 || z0 > bd[3] + 0.2;
  const run = r("run") < 0.35, sign = (s0, s1, z0, z1, q) => free(s0, s1, z0, z1) && put("h", s0, s1, z0, z1, 0.3, q);
  for (let k = 1; k <= up; k++) {
    if (run && n > 1 && r(k, "row") < T.ad * 0.6) { const m = Math.min(n, 2), a = Math.floor(r(k, "a") * (n - m + 1)); sign(a * w + 0.3, (a + m) * w - 0.3, level(k) - 0.32 * uh, level(k) + 0.36 * uh, r(k, "s")); continue; }
    for (let i = 0; i < n; i++) if (r(k, i) < T.ad * (k < 5 ? 0.85 : 0.5)) {
      const m = 0.2 + r(k, i, "m") * 0.4;
      sign(i * w + m, (i + 1) * w - m, level(k) - 0.22 * uh, level(k) + (0.24 + 0.14 * r(k, i, "h")) * uh, r(k, i, "s"));
    }
  }
  const cols = Math.round(len / 7.5);
  for (let i = 0; i <= cols; i++) if (r("v", i) < T.ad && F > 2) {
    const h = Math.min((F - 1.3) * uh, 5 + r("vh", i) * 7), z = level(1) + 0.3 + r("vz", i) * Math.max(0, (F - 1.5) * uh - h), s0 = Math.min(len - 0.5, Math.max(0.5, i * len / Math.max(1, cols)));
    if (free(s0, s0, z, z + h)) put("v", s0, h * 0.13, z, z + h, 0.15, r("vs", i));
  }
  if (r("roof") < T.ad * 0.55 && len > 8) { const L = Math.min(len * 0.8, 12), a = (len - L) * r("ra"), m = r("rr") < 0.5 ? 2 : 1; for (let k = 0; k < m; k++) put("r", a, a + L, top + 1.3 + k * L / 4, top + 1.3 + (k + 1) * L / 4, k, r("rs", k)); }
}

// 立面的著色：st 款式、sd 種子（0～1）、w 牆色、Uc 從牆面中央算起的開間座標、Fl 樓層座標（整數部分是第幾層）、F 總樓層、ww 這兩個座標一個像素的寬
// 回傳 c 牆面顏色（含凹進去的暗面）、g 玻璃比例、gt 玻璃底色。遠到分不出開間時退成同一個平均。
export const TOWER_GLSL = `
float tTh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float tTb(float x, float a, float b, float w){ w = max(w, 1e-4); return clamp((min(x + w * .5, b) - max(x - w * .5, a)) / w, 0., 1.); }
void twTower(float st, float sd, vec3 w, float Uc, float Fl, float F, vec2 ww, out vec3 c, out float g, out vec3 gt){
  float s0 = floor(sd * 255. + .5), r1 = tTh(vec2(s0, 3.)), r2 = tTh(vec2(s0, 11.)), r3 = tTh(vec2(s0, 23.)), r4 = tTh(vec2(s0, 37.));
  float U = abs(Uc), m = floor(U), cu = U - m, k = floor(Fl), cv = Fl - k, wU = ww.x, wF = ww.y, up = F - Fl;
  float fade = 1. - smoothstep(.45, 1.1, max(wU, wF)), P = 3. + floor(r1 * 2.999), q = mod(m + floor(r2 * P), P), hc = tTh(vec2(m + s0, k));
  float slab = tTb(cv, 0., .06, wF), rec = 0.; vec3 a = w, dk = vec3(.045, .05, .055), av = w; float ag = .35;
  c = w; g = 0.; float hw = tTh(vec2(m + s0 + step(0., Uc) * 57., k + 9.)); gt = mix(hw > .8 ? vec3(.30, .29, .26) : mix(vec3(.07, .09, .11), vec3(.15, .19, .23), hw), vec3(.135, .16, .185), 1. - fade);
  if (st > 14.5) { return; }
  if (st < 1.5) {            // 小口磚：陽台一直條、方窗、最後一格小窗
    a = r3 < .28 ? w * .55 : r3 < .46 ? vec3(.27, .15, .10) : r3 < .62 ? vec3(.42, .35, .27) : r3 < .82 ? vec3(.62, .60, .55) : vec3(.20, .19, .18);
    float bal = step(q, .5), sm = step(P - 1.5, q), two = step(.5, r4);
    c = mix(w, a, max(bal, two * sm)); 
    float win = tTb(cu, .18, .82, wU) * tTb(cv, .27, .74, wF), fr = tTb(cu, .14, .86, wU) * tTb(cv, .22, .78, wF), wn = tTb(cu, .34, .66, wU) * tTb(cv, .40, .74, wF);
    float open = tTb(cu, .07, .93, wU) * tTb(cv, .37, .94, wF);
    c = mix(c, vec3(.55, .55, .53), (1. - bal) * (1. - sm) * (fr - win) * .55);
    rec = bal * open; c = mix(c, a * 1.06, bal * tTb(cu, .07, .93, wU) * tTb(cv, .0, .37, wF));
    g = mix(mix(win, wn, sm), open * tTb(cv, .37, .80, wF) * tTb(cu, .2, .8, wU) * .6, bal);
    c *= 1. - .28 * tTb(cu, -.03, .03, wU) * step(q, 1.5) * step(.5, m) ; c *= 1. - .10 * slab;
    av = mix(w, a, (1. + two) / P * .8); ag = .32;
  } else if (st < 2.5) {     // 石材豪宅：每開間一根柱、窗間牆是深色金屬、幾層一道橫飾帶
    a = r3 < .4 ? vec3(.105, .09, .075) : r3 < .75 ? vec3(.13, .135, .14) : w * .5; float big = step(q, .5), pw = mix(.10, .20, big);
    float pier = max(tTb(cu, -1., pw, wU), tTb(cu, 1. - .10, 2., wU)), sp = tTb(cv, -1., .24, wF);
    c = mix(mix(vec3(.05), a, sp), w * 1.04, pier); g = (1. - pier) * (1. - sp);
    float bel = step(.5, mod(k, 7. + floor(r4 * 4.))) ; c = mix(c, w * 1.1, (1. - bel) * tTb(cv, -1., .30, wF)); g *= 1. - (1. - bel) * tTb(cv, -1., .30, wF);
    if (r4 > .45 && q > .5 && q < 1.5) { float o = (1. - pier) * tTb(cv, .30, .92, wF); rec = o * .8; c = mix(c, w * .92, (1. - pier) * tTb(cv, 0., .30, wF)); g = o * .4; }
    c = mix(c, w * 1.12, step(up, 1.) * tTb(cv, .72, 2., wF)); g *= 1. - step(up, 1.) * tTb(cv, .72, 2., wF);
    if (big > .5) { float nw = tTb(cu, .36, .66, wU) * tTb(cv, .22, .82, wF); c = mix(w * 1.02, a, tTb(cu, .30, .72, wU) * tTb(cv, -1., .16, wF)); c = mix(c, w * .8, tTb(cu, .30, .72, wU) * tTb(cv, .16, .9, wF)); g = nw; }
    c *= 1. - .22 * tTb(cu, pw, pw + .05, wU) * (1. - big);
    av = mix(w, a, .24); ag = .36;
  } else if (st < 3.5) {     // 深色磚配淺色陽台板，一組一組疊上去
    a = r3 < .45 ? vec3(.50, .49, .46) : r3 < .8 ? vec3(.42, .385, .33) : vec3(.58, .575, .56); float bal = step(q, r4 < .5 ? .5 : 1.5), fin = r2 > .4 ? 1. : 0.;
    float par = tTb(cu, .03, .97, wU) * tTb(cv, -1., .36, wF), open = tTb(cu, .03, .97, wU) * tTb(cv, .36, .95, wF);
    float win = tTb(cu, .16, .84, wU) * tTb(cv, .20, .80, wF);
    c = mix(w, a, bal * par); rec = bal * open; g = mix(win, open * tTb(cv, .36, .82, wF) * .55, bal);
    c = mix(c, a, bal * fin * max(tTb(cu, -1., .05, wU), tTb(cu, .95, 2., wU))); c = mix(c, w * 1.35, (1. - bal) * slab * .5);
    c *= 1. - .35 * (1. - bal) * tTb(cu, -.03, .03, wU);
    av = mix(w, a, (r4 < .5 ? 1. : 2.) / P * .45); ag = .34;
  } else if (st < 4.5) {     // 淺色直條，中間深色窗與窗間牆，隔幾條一道深凹槽
    a = r3 < .4 ? vec3(.065, .068, .075) : r3 < .75 ? vec3(.12, .10, .085) : vec3(.17, .18, .19); float deep = step(q, .5) * step(.35, r4), e = mix(.17, .28, r2);
    float fin = max(tTb(cu, -1., e, wU), tTb(cu, 1. - e, 2., wU)), sp = tTb(cv, -1., .20, wF);
    c = mix(mix(vec3(.045), a, sp), w, fin * (1. - deep)); g = (1. - fin) * (1. - sp); 
    if (deep > .5) { float o = tTb(cu, .04, .96, wU) * tTb(cv, .30, .96, wF); c = mix(a, w * .9, tTb(cu, .04, .96, wU) * tTb(cv, .02, .30, wF)); rec = o; g = o * .45; }
    c = mix(c, w, step(up, .55)); g *= 1. - step(up, .55);
    av = mix(w, a, .42); ag = .36;
  } else if (st < 5.5) {     // 每層一圈樓板與欄杆，後面退進去
    a = r3 < .4 ? w * .5 : r3 < .75 ? vec3(.18, .115, .075) : vec3(.20, .20, .205); float div = step(q, .5) * max(tTb(cu, -1., .12, wU), 0.), glassRail = step(.55, r4);
    float sl = tTb(cv, -1., .13, wF), rail = tTb(cv, .13, .40, wF), open = tTb(cv, .40, .97, wF);
    rec = open * (1. - div); c = mix(w, mix(w * .93, vec3(.30, .36, .38), glassRail), rail); g = open * (1. - div) * tTb(cu, .10, .80, wU) * tTb(cv, .40, .86, wF) * .7 + rail * glassRail * .35;
    c = mix(c, a, rec); c = mix(c, w * .97, div); c *= 1. - .25 * tTb(cv, .40, .46, wF);
    av = mix(w, a, .35); ag = .36;
  } else if (st < 6.5) {     // 玻璃帷幕：格線、樓板處的暗帶、每片玻璃深淺略不同
    float n = r3 < .5 ? 2. : 1., pu = fract(cu * n), sp = tTb(cv, -1., .26, wF) * step(.2, r4), hz = max(tTb(cv, -.05, .035, wF), tTb(cv, .965, 1.05, wF)), vt = max(tTb(pu, -.1, .035 * n, wU * n), tTb(pu, 1. - .035 * n, 1.1, wU * n));
    vec3 met = r2 < .5 ? vec3(.42, .44, .45) : r2 < .8 ? vec3(.13, .14, .15) : vec3(.55, .53, .48); float fin = step(.6, r1) * step(q, .5) * tTb(cu, -1., .10, wU);
    gt = w * mix(.55, .85, tTh(vec2(m * n + floor(cu * n), k + s0))) ; gt = mix(gt, w * .28, sp); g = 1. - max(max(hz, vt * .8), fin); c = mix(met, met * 1.3, fin);
    if (up < 1.) { float lv = .5 + .5 * step(.5, fract(cv * 7.)); c = mix(met * lv, met * .75, 1. - fade); g = 0.; }
    // 貼近看：細窗框、橫檔、天空和對面大樓的倒影，不然整面只剩幾片平板
    float cl = 1. - smoothstep(.03, .16, max(wU, wF));
    if (cl > 0. && up >= 1.) {
      float p2 = fract(cu * n * 2.), tl = tTh(vec2(m * n + floor(cu * n), k + s0 + 3.)); vec2 rp = vec2(U * 1.5 + tl * .7, Fl * 1.2 + tl * .5);
      float rf = .5 + .5 * sin(rp.x + sin(rp.y * 1.1 + s0) * 1.7) * sin(rp.y * 1.6 + rp.x * .5), bar = max(tTb(cv, .27, .30, wF), max(tTb(p2, -.1, .02 * n, wU * n * 2.), tTb(p2, 1. - .02 * n, 1.1, wU * n * 2.)) * .7);
      gt = mix(gt, gt * mix(.62, 1.15, rf) + vec3(.05, .06, .07) * smoothstep(.55, .95, rf), cl); g *= 1. - bar * cl; c = mix(c, met * .8, bar * cl * (1. - vt) * (1. - hz));
    }
    av = met; ag = .86; gt = mix(w * .62, gt, fade);
  } else if (st < 7.5) {     // 石材直窗：粗柱、窄長窗、深色窗間牆
    a = r3 < .5 ? vec3(.07, .075, .08) : r3 < .8 ? vec3(.13, .095, .07) : w * .55; float e = mix(.20, .30, r2), pier = max(tTb(cu, -1., e, wU), tTb(cu, 1. - e, 2., wU)), sp = tTb(cv, -1., .30, wF);
    c = mix(a, w, pier); g = (1. - pier) * (1. - sp); float bd = step(up, 1.2) + step(Fl, 3.) * step(2.6, Fl); c = mix(c, w * 1.05, min(bd, 1.)); g *= 1. - min(bd, 1.);
    if (r4 > .6) { float jn = tTb(cv, -.03, .03, wF); c *= 1. - .15 * jn * pier; } c *= 1. - .2 * tTb(cu, e, e + .05, wU);
    av = mix(w, a, .25); ag = .38;
  } else if (st < 8.5) {     // 橫帶窗：整排連窗，中央樓梯間一直條
    a = r3 < .5 ? w * .82 : vec3(.55, .53, .49); float core = step(m, .5) * step(.4, r1), band = tTb(cv, .36, .80, wF), mu = max(tTb(cu, -.02, .03, wU), tTb(cu, .48, .52, wU));
    c = mix(mix(w, a, tTb(cv, -1., .30, wF) * step(.5, r2)), vec3(.45, .46, .46), band * mu); g = band * (1. - mu);
    float cw = tTb(cu, .30, .70, wU) * tTb(cv, .42, .72, wF); c = mix(c, w * .92, core); g = mix(g, cw, core); c *= 1. - .16 * tTb(cv, .30, .36, wF);
    av = mix(w, a, .3); ag = .40;
  } else if (st < 9.5) {     // 兩開間兩層一個大框，裡面玻璃
    float U2 = U * .5, F2 = (Fl - 1.) * .5, fu = fract(U2), fv = fract(F2), e = mix(.10, .17, r2), fr = max(max(tTb(fu, -1., e, wU * .5), tTb(fu, 1. - e, 2., wU * .5)), max(tTb(fv, -1., e, wF * .5), tTb(fv, 1. - e * .4, 2., wF * .5)));
    float mu = max(tTb(cu, -.03, .03, wU), tTb(cv, -.03, .06, wF)); vec3 gl = r3 < .5 ? vec3(.10, .16, .21) : vec3(.08, .10, .10);
    gt = gl * mix(.7, 1.2, tTh(vec2(m + s0, k))); c = mix(vec3(.16, .16, .16), w, fr); g = (1. - fr) * (1. - mu); c *= 1. - .3 * tTb(fv, .88, 1. - e * .4, wF * .5) * (1. - fr);
    if (up < 1.) { c = w; g = 0.; }
    av = w; ag = .52;
  } else if (st < 10.5) {    // 早年大廈：窗大小不一、鐵窗、外推陽台、水痕
    float bal = step(q, .5), cage = step(hc, .34), ext = step(.62, hc);
    float win = tTb(cu, .14, .86, wU) * tTb(cv, .27, .76, wF), open = tTb(cu, .06, .94, wU) * tTb(cv, .36, .93, wF);
    a = hc < .5 ? vec3(.33, .36, .37) : hc < .75 ? vec3(.44, .43, .40) : vec3(.25, .28, .27);
    c = mix(w, w * .86, bal); rec = bal * open * (1. - ext); c = mix(c, a, bal * open * ext); g = mix(win, open * mix(.35, tTb(cv, .45, .86, wF) * .8, ext), bal);
    c = mix(c, vec3(.34, .35, .35), (1. - bal) * cage * win * .55); g *= 1. - (1. - bal) * cage * .5;
    c *= 1. - .14 * slab; av = w * .92; ag = .34;
  } else if (st < 11.5) {    // 百貨賣場：大片面板，低樓層玻璃，正中央一直條玻璃
    a = r3 < .3 ? vec3(.42, .06, .05) : r3 < .5 ? vec3(.05, .13, .30) : r3 < .65 ? vec3(.08, .24, .14) : w * .7; float U2 = fract(U * .5);
    c = w * mix(.95, 1.04, tTh(vec2(floor(U * .5) + s0, k))); c *= 1. - .2 * max(tTb(U2, -.01, .012, wU * .5), tTb(cv, -.02, .02, wF));
    float slot = step(m, .5) * step(.35, r1) * step(1., up), low = step(Fl, 2.); g = max(slot, low) * (1. - max(tTb(cu, -.03, .04, wU), tTb(cv, -.04, .10, wF)));
    if (up < 1.4 && up > .3 && m < 3.) c = mix(c, a, step(.5, r2)); av = w; ag = .10;
  } else {                   // 裙樓：石柱之間整片玻璃，頂上一圈實牆
    float U2 = U * .5, fu = fract(U2), pier = max(tTb(fu, -1., .10, wU * .5), tTb(fu, .90, 2., wU * .5)), bd = tTb(cv, -1., .16, wF);
    a = vec3(.20, .20, .20); gt = mix(vec3(.045, .05, .055), vec3(.13, .11, .085), tTh(vec2(m + s0, k + 2.)) * .8); c = mix(a, w * .92, pier); g = (1. - pier) * (1. - bd) * (1. - max(tTb(cu, -.03, .03, wU), max(tTb(cu, .48, .52, wU), tTb(cv, .74, .78, wF)))); if (up < .45) { c = w; g = 0.; }
    av = w * .85; ag = .45;
  }
  c = mix(c, c * .30 + dk * .5, rec * (.55 + .4 * smoothstep(.35, .95, cv)));
  // 窗簾與百葉：每扇深淺、放下多少都不同
  float cw = st > 5.5 && st < 6.5 ? 1. : 0., hb = tTh(vec2(m * 2. + floor(cu * 2.) + s0 * 1.7 + step(0., Uc) * 31., k + 5.));
  if (st < 11.5) gt = mix(gt, mix(vec3(.27, .255, .23), gt * 1.5 + .02, cw), fade * .75 * step(.56, hb) * tTb(cv, .92 - (hb - .56) * 1.5, 1.2, wF));
  // 近看：磁磚縫或石材縫、老房子的水痕、窗下的冷氣、窗框
  float px = max(wU, wF), old = st < 1.5 || (st > 9.5 && st < 10.5) ? 1. : st > 7.5 && st < 8.5 ? .7 : 0.;
  if (px < .16 && cw < .5) {
    float nr = 1. - smoothstep(.05, .16, px), fine = old > 0. || (st > 2.5 && st < 3.5) ? 1. : 0.;
    vec2 tq = fine > .5 ? vec2(U * 12., Fl * 24.) : vec2(U * 2., Fl * 4.), tw = ww * (fine > .5 ? vec2(12., 24.) : vec2(2., 4.)), tf = fract(tq);
    float tn = 1. - smoothstep(.25, .8, max(tw.x, tw.y)), jl = max(1. - tTb(tf.x, .03, .97, tw.x), 1. - tTb(tf.y, .06, .94, tw.y));
    c *= 1. + tn * ((tTh(floor(tq) + s0) - .5) * mix(.07, .14, fine) - jl * mix(.16, .12, fine));
    float sk = tTh(vec2(floor(U * 6.) + s0, 7.)), run = tTh(vec2(floor(U * 17.), k + s0));
    c *= 1. - nr * (.05 + .17 * old) * (sk * sk * .6 + run * .7 * (1. - cv));
    if (old > 0.) {
      float ha = tTh(vec2(m * 3. + s0 + step(0., Uc) * 71., k + 31.)), on = nr * step(.52, ha) * (1. - step(.01, rec)), x0 = ha > .76 ? .20 : .56;
      float bx = on * tTb(cu, x0, x0 + .25, wU) * tTb(cv, .05, .23, wF), fan = 1. - smoothstep(.055, .07, length(vec2(cu - x0 - .095, (cv - .14))));
      c = mix(c, vec3(.50, .50, .48) * (1. - .75 * fan), bx); g *= 1. - bx; c *= 1. - .35 * on * tTb(cu, x0, x0 + .25, wU) * tTb(cv, .0, .05, wF);
    }
    if (st < 4.5 || old > 0.) { float x2 = fract(cu * 2. + .5), fr = max(tTb(x2, .46, .54, wU * 2.), tTb(cv, .565, .59, wF) * step(.5, r2)); gt = mix(gt, vec3(.36, .37, .37), fr * nr * .8); }
    if (st < 5.5 || (st > 6.5 && st < 11.5)) gt *= 1. - nr * .5 * smoothstep(.52, .84, cv); // 窗戶退在牆裡，上緣有影子
  }
  c = mix(av, c, fade); g = mix(ag, g, fade);
}`;
