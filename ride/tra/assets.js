// 只供影像、聲音和資料。改版換目錄，程式一律由同源網站提供。
(() => {

  const reuse = new Set(["board/devices.json","field/E226_N2156.bin","field/E228_N2158.bin","field/E228_N2161.bin","field/E229_N2160.bin","field/E234_N2164.bin","field/E234_N2165.bin","field/E246_N2167.bin","field/parcels.webp","model/manifest.json","ridge/F55_537.bin","ridge/F55_538.bin","ridge/F55_539.bin","ridge/F55_540.bin","ridge/F55_541.bin","ridge/F55_542.bin","ridge/F56_537.bin","ridge/F56_538.bin","ridge/F56_539.bin","ridge/F56_540.bin","ridge/F56_541.bin","ridge/F56_542.bin","ridge/F56_543.bin","ridge/F57_537.bin","ridge/F57_538.bin","ridge/F57_539.bin","ridge/F57_540.bin","ridge/F57_541.bin","ridge/F57_542.bin","ridge/F57_543.bin","ridge/F58_538.bin","ridge/F58_539.bin","ridge/F58_540.bin","ridge/F58_541.bin","ridge/F58_542.bin","ridge/F58_543.bin","ridge/F59_538.bin","ridge/F59_539.bin","ridge/F59_540.bin","ridge/F59_541.bin","ridge/F59_542.bin","ridge/F59_543.bin","ridge/F60_538.bin","ridge/F60_539.bin","ridge/F60_540.bin","ridge/F60_541.bin","ridge/F60_542.bin","ridge/F60_543.bin","ridge/F61_539.bin","ridge/F61_540.bin","ridge/F61_541.bin","ridge/F61_542.bin","ridge/F61_543.bin","ridge/F62_539.bin","ridge/F62_540.bin","ridge/F62_541.bin","ridge/F62_542.bin","ridge/F62_543.bin"]);
  // 牡丹站旁的高爾夫練習場原本塗成藍色硬地，看起來像水面。重畫成草地的這幾張跟著網站走，其他照舊讀素材站。
  const turf = /^img\/(d93_-4|d94_-4(-02|-03|-12|-13|-21|-22|-32)?)(-L)?\.webp$/, field = new URL('turf/', document.currentScript.src);
  function asset(key) {
    if (!/^[a-zA-Z0-9_/-]+[.](webp|json|bin|m4a|mp3)$/.test(key)) throw Error('素材路徑錯誤 ' + key);
    // 地形、道路與高架橋的圖磚三個系統共用一份，由 scripts/ride-roads 重建。
    if (turf.test(key)) return new URL(key.slice(4), field).href;
    if (key.startsWith('tile/')) return 'https://tiles.railisland.tw/street/1/roads-95f7c2f604b65586/' + key;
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
    // 到站前的「○○站，快到了」和車包未收的平鎮離站廣播，跟地圖、開列車共用。
    const shared = /\/(rail-follow\/announce\/zh_pulcherrima\/(?:soon\/[a-z0-9_/-]+|tra_sched\/pingzhen)\.m4a)$/.exec(u.pathname);
    if (shared) return 'https://tiles.railisland.tw/' + shared[1];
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
  const spare = new Set('F38_482 F38_504 F38_525 F40_490 F41_532 F43_519 F44_521 F44_534 F45_485 F45_524 F46_528 F46_537 F47_480 F47_490 F47_539 F48_481 F48_492 F50_499 F50_532 F51_488 F51_501 F53_495 F56_502 F56_515 F57_517 F58_519 F59_512 F59_522 F61_515 F61_525 F62_518 F62_527 F62_532 F65_523 F66_535 F67_536 F68_537'.split(' ')), ridge = new URL('../../ridge/', document.baseURI);
  async function read(kind, id) {
    const [dir, table] = tables[kind];
    // 崎頂往香山的遠景西北角。這格未收進素材包，20 m 地形資料整格都是海面。
    // 車包要求完整矩形，缺一格就無法換景。內容為 gzip(Int16Array(65 * 65))。
    if (kind === 'ridges' && id === 'F45_536') {
      (window[table] ??= {})[id] = 'H4sIAAAAAAACE+3BAQ0AAADCoPdPbQ43oAAAAAAAAAAA3g0G/bR2AiEAAA==';
      return;
    }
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
