// 先用 scripts/dev_server.mjs 啟動網站。BASE=http://127.0.0.1:5179 node scripts/verify_photo_ride_layout.mjs
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const base = new URL(process.env.BASE || 'http://127.0.0.1:5179/');
base.search = new URLSearchParams({ lang: 'zh-TW', map: 'landscape', landscape: 'new', 'ls.auto': '0',
  g: 'all', photo: 'mudan', opening: '0' });
const phones = [[360, 760], [375, 812], [390, 844], [414, 896], [768, 1024]];
const failures = [];

// 量實際可見的部分。抽屜裡捲出可視區的選項、隱形的速度膠囊等，不算畫面上的控件。
function geometry({ panel, mobile }) {
  const bar = document.querySelector('#photoRide'), stage = document.querySelector('.stage').getBoundingClientRect();
  const name = e => e?.dataset?.pr || e?.id || e?.getAttribute('aria-label') || e?.className || e?.tagName || '空白';
  const rect = e => {
    if (!e || e.closest('[hidden],[inert]')) return null;
    let { left, right, top, bottom } = e.getBoundingClientRect();
    for (let n = e; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return null;
      if (n === e) continue;
      const r = n.getBoundingClientRect();
      if (s.overflowX !== 'visible') { left = Math.max(left, r.left); right = Math.min(right, r.right); }
      if (s.overflowY !== 'visible') { top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom); }
    }
    return right > left && bottom > top ? { left, right, top, bottom } : null;
  };
  const errors = [], box = rect(bar);
  if (Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > innerWidth)
    errors.push('頁面水平溢出');
  if (!box) {
    if (!panel) errors.push('操作列消失');
    return { errors, shown: false };
  }
  const checkBounds = el => {
    const r = el.getBoundingClientRect();
    if (r.left < Math.max(0, stage.left) || r.right > Math.min(innerWidth, stage.right) ||
        r.top < Math.max(0, stage.top) || r.bottom > Math.min(innerHeight, stage.bottom))
      errors.push(name(el) + ' 超出地圖或視窗');
    if (el.scrollWidth > el.clientWidth) errors.push(name(el) + ' 內容過寬');
  };
  checkBounds(bar);
  const compare = (a, ar, b, br) => {
    const w = Math.min(ar.right, br.right) - Math.max(ar.left, br.left);
    const h = Math.min(ar.bottom, br.bottom) - Math.max(ar.top, br.top);
    if (w > 0 && h > 0) errors.push(name(a) + ' × ' + name(b) + ' 重疊 ' + w.toFixed(1) + '×' + h.toFixed(1));
  };
  const controls = [...bar.querySelectorAll('button, [data-pr]')].filter(rect);
  for (const action of ['play', 'reverse', 'follow', 'close']) {
    if (!controls.some(e => e.dataset.pr === action)) errors.push('缺少 ' + action);
  }
  for (const [i, el] of controls.entries()) {
    checkBounds(el);
    const r = el.getBoundingClientRect();
    if (mobile && (r.width < 44 || r.height < 44)) errors.push(name(el) + ' 觸控範圍小於 44×44');
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (!el.contains(hit)) errors.push(name(el) + ' 被 ' + name(hit) + ' 擋住');
    for (const other of controls.slice(i + 1)) compare(el, r, other, other.getBoundingClientRect());
  }
  // 新操作列與每一個既有可見控件逐對比較。文字區、面板留白和圖資署名也不能壓到。
  const other = document.querySelectorAll([
    'button,a[href],input,textarea,select,summary,[role=button],[role=switch],[tabindex]',
    '.controls,.view-rail,#viewSettingsPanel,#topbar,#statBadge,#tabbar,#alertBanner,#alertDetail',
    '#searchDrop,#moreSheet,.board,#followPanel,#freqCard,#tripBanner,#dwellPlate,.xing-card',
    '.maplibregl-ctrl-attrib,.maplibregl-ctrl-group,.maplibregl-ctrl-scale'
  ].join(','));
  let checked = 0;
  for (const el of other) {
    if (bar.contains(el) || el.contains(bar) || el.matches('canvas,.maplibregl-canvas-container')) continue;
    const r = rect(el);
    if (!r || r.top >= innerHeight || r.bottom <= 0 || r.left >= innerWidth || r.right <= 0) continue;
    compare(bar, box, el, r);
    checked++;
  }
  if (!panel && (!checked || !rect(document.querySelector(mobile ? '#tabbar' : '.controls'))))
    errors.push('未涵蓋原有操作列');
  return { errors, shown: true, checked, box };
}

