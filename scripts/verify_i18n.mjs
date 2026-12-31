import { chromium, webkit } from 'playwright';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 沒給 RAIL_I18N_URL 就自己起:純靜態、/api 一律 404,服這支腳本所在的樹(出貨鏈跑的是乾淨出貨樹,驗的就是那棵)。
// 給了就改連既有 server(例如 /api 轉發正式站的那種,深夜才看得到的官方公告字串要靠它)。
// 兩種模式都先做 G0:服出來的 index.html 必須逐 byte 等於本樹——驗到別棵樹時紅綠長得一模一樣。
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.geojson': 'application/geo+json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
let BASE = process.env.RAIL_I18N_URL;
let ownServer = null;
if (!BASE) {
  ownServer = createServer((q, s) => {
    const u = new URL(q.url, 'http://x');
    let fp = path.join(ROOT, decodeURIComponent(u.pathname));
    if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
    // 比 ROOT + 分隔符:只比 ROOT 的話,/..%2F<同名前綴的兄弟目錄>/… 也服得到(同 verify_tra_motion)
    if (u.pathname.startsWith('/api/') || !path.resolve(fp).startsWith(ROOT + path.sep) || !fs.existsSync(fp)) { s.statusCode = 404; return s.end(); }
    s.setHeader('content-type', MIME[path.extname(fp)] || 'application/octet-stream');
    s.end(fs.readFileSync(fp));
  });
  await new Promise(r => ownServer.listen(0, '127.0.0.1', r));
  BASE = `http://127.0.0.1:${ownServer.address().port}/`;
}
{
  const diskMd5 = createHash('md5').update(fs.readFileSync(path.join(ROOT, 'index.html'))).digest('hex');
  const servedMd5 = createHash('md5').update(Buffer.from(await (await fetch(new URL('index.html', BASE))).arrayBuffer())).digest('hex');
  console.log(`G0 target=${ROOT}\n   base=${BASE}\n   disk=${diskMd5}\n   serve=${servedMd5}`);
  if (diskMd5 !== servedMd5) { console.error('G0 FAIL：server 服的不是這棵樹的 index.html'); process.exit(1); }
}
const results = [];
const failures = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function record(engine, scenario, detail = '') {
  results.push({ engine, scenario, detail });
  console.log(`✓ ${engine} · ${scenario}${detail ? ` · ${detail}` : ''}`);
}
async function preparePage(context) {
  // init script 連 about:blank（leaveApp 的中繼頁）也會跑，那裡存取 localStorage 會丟 SecurityError，所以要 try 包住
  await context.addInitScript(() => { try { localStorage.setItem('trainmap-howto-seen', '1'); } catch {} });
  if (SLOW_NAV_MS > 0) await slowNavigation(context);
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForFunction(() => window.__i18n?.catalogReady && typeof state !== 'undefined' && state.ready && (state.trains.length || state.lines.length), null, { timeout: 90_000 });
  return { page, pageErrors };
}
// 重新整理前先等立體圖層載完。navigatorDetection 一到 state.ready 就重新整理，那時 rail-3d.js 的 attach()
// （createLiveMap → createStationLayer → buildingCatalog）常常還在抓建築資產；2026-09-29 機器高負載時，WebKit 在
// 這個時間點換頁連續三發都報出一串「…/rail-3d/assets/blender-buildings-v1/…/model.json due to access control checks」
// pageerror（每個被擋的檔一筆；catalog.json、placement.json、各棟 model.json 輪流中），v0929e 與 v0929f 都重現。
// attach() 本身有 try/catch，錯誤會記進 railIslandIntegration.errors，不是未處理的 rejection；這些 pageerror 是測試自己
// 換頁的時機造成的。等載完（renderer 就緒或失敗已記錄）再換頁，「不准有 pageerror」的判準不變。
// v1024e 起算繪器只在放大、漫遊、衛星原貌等視角才掛（rail-3d.js 的 rendererWanted）：全台首屏不掛、也沒有任何
// 資產在途，integration.deferred 為 true 就是「沒有東西要等」，同樣可以換頁；一旦視角需要它，deferred 轉 false、
// 走回 loading → renderer 那條路，等的條件不變。
async function settle3d(page) {
  await page.waitForFunction(() => {
    const r = window.railIslandIntegration;
    return !!r && !r.loading && (!!r.renderer || r.errors.length > 0 || r.deferred === true);
  }, null, { timeout: 90_000 });
}
async function settleMap(page) {
  // 底圖是外部服務：連不上就載不完。逾時只當作沒等到、照常換頁，不讓閘門卡在別人的故障上（leaveApp 的第 2 層仍擋得住）。
  await page.waitForFunction(() => {
    const map = window.__ofmGl;
    return !!map && map.loaded() && !map.isMoving();
  }, null, { timeout: 20_000, polling: 100 }).catch(() => console.warn('settleMap：底圖 20 秒內沒載完，照常換頁'));
}
// 換頁前的清場，兩層一起做（競態機制見 slowNavigation 上方的說明）：
//   1. settle3d＋settleMap：立體圖層與底圖都載完，舊頁面不再有等著發出的載入；
//   2. 經 about:blank 換走：離開 app 的窗口不含網路等待，從 about:blank 載目標頁時舊頁面已沒有任何程式在跑。
// 只等某一個載入器（例如 settle3d）會一個換一個，所以不能只做第 1 層；「不准有 pageerror」的判準不變。
async function leaveApp(page) {
  await settle3d(page);
  await settleMap(page);
  await page.goto('about:blank');
}
// 壓力模式（RAIL_I18N_SLOW_NAV_MS=<毫秒>，出貨鏈不設）：把機器忙時才偶發的換頁競態變成每次都發生。
// 競態（2026-10-18，WebKit）：page.goto() 發出後、新文件回來之前，舊頁面還活著；這段時間它「才發出」的 fetch 會被當場拒絕，
// 並記一筆「Fetch API cannot load … due to access control checks」，Playwright 轉成 pageerror（發出前已在途的請求不會記）。
// 窗口等於新文件的回應時間；舊頁面的字型要等圖磚解析完才發出，機器忙時就落在窗口裡。
// 所以只把字型「回應」壓慢重現不了，要讓舊頁面在窗口裡「才發出」請求：
//   (1) 第二次起的文件請求晚 N 毫秒才放行，舊頁面在這段時間仍然活著；
//   (2) 地圖載完後用公開 API 加一層要用 Noto Sans Italic 的符號圖層，讓 MapLibre 在固定時間點要一個新的字型範圍；
//   (3) 字型（glyph）的 fetch 晚 N/2 毫秒才發出，落在 (1) 的窗口裡。
const SLOW_NAV_MS = Number(process.env.RAIL_I18N_SLOW_NAV_MS || 0);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function slowNavigation(context) {
  await context.addInitScript(delay => {
    const nativeFetch = window.fetch;
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : input?.url || String(input);
      if (!/\/fonts\/[^/]+\/\d+-\d+\.pbf/.test(url)) return nativeFetch.apply(this, arguments);
      return new Promise(resolve => setTimeout(resolve, delay)).then(() => nativeFetch.call(window, input, init));
    };
    const timer = setInterval(() => {
      const map = window.__ofmGl;
      if (!map?.isStyleLoaded()) return;
      clearInterval(timer);
      map.addSource('slow-nav', { type: 'geojson', data: { type: 'Point', coordinates: [121, 24] } });
      map.addLayer({ id: 'slow-nav', type: 'symbol', source: 'slow-nav', layout: { 'text-field': 'x', 'text-font': ['Noto Sans Italic'] } });
    }, 50);
  }, SLOW_NAV_MS / 2);
  const origin = new URL(BASE).origin;
  let documents = 0;
  await context.route(url => url.origin === origin && (url.pathname === '/' || url.pathname.endsWith('.html')), async route => {
    if (route.request().isNavigationRequest() && ++documents > 1) await sleep(SLOW_NAV_MS);
    await route.continue().catch(() => {});
  });
}
async function setLanguage(page, lang) {
  await page.evaluate(value => window.__i18n.setLanguage(value), lang);
  await page.waitForFunction(value => document.documentElement.lang === value, lang);
}
async function bodyText(page, selector) {
  return (await page.locator(selector).innerText()).replace(/\s+/g, ' ').trim();
}
async function visibleEnglishCjk(page, rootSelector = 'body') {
  return page.evaluate(rootSelector => {
    const root = document.querySelector(rootSelector);
    if (!root) return [`找不到 ${rootSelector}`];
    const excluded = '.site-foot, #msAbout, .sys-chip, .addr, .feat, [data-lang], [data-source-lang], script, style, noscript, [hidden]';
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const found = [];
    let node;
    while ((node = walker.nextNode())) {
      const text = (node.nodeValue || '').replace(/\s+/g, ' ').trim();
      const parent = node.parentElement;
      if (!text || !/[\u3400-\u9fff]/.test(text) || !parent || parent.closest(excluded)) continue;
      const style = getComputedStyle(parent), rect = parent.getBoundingClientRect();
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) <= .05 || rect.width < 2 || rect.height < 2) continue;
      if (rect.bottom <= 0 || rect.right <= 0 || rect.top >= innerHeight || rect.left >= innerWidth) continue;
      found.push(text);
    }
    for (const el of root.querySelectorAll('[title], [aria-label], [placeholder]')) {
      if (el.closest(excluded)) continue;
      const style = getComputedStyle(el), rect = el.getBoundingClientRect();
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) <= .05 || rect.width < 2 || rect.height < 2) continue;
      for (const attr of ['title', 'aria-label', 'placeholder']) {
        const value = el.getAttribute(attr) || '';
        if (/[\u3400-\u9fff]/.test(value)) found.push(`@${attr}: ${value}`);
      }
    }
    return [...new Set(found)];
  }, rootSelector);
}

