// 記憶體較小的手機坐列車視角：換到只載一個系統的頁面、當掉後自動接回、下車回完整地圖（ride/entry.js 的 reopen、index.html 的 RIDE_LITE）。
// node scripts/verify_ride_relay.mjs [--only=字串,字串] [--chrome] [--sizes=393x700]
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v = '1'] = a.replace(/^--/, '').split('='); return [k, v]; }));
for (const k of Object.keys(args)) if (!['only', 'chrome', 'sizes'].includes(k)) { console.error('不認得的參數：' + k); process.exit(2); }
const only = args.only?.split(','), [width, height] = (args.sizes || '393x700').split('x').map(Number);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' };
const server = createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (p.startsWith('/api/')) return r.writeHead(503).end('{}');
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', ...(p === '/ride/relay/index.html' && { 'cross-origin-opener-policy': 'same-origin' }) });
  if (p === '/ride/explore.js') return r.end(fs.readFileSync(f, 'utf8').replace('const SIT=300;', 'const SIT=12;')); // 放空坐滿五分鐘才換車，測試不等那麼久
  fs.createReadStream(f).pipe(r);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const site = `http://127.0.0.1:${server.address().port}/`;
const browser = args.chrome ? await chromium.launch({ channel: 'chrome', headless: true }) : await webkit.launch({ headless: true });
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const results = [];

