// App 車窗頁（ride/app/）：同一個無視窗瀏覽器開兩頁。一頁是主頁地圖，扮演 App，把一班車的位置照 ride/app/map.js 檔首的格式送出；
// 另一頁是 App 內嵌的車窗頁。確認進得去、車窗跟地圖在同一站間、同一時刻，天氣鈕點得到，回地圖有通知。
// 最後是跟車卡的「開車」（網址帶 drive=1）：不進車窗，直接換到開車頁，接手同一款車、同一個地方。
// node scripts/verify_ride_app.mjs [--only=tra,sleigh,放空,車外,開車,hsr,afr,metro,live,R,KR,C,A,BL,KO] [--shots=資料夾] [--webkit] [--log] [--wide] [--turn] [--lang=en|ja|ko]
// --wide 橫拿進場；--turn 進場之後才轉向（直轉橫，加 --wide 是橫轉直），後面的檢查都用轉過去的那一邊。
// 帶 --lang 只驗上方那排字：每個視角都是譯文、不壓到「回地圖」，車內螢幕讀到的仍是中文原字。
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium, webkit } from 'playwright';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v = '1'] = a.replace(/^--/, '').split('='); return [k, v]; }));
for (const k of Object.keys(args)) if (!['only', 'shots', 'webkit', 'log', 'wide', 'turn', 'lang'].includes(k)) { console.error('不認得的參數：' + k); process.exit(2); }
execFileSync(process.execPath, [path.join(root, 'scripts/build_ride_app.mjs'), '--check'], { stdio: 'inherit' });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' };
const missing = new Set();
const server = createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (p.startsWith('/api/')) return r.writeHead(503).end('{}');
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { missing.add(p); return r.writeHead(404).end(); }
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const site = `http://127.0.0.1:${server.address().port}/`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 自己設計的車：塗裝和車體都要原樣交到開車頁
const OWN = { paint: { body: '#F1F2EF', band: '#3E9AA8' }, pattern: 0, no: '801', bare: false, body: { nose: 'arc', lamp: 'eye', win: 'ribbon', L: 9.6, cars: ['seat', 'dome'] } };

const browser = args.webkit ? await webkit.launch({ headless: true })
  : await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