async function desktopCore(browser, engine) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'zh-TW' });
  const { page, pageErrors } = await preparePage(context);
  try {
    await setLanguage(page, 'en');
    const core = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      title: document.title,
      tabs: [...document.querySelectorAll('#systems button')].map(button => button.textContent.trim()),
      topTabs: [...document.querySelectorAll('#topTabs button')].map(button => button.textContent.trim()),
      lead: document.getElementById('lead').textContent.trim(),
      station: stationName('臺北', 'tra_sched'),
      officialDestinationA: stationName('動物園站', 'mrt'),
      officialDestinationB: stationName('南港展覽館站', 'mrt'),
      route: routeName('高鐵', 'thsr_sched'),
      type: trainTypeName('自強'),
      count: document.getElementById('count').textContent.trim(),
      alertChipAria: document.getElementById('alertChip').getAttribute('aria-label'),
      alertChipTitle: document.getElementById('alertChip').getAttribute('title'),
      shareView: document.querySelector('#moreSheet [data-proxy="shareBtn"] span')?.textContent.trim(),
      metadata: GROUPS.map(group => t(group.plate?.lead || '')).filter(Boolean),
      official: METRO_OFFICIAL.map(item => t(item.label)),
    }));
    assert(core.lang === 'en' && core.title === 'Rail Island | Taiwan Live Train Map & Timetables: TRA, HSR, Taipei MRT, Airport MRT', `英文基本狀態錯誤：${JSON.stringify(core)}`);
    assert(core.tabs.join('|') === 'All|TRA|HSR|Metro', `英文分頁錯誤：${core.tabs.join('|')}`);
    assert(core.topTabs.join('|') === 'All|TRA|HSR|Metro', `英文頂部分頁錯誤：${core.topTabs.join('|')}`);
    assert(core.lead.includes('railways across Taiwan') && core.station === 'Taipei', `英文首屏或站名錯誤：${JSON.stringify(core)}`);
    assert(core.officialDestinationA === 'Taipei Zoo' && core.officialDestinationB === 'Taipei Nangang Exhibition Center', `英文官方終點站「站」字尾 fallback 錯誤：${JSON.stringify(core)}`);
    assert(core.route.includes('High Speed Rail') && core.type.includes('Tze-Chiang'), `英文路線／車種錯誤：${JSON.stringify(core)}`);
    assert(/trains? running/.test(core.count) && core.metadata.every(text => !/[\u3400-\u9fff]/.test(text)) && core.official.every(text => !/[\u3400-\u9fff]/.test(text)), `英文動態列車數／系統導言／官方連結錯誤：${JSON.stringify(core)}`);
    assert(core.alertChipAria === 'Service status alerts; tap for details' && core.alertChipTitle === 'Service alert' && core.shareView === 'Share view', `英文營運公告控制項／分享畫面未翻譯：${JSON.stringify(core)}`);
    const cjkCore = await visibleEnglishCjk(page);
    assert(cjkCore.length === 0, `英文可見核心仍有中文：${cjkCore.join(' ｜ ')}`);
    record(engine, '英文首屏、分頁、站名、路線與車種');

    await page.evaluate(() => openFontPanel());
    const fontEn = await bodyText(page, '#fontPanel');
    const fontEnCjk = await visibleEnglishCjk(page, '#fontPanel');
    assert(fontEn.includes('Display and text size') && fontEn.includes('Standard') && fontEn.includes('Large') && fontEn.includes('Extra large') && fontEn.includes('Follow system text size'), `英文字級設定未完整翻譯：${fontEn}`);
    assert(fontEnCjk.length === 0, `英文字級設定仍有中文：${fontEnCjk.join(' ｜ ')}`);
    await page.evaluate(() => closeFontPanel());
    record(engine, '英文字級目前值與詳細面板');

    await page.locator('#trainSearch').fill('Taipei');
    await page.locator('#trainSearch').dispatchEvent('input');
    await page.waitForFunction(() => !document.getElementById('searchDrop').hidden && document.getElementById('searchDrop').textContent.includes('Taipei'));
    const searchText = await bodyText(page, '#searchDrop');
    assert(searchText.includes('Taipei') && searchText.includes('臺北'), `英文站名搜尋未保留雙語辨識：${searchText}`);
    await page.evaluate(() => closeSearchDrop());
    record(engine, '外語站名搜尋');

    const opened = await page.evaluate(() => {
      const station = state.schedStations.find(item => item.sys === 'tra_sched' && /[臺台]北/.test(item.name));
      if (!station) return false;
      openBoard(station);
      return true;
    });
    assert(opened, '找不到臺北測試站');
    await page.waitForFunction(() => !document.getElementById('board').hidden);
    const boardEn = await bodyText(page, '#board');
    assert(boardEn.includes('Taipei') && boardEn.includes('Arrivals in the next 3 hours'), `英文來車看板未即時翻譯：${boardEn.slice(0, 500)}`);
    assert(boardEn.includes('Taiwan High Speed Rail') && boardEn.includes('Bannan Line') && boardEn.includes('Airport MRT Line'), `英文轉乘路線未翻譯：${boardEn.slice(0, 500)}`);
    assert(!/undefined|\bi18n\./i.test(boardEn), `英文來車看板洩漏內部值：${boardEn}`);
    const attributionEn = await bodyText(page, '.leaflet-control-attribution, .maplibregl-ctrl-attrib'); // 署名控件依引擎不同(M4-A 起預設 MapLibre)
    assert(attributionEn.includes('Taiwan outline: Ministry of the Interior') && !/[臺台]灣輪廓/.test(attributionEn), `英文地圖署名在圖層重繪後退回中文：${attributionEn}`);
    record(engine, '英文車站來車看板、轉乘路線與地圖署名');

    const metroBoards = await page.evaluate(() => {
      const lines = state.decoLines.length ? state.decoLines : state.lines;
      const candidate = lines.find(line => line.stations?.length > 1 && line._sysLabel);
      if (!candidate) return null;
      const li = lines.indexOf(candidate), station = { ...candidate.stations[0], sys: state.decoLines.length ? 'deco' : 'freq' };
      const destName = candidate.stations[candidate.stations.length - 1].name;
      const legacy = { kind: 'legacy', ln: candidate, li, ci: 0, t: state.simSec + 120, dtm: 120, destName };
      const coreView = { groups: [{ kind: 'legacy', ln: candidate, li, destName, rows: [legacy] }], stationLines: [{ ln: candidate, li, si: 0 }], linked: 0 };
      renderMetroCoreFreqBoard(document.getElementById('board'), station, lines, state.decoLines.length > 0, coreView);
      const core = document.getElementById('board').textContent.replace(/\s+/g, ' ').trim();
      const coreTitle = document.querySelector('#board .row')?.title || '';
      const trtcView = { groups: [{ kind: 'legacy', ln: candidate, li, destName, rows: [legacy] }], nowMs: Date.now() };
      renderTrtcOfficialFreqBoard(document.getElementById('board'), station, lines, state.decoLines.length > 0, trtcView);
      const official = document.getElementById('board').textContent.replace(/\s+/g, ' ').trim();
      const officialTitle = document.querySelector('#board .row')?.title || '';
      return { core, coreTitle, official, officialTitle };
    });
    assert(metroBoards && /Platform arrivals|Tap a linked service/.test(metroBoards.core), `英文 Metro Core 看板未翻譯：${JSON.stringify(metroBoards)}`);
    assert(/Taipei Metro services use the official live countdown/.test(metroBoards.official), `英文北捷官方倒數看板未翻譯：${JSON.stringify(metroBoards)}`);
    assert(/Follow service to/.test(metroBoards.coreTitle) && /Follow service to/.test(metroBoards.officialTitle), `英文捷運看板 title 未翻譯：${JSON.stringify(metroBoards)}`);
    const cjkMetroBoard = await visibleEnglishCjk(page, '#board');
    assert(cjkMetroBoard.length === 0, `英文捷運即時看板仍有中文：${cjkMetroBoard.join(' ｜ ')}`);
    record(engine, '英文捷運即時倒數、方向、路線與操作標籤');

    const tapPickerEn = await page.evaluate(() => {
      const line = (state.decoLines || state.lines || []).find(item => item._sys === 'mrt' && /淡水信義/.test(item.name || ''));
      if (!line || !line.pts?.length) return null;
      const stationIndex = line.stations.findIndex(item => item.name === '士林');
      const destinationIndex = line.stations.findIndex(item => item.name === '淡水');
      if (stationIndex < 0 || destinationIndex < 0) return null;
      const p = line.pts[stationIndex], st = line.stations[stationIndex];
      const previous = {
        mode: state.mode, lines: state.lines, visible: state.visible, hits: state._freqHits,
        roster: state.trtcOfficialRoster, follow: state.freqFollow,
      };
      try {
        state.mode = 'freq'; state.lines = [line]; state.visible = new Set([line.id]); state.freqFollow = null;
        state.trtcOfficialRoster = { vehicles: [{ vehicleId: 'i18n-picker', officialNo: '107', dest: destinationIndex }] };
        state._freqHits = [{ x: p.x, y: p.y, ln: line, vehicleId: 'i18n-picker', officialNo: '107', halfW: 24, halfH: 10 }];
        window.__M.fire('click', { containerPoint: { x: p.x, y: p.y }, latlng: { lat: st.lat, lng: st.lon } }); // M4-B:改走適配層 fire,事件形狀就是 handleMapClick 讀的那兩個欄位
        return document.getElementById('tapPick').textContent.replace(/\s+/g, ' ').trim();
      } finally {
        state.mode = previous.mode; state.lines = previous.lines; state.visible = previous.visible;
        state._freqHits = previous.hits; state.trtcOfficialRoster = previous.roster; state.freqFollow = previous.follow;
        const picker = document.getElementById('tapPick'); picker.hidden = true; picker.innerHTML = '';
      }
    });
    assert(tapPickerEn && tapPickerEn.includes('Follow train') && tapPickerEn.includes('Taipei Metro') && tapPickerEn.includes('Tamsui') && tapPickerEn.includes('Shilin') && tapPickerEn.includes('Station board'), `英文地圖點選列車／車站卡未翻譯：${tapPickerEn}`);
    assert(!/[\u3400-\u9fff]/.test(tapPickerEn), `英文地圖點選卡仍有中文：${tapPickerEn}`);
    record(engine, '英文地圖點選列車、方向、終點與車站看板');

    const metroWaitEn = await page.evaluate(() => {
      const previousPlugin = window.Capacitor;
      window.Capacitor = { Plugins: { RailMetroWait: { start: () => Promise.resolve({ ok: true }), stop: () => Promise.resolve({ ok: true }) } } };
      const st = { name: '動物園', sys: 'freq' };
      const bundle = { rows: [
        { dest: '南港展覽館', eta: Math.floor(Date.now() / 1000) + 120 },
        { dest: '淡水', eta: Math.floor(Date.now() / 1000) + 240 },
      ], dataAt: Math.floor(Date.now() / 1000) };
      state.metroWait = null;
      const start = (() => { const host = document.createElement('div'); host.innerHTML = metroWaitBoardHtml(st, 'trtc'); return host.textContent.trim(); })();
      state.metroWait = { sys: 'trtc', station: st.name };
      const end = (() => { const host = document.createElement('div'); host.innerHTML = metroWaitBoardHtml(st, 'trtc'); return host.textContent.trim(); })();
      state.metroWait = null;
      metroWaitOpenPicker('trtc', st, [], false, bundle, null);
      const picker = document.getElementById('metroWaitPicker').textContent.replace(/\s+/g, ' ').trim();
      metroWaitClosePicker(false);
      window.Capacitor = previousPlugin;
      return { start, end, picker };
    });
    const metroWaitEnText = Object.values(metroWaitEn).join(' ');
    assert(metroWaitEn.start === 'Track this station' && metroWaitEn.end === 'End tracking' && metroWaitEn.picker.includes('Track for') && metroWaitEn.picker.includes('Choose a direction') && metroWaitEn.picker.includes('Nangang Exhibition Center'), `英文追蹤這站／等車選單未翻譯：${JSON.stringify(metroWaitEn)}`);
    assert(!/[\u3400-\u9fff]/.test(metroWaitEnText), `英文追蹤這站仍有中文：${metroWaitEnText}`);
    record(engine, '英文追蹤這站、結束追蹤與等車方向／時長選單');

    const followed = await page.evaluate(() => {
      const train = state.trains.find(item => !item.loop && item.sys === 'tra_sched') || state.trains.find(item => !item.loop);
      if (!train) return false;
      setFollow(train, false, true);
      return true;
    });
    assert(followed, '找不到可跟隨列車');
    await page.waitForFunction(() => !document.getElementById('followPanel').hidden);
    const followEn = await bodyText(page, '#followPanel');
    assert(/Next station|On time|Running|Terminus|arrives|Departs/i.test(followEn), `英文跟隨卡缺核心動態文字：${followEn}`);
    assert(!/undefined|\bi18n\./i.test(followEn), `英文跟隨卡洩漏內部值：${followEn}`);
    record(engine, '英文列車跟隨卡');

    // 下兩組要驗指定的上游故障／災害 fixture；當日靜態颱風公告會排在它們前面。
    // 僅隔離這兩組的靜態來源，保留原本翻譯斷言；手機及颱風專用驗收仍載入真實公告。
    const weatherFixtureUrl = '**/data/rail_weather_notice.json*';
    const hideWeatherFixture = route => route.fulfill({ status: 404, body: 'synthetic alert fixture' });
    await context.route(weatherFixtureUrl, hideWeatherFixture);
    const savedWeatherNotice = await page.evaluate(async () => {
      if (_railWeatherNoticePolling) await _railWeatherNoticePolling;
      const notice = state.railWeatherNotice;
      state.railWeatherNotice = null;
      return notice;
    });
    await page.evaluate(() => {
      state.alert = { list: [{ sysLabel: '台鐵', title: '營運通阻公告', desc: '網路連線失敗，請稍後再試', lines: ['高鐵'] }] };
      state.hazardWatch = null;
      renderAlertBanner();
    });
    const alertEn = await bodyText(page, '#alertBanner');
    assert(/service|disruption|operating/i.test(alertEn), `英文營運異常橫幅未翻譯：${alertEn}`);
    await page.locator('#alertBanner').click();
    const alertDetailEn = await bodyText(page, '#alertDetail');
    assert(/Network .*failed/i.test(alertDetailEn), `英文異常詳情未翻譯：${alertDetailEn}`);
    record(engine, '英文營運異常與資料降級文字');

    await page.evaluate(() => {
      state.alert = { list: [] }; state.metroAlert = { list: [] };
      state.hazardWatch = { stale: true, list: [
        { id: 'rain', type: '降雨', updated: '1', expiresAt: new Date(Date.now() + 60_000).toISOString() },
        { id: 'wind', type: '強風', updated: '1', expiresAt: new Date(Date.now() + 60_000).toISOString() },
      ] };
      renderAlertBanner(); renderAlertDetail(); document.getElementById('alertDetail').hidden = false;
    });
    const hazardEn = `${await bodyText(page, '#alertBanner')} ${await bodyText(page, '#alertDetail')}`;
    assert(hazardEn.includes('Rainfall') && hazardEn.includes('Strong wind') && hazardEn.includes('enhanced monitoring') && hazardEn.includes('do not mean that train service has been suspended') && hazardEn.includes('temporarily unavailable'), `英文災害監看內容未翻譯：${hazardEn}`);
    assert(hazardEn.includes('more frequently. The warning feed is temporarily unavailable, so the latest successful data is being used until it expires. Follow'), `英文災害監看句子銜接錯誤：${hazardEn}`);
    assert(!/[\u3400-\u9fff]/.test(hazardEn), `英文災害監看仍有中文：${hazardEn}`);
    await page.evaluate(() => { state.hazardWatch = null; document.getElementById('alertDetail').hidden = true; renderAlertBanner(); });
    record(engine, '英文災害類型、監看說明與 stale 降級');
    await context.unroute(weatherFixtureUrl, hideWeatherFixture);
    await page.evaluate(notice => { state.railWeatherNotice = notice; renderAlertBanner(); }, savedWeatherNotice);

    await page.evaluate(() => {
      state.plus = { active: false, loading: false, error: '', pkgMonthly: null, pkgAnnual: null, mgmtUrl: '', adapter: null };
      document.getElementById('plusModal').hidden = false;
      plusRender();
    });
    const plusEn = await bodyText(page, '#plusModal');
    assert(/renew automatically/i.test(plusEn) && /remain free/i.test(plusEn), `英文通行證決策文字不完整：${plusEn.slice(0, 800)}`);
    assert(plusEn.includes('Privacy Policy') && plusEn.includes('Terms of Use'), `英文 Plus 法務連結未翻譯：${plusEn}`);
    record(engine, '英文 Plus、續訂、免費層與法務入口');

    const dynamicEn = await page.evaluate(() => {
      document.getElementById('plusModal').hidden = true;

      const takeout = document.getElementById('takeoutModal');
      takeout.hidden = false;
      i18nTranslateTree(takeout);
      state.takeoutResult = {
        files: ['saved.csv'], outside: [], incomplete: [], includeUnshown: false,
        resolved: [{ selected: true, title: 'My station', list: 'Weekend list', coord: { lat: 25.0478, lon: 121.517 }, url: '' }],
      };
      takeoutRenderPreview();
      const takeoutText = takeout.textContent.replace(/\s+/g, ' ').trim();
      takeout.hidden = true;

      const account = document.getElementById('accountModal');
      account.hidden = false;
      state.account = { ready: true, user: null, error: '' };
      accountRender();
      i18nTranslateTree(account);
      const accountText = account.textContent.replace(/\s+/g, ' ').trim();
      account.hidden = true;

      const fav = document.getElementById('favPanel');
      fav.hidden = false;
      renderFavPanel();
      const favText = fav.textContent.replace(/\s+/g, ' ').trim();
      const favStored = favTrainLabel({ train: '1', sys: 'tra_sched', label: '平原號　臺北→枋寮' });
      fav.hidden = true;

      const stationCode = Object.keys(state.stnIdToName || {}).find(code => /[臺台]北/.test(state.stnIdToName[code])) || '1000';
      const today = document.getElementById('todayPanel');
      today.hidden = false;
      state.todayBoard = [{ no: '9998', delayMax: 12, delay: 5, sta: stationCode, status: 1, at: '2026-08-28T11:00:00' }];
      state._todayTried = true; state._todayFetching = false;
      renderTodayPanel();
      const todayText = today.textContent.replace(/\s+/g, ' ').trim();
      today.hidden = true;

      const day = todayStr('Asia/Taipei');
      _events = [{ id: 'verify-source', title: '官方中文活動', start: day, end: day,
        anchor: { kind: 'station', sys: 'tra_sched', name: '臺北' }, source: 'official' }];
      const eventHost = document.createElement('div');
      eventHost.innerHTML = eventSecHtml();
      const eventText = eventHost.textContent.replace(/\s+/g, ' ').trim();
      const eventMarked = !!eventHost.querySelector('[data-source-lang="zh-TW"]');
      return { takeoutText, accountText, favText, favStored, todayText, eventText, eventMarked };
    });
    assert(dynamicEn.takeoutText.includes('Import Google saved lists') && dynamicEn.takeoutText.includes('My station'), `英文 Takeout 匯入流程未翻譯：${dynamicEn.takeoutText}`);
    assert(dynamicEn.accountText.includes('is required to sync') && dynamicEn.accountText.includes('first sign-in') && dynamicEn.accountText.includes('Sign in with Google'), `英文帳號入口未翻譯：${dynamicEn.accountText}`);
    assert(dynamicEn.favText.includes('My favourites') && dynamicEn.favStored.includes('Plains Explorer') && dynamicEn.favStored.includes('Taipei'), `英文最愛動態內容未翻譯：${JSON.stringify(dynamicEn)}`);
    assert(dynamicEn.todayText.includes('TRA today') && dynamicEn.todayText.includes('5 min late') && dynamicEn.todayText.includes('Taipei'), `英文今日台鐵動態未翻譯：${dynamicEn.todayText}`);
    assert(dynamicEn.eventMarked && dynamicEn.eventText.includes('Recent events (Chinese source text)') && dynamicEn.eventText.includes('Chinese source text'), `中文原文活動未清楚標示：${dynamicEn.eventText}`);
    record(engine, '英文最愛、今日台鐵、Takeout、帳號與中文原文活動標示');

    await page.waitForFunction(() => state.special?.namedTrains?.length && state.special?.rollingStock?.length);
    const contentEn = await page.evaluate(() => {
      const asText = html => { const node = document.createElement('div'); node.innerHTML = html; return node.textContent.replace(/\s+/g, ' ').trim(); };
      const shanlan = state.special.namedTrains.find(item => item.id === 'shanlan');
      renderNamedIntro(shanlan);
      const stock = state.special.rollingStock.find(item => state.trains.some(train => item.carNames.includes(train.carName)));
      const stockTrain = stock && state.trains.find(train => stock.carNames.includes(train.carName));
      if (stockTrain) renderTrainCard(stockTrain);
      document.getElementById('plusModal').hidden = true;
      openHelp();
      document.querySelectorAll('.site-foot details').forEach(detail => { detail.open = true; });
      const footerCjk = [];
      const footerWalker = document.createTreeWalker(document.querySelector('.site-foot'), NodeFilter.SHOW_TEXT);
      let footerNode;
      while ((footerNode = footerWalker.nextNode())) {
        const value = footerNode.nodeValue.replace(/\s+/g, ' ').trim(), parent = footerNode.parentElement;
        const prose = parent?.closest('#podcastDataCredit') ? value.replace(/歡迎來到軌世界|胡皓宸/g, '') : value;
        if (!prose || !/[\u3400-\u9fff]/.test(prose) || !parent) continue;
        const style = getComputedStyle(parent), rect = parent.getBoundingClientRect();
        if (style.display !== 'none' && style.visibility !== 'hidden' && rect.width && rect.height) footerCjk.push(value);
      }
      const achievementHost = document.createElement('div');
      achievementHost.id = 'verifyAchv'; achievementHost.style.cssText = 'position:fixed;left:20px;top:20px;z-index:99999;background:white;padding:8px';
      achievementHost.innerHTML = buildAchv([], 'chip'); document.body.appendChild(achievementHost);
      return {
        station: asText(stationIntroText('十分')),
        named: document.getElementById('searchDrop').textContent.replace(/\s+/g, ' ').trim(),
        train: stockTrain ? document.getElementById('tcIntro').textContent.replace(/\s+/g, ' ').trim() : '',
        stamps: asText(buildStamps([])),
        achievements: asText(buildAchv([], 'chip')),
        // 成就的滑鼠提示是說明卡(achHelpHtml 的 .hp-cond),不是原生 title——title 已拿掉,
        // 留著會跟說明卡同時冒出兩層提示(verify_achv_help A3/B1b)。
        achievementHover: ACHIEVEMENTS.map(a => { const node = document.createElement('div'); node.innerHTML = achHelpHtml(a.id); return node.querySelector('.hp-cond')?.textContent || ''; }),
        achievementLabels: [...achievementHost.querySelectorAll('.achv-chip')].map(item => item.getAttribute('aria-label')),
        help: document.getElementById('helpBody').textContent.replace(/\s+/g, ' ').trim(),
        footer: document.querySelector('.site-foot').textContent.replace(/\s+/g, ' ').trim(),
        recent: document.querySelector('.foot-recent').textContent.replace(/\s+/g, ' ').trim(),
        recentHead: document.querySelector('.foot-recent li.grp')?.textContent.trim() || '',
        recentItems: document.querySelectorAll('.foot-recent li[data-cl-of]').length,
        history: document.querySelector('.foot-more').textContent.replace(/\s+/g, ' ').trim(),
        footerCjk: [...new Set(footerCjk)],
      };
    });
    assert(contentEn.station.includes('Station highlight') && contentEn.station.includes('sky-lantern'), `英文特色車站未翻譯：${contentEn.station}`);
    assert(contentEn.named.includes('Shanlan') && contentEn.named.includes('East Rift Valley'), `英文觀光列車圖鑑未翻譯：${contentEn.named}`);
    assert(contentEn.train && !/undefined|i18n\./i.test(contentEn.train), `英文特色車種卡未正確渲染：${contentEn.train}`);
    assert(/Breezy\s*Blue/.test(contentEn.stamps) && /Pingxi\s*Line/.test(contentEn.stamps) && contentEn.stamps.includes('EMU3000'), `英文護照圖鑑未翻譯：${contentEn.stamps}`);
    await page.locator('#verifyAchv .achv-chip').first().hover();
    assert(contentEn.achievements.includes('First journey') && contentEn.achievementHover.includes('Complete your first full journey') && contentEn.achievementLabels.some(label => label.includes('First journey') && label.includes('Complete your first full journey')), `英文成就 hover／輔助說明未翻譯：${JSON.stringify(contentEn.achievementHover.slice(0, 3))}`);
    await page.evaluate(() => document.getElementById('verifyAchv')?.remove());
    assert(contentEn.help.includes('Search stations, train numbers and train names') && contentEn.help.includes('Journey Passport and completion stamps') && contentEn.help.includes('Background music'), `英文使用說明未完整翻譯：${contentEn.help.slice(0, 1000)}`);
    assert(contentEn.footer.includes('Data sources and licences') && contentEn.footer.includes('independent hobby project'), `英文資料來源介紹未翻譯：${contentEn.footer.slice(-1200)}`);
    assert(contentEn.footerCjk.length === 0, `英文頁尾展開後仍有中文：${contentEn.footerCjk.join(' ｜ ')}`);
    // 第一層「最近更新」是滾動檢視(最多 8 條,新的一進榜舊的就被合法擠出去),不可綁某一條的字面:原本綁 8/28
    // 多語上線那條 'English and Japanese now cover',它 9 月初被擠出第一層後這條就恆紅(被上一條頁尾中文遮住沒人看到)。
    // 改驗「標題已譯＋至少一條」;每條有沒有譯文交給上面的 footerCjk——它掃整個展開後的 .site-foot,含第一層。
    assert(contentEn.recentHead === 'Recent updates' && contentEn.recentItems >= 1 && contentEn.history.includes('Earlier updates by topic') && contentEn.history.includes('Map and live data'), `英文公開更新紀錄未精簡翻譯：${JSON.stringify({ head: contentEn.recentHead, items: contentEn.recentItems })} ${contentEn.recent} ｜ ${contentEn.history}`);
    record(engine, '英文品牌、說明、特色站車、圖鑑、護照、成就與精簡更新紀錄');

    // 選單保持開啟時切換語言，驗證不是只在下次開啟／重整才更新。
    await page.evaluate(() => {
      window.__verifyMetroWaitCapacitor = window.Capacitor;
      window.__verifyNativeLanguageCalls = [];
      window.Capacitor = { Plugins: {
        RailMetroWait: {},
        RailLanguage: { setLanguage: payload => { window.__verifyNativeLanguageCalls.push(payload.language); return Promise.resolve(); } },
      } };
      metroWaitOpenPicker('trtc', { name: '動物園', sys: 'freq' }, [], false, { rows: [
        { dest: '南港展覽館', eta: Math.floor(Date.now() / 1000) + 120 },
        { dest: '淡水', eta: Math.floor(Date.now() / 1000) + 240 },
      ], dataAt: Math.floor(Date.now() / 1000) }, null);
    });
    await setLanguage(page, 'ja');
    const immediate = await page.evaluate(() => ({
      title: document.title,
      tabs: [...document.querySelectorAll('#systems button')].map(button => button.textContent.trim()),
      station: stationName('臺北', 'tra_sched'),
      board: document.getElementById('board').textContent,
      plus: document.getElementById('plusModal').textContent,
      help: document.getElementById('helpBody').textContent.replace(/\s+/g, ' ').trim(),
      named: document.getElementById('searchDrop').textContent.replace(/\s+/g, ' ').trim(),
      achievements: (() => { const node = document.createElement('div'); node.innerHTML = buildAchv([], 'chip'); return node.textContent.replace(/\s+/g, ' ').trim(); })(),
      achievementHover: ACHIEVEMENTS.map(a => { const node = document.createElement('div'); node.innerHTML = achHelpHtml(a.id); return node.querySelector('.hp-cond')?.textContent || ''; }),
      officialDestination: stationName('動物園站', 'mrt'),
      history: document.querySelector('.foot-more').textContent.replace(/\s+/g, ' ').trim(),
      metroWait: document.getElementById('metroWaitPicker').textContent.replace(/\s+/g, ' ').trim(),
      alertChipAria: document.getElementById('alertChip').getAttribute('aria-label'),
      alertChipTitle: document.getElementById('alertChip').getAttribute('title'),
      shareView: document.querySelector('#moreSheet [data-proxy="shareBtn"] span')?.textContent.trim(),
      nativeLanguage: window.__verifyNativeLanguageCalls.at(-1),
      reviewedCopy: [
        t('放空模式'), t('◌ 放空模式'), t('離開放空'),
        t('{train}次', { train: '431' }), t('跟隨 {train} 次', { train: '431' }),
        t('我上車了'), t('我下車了 · 訂到 {station}', { station: stationName('臺北', 'tra_sched') }),
      ],
    }));
    assert(immediate.title === '軌島｜台湾鉄道ライブ地図と時刻表：台鉄・台湾新幹線・台北MRT・桃園空港MRT' && immediate.tabs.join('|') === '全|台鉄|高鉄|メトロ', `日文即時切換失敗：${JSON.stringify(immediate)}`);
    assert(immediate.station === '台北', `日文官方站名未套用：${immediate.station}`);
    assert(immediate.help.includes('駅・列車番号・列車名を検索') && immediate.help.includes('旅程パスポートと完乗スタンプ'), '已開啟使用說明沒有跟著即時切成日文');
    assert(immediate.named.includes('山嵐号') && immediate.named.includes('花東縦谷'), '已開啟觀光列車介紹沒有跟著即時切成日文');
    assert(immediate.achievements.includes('初乗り記念') && immediate.history.includes('これまでの更新'), '日文成就或精簡更新歷史未翻譯');
    assert(immediate.achievementHover.includes('最初の完乗を達成') && immediate.officialDestination === '動物園', `日文成就 hover 或官方終點站 fallback 未翻譯：${JSON.stringify(immediate)}`);
    assert(immediate.metroWait.includes('追跡時間') && immediate.metroWait.includes('方向を選択') && immediate.metroWait.includes('南港展覧館') && !immediate.metroWait.includes('追蹤'), `日文等車選單未即時翻譯：${immediate.metroWait}`);
    assert(immediate.alertChipAria === '運行情報。タップして詳細を表示' && immediate.alertChipTitle === '運行情報' && immediate.shareView === '画面を共有', `日文營運公告控制項／分享畫面未翻譯：${JSON.stringify(immediate)}`);
    assert(immediate.reviewedCopy.join('|') === '鑑賞モード|◌ 鑑賞モード|鑑賞モードを終了|431列車|431列車を追跡|乗車する|下車する・行先：台北', `日文複核用語未統一：${JSON.stringify(immediate.reviewedCopy)}`);
    assert(immediate.nativeLanguage === 'ja', `網頁語言沒有同步到 iPhone 小工具／即時動態：${immediate.nativeLanguage}`);
    await page.evaluate(() => openFontPanel());
    const fontJa = await bodyText(page, '#fontPanel');
    assert(fontJa.includes('表示と文字サイズ') && fontJa.includes('システム文字サイズに合わせる') && fontJa.includes('プレビュー'), `日文字級設定未完整翻譯：${fontJa}`);
    await page.evaluate(() => closeFontPanel());
    await page.evaluate(() => {
      metroWaitClosePicker(false);
      window.Capacitor = window.__verifyMetroWaitCapacitor;
      delete window.__verifyMetroWaitCapacitor;
      delete window.__verifyNativeLanguageCalls;
    });
    record(engine, '日文即時切換（已開啟動態面板同步）');

    await page.evaluate(() => onLocateFail({ code: 3, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }));
    const toastJa = await bodyText(page, '#toasts');
    assert(toastJa.includes('位置情報') && toastJa.includes('ピン'), `日文定位錯誤／落釘降級提示未翻譯：${toastJa}`);
    record(engine, '日文定位權限／錯誤與落釘降級提示');

    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__i18n?.catalogReady && typeof state !== 'undefined' && state.ready, null, { timeout: 90_000 });
    assert(await page.getAttribute('html', 'lang') === 'ja', '手動選擇日文後，無 lang query 重整未保存');
    record(engine, 'localStorage 手動語言優先與重整保存');
    assert(pageErrors.length === 0, `pageerror：${pageErrors.join(' | ')}`);
  } finally {
    await context.close();
  }
}

