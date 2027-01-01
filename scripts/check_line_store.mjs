// 「下載整條線」的存放與換版，用只有兩個檔的假路線驗，幾秒就跑完；真的那條線由 check_drive_offline.mjs 驗。
//   node scripts/check_line_store.mjs        Chromium 和 WebKit 都跑，ENGINES=webkit 只跑一個
// 驗五件事：裝著舊 worker 的人換得到新版、全部刪掉再下載照樣能離線開、下載放在 IndexedDB 的人換了瀏覽器版本還在、
// Cache 寫不進去時改放 IndexedDB、刪掉時兩邊都清乾淨。
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {chromium, webkit} from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SW = '/drive-offline-sw.js';
const PAGE = '<!doctype html><title>假路線</title><script type="module">import * as o from "/drive/core/offline.js"; import "/drive/part.js"; await o.look(); window.o = o;</script>';
const PART = 'window.part = "齊";', sha = createHash('sha256').update(PART).digest('hex').slice(0, 16);
const LINE = {v:'1', cars:['x'], files:[['/drive/', 'page', PAGE.length], ['/drive/core/offline.js', 'code', 1], ['/drive/core/line-store.js', 'store', 1], ['/drive/part.js', sha, PART.length]]};
const FAKE = {'/drive/':PAGE, '/drive/part.js':PART, '/drive/data/offline/index.json':JSON.stringify({test:{v:'1', cars:['x'], small:9, full:9}})};
const body = name => FAKE[name] ?? fs.readFileSync(path.join(ROOT, name));
for (const f of LINE.files) if (!f[0].endsWith('/')) f[1] = createHash('sha256').update(body(f[0])).digest('hex').slice(0, 16);
FAKE['/drive/data/offline/test.json'] = JSON.stringify(LINE);

// worker：old 是改版前裝上的那種（沒有引用別的檔）。broken：Cache.put() 說好了卻沒存，Playwright 的 WebKit 就是這樣；throws：直接丟錯
const OLD = "self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));";
const MARK = "\nself.addEventListener('message', e => { if (e.data === 'which') e.source.postMessage('new'); });";
const spoil = {broken:'Cache.prototype.put = async () => {};', throws:"Cache.prototype.put = async () => { throw new TypeError('不給寫'); };"};
let bad = 0;
async function site(cache) {
  const at = {old:false, cache, up:true}, server = http.createServer((q, a) => {
    const {pathname} = new URL(q.url, 'http://x');
    if (!at.up) return a.destroy();
    try {
      const text = pathname === SW ? at.old ? OLD : (spoil[at.cache] ?? '') + body(SW) + MARK : body(pathname);
      a.setHeader('content-type', /\.m?js$/.test(pathname) ? 'text/javascript' : /\.json$/.test(pathname) ? 'application/json' : 'text/html; charset=utf-8');
      a.setHeader('cache-control', 'no-store');
      a.end(text);
    } catch { a.writeHead(404).end(); }
  }).listen(0, '127.0.0.1');
  await new Promise(done => server.once('listening', done));
  at.url = `http://127.0.0.1:${server.address().port}/drive/`;
  at.close = () => { server.close(); server.closeAllConnections(); };
  return at;
}

