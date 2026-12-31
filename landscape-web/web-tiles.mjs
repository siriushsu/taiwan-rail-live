// 只有網站先用的圖磚：手機 App 跟網站讀同一個圖磚倉，App 還沒準備好的格先放在另一個資料夾，網站讀那裡、App 照舊讀原來的。
// 資料夾裡的 index.json：tiles[格] = [新版號, 取代的是哪一版, 索引裡的那一筆, 共用索引裡的]；原來沒有的格，取代的那一版寫 null。
// 原來的格之後換了版（版號對不上）、或這個資料夾讀不到，就用原來的格。
// 資料夾名要用 web- 開頭：背景程式從每格的網址往上找共用索引時，照這個開頭跳過這一層。
const DIRS = ['web-tc114/', 'web-sugar/'];
export function webTiles(data, jget) {
  const from = new Map(), fresh = new Map(); // 格 → [資料夾, 那一筆]；原來沒有的格另外記
  const lists = Promise.all(DIRS.map(dir => jget(data + dir + 'index.json').then(r => r.ok ? r.json() : null).catch(() => null)));
  return {
    async store(store) {
      for (const [k, list] of (await lists).entries()) for (const [id, row] of Object.entries(list?.tiles || {})) {
        const s = store?.tiles?.[id];
        if (store && !s && row[1] === null) { store.tiles[id] = [row[0]]; fresh.set(id, row[3] || {}); }
        else if (s && s[0] === row[1]) s[0] = row[0];
        else continue;
        from.set(id, [DIRS[k], row[2]]);
      }
      return store;
    },
    index(index) {
      for (const [id, [, entry]] of from) index.tiles[id] = fresh.has(id) ? { ...entry, fresh: true } : entry;
      return index;
    },
    // 共用索引不會有新加的格，補進去。key：每格都有的（地表、店面）不用給，電塔 infra、橋型 br 看那一筆有沒有
    shared: (ix, key) => {
      for (const [id, x] of fresh) if (ix instanceof Set) ix.add(id); else if (ix?.tiles && x[key]) ix.tiles[id] = x[key];
      return ix;
    },
    url: id => data + (from.get(id)?.[0] || '') + id + '/'
  };
}