// 2026-09-29(v0929b):網頁版首次開啟不再依 navigator.languages 自動切語言——Googlebot 是 en-US,
// 原本會把中文首頁算繪成英文頁。新行為:?lang → 已存偏好 → zh-TW;en／ja／ko 瀏覽器只給一條小提示(#langHint)。
// 原生 App(Capacitor.isNativePlatform())維持依 navigator.languages 自動切換,由 nativeDetection 對照。
async function navigatorDetection(browser, engine) {
  for (const [locale, lang, hintRe, buttonText] of [['en-US', 'en', /View Rail Island in English\?/, 'English'], ['ja-JP', 'ja', /日本語で表示しますか/, '日本語'], ['ko-KR', 'ko', /한국어로 볼까요/, '한국어']]) {
    // (一)首次開啟:中文＋提示;點切換→該語言,且重新整理(沒有 ?lang)後仍是該語言,提示不再出現
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, locale });
    const { page, pageErrors } = await preparePage(context);
    try {
      assert(await page.getAttribute('html', 'lang') === 'zh-TW', `${locale} 網頁版首次開啟不是繁中：${await page.getAttribute('html', 'lang')}`);
      assert(/軌島｜台鐵/.test(await page.title()), `${locale} 首次開啟 title 不是中文版：${await page.title()}`);
      const hint = page.locator('#langHint');
      await hint.waitFor({ state: 'visible', timeout: 15_000 });
      assert(hintRe.test(await hint.innerText()), `${locale} 提示文字不對：${await hint.innerText()}`);
      assert(await page.getAttribute('#langHint', 'lang') === lang, `${locale} 提示沒標 lang`);
      await page.locator('#langHintGo').click();
      await page.waitForFunction(value => document.documentElement.lang === value, lang);
      assert(await hint.isHidden(), `${locale} 按切換後提示沒收起來`);
      assert(await page.evaluate(() => localStorage.getItem('trainmap-language')) === lang, `${locale} 沒存語言偏好`);
      await leaveApp(page);
      await page.goto(BASE, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__i18n?.catalogReady && typeof state !== 'undefined' && state.ready, null, { timeout: 90_000 });
      assert(await page.getAttribute('html', 'lang') === lang, `${locale} 切換後重新整理沒有保持 ${lang}`);
      await page.waitForTimeout(2500);
      assert(await hint.isHidden(), `${locale} 已有偏好後提示又出現`);
      assert(pageErrors.length === 0, `pageerror：${pageErrors.join(' | ')}`);
      record(engine, `網頁版 ${locale} 首次繁中＋提示，點「${buttonText}」切換並持久`);
    } finally { await context.close(); }
    // (二)點 ×:不再出現(重新整理後仍是繁中、沒有提示)
    const context2 = await browser.newContext({ viewport: { width: 1024, height: 768 }, locale });
    const second = await preparePage(context2);
    try {
      const hint = second.page.locator('#langHint');
      await hint.waitFor({ state: 'visible', timeout: 15_000 });
      await second.page.locator('#langHintClose').click();
      assert(await hint.isHidden(), `${locale} 按 × 後提示沒收起來`);
      await leaveApp(second.page);
      await second.page.goto(BASE, { waitUntil: 'domcontentloaded' });
      await second.page.waitForFunction(() => window.__i18n?.catalogReady && typeof state !== 'undefined' && state.ready, null, { timeout: 90_000 });
      await second.page.waitForTimeout(2500);
      assert(await hint.isHidden(), `${locale} 按 × 後重新整理提示又出現`);
      assert(await second.page.getAttribute('html', 'lang') === 'zh-TW', `${locale} 按 × 後重新整理不是繁中`);
      assert(second.pageErrors.length === 0, `pageerror：${second.pageErrors.join(' | ')}`);
      record(engine, `網頁版 ${locale} 點 × 後不再提示`);
    } finally { await context2.close(); }
  }
  // (三)?lang= 優先於一切:en-US 瀏覽器帶 ?lang=ja 直接是日文、不出提示
  const context3 = await browser.newContext({ viewport: { width: 1024, height: 768 }, locale: 'en-US' });
  const third = await preparePage(context3);
  try {
    await third.page.goto(new URL('?lang=ja', BASE).href, { waitUntil: 'domcontentloaded' });
    await third.page.waitForFunction(() => window.__i18n?.catalogReady && typeof state !== 'undefined' && state.ready, null, { timeout: 90_000 });
    assert(await third.page.getAttribute('html', 'lang') === 'ja', '?lang=ja 沒有優先');
    await third.page.waitForTimeout(2500);
    assert(await third.page.locator('#langHint').isHidden(), '?lang= 有值時不該出提示');
    record(engine, '?lang= 優先於瀏覽器語言，且不出提示');
  } finally { await context3.close(); }
}