for (const [name, engine] of Object.entries({chromium, webkit}).filter(([n]) => (process.env.ENGINES ?? 'chromium,webkit').includes(n))) {
  const ok = (what, pass, more = '') => { if (!pass) bad++; console.log(`${pass ? '✓' : '✗'} [${name}] ${what}${pass ? '' : `　${JSON.stringify(more)}`}`); };
  // 每件事都用全新的瀏覽器資料夾
  const rounds = [], fresh = (how, run) => rounds.push((async () => {
    const at = await site(how);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'line-store-')), open = () => engine.launchPersistentContext(dir, {headless:true, ...(name === 'chromium' && {channel:'chrome'})});
    let context = await open(), page;
    const visit = async (ms = 15000) => {
      page = await context.newPage();
      if (spoil[at.cache]) await page.addInitScript(spoil[at.cache]);
      await page.goto(at.url).catch(() => {});
      await page.waitForFunction(() => window.o && window.part, null, {timeout:ms}).catch(() => {});
      return page;
    };
    const restart = async () => { await context.close(); context = await open(); return visit(); };
    try { await run({at, visit, restart}); } catch (e) { ok(`${how} 這一輪跑完`, false, e.message.split('\n')[0]); }
    at.up = true;
    await Promise.race([context.close(), new Promise(done => setTimeout(done, 4000))]);
    fs.rmSync(dir, {recursive:true, force:true});
    at.close();
  })());
  const how = page => page.evaluate(() => window.o?.stateOf('test-a')?.how ?? null);
  const load = page => page.evaluate(async () => { await window.o.download('test-a'); return [window.o.stateOf('test-a').how, window.o.stateOf('test-a').error]; });
  const rows = page => page.evaluate(() => new Promise((done, no) => { const r = indexedDB.open('railisland-lines', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onerror = () => no(r.error); r.onsuccess = () => { const all = r.result.transaction('files').objectStore('files').getAllKeys(); all.onsuccess = () => { r.result.close(); done(all.result.length); }; }; }));
  const which = page => page.evaluate(() => new Promise(done => { navigator.serviceWorker.onmessage = e => done(e.data); navigator.serviceWorker.startMessages(); navigator.serviceWorker.controller?.postMessage('which'); setTimeout(() => done('沒有回答'), 3000); }));

  fresh('fine', async ({at, visit}) => {
    at.old = true;
    let page = await visit();
    await page.evaluate(async sw => { await navigator.serviceWorker.register(sw, {scope:'/drive/'}); await navigator.serviceWorker.ready; }, SW);
    at.old = false;
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration('/drive/')).update().catch(() => {}); });
    await page.waitForTimeout(1500);
    page = await visit();
    ok('裝著舊 worker 的人，不重新下載也換得到新的 worker', await which(page) === 'new', await which(page));
  });

  fresh('fine', async ({at, visit, restart}) => {
    let page = await visit();
    const first = await load(page);
    ok('下載完成', first[0] === 'done', first);
    page = await visit();                                     // 這一頁由 worker 接手，worker 手上已經開著存放的地方
    await page.evaluate(() => window.o.remove('test-a'));
    ok('全部刪掉後兩邊都沒有留下東西', await page.evaluate(() => caches.has('railisland-lines')) === false && await rows(page) === 0);
    page = await visit();
    ok('刪光以後連著網路照樣開，也沒有再留下東西', await how(page) === 'get' && await page.evaluate(() => caches.has('railisland-lines')) === false, await how(page));
    await load(page);
    await page.evaluate(() => window.o.remove('test-a'));
    const second = await load(page);
    at.up = false;
    page = await visit();
    ok('刪掉馬上再下載，斷網照樣開得起來', second[0] === 'done' && await how(page) === 'done', [second, await how(page)]);
    page = await restart();
    ok('關掉瀏覽器重開，斷網照樣開得起來', await how(page) === 'done', await how(page));
  });

  for (const kind of ['broken', 'throws']) fresh(kind, async ({at, visit, restart}) => {
    let page = await visit();
    const got = await load(page), stored = await rows(page);
    ok(`Cache ${kind === 'broken' ? '存不住' : '不給寫'}時改放 IndexedDB`, got[0] === 'done' && stored > LINE.files.length, [got, stored]);
    at.up = false;
    page = await restart();
    ok('放在 IndexedDB 的下載，斷網重開照樣開得起來', await how(page) === 'done', await how(page));
    if (name === 'webkit') return;                            // Playwright 的 WebKit 修不好，下面只在 Chromium 驗
    at.up = true; at.cache = 'fine';
    page = await visit();
    ok('Cache 後來好了，原本的下載還在', await how(page) === 'done', await how(page));
    await page.evaluate(() => window.o.remove('test-a'));
    ok('刪掉時兩邊都清乾淨', await page.evaluate(() => caches.has('railisland-lines')) === false && await rows(page) === 0, await rows(page));
  });
  await Promise.all(rounds);
}
if (bad) console.error(`${bad} 項沒過`);
process.exit(bad ? 1 : 0);
