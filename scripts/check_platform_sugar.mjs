// 先開 node --no-warnings scripts/drive_preview.mjs 58491，再執行本檔。OUT 可指定截圖目錄。
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium, webkit } from 'playwright';

const base = 'http://127.0.0.1:' + (process.argv[2] || 58491) + '/';
const out = process.env.OUT;
if (out) mkdirSync(out, { recursive: true });
const mobile = { isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'zh-TW', timezoneId: 'Asia/Taipei' };

async function platforms(p, shot) {
  await p.goto(base + '?t=10:30&lang=zh-TW', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__state?.ready && state.trains.length > 0);
  const station = async name => {
    await p.tap('#tabSearch');
    await p.fill('#trainSearch', name);
    await p.tap('#searchDrop .stn-row');
    await p.waitForSelector('#board .sr-go');
    return p.locator('#board .sr-go').allTextContents();
  };
  // 過了分岔的轉乘站，仍須說明是哪一支。
  const branch = await station('頭前庄');
  console.log('頭前庄', branch);
  await shot('branch');
  assert(branch.some(s => s.includes('中和新蘆線（迴龍）')));
  await p.tap('#boardClose');
  const common = await station('民權西路');
  console.log('民權西路', common);
  await shot('shared');
  assert.deepEqual(common.filter(s => s.includes('中和新蘆線')), ['中和新蘆線']);
  await p.tap('#board .sr-go:has-text("淡水信義線")');
  const at = async line => {
    // 換月台時舊場景還在淡出，等新場景本身送出班次。
    await p.waitForFunction(id => {
      const r = window.RidePlatform?.current;
      return r?.p.line === id && r.live && r.next?.length && r.el.classList.contains('live') &&
        r.el.querySelector('.line b') && document.querySelectorAll('#seatRide').length === 1;
    }, line);
    await p.waitForSelector('#seatRide.live .wait', { state: 'hidden' });
    await p.waitForSelector('#seatRide.live [data-do=swap]');
  };
  await at('R');
  await p.tap('#seatRide [data-do=swap]');
  const choice = p.locator('#seatPick button:not(.off)');
  assert.equal(await choice.count(), 1);
  const label = await choice.innerText();
  assert.match(label, /中和新蘆線/);
  assert.doesNotMatch(label, /中和新蘆線（/);
  const directions = await choice.locator('.directions small').innerText();
  const ends = ['迴龍', '蘆洲', '南勢角'];
  for (const end of ends) assert(directions.includes(end));
  await shot('transfer');
  await choice.tap();
  await at('O_XINZHUANG');
  const next = await p.evaluate(() => [...new Set(RidePlatform.current.next.map(n => n.to))]);
  console.log('轉乘', label, '月台班次', next);
  for (const end of ends) assert(next.includes(end));
  await shot('orange');
  await p.tap('#seatRide [data-do=swap]');
  await p.tap('#seatPick button:has-text("淡水信義線")');
  await at('R');
  await shot('red');
}