// 原生分支對照:Capacitor.isNativePlatform() 為真時,首次開啟仍依 navigator.languages 自動切換(行為與改版前相同),且不出網頁版提示。
// 替身只有 isNativePlatform;index.html 其餘讀 window.Capacitor 的地方都用 ?. 或先 try 包住,拿到替身不會丟錯,
// 但原生模式會走 App 專屬分支(例如不載入部分網頁功能),所以這裡只等語言與 __i18n 就緒,不等列車出現。
async function nativeDetection(browser, engine) {
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, locale: 'ja-JP' });
  await context.addInitScript(() => {
    localStorage.setItem('trainmap-howto-seen', '1');
    window.Capacitor = { isNativePlatform: () => true };
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForFunction(() => window.__i18n?.catalogReady, null, { timeout: 90_000 });
    assert(await page.getAttribute('html', 'lang') === 'ja', '原生分支首次開啟沒有依 navigator.language 選日文');
    await page.waitForTimeout(2500);
    assert(await page.locator('#langHint').isHidden(), '原生分支不該出網頁版語言提示');
    assert(pageErrors.length === 0, `原生替身 pageerror：${pageErrors.join(' | ')}`);
    record(engine, '原生分支(Capacitor 替身)仍依 navigator.language 自動切語言');
  } finally {
    await context.close();
  }
}