const RIDE = 'trainmap-ride-relay', LIVE = 'trainmap-ride-quality-live', LITE = 'trainmap-ride-lite';
async function phone({ known = true, desk = false, keep } = {}) {
  const context = keep || await browser.newContext({ viewport: desk ? { width: 1280, height: 800 } : { width, height }, isMobile: !desk, hasTouch: !desk, deviceScaleFactor: desk ? 1 : 2, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
  if (!keep) {
    // 素材站只允許正式網域跨來源讀取，本機由測試程式代抓
    await context.route('https://tiles.railisland.tw/**', async r => {
      try { const a = await r.fetch({ timeout: 20000 }); await r.fulfill({ response: a, headers: { ...a.headers(), 'access-control-allow-origin': '*' } }); } catch { await r.abort().catch(() => {}); }
    });
    await context.addInitScript(([known, key]) => {
      if (window !== top || localStorage.getItem('trainmap-howto-seen')) return;
      localStorage.setItem('trainmap-howto-seen', '1');
      if (known) localStorage.setItem(key, String(Date.now() + 864e5));
    }, [known, LITE]);
  }
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => { if (!/due to access control checks/.test(e)) errors.push(String(e).slice(0, 200)); }); // WebKit 換頁時取消連線會丟這個
  return { context, page, errors };
}
const ready = page => page.waitForFunction(() => typeof state !== 'undefined' && state.ready && window.RideTransport && window.RideExplore && window.RideQuality, null, { timeout: 40000 });
const start = async (x, query = '?g=all&opening=0&t=10:00') => { await x.page.goto(site + query, { waitUntil: 'domcontentloaded' }); await ready(x.page); };
// 每條線挑一班離終點還遠的車
const follow = (page, line) => page.evaluate(async line => {
  setPlaying(true);
  const now = state.simSec;
  if (/_sched$/.test(line)) {
    const list = state.trains.filter(t => t.sys === line && !t.loop && !t.xmasSleigh && t.stops.length > 5 && t.stops[1].arrSec < now && t.stops.at(-2).arrSec > now + 900);
    if (!list.some(tr => (setFollow(tr, false, false, { keepNow: true }), RideTransport.canEnter()))) throw Error(`${line} 這個時刻的 ${list.length} 班都不能搭`);
    state.followStartEff = state.followTrain.stops[0].depSec; // 當作從起站就跟著，到終點該蓋完乘章
  } else {
    const ln = [...state.lines || [], ...state.decoLines || []].find(l => l.id === line), tr = ln._tt.find(t => t[1] < now - 200 && t.at(-1) > now + 900);
    setFreqFollow({ ln, tr });
  }
  M.raw.jumpTo({ zoom: 14.2, pitch: 40, bearing: 30 });
  await new Promise(ok => setTimeout(ok, 600));
}, line);
const look = page => page.evaluate(() => {
  const f = state.freqFollow, tr = state.followTrain, s = window.RideTransport.snapshot(), m = M.raw;
  return { train: tr ? tr.sys + '/' + tr.train : f ? (f.ln?.id || f.lineId) + '/' + (f.tr ? freqTripKey(f.ln, f.tr) : f.vehicleId) : '', sec: state.simSec, riding: !!s?.ready, label: s?.label || '', lite: RIDE_LITE,
    stamp: !tr || state.followStartEff <= tr.stops[0].depSec + 60 && !state.followTimeJumped,
    systems: state.systems.map(x => x.id).join(','), group: state.group, sel: [...(state.mode === 'sched' ? state.schedSel : state.freqSel) || []].sort().join(','),
    camera: [m.getZoom(), m.getPitch(), m.getBearing()].map(v => Math.round(v)).join('/'), cover: document.documentElement.classList.contains('ride-cover'), ambient: !!state.ambient, remembered: RideQuality.lite, url: location.pathname + location.search,
    crashed: (JSON.parse(localStorage.getItem('trainmap-ride-quality-auto'))?.until || 0) > Date.now() + 8 * 864e5, // 當掉記一個月，跑得慢只記七天
    toast: document.getElementById('toasts')?.textContent || '' };
});
const riding = (page, ms = 40000) => page.waitForFunction(() => { const s = window.RideTransport?.snapshot?.(); return s?.ready && !document.documentElement.classList.contains('ride-cover'); }, null, { timeout: ms, polling: 100 });
const press = page => page.evaluate(() => { RideTransport.enter(); });
const paged = async (page, act) => { // 做一件會換頁的事，等回到地圖頁
  await page.evaluate(() => { window.__old = true; });
  await act();
  await page.waitForFunction(() => !window.__old && typeof state !== 'undefined' && window.RideTransport, null, { timeout: 40000, polling: 100 });
  await ready(page);
};
const back = page => paged(page, () => page.evaluate(() => { document.getElementById('en1Back').click(); }));
const settled = async (page, train) => { await page.waitForFunction(() => state.followTrain || state.freqFollow, null, { timeout: 20000 }).catch(() => {}); await sleep(500); const v = await look(page); return [v, v.train === train && !v.lite && !v.riding && !v.cover]; };
async function check(name, run) {
  if (only && !only.some(o => name.includes(o))) return;
  const t0 = performance.now(), bad = [];
  let x;
  const want = (ok, say) => { if (!ok) bad.push(say); };
  try { x = await run(want); } catch (e) { bad.push(String(e).split('\n')[0].slice(0, 200)); }
  if (x?.errors.length) bad.push(x.errors.slice(0, 2).join(' | '));
  await Promise.race([x?.context.close(), sleep(3000)]);
  results.push(!bad.length);
  console.log(`${bad.length ? '✗' : '✓'} ${name}　${((performance.now() - t0) / 1000).toFixed(1)}s　${bad.join('；')}`);
}

for (const [line, sys] of [['KR', 'krtc'], ['tra_sched', 'tra_sched'], ['thsr_sched', 'thsr_sched'], ['afr_sched', 'afr_sched'], ['BL', 'mrt'], ['A', 'tymc']])
  await check(`記過的手機坐 ${line}：換到只載這個系統的頁面，下車回原來的地圖`, async want => {
    const x = await phone(), { page } = x;
    await start(x); await follow(page, line);
    const before = await look(page);
    await paged(page, () => press(page)); await riding(page);
    const on = await look(page);
    want(on.lite && on.systems === sys, `載了 ${on.systems}`);
    want(!/_sched$/.test(line) || !on.stamp, '只載一個系統的頁面不該蓋完乘章');
    want(on.train === before.train, `上車是 ${before.train}，坐到 ${on.train}`);
    want(Math.abs(on.sec - before.sec) < 60, `時刻差 ${Math.round(on.sec - before.sec)} 秒`);
    await back(page);
    const [home, same] = await settled(page, before.train);
    want(same && !home.crashed, `回來是 ${JSON.stringify(home)}`);
    for (const k of ['systems', 'group', 'sel', 'camera', 'url', 'stamp']) want(home[k] === before[k], `${k}：${before[k]} → ${home[k]}`);
    return x;
  });

await check('第一次坐就當掉：重開後自動接回同一班', async want => {
  const x = await phone({ known: false }), { page } = x;
  await start(x); await follow(page, 'KR');
  const before = await look(page);
  await press(page); await riding(page);
  want(!(await look(page)).lite, '第一次不該換頁');
  const kept = await page.evaluate(keys => keys.map(k => [k, sessionStorage.getItem(k)]), [RIDE, LIVE]);
  await page.close();
  const y = await phone({ keep: x.context });
  await y.page.addInitScript(kept => { if (window === top && !sessionStorage.getItem('test-once')) { sessionStorage.setItem('test-once', '1'); for (const [k, v] of kept) sessionStorage.setItem(k, v); } }, kept);
  await start(y); await riding(y.page);
  const on = await look(y.page);
  want(on.lite && on.remembered && on.train === before.train, JSON.stringify(on));
  await back(y.page);
  want((await settled(y.page, before.train))[1], '下車後沒跟回同一班');
  return y;
});

await check('正常下車後重新整理，就是一般的地圖', async want => {
  const x = await phone({ known: false }), { page } = x;
  await start(x); await follow(page, 'KR');
  await press(page); await riding(page);
  await page.evaluate(() => { document.getElementById('en1Back').click(); }); await sleep(1500);
  await page.reload(); await ready(page); await sleep(1500);
  const v = await look(page);
  want(!v.lite && !v.riding && !v.remembered, JSON.stringify(v));
  return x;
});

for (const [name, act] of [['指定路線', () => { RideExplore.arrive({ key: 'thsr-main-a' }); }], ['放空', async () => {
  // 下一班一定抽到高鐵，再走到終點讓它自動換
  const thsr = RideGuide.list.find(i => i.sys === 'thsr_sched'); Object.defineProperty(RideGuide, 'list', { value: [thsr] });
  setAmbientStyle('train'); setAmbient(true);
  RideTransport.seek(RideTransport.snapshot().end - 4);
}]])
  await check(`車窗裡換到別的系統（${name}）`, async want => {
    const x = await phone(), { page } = x;
    await start(x); await follow(page, 'KR');
    const before = await look(page);
    await paged(page, () => press(page)); await riding(page);
    await paged(page, () => page.evaluate(act));
    await riding(page);
    const on = await look(page);
    want(on.lite && on.systems === 'thsr_sched' && on.train.startsWith('thsr_sched/') && !on.crashed, JSON.stringify(on));
    want(on.ambient === (name === '放空'), '放空狀態不對');
    if (name === '放空') { await page.evaluate(() => setAmbient(false, true)); want((await look(page)).train === on.train, '停止放空後應該還坐在同一班車上'); }
    await back(page);
    // 放空換來的車不是他選的，回地圖要回到放空前跟的那一班
    const [home, same] = await settled(page, name === '放空' ? before.train : on.train);
    want(same && home.group === (name === '放空' ? before.group : 'all'), JSON.stringify(home));
    return x;
  });

const awake = page => page.evaluate(() => window.__awake);
await check('電腦放空：下一班備好才換、座位不變、不露出黑畫面，離開回到原來的樣子', async want => {
  const x = await phone({ desk: true }), { page } = x;
  await page.addInitScript(() => { window.__awake = 0; Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { window.__awake++; let on = true; return { addEventListener() {}, release: async () => { if (on) { on = false; window.__awake--; } } }; } } }); });
  await start(x); await follow(page, 'tra_sched');
  const more = () => page.evaluate(() => ({ ...(({ lng, lat }) => ({ lng: +lng.toFixed(3), lat: +lat.toFixed(3) }))(M.raw.getCenter()), speed: state.speedMult, live: !!state.clockAtNow, style: state.ambientStyle, playing: state.playing }));
  await page.evaluate(() => setAmbientStyle('follow'));
  const before = await look(page), plain = await more();
  want(await awake(page) === 0, '在地圖上不該擋鎖螢幕');
  await press(page); await riding(page);
  await page.evaluate(() => document.querySelector('#en1Ride.show iframe').contentWindow.views19.select('salon')); await sleep(2500);
  want(await awake(page) === 1, '坐在車上要擋住鎖螢幕');
  await page.click('#rxZen');
  want((await look(page)).ambient, '放空沒開');
  await page.evaluate(() => { window.__seen = []; let was = RideTransport.snapshot().frame;
    setInterval(() => { const s = RideTransport.snapshot(), c = document.querySelector('.rx-last'); if (s?.ready) was = s.frame; __seen.push([Math.round(performance.now()), !!s?.ready, c ? +getComputedStyle(c).opacity : 0, c?.innerText || '', was?.isConnected ? +getComputedStyle(was).opacity : 0]); }, 50); });
  // 坐滿時間、備好下一班之後，走到下一站停好才換
  await sleep(14000);
  await page.waitForFunction(() => [...document.querySelectorAll('#en1Ride iframe.next')].length, null, { timeout: 60000 }).catch(() => want(false, '沒有在背後備下一班'));
  want((await look(page)).train === before.train, '還沒到站就換車了');
  for (let i = 0; i < 6 && (await look(page)).train === before.train; i++) {
    await page.evaluate(() => { const s = RideTransport.snapshot(), n = s.stops.find(q => q.stop && q.arr > s.sec + 2); if (n) return RideTransport.seek(n.arr - 3); });
    await page.waitForFunction(t => (state.followTrain ? state.followTrain.sys + '/' + state.followTrain.train : 'metro') !== t, before.train, { timeout: 25000 }).catch(() => {});
  }
  await riding(page); await sleep(4000);
  const on = await look(page), seen = await page.evaluate(() => __seen), view = await page.evaluate(() => { const v = document.querySelector('#en1Ride.show iframe').contentWindow.views19; return v.choice || v.current; });
  want(on.train !== before.train && on.ambient, `沒換車：${JSON.stringify(on)}`);
  want(view === 'salon', `座位變成 ${view}`);
  const bare = seen.filter(s => !s[1] && s[2] < .9), cover = seen.filter(s => s[2] > .5);
  want(bare.length * 50 < 700, `換車時有 ${bare.length * 50} 毫秒既沒車窗也沒定格`);
  want(cover.length && /→/.test(cover.at(-1)[3]), '定格上沒寫下一班去哪');
  console.log(`   換車：定格 ${((cover.at(-1)?.[0] - cover[0]?.[0]) / 1000).toFixed(1)} 秒，${cover.at(-1)?.[3].replace(/\n+/g, '｜')}`);
  want(await awake(page) === 1, '換車後鎖螢幕沒擋住');
  await page.evaluate(() => { const w = document.querySelector('#en1Ride.show iframe').contentWindow; w.document.body.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true })); }); await sleep(600);
  want(await page.textContent('#zenOff') === '離開放空', '鈕上的字');
  await page.mouse.move(300, 200); await sleep(700); await page.click('#zenOff'); await sleep(1500);
  const off = await look(page); want(!off.ambient && off.riding && off.train === on.train, `停止放空後：${JSON.stringify(off)}`);
  await page.evaluate(() => { document.getElementById('en1Back').click(); });
  await page.waitForFunction(() => !RideTransport.snapshot() && !document.querySelector('#en1Ride.on'), null, { timeout: 20000 }); await sleep(2500);
  const home = await look(page), last = await more();
  want(home.train === before.train, `回地圖跟的是 ${home.train}，原本是 ${before.train}`);
  want(home.camera === before.camera, `鏡頭 ${before.camera} → ${home.camera}`);
  for (const k of ['speed', 'live', 'style', 'playing']) want(last[k] === plain[k], `${k}：${plain[k]} → ${last[k]}`);
  want(await awake(page) === 0, '回地圖後還擋著鎖螢幕');
  return x;
});
await check('地圖放空（群車）：離開後時鐘、跟的車、鏡頭都回到原來的樣子', async want => {
  const x = await phone({ desk: true }), { page } = x;
  await start(x, '?g=all&opening=0'); await follow(page, 'tra_sched');
  const more = () => page.evaluate(() => ({ speed: state.speedMult, live: !!state.clockAtNow, playing: state.playing, off: Math.round(state.simSec - nowSecOfDay()) }));
  await page.evaluate(() => { jumpToNow(); setAmbientStyle('hotspot'); }); await sleep(1500);
  const before = await look(page), plain = await more();
  await page.evaluate(() => setAmbient(true)); await sleep(9000);
  want((await more()).off !== plain.off || !(await look(page)).train, '放空應該會走快、不跟車');
  await page.evaluate(() => ZenMenu.leave()); await sleep(2500);
  const home = await look(page), last = await more();
  want(home.train === before.train, `跟的車 ${before.train} → ${home.train}`); want(home.camera === before.camera, `鏡頭 ${before.camera} → ${home.camera}`);
  want(last.live === plain.live && last.speed === plain.speed && Math.abs(last.off - plain.off) < 3, `${JSON.stringify(plain)} → ${JSON.stringify(last)}`);
  return x;
});

