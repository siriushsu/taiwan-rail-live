// 「下載整條線」：下載 → 把網站關掉 → 重開 → 坐進駕駛座，看還有誰來要檔。少一個檔，玩家沒網路時就開不起來，連著線的時候看不出來。
//   node scripts/check_drive_offline.mjs
// 說漏了哪些，就 node scripts/build_line_offline.mjs --add <那些路徑>。沿線的圖磚整批換過版的話，要照 build_line_offline.mjs 檔頭重錄。
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), LINES = JSON.parse(fs.readFileSync(path.join(ROOT, 'drive/data/offline/index.json'), 'utf8'));
const LIVE = /^\/(api\/|drive\/data\/offline\/index\.json|drive-offline-sw\.js|favicon\.ico)/;   // 本來就要即時的，斷網時拿不到沒關係
const port = await new Promise(done => { const s = http.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => done(p)); }); });
const site = spawn('node', ['--no-warnings', path.join(ROOT, 'scripts/drive_preview.mjs'), port], {cwd:ROOT, stdio:['ignore', 'pipe', 'inherit']}), missing = new Set(), failed = [];
await new Promise((done, no) => { site.stdout.on('data', d => /^試玩站/m.test(d) && done()); site.on('exit', c => no(new Error(`試玩站開不起來 ${c}`))); });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drive-offline-')), doors = [];
const context = await chromium.launchPersistentContext(dir, {channel:'chrome', headless:true, locale:'zh-TW', viewport:{width:390, height:844}, isMobile:true, hasTouch:true, args:['--mute-audio']});
let page;
const game = () => page.frames().find(f => /\/drive\/(\?|$)/.test(f.url())) ?? page.mainFrame();
const seen = async (sel, ms = 60000) => { for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(200)) { const at = game().locator(sel).first(); if (await at.isVisible().catch(() => false)) return at; } throw new Error(`等不到 ${sel}`); };
const visit = async () => { await page?.close(); page = await context.newPage(); await page.goto(`http://127.0.0.1:${port}/drive/`); };
const card = id => `.dm-line:has([data-dir="${id}-a"]) .dm-offline`;
try {
  await visit();
  for (const id of Object.keys(LINES)) { await (await seen(`${card(id)} .dm-offline-get`)).click(); await seen(`${card(id)}:not(:has(.dm-offline-get)):has(.dm-offline-bar[hidden])`, 240000); }
  site.removeAllListeners('exit');
  await new Promise(done => { site.on('exit', done); site.kill(); });
  for (const p of [port, port + 1]) await new Promise(done => doors.push(http.createServer((q, a) => { const at = q.url.split('?')[0]; if (!LIVE.test(at)) missing.add(at); a.destroy(); }).listen(p, '127.0.0.1', done)));
  for (const id of Object.keys(LINES)) {
    await visit();
    await (await seen(`button[data-dir="${id}-a"]`)).click();
    await (await seen('#menuGo')).click();
    await (await seen('.di .dm-go:enabled', 90000)).click();
    await page.waitForTimeout(8000);
    const now = await game().evaluate(() => ({phase:window.Drive?.trip?.snap?.phase, errors:[...document.querySelectorAll('iframe')].map(f => f.contentWindow.stream45?.errors.length).find(n => n !== undefined)}));
    console.log(`${id}  斷網坐進駕駛座：${now.phase}，沿線的圖 ${now.errors} 張出錯`);
    if (!now.phase || now.errors !== 0) failed.push(id);
  }
} catch (e) { failed.push(e.message.split('\n')[0]); }
await Promise.race([context.close(), new Promise(done => setTimeout(done, 4000))]);
site.kill();
for (const d of doors) d.close();
fs.rmSync(dir, {recursive:true, force:true});
if (missing.size) console.error(`下載清單漏了 ${missing.size} 個檔：\n  ${[...missing].join('\n  ')}`);
if (failed.length) console.error(`斷網開不起來：${failed.join('、')}`);
process.exit(missing.size || failed.length ? 1 : 0);
