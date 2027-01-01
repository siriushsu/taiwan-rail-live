// 下載的路線放在哪裡。開列車的頁面（import）和離線 worker（importScripts）要用同一份判斷，所以這個檔不寫 import、export，掛在 globalThis 上。
// worker 不能改成模組：已經裝上的舊 worker 會照原本的方式讀新檔，讀到 import 就換不了版；舊的 Firefox 也不收模組 worker。
// 平常放 Cache。有的 WebKit 環境 Cache.put() 說好了卻讀不回來，那時改放 IndexedDB。以實際讀寫結果決定，放了就不再換地方。
globalThis.lineStore = (() => {
  const BOX = 'railisland-lines', LIST = '/__lines/list', PROBE = '/__lines/check';
  let kind = null, base = null;                              // kind：'cache' 或 'db'。只記種類，整盒刪掉重來時才不會抓著舊的那一盒

  const has = () => caches.has(BOX);
  const forget = () => { kind = null; };
  async function open() {
    kind ??= choose().catch((e) => { kind = null; throw e; });
    return await kind === 'db' ? files() : caches.open(BOX);
  }
  async function clear() {
    await (await files().catch(() => null))?.clear();
    await caches.delete(BOX);
    forget();
  }

  async function choose() {
    const box = await caches.open(BOX), text = async (key) => (await box.match(key))?.text();
    if (await text(LIST).catch(() => '')) return 'cache';
    if ((await (await files().catch(() => null))?.keys())?.length) return 'db';
    const key = PROBE + Math.random();
    try {
      await box.put(key, new Response('ok'));
      return await text(key) === 'ok' ? 'cache' : 'db';
    } catch (e) {
      if (e.name === 'QuotaExceededError') throw e;          // 空間不夠，換地方放也一樣
      return 'db';
    } finally { await box.delete(key).catch(() => {}); }
  }

  const connect = () => base ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(BOX, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onerror = () => { base = null; reject(req.error); };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = db.onversionchange = () => { db.close(); base = null; };
      resolve(db);
    };
  });
  // 跟 Cache 同一套用法
  async function files() {
    const db = await connect();
    const access = (mode, run) => new Promise((resolve, reject) => {
      const tx = db.transaction('files', mode), req = run(tx.objectStore('files'));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error || req.error);
    });
    const path = (key) => typeof key === 'string' ? key : new URL(key.url).pathname;
    return {
      async put(key, response) {
        const body = await response.arrayBuffer(), headers = new Headers(response.headers);
        headers.delete('content-encoding');                  // 手上已經是解壓後的內容
        headers.delete('content-length');
        return access('readwrite', (all) => all.put({ body, headers: [...headers] }, path(key)));
      },
      async match(key) {
        const item = await access('readonly', (all) => all.get(path(key)));
        return item && new Response(item.body, { headers: item.headers });
      },
      keys: async () => (await access('readonly', (all) => all.getAllKeys())).map((key) => new Request(new URL(key, location.origin))),
      delete: (key) => access('readwrite', (all) => all.delete(path(key))),
      clear: () => access('readwrite', (all) => all.clear()),
    };
  }
  return { has, open, clear, forget };
})();