await check('車窗載不進來：回完整地圖並說明，仍跟著同一班', async want => {
  const x = await phone(), { page } = x;
  await start(x); await follow(page, 'KR');
  const before = await look(page);
  await x.context.route(/\/ride\/(tra|all)?\/?view\//, r => r.abort());
  await page.evaluate(() => { window.__first = true; });
  await press(page);
  await page.waitForFunction(() => !window.__first && typeof RIDE_LITE !== 'undefined' && !RIDE_LITE && typeof state !== 'undefined' && state.ready, null, { timeout: 60000, polling: 100 });
  const [home, same] = await settled(page, before.train);
  want(same && /暫時無法載入/.test(home.toast), JSON.stringify(home));
  return x;
});

for (const wait of [0, 20, 40]) await check(`等車窗時按取消（多等 ${wait} ms），就回完整地圖`, async want => { // 上車那條路每 50 ms 看一次，錯開幾種時機
  const x = await phone(), { page } = x;
  await start(x); await follow(page, 'KR');
  const before = await look(page);
  await x.context.route(/\/ride\/(tra|all)?\/?view\//, () => {}); // 一直不回應
  await paged(page, () => press(page));
  await page.waitForSelector('#en1Cancel', { state: 'visible', timeout: 20000 });
  await paged(page, () => page.evaluate(ms => { setTimeout(() => document.getElementById('en1Cancel').click(), ms); }, wait));
  const [home, same] = await settled(page, before.train);
  want(same && !/暫時無法載入/.test(home.toast), JSON.stringify(home));
  return x;
});

await check('上車時沒有網路：留在地圖並說明，連上後照常上車', async want => {
  const x = await phone(), { page } = x;
  await start(x); await follow(page, 'KR');
  const before = await look(page), cut = r => r.abort();
  await x.context.route('**/ride/relay/', cut);
  await press(page); await sleep(1500);
  const here = await look(page);
  want(!here.cover && !here.riding && here.train === before.train && /暫時無法載入/.test(here.toast), JSON.stringify(here));
  await x.context.unroute('**/ride/relay/', cut);
  await paged(page, () => press(page)); await riding(page);
  // 下車時沒有網路：等連上再換
  await x.context.route('**/ride/relay/', cut);
  await page.evaluate(() => { window.__here = true; document.getElementById('en1Back').click(); }); await sleep(3000);
  want(await page.evaluate(() => window.__here && document.documentElement.dataset.ride === '回地圖'), '下車沒有網路時不該離開');
  await x.context.unroute('**/ride/relay/', cut);
  await page.waitForFunction(() => !window.__here && typeof state !== 'undefined' && state.ready, null, { timeout: 40000, polling: 100 });
  want((await settled(page, before.train))[1], '連上後沒回到同一班');
  return x;
});

await check('電腦不換頁', async want => {
  const x = await phone({ desk: true }), { page } = x;
  await start(x); await follow(page, 'KR');
  await press(page); await riding(page);
  want(!(await look(page)).lite, '電腦不該換頁');
  return x;
});

const ok = results.filter(Boolean).length;
console.log(`\n${ok}／${results.length} 通過`);
await Promise.race([browser.close(), sleep(3000)]);
process.exit(ok === results.length && ok ? 0 : 1);
