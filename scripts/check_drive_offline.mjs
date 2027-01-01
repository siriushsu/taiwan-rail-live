// 「下載整條線」：下載 → 把網站關掉 → 重開 → 坐進駕駛座，看還有誰來要檔。少一個檔，玩家沒網路時就開不起來，連著線的時候看不出來。
//   node scripts/check_drive_offline.mjs [--webkit]
// 說漏了哪些，就 node scripts/build_line_offline.mjs --add <那些路徑>。沿線的圖磚整批換過版的話，要照 build_line_offline.mjs 檔頭重錄。
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium, webkit, devices} from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), LINES = JSON.parse(fs.readFileSync(path.join(ROOT, 'drive/data/offline/index.json'), 'utf8'));
const LIVE = /^\/(api\/|drive\/data\/offline\/index\.json|drive-offline-sw\.js|favicon\.ico)/;   // 本來就要即時的，斷網時拿不到沒關係
const port = await new Promise(done => { const s = http.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => done(p)); }); });
const site = spawn('node', ['--no-warnings', path.join(ROOT, 'scripts/drive_preview.mjs'), port], {cwd:ROOT, stdio:['ignore', 'pipe', 'inherit']}), missing = new Set(), failed = [];
await new Promise((done, no) => { site.stdout.on('data', d => /^試玩站/m.test(d) && done()); site.on('exit', c => no(new Error(`試玩站開不起來 ${c}`))); });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drive-offline-')), doors = [];
const safari = process.argv.includes('--webkit');
const start = () => (safari ? webkit : chromium).launchPersistentContext(dir, {
  ...devices[safari ? 'iPhone 13' : 'Pixel 7'], ...(safari ? {} : {channel:'chrome', args:['--mute-audio']}),
  headless:true, locale:'zh-TW', viewport:{width:390, height:844}, deviceScaleFactor:1,
});
let context = await start();
let page;
const game = () => page.frames().find(f => /\/drive\/(\?|$)/.test(f.url())) ?? page.mainFrame();
const seen = async (sel, ms = 60000) => { for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(200)) { const at = game().locator(sel).first(); if (await at.isVisible().catch(() => false)) return at; } throw new Error(`等不到 ${sel}`); };
const visit = async () => { await page?.close(); page = await context.newPage(); await page.goto(`http://127.0.0.1:${port}/drive/`); };
const card = id => `.dm-line:has([data-dir="${id}-a"]) .dm-offline`;
try {
  await visit();
  for (const id of Object.keys(LINES)) { await (await seen(`${card(id)} .dm-offline-get`)).tap(); await seen(`${card(id)}:not(:has(.dm-offline-get)):has(.dm-offline-bar[hidden])`, 240000); }
  // 下載按鈕只反映這次的記憶。重整後還要能讀回清單，關掉瀏覽器和伺服器再驗離線。
  await page.reload();
  for (const id of Object.keys(LINES)) await seen(`${card(id)}:has-text("已下載")`, 20000);
  await context.close();
  page = null;
  site.removeAllListeners('exit');
  await new Promise(done => { site.on('exit', done); site.kill(); });
  // WebKit 會先試連線再由 worker 回覆導覽。只認同一個完整網址、確實由 worker 成功交付的頁面。
  const navigations = new Set(), served = new Set();
  for (const p of [port, port + 1]) await new Promise(done => doors.push(http.createServer((q, a) => {
    const url = new URL(q.url, `http://127.0.0.1:${p}`);
    if (q.headers['sec-fetch-mode'] === 'navigate') navigations.add(url.href);
    else if (!LIVE.test(url.pathname)) missing.add(url.pathname);
    a.destroy();
  }).listen(p, '127.0.0.1', done)));
  context = await start();
  context.on('response', r => {
    if (r.request().isNavigationRequest() && r.ok() && r.fromServiceWorker()) served.add(r.url());
  });
  for (const id of Object.keys(LINES)) for (const direction of ['a', 'b']) {
    await visit();
    // 上一次進了駕駛座就會留下進度，回選單才能換方向。
    const first = await seen('.dm-offline-note, button:has-text("回選單")', 20000);
    if (await first.evaluate(el => el.tagName === 'BUTTON')) await first.tap();
    await seen('.dm-offline-note', 20000);
    await (await seen(`button[data-dir="${id}-${direction}"]`)).tap();
    await (await seen('#menuGo')).tap();
    await (await seen('.di .dm-go:enabled', 90000)).tap();
    await page.waitForTimeout(8000);
    const now = await game().evaluate(() => ({phase:window.Drive?.trip?.snap?.phase, errors:[...document.querySelectorAll('iframe')].map(f => f.contentWindow.stream45?.errors.length).find(n => n !== undefined)}));
    console.log(`${id}-${direction}  斷網坐進駕駛座：${now.phase}，沿線的圖 ${now.errors} 張出錯`);
    if (!now.phase || now.errors !== 0) failed.push(`${id}-${direction}`);
  }
  for (const url of navigations) if (!served.has(url)) missing.add(url);
} catch (e) { failed.push(e.message.split('\n')[0]); }
await Promise.race([context.close(), new Promise(done => setTimeout(done, 4000))]);
site.kill();
for (const d of doors) d.close();
fs.rmSync(dir, {recursive:true, force:true});
if (missing.size) console.error(`下載清單漏了 ${missing.size} 個檔：\n  ${[...missing].join('\n  ')}`);
if (failed.length) console.error(`斷網開不起來：${failed.join('、')}`);
process.exit(missing.size || failed.length ? 1 : 0);
