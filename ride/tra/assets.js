// 只供影像、聲音和資料。改版換目錄，程式一律由同源網站提供。
(() => {

  const reuse = new Set(["board/devices.json","field/E226_N2156.bin","field/E228_N2158.bin","field/E228_N2161.bin","field/E229_N2160.bin","field/E234_N2164.bin","field/E234_N2165.bin","field/E246_N2167.bin","field/parcels.webp","model/manifest.json","ridge/F55_537.bin","ridge/F55_538.bin","ridge/F55_539.bin","ridge/F55_540.bin","ridge/F55_541.bin","ridge/F55_542.bin","ridge/F56_537.bin","ridge/F56_538.bin","ridge/F56_539.bin","ridge/F56_540.bin","ridge/F56_541.bin","ridge/F56_542.bin","ridge/F56_543.bin","ridge/F57_537.bin","ridge/F57_538.bin","ridge/F57_539.bin","ridge/F57_540.bin","ridge/F57_541.bin","ridge/F57_542.bin","ridge/F57_543.bin","ridge/F58_538.bin","ridge/F58_539.bin","ridge/F58_540.bin","ridge/F58_541.bin","ridge/F58_542.bin","ridge/F58_543.bin","ridge/F59_538.bin","ridge/F59_539.bin","ridge/F59_540.bin","ridge/F59_541.bin","ridge/F59_542.bin","ridge/F59_543.bin","ridge/F60_538.bin","ridge/F60_539.bin","ridge/F60_540.bin","ridge/F60_541.bin","ridge/F60_542.bin","ridge/F60_543.bin","ridge/F61_539.bin","ridge/F61_540.bin","ridge/F61_541.bin","ridge/F61_542.bin","ridge/F61_543.bin","ridge/F62_539.bin","ridge/F62_540.bin","ridge/F62_541.bin","ridge/F62_542.bin","ridge/F62_543.bin","tile/E226_N2155.bin","tile/E226_N2156.bin","tile/E226_N2157.bin","tile/E226_N2158.bin","tile/E226_N2159.bin","tile/E226_N2160.bin","tile/E226_N2161.bin","tile/E227_N2156.bin","tile/E227_N2157.bin","tile/E227_N2158.bin","tile/E227_N2159.bin","tile/E227_N2160.bin","tile/E227_N2161.bin","tile/E227_N2162.bin","tile/E228_N2156.bin","tile/E228_N2157.bin","tile/E228_N2158.bin","tile/E228_N2159.bin","tile/E228_N2160.bin","tile/E228_N2161.bin","tile/E228_N2162.bin","tile/E228_N2163.bin","tile/E229_N2157.bin","tile/E229_N2158.bin","tile/E229_N2159.bin","tile/E229_N2160.bin","tile/E229_N2161.bin","tile/E229_N2162.bin","tile/E229_N2163.bin","tile/E230_N2157.bin","tile/E230_N2158.bin","tile/E230_N2159.bin","tile/E230_N2160.bin","tile/E230_N2161.bin","tile/E230_N2163.bin","tile/E230_N2164.bin","tile/E231_N2159.bin","tile/E231_N2160.bin","tile/E231_N2161.bin","tile/E231_N2162.bin","tile/E231_N2163.bin","tile/E231_N2164.bin","tile/E232_N2161.bin","tile/E232_N2162.bin","tile/E232_N2163.bin","tile/E232_N2164.bin","tile/E232_N2165.bin","tile/E233_N2160.bin","tile/E233_N2161.bin","tile/E233_N2162.bin","tile/E233_N2163.bin","tile/E233_N2164.bin","tile/E233_N2165.bin","tile/E233_N2166.bin","tile/E234_N2160.bin","tile/E234_N2161.bin","tile/E234_N2162.bin","tile/E234_N2163.bin","tile/E234_N2164.bin","tile/E234_N2165.bin","tile/E234_N2166.bin","tile/E235_N2161.bin","tile/E235_N2162.bin","tile/E235_N2163.bin","tile/E235_N2164.bin","tile/E235_N2165.bin","tile/E235_N2166.bin","tile/E236_N2161.bin","tile/E236_N2162.bin","tile/E236_N2163.bin","tile/E236_N2164.bin","tile/E236_N2165.bin","tile/E236_N2166.bin","tile/E237_N2162.bin","tile/E237_N2163.bin","tile/E237_N2164.bin","tile/E237_N2165.bin","tile/E237_N2166.bin","tile/E238_N2162.bin","tile/E238_N2163.bin","tile/E238_N2164.bin","tile/E238_N2165.bin","tile/E238_N2166.bin","tile/E239_N2162.bin","tile/E239_N2163.bin","tile/E239_N2164.bin","tile/E239_N2165.bin","tile/E239_N2166.bin","tile/E239_N2167.bin","tile/E240_N2162.bin","tile/E240_N2163.bin","tile/E240_N2164.bin","tile/E240_N2165.bin","tile/E240_N2166.bin","tile/E240_N2167.bin","tile/E241_N2163.bin","tile/E241_N2164.bin","tile/E241_N2165.bin","tile/E241_N2166.bin","tile/E241_N2167.bin","tile/E242_N2163.bin","tile/E242_N2164.bin","tile/E242_N2165.bin","tile/E242_N2166.bin","tile/E242_N2167.bin","tile/E243_N2163.bin","tile/E243_N2164.bin","tile/E243_N2165.bin","tile/E243_N2166.bin","tile/E243_N2167.bin","tile/E244_N2163.bin","tile/E244_N2164.bin","tile/E244_N2165.bin","tile/E244_N2166.bin","tile/E244_N2167.bin","tile/E245_N2163.bin","tile/E245_N2165.bin","tile/E245_N2166.bin","tile/E246_N2165.bin","tile/E246_N2166.bin","tile/E246_N2167.bin"]);
  function asset(key) {
    if (!/^[a-zA-Z0-9_/-]+[.](webp|json|bin|m4a|mp3)$/.test(key)) throw Error('素材路徑錯誤 ' + key);
    return 'https://tiles.railisland.tw/' + (reuse.has(key) ? 'street/1/707a40122561-ba7b688f/' : 'street/1/tra-e3326c8534094550/') + key;
  }
  function file(path) {
    const name = path.split('/').pop();
    if (path.includes('/plots/')) return (name.endsWith('.json') ? 'cell/' : 'img/') + name;
    if (path.includes('/fronts/')) {
      const id = name.slice(0, -4);
      return 'front/' + id + '.bin';
    }
    if (path.includes('/fields/ride/')) return 'field/' + name;
    if (path.includes('/voice/') && path.includes('/zh_pulcherrima/')) return 'voice/' + path.split('/zh_pulcherrima/')[1];
    if (path.includes('/live/audio/')) return 'voice/motor/' + name;
    // 台鐵會車班表隨網站更新，使用同源的 fleet/data，避免讀到固定版本的舊班次。
    if (path.includes('/fleet/data/')) return null;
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
  // 已核對的高架橋跨圖磚時，兩側都被當作落地橋頭。只重接這些橋段，
  // 不以坡度自動修路。橋面、護欄和橋墩仍由原車包按相同高程生成。
  // [內插軸 (0 東、1 北), 原路寬碼, 接縫的另一軸座標, 西／南段, 東／北段]
  // 每段 [圖磚, 遠端 x, 遠端 y, 保留點距縫的軸向偏移 m, 保留點原高程 m]。
  // 座標單位為 0.25 m；高程不含渲染器另加的 0.22 m 鋪面。
  const bridgeProfiles = [
    // 金崙
    [1, -120, 3568, ['E192_N1946', 2880, 2151, -200.5, 32.191], ['E192_N1947', 4130, 2147, 280.5, 43.086]],
    // 七堵－百福
    [1, -120, 3712, ['E250_N2167', 3066, 4560, -40.5, 24.40644], ['E250_N2168', 4193, 655, 46.75, 25.51448]],
    // 四腳亭－暖暖、玉里－三民的並行橋面各自保留原縱坡
    [0, -130, 4160, ['E253_N2169', 2551, 4701, -193.5, 44.40853], ['E254_N2169', 2572, 3419, 223.5, 48.65366]],
    [0, -130, 4122, ['E253_N2169', 1508, 4951, -238, 49.385], ['E254_N2169', 2930, 3550, 237, 55.165]],
    [0, -120, 4611, ['E221_N2021', 4702, 3535, -33.75, 112.77625], ['E222_N2021', 198, 5120, 26.25, 110.94937]],
    [0, -120, 4727, ['E221_N2021', 4657, 3529, -35, 114.3875], ['E222_N2021', 152, 5120, 24, 111.09875]]
  ];
  const bridgeTiles = new Set(bridgeProfiles.flatMap(p => [p[3][0], p[4][0]]));
  async function bridgeDecks(bytes, id) {
    if (!window.DecompressionStream || !window.CompressionStream) return bytes;
    const raw = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const tile = await new Response(raw).json();
    const [heights, land,, roads] = tile;
    // 沿用車包的 20 m 地形格網與雙線性取樣，將絕對高程轉回離地分米。
    const height = i => !land[i] && heights[i] < 95 ? -1.2 : Math.max(.67, heights[i] / 10);
    let changed = false;
    for (const [axis, width, cross, low, high] of bridgeProfiles) {
      if (id !== low[0] && id !== high[0]) continue;
      const lower = id === low[0], edge = lower ? 5120 : 0;
      const [, farX, farY] = lower ? low : high;
      // 核對兩個端點，兼容任一繪製方向；換版後已不落地的橋段不改。
      const road = roads.find(r => {
        if (r[0] !== width) return false;
        const at = (i, j) => r[i + axis] === edge && r[i + 1 - axis] === cross &&
          r[i + 2] === 0 && r[j] === farX && r[j + 1] === farY;
        return at(1, r.length - 3) || at(r.length - 3, 1);
      });
      if (!road) continue;
      for (let i = 1; i < road.length; i += 3) {
        const d = (road[i + axis] - edge) / 4;
        if (d <= low[3] || d >= high[3]) continue;
        const x = road[i] / 80, y = road[i+1] / 80;
        const u = Math.min(63, Math.floor(x)), v = Math.min(63, Math.floor(y)), k = 65*v + u;
        const row = j => height(j) + (height(j+1) - height(j)) * (x-u);
        const ground = row(k)*(1-y+v) + row(k+65)*(y-v);
        const deck = low[4] + (high[4] - low[4]) * (d-low[3]) / (high[3]-low[3]);
        road[i+2] = Math.max(road[i+2], (deck-ground)*10);
      }
      changed = true;
    }
    if (!changed) return bytes;
    const gzip = new Blob([JSON.stringify(tile)]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(gzip).arrayBuffer());
  }
  async function read(kind, id) {
    const [dir, table] = tables[kind];
    const response = await get(asset(dir + '/' + id + '.bin'));
    if (!response.ok) throw Error(dir + '/' + id + ' ' + response.status);
    let bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes[0] !== 31 || bytes[1] !== 139) throw Error('地景格式錯誤');
    if (kind === 'tiles' && bridgeTiles.has(id)) bytes = await bridgeDecks(bytes, id);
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
