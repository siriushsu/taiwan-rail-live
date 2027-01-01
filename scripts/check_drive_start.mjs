// 開真實班次：選了車次可以改從這班車在這條線上的停靠站上車，不改就跟原本一樣。手機直拿走一遍。
// 選好班次以後還能改成自由練習（起訖、停哪些站、時刻都能再選）、改難度，也換得回那班車。直拿、橫拿各一遍。
// 先開 node scripts/drive_preview.mjs 9956，再 node scripts/check_drive_start.mjs [截圖資料夾]。
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const base = 'http://127.0.0.1:9956/drive/', shots = process.argv[2];
const browser = await chromium.launch({ channel: 'chrome', headless: true });

// pick：第幾個起站選項，null 是不碰
async function once(dirId, pick, tag) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-TW' });
  const p = await ctx.newPage(), f = p.frameLocator('iframe').first(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const shot = async name => { if (shots) { await p.waitForTimeout(600); await p.screenshot({ path: `${shots}/${tag}-${name}.png` }); } };
  await p.goto(base);
  await f.getByRole('button', { name: '開真實班次' }).click();
  await f.locator(`[data-dir="${dirId}"]`).click();
  await f.locator('.dm-date input').fill('2027-01-06');
  const rows = f.locator('button.dm-row:has(> strong):not(:has(> span:nth-of-type(3)))');   // 第三個 span 是「還沒拿到這款車」的條件
  await rows.first().waitFor();
  await shot('1-services');
  // 挑一班在這條線停最多站、有通過站的更好
  const chosen = await f.locator('body').evaluate(async (_, dirId) => {
    const { listServices } = await import('./core/services.js'), { byId } = await import('./data/vehicles.js');
    const list = await listServices({ dirId, date: '2027-01-06' });
    const open = [...document.querySelectorAll('button.dm-row:has(> strong)')].filter(b => b.querySelectorAll(':scope > span').length < 3).map(b => b.querySelector('strong').textContent);
    const info = x => { const on = x.legs.filter(l => l.dirId === dirId && l.legIndex >= x.fromStop && l.legIndex < x.toStop); return { no: x.no, halts: on.filter(l => l.stops).length, passes: on.filter(l => !l.stops).length }; };
    return open.map(label => list.find(x => label.endsWith(` ${x.no}`))).filter(Boolean).map(info).filter(x => x.halts > 3)
      .sort((a, b) => !!b.passes - !!a.passes || b.halts - a.halts)[0];
  }, dirId);
  await rows.filter({ has: f.locator('strong', { hasText: new RegExp(` ${chosen.no}$`) }) }).first().click();
  await f.locator('#menuGo').waitFor();
  await f.locator('.dm-more > summary').click();
  await p.waitForTimeout(500);   // toggle 事件晚一拍到，比它快改選單會把「進階選項」收起來
  const select = f.locator('.dm-more label', { hasText: '起站' }).locator('select');
  assert.equal(await select.count(), 1, `${tag}：選了車次要有起站可以選`);
  const origin = +await select.inputValue(), values = await select.locator('option').evaluateAll(a => a.map(o => +o.value));
  const want = pick === null ? origin : values[pick];
  if (pick !== null) await select.selectOption(String(want));
  await select.scrollIntoViewIfNeeded().catch(() => {});
  await shot('2-select');
  await f.locator('.dm-ticket').scrollIntoViewIfNeeded();
  const ticket = await f.locator('.dm-ticket').innerText();
  await shot('3-ticket');
  await f.locator('#menuGo').click();
  await f.locator('.di[data-state=ready] .dm-go').waitFor({ timeout: 60000 });
  await shot('4-intro');
  await f.locator('.di[data-state=ready] .dm-go').click();
  await f.locator('[data-act=pause]').waitFor();
  await shot('5-drive');
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('railisland.drive.draft'))?.config, null, { timeout: 20000 });
  const got = await f.locator('body').evaluate(async (_, { dirId, no }) => {
    const { listServices } = await import('./core/services.js');
    const svc = (await listServices({ dirId, date: '2027-01-06' })).find(x => x.no === no), { run } = window.Drive;
    const { config } = JSON.parse(localStorage.getItem('railisland.drive.draft'));
    const names = legs => legs.map(l => `${l.from}>${l.to}${l.stops ? '停' : ''}`);
    return {
      svc: svc.legs.map(l => ({ dirId: l.dirId, i: l.legIndex, from: l.from, stops: l.stops, dep: l.dep })), fromStop: svc.fromStop, toStop: svc.toStop,
      all: names(svc.legs), ran: names(run.legs), first: run.legs[0].legIndex, dep: run.dep, official: run.legs[0].official.dep, startSec: config.startSec, from: config.fromStop,
    };
  }, { dirId, no: chosen.no });
  const at = got.svc.findIndex(l => l.dirId === dirId && l.i === want);
  const halts = got.svc.filter((l, k) => l.dirId === dirId && l.i >= got.fromStop && l.i < got.toStop && (l.i === got.fromStop || got.svc[k - 1].stops)).map(l => l.i);
  assert.equal(origin, got.fromStop, `${tag}：預設是原本的起點`);
  assert.deepEqual(values, halts, `${tag}：只列停靠站`);
  assert.equal(got.from, want, `${tag}：交給行駛的起站`);
  assert.equal(got.first, want, `${tag}：第一段從選的站開`);
  assert.equal(got.official, got.svc[at].dep, `${tag}：照那一站的表定開車時刻`);
  assert.equal(got.dep, got.svc[at].dep, `${tag}：出發時刻`);
  assert.equal(got.startSec, got.svc[at].dep, `${tag}：開車設定的時刻`);
  assert.deepEqual(got.ran, got.all.slice(at), `${tag}：後面的停靠、終點、換線不變`);
  assert.ok(ticket.includes(got.svc[at].from.replace(/ .*/, '')), `${tag}：車票上是選的站`);
  assert.deepEqual(errors, [], `${tag}：頁面錯誤`);
  console.log(`✓ ${tag} ${dirId} ${chosen.no} 次　${got.svc[at].from} ${got.dep} 秒開（原起點 ${got.svc.find(l => l.i === got.fromStop && l.dirId === dirId).from}），起站 ${values.length} 個、通過站 ${chosen.passes} 個`);
  await ctx.close();
}