let failed = 0;
// safe 依序是上、右、下、左
const tall = { view: { width: 393, height: 852 }, safe: [59, 0, 34, 0] }, wide = { view: { width: 852, height: 393 }, safe: [0, 59, 21, 59] };
const first = args.wide ? wide : tall, last = args.turn ? (args.wide ? tall : wide) : first;
let { view, safe } = first;
try {
  const context = await browser.newContext({ viewport: view, locale: 'zh-TW', timezoneId: 'Asia/Taipei', isMobile: !args.webkit, hasTouch: true, deviceScaleFactor: 2 });
  await context.route('https://**', r => r.abort());
  // 素材站只允許正式網域跨來源讀取，本機由測試程式代抓
  await context.route('https://tiles.railisland.tw/**', async r => {
    try { const a = await r.fetch({ timeout: 20000 }); await r.fulfill({ response: a, headers: { ...a.headers(), 'access-control-allow-origin': '*' } }); } catch { await r.abort().catch(() => {}); }
  });
  const map = await context.newPage();
  await map.addInitScript(() => { try { localStorage.setItem('trainmap-howto-seen', '1'); } catch {} });
  await map.goto(`${site}?g=all&opening=0&t=10:00&map=landscape&landscape=new`, { waitUntil: 'domcontentloaded' });
  await map.waitForFunction(() => typeof state !== 'undefined' && state.ready && window.S21Rail && window.RideFeed && window.railIslandPhysical?.protectTracks &&
    state.trains?.some(t => t.sys === 'tra_sched'), null, { timeout: 90000 });

  // 在主頁裡扮演 App。start 回傳開場包，next 回傳這一刻的曲線與行駛包
  await map.evaluate(OWN => {
    const day = () => String(state.wallDay || '');
    const base = () => ({ v: 2, simSec: state.simSec, rate: state.playing ? state.speedMult : 0, now: false });
    const trains = sys => state.trains.filter(t => t.sys === sys && !t.loop && !t._cancelled && !t.stops._prevNight && !isPlayTrain(t) &&
      t.stops[0].depSec < state.simSec - 900 && t.stops.at(-1).arrSec > state.simSec + 1800);
    const common = (tr, more) => ({ ...base(), sys: tr.sys, train: String(tr.train), title: trainDisplayNo(tr), date: tr._rday || day(), wallDay: day(),
      stops: tr.stops.map(s => ({ name: s.name, arr: s.arrSec, dep: s.depSec, stop: s.stop !== false, plannedDwell: !!s._plannedDwell })), ...more });
    const lines = () => [...(state.lines || []), ...(state.decoLines || [])];
    function metroOf(sys, id) {
      const ln = lines().find(l => l.id === id && freqSysIdOf(l) === sys), list = ln?._tt || [];
      const tr = list.find(t => t[1] < state.simSec - 200 && t.at(-1) > state.simSec + 400);
      return tr && { ln, tr };
    }
    const rideLap = (lap, sec) => sec + 86400 * Math.round(((lap.stops[0].arrSec + lap.stops.at(-1).arrSec) / 2 - sec) / 86400);
    const makers = {
      tra() {
        for (const tr of trains('tra_sched')) {
          if (!S21Trips.make(tr)) continue;
          const feed = RideFeed.open(tr);
          if (!feed) continue;
          for (let i = 0; i < 400 && !feed.prepare(20); i++);
          return { open: common(tr), next() { feed.work(10); const f = feed.packet(1, 4), p = trainPos(tr, state.simSec);
            return { step: { ...base(), self: { lat: p.lat, lon: p.lon, t: f.own.sec }, feed: f } }; } };
        }
      },
      // 今天跑到一半的那一趟；雪橇只有 12 月到 1/6 才有
      sleigh(out) {
        let tr = state.xmasSleigh.recs.find(r => r._sleighTrip.dep < state.simSec - 60 && r._sleighTrip.arr > state.simSec + 200) || state.xmasSleigh.recs[3], flat;
        if (out) for (const r of state.xmasSleigh.recs) {   // 地下段和山洞沒有車外可看，每天的路線又不同：挑平原上露天的一段
          const i = r.stops.findIndex((s, i, a) => a[i + 1] && [s, a[i + 1]].every(x => /^(桃園|內壢|中壢|彰化|花壇|員林|斗南|嘉義|新營|善化)$/.test(x.name)));
          if (i >= 0) { tr = r; flat = (r.stops[i].depSec + r.stops[i + 1].arrSec) / 2; break; }
        }
        if (!tr) return;
        const { day, n, dep, arr } = tr._sleighTrip;
        if (!(state.simSec > dep && state.simSec < arr - 200)) { state.clockAtNow = false; state.simSec = dep + (arr - dep) / 2; }
        if (flat) { state.clockAtNow = false; state.simSec = flat; }
        return { open: common(tr, { sleigh: { day, n } }), next() { const p = trainPos(tr, state.simSec); return { step: { ...base(), self: { lat: p.lat, lon: p.lon, t: state.simSec } } }; } };
      },
      // 山海號、平原號：App 送正在跑的那一程
      loop(no) {
        const tr = state.trains.find(t => t.sys === 'tra_sched' && String(t.train) === no), lap = tr && S21Loop.trip(tr);
        return lap && { open: common(tr, { stops: common(lap).stops }), next() { const p = trainPos(tr, state.simSec); return { step: { ...base(), self: { lat: p.lat, lon: p.lon, t: rideLap(lap, state.simSec) } } }; } };
      },
      // 自製列車：拿一班真車的停站表充當
      mine() {
        const tr = trains('tra_sched').find(t => S21Trips.make(t));
        return tr && { open: common(tr, { train: 'my:check', mine: { id: 'my:check', name: '晨跑', modelId: 'emu800', design: OWN } }), next() { const p = trainPos(tr, state.simSec); return { step: { ...base(), self: { lat: p.lat, lon: p.lon, t: state.simSec } } }; } };
      },
      hsr(out) {
        // 板橋以北整段在地下，沒有車外可看；驗車外要挑前後兩站都在地面上的班次
        const open = t => { const g = trainSeg(t, state.simSec); return g && [g.i, g.i + 1].every(i => t.stops[i] && !/^(板橋|[台臺]北|南港)$/.test(t.stops[i].name)); };
        const tr = trains('thsr_sched').find(t => S21HSR.map(t)?.frac > .15 && (!out || open(t))), line = tr.stops[0].segLn || state.trackLines.find(l => l.id === 'THSR');
        const at = sec => { const g = trainSeg(tr, sec); return g && g.i + (g.dwell ? 0 : g.f); };
        let last = -1e9;
        return { open: common(tr, { stations: line.stations.map(s => ({ name: s.name, d: s.d })) }), next() {
          const p = trainPos(tr, state.simSec), out = { step: { ...base(), self: { lat: p.lat, lon: p.lon, t: state.simSec } } };
          if (state.simSec - last > 20) { last = state.simSec; const points = []; for (let x = -5; x <= 60; x++) { const u = at(last + x); if (u != null) points.push([x, u]); } out.curve = { v: 2, simSec: last, points }; }
          return out;
        } };
      },
      afr() {
        const tr = trains('afr_sched').find(t => S21Rail.map(t));
        return tr && { open: common(tr), next() { const p = trainPos(tr, state.simSec); return { step: { ...base(), self: { lat: p.lat, lon: p.lon, t: state.simSec } } }; } };
      },
      metro(sys, id) {
        const { ln, tr } = metroOf(sys, id);
        return { at: sec => { const f = { ln, tr }, m = RideSystems.accepts(ln) ? RideSystems.map(ln, f, freqTrainInfoAt(ln, tr, sec), sec) : null;
            if (m) return { q: m.q, k: m.k };
            const x = RideSystems.timed(ln, tr, sec, freqTrainInfoAt(ln, tr, sec)).p, q = tr[0] < tr.at(-2) ? x : ln.stations.length - 1 - x; return { q, k: Math.floor(q) }; },
          open: { ...base(), sys, date: ln._ttServiceDay, wallDay: day(), id: 'x', trip: tr, tripDay: ln._ttServiceDay, express: tymcKindOf(ln, tr) === 'exp',
          line: { id, loop: !!ln.loop, hasShape: !!ln.hasShape, stations: ln.stations.map(({ name, lat, lon, d }) => ({ name, lat, lon, d })), runs: ln.segs.map(s => s?.run ?? null) } },
          next() { const p = freqTrainInfoAt(ln, tr, state.simSec).pos; return { step: { ...base(), self: { lat: p.lat, lon: p.lon, t: state.simSec } } }; } };
      },
      // 同一班車改成官方即時的樣子：只給站序，沒有未來位置
      live(sys, id) {
        const { ln, tr } = metroOf(sys, id), made = makers.metro(sys, id), dir = Math.sign(tr.at(-2) - tr[0]);
        const { trip, tripDay, ...open } = made.open;
        return { open, next() {
          const i = freqTrainInfoAt(ln, tr, state.simSec), x = RideSystems.timed(ln, tr, state.simSec, i);
          return { step: { ...base(), self: { lat: i.pos.lat, lon: i.pos.lon, t: state.simSec, p: x.p, at: !!x.at, dir, no: '101', term: i.termName, next: i.nextName, nextSec: i.nextSec, ended: false } } };
        } };
      }
    };
    // 每一項都從開場的 10:00 開始：雪橇那項會撥時鐘，不設回來後面的車就可能還沒發車
    window.fakeApp = { start(kind, ...a) { state.clockAtNow = false; state.simSec = 36000; this.made = makers[kind](...a); return this.made?.open; }, next() { return this.made.next(); } };
  }, OWN);

  // 車窗此刻在哪一站間、走了幾成；跟主頁的答案比
  const where = () => {
    const w = document.querySelector('#en1Ride.show iframe')?.contentWindow, c = w?.core90;
    if (!c?.line) return null;
    const p = w.trip23?.where?.();
    return { line: c.line.id, leg: c.leg, t: +c.t.toFixed(2), sec: p?.sec, index: p?.index, playing: c.playing, from: c.line.stations[c.leg]?.name, to: c.line.stations[c.leg + 1]?.name,
      title: w.document.getElementById('l90title')?.textContent, next: w.document.getElementById('l90next')?.textContent, left: w.document.getElementById('l90left')?.textContent };
  };
  // 左上角的說明要在瀏海下面，右上角留給 App 的「回地圖」
  const heading = () => {
    const d = document.querySelector('#en1Ride.show iframe').contentDocument;
    const boxes = [...d.querySelectorAll('#rideTop50 *')].map(e => e.getBoundingClientRect()).filter(r => r.width > 1 && r.height > 1);
    const side = ['mm1', 'mm1open'].map(id => d.getElementById(id)?.getBoundingClientRect()).filter(r => r?.width > 1);
    return { side: Math.max(0, ...side.map(r => r.right)), top: Math.min(...boxes.map(r => r.top)), left: Math.min(...boxes.map(r => r.left)), right: Math.max(...boxes.map(r => r.right)), env: [...d.querySelectorAll('style')].some(s => s.textContent.includes('env(safe-area')) };
  };
  // 小地圖卡片（或收起來的圓鈕）跟 App 的「回地圖」不能疊在一起
  const cardUnderBack = ([st, sr]) => {
    const d = document.querySelector('#en1Ride.show iframe').contentDocument, W = innerWidth, right = W - Math.max(8, sr), top = Math.max(10, st);
    return ['mm1', 'mm1open'].map(id => d.getElementById(id)).filter(e => e?.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map(e => e.getBoundingClientRect())
      .filter(r => r.width > 1 && r.right > right - 98 && r.left < right && r.top < top + 44 && r.bottom > top).map(r => [r.left, r.top, r.right, r.bottom].map(Math.round));
  };
  // 看得到的字、按鈕與面板都不能伸到動態島、瀏海或底部橫條底下
  const cut = ([st, sr, sb, sl]) => {
    const d = document.querySelector('#en1Ride.show iframe').contentDocument, W = innerWidth, H = innerHeight, out = [];
    for (const e of d.querySelectorAll('button, a, input, #hint, #l90left, #l90title, #l90next, #mm1, #mm1open, #storyCaption, #controls, #views19, #sky')) {
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      if (r.left < sl - .5 || r.top < st - .5 || r.right > W - sr + .5 || r.bottom > H - sb + .5) out.push([e.id || e.textContent.trim().slice(0, 8), ...[r.left, r.top, r.right, r.bottom].map(Math.round)].join(' '));
    }
    return out;
  };
  const underBack = ([st, sr]) => {
    const d = document.querySelector('#en1Ride.show iframe').contentDocument, right = innerWidth - Math.max(8, sr), top = Math.max(10, st);
    return ['l90title', 'l90next', 'hint', 'l90left'].map(id => d.getElementById(id)).filter(e => e?.checkVisibility()).filter(e => { const r = e.getBoundingClientRect(); return r.right > right - 98 && r.top < top + 44 && r.bottom > top; }).map(e => e.id);
  };
  // 天氣鈕跟同時看得到的控件、安全範圍、右上角留給 App 的「回地圖」都不能重疊
  const crowded = ([st, sr, sb, sl]) => {
    const d = document.querySelector('#en1Ride.show iframe').contentDocument, sky = d.getElementById('sky'), W = innerWidth, H = innerHeight;
    const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
    const hit = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > .5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > .5;
    const me = box(sky), right = W - Math.max(8, sr), top = Math.max(10, st), out = [];
    if (me[0] < sl || me[1] < st || me[2] > W - sr || me[3] > H - sb) out.push('超出安全範圍');
    if (hit(me, [right - (W > H ? 160 : 98), top, right, top + 44])) out.push('壓到回地圖');
    for (const e of d.querySelectorAll('button, a, input, #hint, #l90left, #l90title, #mm1, #storyCaption')) {
      if (!sky.contains(e) && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && hit(me, box(e))) out.push(e.id || e.textContent.trim().slice(0, 8));
    }
    return out;
  };
  // 各視角畫到頁面上的字。textContent 給車內螢幕讀，是中文原字，所以這裡讀文字節點
  const labelled = async () => {
    const f = document.querySelector('#en1Ride.show iframe'), w = f.contentWindow, d = f.contentDocument, out = [];
    const ids = ['#l90title', '#l90next', '#l90left', '#hint b', '#scope'];
    for (const b of [...d.querySelectorAll('#views19 button[data-v]')].filter(b => b.offsetWidth || !b.hidden)) {
      d.body.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true }));   // 上方那排久沒碰會收起
      b.click(); await new Promise(ok => setTimeout(ok, 700));
      const shown = ids.map(q => d.querySelector(q)).filter(e => e?.checkVisibility()).map(e => [...e.childNodes].map(n => n.data ?? '').join(''));
      const tail = w.getComputedStyle(d.querySelector('#l90next'), '::after').content;
      if (/^"/.test(tail)) shown.push(tail.slice(1, -1));
      // 整頁看得到的字也一起讀，找沒翻到的
      const all = [], walk = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) if (walk.currentNode.data.trim() && !/^(SCRIPT|STYLE)$/.test(walk.currentNode.parentElement.tagName) && walk.currentNode.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true })) all.push(walk.currentNode.data.trim());
      out.push({ view: b.dataset.v, shown, all, source: d.querySelector('#l90next').textContent });
    }
    return out;
  };
  const cases = [['tra'], ['tra', '放空'], ['sleigh'], ['sleigh', '車外'], ['hsr'], ['afr'], ['metro', 'mrt', 'R'], ['metro', 'krtc', 'KR'], ['metro', 'krtc', 'C'], ['metro', 'tymc', 'A'],
    ['tra', '車外'], ['hsr', '車外'], ['afr', '車外'], ['metro', 'mrt', 'BR', '車外'], ['metro', 'krtc', 'C', '車外'], ['metro', 'tymc', 'A', '車外'], ['live', 'mrt', 'BL'], ['live', 'krtc', 'KO']];
  const only = args.only?.split(',');
  for (const [kind, ...a] of cases) {
    if (only && !only.includes(kind) && !only.includes(a.at(-1))) continue;
    const name = [kind, ...a].join('-'), errors = [];
    ({ view, safe } = first);
    const page = await context.newPage();
    // 手機系統給的安全範圍。WebKit 無視窗給不了，那邊驗的是只靠 App 進場時那組數字
    const cdp = args.webkit ? null : await context.newCDPSession(page);
    const hold = async to => { ({ view, safe } = to); await page.setViewportSize(view);
      await cdp?.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: safe[0], right: safe[1], bottom: safe[2], left: safe[3] } }); };
    try {
      await hold(first);
      page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
      if (args.log) page.on('console', m => { if (!/favicon/.test(m.text())) console.log('   ›', m.type(), m.text().slice(0, 400)); });
      await page.addInitScript(() => { window.posts = []; window.RailRideHost = { post: j => window.posts.push(JSON.parse(j)) }; });
      if (args.log) await page.addInitScript(() => { if (top === window) setInterval(() => { const f = document.querySelector('#en1Ride iframe')?.contentWindow; if (f) console.log('狀態', f.document.readyState, 'trip23', !!f.trip23?.load, 'feed', !!f.rideFeed, 'line', f.core90?.line?.id, 'changing', f.core90?.changing, 'ride', !!f.ride?.state, 'failed', f.rideFailed, f.location.href.slice(-160)); }, 3000); });
      const open = await map.evaluate(a => fakeApp.start(...a), [kind, ...a]);
      assert(open, '地圖上找不到這種車');
      await page.goto(`${site}ride/app/?app=1&lang=${args.lang || 'zh-TW'}&theme=light&safe=${safe}&tier=standard`);
      await page.waitForFunction(() => posts.some(p => p.type === 'loaded'), null, { timeout: 15000 });
      const t0 = Date.now();
      await page.evaluate(j => RailRide.open(j), JSON.stringify(open));
      let on = true, sent = 0;
      const pump = (async () => { while (on) {
        const x = await map.evaluate(() => fakeApp.next());
        await page.evaluate(([c, s]) => { if (c) RailRide.curve(c); RailRide.step(s); }, [x.curve && JSON.stringify(x.curve), JSON.stringify(x.step)]);
        sent++; await sleep(170);
      } })();
      pump.catch(() => {});
      await page.waitForFunction(() => posts.some(p => p.type === 'ready' || p.type === 'failed'), null, { timeout: 60000 });
      const posts = await page.evaluate(() => window.posts), ms = Date.now() - t0;
      assert(posts.some(p => p.type === 'ready'), '沒有進到車窗：' + JSON.stringify(posts));
      if (args.turn) { await hold(last); await sleep(900); await page.touchscreen.tap(view.width * .43, view.height * .3); }   // 碰一下，上方那排才不會在檢查途中收起
      if (args.lang) {
        const seen = await page.evaluate(labelled);
        for (const x of seen) {
          console.log('   ', x.view, JSON.stringify(x.shown));
          if (args.log) console.log('    整頁', JSON.stringify([...new Set(x.all)]));
          assert(x.shown.length >= 4 || kind === 'sleigh', '上方的字沒有齊：' + x.shown);
          for (const s of [...x.shown, ...x.all]) assert(!(args.lang === 'ja' ? /下一站|停靠|停站|示意|距下|[台臺]鐵|駕駛|號誌| 次 | 往 |車尾/ : /[\u4e00-\u9fff]/).test(s), `${x.view} 還有中文：${s}`);
        }
        if (kind !== 'sleigh') assert(/^(下一站|停靠|終點|待避|折返) /.test(seen[0].source), '車內螢幕讀的原字變了：' + seen[0].source);
        if (args.shots) { fs.mkdirSync(args.shots, { recursive: true }); await page.screenshot({ path: path.join(args.shots, `${name}-${args.lang}.png`) }); }
        assert.deepEqual(await page.evaluate(crowded, safe), [], '上方的字壓到別的控件');
        assert.deepEqual(await page.evaluate(underBack, safe), [], '上方的字壓到回地圖');
        await sleep(4300); // 控制列收起後，上方換成窄的排法
        const head = await page.evaluate(heading);
        assert(head.top >= safe[0] && head.left >= safe[3] && head.right <= view.width - safe[1] - 106 && head.side <= view.width - safe[1], '頂端說明的位置：' + JSON.stringify(head));
        assert.deepEqual(errors, []);
        on = false; await pump;
        console.log('✓', name, args.lang);
        continue;
      }
      if (a.at(-1) === '放空') {   // 放空：字和按鈕收起、點一下叫回；App 再送一次 open 就換到下一班；行程清單
        const has = (type, on) => page.waitForFunction(([t, on]) => window.posts.findLast(p => p.type === t)?.on === on, [type, on], { timeout: 9000 }), snap = async n => { if (args.shots) { fs.mkdirSync(args.shots, { recursive: true }); await page.screenshot({ path: path.join(args.shots, `${name}-${n}.png`) }); } };
        await page.evaluate(() => RailRide.trip()); await has('panel', true); await sleep(400); await snap('trip');
        const list = await page.evaluate(() => { const li = [...document.querySelectorAll('#rzTrip li')], now = document.querySelector('#rzTrip [aria-current]'), r = document.querySelector('#rzTrip').getBoundingClientRect(); return { n: li.length, at: li.indexOf(now), past: li.filter(e => e.className === 'past').length, box: [r.left, r.top, r.right, r.bottom] }; });
        assert(list.n === open.stops.filter(s => s.stop).length && list.at === list.past && list.at > 0, '行程清單：' + JSON.stringify(list));
        assert(list.box[0] >= 0 && list.box[2] <= view.width + .5 && list.box[3] <= view.height + .5, '行程清單超出畫面：' + list.box);
        await page.evaluate(() => RailRide.trip(false)); await has('panel', false);
        await page.evaluate(() => RailRide.zen(true)); await has('quiet', true); await sleep(700); await snap('quiet');
        const shown = await page.evaluate(() => { const d = document.querySelector('#en1Ride.show iframe').contentDocument; return ['#mm1', '#mm1open', '#info50', '#controls', '#views19', '#rideTop50 header', '#sky'].filter(q => d.querySelector(q)?.checkVisibility({ opacityProperty: true, visibilityProperty: true })); });
        assert.deepEqual(shown, [], '放空時還看得到');
        await page.touchscreen.tap(view.width * .43, view.height * .3); await has('quiet', false);
        on = false; await pump;
        // 換到另一班：先送 open，再照平常送位置
        const other = await map.evaluate(no => { const t = state.trains.filter(t => t.sys === 'tra_sched' && !t.loop && !t._cancelled && !isPlayTrain(t) && t.stops[0].depSec < state.simSec - 900 && t.stops.at(-1).arrSec > state.simSec + 1800 && String(t.train) !== no && S21Trips.make(t)).at(-1);
          const feed = RideFeed.open(t); for (let i = 0; i < 400 && !feed.prepare(20); i++); const base = () => ({ v: 2, simSec: state.simSec, rate: state.playing ? state.speedMult : 0, now: false });
          fakeApp.made = { next() { feed.work(10); const f = feed.packet(1, 4), p = trainPos(t, state.simSec); return { step: { ...base(), self: { lat: p.lat, lon: p.lon, t: f.own.sec }, feed: f } }; } };
          return { ...base(), sys: t.sys, train: String(t.train), title: trainDisplayNo(t), date: t._rday || String(state.wallDay), wallDay: String(state.wallDay), stops: t.stops.map(s => ({ name: s.name, arr: s.arrSec, dep: s.depSec, stop: s.stop !== false, plannedDwell: !!s._plannedDwell })) }; }, open.train);
        await page.evaluate(() => { window.__bare = 0; const f = document.querySelector('#en1Ride.show iframe'); window.__was = f; setInterval(() => { const c = document.querySelector('.rz-last'), s = RideTransport.snapshot(); if (!s?.ready && !(c && +getComputedStyle(c).opacity > .9)) __bare += 50; }, 50); });
        const t1 = Date.now();
        await page.evaluate(j => RailRide.open(j), JSON.stringify(other));
        on = true; const again = (async () => { while (on) { const x = await map.evaluate(() => fakeApp.next()); await page.evaluate(s => RailRide.step(s), JSON.stringify(x.step)); await sleep(170); } })(); again.catch(() => {});
        await page.waitForSelector('.rz-last', { timeout: 8000 }); await sleep(600); await snap('next');
        const words = await page.evaluate(() => document.querySelector('.rz-last').innerText);
        await page.waitForFunction(() => { const s = RideTransport.snapshot(); return s?.ready && s.frame !== window.__was && !document.querySelector('.rz-last'); }, null, { timeout: 60000 });
        await sleep(1500); await snap('swapped');
        const after = await page.evaluate(() => ({ label: RideTransport.snapshot().label, tour: document.querySelector('#en1Ride.show iframe').contentDocument.body.classList.contains('rx-tour'), bare: __bare, n: document.querySelectorAll('#en1Ride iframe').length, failed: posts.filter(p => p.type === 'failed') }));
        assert(/→/.test(words) && after.label.includes(other.train) && after.tour && after.bare < 700 && !after.failed.length, '換車：' + JSON.stringify({ words, want: other.train, ...after }));
        assert.deepEqual(errors, []); on = false; await again;
        console.log('✓', name, `換車 ${((Date.now() - t1) / 1000).toFixed(1)} 秒`, words.replace(/\n+/g, '｜'));
        continue;
      }
      const rows = [];
      for (let i = 0; i < 6; i++) {
        await sleep(2000);
        const truth = await map.evaluate(() => ({ sec: fakeApp.next().step.self.t }));
        rows.push({ truth: +truth.sec.toFixed(1), ...await page.evaluate(where) });
      }
      const head = await page.evaluate(heading);
      assert(head.top >= safe[0] && head.left >= safe[3] && head.right <= view.width - safe[1] - 106 && head.side <= view.width - safe[1] && !head.env, '頂端說明的位置：' + JSON.stringify(head));
      assert.deepEqual(await page.evaluate(cardUnderBack, safe), [], '小地圖卡片壓到回地圖');
      await page.touchscreen.tap(view.width * .43, view.height * .3); await sleep(500);
      if (args.shots) { fs.mkdirSync(args.shots, { recursive: true }); await page.screenshot({ path: path.join(args.shots, name + '.png') }); }
      assert.deepEqual(await page.evaluate(cut, safe), [], '伸到動態島或螢幕邊緣底下');
      assert(await page.evaluate(async () => {
        const d = document.querySelector('#en1Ride.show iframe').contentDocument, css = d.createElement('style');
        css.textContent = 'x-late{top:env(safe-area-inset-top)}'; d.head.append(css); await new Promise(requestAnimationFrame);
        const ok = !css.textContent.includes('env('); css.remove(); return ok;
      }), '晚到的樣式沒換成 App 給的安全範圍');
      const ride = page.frameLocator('#en1Ride.show iframe'), rainy = () => document.querySelector('#en1Ride.show iframe').contentWindow.RideEnv.look?.rain;
      await page.touchscreen.tap(view.width * .43, view.height * .3);
      await ride.locator('#sky>button').tap({ timeout: 4000 });
      await ride.locator('#sky [data-weather=rain]').tap({ timeout: 4000 });
      await page.waitForFunction(rainy, null, { timeout: 5000 });
      assert.deepEqual(await page.evaluate(crowded, safe), [], '天氣鈕打開時重疊');
      if (args.shots) await page.screenshot({ path: path.join(args.shots, name + '-rain.png') });
      await ride.locator('#sky [data-weather=auto]').tap({ timeout: 4000 });
      assert.equal(await page.evaluate(() => RideWeather.mode), 'auto');
      if (a.at(-1) === '車外') {   // 車外視角：雪橇看得到聖誕老人，列車看得到車廂與裡面的乘客；控制鈕不重疊，按回去就收起來
        const santa = kind === 'sleigh' ? () => { const w = document.querySelector('#en1Ride.show iframe').contentWindow, o = w.lean90.scene.getObjectByName('santa'); return !!(w.RideOutside?.on && o?.parent.visible); }
          : () => { const O = document.querySelector('#en1Ride.show iframe').contentWindow.RideOutside; return !!(O?.on && !O.error && O.own.train.cars[0].object.visible && [...O.own.cabin.rooms.values()].some(r => r.ready && r.visible && r.count > 1)); };
        const view19 = async k => { await page.touchscreen.tap(view.width * .43, view.height * .3); await sleep(500); await ride.locator(`#views19 button[data-v=${k}]`).tap({ timeout: 6000 }); };
        await view19('outside'); await page.waitForFunction(santa, null, { timeout: 15000 }); await sleep(1800);
        assert.deepEqual(await page.evaluate(crowded, safe), [], '車外視角時重疊');
        if (args.shots) await page.screenshot({ path: path.join(args.shots, name + '-outside.png') });
        await view19('front'); await page.waitForFunction(() => !document.querySelector('#en1Ride.show iframe').contentWindow.RideOutside.on, null, { timeout: 8000 }); await sleep(1200);
        assert(!await page.evaluate(santa), '回到車上，車外的車身還在');
      }
      if (kind === 'tra') {   // 車上螢幕的音樂鍵：照 App 給的狀態顯示，按了只送出去
        const play = ride.getByRole('button', { name: '播放或暫停音樂' }).first(), next = ride.getByRole('button', { name: '換一首' }).first();
        await ride.getByRole('button', { name: '車內', exact: true }).tap({ timeout: 4000 });   // 小地圖卡在車內視角才有
        if (view.height > view.width) await ride.getByRole('button', { name: '展開', exact: true }).tap({ timeout: 8000 });   // 橫拿本來就是整張
        assert(await play.isDisabled(), 'App 還沒送音樂狀態，按鍵應該停用');
        await page.evaluate(() => RailRide.music('{"playing":false,"title":"測試曲"}'));
        await play.tap({ timeout: 5000 }); await next.tap({ timeout: 5000 });
        await page.waitForFunction(() => posts.filter(p => p.type === 'music').map(p => p.op).join() === 'toggle,next', null, { timeout: 3000 });
        await page.evaluate(() => RailRide.music('{"playing":true,"title":"測試曲"}'));
        await ride.locator('button[aria-label="播放或暫停音樂"][aria-pressed="true"]').first().waitFor({ timeout: 5000 });
        if (args.shots) await page.screenshot({ path: path.join(args.shots, name + '-music.png') });
      }
      on = false; await pump;
      assert(rows.every(r => r.line && r.playing), '車窗沒有在動：' + JSON.stringify(rows.at(-1)));
      // 台鐵的時刻逐包跟著 App；其他系統是車窗自己的時鐘，差兩秒以上才重新對位，這裡多留一秒多給對位的過程
      if (rows[0].sec != null) for (const r of rows) assert(Math.abs(r.sec - r.truth) < 1.5, `班表秒差 ${(r.sec - r.truth).toFixed(2)}`);
      if (kind === 'metro') for (const r of rows) {
        const expect = await map.evaluate(sec => fakeApp.made.at(sec), r.truth);
        assert(expect.k === r.leg || Math.abs(expect.q - Math.round(expect.q)) < .1, `站間不同：地圖第 ${expect.q.toFixed(2)} 站、車窗第 ${r.leg} 段`);
      }
      await page.evaluate(() => RideTransport.exit());
      await page.waitForFunction(() => posts.at(-1).type === 'back', null, { timeout: 5000 });
      assert.deepEqual(errors, []);
      console.log(`✓ ${name}　${open.title || open.line?.id}　${ms} ms 進場，送 ${sent} 包　${JSON.stringify(rows.at(-1))}`);
    } catch (e) {
      failed++;
      console.log(`✗ ${name}　${e.message}\n   訊息 ${JSON.stringify(await page.evaluate(() => window.posts).catch(() => null))}　錯誤 ${JSON.stringify(errors)}`);
    }
    await page.close();
  }
  for (const [kind, ...a] of [['sleigh'], ['loop', '8888'], ['loop', '8889'], ['mine']]) {
    if (only && !only.includes('開車')) break;
    const name = ['開車', kind, ...a].join('-'), errors = [], page = await context.newPage();
    try {
      page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
      await page.addInitScript(() => { window.RailRideHost = { post() {} }; });
      const open = await map.evaluate(a => fakeApp.start(...a), [kind, ...a]);
      assert(open, '地圖上找不到這種車');
      await page.goto(`${site}ride/app/?app=1&lang=zh-TW&theme=light&tier=light&drive=1`);
      await page.waitForFunction(() => window.RailRide, null, { timeout: 15000 });
      await page.evaluate(j => RailRide.open(j), JSON.stringify(open));
      let self;
      for (let i = 0; i < 60 && !/\/drive\//.test(page.url()); i++) {
        const { step } = await map.evaluate(() => fakeApp.next()); self = step.self;
        await page.evaluate(s => window.RailRide?.step(s), JSON.stringify(step)).catch(() => {});   // 換頁的那一下
        await sleep(170);
      }
      const q = new URL(page.url()).searchParams, want = { sleigh: 'xmas-sleigh', 8888: 'shanhai', 8889: 'pingyuan', mine: 'emu800' }[a[0] || kind];
      assert(/\/drive\//.test(page.url()), '沒有換到開車頁：' + page.url());
      let card = '';   // 手機直拿時遊戲在內框裡
      for (let i = 0; i < 240 && !card; i++) {
        for (const f of page.frames()) card ||= await f.locator('.di header').first().innerText({ timeout: 100 }).catch(() => '');
        if (!card) await sleep(250);
      }
      const i = open.stops.findLastIndex(s => s.arr <= self.t), near = [open.stops[i], open.stops[i + 1]].filter(Boolean).map(s => s.name);
      assert(near.some(n => card.replace(/台/g, '臺').includes(n.replace(/台/g, '臺').replace(/ .*/, ''))), `說明卡不是這附近（${near}）：${card.slice(0, 80)}`);
      const own = kind === 'mine' && await page.evaluate(() => JSON.parse(sessionStorage.getItem('railisland.drive.mine')));
      if (own) assert.deepEqual(own.design, OWN);
      assert.equal(own ? own.modelId : q.get('car'), want); assert.deepEqual(errors, []);
      console.log(`✓ ${name}　${card.replace(/\s+/g, ' ').slice(0, 70)}`);
    } catch (e) { failed++; console.log(`✗ ${name}　${e.message}　錯誤 ${JSON.stringify(errors)}`); }
    await page.close();
  }
  const lost = [...missing].filter(p => p.startsWith('/ride/'));
  if (lost.length) { failed++; console.log('✗ 車窗檔案 404：' + lost.slice(0, 5).join('、')); }
} finally {
  await Promise.race([browser.close(), sleep(5000)]);
  server.close();
}
process.exit(failed ? 1 : 0);
