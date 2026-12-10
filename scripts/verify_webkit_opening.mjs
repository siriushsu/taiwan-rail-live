// 用法：node scripts/verify_webkit_opening.mjs http://127.0.0.1:5179/ > /tmp/opening.jsonl
// 預設自然播放到第 2 秒再按，--exact 會暫停並定位到 2.000 秒後按。
// --late-visible 扣住會出現在畫面中的 F59_541，直到第二支影片的 1.75 秒才放行。
// --idle 會延後最後一張指定遠景，並在圖磚載完後讓靜止地圖只接受地景本身請求的重畫。
// 逐秒記錄 WebKit 的台北車站開場。光圈時間是 rAF 讀到 CSS 半徑大於零，螢幕呈現時間須另以畫面驗證。
import assert from 'node:assert/strict';
import { webkit } from 'playwright';

const args = process.argv.slice(2), exact = args.includes('--exact'), idle = args.includes('--idle');
const lateVisible = args.includes('--late-visible');
assert.ok(!(lateVisible && (idle || exact)), '--late-visible 使用自然播放，請單獨執行');
const url = new URL(args.find(s => !s.startsWith('--')) || 'https://railisland.tw/');
url.searchParams.set('opening', '1');
const films = ['kaohsiung-dusk', 'taipei-dusk'];
const clockStart = '2026-12-09T19:56:00+08:00';
const browser = await webkit.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2,
  locale: 'zh-TW', timezoneId: 'Asia/Taipei', reducedMotion: 'no-preference' });