async function drive(p, shot, dir, consist, words, fromService = false) {
  await p.goto(base + 'drive/wide.html', { waitUntil: 'domcontentloaded' });
  const f = p.frameLocator('iframe').first(), cane = dir.startsWith('tsc-huwei');
  if (fromService) await f.getByRole('button', { name: '開真實班次', exact: true }).tap();
  await f.locator('.dm-search').first().fill(cane ? '虎尾' : '溪湖');
  await f.locator('[data-dir="' + dir + '"]').tap();
  if (fromService) {
    const useMine = f.getByRole('button', { name: '用手上的車開', exact: true });
    await useMine.waitFor();
    assert.match(await f.locator('.dm-list .dm-status').innerText(), /台糖沒有公布時刻/);
    await shot('untimed');
    await useMine.tap();
  }
  const card = f.locator('.dm-vehicle[data-vehicle=tschitachi]');
  const meta = await card.locator('.dm-meta').innerText();
  const stats = await card.locator('dd').allTextContents();
  console.log(dir, meta);
  assert(meta.includes(words));
  if (cane) assert((await f.locator('[data-vehicle=tscdiema] .dm-meta').innerText()).includes(words));
  await card.locator('.dm-pic').evaluate(img => img.decode());
  await shot(fromService ? 'untimed-card' : dir + '-card');
  await card.tap();
  await f.locator('#menuGo').waitFor();
  const confirm = await f.locator('#menuRoot').innerText();
  let estimate;
  if (cane) {
    assert(confirm.includes(words));
    const minutes = async () => {
      const ticket = f.locator('.dm-ticket p').filter({ hasText: /約\s*\d+\s*分鐘/ });
      return Number((await ticket.innerText()).match(/約\s*(\d+)/)[1]);
    };
    estimate = await minutes();
    await f.locator('.dm-lengths button:has-text("3 站")').tap();
    const longer = await minutes();
    assert(longer > estimate);
    await f.locator('.dm-lengths button:has-text("1 站")').tap();
    assert.equal(await minutes(), estimate);
    console.log('確認頁車程（1 站、3 站）', estimate, longer);
  } else assert.doesNotMatch(confirm, /蔗車/);
  await f.locator('.dm-ticket .dm-pic').evaluate(img => img.decode());
  if (fromService) return shot('untimed-confirm');
  await shot(dir + '-confirm');
  await f.locator('#menuGo').tap();
  const ready = f.locator('.di[data-state=ready] .dm-go');
  await ready.waitFor({ timeout: 90000 });
  if (cane) {
    const about = await f.locator('.di-about').innerText();
    console.log('出發頁車程', about);
    assert.equal(Number(about.match(/約\s*(\d+)/)[1]), estimate);
    await shot(dir + '-intro');
  }
  await ready.tap();
  await p.waitForFunction(() => frames[0].Drive?.trip?.snap && !frames[0].document.querySelector('.di'));
  const run = await p.evaluate(() => {
    const w = frames[0], { vehicle: v, run } = w.Drive;
    const src = w.document.querySelector('#en1Ride iframe').src;
    return { dir: run.legs[0].dirId, cars: v.cars, consist: v.consistId, freight: new URL(src).searchParams.get('freight'), accel: v.accelKmhs };
  });
  console.log('駕駛室', run);
  assert.equal(run.dir, dir);
  assert.equal(run.cars, cane ? 41 : 5);
  assert.equal(run.consist, consist);
  assert.equal(run.freight, cane ? consist : null);
  assert(stats.some(s => s.startsWith(run.accel + ' km/h/s')));
  await shot(dir + '-run');
}

for (const name of (process.env.ENGINES || 'chromium,webkit').split(',')) {
  const b = await (name === 'webkit' ? webkit : chromium).launch({ headless: true, ...(name === 'chromium' && { channel: 'chrome' }) });
  const check = async (test, ...args) => {
    const p = await b.newPage(mobile), errors = [];
    p.setDefaultTimeout(60000);
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('trainmap-howto-seen', '1'); localStorage.setItem('trainmap-appearance', 'dark'); });
    await p.route('**/*', r => ['GET', 'HEAD', 'OPTIONS'].includes(r.request().method()) ? r.continue() : r.abort());
    const shot = async tag => { if (out) await p.screenshot({ path: out + '/' + name + '-' + tag + '.png' }); };
    try {
      console.log(name, test.name, args[0] || '');
      await test(p, shot, ...args);
      // 原版在 WebKit 開駕駛畫面時偶有一次重排通知，連續發生仍要報錯。
      if (name === 'webkit' && test === drive && errors.length) {
        console.warn('WebKit', errors);
        assert.deepEqual(errors, ['ResizeObserver loop completed with undelivered notifications.']);
      } else assert.deepEqual(errors, []);
    } catch (e) {
      await shot('failed-' + (args[0] || test.name));
      console.error(e, errors);
      process.exitCode = 1;
    } finally { await p.close(); }
  };
  try {
    await check(platforms);
    await check(drive, 'tsc-huwei-a', 'cane-40', '41 輛（含 40 節空蔗車）');
    await check(drive, 'tsc-huwei-b', 'caneful-40', '41 輛（含 40 節滿載蔗車）');
    await check(drive, 'tsc-xihu-a', 'wufen-4', '5 輛');
    await check(drive, 'tsc-huwei-a', 'cane-40', '41 輛（含 40 節空蔗車）', true);
  } finally { await b.close(); }
}
