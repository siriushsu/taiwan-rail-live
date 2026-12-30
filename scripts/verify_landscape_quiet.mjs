// 先啟動 scripts/dev_server.mjs，地景圖磚經它轉送。BASE=http://127.0.0.1:5179 node scripts/verify_landscape_quiet.mjs
import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';

const url = new URL('/?map=landscape&landscape=new&ls.auto=0&g=all&at=25.038204,121.541435&z=18&t=14:00&lang=zh-TW',
  process.env.BASE || 'http://127.0.0.1:5179');
const layers = [['place-names', 'text-opacity'], ['place-names-major', 'text-opacity'],
  ['landscape-road-signs', 'text-opacity'], ['landscape-road-signs', 'icon-opacity']];
const hidden = layers.map(() => 0);
const pose = { center: [121.541435, 25.038204], zoom: 18.4, pitch: 30, bearing: 0 };

async function run(browser, mobile) {
  const widths = mobile ? [360, 375, 390, 414, 768] : [1280];
  const page = await browser.newPage({ viewport: { width: widths[0], height: 844 },
    isMobile: mobile, hasTouch: mobile, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('trainmap-howto-seen', '1'));
  await page.route('**/api/**', r => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  const ready = () => page.waitForFunction(() => window.railIslandLandscapeWeb?.active &&
    railIslandLandscapeWeb.revealed && state.ready && state.trains.length && window.railViewControls &&
    M.isStyleReady() && M.raw.getLayer('track-stations') && M.raw.getLayer('live-vehicles-3d') &&
    M.raw.getLayer('landscape-road-signs'), null, { timeout: 90000 });
  await ready();
  const aim = async () => {
    await page.evaluate(p => { M.raw.jumpTo(p); }, pose);
    await page.waitForFunction(() => M.raw.getLayoutProperty('landscape-road-signs', 'visibility') === 'visible'
      && M.raw.hasImage('landscape-road-plate'));
  };
  const paint = () => page.evaluate(props => props.map(([id, prop]) => M.raw.getLayer(id)
    ? M.raw.getPaintProperty(id, prop) ?? null : 'missing'), layers);
  const press = async selector => {
    const loc = page.locator(selector);
    await loc.scrollIntoViewIfNeeded();
    await page.waitForFunction(s => {
      const el = document.querySelector(s), r = el.getBoundingClientRect();
      return r.width && r.height && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }, selector, { timeout: 8000 });
    if (mobile) await page.tap(selector);
    else await page.click(selector);
  };
  const setting = async name => {
    await press(mobile ? '#viewSettingsBtn' : '.view-rail [data-view="angle"]');
    await press('#viewSettingsBody [data-proxy="' + name + '"]');
  };
  if (!mobile) await press('#fsFab');
  await page.waitForFunction(() => document.body.classList.contains('fs'));
  await aim();
  const normal = await paint();
  assert.deepEqual(normal, layers.map(() => null), '一般觀看使用原始透明度');
  await page.evaluate(() => {
    state.alert = { list: [{ sys: 'tra_sched', title: '驗收公告' }] };
    renderAlertBanner();
  });
  for (const width of widths) {
    await page.setViewportSize({ width, height: width === 768 ? 1024 : 844 });
    await page.waitForFunction(w => innerWidth === w && M.raw.getContainer().clientWidth === w, width);
    await aim();
    await setting('immBtn');
    assert.deepEqual(await paint(), hidden, '極簡時只收起場館地名和路牌');
    for (const selector of ['#clock', mobile ? '#alertChip' : '#alertBanner', '.maplibregl-ctrl-attrib']) {
      assert(await page.locator(selector).isVisible(), selector + ' 仍可見');
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      document.querySelector('.maplibregl-ctrl-attrib-inner').textContent.includes('Sentinel-2') &&
      ['track-stations', 'live-vehicles-3d'].every(id => M.raw.getLayer(id) &&
        M.raw.getLayoutProperty(id, 'visibility') !== 'none')), '站點、列車、署名保留，無水平捲動');
    await setting('immBtn');
    assert.deepEqual(await paint(), normal, '退出極簡還原');
    console.log('PASS 極簡進出', width);
  }

  // 同一份樣式切換新舊地景，必須還原原來的非預設值。換底圖後不可把舊值帶到新樣式。
  await page.evaluate(() => { M.raw.setPaintProperty('place-names-major', 'text-opacity', .63); });
  await setting('immBtn');
  await page.evaluate(() => chooseLandscapeVer('old'));
  await page.waitForFunction(() => !railIslandLandscapeWeb.active);
  assert.deepEqual(await paint(), [null, .63, null, null]);
  await page.evaluate(() => chooseLandscapeVer('new'));
  await ready();
  assert.deepEqual(await paint(), hidden);
  await page.evaluate(() => chooseBasemap('light'));
  await page.waitForFunction(() => M.getStyleKind() === 'light' && M.isStyleReady() && !railIslandLandscapeWeb.active);
  await page.evaluate(() => chooseBasemap('landscape'));
  await ready();
  assert.deepEqual(await paint(), hidden);
  await setting('immBtn');
  assert.deepEqual(await paint(), normal);
  console.log('PASS 新舊地景切換、底圖重建與還原');

  // 中和站的高架穿過站體。從同一個 WebGL 畫布的同一批像素讀透明度，排除 DOM 介面及天空變化。
  await page.evaluate(() => {
    if (state.playing) togglePlay();
    setSimSec(50400);
    M.raw.jumpTo({ center: [121.4955,25.0015], zoom: 17.4, pitch: 62, bearing: 20 });
  });
  await page.waitForFunction(() => !railIslandLandscapeWeb.state.pending && railIslandLandscapeWeb.occluderMeshes > 0);
  const sample = async name => {
    await page.waitForTimeout(850);
    return page.evaluate(key => new Promise(resolve => {
      const m = M.raw, gl = m.getCanvas().getContext('webgl2');
      m.once('render', () => {
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const rgba = new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
        const samples = window.testOcclusion ??= {};
        samples[key] = rgba;
        if (key !== 'restored') return resolve(null);
        let count = 0;
        for (let i = 3; i < rgba.length; i += 4) {
          if (samples.clear[i] > 250 && Math.abs(samples.normal[i]-107) <= 2 &&
              samples.quiet[i] < 3 && Math.abs(rgba[i]-107) <= 2) count++;
        }
        delete window.testOcclusion;
        resolve(count);
      });
      m.triggerRepaint();
    }), name);
  };
  await page.evaluate(() => railIslandLandscapeWeb.setOcclusion(false));
  await sample('clear');
  await page.evaluate(() => railIslandLandscapeWeb.setOcclusion(true));
  await sample('normal');
  await setting('immBtn');
  await sample('quiet');
  await setting('immBtn');
  const restored = await sample('restored');
  assert.ok(restored > 150, '中和站應有地面圖層從全亮、42%、完全遮住、恢復 42%，實測 ' + restored);
  console.log('PASS 中和站純觀景自然遮擋、退出恢復透視', restored, 'px');
  await page.evaluate(() => { if(!state.playing) togglePlay(); });

  await setting('ambientBtn'); await press('#zenMenu [data-zen="hotspot"]');
  await page.waitForFunction(() => document.body.matches('.ambient.idle'), null, { timeout: 18000 });
  assert.deepEqual(await paint(), hidden);
  if (mobile) await page.touchscreen.tap(300, 300);
  else await page.mouse.move(300, 300);
  await page.waitForFunction(() => document.body.matches('.ambient:not(.idle)'));
  assert.deepEqual(await paint(), normal, '觸碰喚醒');
  await page.waitForFunction(() => document.body.matches('.ambient.idle'), null, { timeout: 18000 });
  assert.deepEqual(await paint(), hidden);
  if (mobile) await page.touchscreen.tap(300, 300);
  else await page.mouse.move(320, 300);
  await press('#zenOff');
  await page.waitForFunction(() => !state.ambient && !document.body.classList.contains('idle'));
  assert.deepEqual(await paint(), normal, '退出放空還原');
  assert.deepEqual(errors, [], '執行期間的頁面錯誤');
  console.log('PASS 放空、喚醒、再次閒置、離開');
  await page.close();
}

for (const engine of [chromium, webkit]) {
  console.log(engine.name());
  const browser = await engine.launch(engine === chromium ?
    { headless: true, channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] } : { headless: true });
  try { await run(browser, engine === webkit); }
  finally { await browser.close(); }
}
