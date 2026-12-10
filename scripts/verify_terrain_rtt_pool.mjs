// 地形貼圖池必須保留每張顏色貼圖，可以共用作畫期間的深度模板。以修改前的引擎逐像素對照。
// node scripts/verify_terrain_rtt_pool.mjs（自帶本機伺服器與合成 DEM）
// ENGINE=chromium 或 webkit 可選單一引擎；BASE_VENDOR=/path/to/maplibre-gl.js 或 BASE_REV 可換基準。
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {chromium, webkit} from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const vendor = 'vendor/maplibre-gl.js';
const baseline = process.env.BASE_VENDOR ? readFileSync(process.env.BASE_VENDOR) :
  execFileSync('git', ['show', (process.env.BASE_REV || 'b5081772e') + ':' + vendor], {cwd: root, maxBuffer: 16 * 1024 * 1024});
const files = {baseline, candidate: readFileSync(new URL('../' + vendor, import.meta.url))};
const engines = {chromium, webkit};
const selected = process.env.ENGINE ? [process.env.ENGINE] : Object.keys(engines);
const demImages = {};
const server = createServer((req, res) => {
  const {pathname} = new URL(req.url, 'http://localhost');
  const script = /^\/(baseline|candidate)\.js$/.exec(pathname);
  if (script) return res.writeHead(200, {'Content-Type': 'text/javascript'}).end(files[script[1]]);
  const tile = /^\/dem\/(flat|hill)\/\d+\/\d+\/\d+\.png$/.exec(pathname);
  if (tile && demImages[tile[1]]) return res.writeHead(200, {'Content-Type': 'image/png'}).end(demImages[tile[1]]);
  const page = /^\/(baseline|candidate)$/.exec(pathname);
  if (page) return res.writeHead(200, {'Content-Type': 'text/html'}).end(
    '<!doctype html><meta charset="utf-8"><style>*{margin:0}#map{width:640px;height:432px;position:relative}</style>' +
    '<div id="map"></div><script src="/' + page[1] + '.js"></script>');
  res.writeHead(404).end();
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const views = [
  {name: '正上方', center: [121.517, 25.0478], zoom: 13, pitch: 0, bearing: 0},
  {name: '平移傾斜', center: [121.521, 25.049], zoom: 13.3, pitch: 53, bearing: 32},
  {name: '反向縮放', center: [121.513, 25.046], zoom: 12.8, pitch: 43, bearing: -48},
];

async function makeDem(page) {
  // 每張圖的四邊皆為 0 公尺，同一張重複鋪不會出現接縫。
  const images = await page.evaluate(() => {
    const result = {}, size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    for (const mode of ['flat', 'hill']) {
      const image = ctx.createImageData(size, size);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const hill = Math.sin(Math.PI * x / (size - 1)) * Math.sin(Math.PI * y / (size - 1));
        const h = 32768 + (mode === 'hill' ? Math.round(550 * hill * hill) : 0);
        const i = (y * size + x) * 4;
        image.data.set([h >> 8, h & 255, 0, 255], i);
      }
      ctx.putImageData(image, 0, 0);
      result[mode] = canvas.toDataURL('image/png').split(',')[1];
    }
    return result;
  });
  for (const [name, image] of Object.entries(images)) demImages[name] = Buffer.from(image, 'base64');
}

async function run(browser, variant) {
  const page = await browser.newPage({viewport: {width: 640, height: 432}, deviceScaleFactor: 1});
  const errors = [], frames = new Map();
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(base + '/' + variant);
    if (!demImages.hill) await makeDem(page);
    await page.evaluate(first => {
      const polygon = (west, east, color) => ({type: 'Feature', properties: {color},
        geometry: {type: 'Polygon', coordinates: [[[west, 24.8], [east, 24.8], [east, 25.3], [west, 25.3], [west, 24.8]]]}});
      const features = [polygon(121.25, 121.517, '#af482e'), polygon(121.517, 121.75, '#258aba'),
        {type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: [[121.39, 24.96], [121.517, 25.0478], [121.66, 25.146]]}}];
      window.testShapes = {type: 'FeatureCollection', features};
      const sources = {shapes: {type: 'geojson', data: testShapes}};
      for (const name of ['flat', 'hill']) sources[name] = {type: 'raster-dem', encoding: 'terrarium', tileSize: 256,
        minzoom: 0, maxzoom: 13, tiles: [location.origin + '/dem/' + name + '/{z}/{x}/{y}.png']};
      window.mapErrors = [];
      window.map = new maplibregl.Map({container: 'map', ...first, interactive: false, attributionControl: false,
        pixelRatio: 1, fadeDuration: 0, maxPitch: 75, canvasContextAttributes: {antialias: false, preserveDrawingBuffer: true},
        style: {version: 8, transition: {duration: 0, delay: 0}, sources, layers: [
          {id: 'base', type: 'background', paint: {'background-color': '#101820'}},
          {id: 'fills', type: 'fill', source: 'shapes', filter: ['==', '$type', 'Polygon'], paint: {'fill-color': ['get', 'color']}},
          {id: 'stripe', type: 'line', source: 'shapes', filter: ['==', '$type', 'LineString'],
            paint: {'line-color': '#fff0ba', 'line-opacity': 0.65, 'line-width': 11}},
        ]}});
      map.on('error', e => mapErrors.push(e.error?.message || String(e.error)));
    }, views[0]);
    await page.waitForFunction(() => map.loaded());

    let lastView;
    async function frame(label, view, terrain, empty = false) {
      await page.evaluate(v => { map.jumpTo(v); }, view);
      await page.waitForFunction(name => map.loaded() && map.areTilesLoaded() && (!name || map.isSourceLoaded(name)), terrain);
      // 等 DEM 到齊再固定鏡頭；地形讀回畫面中心高度後還會觸發下一格。
      await page.evaluate(v => { map.jumpTo(v); }, view);
      await page.waitForFunction(name => {
        if (!map.loaded() || !map.areTilesLoaded() || map.isMoving()) return false;
        if (!name) return true;
        const cache = map.terrain.sourceCache, tiles = cache.getRenderableTiles();
        return tiles.length > 1 && tiles.every(tile => cache.getSourceTile(tile.tileID, false)?.dem);
      }, terrain);
      if (terrain && view !== lastView) {
        // 平移／縮放後兩個鏡位可能共用相同來源 tile ID。等待原始 DEM，再以目前鏡位光柵化斜線，
        // 避免其中一版留著前一 zoom 的線寬；同鏡位的資料後到與背景切換仍走真正的快取失效流程。
        await page.evaluate(async () => {
          await new Promise(done => { map.once('idle', () => done()); map.triggerRepaint(); });
          map.terrain.sourceCache.freeRtt();
        });
      }
      lastView = view;
      const shot = await page.evaluate(async () => {
        const gl = map.painter.context.gl;
        // 先讓快取重畫，再到 render 事件的幀尾讀真正顯示的畫布。
        await new Promise(resolve => {map.once('render', resolve); map.triggerRepaint();});
        const bytes = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
        gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
        let red = 0, blue = 0, stripe = 0;
        for (let i = 0; i < bytes.length; i += 4) {
          const r = bytes[i], g = bytes[i + 1], b = bytes[i + 2];
          if (r > 140 && g < 120 && b < 100) red++;
          if (b > 120 && r < 100 && g > 100) blue++;
          if (r > 165 && g > 155 && b > 120) stripe++;
        }
        let text = '';
        for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
        const pool = map.painter.renderToTexture?.pool, objects = pool?._objects || [];
        const colors = objects.map(o => o.fbo.colorAttachment.get()), depths = objects.map(o => o.fbo.depthAttachment.get());
        if (map.getTerrain() && (!colors.every(t => gl.isTexture(t)) || !depths.every(b => gl.isRenderbuffer(b)))) throw Error('地形緩衝不存在');
        const caches = map.terrain?.sourceCache.getRenderableTiles() || [];
        const emptyTiles = caches.filter(tile => tile.rtt.at(-1)?.empty);
        const clearTextures = new Set(emptyTiles.map(tile => map.painter.renderToTexture.getTexture(tile)));
        const sharedPixel = clearTextures.size === 1 && [...clearTextures].every(t => gl.isTexture(t.texture) && t.size[0] === 1 && t.size[1] === 1);
        return {data: btoa(text), red, blue, stripe, emptyCount: emptyTiles.length, sharedPixel, targets: objects.length, colors: new Set(colors).size, depths: new Set(depths).size,
          centerHeight: map.queryTerrainElevation(map.getCenter())};
      });
      if (empty) assert.equal(shot.red + shot.blue + shot.stripe, 0, label + ' 仍有面或線的顏色');
      else assert(shot.red > 100 && shot.blue > 100 && shot.stripe > 50, label + ' 未畫出雙色區域與半透明線 ' + [shot.red, shot.blue, shot.stripe]);
      if (terrain) {
        if (empty && variant === 'candidate') {
          assert(shot.emptyCount > 1 && shot.sharedPixel, label + ' 空白地形格沒有共用透明貼圖');
          assert.equal(shot.targets, 0, label + ' 空白地形仍保留全尺寸色彩目標');
        } else {
          assert(shot.colors > 1 && shot.colors === shot.targets, label + ' 應有兩張以上獨立色貼圖');
        }
        assert.equal(shot.depths, variant === 'candidate' ? Number(shot.targets > 0) : shot.targets, label + ' 深度模板緩衝數');
        if (terrain === 'flat') assert.equal(shot.centerHeight, 0);
        if (terrain === 'hill' && view === views[0]) assert(shot.centerHeight > 0, '起伏 DEM 未載入');
      }
      frames.set(label, Buffer.from(shot.data, 'base64'));
    }

    for (const terrain of ['flat', 'hill']) {
      await page.evaluate(source => {map.setTerrain({source, exaggeration: 1});}, terrain);
      for (const view of views) await frame(terrain + ' ' + view.name, view, terrain);
      await frame(terrain + ' 回到原點', views[0], terrain);
      // 先等清空的 GeoJSON 生效，再移除背景，檢查地圖能釋放前一個畫面的色彩池。
      await page.evaluate(() => { map.getSource('shapes').setData({type: 'FeatureCollection', features: []}); });
      await page.waitForFunction(() => map.loaded() && map.isSourceLoaded('shapes') && !map.queryRenderedFeatures({layers: ['fills', 'stripe']}).length);
      await page.evaluate(() => { map.setLayoutProperty('base', 'visibility', 'none'); });
      await frame(terrain + ' 空白地形', views[0], terrain, true);
      await frame(terrain + ' 平移空白地形', views[1], terrain, true);
      await page.evaluate(() => { map.getSource('shapes').setData(testShapes); });
      await frame(terrain + ' 貼地圖形後到', views[1], terrain);
      await page.evaluate(() => { map.setLayoutProperty('base', 'visibility', 'visible'); });
      await frame(terrain + ' 恢復背景', views[1], terrain);
      // 保留 WebGL 原生物件引用，驗證切換時每件都被真正刪除。
      const retired = await page.evaluate(() => {
        const gl = map.painter.context.gl, objects = map.painter.renderToTexture.pool._objects;
        const items = objects.map(o => [o.fbo.framebuffer, o.fbo.colorAttachment.get(), o.fbo.depthAttachment.get()]);
        const clearTexture = map.painter.renderToTexture._clearTexture?.texture;
        map.setTerrain(null);
        return (!clearTexture || !gl.isTexture(clearTexture)) && !map.getTerrain() && items.every(([fb, t, b]) => !gl.isFramebuffer(fb) && !gl.isTexture(t) && !gl.isRenderbuffer(b));
      });
      assert(retired, terrain + ' 離開時仍留有舊的緩衝或 FBO');
      await frame(terrain + ' 關地形', views[1], null);
    }
    assert(!frames.get('hill 平移傾斜').equals(frames.get('flat 平移傾斜')), '地形高低必須實際改變畫面');
    assert(!frames.get('hill 平移傾斜').equals(frames.get('hill 反向縮放')), '移動視角必須實際改變畫面');
    errors.push(...await page.evaluate(() => { map.remove(); return mapErrors; }));
    assert.deepEqual(errors, [], variant + ' 地形渲染錯誤');
    return frames;
  } finally { await page.close(); }
}

try {
  for (const name of selected) {
    assert(engines[name], '未知的瀏覽器 ' + name);
    const browser = await engines[name].launch(name === 'chromium' ? {headless: true, channel: 'chrome'} : {headless: true});
    try {
      const before = await run(browser, 'baseline'), after = await run(browser, 'candidate');
      for (const [label, pixels] of before) {
        const current = after.get(label);
        assert.equal(current.length, pixels.length);
        let changed = 0;
        for (let i = 0; i < pixels.length; i += 4) if (pixels.readUInt32LE(i) !== current.readUInt32LE(i)) changed++;
        console.log(name, label, '不同像素', changed);
        assert.equal(changed, 0, name + ' ' + label + ' 應逐像素相同');
      }
    } finally { await browser.close(); }
  }
} finally { await new Promise(resolve => server.close(resolve)); }
