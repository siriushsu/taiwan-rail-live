// 自由模式：軌道、車站、車子是真的，狀況是編的。每個情境一個目標、畫面上只看一個數字。
// 規則各自一檔（spark.js、chase.js、ring.js），這裡放選單要的清單與最佳紀錄。

/** any：任何車配任何路線，不看相容；lines：只在哪些路線開；levels：能選的難度；halt：中途停不停可以選；local：只能開每站都停的車，它是被追的那班慢車；start：第一次先替他選好的 [路線方向, 車種, 起站第幾站] */
export const SCENES = [
  { id: 'roam', any: true, levels: [], start: ['tra-west-north-a', 'emu3000', 10], rules: 3 },
  { id: 'spark', levels: ['easy', 'own'], start: ['mrt-G-a', 'c371', 0], rules: 3 },
  { id: 'chase', local: true, levels: ['easy', 'own'], start: ['tra-yilan-a', 'emu500', 0], lines: /^tra-(yilan|mountain|west-north)-/, rules: 3 },
  { id: 'cruise', levels: [], halt: true, start: ['tra-south-link-b', 'emu500', 0], rules: 3 },
  { id: 'ring', levels: ['easy', 'own'], start: ['tra-west-north-a', 'emu3000', 0], rules: 3 },
];
export const sceneById = (id) => SCENES.find((x) => x.id === id) ?? null;

/** 每個模式自己的紀錄：每個情境一格，裡面照路線方向分。跟著開車的存檔走（progress.js），有通行證就一起進帳號，兩台怎麼併在 cloud.js */
export function createBook(progress) {
  return {
    get: (scene, key) => progress.free()[scene]?.[key] ?? null,
    set(scene, key, value) { progress.setFree(scene, key, value); },
    /** 比上次好才換掉。better(新, 舊)；回傳 { best, fresh }：現在的最佳、這次是不是 */
    beat(scene, key, now, better) {
      const old = this.get(scene, key), fresh = !old || better(now, old);
      if (fresh) this.set(scene, key, now);
      return { best: fresh ? now : old, old, fresh };
    },
  };
}
