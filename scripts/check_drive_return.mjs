// 先開 node scripts/drive_preview.mjs 9931。每次重建 App 的頁面都不沿用 sessionStorage。
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const base = 'http://127.0.0.1:9931/drive/wide.html', trip = 'line=mrt-G_XBT-a&stop=0&sec=43200';
const original = base + '?app=1&home=map&' + trip;
// 從機務段開自製列車（l、m）：網址每次都一樣，App 開頁前把票放進 sessionStorage
const depot = base + '?app=1&home=depot&mine=1', train = (id) => ({ id, name: id + '號', modelId: 'c371', sys: 'metro', free: { line: 'mrt-G_XBT-a', from: 0, to: 1 } });
// 接回來、第一格還沒開始就又離開，上次存的位置要留著；開過之後給不出位置（到終點了）才清掉
{
  const box = new Map(), key = 'railisland.drive.draft', run = (t) => ({ trip: { t, s: 5 }, sign: 'x' });
  Object.assign(globalThis, { localStorage: { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) }, location: { search: '?a' } });
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
  box.set(key, JSON.stringify({ config: {}, run: run(900), url: '?a', at: Date.now(), how: 'on', since: 100 }));
  const draft = await import('../drive/core/draft.js'), kept = () => JSON.parse(box.get(key)).run;
  assert.ok(draft.long(await draft.take()));
  draft.begin({}, draft.retry().resume);
  draft.save(() => null, 'left');
  assert.equal(kept().trip.t, 900);
  draft.save(() => run(950)); assert.equal(kept().trip.t, 950);
  draft.save(() => null); assert.equal(kept(), null);
  draft.begin({}); draft.save(() => run(10)); assert.ok(!draft.long(draft.last()));
}
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const key = 'railisland.drive.draft';
async function check(id) {
  const app = !'fgko'.includes(id), own = 'lm'.includes(id);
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
    if ('gko'.includes(id)) await p.goto(base + '?' + trip);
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
    } else if (id === 'n') {
      // 開了一陣子被關掉，回地圖點了別班車：先問，兩個答案都要照做
      const aged = () => p.evaluate(k => { const d = JSON.parse(localStorage.getItem(k)); d.since -= 200; localStorage.setItem(k, JSON.stringify(d)); return d.run.trip; }, key);
      await p.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.run?.trip.s > 1, key);
      const other = original.replace('sec=43200', 'sec=45000');
      await p.close({ runBeforeUnload: false });
      p = await ctx.newPage(); await p.goto(base.replace('wide.html', 'manifest.webmanifest'));
      const before = await aged();
      await open(other);
      assert.match(await state(), /剛才那趟還沒開完/);
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/ask-other.png' });
      await tap('.ds-ask [data-value=true]');
      await go();
      const after = await p.evaluate(() => frames[0].Drive.trip.save());
      assert.ok(after.k === before.k && after.t >= before.t && after.t < before.t + 60, `接回 ${before.t} → ${after.t}`);
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/resumed.png' });
      await p.close({ runBeforeUnload: false });
      p = await ctx.newPage(); await p.goto(base.replace('wide.html', 'manifest.webmanifest'));
      await aged();
      await open(original.replace('sec=43200', 'sec=46000'));
      assert.match(await state(), /剛才那趟還沒開完/);
      await tap('.ds-ask [data-value=false]');
      await go();
      assert.equal((await saved()).url.includes('sec=46000'), true);
    } else if (id === 'o') {
      // 舊分頁留在背景，新分頁開的那趟也要存得到。無視窗的瀏覽器不會把分頁當成背景，這裡自己標
      const old = p;
      await old.evaluate(() => { for (const w of [window, frames[0]]) { Object.defineProperty(w.document, 'hidden', { get: () => true }); w.document.dispatchEvent(new w.Event('visibilitychange')); } });
      p = await ctx.newPage(); f = p.frameLocator('iframe').first();
      await p.goto(base + '?' + trip.replace('sec=43200', 'sec=47000'), { waitUntil: 'domcontentloaded' });
      await f.locator('.di[data-state=ready] .dm-go').tap();
      await p.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.url.includes('sec=47000') && JSON.parse(localStorage.getItem(k)).run, key);
      await p.close({ runBeforeUnload: false }); await old.close();
      p = await ctx.newPage(); f = p.frameLocator('iframe').first();
      await p.goto(base + '?' + trip.replace('sec=43200', 'sec=47000'), { waitUntil: 'domcontentloaded' });
      assert.match(await state(), /接著開|剛才那趟/);
    } else if (id === 'p') {
      // 資料更新過、位置對不上的：說一聲再從頭開
      await p.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.run?.trip.s > 1, key);
      await p.close({ runBeforeUnload: false });
      p = await ctx.newPage(); await p.goto(base.replace('wide.html', 'manifest.webmanifest'));
      await p.evaluate(k => { const d = JSON.parse(localStorage.getItem(k)); d.run.sign = '舊的'; localStorage.setItem(k, JSON.stringify(d)); }, key);
      await open();
      await f.getByText('路線資料更新了').first().waitFor();
      await go();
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
try { for (const id of process.argv[2] || 'abcdefghijklmnop') await check(id); } finally { await browser.close(); }