async function change(dirId, [width, height], tag) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: 'zh-TW' });
  const p = await ctx.newPage(), f = p.frameLocator('iframe').first(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const shot = async name => { if (shots) { await p.waitForTimeout(600); await p.screenshot({ path: `${shots}/${tag}-${name}.png` }); } };
  await p.goto(base);
  await f.getByRole('button', { name: '開真實班次' }).click();
  await f.locator(`[data-dir="${dirId}"]`).click();
  await f.locator('.dm-date input').fill('2027-01-06');
  await f.locator('button.dm-row:has(> strong):not(:has(> span:nth-of-type(3)))').first().click();
  await f.locator('#menuGo').waitFor();
  const how = key => f.locator(`.dm-seg [data-value="${key}"]`), on = loc => loc.getAttribute('aria-pressed'), ticket = async () => (await f.locator('.dm-ticket').innerText()).replace(/\s+/g, ' ');
  const picks = () => f.locator('.dm-more select').evaluateAll(a => a.map(x => x.value)), before = await ticket();
  assert.equal(await how('free').count(), 1, `${tag}：選好班次以後要能改成自由練習`);
  assert.equal(await on(how('service')), 'true', `${tag}：一開始是照這班車`);
  await shot('1-service');
  await how('free').click();
  assert.equal(await on(how('free')), 'true', `${tag}：改成自由練習`);
  await f.locator('.dm-more > summary').click();
  await p.waitForTimeout(500);
  assert.equal((await picks()).length, 2, `${tag}：自由練習可以選起站和終點`);
  await shot('2-free');
  await how('service').click();
  assert.equal(await ticket(), before, `${tag}：換得回原本那班車`);
  const easy = f.locator('.dm-levels [data-level="easy"]');
  await easy.click();
  assert.equal(await on(easy), 'true', `${tag}：選了班次也改得了難度`);
  await how('free').click();
  await f.locator('#menuGo').scrollIntoViewIfNeeded().catch(() => {});
  await shot('3-go');
  await f.locator('#menuGo').click();
  await f.locator('.di[data-state=ready] .dm-go').waitFor({ timeout: 60000 });
  await f.locator('.di[data-state=ready] .dm-go').click();
  await f.locator('[data-act=pause]').waitFor();
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('railisland.drive.draft'))?.config, null, { timeout: 20000 });
  const { config } = await p.evaluate(() => JSON.parse(localStorage.getItem('railisland.drive.draft')));
  assert.equal(config.mode, 'free', `${tag}：開的是自由練習`);
  assert.ok(!config.service && config.assist === 'easy', `${tag}：不帶班次、難度是選的那個`);
  assert.deepEqual(errors, [], `${tag}：頁面錯誤`);
  console.log(`✓ ${tag} ${dirId} 照班次與自由練習換得過去也換得回來`);
  await ctx.close();
}

try {
  await change('tra-yilan-a', [390, 844], 'change-tall');
  await change('tra-yilan-b', [844, 390], 'change-wide');
  await once('tra-yilan-a', null, 'tra-default');
  await once('tra-yilan-a', 2, 'tra-mid');
  await once('thsr-main-a', 1, 'thsr-mid');
} finally { await browser.close(); }