const log = (kind, data) => console.log(JSON.stringify({ kind, ...data }));
const started = Date.now(), pendingRequests = new Map(), failures = [], pageErrors = [];
const relevant = r => /\/(__landscape_tiles|landscape-web)\/|^https:\/\/tiles\.railisland\.tw\//.test(r.url());
page.on('request', r => { if (relevant(r)) pendingRequests.set(r, Date.now()); });
page.on('requestfinished', r => pendingRequests.delete(r));
page.on('requestfailed', r => { if (relevant(r)) failures.push({ url: r.url(), error: r.failure()?.errorText }); pendingRequests.delete(r); });
page.on('response', r => { if (relevant(r.request()) && r.status() >= 400) failures.push({ url: r.url(), status: r.status() }); });
page.on('pageerror', e => pageErrors.push(e.message));
let lastSample, lastSampleAt, phase = 'navigation';
const samplePrefix = 'RI_WEBKIT_OPENING ';
page.on('console', msg => { if (msg.text().startsWith(samplePrefix)) { lastSample = JSON.parse(msg.text().slice(samplePrefix.length)); lastSampleAt = Date.now(); } });
function report(kind, extra) {
  const now = Date.now();
  log(kind, { phase, elapsedMs: now - started, lastSampleAgeMs: lastSampleAt ? now - lastSampleAt : null,
    page: lastSample, networkCount: pendingRequests.size, oldestRequests: [...pendingRequests].slice(0,3).map(([r,t]) => ({ url:r.url(), ageMs:now-t })),
    failureCount: failures.length, ...extra });
}
const ticker = setInterval(() => report('progress'), 1000);
let releaseTile, tileHeld = false, instrumented = false;
try {
  if (idle || lateVisible) {
    const released = new Promise(resolve => { releaseTile = resolve; });
    const tile = lateVisible ? 'F59_541' : 'F56_537';
    await page.route(url => url.pathname.endsWith('/far/' + tile + '/sat.jpg'), async route => {
      tileHeld = true;
      await released;
      await route.continue();
    });
  }
  if (idle) {
    // 只隔離其他圖層在靜止時碰巧要求的重畫。地景的 timer、九幀探測、GPU 和網路用原實作。
    await page.route(url => url.pathname.endsWith('/landscape-web/site.js'), async route => {
      const response = await route.fetch();
      const source = await response.text();
      const anchor = '  const container = map.getContainer();';
      assert.ok(source.includes(anchor) && source.includes('map.triggerRepaint()'), '地景掛載點已變更');
      const controls = `  const originalPaint = map.triggerRepaint.bind(map);
  const idleCheck = window.__openingIdle = { skipped: 0, requested: 0 };
  const quiet = () => {
    const scene = window.railIslandLandscapeWeb;
    return window.__openingCheck?.input && scene?.revealed && scene.probe?.quietAt > 0 &&
      scene.probe.state !== 'done' && window.__land?.pending() === 0 && !map.isMoving();
  };
  function requestScenePaint() { if (quiet()) idleCheck.requested++; return originalPaint(); }
  map.triggerRepaint = function() {
    if (!quiet()) return originalPaint();
    idleCheck.skipped++;
    return map;
  };`;
      const body = source.replaceAll('map.triggerRepaint()', 'requestScenePaint()').replace(anchor, controls + '\n' + anchor);
      instrumented = true;
      await route.fulfill({ response, body });
    });
  }
  await page.addInitScript(({ films, clockStart, samplePrefix }) => {
    // 沿用正式選片、預載、交叉淡入與播放事件；兩片組加上次播放紀錄固定順序，保留首次進站條件。
    localStorage.setItem('ri-home-opening-last', films[1]);
    Object.defineProperty(window, 'RI_HOME_OPENING', { configurable: true, set(opening) {
      opening.scenes = films.map(id => opening.scenes.find(scene => scene.id === id));
      if (opening.scenes.some(scene => !scene)) throw Error('指定的開場影片不存在');
      Object.defineProperty(window, 'RI_HOME_OPENING', { configurable: true, writable: true, value: opening });
    } });
    const NativeDate = Date, offset = NativeDate.parse(clockStart) - NativeDate.now(), now = () => NativeDate.now() + offset;
    window.Date = new Proxy(NativeDate, { get: (t,k) => k === 'now' ? now : Reflect.get(t,k),
      construct: (t,args,nt) => Reflect.construct(t,args.length ? args : [now()],nt), apply: () => new NativeDate(now()).toString() });
    const trace = window.__openingCheck = { input: null, firstComputedRadiusMs: null, cssAnimationStartMs: null };
    const currentVideo = () => document.querySelector('#hop .hop-sc.on video');
    addEventListener('keydown', e => {
      if (e.key !== 'Enter' || trace.input) return;
      const v = currentVideo();
      trace.input = { at: performance.now(), unixMs: performance.timeOrigin + performance.now(), trusted: e.isTrusted, src: v?.currentSrc, time: v?.currentTime,
        width: v?.videoWidth, height: v?.videoHeight, enterReady: !!document.querySelector('#hop .hop-go.ready') };
      function readRadius() {
        const el = document.querySelector('#hop .hop-st');
        if (!el) return;
        const radius = parseFloat(getComputedStyle(el).getPropertyValue('--hop-r'));
        if (radius > 0) { trace.firstComputedRadiusMs = performance.now() - trace.input.at; trace.radiusPercent = radius; }
        else requestAnimationFrame(readRadius);
      }
      requestAnimationFrame(readRadius);
    }, true);
    addEventListener('animationstart', e => { if (trace.input && e.animationName === 'hop-iris') trace.cssAnimationStartMs = performance.now() - trace.input.at; }, true);
    function countReady(map) { let count = 0; if (map) for (const item of map.values()) if (item.state === 'ready') count++; return count; }
    trace.snapshot = () => {
      const scene = window.railIslandLandscapeWeb, a = window.__land, v = currentVideo(), raw = typeof M !== 'undefined' && M?.raw;
      const tiles = countReady(a?.tiles), fars = countReady(a?.fars), pending = a?.pending(), probe = scene?.probe;
      const closeTiles = a ? [...a.tiles.values()].filter(t => t.wantLod === 0) : [];
      const missingCloseTiles = closeTiles.filter(t => t.lod !== 0 || !t.near?.group).map(t => t.id);
      const trains = typeof state !== 'undefined' && state.ready && typeof runningCount === 'function' ? runningCount() : 0;
      const done = !!window.RI_HOME_OPENING?.done && !document.querySelector('#hop');
      let outcome;
      if (probe?.state === 'slow') outcome = 'slow';
      else if (scene?.failed || (typeof landscapeWebFailed !== 'undefined' && landscapeWebFailed)) outcome = 'fallback';
      else if (done && scene?.active && scene.revealed && probe?.state === 'done' && pending === 0 &&
          tiles > 0 && tiles === a.tiles.size && closeTiles.length > 0 && !missingCloseTiles.length && fars > 0 && fars === a.fars.size && trains > 0) outcome = 'ready';
      return { at: performance.now(), build: typeof BUILD === 'undefined' ? null : BUILD, outcome,
        film: v?.currentSrc, filmTime: v?.currentTime, openingDone: done, active: scene?.active, revealed: scene?.revealed,
        pending, tiles, totalTiles:a?.tiles.size, detailedTiles:closeTiles.length, missingCloseTiles, fars, totalFars:a?.fars.size, probe:probe?.state, quietAt:probe?.quietAt,
        probeRuns: probe?.runs.map(r => r.medianMs), trains, pixelRatio:a?.renderer.getPixelRatio(), center:raw?.getCenter?.().toArray(), zoom:raw?.getZoom?.(), pitch:raw?.getPitch?.(), bearing:raw?.getBearing?.(),
        idle:window.__openingIdle, input:trace.input, cssAnimationStartMs:trace.cssAnimationStartMs, firstComputedRadiusMs:trace.firstComputedRadiusMs };
    };
    setInterval(() => console.debug(samplePrefix + JSON.stringify(trace.snapshot())), 1000);
  }, { films, clockStart, samplePrefix });
  log('start', { url: url.href, webkit: browser.version(), films, clockStart, exact, idle, lateVisible, dpr: 2, viewport:[1440,900] });
  await page.goto(url.href, { waitUntil: 'commit', timeout: 45000 });
  for (const [i, film] of films.entries()) {
    phase = 'playing-' + film;
    await page.waitForFunction(({film, threshold}) => {
      const v = document.querySelector('#hop .hop-sc.on video');
      return v?.currentSrc.endsWith('/' + film + '.mp4') && v.videoWidth > 0 && !v.paused && v.currentTime > threshold;
    }, { film, threshold:i ? 0.3 : 0.1 }, { timeout: 50000 });
  }
  phase = exact ? 'seek' : 'playing-to-second-2';
  let targetUnixMs;
  if (exact) {
    await page.waitForFunction(() => {
      const v = document.querySelector('#hop .hop-sc.on video');
      return v?.currentSrc.endsWith('/taipei-dusk.mp4') && !v.paused && v.currentTime >= 1.90;
    }, null, { timeout: 10000 });
    await page.locator('#hop .hop-sc.on video').evaluate(v => { v.pause(); v.currentTime = 2; });
    await page.waitForFunction(() => {
      const v = document.querySelector('#hop .hop-sc.on video');
      return v && v.paused && !v.seeking && v.readyState >= 2 && Math.abs(v.currentTime - 2) < .01;
    }, null, { timeout:10000 });
    await new Promise(resolve => setTimeout(resolve, 550));
  } else {
    // 讓測試端按影片時鐘送鍵。即使頁面正忙也照時送出，保留送出到 keydown 的排隊時間。
    targetUnixMs = await page.evaluate(() => {
      const video = document.querySelector('#hop .hop-sc.on video');
      return performance.timeOrigin + performance.now() + (2 - video.currentTime) * 1000 / video.playbackRate;
    });
    if (lateVisible) setTimeout(() => {
      log('release-visible-tile', { tileHeld, timeFromScheduledKeyMs: Date.now() - targetUnixMs });
      releaseTile();
    }, Math.max(0, targetUnixMs - 250 - Date.now())).unref();
    await new Promise(resolve => setTimeout(resolve, Math.max(0, targetUnixMs - Date.now())));
  }
  phase = 'entry';
  const keySent = Date.now();
  log('send-key', { keySent, targetUnixMs, scheduleOffsetMs: exact ? null : keySent - targetUnixMs });
  await page.keyboard.press('Enter');
  if (idle) setTimeout(releaseTile, 1700).unref();
  // 過去 90 秒逾時後只看到按鍵前資料。最後一筆逐秒狀態即使頁面卡死也留在 Node。
  const remaining = () => Math.max(1, 90000 - (Date.now() - keySent));
  const result = await page.waitForFunction(() => {
    const row = window.__openingCheck.snapshot();
    return row.outcome && row;
  }, null, { timeout: remaining(), polling: 100 });
  lastSample = await result.jsonValue(); lastSampleAt = Date.now();
  const { input, outcome, firstComputedRadiusMs } = lastSample;
  assert.equal(outcome, 'ready');
  assert.ok(input?.trusted && input.src.endsWith('/taipei-dusk.mp4'), '進站鍵或影片未對上');
  const timing = { scheduledUnixMs: targetUnixMs, sentUnixMs: keySent, deliveredUnixMs: input.unixMs,
    deliveryMs: input.unixMs - keySent, actualVideoSeconds: input.time };
  log('key-timing', timing);
  assert.ok(Math.abs(input.time - 2) < (exact ? .01 : .1), '按鍵抵達時間超出同秒比對容許範圍');
  assert.deepEqual([lastSample.tiles,lastSample.fars], [52,84], '台北車站地景圖磚數量改變');
  const camera = [...lastSample.center,lastSample.zoom,lastSample.pitch,lastSample.bearing];
  const expected = [121.517,25.0478,15.2,60,20];
  assert.ok(camera.every((v,i) => Math.abs(v - expected[i]) < 1e-6), '台北車站鏡位改變');
  assert.deepEqual([input.width,input.height,lastSample.pixelRatio], [1920,1080,2]);
  assert.ok(firstComputedRadiusMs !== null, '未量到光圈半徑增加');
  if (lateVisible) assert.ok(tileHeld, '未攔到畫面內的遠景圖磚');
  if (idle) {
    assert.ok(instrumented && tileHeld, '未重現遠景等待');
    assert.ok(lastSample.idle?.skipped > 0 && lastSample.idle.requested > 0, '未驗到靜止時由地景獨立完成探測');
  }
  report('ready', { failures, pageErrors });
} catch (error) {
  report('failed', { error:String(error), failures, pageErrors });
  process.exitCode = 1;
} finally { releaseTile?.(); clearInterval(ticker); await browser.close(); }