async function legalPages(browser, engine) {
  const mobile = engine === 'WebKit';
  const context = await browser.newContext({ viewport: mobile ? { width: 375, height: 812 } : { width: 1024, height: 900 }, locale: 'zh-TW', isMobile: mobile, hasTouch: mobile });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  try {
    await page.goto(new URL('privacy.html?lang=en', BASE).href, { waitUntil: 'domcontentloaded' });
    assert(await page.getAttribute('html', 'lang') === 'en', '英文隱私頁 lang 錯誤');
    const privacyEn = await bodyText(page, 'main');
    // 定位條款錨在承諾本身(「原始座標……不離開裝置」),不綁主詞那半句的措辭:9/3 加「整段旅程分享可附即時位置」
    // 時,隱私頁把「直接從系統定位取得的原始座標不會離開裝置」如實收窄成「一般藍點與附近車站使用的原始座標……」,
    // 譯文同輪跟上,這裡卻還比對舊句 ⇒ 兩引擎恆紅兩週。舊句的無條件承諾在分享位置上線後已不成立,不可改回去。
    const privacyEnCore = { location: /Raw coordinates [^.]*do not leave your device/.test(privacyEn), noSale: privacyEn.includes('does not sell personal data') };
    assert(privacyEnCore.location && privacyEnCore.noSale, `英文隱私頁缺少定位／資料用途核心條款：${JSON.stringify(privacyEnCore)}`);
    assert(privacyEn.includes('When you tap “Locate” in Trackside Countdown') && privacyEn.includes('Coordinates are not uploaded.') && privacyEn.includes('Trackside Countdown coordinates also stay on your device') && privacyEn.includes('iOS Trackside Lock Screen cards (a Pass feature)') && privacyEn.includes('whether each service runs the next day') && privacyEn.includes('train numbers and times can reveal your approximate location'), '英文隱私頁缺少軌道邊定位／鎖定畫面卡片條款');
    assert(!/[\u3400-\u9fff]/.test(privacyEn), `英文隱私頁仍有中文：${privacyEn.match(/[\u3400-\u9fff][^.!?]{0,80}/)?.[0] || ''}`);
    assert((await page.locator('a[href*="terms.html"]').first().getAttribute('href')).includes('lang=en'), '法務頁連結沒有保留語言');

    await page.goto(new URL('terms.html?lang=en', BASE).href, { waitUntil: 'domcontentloaded' });
    const termsEn = await bodyText(page, 'main');
    assert(termsEn.includes('auto-renewing') && termsEn.includes('Deleting a Rail Island account does not cancel'), '英文服務條款缺少自動續訂／刪帳不取消核心說明');
    assert(!/[\u3400-\u9fff]/.test(termsEn), `英文條款頁仍有中文：${termsEn.match(/[\u3400-\u9fff][^.!?]{0,80}/)?.[0] || ''}`);

    await page.goto(new URL('privacy.html?lang=ja', BASE).href, { waitUntil: 'domcontentloaded' });
    const privacyJa = await bodyText(page, 'main');
    const privacyJaCore = { lang: await page.getAttribute('html', 'lang'), location: /生の座標は端末外へ/.test(privacyJa), noSale: privacyJa.includes('個人データを販売せず') }; // 錨法同英文那條
    assert(privacyJaCore.lang === 'ja' && privacyJaCore.location && privacyJaCore.noSale, `日文隱私頁核心條款未翻譯：${JSON.stringify(privacyJaCore)}`);
    assert(privacyJa.includes('「線路わきカウントダウン」で「現在地」を押した時') && privacyJa.includes('座標はアップロードしません。') && privacyJa.includes('「線路わきカウントダウン」の座標も端末外へ出ません。') && privacyJa.includes('iOSの線路わきロック画面カード（パス機能）') && privacyJa.includes('翌日の便かどうか') && privacyJa.includes('列車番号と時刻からおおよその位置を推測できます。'), '日文隱私頁缺少軌道邊定位／鎖定畫面卡片條款');
    await page.goto(new URL('terms.html?lang=ja', BASE).href, { waitUntil: 'domcontentloaded' });
    const termsJa = await bodyText(page, 'main');
    assert(termsJa.includes('自動更新サブスクリプション') && termsJa.includes('自動解約'), '日文服務條款核心說明未翻譯');
    assert(pageErrors.length === 0, `法務頁 pageerror：${pageErrors.join(' | ')}`);
    record(engine, '隱私權政策與服務條款（英文／日文）');
  } finally {
    await context.close();
  }
}

