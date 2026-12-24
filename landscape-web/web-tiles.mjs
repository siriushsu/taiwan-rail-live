// 只有網站先用的圖磚：手機 App 跟網站讀同一個圖磚倉，App 還沒準備好的格先放在另一個資料夾，網站讀那裡、App 照舊讀原來的。
// 資料夾裡的 index.json：tiles[格] = [新版號, 取代的是哪一版, 索引裡的那一筆]。
// 原來的格之後換了版（版號對不上）、或這個資料夾讀不到，就用原來的格。
// 資料夾名要用 web- 開頭：背景程式從每格的網址往上找共用索引時，照這個開頭跳過這一層。
const DIR = 'web-tc114/';
export function webTiles(data, jget) {
  const ids = new Set(), list = jget(data + DIR + 'index.json').then(r => r.ok ? r.json() : null).catch(() => null);
  return {
    async store(store) {
      for (const [id, [v, was]] of Object.entries((await list)?.tiles || {})) {
        const s = store?.tiles?.[id];
        if (s?.[0] === was) { s[0] = v; ids.add(id); }
      }
      return store;
    },
    async index(index) {
      const tiles = (await list)?.tiles;
      for (const id of ids) index.tiles[id] = tiles[id][2];
      return index;
    },
    url: id => data + (ids.has(id) ? DIR : '') + id + '/'
  };
}
