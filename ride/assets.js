// 只供影像、聲音和資料。改版換目錄，程式一律由同源網站提供。
(() => {
  const root = 'https://tiles.railisland.tw/street/1/707a40122561-ba7b688f/';
  // 地形、道路與高架橋的圖磚三個系統共用一份，由 scripts/ride-roads 重建。
  const land = 'https://tiles.railisland.tw/street/1/roads-95f7c2f604b65586/';
  const asset = key => new URL(key, key.startsWith('tile/') ? land : root).href;
  const storyFronts = { E236_N2167:'82fce41e0b/', E236_N2166:'8cef9f19f9/' };
  function file(path) {
    const name = path.split('/').pop();
    if (path.includes('/plots/')) return (name.endsWith('.json') ? 'cell/' : 'img/') + name;
    if (path.includes('/fronts/')) {
      const id = name.slice(0, -4);
      const sub = path.includes('/story/') ? storyFronts[id] : '';
      return 'front/' + (sub || '') + id + '.bin';
    }
    if (path.includes('/fields/ride/')) return 'field/' + name;
    if (path.includes('/voice/') && path.includes('/zh_pulcherrima/')) return 'voice/' + path.split('/zh_pulcherrima/')[1];
    if (path.includes('/live/audio/')) return 'voice/motor/' + name;
    if (path.includes('/fleet/data/')) return 'meet/' + name;
    if (path.includes('/fleet/models/')) return 'model/' + name;
    if (path.includes('/train-displays/')) return 'board/' + path.split('/train-displays/')[1];
    if (path.endsWith('.webp') && /\/(art|art-low|art131|station-art)\//.test(path)) {
      return 'station/' + path.split('/').slice(-2).join('/');
    }
    return null;
  }

  // 車內頁獨立的資源解析，限制為已知相對位置。
  function resolve(url) {
    const u = new URL(url, document.baseURI);
    if (u.origin !== location.origin) return null;
    // 到站前那句「○○站，快到了」不分版本，跟地圖的跟車廣播放在同一處。
    const soon = /\/(rail-follow\/announce\/zh_pulcherrima\/soon\/[a-z0-9_/-]+\.m4a)$/.exec(u.pathname);
    if (soon) return 'https://tiles.railisland.tw/' + soon[1];
    const key = file(u.pathname);
    return key && asset(key);
  }
  const get = window.fetch.bind(window);
  // 預建下一個站間時，車尾視角需沿用上一段的街景。只保留本次乘車的版本化圖磚，
  // 每次交付獨立的 Response，讓相鄰場景各自解析，避免共用可變的地景物件。
  const cellPool = new Map(), loading = new Map();
  const keepBytes = 14 * 1024 * 1024, keepCount = 220;
  let held = 0;
  const cellLine = new URLSearchParams(location.search).get('line') || '';
  function cellResponse(url, blob) {
    const response = new Response(blob);
    const read = response.json.bind(response);
    response.json = () => read().catch(error => {
      if (cellPool.get(url) === blob) {
        held -= blob.size;
        cellPool.delete(url);
      }
      throw error;
    });
    return response;
  }
  async function readCell(url) {
    const hit = cellPool.get(url);
    if (hit) {
      cellPool.delete(url);
      cellPool.set(url, hit);
      return cellResponse(url, hit);
    }
    let task = loading.get(url);
    if (!task) {
      task = (async () => {
        const response = await get(url);
        if (response.status !== 200 || response.redirected || !/^application\/json\b/i.test(response.headers.get('content-type') || '')) return response;
        const blob = await response.blob();
        if (blob.size && blob.size <= keepBytes) {
          cellPool.set(url, blob);
          held += blob.size;
          while (held > keepBytes || cellPool.size > keepCount) {
            const key = cellPool.keys().next().value;
            held -= cellPool.get(key).size;
            cellPool.delete(key);
          }
        }
        return blob;
      })().finally(() => loading.delete(url));
      loading.set(url, task);
    }
    const result = await task;
    return result instanceof Response ? result.clone() : cellResponse(url, result);
  }
  window.fetch = (url, options) => {
    if (url instanceof Request) return get(url, options);
    const mapped = resolve(url);
    if (mapped && options === undefined && !cellLine.startsWith('thsr-') &&
        /\/cell\/[cd]-?\d+(?:_-?\d+)?\.json$/.test(mapped)) return readCell(mapped);
    return get(mapped || url, options);
  };
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    ...src, set(url) {
      const mapped = resolve(url);
      if (mapped) this.crossOrigin = 'anonymous';
      src.set.call(this, mapped || url);
    }
  });

  // 舊地景切片用 script 宣告 base64。倉庫只存內層 gzip，還原成引擎原有的資料格式。
  const tables = {
    tiles: ['tile', '__railTerrain'],
    streets: ['lane', 'street26'],
    ridges: ['ridge', '__railRidges']
  };
  // 素材庫沒收的遠山格，缺一格就換不到下一段。清單與檔案由 scripts/build_ride_ridges.mjs 產生
  const spare = new Set('F60_544'.split(' ')), ridge = new URL('../ridge/', document.baseURI);
  async function read(kind, id) {
    const [dir, table] = tables[kind];
    const response = await get(kind === 'ridges' && spare.has(id) ? new URL(id + '.bin', ridge) : asset(dir + '/' + id + '.bin'));
    if (!response.ok) throw Error(dir + '/' + id + ' ' + response.status);
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes[0] !== 31 || bytes[1] !== 139) throw Error('地景格式錯誤');
    let data = '';
    for (let i = 0; i < bytes.length; i += 16384)
      data += String.fromCharCode(...bytes.subarray(i, i + 16384));
    (window[table] ??= {})[id] = btoa(data);
  }
  window.loadRideResource = node => {
    const m = new URL(node.src).pathname.match(/\/(tiles|streets|ridges)\/([\w-]+)\.js$/);
    if (!m) return document.head.appendChild(node);
    read(m[1], m[2]).then(() => node.onload(), error => {
      console.error(error);
      node.onerror(error);
    });
    return node;
  };
})();