async function run(browser, mobile) {
  const sizes = mobile ? phones.flatMap(([w, h]) => [[w, h], [h, w]]) : [[1280, 900], [1280, 900, true]];
  const p = await browser.newPage({ viewport: { width: sizes[0][0], height: sizes[0][1] },
    locale: 'zh-TW', timezoneId: 'Asia/Taipei', isMobile: mobile, hasTouch: mobile });
  const engine = browser.browserType().name();
  p.on('pageerror', e => failures.push([engine, e.message]));
  await p.addInitScript(() => localStorage.setItem('trainmap-howto-seen', '1'));
  await p.route('**/api/**', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
  await p.goto(base.href, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => state.ready && state.trains.length && window.railViewControls &&
    window.railIslandLandscapeWeb?.revealed, null, { timeout: 90000 });
  const settle = () => p.evaluate(async () => {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    await frame(); await frame();
    await Promise.allSettled(document.getAnimations().filter(a => a.transitionProperty).map(a => a.finished));
    await frame();
  });
  const press = async selector => {
    await p.locator(selector).scrollIntoViewIfNeeded({ timeout: 5000 });
    await p.waitForFunction(s => {
      const el = document.querySelector(s), r = el?.getBoundingClientRect();
      return r?.width && r.height && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }, selector, { timeout: 5000 }).catch(() => { throw Error('點不到 ' + selector); });
    if (mobile) await p.tap(selector);
    else await p.click(selector);
  };
  const settings = mobile ? '#viewSettingsBtn' : '.view-rail [data-view=angle]';
  const alert = mobile ? '#alertChip' : '#alertBanner';
  const enterSpot = async () => {
    await press(settings);
    await press('#viewScenes [data-scene=mudan]');
    await p.locator('#photoRide').waitFor({ state: 'visible', timeout: 10000 });
  };
  const notice = on => p.evaluate(on => {
    state.alert = { list: on ? [{ sys: 'tra_sched', title: '版面驗收公告', desc: '測試列車運行資訊' }] : [] };
    renderAlertBanner();
  }, on);
  for (const [width, height, fs] of sizes) {
    const label = engine + ' ' + width + '×' + height + (fs ? ' 全畫面' : '');
    console.log(label);
    const check = async (mode, panel) => {
      if (panel) await p.locator(panel).waitFor({ state: 'visible' });
      await settle();
      const result = await p.evaluate(geometry, { panel, mobile });
      if (result.errors.length) {
        console.error(label, mode, result);
        failures.push([label, mode, ...result.errors]);
      }
    };
    await p.setViewportSize({ width, height });
    if (fs) await press('#fsFab');
    await p.waitForFunction(({ width, height, full }) => innerWidth === width && innerHeight === height &&
      document.body.classList.contains('fs') === full && (!full || M.raw.getContainer().clientWidth === width),
      { width, height, full: !!(mobile || fs) });
    await notice(false);
    if (!(await p.locator('#photoRide').isVisible())) await enterSpot();
    await check('取景');
    await notice(true);
    assert(await p.locator(alert).isVisible(), '公告必須在場');
    await check('警示');
    await press(alert);
    await check('警示詳情', '#alertDetail');
    await press(alert);
    await check('收回詳情');
    await press(settings);
    await check('觀看設定', '#viewSettingsPanel');
    await press('#viewSettingsPanel .view-close');
    await check('收回觀看設定');
    await press(mobile ? '#tabMore' : '#toolsFab');
    await check('更多', '#moreSheet');
    await press('#moreClose');
    await check('收回更多');
    if (mobile) {
      await press('#tabSearch');
      await check('查詢', '#searchPanel');
      await press('#trainSearch');
      await check('查詢輸入', '#searchDrop');
      await press('#searchPanelClose');
    } else if (!fs) {
      await press('#trainSearch');
      await check('搜尋', '#searchDrop');
      await p.keyboard.press('Escape');
    }
    await check('查詢後');
    await press('#photoRide [data-pr=play]');
    await p.waitForFunction(() => state.playing && photoRide?.phase === 'playing', null, { timeout: 15000 });
    await check('看一趟');
    const direction = await p.evaluate(() => photoRide.pass.dir);
    await press('#photoRide [data-pr=reverse]');
    await p.waitForFunction(previous => state.playing && photoRide?.phase === 'playing' &&
      photoRide.pass.dir !== previous, direction, { timeout: 15000 });
    await check('換向');
    await press('#photoRide [data-pr=close]');
    await p.locator('#photoRide').waitFor({ state: 'hidden', timeout: 5000 });
    console.log('完成', label);
  }
  await enterSpot();
  const train = await p.evaluate(() => photoRide.pass.tr.train);
  await press('#photoRide [data-pr=follow]');
  await p.waitForFunction(no => !photoRide && state.followTrain?.train === no, train, { timeout: 5000 });
  await p.locator('#photoRide').waitFor({ state: 'hidden', timeout: 5000 });
  await p.close();
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(engine === chromium ? { channel: 'chrome', headless: true } : { headless: true });
  try { await run(browser, engine === webkit); }
  finally { await browser.close(); }
}
assert.equal(failures.length, 0, JSON.stringify(failures.slice(0, 3)));
console.log('PASS 攝影點操作列版面與觸控');
