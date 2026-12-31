// 先開 node scripts/drive_preview.mjs 9931。由假 App 接到 turn 後改視窗大小和 safe。
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const tall = { width: 390, height: 844 }, wide = { width: 844, height: 390 };
const portrait = [47, 0, 34, 0], landscape = [0, 47, 21, 47], none = [0, 0, 0, 0];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
async function check(mode) {
  const app = mode !== 'web', turn = mode === 'native' || mode === 'fallback';
  const ctx = await browser.newContext({ viewport: tall, screen: tall, isMobile: true, hasTouch: true, locale: 'zh-TW' });
  await ctx.addInitScript(({ mode, app, turn, portrait }) => {
    if (self === top) {
      window.sent = [];
      window.reads = 0;
      window.swaps = [];
      new MutationObserver(() => {
        if (document.documentElement.classList.contains('turn')) swaps.push(performance.now());
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
    }
    if (!app) return;
    const data = { safe: portrait, ...(turn && { turn }) };
    const post = ({ type, on }) => top.sent.push({ key: type === 'turn' ? 'turn-' + on : type, at: top.performance.now() });
    if (mode === 'native') {
      window.RAIL_DRIVE = data;
      window.webkit = { messageHandlers: { railRide: { postMessage: post } } };
    } else window.RailRideHost = { post: raw => post(JSON.parse(raw)), drive: () => JSON.stringify(++top.reads === 1 ? data : {}) };
  }, { mode, app, turn, portrait });
  const p = await ctx.newPage(), f = p.frameLocator('iframe').first(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await p.screenshot({ path: 'output/feedback-1230/shots/turn-' + mode + '-' + name + '.png' });
  };
  const checkFrame = async (css, safe) => {
    const got = await p.evaluate(() => {
      const style = getComputedStyle(frames[0].document.documentElement);
      const read = name => [...'trbl'].map(k => parseFloat(style.getPropertyValue('--' + name + '-' + k)));
      return [document.documentElement.classList.contains('turn'), read('rim'), read('sa'), frames[0].innerWidth, frames[0].innerHeight];
    });
    console.log(mode, JSON.stringify(got));
    const { width, height } = p.viewportSize();
    assert.deepEqual(got, [css, safe, safe, css ? height + 1 : width, css ? width : height]);
  };
  const messages = () => p.evaluate(() => sent.map(m => m.key).filter(k => /^(loaded|turn-|back)/.test(k)));
  await p.goto('http://127.0.0.1:9931/drive/wide.html' + (app ? '?app=1&home=map' : ''));
  const go = f.locator('.dr-tip-go').first();
  await go.waitFor();
  await checkFrame(false, app ? portrait : none);
  await shot('portrait');
  await go.tap();
  assert.deepEqual(await messages(), turn ? ['loaded', 'turn-true'] : app ? ['loaded'] : []);
  if (turn) await checkFrame(false, portrait);
  if (mode === 'fallback') {
    await p.waitForFunction(() => swaps.length);
    const delay = await p.evaluate(() => swaps[0] - sent.find(m => m.key === 'turn-true').at);
    console.log('等候轉向', delay, 'ms');
    assert.ok(delay >= 1499);
  }
  if (mode !== 'native') {
    await checkFrame(true, app ? [0, 34, 0, 47] : none);
    await shot('css');
  }
  await p.setViewportSize(wide);
  if (app) await p.evaluate(safe => RailDrive('safe', safe), landscape);
  await p.waitForFunction(() => frames[0].innerWidth === 844);
  await checkFrame(false, app ? landscape : none);
  if (mode === 'native') assert.deepEqual(await p.evaluate(() => swaps), []);
  await shot('landscape');
  await p.setViewportSize(tall);
  await p.reload();
  await f.locator('.dm-entries').first().waitFor();
  if (app && mode !== 'native') assert.equal(await p.evaluate(() => reads), 1, '開頁資料只能讀一次');
  assert.deepEqual(await messages(), turn ? ['loaded', 'turn-true'] : app ? ['loaded'] : []);
  if (turn) {
    assert.ok(await p.evaluate(() => swaps.every(at => at - sent.find(m => m.key === 'turn-true').at >= 1499)));
    await p.evaluate(() => { sideways.set(false); sideways.set(true); });
    assert.deepEqual(await messages(), ['loaded', 'turn-true', 'turn-false', 'turn-true']);
  }
  if (app) {
    await p.evaluate(() => RailDrive('back'));
    assert.deepEqual((await messages()).slice(-2), turn ? ['turn-false', 'back'] : ['loaded', 'back']);
  }
  if (turn) {
    // 手機已還原直向、舊畫面還在退場時，不能再被逾時的 CSS 轉回去。
    await p.waitForFunction(() => performance.now() - sent.findLast(m => m.key === 'turn-false').at > 1600);
    await checkFrame(false, portrait);
    assert.equal(await p.evaluate(() => localStorage.getItem('drive.sideways')), '1');
  } else await checkFrame(true, app ? [0, 34, 0, 47] : none);
  assert.deepEqual(errors, []);
  await ctx.close();
}
try { for (const mode of process.argv.length > 2 ? process.argv.slice(2) : ['native', 'fallback', 'old', 'web']) await check(mode); }
finally { await browser.close(); }