async function controlAudit(page, scopeSelector = 'body') {
  return page.evaluate(scope => {
    const root = document.querySelector(scope);
    if (!root) return { missing: scope, overflow: 0, blocked: [], overlaps: [] };
    const all = [...root.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [role="button"]')];
    const visible = all.filter(el => {
      const style = getComputedStyle(el), rect = el.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > .05 && style.pointerEvents !== 'none' &&
        rect.width >= 4 && rect.height >= 4 && rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth;
    });
    const blocked = [], blockedInView = [];
    for (const el of visible) {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      const x = Math.max(1, Math.min(innerWidth - 1, cx));
      const y = Math.max(1, Math.min(innerHeight - 1, cy));
      const hit = document.elementFromPoint(x, y);
      if (!hit || !(el === hit || el.contains(hit))) {
        const label = el.id || el.getAttribute('aria-label') || el.textContent.trim().slice(0, 24);
        blocked.push(label);
        // 中心還在視窗與每一層捲動盒(overflow≠visible 的祖先,到 scope 為止)的可見範圍內 ⇒ 是被蓋住,
        // 不是被捲動盒裁掉。allowInitiallyClipped 只放行後者(見 assertAudit)。可見範圍取 padding box
        // (扣邊框與捲軸)再往內縮 1px:中心恰好壓在裁切線上的那一列,命中的是捲動盒自己,那是被裁掉
        // (09-25 Chromium 768px「更多設定」的「全日班次走勢」:列 965–1013、捲動盒 299–989、中心 989);
        // clientTop／clientWidth 是整數、元素座標是小數,差不到一格也得算裁掉。被歸成裁掉的一樣要過
        // scrollableControlsReachable 逐枚捲進視野那一關,不會因此漏驗。
        const E = 1;
        let inView = cx >= E && cx < innerWidth - E && cy >= E && cy < innerHeight - E;
        for (let a = el.parentElement; a && inView; a = a === root ? null : a.parentElement) {
          const cs = getComputedStyle(a);
          if (cs.display === 'inline' || cs.display === 'contents' || (cs.overflowX === 'visible' && cs.overflowY === 'visible')) continue;
          const r = a.getBoundingClientRect(), left = r.left + a.clientLeft, top = r.top + a.clientTop;
          inView = cx >= left + E && cx < left + a.clientWidth - E && cy >= top + E && cy < top + a.clientHeight - E;
        }
        if (inView) blockedInView.push(label);
      }
    }
    const overlaps = [];
    for (let i = 0; i < visible.length; i++) for (let j = i + 1; j < visible.length; j++) {
      const a = visible[i], b = visible[j];
      if (a.contains(b) || b.contains(a)) continue;
      const ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
      const w = Math.min(ar.right, br.right) - Math.max(ar.left, br.left);
      const h = Math.min(ar.bottom, br.bottom) - Math.max(ar.top, br.top);
      if (w > 3 && h > 3) overlaps.push(`${a.id || a.textContent.trim().slice(0, 12)}↔${b.id || b.textContent.trim().slice(0, 12)} (${Math.round(w)}×${Math.round(h)})`);
    }
    return { overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth), blocked, blockedInView, overlaps, visible: visible.length };
  }, scopeSelector);
}

