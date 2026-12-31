// 先開 node scripts/drive_preview.mjs 9931。每次重建 App 的頁面都不沿用 sessionStorage。
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const base = 'http://127.0.0.1:9931/drive/wide.html', trip = 'line=mrt-G_XBT-a&stop=0&sec=43200';
const original = base + '?app=1&home=map&' + trip;
// 從機務段開自製列車（l、m）：網址每次都一樣，App 開頁前把票放進 sessionStorage
const depot = base + '?app=1&home=depot&mine=1', train = (id) => ({ id, name: id + '號', modelId: 'c371', sys: 'metro', free: { line: 'mrt-G_XBT-a', from: 0, to: 1 } });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const key = 'railisland.drive.draft';
async function check(id) {
  const app = !'fgk'.includes(id), own = 'lm'.includes(id);
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, locale: 'zh-TW' });
  if (app) await ctx.addInitScript(() => {
    window.posts = [];
    window.RailRideHost = { post: m => top.posts.push(JSON.parse(m).type), drive: () => '{}' };
  });
  let p, f;
  const open = async (url = own ? depot : original, mine = train('甲')) => {
    await p?.close();
    p = await ctx.newPage();
    if (own) await p.addInitScript(t => { if (self === top) sessionStorage.setItem('railisland.drive.mine', t); }, JSON.stringify(mine));
    p.on('pageerror', e => console.warn(e.message));
    await p.goto(url, { waitUntil: 'domcontentloaded' });
    f = p.frameLocator('iframe').first();
  };
  const tap = sel => f.locator(sel).first().tap();
  const state = async () => {
    await f.locator('.di, .ds-ask, #menuRoot h1, #menuGo, .dm-entries').first().waitFor();
    return f.locator('body').innerText().then(s => s.slice(0, 500));
  };
  const saved = async () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const go = async () => {
    const start = f.locator('.di:not(.out) .dm-go:enabled, [data-act=pause]').first();
    await start.waitFor();
    if (await f.locator('.di:not(.out)').count()) await tap('.di[data-state=ready] .dm-go');
    await f.locator('[data-act=pause]').waitFor();
    await p.waitForFunction(k => { const d = JSON.parse(localStorage.getItem(k)); return d?.how === 'on' && (d.run || d.config.free); }, key);
  };
  const menu = async () => {
    await tap('[data-act=pause]');
    await tap('[data-value=menu]');
    await tap('[data-value=menu]');
    await f.locator('.dm-entries, [data-task=jiji-meet]').first().waitFor();
  };
  try {
    console.log(id, '開始');
    await open(own ? depot : app ? original : id === 'f' ? base + '?task=pingxi-meet' : 'http://127.0.0.1:9931/drive/manifest.webmanifest');
    if ('gk'.includes(id)) await p.goto(base + '?' + trip);
    if (id === 'f') await tap('#menuGo');
    await go();
    if (id === 'd') {
      await p.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.run?.trip.s > 1, key);
      const before = (await saved()).run.trip;
      await open();
      assert.match(await state(), /接著開！/);
      await go();
      const after = await p.evaluate(() => frames[0].Drive.trip.save());
      assert.ok(after.s >= before.s - 1 && after.s < before.s + 150 && after.t >= before.t);
      console.log('接回前後', before.s, after.s);
    } else if ('gk'.includes(id)) {
      await p.goBack();
      if (p.url().includes('wide.html')) await p.goBack();
      assert.ok(p.url().includes('manifest'));
      await p.goto(id === 'g' ? base : base + '?' + trip);
      assert.match(await state(), /剛才那趟還沒開完/);
    } else if (id === 'h') {
      await open(original.replace('sec=43200', 'sec=43000'));
      assert.doesNotMatch(await state(), /接著開|剛才那趟/);
      await go();
      assert.equal((await saved()).url.includes('sec=43000'), true);
    } else {
      await menu();
      if (id === 'e') {
        await f.getByText('回地圖', { exact: true }).tap();
        await p.waitForFunction(() => posts.includes('back'));
        await open();
        assert.doesNotMatch(await state(), /接著開|剛才那趟/);
        await go();
        assert.equal((await saved()).config.dirId, 'mrt-G_XBT-a');
      } else if (id === 'c') {
        await open();
        await f.locator('.dm-entries').waitFor();
        assert.equal(await f.locator('.di').count(), 0);
      } else if (id === 'l') {
        // 開完回到選單就滑掉 App。再從機務段開，同一列、別列都要到那列車的出發頁
        for (const name of ['甲', '乙']) {
          await open(depot, train(name));
          assert.match(await state(), new RegExp(name + '號'));
          assert.equal(await f.locator('.di').count(), 1);
          if (name === '甲') { await go(); await menu(); }
        }
      } else if ('fijm'.includes(id)) {
        if (id !== 'f') await tap('.dm-entries button:nth-child(2)'); // 從任務進來的，回選單就在任務清單
        await tap('[data-task=jiji-meet]');
        await tap('#menuGo');
        if (id === 'j') await f.locator('.di[data-state=wait], .ds-loading').first().waitFor();
        else {
          await go();
          assert.equal((await saved()).config.missionId, 'jiji-meet');
        }
        if (app) {
          await open();
          const text = await state();
          assert.doesNotMatch(text, /剛才那趟還沒開完/);
          if ('im'.includes(id)) assert.match(text, /接著開！/);
          else assert.equal(await f.locator('.di').count(), 1);
        } else {
          await p.reload();
          assert.match(await state(), /接著開！/);
        }
        await go();
        assert.equal((await saved()).config.missionId, 'jiji-meet');
      } else {
        await tap('.dm-play:not([data-catchup]):not([data-rank])');
        await tap('[data-scene=roam]');
        await tap('#menuGo');
        if (id === 'a') {
          await go();
          assert.equal((await saved()).config.free, 'roam');
          assert.equal((await saved()).run, null);
        } else await f.locator('.di[data-state=wait], .ds-loading').first().waitFor();
        await open();
        assert.match(await state(), /一直開/);
        await f.locator('#menuGo').waitFor();
      }
    }
    console.log(id, '通過');
  } catch (e) {
    console.error(id, await f.locator('body').innerText().then(s => s.slice(0, 350)).catch(() => ''), e);
    process.exitCode = 1;
  } finally { await ctx.close(); }
}
try { for (const id of process.argv[2] || 'abcdefghijklm') await check(id); } finally { await browser.close(); }
