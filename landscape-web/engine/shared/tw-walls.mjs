// 台灣街屋的牆色：正面是磁磚與粉刷，側面、背面是水泥、舊白漆或鐵皮包覆。
// 近景（buildings.worker.js）與中遠景（tile.worker.js）都從這裡拿顏色，縮放時同一棟不會換色。
import { vhash, sheetWallOf } from "./tw-variety.mjs";
const pickW = (list, r) => {
  let t = r * list.reduce((s, x) => s + x[1], 0);
  for (const x of list) if ((t -= x[1]) < 0) return x[0];
  return list.at(-1)[0];
};
const mul = (hex, k) => "#" + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
const jit = (hex, r, amt) => mul(hex, 1 + (r - 0.5) * 2 * amt);
// 街屋與老公寓的正面：白、米、淺灰磁磚最多，少數粉、褐、磚紅、淺綠
const FRONT = [["#dedbd1", 14], ["#d5cdbc", 15], ["#c8bca4", 9], ["#b5a284", 5], ["#c9ab9b", 7], ["#a87b67", 5], ["#985f4c", 4], ["#7c685a", 5], ["#a9a69d", 9], ["#c1bfb6", 12], ["#8b8981", 4], ["#aebcab", 4], ["#9eafb7", 4]];
const FRONT_RURAL = [["#dfdcd2", 18], ["#d6cfbf", 16], ["#c9bfaa", 9], ["#b9a88c", 4], ["#c7afa1", 4], ["#a47c6b", 3], ["#94614f", 3], ["#a9a69d", 9], ["#c1bfb6", 13], ["#b3bdb0", 3], ["#a6b1b6", 2]];
// 側面與背面：沒有貼磁磚的水泥粉光、褪色的白漆
const SIDE = [["#b2afa6", 17], ["#a19e95", 13], ["#c0bdb3", 14], ["#cdcabf", 12], ["#918e86", 7], ["#d6d2c6", 7], ["#b3aa99", 6], ["#beb19d", 4], ["#99a09d", 3], ["#a08a7c", 2]];
// 七層以上：米、灰、粉褐小口磚
const TOWER = [["#cdc8bc", 11], ["#c0bbb0", 9], ["#d5cfc1", 8], ["#b1aea6", 7], ["#c6b7a3", 7], ["#b69f8d", 5], ["#a18a78", 4], ["#989ea0", 4], ["#8c7e73", 3], ["#cfc3ac", 5]];
const RURAL = /* @__PURE__ */ new Set(["village", "coastal", "east", "oldtown"]);
const OLD = /* @__PURE__ */ new Set([4, 6]);
export const isLow = (type, floors) => type === "townhouse" || floors <= 6;
export function frontWall({ key, slot = 0, type, floors, style }) {
  const list = !isLow(type, floors) || type === "hall" ? TOWER : RURAL.has(style) ? FRONT_RURAL : FRONT;
  // 同一排常是同一批蓋的：主色相同，有些戶後來自己改貼
  const own = slot > 0 && vhash(key, "tw", slot, "own") < (vhash(key, "tw", "estate") < 0.55 ? 0.28 : 0.72), at = own ? slot : 0;
  return jit(pickW(list, vhash(key, "tw", at, "c")), vhash(key, "tw", slot, "j"), own || !slot ? 0.05 : 0.025);
}
export function sideWall({ key, slot = 0, front }) {
  // 約兩成的人家側面也刷成正面的顏色（褪色一些）
  if (vhash(key, "tw", slot, "side-own") < 0.2) return mix(mul(front, 0.9), "#aeaba2", 0.35);
  const at = vhash(key, "tw", slot, "side-at") < 0.6 ? 0 : slot;
  return jit(pickW(SIDE, vhash(key, "tw", at, "side")), vhash(key, "tw", slot, "side-j"), 0.06);
}
// 側牆外面包一層浪板擋雨
export const sideSheet = (key, slot) => vhash(key, "tw", slot, "clad") < 0.15 ? sheetWallOf(key, 20 + slot) : null;
const tuned = (b) => !b.mark && !OLD.has(b.finish) && b.style !== "villa" && (b.type === "townhouse" || b.type === "apartment" || b.type === "hall");
// 抽色的種子：同一棟拆成裙樓、塔樓好幾件時（tw2Part），各件在圖磚裡是同一個牆色，用它當種子才會同色
export const wallKey = (b) => b.tw2Part ? "part" + b.wall : b.id;
// 圖磚裡的牆色 → 校正後的牆色；地標、學校、廟、紅磚與木造老屋照原色
export function wallHex(b) {
  return tuned(b) ? frontWall({ key: wallKey(b), type: b.type, floors: b.floors || 1, style: b.style }) : b.wall || "#d0cfca";
}
// 中遠景一棟只有一個牆色：街屋與老公寓混一點側背面的水泥色
export function wallFar(b) {
  const w = wallHex(b);
  return b.type !== "hall" && tuned(b) && isLow(b.type, b.floors || 1) ? mix(w, sideWall({ key: wallKey(b), front: w }), 0.35) : w;
}