async function assertAudit(page, scope, label, allowInitiallyClipped = false) {
  const audit = await controlAudit(page, scope);
  assert(!audit.missing, `${label} 找不到 audit scope：${audit.missing}`);
  assert(audit.overflow <= 1, `${label} 水平溢出 ${audit.overflow}px`);
  if (!allowInitiallyClipped) assert(audit.blocked.length === 0, `${label} 控制項中心不可點：${audit.blocked.join(', ')}`);
  // 捲動盒:被裁掉的交給 scrollableControlsReachable 逐枚捲進視野再驗;初始畫面上看得到卻被蓋住的,這裡就要紅。
  else assert(audit.blockedInView.length === 0, `${label} 控制項在可見範圍內卻被蓋住：${audit.blockedInView.join(', ')}`);
  assert(audit.overlaps.length === 0, `${label} 控制項重疊：${audit.overlaps.join(', ')}`);
  return audit.visible;
}

async function scrollableControlsReachable(page, rootSelector) {
  return page.evaluate(async rootSelector => {
    const root = document.querySelector(rootSelector);
    const controls = root ? [...root.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [role="button"]')] : [];
    const blocked = [];
    for (const el of controls) {
      const style = getComputedStyle(el);
      if (el.closest('[hidden]') || style.display === 'none' || style.visibility === 'hidden' ||
        (typeof el.checkVisibility === 'function' && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))) continue;
      el.scrollIntoView({ block: 'center' });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) continue;
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      const hit = x >= 0 && x < innerWidth && y >= 0 && y < innerHeight ? document.elementFromPoint(x, y) : null;
      if (!hit || !(hit === el || el.contains(hit))) blocked.push(el.id || el.getAttribute('aria-label') || el.textContent.trim().slice(0, 24));
    }
    return blocked;
  }, rootSelector);
}

async function mobileScenario(browser, engine, width) {
  const height = width === 768 ? 1024 : 844;
  const context = await browser.newContext({ viewport: { width, height }, locale: 'zh-TW', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const { page, pageErrors } = await preparePage(context);
  try {
    assert(await page.evaluate(() => document.body.classList.contains('fs')), `${width}px 手機態沒有 body.fs`);
    const baseVisible = await assertAudit(page, 'body', `${engine} ${width}px 預設態`);

    await page.evaluate(() => {
      state.alert = { list: [{ sysLabel: '台鐵', title: '營運通阻公告', desc: '網路連線失敗，請稍後再試', lines: [] }] };
      renderAlertBanner();
    });
    await assertAudit(page, '.stage', `${engine} ${width}px 橫幅態`);

    await page.tap('#tabMore');
    await page.waitForFunction(() => document.body.classList.contains('tools-open'));
    const moreVisible = await assertAudit(page, '#moreSheet', `${engine} ${width}px 更多設定`, true);
    const unreachable = await scrollableControlsReachable(page, '#moreSheet');
    assert(unreachable.length === 0, `${engine} ${width}px 更多設定裁切不可點：${unreachable.join(', ')}`);
    await page.locator('#msLangSeg').scrollIntoViewIfNeeded();
    await page.tap('#msLangSeg button[data-lang="en"]');
    assert(await page.getAttribute('html', 'lang') === 'en', `${width}px page.tap 英文切換失敗`);
    assert((await bodyText(page, '#tabMore .tl')) === 'More', `${width}px 動態 tab 未立即更新`);
    const cjkSettings = await visibleEnglishCjk(page, '#moreSheet');
    assert(cjkSettings.length === 0, `${width}px 英文設定仍有中文：${cjkSettings.join(' ｜ ')}`);
    const dataDetails = page.locator('#msAbout details').filter({ hasText: 'Data sources and licences' }).first();
    await dataDetails.locator('summary').tap();
    const mobileAbout = (await dataDetails.innerText()).replace(/\s+/g, ' ').trim();
    assert(mobileAbout.includes('Data sources and licences') && mobileAbout.includes('independent hobby project'), `${width}px 手機品牌／資料來源介紹未翻譯：${mobileAbout.slice(-1000)}`);

    await page.tap('#moreClose');
    await page.tap('#tabRide');
    await page.waitForFunction(() => !document.getElementById('ridePanel').hidden);
    // 護照 sheet 是捲動盒。收集章 09-25 起是按鈕(role=button,鍵盤到得了),捲在面板底緣以下那幾枚的中心會落在
    // tab 列上——那是被捲動盒裁掉,不是被蓋住(09-25 實測 webkit 375/768、chromium 375:點不到的中心全在面板
    // 底緣之外,逐枚捲進視野後 20/20 點得到)。比照上面「更多設定」:初始畫面只放行被捲動盒裁掉的(看得到卻被蓋住
    // 的照樣紅,見 assertAudit),再逐枚捲進視野驗。
    await assertAudit(page, '#ridePanel', `${engine} ${width}px 護照 sheet`, true);
    const rideUnreachable = await scrollableControlsReachable(page, '#ridePanel');
    assert(rideUnreachable.length === 0, `${engine} ${width}px 護照 sheet 裁切不可點：${rideUnreachable.join(', ')}`);
    const rideText = await bodyText(page, '#ridePanel');
    assert(rideText.includes('Travel passport') && !rideText.includes('還沒有完乘記錄'), `${width}px 護照 sheet 未即時翻譯：${rideText}`);
    // 讀螢幕軟體唸的是 aria-label,上面的畫面文字照不到;visibleEnglishCjk 又只認漢字、不認假名與全形標點。
    // 09-25 收集章與成就章的「名稱：說明」在英文裡全夾全形冒號(護照 sheet 42 個標籤中 41 個)。
    // 章與成就的標籤數量要有具名斷言:只看「> 0」的話,光關閉鈕一個就成立,章沒畫出來也照樣綠。
    const rideA11y = await page.evaluate(() => {
      const q = s => document.querySelectorAll('#ridePanel ' + s).length;
      return { labels: [...document.querySelectorAll('#ridePanel [aria-label]')].map(el => el.getAttribute('aria-label')),
        stamps: q('.seal[data-cat]'), stampsLabeled: q('.seal[data-cat][aria-label]'),
        chips: q('.achv-chip'), chipsLabeled: q('.achv-chip[aria-label]'), achievements: ACHIEVEMENTS.length };
    });
    assert(rideA11y.stamps > 0 && rideA11y.stampsLabeled === rideA11y.stamps && rideA11y.chips === rideA11y.achievements && rideA11y.chipsLabeled === rideA11y.chips,
      `${engine} ${width}px 護照 sheet 章／成就的讀螢幕名稱數量不符：${JSON.stringify({ ...rideA11y, labels: rideA11y.labels.length })}`);
    const rideCjkLabels = rideA11y.labels.filter(label => /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/.test(label));
    assert(rideCjkLabels.length === 0, `${engine} ${width}px 護照 sheet 英文 aria-label 夾中日文或全形字元（共 ${rideA11y.labels.length} 個）：${rideCjkLabels.slice(0, 5).join(' ｜ ')}`);

    await leaveApp(page);
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__i18n?.catalogReady && typeof state !== 'undefined' && state.ready, null, { timeout: 90_000 });
    assert(await page.getAttribute('html', 'lang') === 'en', `${width}px 無 query 重整未保留手動英文`);
    assert(pageErrors.length === 0, `${width}px pageerror：${pageErrors.join(' | ')}`);
    record(engine, `手機 ${width}px：觸控切換、橫幅、設定與 sheet`, `${baseVisible}/${moreVisible} 個可見控制項`);
  } finally {
    await context.close();
  }
}

// 每個情境各自 try/catch(各自開 context,彼此不共用狀態)。原本整個引擎包一個 try,第一條紅就中止,
// 後面的情境從沒跑過:2026-09-19 Chromium 死在 desktopCore(公告沒翻譯),隱私頁那條只在 WebKit 看得到,
// 被當成「WebKit 沒切到英文」——其實兩引擎都紅,只是 Chromium 根本沒跑到那裡。
for (const [engine, launcher] of [['Chromium', chromium], ['WebKit', webkit]]) {
  let browser;
  const widths = engine === 'Chromium' ? [360, 375, 414, 768] : [375, 768];
  const scenarios = [
    ...(engine === 'Chromium' ? [['desktopCore', () => desktopCore(browser, engine)]] : []),
    ['navigatorDetection', () => navigatorDetection(browser, engine)],
    ['nativeDetection', () => nativeDetection(browser, engine)],
    ['legalPages', () => legalPages(browser, engine)],
    ...widths.map(width => [`mobile ${width}px`, () => mobileScenario(browser, engine, width)]),
  ];
  try {
    browser = await launcher.launch({ ...(engine === 'Chromium' ? { channel: 'chrome' } : {}), headless: true });
    for (const [name, run] of scenarios) {
      try {
        await run();
      } catch (error) {
        failures.push(`${engine} · ${name}：${error.stack || error.message}`);
        console.error(`✗ ${engine} · ${name}：${error.message}`);
      }
    }
  } catch (error) {
    failures.push(`${engine}：${error.stack || error.message}`);
    console.error(`✗ ${engine}：${error.message}`);
  } finally {
    if (browser) await browser.close();
  }
}

if (failures.length) {
  console.error('\ni18n 瀏覽器驗證失敗：');
  failures.forEach(message => console.error(message));
  process.exit(1);
}
console.log(`\ni18n 瀏覽器驗證通過：${results.length} 個情境。`);
if (ownServer) { ownServer.closeAllConnections?.(); ownServer.close(); }
